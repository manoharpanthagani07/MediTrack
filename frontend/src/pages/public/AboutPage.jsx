import React from 'react';
import { Link } from 'react-router-dom';
import { Cpu, Lock, ShieldCheck, Stethoscope, Users } from 'lucide-react';
import PublicLayout from '../../components/layout/PublicLayout';

export default function AboutPage() {
  return (
    <PublicLayout>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
        <div className="card p-8">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#0D9488]">About MediTrack</span>
          <h1 className="mt-2 text-3xl font-bold text-[#0F172A]">
            Modern Clinical Operations & Patient Coordination
          </h1>
          <p className="mt-4 text-slate-600 leading-relaxed">
            MediTrack – Smart Healthcare Management System is designed to unify outpatient workflows for
            a clinic or hospital. It eliminates scheduling conflicts, preserves structured clinical history,
            digitizes prescriptions, and protects uploaded medical reports behind strict role-based access controls.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="card p-6">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center mb-3">
              <Users className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-semibold text-[#0F172A]">Three Dedicated Portals</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Patients book appointments, upload PDF reports, and download prescriptions. Doctors manage schedules,
              review authorized patient history, record consultation notes, and issue prescriptions. Administrators
              oversee departments, users, schedules, hospital analytics, and security audit trails.
            </p>
          </div>

          <div className="card p-6">
            <div className="w-10 h-10 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center mb-3">
              <Lock className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-semibold text-[#0F172A]">Privacy & Security First</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              All API endpoints enforce JWT authentication and backend role authorization. Passwords are hashed
              with Argon2, appointments use database transactions to prevent double-booking, and medical files are
              never exposed via public URLs.
            </p>
          </div>

          <div className="card p-6">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center mb-3">
              <Stethoscope className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-semibold text-[#0F172A]">Clinician-Led Care</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Diagnoses and prescriptions are strictly authored by verified doctors. Future AI assistants are
              architecturally separated and never permitted to independently diagnose or prescribe.
            </p>
          </div>

          <div className="card p-6">
            <div className="w-10 h-10 rounded-lg bg-teal-50 text-[#0D9488] flex items-center justify-center mb-3">
              <Cpu className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-semibold text-[#0F172A]">AI-Ready Architecture</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Uploaded PDF reports automatically undergo PyMuPDF text extraction and modular PII-redaction hooks,
              preparing the platform for safe AI report summarization and smart slot recommendations.
            </p>
          </div>
        </div>

        <div className="card p-6 flex flex-col sm:flex-row items-center justify-between gap-4 bg-blue-50/50 border-blue-200">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-7 h-7 text-[#2563EB] shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Ready to explore MediTrack?</h3>
              <p className="text-xs text-slate-600">Create a patient account or sign in with one of the seeded demo accounts.</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/doctors" className="btn-outline">Find Doctors</Link>
            <Link to="/register" className="btn-primary">Get Started</Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
