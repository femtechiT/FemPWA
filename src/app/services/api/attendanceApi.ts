import apiClient from './apiClient';
import { cachedGet } from '../offline/cacheWrapper';

interface AttendanceRecord {
  id: number;
  user_id: number;
  date: string;
  check_in_time: string | null;
  check_out_time: string | null;
  status: string;
  location_coordinates?: { latitude: number; longitude: number } | null;
  location_verified?: number;
  location_address?: string | null;
  shift_exception_id?: number | null;
  worked_branch_id?: number | null;
  hours_worked?: number;
  is_auto_checkout?: boolean;
}

interface ClockInOutRequest {
  status: 'clock_in' | 'clock_out';
}

interface ShiftTiming {
  id: number;
  user_id: number;
  shift_name: string;
  start_time: string;
  end_time: string;
  effective_from: string;
  effective_to: string;
}

interface Holiday {
  id: number;
  holiday_name: string;
  date: string;
  branch_id: number;
  is_mandatory: boolean;
  description: string;
  created_by: number;
  created_at: string;
  updated_at: string;
}

interface ShiftTemplate {
  id: number;
  name: string;
  description: string;
  start_time: string;
  end_time: string;
  break_duration_minutes: number;
  recurrence_pattern: string;
  recurrence_days: string[];
}

interface EmployeeShiftAssignment {
  id: number;
  user_id: number;
  shift_template_id: number;
  effective_from: string;
  effective_to: string;
  notes: string;
  created_at: string;
}

interface ScheduleRequest {
  request_type: string;
  request_subtype: string;
  requested_date: string;
  requested_duration_days: number;
  reason: string;
  scheduled_for: string;
}

interface TimeOffBank {
  id: number;
  user_id: number;
  program_name: string;
  description: string;
  total_entitled_days: number;
  used_days: number;
  remaining_days: number;
  valid_from: string;
  valid_to: string;
}

interface AttendanceLocation {
  id: number;
  name: string;
  location_coordinates: string; // "POINT(lng lat)"
  location_radius_meters: number;
  branch_id: number | null;
  is_active: boolean;
}

