import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Check, FilePlus2, Pill, Search, UserCheck, X } from 'lucide-react';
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

export default function DoctorAppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({ type: '', text: '' });
  const [confirmAction, setConfirmAction] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    api
      .get('/appointments', {
        params: {
          status: statusFilter || undefined,
          search: search || undefined,
          page,
          page_size: 12,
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
  }, [statusFilter, search, page]);

  const executeStatusUpdate = async () => {
    if (!confirmAction) return;
    setBusy(true);
    try {
      await api.patch(`/appointments/${confirmAction.id}/status`, {
        status: confirmAction.targetStatus,
      });
      setBanner({
        type: 'success',
        text: `Appointment ${confirmAction.code} updated to ${confirmAction.targetStatus}.`,
      });
      setConfirmAction(null);
      load();
    } catch (err) {
      setBanner({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardLayout
      title="Doctor Appointments"
      subtitle="Confirm requests, open consultation workspaces, and issue digital prescriptions"
    >
      <div className="space-y-5">
        <AlertBanner type={banner.type} message={banner.text} onClose={() => setBanner({ type: '', text: '' })} />

        <div className="card p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search patient name, appointment code, or reason..."
              className="input-field pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="input-field sm:w-48"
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
          <EmptyState icon={Calendar} title="No appointments found" description="Adjust filters or check back later." />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Patient</th>
                    <th className="px-4 py-3">Date & Time</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {appointments.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-700">
                        {a.appointment_code}
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          to={`/doctor/patients/${a.patient_id}`}
                          className="font-semibold text-[#2563EB] hover:underline"
                        >
                          {a.patient_name}
                        </Link>
                        <p className="text-xs text-slate-400 font-mono">{a.patient_code}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[#0F172A]">{a.appointment_date}</p>
                        <p className="text-xs text-slate-500">
                          {a.start_time.slice(0, 5)} – {a.end_time.slice(0, 5)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge status={a.status} />
                          {a.reschedule_requested && (
                            <span className="text-[10px] font-semibold bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded">
                              Reschedule Note
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 max-w-xs">
                        <p className="line-clamp-2">{a.reason}</p>
                        {a.reschedule_note && (
                          <p className="text-amber-700 mt-1">Reschedule: {a.reschedule_note}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          {a.status === 'PENDING' && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmAction({
                                    id: a.id,
                                    code: a.appointment_code,
                                    targetStatus: 'CONFIRMED',
                                    title: 'Confirm Appointment',
                                    message: `Confirm appointment ${a.appointment_code} with ${a.patient_name}?`,
                                    danger: false,
                                  })
                                }
                                className="btn-secondary px-2.5 py-1 text-xs"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmAction({
                                    id: a.id,
                                    code: a.appointment_code,
                                    targetStatus: 'REJECTED',
                                    title: 'Reject Appointment',
                                    message: `Reject appointment request ${a.appointment_code}?`,
                                    danger: true,
                                  })
                                }
                                className="btn-outline px-2.5 py-1 text-xs text-red-600 border-red-200 hover:bg-red-50"
                              >
                                <X className="w-3.5 h-3.5" />
                                Reject
                              </button>
                            </>
                          )}

                          {(a.status === 'CONFIRMED' || a.status === 'COMPLETED') && (
                            <>
                              <Link
                                to={`/doctor/consultation/${a.id}`}
                                className="btn-outline px-2.5 py-1 text-xs"
                              >
                                <FilePlus2 className="w-3.5 h-3.5 text-[#2563EB]" />
                                Consultation
                              </Link>
                              <Link
                                to={`/doctor/prescriptions/new/${a.id}`}
                                className="btn-outline px-2.5 py-1 text-xs"
                              >
                                <Pill className="w-3.5 h-3.5 text-[#0D9488]" />
                                Rx
                              </Link>
                            </>
                          )}

                          {a.status === 'CONFIRMED' && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmAction({
                                    id: a.id,
                                    code: a.appointment_code,
                                    targetStatus: 'COMPLETED',
                                    title: 'Complete Appointment',
                                    message: `Mark ${a.appointment_code} as COMPLETED?`,
                                    danger: false,
                                  })
                                }
                                className="btn-primary px-2.5 py-1 text-xs"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                Complete
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmAction({
                                    id: a.id,
                                    code: a.appointment_code,
                                    targetStatus: 'NO_SHOW',
                                    title: 'Mark No-Show',
                                    message: `Mark patient as NO_SHOW for ${a.appointment_code}?`,
                                    danger: true,
                                  })
                                }
                                className="btn-outline px-2.5 py-1 text-xs text-orange-600 border-orange-200"
                              >
                                No-Show
                              </button>
                            </>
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
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={executeStatusUpdate}
        loading={busy}
        title={confirmAction?.title || 'Update Status'}
        message={confirmAction?.message || ''}
        danger={Boolean(confirmAction?.danger)}
        confirmLabel="Confirm"
      />
    </DashboardLayout>
  );
}
