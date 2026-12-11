import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download, FileText, FolderHeart, Pill, User } from 'lucide-react';
import api, { getApiErrorMessage } from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { AlertBanner, LoadingSpinner, StatusBadge } from '../../components/ui/CommonUI';

export default function DoctorPatientDetailsPage() {
  const { patientId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api
      .get(`/doctors/me/patients/${patientId}`)
      .then((res) => setData(res.data))
      .catch((err) => setError(getApiErrorMessage(err, 'Unable to load authorized patient details.')))
      .finally(() => setLoading(false));
  }, [patientId]);

  const downloadReport = async (rep) => {
    try {
      const res = await api.get(`/reports/${rep.id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = rep.original_filename || `${rep.report_code}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <DashboardLayout title="Authorized Patient Record" subtitle="Patient clinical summary, medical history, and uploaded reports">
      {loading ? (
        <LoadingSpinner label="Loading patient record..." />
      ) : error ? (
        <AlertBanner type="error" message={error} />
      ) : (
        <div className="space-y-6">
          {/* Patient Demographics */}
          <div className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
                  <User className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-mono font-semibold text-[#2563EB]">{data.patient.patient_code}</span>
                  <h2 className="text-xl font-bold text-[#0F172A]">{data.patient.full_name}</h2>
                  <p className="text-xs text-slate-500">{data.patient.email} • {data.patient.phone || 'No phone'}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3 text-xs">
                <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-slate-400 block">DOB</span>
                  <span className="font-semibold text-[#0F172A]">{data.patient.date_of_birth || 'N/A'}</span>
                </div>
                <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-slate-400 block">Gender</span>
                  <span className="font-semibold text-[#0F172A]">{data.patient.gender || 'N/A'}</span>
                </div>
                <div className="px-3 py-1.5 rounded-lg bg-red-50 border border-red-200">
                  <span className="text-red-500 block">Blood Group</span>
                  <span className="font-bold text-red-700">{data.patient.blood_group || 'N/A'}</span>
                </div>
              </div>
            </div>
            <div className="mt-4 grid sm:grid-cols-2 gap-4 text-xs text-slate-600">
              <p><span className="font-semibold text-slate-700">Address:</span> {data.patient.address || 'Not provided'}</p>
              <p>
                <span className="font-semibold text-slate-700">Emergency Contact:</span>{' '}
                {data.patient.emergency_contact_name || 'N/A'} ({data.patient.emergency_contact_phone || 'N/A'})
              </p>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Consultations with this doctor */}
            <div className="card p-5">
              <h3 className="text-base font-bold text-[#0F172A] mb-3">Appointments With You</h3>
              {data.appointments.length === 0 ? (
                <p className="text-sm text-slate-500">No appointments.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.appointments.map((a) => (
                    <div key={a.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono text-slate-500">{a.appointment_code}</span>
                          <StatusBadge status={a.status} />
                        </div>
                        <p className="text-xs text-slate-600 mt-1">{a.appointment_date} • {a.start_time}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{a.reason}</p>
                      </div>
                      {(a.status === 'CONFIRMED' || a.status === 'COMPLETED') && (
                        <Link to={`/doctor/consultation/${a.id}`} className="btn-outline px-2.5 py-1 text-xs shrink-0">
                          Workspace
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Medical Reports */}
            <div className="card p-5">
              <h3 className="text-base font-bold text-[#0F172A] mb-3 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0D9488]" />
                Uploaded Medical Reports
              </h3>
              {data.reports.length === 0 ? (
                <p className="text-sm text-slate-500">No medical reports uploaded by this patient.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.reports.map((rep) => (
                    <div key={rep.id} className="p-3 rounded-lg border border-slate-200 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#0F172A]">{rep.title}</p>
                        <p className="text-xs text-slate-500">
                          {rep.category} • {rep.upload_date} ({rep.report_code})
                        </p>
                      </div>
                      <button type="button" onClick={() => downloadReport(rep)} className="btn-outline px-2.5 py-1 text-xs">
                        <Download className="w-3.5 h-3.5 text-[#2563EB]" />
                        PDF
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Medical Records History */}
          <div className="card p-5">
            <h3 className="text-base font-bold text-[#0F172A] mb-3 flex items-center gap-2">
              <FolderHeart className="w-4 h-4 text-[#2563EB]" />
              Previous Consultation & Medical Records
            </h3>
            {data.medical_records.length === 0 ? (
              <p className="text-sm text-slate-500">No clinical consultation records on file.</p>
            ) : (
              <div className="space-y-3">
                {data.medical_records.map((r) => (
                  <div key={r.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-[#0F172A]">{r.diagnosis}</span>
                      <span className="text-xs text-slate-500">{r.consultation_date} • {r.doctor_name}</span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-700">{r.consultation_notes}</p>
                    {r.observations && <p className="mt-1 text-xs text-slate-500">Observations: {r.observations}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Prescriptions */}
          <div className="card p-5">
            <h3 className="text-base font-bold text-[#0F172A] mb-3 flex items-center gap-2">
              <Pill className="w-4 h-4 text-[#0D9488]" />
              Prescription History
            </h3>
            {data.prescriptions.length === 0 ? (
              <p className="text-sm text-slate-500">No prescriptions recorded.</p>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {data.prescriptions.map((p) => (
                  <div key={p.id} className="p-4 rounded-xl border border-slate-200">
                    <div className="flex justify-between text-xs mb-2">
                      <span className="font-mono font-semibold text-[#2563EB]">{p.prescription_code}</span>
                      <span className="text-slate-500">{p.consultation_date} • {p.doctor_name}</span>
                    </div>
                    <ul className="space-y-1 text-xs text-slate-700">
                      {p.items.map((it) => (
                        <li key={it.id}>
                          • <strong>{it.medicine_name}</strong> ({it.dosage}) — {it.frequency}, {it.duration}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
