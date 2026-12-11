import React, { useEffect, useState } from 'react';
import { Building2, Edit2, Plus, Search } from 'lucide-react';
import api, { getApiErrorMessage } from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import {
  AlertBanner,
  ConfirmDialog,
  EmptyState,
  LoadingSpinner,
  Modal,
  StatusBadge,
} from '../../components/ui/CommonUI';

export default function ManageDepartmentsPage() {
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', description: '', is_active: true });
  const [saving, setSaving] = useState(false);
  const [toggleTarget, setToggleTarget] = useState(null);
  const [banner, setBanner] = useState({ type: '', text: '' });

  const load = () => {
    setLoading(true);
    api
      .get('/departments', { params: { search: search || undefined } })
      .then((res) => setDepartments(res.data || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [search]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', code: '', description: '', is_active: true });
    setModalOpen(true);
  };

  const openEdit = (d) => {
    setEditing(d);
    setForm({ name: d.name, code: d.code, description: d.description || '', is_active: d.is_active });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/departments/${editing.id}`, form);
        setBanner({ type: 'success', text: `Department ${form.name} updated.` });
      } else {
        await api.post('/departments', form);
        setBanner({ type: 'success', text: `Department ${form.name} created.` });
      }
      setModalOpen(false);
      load();
    } catch (err) {
      setBanner({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const confirmToggle = async () => {
    if (!toggleTarget) return;
    try {
      await api.put(`/departments/${toggleTarget.id}`, { is_active: !toggleTarget.is_active });
      setBanner({ type: 'success', text: `Department ${toggleTarget.name} status updated.` });
      setToggleTarget(null);
      load();
    } catch (err) {
      setBanner({ type: 'error', text: getApiErrorMessage(err) });
    }
  };

  return (
    <DashboardLayout title="Manage Departments" subtitle="Create, edit, and organize clinical departments">
      <div className="space-y-5">
        <AlertBanner type={banner.type} message={banner.text} onClose={() => setBanner({ type: '', text: '' })} />

        <div className="card p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search department name or code..."
              className="input-field pl-9"
            />
          </div>
          <button type="button" onClick={openCreate} className="btn-primary text-xs">
            <Plus className="w-4 h-4" />
            New Department
          </button>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading departments..." />
        ) : departments.length === 0 ? (
          <EmptyState icon={Building2} title="No departments found" description="Create your first clinical department." />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Department Name</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Doctors</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {departments.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-[#0D9488]">{d.code}</td>
                      <td className="px-4 py-3.5 font-semibold text-[#0F172A]">{d.name}</td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 max-w-md">{d.description || '—'}</td>
                      <td className="px-4 py-3.5 font-semibold text-slate-700">{d.doctor_count}</td>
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
                              d.is_active ? 'text-red-600 border-red-200' : 'text-emerald-600 border-emerald-200'
                            }`}
                          >
                            {d.is_active ? 'Deactivate' : 'Activate'}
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

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Department' : 'Create Department'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="label-text">Department Name *</label>
            <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label-text">Department Code *</label>
            <input type="text" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="e.g. CARD" className="input-field" />
          </div>
          <div>
            <label className="label-text">Description</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-field" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-outline">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save Department'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={confirmToggle}
        danger={Boolean(toggleTarget?.is_active)}
        title={toggleTarget?.is_active ? 'Deactivate Department' : 'Activate Department'}
        message={`Are you sure you want to ${toggleTarget?.is_active ? 'deactivate' : 'activate'} ${toggleTarget?.name}?`}
        confirmLabel="Confirm"
      />
    </DashboardLayout>
  );
}
