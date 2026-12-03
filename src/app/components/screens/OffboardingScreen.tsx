import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, FileText, Upload } from 'lucide-react';
import apiClient from '@/app/services/api/apiClient';

type Question = { id: number; question_text: string; response_type: 'short_text' | 'long_text' | 'yes_no' | 'date' | 'dropdown' | 'single_choice' | 'multiple_choice' | 'rating' | 'acknowledgement' | 'number'; options?: string[]; is_required: number | boolean; answer_text?: string | null };
type Request = { id: number; status: string; letter_text: string; letter_file_name?: string; proposed_last_working_date: string; reason_for_leaving?: string; hr_notes?: string };
const niceStatus: Record<string, string> = { submitted: 'Submitted to HR', under_review: 'Under review', rejected: 'Not approved', withdrawn: 'Withdrawn', offboarding: 'Offboarding in progress', completed: 'Completed' };
const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function OffboardingScreen() {
  const navigate = useNavigate();
  const [request, setRequest] = useState<Request | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [letter, setLetter] = useState('');
  const [lastDay, setLastDay] = useState('');
  const [reason, setReason] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const { data } = await apiClient.get('/offboarding/mine');
      const current = data?.data?.request || null;
      const qs = data?.data?.questions || [];
      setRequest(current); setQuestions(qs);
      setAnswers(Object.fromEntries(qs.map((q: Question) => [q.id, q.answer_text || ''])));
    } catch (e: any) { setError(e?.response?.data?.message || 'Could not load your resignation details.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) { setError('Attach your signed resignation letter.'); return; }
    setSaving(true); setError('');
    const form = new FormData(); form.append('letter_text', letter); form.append('proposed_last_working_date', lastDay); form.append('reason_for_leaving', reason); form.append('letter_file', file);
    try { await apiClient.post('/offboarding/mine', form, { headers: { 'Content-Type': 'multipart/form-data' } }); setNotice('Your resignation has been submitted to HR.'); setLetter(''); setReason(''); setLastDay(''); setFile(null); await load(); }
    catch (e: any) { setError(e?.response?.data?.message || 'Could not submit your resignation.'); }
    finally { setSaving(false); }
  };

  const saveAnswers = async () => {
    if (!request) return;
    const missing = questions.some(q => Boolean(q.is_required) && (!String(answers[q.id] || '').trim() || (q.response_type === 'acknowledgement' && answers[q.id] !== 'true') || (q.response_type === 'multiple_choice' && (() => { try { return !JSON.parse(answers[q.id]).length; } catch { return true; } })())));
    if (missing) { setError('Complete all required questions before saving.'); return; }
    setSaving(true); setError('');
    try { await apiClient.post('/offboarding/mine/answers', { request_id: request.id, answers }); setNotice('Your offboarding answers have been saved.'); await load(); }
    catch (e: any) { setError(e?.response?.data?.message || 'Could not save your answers.'); }
    finally { setSaving(false); }
  };

  const downloadLetter = async () => {
    if (!request) return;
    try { const { data } = await apiClient.get(`/offboarding/requests/${request.id}/letter`, { responseType: 'blob' }); const url = URL.createObjectURL(data); const a = document.createElement('a'); a.href = url; a.download = request.letter_file_name || 'resignation-letter'; a.click(); URL.revokeObjectURL(url); }
    catch (e: any) { setError(e?.response?.data?.message || 'Could not download your letter.'); }
  };

  const questionField = (q: Question) => {
    const common = { value: answers[q.id] || '', onChange: (e: any) => setAnswers(prev => ({ ...prev, [q.id]: e.target.value })), className: 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm' };
    if (q.response_type === 'dropdown') return <select {...common}><option value="">Choose an answer</option>{(q.options || []).map(option => <option key={option} value={option}>{option}</option>)}</select>;
    if (q.response_type === 'single_choice') return <div className="grid gap-2">{(q.options || []).map(option => <label key={option} className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm"><input type="radio" name={`question-${q.id}`} checked={answers[q.id] === option} onChange={() => setAnswers(prev => ({ ...prev, [q.id]: option }))}/>{option}</label>)}</div>;
    if (q.response_type === 'multiple_choice') { let selected: string[] = []; try { selected = JSON.parse(answers[q.id] || '[]'); } catch { selected = []; } return <div className="grid gap-2">{(q.options || []).map(option => <label key={option} className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm"><input type="checkbox" checked={selected.includes(option)} onChange={event => { const values = event.target.checked ? [...selected, option] : selected.filter(value => value !== option); setAnswers(prev => ({ ...prev, [q.id]: JSON.stringify(values) })); }}/>{option}</label>)}</div>; }
    if (q.response_type === 'rating') return <select {...common}><option value="">Choose rating (1–5)</option>{[1,2,3,4,5].map(value => <option key={value} value={value}>{value}</option>)}</select>;
    if (q.response_type === 'acknowledgement') return <label className="flex items-start gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm"><input type="checkbox" checked={answers[q.id] === 'true'} onChange={event => setAnswers(prev => ({ ...prev, [q.id]: String(event.target.checked) }))}/><span>I acknowledge and confirm</span></label>;
    if (q.response_type === 'number') return <input {...common} type="number" step="any" />;
    if (q.response_type === 'yes_no') return <select {...common}><option value="">Choose an answer</option><option value="yes">Yes</option><option value="no">No</option></select>;
    if (q.response_type === 'date') return <input {...common} type="date" />;
    if (q.response_type === 'short_text') return <input {...common} />;
    return <textarea {...common} rows={3} />;
  };

  return <main className="mx-auto grid max-w-2xl gap-4 px-4 py-5">
    <button type="button" onClick={() => navigate('/profile')} className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600"><ArrowLeft size={16} /> Profile</button>
    <header><p className="text-xs font-bold uppercase tracking-wider text-blue-800">People · Staff exit</p><h1 className="mt-1 text-2xl font-bold text-gray-900">Resignation &amp; offboarding</h1><p className="mt-1 text-sm text-gray-600">Submit your resignation securely and follow the HR review and exit steps.</p></header>
    {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}{notice && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</div>}
    {loading ? <section className="rounded-xl border bg-white p-6 text-sm text-gray-600">Loading your offboarding details…</section> : request && !['rejected', 'withdrawn'].includes(request.status) ? <section className="grid gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4"><div><h2 className="font-bold text-gray-900">{niceStatus[request.status] || request.status}</h2><p className="mt-1 text-sm text-gray-600">Proposed last working day: {new Date(`${request.proposed_last_working_date.slice(0, 10)}T12:00:00`).toLocaleDateString()}</p></div><FileText className="text-blue-800" /></div>
      <p className="whitespace-pre-wrap text-sm text-gray-700">{request.letter_text}</p>{request.reason_for_leaving && <p className="text-sm text-gray-600">Reason: {request.reason_for_leaving}</p>}{request.hr_notes && <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700"><b>HR note:</b> {request.hr_notes}</p>}
      {request.letter_file_name && <button onClick={() => void downloadLetter()} className="justify-self-start rounded-lg border px-3 py-2 text-sm font-semibold">Download signed letter</button>}
      {request.status === 'offboarding' && <div className="grid gap-3 border-t pt-4"><h3 className="font-semibold">Exit questions</h3>{questions.length ? questions.map(q => <label key={q.id} className="grid gap-1.5 text-sm font-medium">{q.question_text}{Boolean(q.is_required) && <span className="text-red-700">Required</span>}{questionField(q)}</label>) : <p className="text-sm text-gray-600">HR has not added exit questions yet.</p>}{questions.length > 0 && <button onClick={() => void saveAnswers()} disabled={saving} className="justify-self-start rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Saving…' : 'Save answers'}</button>}</div>}
      {request.status === 'completed' && <div className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 size={18} />Offboarding is complete.</div>}
    </section> : <form onSubmit={submit} className="grid gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm"><h2 className="font-bold">Submit resignation</h2><p className="text-sm text-gray-600">Your account remains active while HR reviews your request. Attach a signed letter (PDF, DOC, or DOCX, up to 10 MB).</p><label className="grid gap-1.5 text-sm font-semibold">Resignation letter<textarea required rows={6} value={letter} onChange={e => setLetter(e.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2 font-normal" /></label><label className="grid gap-1.5 text-sm font-semibold">Proposed last working day<input required min={localDate()} type="date" value={lastDay} onChange={e => setLastDay(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 font-normal" /></label><label className="grid gap-1.5 text-sm font-semibold">Reason for leaving (optional)<input value={reason} onChange={e => setReason(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2 font-normal" /></label><label className="flex items-center gap-2 rounded-lg border border-dashed border-gray-400 p-3 text-sm"><Upload size={16} /><input required type="file" accept=".pdf,.doc,.docx" onChange={e => setFile(e.target.files?.[0] || null)} />{file?.name}</label><button disabled={saving} className="justify-self-start rounded-lg bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving ? 'Submitting…' : 'Submit to HR'}</button></form>}
  </main>;
}
