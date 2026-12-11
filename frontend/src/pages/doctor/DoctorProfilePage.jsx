import React, { useEffect, useState } from 'react';
import api, { getApiErrorMessage } from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { AlertBanner, LoadingSpinner } from '../../components/ui/CommonUI';
import { useAuth } from '../../context/AuthContext';

export default function DoctorProfilePage() {
  const { refreshUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    Promise.all([api.get('/doctors/me/profile'), api.get('/departments?active_only=true')])
      .then(([docRes, deptRes]) => {
        setProfile(docRes.data);
        setDepartments(deptRes.data || []);
        setForm({
          full_name: docRes.data.full_name || '',
          department_id: docRes.data.department_id || '',
          qualification: docRes.data.qualification || '',
          specialization: docRes.data.specialization || '',
          experience_years: docRes.data.experience_years ?? 0,
          consultation_fee: docRes.data.consultation_fee ?? 0,
          phone: docRes.data.phone || '',
          bio: docRes.data.bio || '',
          is_available: docRes.data.is_available,
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await api.put('/doctors/me/profile', {
        ...form,
        department_id: Number(form.department_id),
        experience_years: Number(form.experience_years),
        consultation_fee: Number(form.consultation_fee),
      });
      setProfile(res.data);
      await refreshUser();
      setMsg({ type: 'success', text: 'Doctor profile updated successfully.' });
    } catch (err) {
      setMsg({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Doctor Profile" subtitle="Manage your professional credentials, consultation fee, and availability">
      {loading ? (
        <LoadingSpinner label="Loading doctor profile..." />
      ) : (
        <div className="max-w-3xl space-y-5">
          <div className="card p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase text-slate-400">Doctor Code</p>
              <p className="text-lg font-bold font-mono text-[#2563EB]">{profile?.doctor_code}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-400">Email</p>
              <p className="text-sm font-medium text-[#0F172A]">{profile?.email}</p>
            </div>
          </div>

          <div className="card p-6">
            <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg({ type: '', text: '' })} />
            <form onSubmit={handleSave} className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="label-text">Full Name</label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="input-field"
                />
              </div>

              <div>
                <label className="label-text">Department</label>
                <select
                  value={form.department_id}
                  onChange={(e) => setForm({ ...form, department_id: e.target.value })}
                  className="input-field"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label-text">Specialization</label>
                <input
                  type="text"
                  required
                  value={form.specialization}
                  onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                  className="input-field"
                />
              </div>

              <div>
                <label className="label-text">Qualification</label>
                <input
                  type="text"
                  required
                  value={form.qualification}
                  onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                  className="input-field"
                />
              </div>

              <div>
                <label className="label-text">Phone</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="input-field"
                />
              </div>

              <div>
                <label className="label-text">Experience (Years)</label>
                <input
                  type="number"
                  min={0}
                  max={70}
                  value={form.experience_years}
                  onChange={(e) => setForm({ ...form, experience_years: e.target.value })}
                  className="input-field"
                />
              </div>

              <div>
                <label className="label-text">Consultation Fee ($)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={form.consultation_fee}
                  onChange={(e) => setForm({ ...form, consultation_fee: e.target.value })}
                  className="input-field"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="label-text">Professional Bio</label>
                <textarea
                  rows={3}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  className="input-field"
                />
              </div>

              <div className="sm:col-span-2 flex items-center gap-2.5 pt-1">
                <input
                  id="doc-available"
                  type="checkbox"
                  checked={Boolean(form.is_available)}
                  onChange={(e) => setForm({ ...form, is_available: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-[#2563EB]"
                />
                <label htmlFor="doc-available" className="text-sm font-medium text-slate-700">
                  Accepting new appointment bookings
                </label>
              </div>

              <div className="sm:col-span-2 flex justify-end pt-2">
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Saving...' : 'Save Doctor Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
