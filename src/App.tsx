import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import MainLayout from './components/layout/MainLayout';
import ProtectedRoute from './utils/ProtectedRoute';
import { UserRole } from './types';
import './i18n';
import './custom.css';

// Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Documents from './pages/Documents';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import Technicians from './pages/Technicians';
import CreateTechnician from './pages/CreateTechnician';
import Users from './pages/Users';
import SystemSettings from './pages/SystemSettings';
import Interventions from './pages/Interventions';
import InterventionDetails from './pages/InterventionDetails';
import Unauthorized from './pages/Unauthorized';
import NotFound from './pages/NotFound';
import TechnicianReports from './pages/TechnicianReports';
import Messages from './pages/Messages';
import SpecialtiesManagement from './pages/SpecialtiesManagement'; // Nouvelle import

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/unauthorized" element={<Unauthorized />} />

            {/* Messages Route - Interface dédiée sans navbar */}
            <Route element={<ProtectedRoute />}>
              <Route path="/messages" element={<Messages />} />
            </Route>

            {/* Protected Routes within Main Layout */}
            <Route element={<MainLayout />}>
              {/* Routes for all authenticated users */}
              <Route element={<ProtectedRoute />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/documents" element={<Documents />} />
                <Route path="/interventions" element={<Interventions />} />
                <Route path="/interventions/:id" element={<InterventionDetails />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/settings" element={<Settings />} />
              </Route>

              {/* Manager & Admin Only Routes */}
              <Route element={<ProtectedRoute allowedRoles={[UserRole.MANAGER, UserRole.ADMIN]} />}>
                <Route path="/reports" element={<TechnicianReports />} />
                <Route path="/technicians" element={<Technicians />} />
                <Route path="/technicians/create" element={<CreateTechnician />} />
                <Route path="/specialties" element={<SpecialtiesManagement />} />
              </Route>

              {/* Admin Only Routes */}
              <Route element={<ProtectedRoute allowedRoles={[UserRole.ADMIN]} />}>
                <Route path="/users" element={<Users />} />
                <Route path="/settings/system" element={<SystemSettings />} />
              </Route>
            </Route>

            {/* Not Found Route */}
            <Route path="/404" element={<NotFound />} />
            <Route path="*" element={<Navigate to="/404" replace />} />
          </Routes>
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;