import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Calendar, CalendarClock, Search, XCircle } from 'lucide-react';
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

export default function PatientAppointmentsPage() {
  const location = useLocation();
  const [appointments, setAppointments] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({
    type: location.state?.banner ? 'success' : '',
    text: location.state?.banner || '',
  });

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [reschedTarget, setReschedTarget] = useState(null);
  const [reschedNote, setReschedNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    setLoading(true);
    api
      .get('/appointments', {
        params: {
          status: statusFilter || undefined,
          search: search || undefined,
          page,
          page_size: 10,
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

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setBusy(true);
    try {
      await api.patch(`/appointments/${cancelTarget.id}/status`, {
        status: 'CANCELLED',
        note: cancelReason || 'Cancelled by patient',
      });
      setBanner({ type: 'success', text: `Appointment ${cancelTarget.appointment_code} has been cancelled.` });
      setCancelTarget(null);
      setCancelReason('');
      load();
    } catch (err) {
      setBanner({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const submitReschedule = async (e) => {
    e.preventDefault();
    if (!reschedTarget) return;
    setBusy(true);
    try {
      await api.post(`/appointments/${reschedTarget.id}/reschedule-request`, {
        reschedule_note: reschedNote,
      });
      setBanner({ type: 'success', text: `Reschedule request sent for ${reschedTarget.appointment_code}.` });
      setReschedTarget(null);
      setReschedNote('');
      load();
    } catch (err) {
      setBanner({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardLayout title="My Appointments" subtitle="Track upcoming consultations, request rescheduling, or review visit history">
      <div className="space-y-5">
        <AlertBanner type={banner.type} message={banner.text} onClose={() => setBanner({ type: '', text: '' })} />

        <div className="card p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search doctor, code, or reason..."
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
          <Link to="/patient/find-doctors" className="btn-primary text-xs">
            + New Appointment
          </Link>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading appointments..." />
        ) : appointments.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No appointments found"
            description="Book a consultation with one of our specialists to get started."
            action={
              <Link to="/patient/find-doctors" className="btn-primary text-xs">
                Find Doctors
              </Link>
            }
          />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Doctor & Department</th>
                    <th className="px-4 py-3">Date & Slot</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {appointments.map((a) => {
                    const canModify = a.status === 'PENDING' || a.status === 'CONFIRMED';
                    return (
                      <tr key={a.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-700">
                          {a.appointment_code}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#0F172A]">{a.doctor_name}</p>
                          <p className="text-xs text-slate-500">{a.department_name}</p>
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
                              <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                                Reschedule Requested
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600 max-w-xs">
                          <p className="line-clamp-2">{a.reason}</p>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            {canModify && !a.reschedule_requested && (
                              <button
                                type="button"
                                onClick={() => setReschedTarget(a)}
                                className="btn-outline px-2.5 py-1 text-xs"
                                title="Request Reschedule"
                              >
                                <CalendarClock className="w-3.5 h-3.5 text-[#0D9488]" />
                                Reschedule
                              </button>
                            )}
                            {canModify && (
                              <button
                                type="button"
                                onClick={() => setCancelTarget(a)}
                                className="btn-outline px-2.5 py-1 text-xs text-red-600 border-red-200 hover:bg-red-50"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Cancel
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
        loading={busy}
        title="Cancel Appointment"
        message={
          <span>
            Are you sure you want to cancel appointment <strong>{cancelTarget?.appointment_code}</strong> with{' '}
            <strong>{cancelTarget?.doctor_name}</strong>?
          </span>
        }
        confirmLabel="Yes, Cancel Appointment"
      />

      <Modal
        isOpen={Boolean(reschedTarget)}
        onClose={() => setReschedTarget(null)}
        title={`Request Reschedule (${reschedTarget?.appointment_code})`}
      >
        <form onSubmit={submitReschedule} className="space-y-4">
          <p className="text-xs text-slate-600">
            Let Dr. {reschedTarget?.doctor_name} know your preferred new date/time window.
          </p>
          <div>
            <label className="label-text">Preferred Schedule / Note *</label>
            <textarea
              rows={3}
              required
              minLength={3}
              value={reschedNote}
              onChange={(e) => setReschedNote(e.target.value)}
              placeholder="E.g., Prefer next Tuesday afternoon after 2:00 PM..."
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReschedTarget(null)} className="btn-outline">
              Close
            </button>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? 'Sending...' : 'Send Request'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
