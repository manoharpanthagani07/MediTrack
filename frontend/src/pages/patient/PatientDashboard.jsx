import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Bot,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Pill,
  Send,
  Stethoscope,
} from 'lucide-react';
import api from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { LoadingSpinner, Modal, StatCard, StatusBadge } from '../../components/ui/CommonUI';

export default function PatientDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([
    {
      sender: 'assistant',
      text: 'Hello! I am the MediTrack Healthcare Information Assistant. Ask me about booking appointments, prescriptions, medical reports, or clinic hours.',
    },
  ]);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    api
      .get('/patients/me/dashboard')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  const askAssistant = async (e) => {
    e.preventDefault();
    if (!question.trim() || asking) return;
    const q = question.trim();
    setMessages((prev) => [...prev, { sender: 'user', text: q }]);
    setQuestion('');
    setAsking(true);
    try {
      const res = await api.post('/ai/assistant', { question: q });
      setMessages((prev) => [
        ...prev,
        { sender: 'assistant', text: res.data.answer, disclaimer: res.data.disclaimer },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { sender: 'assistant', text: 'Unable to process your question right now. Please try again.' },
      ]);
    } finally {
      setAsking(false);
    }
  };

  return (
    <DashboardLayout
      title="Patient Dashboard"
      subtitle="Overview of your appointments, digital prescriptions, and notifications"
    >
      {loading ? (
        <LoadingSpinner label="Loading your health dashboard..." />
      ) : (
        <div className="space-y-6">
          {/* Welcome Banner */}
          <div className="card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-white to-blue-50/40">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">
                Patient ID: {data?.patient?.patient_code}
              </span>
              <h2 className="mt-1 text-2xl font-bold text-[#0F172A]">
                Welcome back, {data?.patient?.full_name}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Manage your consultations, download digital prescriptions, and keep your medical reports organized.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => setAssistantOpen(true)} className="btn-outline">
                <Bot className="w-4 h-4 text-[#0D9488]" />
                Health Info Assistant
              </button>
              <Link to="/patient/find-doctors" className="btn-primary">
                <Stethoscope className="w-4 h-4" />
                Book Appointment
              </Link>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Appointments"
              value={data?.stats?.total_appointments ?? 0}
              icon={Calendar}
              accent="blue"
            />
            <StatCard
              title="Upcoming Visits"
              value={data?.stats?.upcoming_appointments ?? 0}
              icon={CalendarCheck}
              accent="teal"
            />
            <StatCard
              title="Completed Visits"
              value={data?.stats?.completed_appointments ?? 0}
              icon={CheckCircle2}
              accent="green"
            />
            <StatCard
              title="Prescriptions"
              value={data?.stats?.available_prescriptions ?? 0}
              icon={Pill}
              accent="amber"
            />
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Upcoming Appointments */}
            <div className="lg:col-span-2 card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-[#0F172A]">Upcoming Appointments</h3>
                <Link to="/patient/appointments" className="text-xs font-semibold text-[#2563EB] hover:underline">
                  View all →
                </Link>
              </div>
              {data?.upcoming_appointments?.length === 0 ? (
                <div className="py-8 text-center text-sm text-slate-500">
                  No upcoming appointments.{' '}
                  <Link to="/patient/find-doctors" className="text-[#2563EB] font-semibold hover:underline">
                    Find a doctor
                  </Link>{' '}
                  to book one.
                </div>
              ) : (
                <div className="space-y-3">
                  {data.upcoming_appointments.map((appt) => (
                    <div
                      key={appt.id}
                      className="p-4 rounded-xl border border-slate-200/80 bg-[#F8FAFC]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono text-slate-500">{appt.appointment_code}</span>
                          <StatusBadge status={appt.status} />
                        </div>
                        <p className="mt-1 text-sm font-bold text-[#0F172A]">{appt.doctor_name}</p>
                        <p className="text-xs text-slate-500">
                          {appt.department_name} • {appt.doctor_specialization}
                        </p>
                      </div>
                      <div className="sm:text-right">
                        <p className="text-sm font-semibold text-[#2563EB]">{appt.appointment_date}</p>
                        <p className="text-xs text-slate-600">
                          {appt.start_time} – {appt.end_time}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Notifications */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-[#0F172A]">Notifications</h3>
                <Link to="/patient/notifications" className="text-xs font-semibold text-[#2563EB] hover:underline">
                  See all →
                </Link>
              </div>
              {data?.notifications?.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">No recent notifications.</p>
              ) : (
                <div className="space-y-3">
                  {data.notifications.map((n) => (
                    <div key={n.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50/70">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#0F172A]">{n.title}</p>
                        {!n.is_read && <span className="w-2 h-2 rounded-full bg-[#2563EB]" />}
                      </div>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Recent Prescriptions */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-[#0F172A]">Recent Prescriptions</h3>
                <Link to="/patient/prescriptions" className="text-xs font-semibold text-[#2563EB] hover:underline">
                  All prescriptions →
                </Link>
              </div>
              {data?.recent_prescriptions?.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">No prescriptions available yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.recent_prescriptions.map((rx) => (
                    <div key={rx.id} className="py-3 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-[#0F172A]">{rx.prescription_code}</p>
                        <p className="text-xs text-slate-500">
                          {rx.doctor_name} • {rx.consultation_date}
                        </p>
                      </div>
                      <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-teal-50 text-[#0D9488]">
                        {rx.items_count} item{rx.items_count === 1 ? '' : 's'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Activity */}
            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-[#0F172A]">Recent Activity</h3>
                <Link to="/patient/appointments" className="text-xs font-semibold text-[#2563EB] hover:underline">
                  History →
                </Link>
              </div>
              {data?.recent_activity?.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">No activity recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.recent_activity.map((act) => (
                    <div key={act.id} className="py-3 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-[#0F172A]">
                          {act.appointment_code} — {act.doctor_name}
                        </p>
                        <p className="text-xs text-slate-500">Appointment Date: {act.appointment_date}</p>
                      </div>
                      <StatusBadge status={act.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Healthcare Information Assistant Modal */}
      <Modal
        isOpen={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        title="MediTrack Healthcare Information Assistant"
        maxWidth="max-w-lg"
      >
        <div className="space-y-3">
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
            Informational & platform assistance only. Does not diagnose conditions or recommend medications.
          </div>
          <div className="h-64 overflow-y-auto space-y-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  <p>{m.text}</p>
                  {m.disclaimer && (
                    <p className="mt-1.5 pt-1.5 border-t border-slate-100 text-[10px] text-slate-400">
                      {m.disclaimer}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={askAssistant} className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask how to book, download prescriptions, clinic hours..."
              className="input-field flex-1"
            />
            <button type="submit" disabled={asking} className="btn-primary px-3.5">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
