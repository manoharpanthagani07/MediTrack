import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Pill, Save, User } from 'lucide-react';
import api, { getApiErrorMessage } from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { AlertBanner, LoadingSpinner, StatusBadge } from '../../components/ui/CommonUI';

export default function ConsultationWorkspacePage() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();

  const [appointment, setAppointment] = useState(null);
  const [existingRecord, setExistingRecord] = useState(null);
  const [form, setForm] = useState({
    diagnosis: '',
    consultation_notes: '',
    observations: '',
    vitals_bp: '',
    vitals_hr: '',
    vitals_temp: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    setLoading(true);
    Promise.all([
      api.get(`/appointments/${appointmentId}`),
      api.get(`/medical-records`, { params: { appointment_id: appointmentId } }),
    ])
      .then(([apptRes, recRes]) => {
        setAppointment(apptRes.data);
        const rec = recRes.data?.[0] || null;
        if (rec) {
          setExistingRecord(rec);
          setForm({
            diagnosis: rec.diagnosis || '',
            consultation_notes: rec.consultation_notes || '',
            observations: rec.observations || '',
            vitals_bp: rec.vitals_bp || '',
            vitals_hr: rec.vitals_hr || '',
            vitals_temp: rec.vitals_temp || '',
          });
        }
      })
      .catch((err) => setMsg({ type: 'error', text: getApiErrorMessage(err) }))
      .finally(() => setLoading(false));
  }, [appointmentId]);

  const handleSaveRecord = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg({ type: '', text: '' });
    try {
      if (existingRecord) {
        const res = await api.put(`/medical-records/${existingRecord.id}`, form);
        setExistingRecord(res.data);
        setMsg({ type: 'success', text: 'Consultation medical record updated.' });
      } else {
        const res = await api.post('/medical-records', {
          appointment_id: Number(appointmentId),
          ...form,
        });
        setExistingRecord(res.data);
        setMsg({ type: 'success', text: 'Consultation medical record saved.' });
      }
    } catch (err) {
      setMsg({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleMarkCompleted = async () => {
    try {
      const res = await api.patch(`/appointments/${appointmentId}/status`, { status: 'COMPLETED' });
      setAppointment(res.data);
      setMsg({ type: 'success', text: 'Appointment marked as COMPLETED.' });
    } catch (err) {
      setMsg({ type: 'error', text: getApiErrorMessage(err) });
    }
  };

  return (
    <DashboardLayout
      title="Consultation Workspace"
      subtitle="Document clinical vitals, diagnosis, consultation notes, and complete the visit"
    >
      {loading ? (
        <LoadingSpinner label="Opening consultation workspace..." />
      ) : !appointment ? (
        <AlertBanner type="error" message={msg.text || 'Appointment not found.'} />
      ) : (
        <div className="max-w-4xl space-y-5">
          <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg({ type: '', text: '' })} />

          <div className="card p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-[#2563EB]">
                  {appointment.appointment_code}
                </span>
                <StatusBadge status={appointment.status} />
              </div>
              <h2 className="mt-1 text-lg font-bold text-[#0F172A]">
                Patient: {appointment.patient_name} ({appointment.patient_code})
              </h2>
              <p className="text-xs text-slate-500">
                {appointment.appointment_date} • {appointment.start_time.slice(0, 5)} – {appointment.end_time.slice(0, 5)}
              </p>
              <p className="mt-1.5 text-xs text-slate-700">
                <span className="font-semibold">Visit Reason:</span> {appointment.reason}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link to={`/doctor/patients/${appointment.patient_id}`} className="btn-outline text-xs">
                <User className="w-3.5 h-3.5" />
                Patient History
              </Link>
              <Link to={`/doctor/prescriptions/new/${appointment.id}`} className="btn-secondary text-xs">
                <Pill className="w-3.5 h-3.5" />
                Create Prescription
              </Link>
              {appointment.status === 'CONFIRMED' && (
                <button type="button" onClick={handleMarkCompleted} className="btn-primary text-xs">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark Completed
                </button>
              )}
            </div>
          </div>

          <div className="card p-6">
            <h3 className="text-base font-bold text-[#0F172A] mb-4">
              {existingRecord ? `Clinical Record (${existingRecord.record_code})` : 'New Consultation Record'}
            </h3>

            <form onSubmit={handleSaveRecord} className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="label-text">Blood Pressure</label>
                  <input
                    type="text"
                    value={form.vitals_bp}
                    onChange={(e) => setForm({ ...form, vitals_bp: e.target.value })}
                    placeholder="e.g. 120/80 mmHg"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Heart Rate</label>
                  <input
                    type="text"
                    value={form.vitals_hr}
                    onChange={(e) => setForm({ ...form, vitals_hr: e.target.value })}
                    placeholder="e.g. 74 bpm"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Temperature</label>
                  <input
                    type="text"
                    value={form.vitals_temp}
                    onChange={(e) => setForm({ ...form, vitals_temp: e.target.value })}
                    placeholder="e.g. 98.6 F"
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label className="label-text">Doctor-Entered Diagnosis *</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={form.diagnosis}
                  onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
                  placeholder="Primary clinical diagnosis..."
                  className="input-field"
                />
              </div>

              <div>
                <label className="label-text">Consultation Notes *</label>
                <textarea
                  rows={4}
                  required
                  minLength={3}
                  value={form.consultation_notes}
                  onChange={(e) => setForm({ ...form, consultation_notes: e.target.value })}
                  placeholder="History of present illness, evaluation, and treatment plan..."
                  className="input-field"
                />
              </div>

              <div>
                <label className="label-text">Clinical Observations</label>
                <textarea
                  rows={3}
                  value={form.observations}
                  onChange={(e) => setForm({ ...form, observations: e.target.value })}
                  placeholder="Physical examination findings and follow-up guidance..."
                  className="input-field"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <button type="button" onClick={() => navigate('/doctor/appointments')} className="btn-outline">
                  Back to Appointments
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  <Save className="w-4 h-4" />
                  {saving ? 'Saving...' : existingRecord ? 'Update Medical Record' : 'Save Medical Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
