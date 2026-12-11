import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Search } from 'lucide-react';
import api from '../../api/client';
import PublicLayout from '../../components/layout/PublicLayout';
import { EmptyState, LoadingSpinner } from '../../components/ui/CommonUI';

export default function DepartmentsPage() {
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get('/departments', { params: { active_only: true, search: search || undefined } })
      .then((r) => setDepartments(r.data))
      .catch(() => setDepartments([]))
      .finally(() => setLoading(false));
  }, [search]);

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">Clinical Units</p>
            <h1 className="text-3xl font-bold text-[#0F172A] mt-1">Medical Departments</h1>
            <p className="text-sm text-slate-600 mt-1">Explore specialized care units and browse available doctors.</p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search departments..."
              className="input-field pl-9"
            />
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading departments..." />
        ) : departments.length === 0 ? (
          <EmptyState title="No departments found" description="Try clearing your search filter." />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {departments.map((dept) => (
              <div key={dept.id} className="card p-6 flex flex-col justify-between hover:shadow-md transition">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#0D9488] flex items-center justify-center">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded bg-slate-100 text-slate-600">
                      {dept.code}
                    </span>
                  </div>
                  <h2 className="mt-4 text-lg font-bold text-[#0F172A]">{dept.name}</h2>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    {dept.description || 'Specialized outpatient consultation and clinical care.'}
                  </p>
                </div>
                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    {dept.doctor_count} Active Doctor{dept.doctor_count === 1 ? '' : 's'}
                  </span>
                  <Link
                    to={`/doctors?department_id=${dept.id}`}
                    className="text-xs font-semibold text-[#2563EB] hover:underline"
                  >
                    View Doctors →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
