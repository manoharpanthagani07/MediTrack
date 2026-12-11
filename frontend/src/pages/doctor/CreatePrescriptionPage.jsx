import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download, Pill, Plus, Trash2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { AlertBanner, LoadingSpinner } from '../../components/ui/CommonUI';

const emptyItem = () => ({
  medicine_name: '',
  dosage: '',
  frequency: '',
  duration: '',
  instructions: '',
});

export default function CreatePrescriptionPage() {
  const { appointmentId } = useParams();
  const [appointment, setAppointment] = useState(null);
  const [existingList, setExistingList] = useState([]);
  const [items, setItems] = useState([emptyItem()]);
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  const load = () => {
    setLoading(true);
    Promise.all([
      api.get(`/appointments/${appointmentId}`),
      api.get('/prescriptions', { params: { appointment_id: appointmentId } }),
    ])
      .then(([apptRes, rxRes]) => {
        setAppointment(apptRes.data);
        setExistingList(rxRes.data || []);
      })
      .catch((err) => setMsg({ type: 'error', text: getApiErrorMessage(err) }))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [appointmentId]);

  const updateItem = (idx, field, val) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: val } : it)));
  };

  const addRow = () => setItems((prev) => [...prev, emptyItem()]);
  const removeRow = (idx) => setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await api.post('/prescriptions', {
        appointment_id: Number(appointmentId),
        additional_notes: additionalNotes || null,
        items,
      });
      setMsg({ type: 'success', text: `Prescription ${res.data.prescription_code} created and patient notified.` });
      setItems([emptyItem()]);
      setAdditionalNotes('');
      load();
    } catch (err) {
      setMsg({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const downloadPdf = async (rx) => {
    const res = await api.get(`/prescriptions/${rx.id}/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${rx.prescription_code}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout
      title="Digital Prescription Builder"
      subtitle="Issue structured multi-item prescriptions for authorized consultations"
    >
      {loading ? (
        <LoadingSpinner label="Loading consultation details..." />
      ) : !appointment ? (
        <AlertBanner type="error" message={msg.text || 'Appointment not found.'} />
      ) : (
        <div className="max-w-4xl space-y-6">
          <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg({ type: '', text: '' })} />

          <div className="card p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-mono text-[#2563EB]">{appointment.appointment_code}</p>
              <h2 className="text-lg font-bold text-[#0F172A]">
                Patient: {appointment.patient_name} ({appointment.patient_code})
              </h2>
              <p className="text-xs text-slate-500">Consultation Date: {appointment.appointment_date}</p>
            </div>
            <Link to={`/doctor/consultation/${appointment.id}`} className="btn-outline text-xs">
              Back to Consultation Workspace
            </Link>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#0F172A] flex items-center gap-2">
                <Pill className="w-4 h-4 text-[#0D9488]" />
                New Prescription Items
              </h3>
              <button type="button" onClick={addRow} className="btn-outline text-xs px-3 py-1.5">
                <Plus className="w-3.5 h-3.5" />
                Add Medicine
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {items.map((item, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase text-slate-500">Medicine #{idx + 1}</span>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRow(idx)}
                        className="text-xs text-red-600 hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="label-text">Medicine Name *</label>
                      <input
                        type="text"
                        required
                        value={item.medicine_name}
                        onChange={(e) => updateItem(idx, 'medicine_name', e.target.value)}
                        placeholder="e.g. Amoxicillin"
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="label-text">Dosage *</label>
                      <input
                        type="text"
                        required
                        value={item.dosage}
                        onChange={(e) => updateItem(idx, 'dosage', e.target.value)}
                        placeholder="e.g. 500 mg"
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="label-text">Frequency *</label>
                      <input
                        type="text"
                        required
                        value={item.frequency}
                        onChange={(e) => updateItem(idx, 'frequency', e.target.value)}
                        placeholder="e.g. Twice daily"
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="label-text">Duration *</label>
                      <input
                        type="text"
                        required
                        value={item.duration}
                        onChange={(e) => updateItem(idx, 'duration', e.target.value)}
                        placeholder="e.g. 7 days"
                        className="input-field"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="label-text">Instructions</label>
                    <input
                      type="text"
                      value={item.instructions}
                      onChange={(e) => updateItem(idx, 'instructions', e.target.value)}
                      placeholder="e.g. Take after meals with a full glass of water"
                      className="input-field"
                    />
                  </div>
                </div>
              ))}

              <div>
                <label className="label-text">Additional Notes</label>
                <textarea
                  rows={2}
                  value={additionalNotes}
                  onChange={(e) => setAdditionalNotes(e.target.value)}
                  placeholder="Follow-up recommendations or precautionary guidance..."
                  className="input-field"
                />
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Issuing Prescription...' : 'Issue Digital Prescription'}
                </button>
              </div>
            </form>
          </div>

          {existingList.length > 0 && (
            <div className="card p-5 space-y-3">
              <h3 className="text-base font-bold text-[#0F172A]">Issued Prescriptions for This Appointment</h3>
              {existingList.map((rx) => (
                <div key={rx.id} className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs font-bold text-[#2563EB]">{rx.prescription_code}</p>
                    <p className="text-xs text-slate-600 mt-1">
                      {rx.items.map((i) => `${i.medicine_name} (${i.dosage})`).join(', ')}
                    </p>
                  </div>
                  <button type="button" onClick={() => downloadPdf(rx)} className="btn-outline text-xs px-3 py-1.5">
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
