import React, { useEffect, useState } from 'react';
import { Download, FileText, Sparkles, Trash2, Upload } from 'lucide-react';
import api, { getApiErrorMessage } from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import {
  AlertBanner,
  ConfirmDialog,
  EmptyState,
  LoadingSpinner,
  Modal,
} from '../../components/ui/CommonUI';

const REPORT_CATEGORIES = ['Lab Result', 'Blood Panel', 'Imaging / Radiology', 'ECG / Cardiac', 'Discharge Summary', 'Other'];

export default function PatientReportsPage() {
  const [reports, setReports] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Lab Result');
  const [appointmentId, setAppointmentId] = useState('');
  const [file, setFile] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [summaryPreview, setSummaryPreview] = useState(null);

  const load = () => {
    setLoading(true);
    Promise.all([
      api.get('/reports'),
      api.get('/appointments?page_size=50'),
    ])
      .then(([repRes, apptRes]) => {
        setReports(repRes.data || []);
        setAppointments(apptRes.data?.items || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setFeedback({ type: 'error', text: 'Please select a PDF file.' });
      return;
    }
    setUploading(true);
    setFeedback({ type: '', text: '' });
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('category', category);
      if (appointmentId) formData.append('appointment_id', appointmentId);
      formData.append('file', file);

      await api.post('/reports/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadOpen(false);
      setTitle('');
      setAppointmentId('');
      setFile(null);
      setFeedback({ type: 'success', text: 'Medical report PDF uploaded and stored securely.' });
      load();
    } catch (err) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (rep) => {
    try {
      const res = await api.get(`/reports/${rep.id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = rep.original_filename || `${rep.report_code}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err, 'Failed to download report.') });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/reports/${deleteTarget.id}`);
      setFeedback({ type: 'success', text: `Report ${deleteTarget.report_code} removed.` });
      setDeleteTarget(null);
      load();
    } catch (err) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err) });
    }
  };

  const openSummaryPreview = async (rep) => {
    try {
      const res = await api.get(`/ai/reports/${rep.id}/summary-preview`);
      setSummaryPreview(res.data);
    } catch (err) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err) });
    }
  };

  return (
    <DashboardLayout title="Medical Reports" subtitle="Securely upload PDF diagnostic reports and share with treating physicians">
      <div className="space-y-5">
        <AlertBanner type={feedback.type} message={feedback.text} onClose={() => setFeedback({ type: '', text: '' })} />

        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-600">
            Accepted format: <strong>PDF only</strong> (max 10 MB). Stored securely behind authenticated access.
          </p>
          <button type="button" onClick={() => setUploadOpen(true)} className="btn-primary">
            <Upload className="w-4 h-4" />
            Upload Report PDF
          </button>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading reports..." />
        ) : reports.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No medical reports uploaded"
            description="Upload your blood panels, imaging PDFs, or lab results for your doctor to review."
            action={
              <button type="button" onClick={() => setUploadOpen(true)} className="btn-primary text-xs">
                Upload First Report
              </button>
            }
          />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Report Title</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Upload Date</th>
                    <th className="px-4 py-3">Size</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reports.map((rep) => (
                    <tr key={rep.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-700">
                        {rep.report_code}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#0F172A]">{rep.title}</p>
                        <p className="text-xs text-slate-400">{rep.original_filename}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-teal-50 text-[#0D9488]">
                          {rep.category}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{rep.upload_date}</td>
                      <td className="px-4 py-3.5 text-xs text-slate-500">
                        {(rep.file_size_bytes / 1024).toFixed(1)} KB
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openSummaryPreview(rep)}
                            className="btn-outline px-2.5 py-1 text-xs"
                            title="Extracted Text & AI Readiness Preview"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-[#0D9488]" />
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownload(rep)}
                            className="btn-outline px-2.5 py-1 text-xs"
                          >
                            <Download className="w-3.5 h-3.5 text-[#2563EB]" />
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(rep)}
                            className="btn-outline px-2.5 py-1 text-xs text-red-600 border-red-200 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Upload Modal */}
      <Modal isOpen={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload Medical Report (PDF)">
        <form onSubmit={handleUpload} className="space-y-4">
          <div>
            <label className="label-text">Report Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Complete Blood Count (CBC)"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Category *</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field">
              {REPORT_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Link to Appointment (Optional)</label>
            <select value={appointmentId} onChange={(e) => setAppointmentId(e.target.value)} className="input-field">
              <option value="">None</option>
              {appointments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.appointment_code} — {a.doctor_name} ({a.appointment_date})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">PDF Document *</label>
            <input
              type="file"
              accept=".pdf,application/pdf"
              required
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#2563EB] hover:file:bg-blue-100"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setUploadOpen(false)} className="btn-outline">
              Cancel
            </button>
            <button type="submit" disabled={uploading} className="btn-primary">
              {uploading ? 'Uploading...' : 'Upload PDF'}
            </button>
          </div>
        </form>
      </Modal>

      {/* AI Text Extraction Preview Modal */}
      <Modal
        isOpen={Boolean(summaryPreview)}
        onClose={() => setSummaryPreview(null)}
        title="Report Text Extraction & AI Integration Preview"
        maxWidth="max-w-xl"
      >
        {summaryPreview && (
          <div className="space-y-3 text-sm">
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
              {summaryPreview.disclaimer}
            </div>
            <p className="text-xs text-slate-600">{summaryPreview.summary}</p>
            {summaryPreview.preview_excerpt && (
              <div>
                <p className="text-xs font-semibold uppercase text-slate-400 mb-1">Sanitized Extracted Text Preview</p>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 max-h-48 overflow-y-auto whitespace-pre-wrap">
                  {summaryPreview.preview_excerpt}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Medical Report"
        message={`Permanently delete "${deleteTarget?.title}" (${deleteTarget?.report_code})?`}
        confirmLabel="Delete Report"
      />
    </DashboardLayout>
  );
}
