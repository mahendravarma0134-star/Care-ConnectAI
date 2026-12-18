import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import { AiChatProvider } from './context/AiChatContext.jsx';
import { FloatingAiAssistant } from './components/FloatingAiAssistant.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { AboutPage } from './pages/AboutPage.jsx';
import { ServicesPage } from './pages/ServicesPage.jsx';
import { EmergencyPage } from './pages/EmergencyPage.jsx';
import { FirstAidPage } from './pages/FirstAidPage.jsx';
import { HospitalsPage } from './pages/HospitalsPage.jsx';
import { AiAssistantPage } from './pages/AiAssistantPage.jsx';
import { SymptomAnalyzerPage } from './pages/SymptomAnalyzerPage.jsx';
import { DoctorsPage } from './pages/DoctorsPage.jsx';
import { AppointmentsPage } from './pages/AppointmentsPage.jsx';
import { ReportsPage } from './pages/ReportsPage.jsx';
import { MedicalHistoryPage } from './pages/MedicalHistoryPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { ProfilePage } from './pages/ProfilePage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <AiChatProvider>
          <ScrollToTop />
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/emergency-services" element={<EmergencyPage />} />
            <Route path="/first-aid" element={<FirstAidPage />} />
            <Route path="/hospitals" element={<HospitalsPage />} />
            <Route path="/ai-assistant" element={<AiAssistantPage />} />
            <Route path="/symptom-analyzer" element={<SymptomAnalyzerPage />} />
            <Route path="/doctors" element={<DoctorsPage />} />
            <Route path="/appointments" element={<AppointmentsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/medical-history" element={<MedicalHistoryPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          <FloatingAiAssistant />
        </AiChatProvider>
      </LanguageProvider>
    </AuthProvider>
  );
}
