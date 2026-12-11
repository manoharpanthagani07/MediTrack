import React, { useEffect, useState } from 'react';
import { CalendarClock, Save } from 'lucide-react';
import api, { getApiErrorMessage } from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { AlertBanner, LoadingSpinner } from '../../components/ui/CommonUI';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const DEFAULT_WEEK = DAY_NAMES.map((_, idx) => ({
  day_of_week: idx,
  start_time: '09:00',
  end_time: '17:00',
  slot_duration_minutes: 30,
  is_active: idx < 5,
}));

export default function DoctorSchedulePage() {
  const [days, setDays] = useState(DEFAULT_WEEK);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    api
      .get('/doctors/me/schedule')
      .then((res) => {
        const map = {};
        (res.data || []).forEach((item) => {
          map[item.day_of_week] = {
            day_of_week: item.day_of_week,
            start_time: item.start_time.slice(0, 5),
            end_time: item.end_time.slice(0, 5),
            slot_duration_minutes: item.slot_duration_minutes,
            is_active: item.is_active,
          };
        });
        setDays(DAY_NAMES.map((_, idx) => map[idx] || DEFAULT_WEEK[idx]));
      })
      .finally(() => setLoading(false));
  }, []);

  const updateDay = (idx, field, val) => {
    setDays((prev) =>
      prev.map((d) => (d.day_of_week === idx ? { ...d, [field]: val } : d))
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg({ type: '', text: '' });
    try {
      await api.put('/doctors/me/schedule', {
        schedules: days.map((d) => ({
          day_of_week: d.day_of_week,
          start_time: `${d.start_time}:00`,
          end_time: `${d.end_time}:00`,
          slot_duration_minutes: Number(d.slot_duration_minutes),
          is_active: Boolean(d.is_active),
        })),
      });
      setMsg({ type: 'success', text: 'Weekly consultation schedule updated successfully.' });
    } catch (err) {
      setMsg({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="My Schedule"
      subtitle="Configure your available weekdays, consultation hours, and appointment slot durations"
    >
      {loading ? (
        <LoadingSpinner label="Loading schedule..." />
      ) : (
        <form onSubmit={handleSave} className="space-y-4 max-w-4xl">
          <AlertBanner type={msg.type} message={msg.text} onClose={() => setMsg({ type: '', text: '' })} />

          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-[#2563EB]" />
                <h2 className="text-base font-bold text-[#0F172A]">Weekly Consultation Hours</h2>
              </div>
              <button type="submit" disabled={saving} className="btn-primary text-xs">
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Schedule'}
              </button>
            </div>

            <div className="divide-y divide-slate-100">
              {days.map((d) => (
                <div
                  key={d.day_of_week}
                  className={`p-4 grid grid-cols-1 sm:grid-cols-12 items-center gap-3 ${
                    d.is_active ? 'bg-white' : 'bg-slate-50/70 opacity-75'
                  }`}
                >
                  <div className="sm:col-span-3 flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={d.is_active}
                      onChange={(e) => updateDay(d.day_of_week, 'is_active', e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-[#2563EB]"
                    />
                    <span className="text-sm font-semibold text-[#0F172A]">
                      {DAY_NAMES[d.day_of_week]}
                    </span>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="text-[11px] font-semibold uppercase text-slate-400 block mb-1">Start Time</label>
                    <input
                      type="time"
                      disabled={!d.is_active}
                      value={d.start_time}
                      onChange={(e) => updateDay(d.day_of_week, 'start_time', e.target.value)}
                      className="input-field py-1.5"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="text-[11px] font-semibold uppercase text-slate-400 block mb-1">End Time</label>
                    <input
                      type="time"
                      disabled={!d.is_active}
                      value={d.end_time}
                      onChange={(e) => updateDay(d.day_of_week, 'end_time', e.target.value)}
                      className="input-field py-1.5"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="text-[11px] font-semibold uppercase text-slate-400 block mb-1">Slot Duration</label>
                    <select
                      disabled={!d.is_active}
                      value={d.slot_duration_minutes}
                      onChange={(e) => updateDay(d.day_of_week, 'slot_duration_minutes', Number(e.target.value))}
                      className="input-field py-1.5"
                    >
                      <option value={15}>15 minutes</option>
                      <option value={20}>20 minutes</option>
                      <option value={30}>30 minutes</option>
                      <option value={45}>45 minutes</option>
                      <option value={60}>60 minutes</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>
      )}
    </DashboardLayout>
  );
}
