import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Calendar, Paperclip, Info } from 'lucide-react';
import { Button } from '@/app/components/ui/button';
import { Card, CardContent } from '@/app/components/ui/card';
import { Input } from '@/app/components/ui/input';
import { Textarea } from '@/app/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/app/components/ui/select';
import { toast } from 'sonner';
import { leaveApi, type LeaveType, type LeaveBalance } from '@/app/services/api';
import { leavePolicyApi } from '@/app/services/api/leavePolicyApi';
import { Badge } from '@/app/components/ui/badge';
import { calculateLeaveDays } from '@/app/utils/leaveDays';

export function NewLeaveRequestScreen() {
  const navigate = useNavigate();
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [leaveBalances, setLeaveBalances] = useState<LeaveBalance[]>([]);
  const [selectedLeaveType, setSelectedLeaveType] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [document, setDocument] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [daysRequested, setDaysRequested] = useState(0);
  const [excludeSundaysFromLeave, setExcludeSundaysFromLeave] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      const results = await Promise.allSettled([
        leaveApi.getLeaveTypes(),
        leaveApi.getLeaveBalances(),
        leavePolicyApi.getLeavePolicy()
      ]);

      // Leave types
      if (results[0].status === 'fulfilled') {
        setLeaveTypes(results[0].value.data.leaveTypes);
      } else {
        console.error('Failed to fetch leave types:', results[0].reason);
        toast.error('Failed to load leave types');
      }

      // Leave balances
      if (results[1].status === 'fulfilled') {
        setLeaveBalances(results[1].value.data.balances);
      } else {
        console.log('Leave balances not available');
      }

      // Leave policy
      if (results[2].status === 'fulfilled') {
        setExcludeSundaysFromLeave(!!results[2].value.data.settings.exclude_sundays_from_leave);
      } else {
        console.log('Leave policy not available, using default leave day counting');
      }
    };

    fetchData();
  }, []);

  useEffect(() => {
    if (startDate && endDate) {
      setDaysRequested(calculateLeaveDays(startDate, endDate, excludeSundaysFromLeave));
    } else {
      setDaysRequested(0);
    }
  }, [startDate, endDate, excludeSundaysFromLeave]);

  const getAvailableDays = (leaveTypeId: number) => {
    const balance = leaveBalances.find(b => b.leave_type_id === leaveTypeId);
    return balance ? balance.remaining_days : 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedLeaveType) {
      toast.error('Please select a leave type');
      return;
    }

    if (!document) {
      toast.error('Please upload a supporting document (required)');
      return;
    }

    const leaveTypeId = parseInt(selectedLeaveType);
    const availableDays = getAvailableDays(leaveTypeId);

    if (daysRequested > availableDays) {
      toast.error(`Insufficient leave balance. Available: ${availableDays} days`);
      return;
    }

    setLoading(true);

    try {
      // Use FormData to send file attachment
      const formData = new FormData();
      // Don't send user_id - backend gets it from JWT token
      formData.append('leave_type_id', leaveTypeId.toString());
      formData.append('start_date', startDate);
      formData.append('end_date', endDate);
      formData.append('reason', reason);
      // Backend expects field name 'files' not 'attachment'
      formData.append('files', document);

      await leaveApi.submitLeaveRequest(formData);

      toast.success('Leave Request Submitted', {
        description: 'Your manager will review your request shortly'
      });

      navigate('/leave');
    } catch (error: any) {
      console.error('Failed to submit leave request:', error);
      
      let errorMessage = error.response?.data?.message || 'Failed to submit leave request';
      
      // Handle timeout specifically
      if (error.code === 'ECONNABORTED' || (error.message && error.message.includes('timeout'))) {
        errorMessage = 'The request is taking longer than expected. Please check your leave list in a few moments to see if it was submitted successfully before trying again.';
      }
      
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setDocument(e.target.files[0]);
    }
  };

  const selectedBalance = leaveBalances.find(b => b.leave_type_id === parseInt(selectedLeaveType));

  // Get today's date in YYYY-MM-DD format for min date
  const today = new Date().toISOString().split('T')[0];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/leave')}
            className="h-10 w-10"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div><h1 className="text-xl font-semibold text-gray-900">Request leave</h1><p className="text-xs text-gray-500 mt-0.5">Submit your dates and supporting document</p></div>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit}>
        <div className="max-w-2xl mx-auto p-4 pb-20 space-y-4">
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-blue-900"><Info className="h-4 w-4" />What happens next</div>
            <p className="mt-1.5 text-sm leading-5 text-blue-800">Your assigned manager reviews and clears the request first. HR makes the final decision after clearance. You can track each step in Leave.</p>
          </div>
          {/* Leave Type with Balance Info */}
          <Card>
            <CardContent className="p-4 space-y-3">
              <label className="block text-sm font-medium text-gray-700">
                Leave Type *
              </label>
              <Select value={selectedLeaveType} onValueChange={setSelectedLeaveType} required>
                <SelectTrigger>
                  <SelectValue placeholder="Select leave type" />
                </SelectTrigger>
                <SelectContent>
                  {leaveTypes.filter(t => t.is_active).map((type) => (
                    <SelectItem key={type.id} value={type.id.toString()}>
                      <div className="flex items-center justify-between w-full">
                        <span>{type.name}</span>
                        {(() => {
                          const balance = leaveBalances.find(b => b.leave_type_id === type.id);
                          return (
                            <Badge variant="outline" className="ml-2">
                              {balance ? balance.remaining_days : type.days_per_year} days left
                            </Badge>
                          );
                        })()}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {selectedLeaveType && (
                <div className="flex items-start gap-2 p-3 bg-blue-50 rounded-md">
                  <Info className="w-4 h-4 text-blue-600 mt-0.5" />
                  <div className="text-sm text-blue-800">
                    <p className="font-medium">Leave Balance:</p>
                    <p>
                      Available: <strong>{selectedBalance?.remaining_days || 0}</strong> days |
                      Used: <strong>{selectedBalance?.used_days || 0}</strong> days |
                      Allocated: <strong>{selectedBalance?.allocated_days || 0}</strong> days
                    </p>
                    {selectedBalance && selectedBalance.carried_over_days > 0 && (
                      <p className="text-amber-600">
                        Carried Over: <strong>{selectedBalance.carried_over_days}</strong> days
                      </p>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Dates */}
          <Card>
            <CardContent className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Start Date *
                </label>
                <div className="relative">
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                    min={today}
                  />
                  <Calendar className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  End Date *
                </label>
                <div className="relative">
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                    min={startDate || today}
                  />
                  <Calendar className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>

              {daysRequested > 0 && (
                <div className="pt-2 border-t">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Total days requested:</span>
                    <span className="font-semibold text-gray-900">{daysRequested} day(s)</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Reason */}
          <Card>
            <CardContent className="p-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Reason for Leave *
              </label>
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Please provide a brief reason for your leave request..."
                rows={4}
                required
              />
            </CardContent>
          </Card>

          {/* Attachment - MANDATORY */}
          <Card>
            <CardContent className="p-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Supporting Document *
                <span className="text-red-500 ml-1">(Required)</span>
              </label>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-[#1A2B3C] transition-colors cursor-pointer">
                <input
                  type="file"
                  onChange={handleFileChange}
                  className="hidden"
                  id="file-upload"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                  required
                />
                <label htmlFor="file-upload" className="cursor-pointer">
                  <Paperclip className="w-8 h-8 mx-auto text-gray-400 mb-2" />
                  <p className="text-sm text-gray-600">
                    {document ? document.name : 'Click to upload supporting document'}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    PDF, DOC, or image files (max 10MB) - Required for all leave requests
                  </p>
                </label>
              </div>
              <p className="text-xs text-amber-600 mt-2 flex items-center gap-1">
                <Info className="w-3 h-3" />
                Supporting documents are required (e.g., medical certificate, travel documents, etc.)
              </p>
            </CardContent>
          </Card>

          {/* Submit Button */}
          <div className="sticky bottom-0 bg-white border-t p-4 -mx-4 mt-6">
            <Button
              type="submit"
              disabled={loading || !selectedLeaveType || !startDate || !endDate || !reason}
              className="w-full h-12 bg-[#1A2B3C] hover:bg-[#2C3E50]"
            >
              {loading ? 'Submitting...' : 'Submit Request'}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
