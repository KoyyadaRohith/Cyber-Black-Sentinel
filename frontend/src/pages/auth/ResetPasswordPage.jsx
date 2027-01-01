import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import AuthLayout from '../../components/auth/AuthLayout.jsx';
import AuthCard from '../../components/auth/AuthCard.jsx';
import PasswordInput from '../../components/auth/PasswordInput.jsx';
import PasswordRequirements from '../../components/auth/PasswordRequirements.jsx';
import AuthButton from '../../components/auth/AuthButton.jsx';
import AuthFeedback from '../../components/auth/AuthFeedback.jsx';
import {
  exchangeCodeForSession,
  getSession,
  onAuthStateChange,
  updatePassword,
  verifyEmailOtp,
} from '../../services/authService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { evaluatePassword } from '../../utils/passwordValidation.js';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { isConfigured } = useAuth();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    if (!isConfigured) {
      setCheckingSession(false);
      return undefined;
    }

    let mounted = true;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const tokenHash = params.get('token_hash');
    const type = params.get('type');

    async function verifyRecovery() {
      try {
        if (code) {
          const { data } = await exchangeCodeForSession(code);
          if (mounted && data?.session) setRecoveryReady(true);
        } else if (tokenHash && type === 'recovery') {
          const { data } = await verifyEmailOtp(tokenHash, 'recovery');
          if (mounted && data?.session) setRecoveryReady(true);
        }

        const { session } = await getSession();
        if (mounted && session) {
          setRecoveryReady(true);
        }
      } catch {
        // Handled by recoveryReady remaining false
      } finally {
        if (mounted) setCheckingSession(false);
      }
    }

    verifyRecovery();

    const { data } = onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        setRecoveryReady(true);
        setCheckingSession(false);
      }
    });

    return () => {
      mounted = false;
      data?.subscription?.unsubscribe?.();
    };
  }, [isConfigured]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', message: '' });

    if (!recoveryReady) {
      setFeedback({
        type: 'error',
        message:
          'A verified password recovery session is required. Please request a new reset link.',
      });
      return;
    }

    const errors = {};
    const { isValid } = evaluatePassword(newPassword);
    if (!isValid) {
      errors.newPassword = 'Password must satisfy all listed requirements.';
    }
    if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      const { error } = await updatePassword(newPassword);
      if (error) {
        setFeedback({
          type: 'error',
          message: error.message || 'Unable to update password. The recovery link may have expired.',
        });
        return;
      }

      setFeedback({
        type: 'success',
        message: 'Your password has been updated. Redirecting to Sign In...',
      });
      setTimeout(() => navigate('/login', { replace: true }), 1600);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to update password.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout maxWidth="max-w-3xl">
      <AuthCard className="mx-auto w-full">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#087BFF]/30 bg-[#EAF2FF] text-[#087BFF] shadow-[0_0_24px_rgba(8,123,255,0.2)] dark:border-[#43D9F5]/40 dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#0b1736] sm:text-3xl dark:text-white">
            Reset Your Password
          </h1>
          <p className="mt-1.5 text-xs text-slate-600 sm:text-sm dark:text-slate-300">
            Create a new password for your account.
          </p>
        </div>

        {!checkingSession && !recoveryReady && (
          <div className="mt-6 space-y-3 text-center">
            <AuthFeedback
              type="error"
              message="No verified password recovery session was detected. Open the reset link sent to your email or request a new one."
            />
            <Link
              to="/forgot-password"
              className="inline-flex text-xs font-semibold text-[#087BFF] hover:underline sm:text-sm dark:text-[#43D9F5]"
            >
              Request a new reset link
            </Link>
          </div>
        )}

        <div className="mt-7 grid items-start gap-6 md:grid-cols-12">
          <form onSubmit={handleSubmit} noValidate className="space-y-4 md:col-span-7">
            <AuthFeedback type={feedback.type} message={feedback.message} />

            <PasswordInput
              id="reset-new-password"
              label="New Password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password"
              autoComplete="new-password"
              error={fieldErrors.newPassword}
              required
              disabled={loading || !recoveryReady}
            />

            <PasswordInput
              id="reset-confirm-password"
              label="Confirm New Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              autoComplete="new-password"
              error={fieldErrors.confirmPassword}
              required
              disabled={loading || !recoveryReady}
            />

            <div className="pt-1">
              <AuthButton loading={loading} disabled={!recoveryReady}>
                Update Password
              </AuthButton>
            </div>
          </form>

          <div className="md:col-span-5">
            <PasswordRequirements password={newPassword} variant="panel" />
          </div>
        </div>
      </AuthCard>
    </AuthLayout>
  );
}
