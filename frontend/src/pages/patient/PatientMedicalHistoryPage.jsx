import React, { useEffect, useState } from 'react';
import { FolderHeart, Stethoscope } from 'lucide-react';
import api from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { EmptyState, LoadingSpinner } from '../../components/ui/CommonUI';

export default function PatientMedicalHistoryPage() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/medical-records')
      .then((res) => setRecords(res.data || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout
      title="Medical History"
      subtitle="Clinical diagnoses, consultation notes, and vitals recorded by your doctors"
    >
      {loading ? (
        <LoadingSpinner label="Loading medical records..." />
      ) : records.length === 0 ? (
        <EmptyState
          icon={FolderHeart}
          title="No medical records yet"
          description="Consultation notes and diagnoses added after your doctor visits will appear here."
        />
      ) : (
        <div className="space-y-4">
          {records.map((rec) => (
            <div key={rec.id} className="card p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-semibold text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded">
                      {rec.record_code}
                    </span>
                    <span className="text-xs text-slate-400">Appointment: {rec.appointment_code}</span>
                  </div>
                  <h2 className="mt-2 text-lg font-bold text-[#0F172A]">{rec.diagnosis}</h2>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-[#0F172A]">{rec.consultation_date}</p>
                  <p className="text-xs text-[#0D9488] flex items-center justify-end gap-1 mt-0.5">
                    <Stethoscope className="w-3.5 h-3.5" />
                    {rec.doctor_name} ({rec.doctor_specialization})
                  </p>
                </div>
              </div>

              {(rec.vitals_bp || rec.vitals_hr || rec.vitals_temp) && (
                <div className="grid grid-cols-3 gap-3 bg-[#F8FAFC] p-3.5 rounded-lg border border-slate-200/70">
                  <div>
                    <span className="text-[11px] font-semibold uppercase text-slate-400 block">Blood Pressure</span>
                    <span className="text-sm font-semibold text-[#0F172A]">{rec.vitals_bp || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold uppercase text-slate-400 block">Heart Rate</span>
                    <span className="text-sm font-semibold text-[#0F172A]">{rec.vitals_hr || '—'}</span>
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold uppercase text-slate-400 block">Temperature</span>
                    <span className="text-sm font-semibold text-[#0F172A]">{rec.vitals_temp || '—'}</span>
                  </div>
                </div>
              )}

              <div className="grid md:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Consultation Notes
                  </p>
                  <p className="text-slate-700 leading-relaxed whitespace-pre-line">{rec.consultation_notes}</p>
                </div>
                {rec.observations && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Clinical Observations
                    </p>
                    <p className="text-slate-700 leading-relaxed whitespace-pre-line">{rec.observations}</p>
                  </div>
                )}
              </div>

              {rec.prescription_code && (
                <div className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                  Linked Prescription:{' '}
                  <span className="font-mono font-semibold text-[#0D9488]">{rec.prescription_code}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
