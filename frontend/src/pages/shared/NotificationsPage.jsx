import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, CheckCircle2 } from 'lucide-react';
import api from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { EmptyState, LoadingSpinner } from '../../components/ui/CommonUI';

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filterUnread, setFilterUnread] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api
      .get('/notifications', { params: { unread_only: filterUnread } })
      .then((res) => {
        setItems(res.data.items || []);
        setUnreadCount(res.data.unread_count || 0);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [filterUnread]);

  const markRead = async (id) => {
    await api.patch(`/notifications/${id}/read`);
    load();
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    load();
  };

  return (
    <DashboardLayout
      title="Notifications"
      subtitle="Appointment updates, prescription alerts, and clinic announcements"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterUnread(false)}
            className={!filterUnread ? 'btn-primary text-xs px-3 py-1.5' : 'btn-outline text-xs px-3 py-1.5'}
          >
            All Notifications
          </button>
          <button
            type="button"
            onClick={() => setFilterUnread(true)}
            className={filterUnread ? 'btn-primary text-xs px-3 py-1.5' : 'btn-outline text-xs px-3 py-1.5'}
          >
            Unread ({unreadCount})
          </button>
        </div>

        {unreadCount > 0 && (
          <button type="button" onClick={markAllRead} className="btn-outline text-xs">
            <CheckCheck className="w-4 h-4 text-[#0D9488]" />
            Mark All Read
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading notifications..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description={filterUnread ? 'You have read all your notifications.' : 'No notifications yet.'}
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`card p-4 flex items-start justify-between gap-4 transition ${
                n.is_read ? 'bg-white' : 'bg-blue-50/40 border-blue-200'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${
                    n.is_read ? 'bg-slate-300' : 'bg-[#2563EB]'
                  }`}
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#0F172A]">{n.title}</h3>
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      {n.notification_type.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{n.message}</p>
                  <p className="mt-1.5 text-xs text-slate-400">
                    {new Date(n.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
              {!n.is_read && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="btn-outline text-xs px-2.5 py-1.5 shrink-0"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0D9488]" />
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
