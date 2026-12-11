import React, { useEffect, useState } from 'react';
import api, { getApiErrorMessage } from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { AlertBanner, LoadingSpinner } from '../../components/ui/CommonUI';
import { useAuth } from '../../context/AuthContext';

export default function PatientProfilePage() {
  const { refreshUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    api
      .get('/patients/me/profile')
      .then((res) => {
        setProfile(res.data);
        setForm({
          full_name: res.data.full_name || '',
          phone: res.data.phone || '',
          date_of_birth: res.data.date_of_birth || '',
          gender: res.data.gender || '',
          blood_group: res.data.blood_group || '',
          address: res.data.address || '',
          emergency_contact_name: res.data.emergency_contact_name || '',
          emergency_contact_phone: res.data.emergency_contact_phone || '',
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const payload = {
        ...form,
        date_of_birth: form.date_of_birth || null,
        gender: form.gender || null,
      };
      const res = await api.put('/patients/me/profile', payload);
      setProfile(res.data);
      await refreshUser();
      setStatusMsg({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setStatusMsg({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="My Profile" subtitle="View and update your personal and emergency contact details">
      {loading ? (
        <LoadingSpinner label="Loading profile..." />
      ) : (
        <div className="max-w-3xl space-y-5">
          <div className="card p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Patient Identifier</p>
              <p className="text-lg font-bold font-mono text-[#2563EB]">{profile?.patient_code}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Registered Email</p>
              <p className="text-sm font-medium text-[#0F172A]">{profile?.email}</p>
            </div>
          </div>

          <div className="card p-6">
            <AlertBanner
              type={statusMsg.type}
              message={statusMsg.text}
              onClose={() => setStatusMsg({ type: '', text: '' })}
            />

            <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                <label className="label-text">Phone Number</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="input-field"
                />
              </div>

              <div>
                <label className="label-text">Date of Birth</label>
                <input
                  type="date"
                  value={form.date_of_birth}
                  onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                  className="input-field"
                />
              </div>

              <div>
                <label className="label-text">Gender</label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="input-field"
                >
                  <option value="">Not specified</option>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                  <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                </select>
              </div>

              <div>
                <label className="label-text">Blood Group</label>
                <select
                  value={form.blood_group}
                  onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
                  className="input-field"
                >
                  <option value="">Not specified</option>
                  {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label-text">Emergency Contact Name</label>
                <input
                  type="text"
                  value={form.emergency_contact_name}
                  onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })}
                  className="input-field"
                />
              </div>

              <div>
                <label className="label-text">Emergency Contact Phone</label>
                <input
                  type="text"
                  value={form.emergency_contact_phone}
                  onChange={(e) => setForm({ ...form, emergency_contact_phone: e.target.value })}
                  className="input-field"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="label-text">Address</label>
                <textarea
                  rows={2}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="input-field"
                />
              </div>

              <div className="sm:col-span-2 flex justify-end pt-2">
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Saving Changes...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
