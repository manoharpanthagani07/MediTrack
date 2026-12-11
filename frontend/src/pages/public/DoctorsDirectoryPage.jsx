import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Stethoscope } from 'lucide-react';
import api from '../../api/client';
import PublicLayout from '../../components/layout/PublicLayout';
import { EmptyState, LoadingSpinner, Pagination } from '../../components/ui/CommonUI';

export default function DoctorsDirectoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [departmentId, setDepartmentId] = useState(searchParams.get('department_id') || '');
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
          page,
          page_size: 9,
        },
      })
      .then((r) => {
        setDoctors(r.data.items || []);
        setTotalPages(r.data.total_pages || 1);
      })
      .catch(() => setDoctors([]))
      .finally(() => setLoading(false));
  }, [search, departmentId, page]);

  const handleDeptChange = (val) => {
    setDepartmentId(val);
    setPage(1);
    if (val) setSearchParams({ department_id: val });
    else setSearchParams({});
  };

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">Medical Staff</p>
          <h1 className="text-3xl font-bold text-[#0F172A] mt-1">Doctors Directory</h1>
          <p className="text-sm text-slate-600 mt-1">Find specialists by name, qualification, or medical department.</p>
        </div>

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
              placeholder="Search by doctor name, specialization, or qualification..."
              className="input-field pl-9"
            />
          </div>
          <select
            value={departmentId}
            onChange={(e) => handleDeptChange(e.target.value)}
            className="input-field sm:w-64"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading doctors..." />
        ) : doctors.length === 0 ? (
          <EmptyState title="No matching doctors" description="Try adjusting your search or department filter." />
        ) : (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {doctors.map((doc) => (
                <div key={doc.id} className="card p-6 flex flex-col justify-between hover:shadow-md transition">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                          <Stethoscope className="w-6 h-6" />
                        </div>
                        <div>
                          <h2 className="text-base font-bold text-[#0F172A]">{doc.full_name}</h2>
                          <p className="text-xs font-semibold text-[#0D9488]">{doc.department_name}</p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          doc.is_available ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {doc.is_available ? 'Available' : 'Unavailable'}
                      </span>
                    </div>
                    <p className="mt-3 text-sm font-medium text-slate-700">{doc.specialization}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{doc.qualification} • {doc.experience_years} years exp.</p>
                    {doc.bio && <p className="mt-2.5 text-xs text-slate-600 line-clamp-2">{doc.bio}</p>}
                  </div>
                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <span className="text-[11px] text-slate-400 block">Consultation Fee</span>
                      <span className="text-base font-bold text-[#0F172A]">${Number(doc.consultation_fee).toFixed(2)}</span>
                    </div>
                    <Link to={`/patient/doctors/${doc.id}`} className="btn-primary text-xs px-3.5 py-2">
                      View & Book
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
      </div>
    </PublicLayout>
  );
}
