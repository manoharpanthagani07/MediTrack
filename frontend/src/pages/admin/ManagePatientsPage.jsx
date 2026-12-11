import React, { useEffect, useState } from 'react';
import { Edit2, Plus, Search, ShieldOff, ShieldCheck, Users } from 'lucide-react';
import api, { getApiErrorMessage } from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import {
  AlertBanner,
  ConfirmDialog,
  EmptyState,
  LoadingSpinner,
  Modal,
  Pagination,
  StatusBadge,
} from '../../components/ui/CommonUI';

const initialForm = {
  full_name: '',
  email: '',
  password: '',
  phone: '',
  date_of_birth: '',
  gender: '',
  blood_group: '',
  address: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
};

export default function ManagePatientsPage() {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [toggleTarget, setToggleTarget] = useState(null);
  const [banner, setBanner] = useState({ type: '', text: '' });

  const load = () => {
    setLoading(true);
    api
      .get('/admin/patients', {
        params: {
          search: search || undefined,
          is_active: activeFilter === '' ? undefined : activeFilter === 'true',
          sort_by: sortBy,
          sort_dir: sortDir,
          page,
          page_size: 10,
        },
      })
      .then((res) => {
        setPatients(res.data.items || []);
        setTotalPages(res.data.total_pages || 1);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [search, activeFilter, sortBy, sortDir, page]);

  const openCreate = () => {
    setEditing(null);
    setForm(initialForm);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      full_name: p.full_name || '',
      email: p.email || '',
      password: '',
      phone: p.phone || '',
      date_of_birth: p.date_of_birth || '',
      gender: p.gender || '',
      blood_group: p.blood_group || '',
      address: p.address || '',
      emergency_contact_name: p.emergency_contact_name || '',
      emergency_contact_phone: p.emergency_contact_phone || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        full_name: form.full_name,
        phone: form.phone || null,
        date_of_birth: form.date_of_birth || null,
        gender: form.gender || null,
        blood_group: form.blood_group || null,
        address: form.address || null,
        emergency_contact_name: form.emergency_contact_name || null,
        emergency_contact_phone: form.emergency_contact_phone || null,
      };
      if (editing) {
        await api.put(`/admin/patients/${editing.id}`, payload);
        setBanner({ type: 'success', text: `Updated patient ${editing.patient_code}.` });
      } else {
        await api.post('/admin/patients', {
          ...payload,
          email: form.email,
          password: form.password,
        });
        setBanner({ type: 'success', text: 'New patient account created.' });
      }
      setModalOpen(false);
      load();
    } catch (err) {
      setBanner({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActivation = async () => {
    if (!toggleTarget) return;
    const nextState = !toggleTarget.is_active;
    try {
      await api.patch(`/admin/users/${toggleTarget.user_id}/activation`, { is_active: nextState });
      setBanner({
        type: 'success',
        text: `${toggleTarget.full_name} account ${nextState ? 'activated' : 'deactivated'}.`,
      });
      setToggleTarget(null);
      load();
    } catch (err) {
      setBanner({ type: 'error', text: getApiErrorMessage(err) });
    }
  };

  return (
    <DashboardLayout title="Manage Patients" subtitle="Search, register, edit, and manage patient account access">
      <div className="space-y-5">
        <AlertBanner type={banner.type} message={banner.text} onClose={() => setBanner({ type: '', text: '' })} />

        <div className="card p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-3 flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search name, code, email, phone..."
                className="input-field pl-9"
              />
            </div>
            <select
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value);
                setPage(1);
              }}
              className="input-field w-40"
            >
              <option value="">All Accounts</option>
              <option value="true">Active Only</option>
              <option value="false">Deactivated</option>
            </select>
            <select
              value={`${sortBy}:${sortDir}`}
              onChange={(e) => {
                const [by, dir] = e.target.value.split(':');
                setSortBy(by);
                setSortDir(dir);
              }}
              className="input-field w-48"
            >
              <option value="created_at:desc">Newest First</option>
              <option value="full_name:asc">Name (A–Z)</option>
              <option value="patient_code:asc">Patient Code</option>
            </select>
          </div>
          <button type="button" onClick={openCreate} className="btn-primary text-xs">
            <Plus className="w-4 h-4" />
            Add Patient
          </button>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading patients..." />
        ) : patients.length === 0 ? (
          <EmptyState icon={Users} title="No patients found" description="Try adjusting your search or filter criteria." />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Patient</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Blood / Gender</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {patients.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#2563EB]">{p.patient_code}</td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#0F172A]">{p.full_name}</p>
                        <p className="text-xs text-slate-500">{p.email}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <p>{p.phone || '—'}</p>
                        <p className="text-slate-400">DOB: {p.date_of_birth || '—'}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {p.blood_group || '—'} • {p.gender || '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={p.is_active ? 'ACTIVE' : 'INACTIVE'} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex gap-2">
                          <button type="button" onClick={() => openEdit(p)} className="btn-outline px-2.5 py-1 text-xs">
                            <Edit2 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setToggleTarget(p)}
                            className={`btn-outline px-2.5 py-1 text-xs ${
                              p.is_active ? 'text-red-600 border-red-200 hover:bg-red-50' : 'text-emerald-600 border-emerald-200'
                            }`}
                          >
                            {p.is_active ? <ShieldOff className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                            {p.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
            </div>
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Patient (${editing.patient_code})` : 'Register New Patient'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="grid sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label className="label-text">Full Name *</label>
            <input type="text" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input-field" />
          </div>
          {!editing && (
            <>
              <div>
                <label className="label-text">Email *</label>
                <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field" />
              </div>
              <div>
                <label className="label-text">Initial Password *</label>
                <input type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input-field" />
              </div>
            </>
          )}
          <div>
            <label className="label-text">Phone</label>
            <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label-text">Date of Birth</label>
            <input type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label-text">Gender</label>
            <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="input-field">
              <option value="">Not specified</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
              <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
            </select>
          </div>
          <div>
            <label className="label-text">Blood Group</label>
            <select value={form.blood_group} onChange={(e) => setForm({ ...form, blood_group: e.target.value })} className="input-field">
              <option value="">Not specified</option>
              {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Address</label>
            <input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="input-field" />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-outline">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Patient'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleToggleActivation}
        danger={Boolean(toggleTarget?.is_active)}
        title={toggleTarget?.is_active ? 'Deactivate Patient Account' : 'Activate Patient Account'}
        message={`Are you sure you want to ${toggleTarget?.is_active ? 'deactivate' : 'activate'} ${toggleTarget?.full_name}'s account?`}
        confirmLabel={toggleTarget?.is_active ? 'Deactivate' : 'Activate'}
      />
    </DashboardLayout>
  );
}
