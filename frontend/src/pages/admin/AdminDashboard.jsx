import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Stethoscope,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { LoadingSpinner, StatCard } from '../../components/ui/CommonUI';

const PIE_COLORS = ['#2563EB', '#0D9488', '#10B981', '#F59E0B', '#EF4444', '#64748B'];

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/dashboard')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout
      title="Hospital Administration Dashboard"
      subtitle="Live hospital metrics, appointment trends, department load, and recent audit activity"
    >
      {loading ? (
        <LoadingSpinner label="Loading hospital analytics..." />
      ) : (
        <div className="space-y-6">
          {/* 6 Real-Time Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            <StatCard title="Patients" value={data?.stats?.total_patients ?? 0} icon={Users} accent="blue" />
            <StatCard title="Doctors" value={data?.stats?.total_doctors ?? 0} icon={Stethoscope} accent="teal" />
            <StatCard title="Departments" value={data?.stats?.total_departments ?? 0} icon={Building2} accent="blue" />
            <StatCard title="Today's Appts" value={data?.stats?.todays_appointments ?? 0} icon={Clock} accent="amber" />
            <StatCard title="Pending" value={data?.stats?.pending_appointments ?? 0} icon={Calendar} accent="amber" />
            <StatCard title="Completed" value={data?.stats?.completed_consultations ?? data?.stats?.completed_appointments ?? 0} icon={CheckCircle2} accent="green" />
          </div>

          {/* Charts Row 1 */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card p-5">
              <h3 className="text-sm font-bold text-[#0F172A] mb-4">14-Day Appointment Trends</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data?.charts?.appointment_trends || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="total" name="Total" stroke="#2563EB" fill="#DBEAFE" />
                    <Area type="monotone" dataKey="completed" name="Completed" stroke="#0D9488" fill="#CCFBF1" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <h3 className="text-sm font-bold text-[#0F172A] mb-4">Department-wise Appointments</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.charts?.department_appointments || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="department" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="appointments" name="Appointments" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 2 */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card p-5">
              <h3 className="text-sm font-bold text-[#0F172A] mb-4">Appointment Status Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data?.charts?.status_distribution || []}
                      dataKey="count"
                      nameKey="status"
                      cx="50%"
                      cy="50%"
                      outerRadius={85}
                      label
                    >
                      {(data?.charts?.status_distribution || []).map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card p-5">
              <h3 className="text-sm font-bold text-[#0F172A] mb-4">Monthly Activity (Last 6 Months)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.charts?.monthly_activity || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="appointments" name="Total Appointments" fill="#2563EB" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="completed" name="Completed" fill="#0D9488" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Recent Audit Logs */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-[#0F172A]">Recent System Audit Activity</h3>
              <Link to="/admin/audit-logs" className="text-xs font-semibold text-[#2563EB] hover:underline">
                Full Audit Logs →
              </Link>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {(data?.recent_audit || []).map((log) => (
                <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[#0F172A]">{log.action}</span>
                    <span className="text-slate-500"> — {log.details}</span>
                  </div>
                  <div className="text-slate-400">
                    {log.actor_email || 'system'} • {new Date(log.created_at).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