export const attendanceApi = {
  // Mark attendance (clock in/out)
  clockInOut: async (request: ClockInOutRequest): Promise<{ success: boolean; message: string; data: { attendance: AttendanceRecord } }> => {
    const response = await apiClient.post('/attendance', request);
    return response.data;
  },

  // Get all attendance records for the authenticated user
  getMyAttendance: async (params?: { startDate?: string; endDate?: string; limit?: number; page?: number }): Promise<{
    success: boolean;
    message: string;
    data: {
      attendance: AttendanceRecord[];
      pagination?: {
        currentPage: number;
        totalPages: number;
        totalItems: number;
        itemsPerPage: number;
      };
    }
  }> => {
    const response = await apiClient.get('/attendance/my', { params });
    return response.data;
  },

  // Get attendance summary for the authenticated user
  getMyAttendanceSummary: async (params?: { startDate?: string; endDate?: string }): Promise<{
    success: boolean;
    message: string;
    data: {
      summary: {
        totalDays: number;
        presentDays: number;
        lateDays: number;
        absentDays: number;
        onTimeDays: number;
        totalHoursWorked: number;
        averageHoursPerDay: number;
      };
    };
  }> => {
    const response = await apiClient.get('/attendance/my/summary', { params });
    return response.data;
  },

  // Get shift timing information for the authenticated user
  getShiftTimings: async (): Promise<{ success: boolean; message: string; data: { shiftTimings: ShiftTiming[] } }> => {
    const response = await apiClient.get('/attendance/shift-timings');
    return response.data;
  },

  // Get holiday information
  getHolidays: async (params?: { branchId?: number; date?: string; startDate?: string; endDate?: string }): Promise<{
    success: boolean;
    message: string;
    data: { holidays: Holiday[] }
  }> => {
    const response = await apiClient.get('/attendance/holidays', { params });
    return response.data;
  },

  // Get shift templates
  getShiftTemplates: async (): Promise<{ success: boolean; message: string; data: { shiftTemplates: ShiftTemplate[] } }> => {
    const response = await apiClient.get('/shift-scheduling/shift-templates');
    return response.data;
  },

  // Get employee shift assignments
  getEmployeeShiftAssignments: async (): Promise<{ success: boolean; message: string; data: { employeeShiftAssignments: EmployeeShiftAssignment[] } }> => {
    const response = await apiClient.get('/shift-scheduling/employee-shift-assignments');
    return response.data;
  },

  // Submit a schedule request
  submitScheduleRequest: async (request: ScheduleRequest): Promise<{ success: boolean; message: string; data: { scheduleRequest: ScheduleRequest } }> => {
    const response = await apiClient.post('/shift-scheduling/schedule-requests', request);
    return response.data;
  },

  // Clock in
  checkIn: async (request: Partial<AttendanceRecord>): Promise<{ success: boolean; message: string; data: { attendance: AttendanceRecord } }> => {
    const response = await apiClient.post('/attendance/check-in', request);
    return response.data;
  },

  // Clock out
  checkOut: async (request: Partial<AttendanceRecord> & { is_auto_checkout?: boolean }): Promise<{ success: boolean; message: string; data: { attendance: AttendanceRecord } }> => {
    const response = await apiClient.post('/attendance/check-out', request);
    return response.data;
  },

  // Get my assigned attendance locations (for geofencing UI)
  getMyLocations: async (): Promise<{
    success: boolean;
    message: string;
    data: { locations: AttendanceLocation[]; assigned_location_ids: number[] };
  }> => {
    const response = await apiClient.get('/attendance/my-locations');
    return response.data;
  },

  // Get attendance settings for the current user's branch (staff-safe)
  getMyAttendanceSettings: async (params?: { branchId?: number }): Promise<{
    success: boolean;
    message: string;
    data: { settings: any };
  }> => {
    const response = await apiClient.get('/attendance/settings', { params });
    return response.data;
  },

  // Get time off bank balance
  getTimeOffBankBalance: async (): Promise<{ success: boolean; message: string; data: { timeOffBanks: TimeOffBank[] } }> => {
    const response = await apiClient.get('/shift-scheduling/time-off-banks/my-balance');
    return response.data;
  },

  // ==================== CACHED READ ENDPOINTS ====================

  getMyAttendanceCached: async (params?: { startDate?: string; endDate?: string; limit?: number; page?: number }): Promise<{
    success: boolean;
    message: string;
    data: {
      attendance: AttendanceRecord[];
      pagination?: {
        currentPage: number;
        totalPages: number;
        totalItems: number;
        itemsPerPage: number;
      };
    }
  }> => {
    return cachedGet('attendance',
      async () => {
        const res = await apiClient.get('/attendance/my', { params });
        return { success: res.data.success, data: res.data.data, message: res.data.message };
      },
      2 * 60 * 1000
    );
  },

  getMyAttendanceSummaryCached: async (params?: { startDate?: string; endDate?: string }): Promise<{
    success: boolean;
    message: string;
    data: {
      summary: {
        totalDays: number;
        presentDays: number;
        lateDays: number;
        absentDays: number;
        onTimeDays: number;
        totalHoursWorked: number;
        averageHoursPerDay: number;
      };
    };
  }> => {
    return cachedGet('attendance',
      async () => {
        const res = await apiClient.get('/attendance/my/summary', { params });
        return { success: res.data.success, data: res.data.data, message: res.data.message };
      },
      2 * 60 * 1000
    );
  },

  getMyLocationsCached: async (): Promise<{
    success: boolean;
    message: string;
    data: { locations: AttendanceLocation[]; assigned_location_ids: number[] };
  }> => {
    return cachedGet('locations',
      async () => {
        const res = await apiClient.get('/attendance/my-locations');
        return { success: res.data.success, data: res.data.data, message: res.data.message };
      },
      5 * 60 * 1000
    );
  },

  getMyAttendanceSettingsCached: async (params?: { branchId?: number }): Promise<{
    success: boolean;
    message: string;
    data: { settings: any };
  }> => {
    return cachedGet('attendanceSettings',
      async () => {
        const res = await apiClient.get('/attendance/settings', { params });
        return { success: res.data.success, data: res.data.data, message: res.data.message };
      },
      5 * 60 * 1000
    );
  },

  getShiftTimingsCached: async (): Promise<{ success: boolean; message: string; data: { shiftTimings: ShiftTiming[] } }> => {
    return cachedGet('todayShift',
      async () => {
        const res = await apiClient.get('/attendance/shift-timings');
        return { success: res.data.success, data: res.data.data, message: res.data.message };
      },
      5 * 60 * 1000
    );
  },
};
