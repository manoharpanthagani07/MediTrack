import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Lock, Mail } from 'lucide-react';
import { getApiErrorMessage } from '../../api/client';
import { getDashboardPathForRole } from '../../components/ProtectedRoute';
import { AlertBanner } from '../../components/ui/CommonUI';
import { useAuth } from '../../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      navigate(getDashboardPathForRole(user.role), { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid login credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#2563EB] flex items-center justify-center text-white shadow-xs">
            <Activity className="w-5 h-5" />
          </div>
          <span className="text-2xl font-bold text-[#0F172A]">MediTrack</span>
        </Link>
        <h1 className="mt-5 text-2xl font-bold text-[#0F172A]">Sign in to your portal</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Secure access for Patients, Doctors, and Hospital Administrators
        </p>
      </div>

      <div className="mt-7 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="card p-7 space-y-5">
          <AlertBanner type="error" message={error} onClose={() => setError('')} />

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label-text">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@meditrack.demo"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <div>
              <label className="label-text">Password</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-200">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
              Seeded Demo Accounts (Quick Fill)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('jordan.taylor@meditrack.demo', 'Demo@MediTrack2026')}
                className="btn-outline py-1.5 px-2 text-xs"
              >
                Patient
              </button>
              <button
                type="button"
                onClick={() => fillDemo('elena.vance@meditrack.demo', 'Demo@MediTrack2026')}
                className="btn-outline py-1.5 px-2 text-xs"
              >
                Doctor
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@meditrack.demo', 'Admin@MediTrack2026')}
                className="btn-outline py-1.5 px-2 text-xs"
              >
                Admin
              </button>
            </div>
          </div>

          <p className="text-center text-sm text-slate-600 pt-2">
            New patient?{' '}
            <Link to="/register" className="font-semibold text-[#2563EB] hover:underline">
              Create a patient account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
