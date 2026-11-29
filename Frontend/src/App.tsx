import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthProvider';
import { Layout } from './components/Layout';
import { RequireAuth } from './auth/RequireAuth';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { VerifyEmailPage } from './features/auth/VerifyEmailPage';
import { PsychologistsPage } from './features/psychologists/PsychologistsPage';
import { PsychologistPage } from './features/psychologists/PsychologistPage';
import { MyAppointmentsPage } from './features/appointments/MyAppointmentsPage';
import { ForgotPasswordPage } from './features/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './features/auth/ResetPasswordPage';
import { ConfirmEmailChangePage } from './features/auth/ConfirmEmailChangePage';
import { AccountPage } from './features/account/AccountPage';
import { AgendaPage } from './features/schedule/AgendaPage';
import { ProfilePage } from './features/profile/ProfilePage';

/** Página de inicio según el rol: el psicólogo va a su agenda; el resto, al listado de psicólogos. */
function Home() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/entrar" replace />;
  return <Navigate to={user.role === 'psicologo' ? '/agenda' : '/psicologos'} replace />;
}

export function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/entrar" element={<LoginPage />} />
        <Route path="/registro" element={<RegisterPage />} />
        {/* Rutas que usan los enlaces de los correos del backend (ver Backend/src/services/authService.ts). */}
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/recuperar" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/confirm-email-change" element={<ConfirmEmailChangePage />} />
        <Route
          path="/cuenta"
          element={
            <RequireAuth>
              <AccountPage />
            </RequireAuth>
          }
        />
        <Route
          path="/psicologos"
          element={
            <RequireAuth>
              <PsychologistsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/psicologos/:id"
          element={
            <RequireAuth>
              <PsychologistPage />
            </RequireAuth>
          }
        />
        <Route
          path="/citas"
          element={
            <RequireAuth>
              <MyAppointmentsPage />
            </RequireAuth>
          }
        />
        {/* /agenda y /perfil también son destinos de los correos de aprobación y rechazo del psicólogo. */}
        <Route
          path="/agenda"
          element={
            <RequireAuth>
              <AgendaPage />
            </RequireAuth>
          }
        />
        <Route
          path="/perfil"
          element={
            <RequireAuth>
              <ProfilePage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Home />} />
      </Routes>
    </Layout>
  );
}
