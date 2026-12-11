import React, { useEffect, useState } from 'react';
import { Download, Eye, Pill } from 'lucide-react';
import api, { getApiErrorMessage } from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { AlertBanner, EmptyState, LoadingSpinner, Modal } from '../../components/ui/CommonUI';

export default function PatientPrescriptionsPage() {
  const [prescriptions, setPrescriptions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/prescriptions')
      .then((res) => setPrescriptions(res.data || []))
      .finally(() => setLoading(false));
  }, []);

  const handleDownloadPdf = async (rx) => {
    setError('');
    try {
      const res = await api.get(`/prescriptions/${rx.id}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${rx.prescription_code}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to download prescription PDF.'));
    }
  };

  return (
    <DashboardLayout title="Digital Prescriptions" subtitle="View prescribed medications and download official PDF copies">
      <div className="space-y-4">
        <AlertBanner type="error" message={error} onClose={() => setError('')} />

        {loading ? (
          <LoadingSpinner label="Loading prescriptions..." />
        ) : prescriptions.length === 0 ? (
          <EmptyState
            icon={Pill}
            title="No prescriptions available"
            description="Digital prescriptions issued by your physicians will appear here."
          />
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {prescriptions.map((rx) => (
              <div key={rx.id} className="card p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono font-semibold text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded">
                        {rx.prescription_code}
                      </span>
                      <h3 className="mt-2 text-base font-bold text-[#0F172A]">{rx.doctor_name}</h3>
                      <p className="text-xs text-slate-500">
                        {rx.department_name} • {rx.doctor_qualification}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-slate-500">{rx.consultation_date}</span>
                  </div>

                  <div className="mt-4 space-y-2">
                    {rx.items.map((item) => (
                      <div key={item.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                        <div className="flex items-center justify-between font-semibold text-[#0F172A]">
                          <span>{item.medicine_name}</span>
                          <span className="text-[#0D9488]">{item.dosage}</span>
                        </div>
                        <p className="text-slate-600 mt-0.5">
                          {item.frequency} • {item.duration}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button type="button" onClick={() => setSelected(rx)} className="btn-outline text-xs px-3 py-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    Details
                  </button>
                  <button type="button" onClick={() => handleDownloadPdf(rx)} className="btn-primary text-xs px-3 py-1.5">
                    <Download className="w-3.5 h-3.5" />
                    Download PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={`Prescription ${selected?.prescription_code || ''}`}
        maxWidth="max-w-2xl"
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <div>
                <p className="text-slate-400 font-semibold uppercase">Doctor</p>
                <p className="font-semibold text-[#0F172A]">{selected.doctor_name}</p>
                <p className="text-slate-500">{selected.doctor_qualification}</p>
              </div>
              <div>
                <p className="text-slate-400 font-semibold uppercase">Consultation Date</p>
                <p className="font-semibold text-[#0F172A]">{selected.consultation_date}</p>
                <p className="text-slate-500">Appt: {selected.appointment_code}</p>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                  <tr>
                    <th className="px-3 py-2.5">Medicine</th>
                    <th className="px-3 py-2.5">Dosage</th>
                    <th className="px-3 py-2.5">Frequency</th>
                    <th className="px-3 py-2.5">Duration</th>
                    <th className="px-3 py-2.5">Instructions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selected.items.map((it) => (
                    <tr key={it.id}>
                      <td className="px-3 py-2.5 font-semibold text-[#0F172A]">{it.medicine_name}</td>
                      <td className="px-3 py-2.5">{it.dosage}</td>
                      <td className="px-3 py-2.5">{it.frequency}</td>
                      <td className="px-3 py-2.5">{it.duration}</td>
                      <td className="px-3 py-2.5 text-slate-600">{it.instructions || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selected.additional_notes && (
              <div className="p-3 rounded-lg bg-blue-50/50 border border-blue-100 text-xs text-slate-700">
                <span className="font-semibold block mb-1">Additional Notes:</span>
                {selected.additional_notes}
              </div>
            )}

            <div className="flex justify-end">
              <button type="button" onClick={() => handleDownloadPdf(selected)} className="btn-primary text-xs">
                <Download className="w-4 h-4" />
                Download Official PDF
              </button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
