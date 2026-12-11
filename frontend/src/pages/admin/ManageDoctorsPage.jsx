import React, { useEffect, useState } from 'react';
import { Edit2, Plus, Search, ShieldCheck, ShieldOff, Stethoscope } from 'lucide-react';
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
  email: '',
  password: '',
  department_id: '',
  full_name: '',
  qualification: '',
  specialization: '',
  experience_years: 0,
  consultation_fee: 100,
  phone: '',
  bio: '',
  is_available: true,
};

export default function ManageDoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [toggleTarget, setToggleTarget] = useState(null);
  const [banner, setBanner] = useState({ type: '', text: '' });

  useEffect(() => {
    api.get('/departments').then((r) => setDepartments(r.data || [])).catch(() => {});
  }, []);

  const load = () => {
    setLoading(true);
    api
      .get('/admin/doctors', {
        params: {
          search: search || undefined,
          department_id: deptFilter || undefined,
          is_active: activeFilter === '' ? undefined : activeFilter === 'true',
          page,
          page_size: 10,
        },
      })
      .then((res) => {
        setDoctors(res.data.items || []);
        setTotalPages(res.data.total_pages || 1);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [search, deptFilter, activeFilter, page]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...initialForm, department_id: departments[0]?.id || '' });
    setModalOpen(true);
  };

  const openEdit = (d) => {
    setEditing(d);
    setForm({
      email: d.email || '',
      password: '',
      department_id: d.department_id,
      full_name: d.full_name,
      qualification: d.qualification,
      specialization: d.specialization,
      experience_years: d.experience_years,
      consultation_fee: d.consultation_fee,
      phone: d.phone || '',
      bio: d.bio || '',
      is_available: d.is_available,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const common = {
        department_id: Number(form.department_id),
        full_name: form.full_name,
        qualification: form.qualification,
        specialization: form.specialization,
        experience_years: Number(form.experience_years),
        consultation_fee: Number(form.consultation_fee),
        phone: form.phone || null,
        bio: form.bio || null,
        is_available: Boolean(form.is_available),
      };
      if (editing) {
        await api.put(`/admin/doctors/${editing.id}`, common);
        setBanner({ type: 'success', text: `Updated ${editing.full_name}.` });
      } else {
        await api.post('/admin/doctors', {
          ...common,
          email: form.email,
          password: form.password,
        });
        setBanner({ type: 'success', text: 'New doctor onboarded with default Mon–Fri schedule.' });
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
    <DashboardLayout title="Manage Doctors" subtitle="Onboard physicians, assign departments, and control account status">
      <div className="space-y-5">
        <AlertBanner type={banner.type} message={banner.text} onClose={() => setBanner({ type: '', text: '' })} />

        <div className="card p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-3 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search doctor name, code, specialization..."
                className="input-field pl-9"
              />
            </div>
            <select
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value);
                setPage(1);
              }}
              className="input-field w-48"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
            <select
              value={activeFilter}
              onChange={(e) => {
                setActiveFilter(e.target.value);
                setPage(1);
              }}
              className="input-field w-40"
            >
              <option value="">All Statuses</option>
              <option value="true">Active</option>
              <option value="false">Deactivated</option>
            </select>
          </div>
          <button type="button" onClick={openCreate} className="btn-primary text-xs">
            <Plus className="w-4 h-4" />
            Add Doctor
          </button>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading doctors..." />
        ) : doctors.length === 0 ? (
          <EmptyState icon={Stethoscope} title="No doctors found" description="Adjust search filters or add a new doctor." />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Doctor</th>
                    <th className="px-4 py-3">Department & Specialization</th>
                    <th className="px-4 py-3">Fee / Exp.</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {doctors.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#2563EB]">{d.doctor_code}</td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#0F172A]">{d.full_name}</p>
                        <p className="text-xs text-slate-500">{d.email}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-semibold text-[#0D9488]">{d.department_name}</p>
                        <p className="text-xs text-slate-600">{d.specialization}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-semibold">${Number(d.consultation_fee).toFixed(2)}</p>
                        <p className="text-slate-400">{d.experience_years} yrs</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={d.is_active ? 'ACTIVE' : 'INACTIVE'} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex gap-2">
                          <button type="button" onClick={() => openEdit(d)} className="btn-outline px-2.5 py-1 text-xs">
                            <Edit2 className="w-3.5 h-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setToggleTarget(d)}
                            className={`btn-outline px-2.5 py-1 text-xs ${
                              d.is_active ? 'text-red-600 border-red-200 hover:bg-red-50' : 'text-emerald-600 border-emerald-200'
                            }`}
                          >
                            {d.is_active ? <ShieldOff className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                            {d.is_active ? 'Deactivate' : 'Activate'}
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
        title={editing ? `Edit Doctor (${editing.doctor_code})` : 'Onboard New Doctor'}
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
            <label className="label-text">Department *</label>
            <select required value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })} className="input-field">
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Qualification *</label>
            <input type="text" required value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} placeholder="MD, FACC" className="input-field" />
          </div>
          <div>
            <label className="label-text">Specialization *</label>
            <input type="text" required value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label-text">Phone</label>
            <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label-text">Experience (Years)</label>
            <input type="number" min={0} value={form.experience_years} onChange={(e) => setForm({ ...form, experience_years: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label-text">Consultation Fee ($)</label>
            <input type="number" min={0} step="0.01" value={form.consultation_fee} onChange={(e) => setForm({ ...form, consultation_fee: e.target.value })} className="input-field" />
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Bio</label>
            <textarea rows={2} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="input-field" />
          </div>
          <div className="sm:col-span-2 flex items-center gap-2">
            <input
              id="admin-doc-avail"
              type="checkbox"
              checked={Boolean(form.is_available)}
              onChange={(e) => setForm({ ...form, is_available: e.target.checked })}
            />
            <label htmlFor="admin-doc-avail" className="text-sm text-slate-700">Available for booking</label>
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-outline">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Doctor'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleToggleActivation}
        danger={Boolean(toggleTarget?.is_active)}
        title={toggleTarget?.is_active ? 'Deactivate Doctor Account' : 'Activate Doctor Account'}
        message={`Are you sure you want to ${toggleTarget?.is_active ? 'deactivate' : 'activate'} ${toggleTarget?.full_name}?`}
        confirmLabel={toggleTarget?.is_active ? 'Deactivate' : 'Activate'}
      />
    </DashboardLayout>
  );
}
