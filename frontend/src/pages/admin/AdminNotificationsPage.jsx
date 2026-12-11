import React, { useEffect, useState } from 'react';
import { Bell, Send } from 'lucide-react';
import api, { getApiErrorMessage } from '../../api/client';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { AlertBanner, LoadingSpinner } from '../../components/ui/CommonUI';

export default function AdminNotificationsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recipientRole, setRecipientRole] = useState('ALL');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [banner, setBanner] = useState({ type: '', text: '' });

  const load = () => {
    setLoading(true);
    api
      .get('/admin/notifications')
      .then((res) => setItems(res.data || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleBroadcast = async (e) => {
    e.preventDefault();
    setSending(true);
    setBanner({ type: '', text: '' });
    try {
      const res = await api.post('/admin/notifications', {
        recipient_role: recipientRole,
        title,
        message,
        notification_type: 'SYSTEM_ANNOUNCEMENT',
      });
      setBanner({ type: 'success', text: `Announcement delivered to ${res.data.sent_count} user(s).` });
      setTitle('');
      setMessage('');
      load();
    } catch (err) {
      setBanner({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setSending(false);
    }
  };

  return (
    <DashboardLayout title="System Notifications" subtitle="Broadcast clinic announcements and monitor notification delivery">
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="card p-6 h-fit">
          <h2 className="text-base font-bold text-[#0F172A] mb-4 flex items-center gap-2">
            <Send className="w-4 h-4 text-[#2563EB]" />
            Send Announcement
          </h2>
          <AlertBanner type={banner.type} message={banner.text} onClose={() => setBanner({ type: '', text: '' })} />
          <form onSubmit={handleBroadcast} className="mt-3 space-y-4">
            <div>
              <label className="label-text">Target Audience</label>
              <select value={recipientRole} onChange={(e) => setRecipientRole(e.target.value)} className="input-field">
                <option value="ALL">All Patients & Doctors</option>
                <option value="PATIENT">All Patients</option>
                <option value="DOCTOR">All Doctors</option>
              </select>
            </div>
            <div>
              <label className="label-text">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Clinic Holiday Schedule"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Message *</label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Enter announcement message..."
                className="input-field"
              />
            </div>
            <button type="submit" disabled={sending} className="btn-primary w-full">
              {sending ? 'Sending...' : 'Broadcast Notification'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 card p-6">
          <h2 className="text-base font-bold text-[#0F172A] mb-4 flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#0D9488]" />
            Recent System Notifications
          </h2>
          {loading ? (
            <LoadingSpinner label="Loading notifications..." />
          ) : (
            <div className="divide-y divide-slate-100">
              {items.map((n) => (
                <div key={n.id} className="py-3 flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#0F172A]">{n.title}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        {n.notification_type}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                    <p className="text-[11px] text-slate-400 mt-1">To: {n.recipient_email}</p>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {new Date(n.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
