import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';

// Public Pages
import LandingPage from './pages/public/LandingPage';
import AboutPage from './pages/public/AboutPage';
import DepartmentsPage from './pages/public/DepartmentsPage';
import DoctorsDirectoryPage from './pages/public/DoctorsDirectoryPage';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';

// Shared Authenticated Page
import NotificationsPage from './pages/shared/NotificationsPage';

// Patient Pages
import PatientDashboard from './pages/patient/PatientDashboard';
import PatientProfilePage from './pages/patient/PatientProfilePage';
import FindDoctorsPage from './pages/patient/FindDoctorsPage';
import DoctorDetailsBookingPage from './pages/patient/DoctorDetailsBookingPage';
import PatientAppointmentsPage from './pages/patient/PatientAppointmentsPage';
import PatientMedicalHistoryPage from './pages/patient/PatientMedicalHistoryPage';
import PatientPrescriptionsPage from './pages/patient/PatientPrescriptionsPage';
import PatientReportsPage from './pages/patient/PatientReportsPage';

// Doctor Pages
import DoctorDashboard from './pages/doctor/DoctorDashboard';
import DoctorProfilePage from './pages/doctor/DoctorProfilePage';
import DoctorSchedulePage from './pages/doctor/DoctorSchedulePage';
import DoctorAppointmentsPage from './pages/doctor/DoctorAppointmentsPage';
import DoctorPatientDetailsPage from './pages/doctor/DoctorPatientDetailsPage';
import ConsultationWorkspacePage from './pages/doctor/ConsultationWorkspacePage';
import CreatePrescriptionPage from './pages/doctor/CreatePrescriptionPage';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import ManagePatientsPage from './pages/admin/ManagePatientsPage';
import ManageDoctorsPage from './pages/admin/ManageDoctorsPage';
import ManageDepartmentsPage from './pages/admin/ManageDepartmentsPage';
import ManageAppointmentsPage from './pages/admin/ManageAppointmentsPage';
import ManageSchedulesPage from './pages/admin/ManageSchedulesPage';
import AdminAnalyticsPage from './pages/admin/AdminAnalyticsPage';
import AdminNotificationsPage from './pages/admin/AdminNotificationsPage';
import AdminAuditLogsPage from './pages/admin/AdminAuditLogsPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/departments" element={<DepartmentsPage />} />
          <Route path="/doctors" element={<DoctorsDirectoryPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Patient Routes */}
          <Route path="/patient/dashboard" element={<ProtectedRoute allowedRoles={['PATIENT']}><PatientDashboard /></ProtectedRoute>} />
          <Route path="/patient/profile" element={<ProtectedRoute allowedRoles={['PATIENT']}><PatientProfilePage /></ProtectedRoute>} />
          <Route path="/patient/find-doctors" element={<ProtectedRoute allowedRoles={['PATIENT']}><FindDoctorsPage /></ProtectedRoute>} />
          <Route path="/patient/doctors/:doctorId" element={<ProtectedRoute allowedRoles={['PATIENT']}><DoctorDetailsBookingPage /></ProtectedRoute>} />
          <Route path="/patient/appointments" element={<ProtectedRoute allowedRoles={['PATIENT']}><PatientAppointmentsPage /></ProtectedRoute>} />
          <Route path="/patient/medical-history" element={<ProtectedRoute allowedRoles={['PATIENT']}><PatientMedicalHistoryPage /></ProtectedRoute>} />
          <Route path="/patient/prescriptions" element={<ProtectedRoute allowedRoles={['PATIENT']}><PatientPrescriptionsPage /></ProtectedRoute>} />
          <Route path="/patient/reports" element={<ProtectedRoute allowedRoles={['PATIENT']}><PatientReportsPage /></ProtectedRoute>} />
          <Route path="/patient/notifications" element={<ProtectedRoute allowedRoles={['PATIENT']}><NotificationsPage /></ProtectedRoute>} />

          {/* Doctor Routes */}
          <Route path="/doctor/dashboard" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorDashboard /></ProtectedRoute>} />
          <Route path="/doctor/profile" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorProfilePage /></ProtectedRoute>} />
          <Route path="/doctor/schedule" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorSchedulePage /></ProtectedRoute>} />
          <Route path="/doctor/appointments" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorAppointmentsPage /></ProtectedRoute>} />
          <Route path="/doctor/patients/:patientId" element={<ProtectedRoute allowedRoles={['DOCTOR']}><DoctorPatientDetailsPage /></ProtectedRoute>} />
          <Route path="/doctor/consultation/:appointmentId" element={<ProtectedRoute allowedRoles={['DOCTOR']}><ConsultationWorkspacePage /></ProtectedRoute>} />
          <Route path="/doctor/prescriptions/new/:appointmentId" element={<ProtectedRoute allowedRoles={['DOCTOR']}><CreatePrescriptionPage /></ProtectedRoute>} />
          <Route path="/doctor/notifications" element={<ProtectedRoute allowedRoles={['DOCTOR']}><NotificationsPage /></ProtectedRoute>} />

          {/* Admin Routes */}
          <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/patients" element={<ProtectedRoute allowedRoles={['ADMIN']}><ManagePatientsPage /></ProtectedRoute>} />
          <Route path="/admin/doctors" element={<ProtectedRoute allowedRoles={['ADMIN']}><ManageDoctorsPage /></ProtectedRoute>} />
          <Route path="/admin/departments" element={<ProtectedRoute allowedRoles={['ADMIN']}><ManageDepartmentsPage /></ProtectedRoute>} />
          <Route path="/admin/appointments" element={<ProtectedRoute allowedRoles={['ADMIN']}><ManageAppointmentsPage /></ProtectedRoute>} />
          <Route path="/admin/schedules" element={<ProtectedRoute allowedRoles={['ADMIN']}><ManageSchedulesPage /></ProtectedRoute>} />
          <Route path="/admin/analytics" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminAnalyticsPage /></ProtectedRoute>} />
          <Route path="/admin/notifications" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminNotificationsPage /></ProtectedRoute>} />
          <Route path="/admin/audit-logs" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminAuditLogsPage /></ProtectedRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
