import React, { useEffect, useState } from 'react';
import { CalendarClock, Edit2 } from 'lucide-react';
import api, { getApiErrorMessage } from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { AlertBanner, LoadingSpinner, Modal } from '../../components/ui/CommonUI';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const FULL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function ManageSchedulesPage() {
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [deptFilter, setDeptFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [editingDoc, setEditingDoc] = useState(null);
  const [days, setDays] = useState([]);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState({ type: '', text: '' });

  useEffect(() => {
    api.get('/departments').then((r) => setDepartments(r.data || [])).catch(() => {});
  }, []);

  const load = () => {
    setLoading(true);
    api
      .get('/admin/schedules', { params: { department_id: deptFilter || undefined } })
      .then((res) => setDoctors(res.data || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [deptFilter]);

  const openEditor = (doc) => {
    const map = {};
    (doc.schedules || []).forEach((s) => {
      map[s.day_of_week] = {
        day_of_week: s.day_of_week,
        start_time: s.start_time.slice(0, 5),
        end_time: s.end_time.slice(0, 5),
        slot_duration_minutes: s.slot_duration_minutes,
        is_active: s.is_active,
      };
    });
    setDays(
      FULL_DAYS.map((_, idx) =>
        map[idx] || {
          day_of_week: idx,
          start_time: '09:00',
          end_time: '17:00',
          slot_duration_minutes: 30,
          is_active: false,
        }
      )
    );
    setEditingDoc(doc);
  };

  const updateDay = (idx, field, val) => {
    setDays((prev) => prev.map((d) => (d.day_of_week === idx ? { ...d, [field]: val } : d)));
  };

  const saveSchedule = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/admin/doctors/${editingDoc.id}/schedule`, {
        schedules: days.map((d) => ({
          day_of_week: d.day_of_week,
          start_time: `${d.start_time}:00`,
          end_time: `${d.end_time}:00`,
          slot_duration_minutes: Number(d.slot_duration_minutes),
          is_active: Boolean(d.is_active),
        })),
      });
      setBanner({ type: 'success', text: `Schedule updated for ${editingDoc.full_name}.` });
      setEditingDoc(null);
      load();
    } catch (err) {
      setBanner({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout title="Manage Doctor Schedules" subtitle="Inspect and configure weekly consultation schedules across departments">
      <div className="space-y-5">
        <AlertBanner type={banner.type} message={banner.text} onClose={() => setBanner({ type: '', text: '' })} />

        <div className="card p-4 flex items-center justify-between">
          <p className="text-sm font-medium text-slate-600">Filter by Department</p>
          <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="input-field w-56">
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading doctor schedules..." />
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {doctors.map((doc) => (
              <div key={doc.id} className="card p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#0F172A]">{doc.full_name}</h3>
                    <p className="text-xs text-[#0D9488] font-semibold">
                      {doc.department_name} • {doc.doctor_code}
                    </p>
                  </div>
                  <button type="button" onClick={() => openEditor(doc)} className="btn-outline px-3 py-1.5 text-xs">
                    <Edit2 className="w-3.5 h-3.5" />
                    Edit Schedule
                  </button>
                </div>
                <div className="grid grid-cols-7 gap-1.5 pt-2">
                  {DAY_NAMES.map((label, idx) => {
                    const sched = (doc.schedules || []).find((s) => s.day_of_week === idx && s.is_active);
                    return (
                      <div
                        key={label}
                        className={`p-2 rounded-lg text-center border text-[11px] ${
                          sched
                            ? 'bg-blue-50/70 border-blue-200 text-[#0F172A]'
                            : 'bg-slate-50 border-slate-200 text-slate-400'
                        }`}
                      >
                        <p className="font-bold">{label}</p>
                        {sched ? (
                          <p className="mt-0.5 text-[10px] leading-tight">
                            {sched.start_time.slice(0, 5)}
                            <br />
                            {sched.end_time.slice(0, 5)}
                          </p>
                        ) : (
                          <p className="mt-1 text-[10px]">Off</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(editingDoc)}
        onClose={() => setEditingDoc(null)}
        title={`Edit Schedule — ${editingDoc?.full_name || ''}`}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={saveSchedule} className="space-y-3">
          {days.map((d) => (
            <div key={d.day_of_week} className="grid grid-cols-12 items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200">
              <div className="col-span-4 flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={d.is_active}
                  onChange={(e) => updateDay(d.day_of_week, 'is_active', e.target.checked)}
                />
                <span className="text-xs font-semibold">{FULL_DAYS[d.day_of_week]}</span>
              </div>
              <div className="col-span-3">
                <input
                  type="time"
                  disabled={!d.is_active}
                  value={d.start_time}
                  onChange={(e) => updateDay(d.day_of_week, 'start_time', e.target.value)}
                  className="input-field py-1 text-xs"
                />
              </div>
              <div className="col-span-3">
                <input
                  type="time"
                  disabled={!d.is_active}
                  value={d.end_time}
                  onChange={(e) => updateDay(d.day_of_week, 'end_time', e.target.value)}
                  className="input-field py-1 text-xs"
                />
              </div>
              <div className="col-span-2">
                <select
                  disabled={!d.is_active}
                  value={d.slot_duration_minutes}
                  onChange={(e) => updateDay(d.day_of_week, 'slot_duration_minutes', Number(e.target.value))}
                  className="input-field py-1 text-xs"
                >
                  {[15, 20, 30, 45, 60].map((m) => (
                    <option key={m} value={m}>{m}m</option>
                  ))}
                </select>
              </div>
            </div>
          ))}
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setEditingDoc(null)} className="btn-outline">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">
              <CalendarClock className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Schedule'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
