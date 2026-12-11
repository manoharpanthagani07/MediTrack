import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Users,
  XCircle,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { AlertBanner, LoadingSpinner, StatCard, StatusBadge } from '../../components/ui/CommonUI';

export default function DoctorDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({ type: '', text: '' });

  const load = () => {
    setLoading(true);
    api
      .get('/doctors/me/dashboard')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleQuickAction = async (appointmentId, newStatus) => {
    try {
      await api.patch(`/appointments/${appointmentId}/status`, { status: newStatus });
      setBanner({ type: 'success', text: `Appointment updated to ${newStatus}.` });
      load();
    } catch (err) {
      setBanner({ type: 'error', text: getApiErrorMessage(err) });
    }
  };

  return (
    <DashboardLayout
      title="Doctor Dashboard"
      subtitle="Today's clinical schedule, pending requests, and patient consultations"
    >
      {loading ? (
        <LoadingSpinner label="Loading clinical dashboard..." />
      ) : (
        <div className="space-y-6">
          <AlertBanner type={banner.type} message={banner.text} onClose={() => setBanner({ type: '', text: '' })} />

          <div className="card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
                {data?.doctor?.department_name} • {data?.doctor?.doctor_code}
              </span>
              <h2 className="mt-1 text-2xl font-bold text-[#0F172A]">{data?.doctor?.full_name}</h2>
              <p className="text-sm text-slate-600">
                {data?.doctor?.qualification} — {data?.doctor?.specialization}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/doctor/schedule" className="btn-outline">
                <CalendarClock className="w-4 h-4" />
                Manage Schedule
              </Link>
              <Link to="/doctor/appointments" className="btn-primary">
                <Calendar className="w-4 h-4" />
                All Appointments
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Today's Appointments"
              value={data?.stats?.todays_appointments ?? 0}
              icon={Clock}
              accent="blue"
            />
            <StatCard
              title="Pending Requests"
              value={data?.stats?.pending_appointments ?? 0}
              icon={Calendar}
              accent="amber"
            />
            <StatCard
              title="Completed Consultations"
              value={data?.stats?.completed_consultations ?? 0}
              icon={CheckCircle2}
              accent="green"
            />
            <StatCard
              title="Assigned Patients"
              value={data?.stats?.total_assigned_patients ?? 0}
              icon={Users}
              accent="teal"
            />
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Today's Schedule */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-[#0F172A]">Today's Consultations</h3>
                <Link to="/doctor/appointments" className="text-xs font-semibold text-[#2563EB] hover:underline">
                  Manage →
                </Link>
              </div>
              {data?.todays_schedule?.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No appointments scheduled for today.</p>
              ) : (
                <div className="space-y-3">
                  {data.todays_schedule.map((a) => (
                    <div key={a.id} className="p-4 rounded-xl border border-slate-200/80 bg-[#F8FAFC]/60 flex items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono text-slate-500">{a.appointment_code}</span>
                          <StatusBadge status={a.status} />
                        </div>
                        <Link
                          to={`/doctor/patients/${a.patient_id}`}
                          className="mt-1 block text-sm font-bold text-[#0F172A] hover:text-[#2563EB]"
                        >
                          {a.patient_name} ({a.patient_code})
                        </Link>
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{a.reason}</p>
                      </div>
                      <div className="text-right shrink-0 space-y-1.5">
                        <p className="text-xs font-semibold text-[#2563EB]">
                          {a.start_time} – {a.end_time}
                        </p>
                        {(a.status === 'CONFIRMED' || a.status === 'COMPLETED') && (
                          <Link
                            to={`/doctor/consultation/${a.id}`}
                            className="inline-block text-xs font-semibold text-[#0D9488] hover:underline"
                          >
                            Open Workspace →
                          </Link>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Pending Requests */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-[#0F172A]">Pending Appointment Requests</h3>
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                  {data?.pending_requests?.length || 0} shown
                </span>
              </div>
              {data?.pending_requests?.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">No pending appointment requests.</p>
              ) : (
                <div className="space-y-3">
                  {data.pending_requests.map((a) => (
                    <div key={a.id} className="p-4 rounded-xl border border-slate-200/80 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            to={`/doctor/patients/${a.patient_id}`}
                            className="text-sm font-bold text-[#0F172A] hover:text-[#2563EB]"
                          >
                            {a.patient_name}
                          </Link>
                          <p className="text-xs text-slate-500">
                            {a.appointment_date} • {a.start_time} – {a.end_time}
                          </p>
                        </div>
                        <span className="text-xs font-mono text-slate-400">{a.appointment_code}</span>
                      </div>
                      <p className="text-xs text-slate-600">{a.reason}</p>
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleQuickAction(a.id, 'REJECTED')}
                          className="btn-outline px-3 py-1 text-xs text-red-600 border-red-200 hover:bg-red-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickAction(a.id, 'CONFIRMED')}
                          className="btn-secondary px-3 py-1 text-xs"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          Confirm
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
