import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Calendar, Clock, Sparkles, Stethoscope } from 'lucide-react';
import api, { getApiErrorMessage } from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { AlertBanner, LoadingSpinner } from '../../components/ui/CommonUI';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function DoctorDetailsBookingPage() {
  const { doctorId } = useParams();
  const navigate = useNavigate();
  const todayStr = new Date().toISOString().split('T')[0];

  const [doctor, setDoctor] = useState(null);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [reason, setReason] = useState('');
  const [loadingDoc, setLoadingDoc] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  useEffect(() => {
    setLoadingDoc(true);
    api
      .get(`/doctors/${doctorId}`)
      .then((r) => setDoctor(r.data))
      .catch(() => setFeedback({ type: 'error', text: 'Doctor profile could not be loaded.' }))
      .finally(() => setLoadingDoc(false));
  }, [doctorId]);

  useEffect(() => {
    if (!doctorId || !selectedDate) return;
    setLoadingSlots(true);
    setSelectedSlot('');
    api
      .get(`/doctors/${doctorId}/slots`, { params: { target_date: selectedDate } })
      .then((r) => setSlots(r.data.slots || []))
      .catch(() => setSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [doctorId, selectedDate]);

  const loadSmartRecommendations = async () => {
    try {
      const res = await api.get('/ai/recommend-slots', { params: { doctor_id: doctorId } });
      setRecommendations(res.data.recommendations || []);
    } catch {
      setRecommendations([]);
    }
  };

  const handleBook = async (e) => {
    e.preventDefault();
    if (!selectedSlot) {
      setFeedback({ type: 'error', text: 'Please select an available time slot.' });
      return;
    }
    setSubmitting(true);
    setFeedback({ type: '', text: '' });
    try {
      await api.post('/appointments', {
        doctor_id: Number(doctorId),
        appointment_date: selectedDate,
        start_time: `${selectedSlot}:00`,
        reason,
      });
      navigate('/patient/appointments', {
        state: { banner: 'Appointment booking request submitted successfully!' },
      });
    } catch (err) {
      setFeedback({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout title="Doctor Details & Booking" subtitle="Inspect doctor schedule and reserve an open consultation slot">
      {loadingDoc ? (
        <LoadingSpinner label="Loading doctor details..." />
      ) : !doctor ? (
        <AlertBanner type="error" message={feedback.text || 'Doctor not found.'} />
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Doctor Info */}
          <div className="card p-6 space-y-5">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                <Stethoscope className="w-7 h-7" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#0F172A]">{doctor.full_name}</h2>
                <p className="text-sm font-semibold text-[#0D9488]">{doctor.department_name}</p>
                <p className="text-xs font-mono text-slate-400">{doctor.doctor_code}</p>
              </div>
            </div>

            <div className="space-y-2 text-sm border-t border-slate-100 pt-4">
              <p><span className="text-slate-500">Specialization:</span> <span className="font-medium">{doctor.specialization}</span></p>
              <p><span className="text-slate-500">Qualification:</span> <span className="font-medium">{doctor.qualification}</span></p>
              <p><span className="text-slate-500">Experience:</span> <span className="font-medium">{doctor.experience_years} years</span></p>
              <p><span className="text-slate-500">Consultation Fee:</span> <span className="font-bold text-[#0F172A]">${Number(doctor.consultation_fee).toFixed(2)}</span></p>
            </div>

            {doctor.bio && (
              <div className="border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">About</p>
                <p className="text-xs text-slate-600 leading-relaxed">{doctor.bio}</p>
              </div>
            )}

            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Weekly Consultation Hours</p>
              <div className="space-y-1.5">
                {doctor.schedules?.filter((s) => s.is_active).map((s) => (
                  <div key={s.id} className="flex items-center justify-between text-xs bg-slate-50 px-3 py-1.5 rounded">
                    <span className="font-semibold text-slate-700">{WEEKDAYS[s.day_of_week]}</span>
                    <span className="text-slate-600">
                      {s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)} ({s.slot_duration_minutes}m)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Booking Form */}
          <div className="lg:col-span-2 card p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Book an Appointment</h3>
                <p className="text-xs text-slate-500">Choose a date and click an available time slot</p>
              </div>
              <button type="button" onClick={loadSmartRecommendations} className="btn-outline text-xs">
                <Sparkles className="w-3.5 h-3.5 text-[#0D9488]" />
                Suggest Earliest Slots
              </button>
            </div>

            {recommendations.length > 0 && (
              <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200">
                <p className="text-xs font-semibold text-[#0D9488] mb-2">Recommended Next Available Slots:</p>
                <div className="flex flex-wrap gap-2">
                  {recommendations.map((rec, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSelectedDate(rec.date);
                        setTimeout(() => setSelectedSlot(rec.start_time), 250);
                      }}
                      className="text-xs px-2.5 py-1.5 rounded-lg bg-white border border-teal-200 hover:border-[#0D9488] text-slate-700 font-medium"
                    >
                      {rec.date} • {rec.start_time}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <AlertBanner type={feedback.type} message={feedback.text} onClose={() => setFeedback({ type: '', text: '' })} />

            <form onSubmit={handleBook} className="space-y-5">
              <div>
                <label className="label-text flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> Select Date
                </label>
                <input
                  type="date"
                  min={todayStr}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="input-field max-w-xs"
                  required
                />
              </div>

              <div>
                <label className="label-text flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Available Time Slots
                </label>
                {loadingSlots ? (
                  <p className="text-xs text-slate-500 py-2">Checking schedule...</p>
                ) : slots.length === 0 ? (
                  <p className="text-sm text-slate-500 py-3 px-4 rounded-lg bg-slate-50 border border-slate-200">
                    No consultation slots configured for this date. Try selecting another weekday.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                    {slots.map((slot) => {
                      const active = selectedSlot === slot.start_time;
                      return (
                        <button
                          key={slot.start_time}
                          type="button"
                          disabled={!slot.is_available}
                          onClick={() => setSelectedSlot(slot.start_time)}
                          title={slot.reason_unavailable || 'Available'}
                          className={`px-3 py-2 rounded-lg text-xs font-semibold border transition ${
                            !slot.is_available
                              ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed line-through'
                              : active
                              ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-xs'
                              : 'bg-white text-slate-700 border-slate-300 hover:border-[#2563EB] hover:text-[#2563EB]'
                          }`}
                        >
                          {slot.start_time}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="label-text">Reason for Visit *</label>
                <textarea
                  rows={3}
                  required
                  minLength={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Briefly describe your symptoms, follow-up purpose, or consultation request..."
                  className="input-field"
                />
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={submitting || !selectedSlot} className="btn-primary px-6 py-2.5">
                  {submitting ? 'Submitting Booking...' : 'Confirm Booking Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
