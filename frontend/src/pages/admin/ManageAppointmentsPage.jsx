import React, { useEffect, useState } from 'react';
import { Calendar, Search } from 'lucide-react';
import api, { getApiErrorMessage } from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import {
  AlertBanner,
  ConfirmDialog,
  EmptyState,
  LoadingSpinner,
  Pagination,
  StatusBadge,
} from '../../components/ui/CommonUI';

export default function ManageAppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({ type: '', text: '' });
  const [actionTarget, setActionTarget] = useState(null);

  useEffect(() => {
    api.get('/departments').then((r) => setDepartments(r.data || [])).catch(() => {});
  }, []);

  const load = () => {
    setLoading(true);
    api
      .get('/appointments', {
        params: {
          search: search || undefined,
          status: statusFilter || undefined,
          department_id: deptFilter || undefined,
          page,
          page_size: 15,
        },
      })
      .then((res) => {
        setAppointments(res.data.items || []);
        setTotalPages(res.data.total_pages || 1);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [search, statusFilter, deptFilter, page]);

  const confirmUpdate = async () => {
    if (!actionTarget) return;
    try {
      await api.patch(`/appointments/${actionTarget.id}/status`, {
        status: actionTarget.targetStatus,
        note: 'Updated by hospital administrator',
      });
      setBanner({
        type: 'success',
        text: `Appointment ${actionTarget.code} updated to ${actionTarget.targetStatus}.`,
      });
      setActionTarget(null);
      load();
    } catch (err) {
      setBanner({ type: 'error', text: getApiErrorMessage(err) });
    }
  };

  return (
    <DashboardLayout title="Manage Appointments" subtitle="Hospital-wide appointment monitoring and administrative status management">
      <div className="space-y-5">
        <AlertBanner type={banner.type} message={banner.text} onClose={() => setBanner({ type: '', text: '' })} />

        <div className="card p-4 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search code, patient, doctor..."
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
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="input-field w-44"
          >
            <option value="">All Statuses</option>
            {['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'REJECTED', 'NO_SHOW'].map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading appointments..." />
        ) : appointments.length === 0 ? (
          <EmptyState icon={Calendar} title="No appointments matched" description="Try clearing filters." />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Patient</th>
                    <th className="px-4 py-3">Doctor & Dept</th>
                    <th className="px-4 py-3">Date & Slot</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {appointments.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-700">{a.appointment_code}</td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#0F172A]">{a.patient_name}</p>
                        <p className="text-xs text-slate-400 font-mono">{a.patient_code}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[#0F172A]">{a.doctor_name}</p>
                        <p className="text-xs text-[#0D9488]">{a.department_name}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-semibold text-[#0F172A]">{a.appointment_date}</p>
                        <p className="text-slate-500">{a.start_time.slice(0, 5)} – {a.end_time.slice(0, 5)}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={a.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex gap-1.5">
                          {a.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() =>
                                setActionTarget({ id: a.id, code: a.appointment_code, targetStatus: 'CONFIRMED', danger: false })
                              }
                              className="btn-secondary px-2.5 py-1 text-xs"
                            >
                              Confirm
                            </button>
                          )}
                          {(a.status === 'PENDING' || a.status === 'CONFIRMED') && (
                            <button
                              type="button"
                              onClick={() =>
                                setActionTarget({ id: a.id, code: a.appointment_code, targetStatus: 'CANCELLED', danger: true })
                              }
                              className="btn-outline px-2.5 py-1 text-xs text-red-600 border-red-200"
                            >
                              Cancel
                            </button>
                          )}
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

      <ConfirmDialog
        isOpen={Boolean(actionTarget)}
        onClose={() => setActionTarget(null)}
        onConfirm={confirmUpdate}
        danger={Boolean(actionTarget?.danger)}
        title="Update Appointment Status"
        message={`Change appointment ${actionTarget?.code} status to ${actionTarget?.targetStatus}?`}
        confirmLabel="Confirm Update"
      />
    </DashboardLayout>
  );
}
