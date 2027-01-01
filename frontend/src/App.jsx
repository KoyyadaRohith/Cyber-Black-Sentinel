import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';
import ProtectedRoute from './components/auth/ProtectedRoute.jsx';

// Route-level code splitting: load heavy module bundles only when navigated to
const LandingPage = lazy(() => import('./pages/LandingPage.jsx'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage.jsx'));
const SignUpPage = lazy(() => import('./pages/auth/SignUpPage.jsx'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage.jsx'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage.jsx'));
const VerifyEmailPage = lazy(() => import('./pages/auth/VerifyEmailPage.jsx'));
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const LogAnalysisPage = lazy(() => import('./pages/LogAnalysisPage.jsx'));
const ThreatDetectionPage = lazy(() => import('./pages/ThreatDetectionPage.jsx'));
const DecodePage = lazy(() => import('./pages/DecodePage.jsx'));
const IncidentManagementPage = lazy(() => import('./pages/IncidentManagementPage.jsx'));
const IncidentInvestigationPage = lazy(() => import('./pages/IncidentInvestigationPage.jsx'));
const AutomationReportsPage = lazy(() => import('./pages/AutomationReportsPage.jsx'));
const ReportDetailPage = lazy(() => import('./pages/ReportDetailPage.jsx'));
const ProfilePage = lazy(() => import('./pages/ProfilePage.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));

function RouteLoader() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#F5F8FF] dark:bg-[#030817]">
      <div className="flex items-center gap-2.5 rounded-xl border border-blue-200/80 bg-white px-4 py-2.5 text-xs font-semibold text-[#0866E9] shadow-xs dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-[#43D9F5]">
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#0866E9]/25 border-t-[#0866E9] dark:border-[#43D9F5]/25 dark:border-t-[#43D9F5]" />
        <span>Loading module...</span>
      </div>
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteLoader />}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignUpPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/verify-email" element={<VerifyEmailPage />} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/workspace"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/log-analysis"
                element={
                  <ProtectedRoute>
                    <LogAnalysisPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/threat-intelligence"
                element={
                  <ProtectedRoute>
                    <ThreatDetectionPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/decode"
                element={
                  <ProtectedRoute>
                    <DecodePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/incidents"
                element={
                  <ProtectedRoute>
                    <IncidentManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/incidents/:incidentId"
                element={
                  <ProtectedRoute>
                    <IncidentInvestigationPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports"
                element={
                  <ProtectedRoute>
                    <AutomationReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/documentation"
                element={
                  <ProtectedRoute>
                    <AutomationReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reports/:reportId"
                element={
                  <ProtectedRoute>
                    <ReportDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/documentation/:reportId"
                element={
                  <ProtectedRoute>
                    <ReportDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/*"
                element={
                  <PublicLayout>
                    {({ openNotice }) => (
                      <Routes>
                        <Route path="/" element={<LandingPage onOpenNotice={openNotice} />} />
                        <Route path="/about" element={<LandingPage onOpenNotice={openNotice} />} />
                        <Route path="/features" element={<LandingPage onOpenNotice={openNotice} />} />
                        <Route path="/how-it-works" element={<LandingPage onOpenNotice={openNotice} />} />
                        <Route path="/faq" element={<LandingPage onOpenNotice={openNotice} />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                      </Routes>
                    )}
                  </PublicLayout>
                }
              />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
