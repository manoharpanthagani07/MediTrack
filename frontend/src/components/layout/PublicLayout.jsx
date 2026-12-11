import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Activity, Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getDashboardPathForRole } from '../ProtectedRoute';

export default function PublicLayout({ children }) {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinkClass = ({ isActive }) =>
    `text-sm font-medium transition ${
      isActive ? 'text-[#2563EB]' : 'text-slate-600 hover:text-[#0F172A]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#2563EB] flex items-center justify-center text-white shadow-xs">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-[#0F172A]">MediTrack</span>
              <span className="hidden sm:inline-block ml-2 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-teal-50 text-[#0D9488]">
                Smart Care
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7">
            <NavLink to="/" end className={navLinkClass}>Home</NavLink>
            <NavLink to="/departments" className={navLinkClass}>Departments</NavLink>
            <NavLink to="/doctors" className={navLinkClass}>Doctors</NavLink>
            <NavLink to="/about" className={navLinkClass}>About</NavLink>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <Link to={getDashboardPathForRole(user.role)} className="btn-primary">
                Go to Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-outline">Sign In</Link>
                <Link to="/register" className="btn-primary">Patient Registration</Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-2.5">
              <NavLink to="/" end onClick={() => setMobileOpen(false)} className={navLinkClass}>Home</NavLink>
              <NavLink to="/departments" onClick={() => setMobileOpen(false)} className={navLinkClass}>Departments</NavLink>
              <NavLink to="/doctors" onClick={() => setMobileOpen(false)} className={navLinkClass}>Doctors</NavLink>
              <NavLink to="/about" onClick={() => setMobileOpen(false)} className={navLinkClass}>About</NavLink>
            </div>
            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              {user ? (
                <Link to={getDashboardPathForRole(user.role)} onClick={() => setMobileOpen(false)} className="btn-primary w-full">
                  Go to Dashboard
                </Link>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-outline w-full">Sign In</Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-primary w-full">Patient Registration</Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-white border-t border-slate-200 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center text-white">
                <Activity className="w-4 h-4" />
              </div>
              <span className="font-bold text-[#0F172A]">MediTrack</span>
            </div>
            <p className="mt-3 text-sm text-slate-500 leading-relaxed">
              Centralized smart healthcare management connecting patients, clinicians, and hospital operations securely.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">Quick Links</h4>
            <ul className="space-y-2 text-sm text-slate-600">
              <li><Link to="/departments" className="hover:text-[#2563EB]">Medical Departments</Link></li>
              <li><Link to="/doctors" className="hover:text-[#2563EB]">Doctors Directory</Link></li>
              <li><Link to="/about" className="hover:text-[#2563EB]">About MediTrack</Link></li>
              <li><Link to="/login" className="hover:text-[#2563EB]">Portal Sign In</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">Clinic Hours & Notice</h4>
            <p className="text-sm text-slate-600">Mon – Sat: 08:30 AM – 06:00 PM</p>
            <p className="mt-2 text-xs text-slate-400">
              Demo platform using synthetic fictional data. Not intended for live clinical diagnosis or emergency dispatch.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
