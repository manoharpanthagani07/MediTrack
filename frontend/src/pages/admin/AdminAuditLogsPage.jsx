import React, { useEffect, useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import api from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { EmptyState, LoadingSpinner, Pagination } from '../../components/ui/CommonUI';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get('/admin/audit-logs', {
        params: {
          search: search || undefined,
          entity_type: entityType || undefined,
          page,
          page_size: 20,
        },
      })
      .then((res) => {
        setLogs(res.data.items || []);
        setTotalPages(res.data.total_pages || 1);
      })
      .finally(() => setLoading(false));
  }, [search, entityType, page]);

  return (
    <DashboardLayout title="Audit Logs" subtitle="Immutable security and clinical activity trail for sensitive operations">
      <div className="space-y-5">
        <div className="card p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search actor email, action, or details..."
              className="input-field pl-9"
            />
          </div>
          <select
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value);
              setPage(1);
            }}
            className="input-field sm:w-52"
          >
            <option value="">All Entity Types</option>
            {['user', 'patient', 'doctor', 'department', 'appointment', 'medical_record', 'prescription', 'medical_report', 'notification', 'system'].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading audit logs..." />
        ) : logs.length === 0 ? (
          <EmptyState icon={ShieldCheck} title="No audit logs matched" description="Try adjusting search or entity filters." />
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Entity</th>
                    <th className="px-4 py-3">Details</th>
                    <th className="px-4 py-3">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                        {new Date(l.created_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#0F172A]">{l.actor_email || 'system'}</p>
                        <p className="text-[10px] text-[#0D9488] font-semibold">{l.actor_role || 'SYSTEM'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono font-semibold text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded">
                          {l.action}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600">
                        {l.entity_type}{l.entity_id ? ` #${l.entity_id}` : ''}
                      </td>
                      <td className="px-4 py-3 text-slate-700 max-w-md">{l.details || '—'}</td>
                      <td className="px-4 py-3 font-mono text-slate-400">{l.ip_address || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
