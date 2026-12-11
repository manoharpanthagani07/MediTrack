import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Stethoscope } from 'lucide-react';
import api from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { EmptyState, LoadingSpinner, Pagination } from '../../components/ui/CommonUI';

export default function FindDoctorsPage() {
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/departments?active_only=true').then((r) => setDepartments(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    api
      .get('/doctors', {
        params: {
          search: search || undefined,
          department_id: departmentId || undefined,
          available_only: true,
          page,
          page_size: 9,
        },
      })
      .then((r) => {
        setDoctors(r.data.items || []);
        setTotalPages(r.data.total_pages || 1);
      })
      .finally(() => setLoading(false));
  }, [search, departmentId, page]);

  return (
    <DashboardLayout title="Find Doctors" subtitle="Browse available physicians by department and schedule your visit">
      <div className="card p-4 mb-6 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by doctor name or specialization..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={departmentId}
          onChange={(e) => {
            setDepartmentId(e.target.value);
            setPage(1);
          }}
          className="input-field sm:w-64"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingSpinner label="Searching doctors..." />
      ) : doctors.length === 0 ? (
        <EmptyState title="No available doctors matched" description="Try another department or clear the search." />
      ) : (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {doctors.map((doc) => (
              <div key={doc.id} className="card p-5 flex flex-col justify-between hover:shadow-md transition">
                <div>
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                      <Stethoscope className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-[#0F172A] truncate">{doc.full_name}</h3>
                      <p className="text-xs font-semibold text-[#0D9488] truncate">{doc.department_name}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm font-medium text-slate-700">{doc.specialization}</p>
                  <p className="text-xs text-slate-500">{doc.qualification} • {doc.experience_years} yrs exp.</p>
                  {doc.bio && <p className="mt-2 text-xs text-slate-600 line-clamp-2">{doc.bio}</p>}
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-sm font-bold text-[#0F172A]">${Number(doc.consultation_fee).toFixed(2)}</span>
                  <Link to={`/patient/doctors/${doc.id}`} className="btn-primary text-xs px-3.5 py-2">
                    View Schedule & Book
                  </Link>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6">
            <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
