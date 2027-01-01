import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import AuthLayout from '../../components/auth/AuthLayout.jsx';
import AuthBrandPanel from '../../components/auth/AuthBrandPanel.jsx';
import AuthCard from '../../components/auth/AuthCard.jsx';
import AuthInput from '../../components/auth/AuthInput.jsx';
import PasswordInput from '../../components/auth/PasswordInput.jsx';
import AuthButton from '../../components/auth/AuthButton.jsx';
import GoogleAuthButton from '../../components/auth/GoogleAuthButton.jsx';
import AuthFeedback from '../../components/auth/AuthFeedback.jsx';
import { resendConfirmationEmail, signIn, signInWithGoogle } from '../../services/authService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { isValidEmail } from '../../utils/passwordValidation.js';

export default function LoginPage() {
  const navigate = useNavigate();
  const { isConfigured } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [resending, setResending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    setNeedsConfirmation(false);
    const errors = {};

    if (!isValidEmail(email)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Please enter your password.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    if (!isConfigured) {
      setFormError('Supabase authentication is not configured in this environment.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await signIn(email.trim(), password);
      if (error) {
        const msg = error.message || 'Invalid email or password.';
        setFormError(msg);
        if (msg.toLowerCase().includes('email not confirmed')) {
          setNeedsConfirmation(true);
        }
        return;
      }
      if (data?.session) {
        navigate('/workspace', { replace: true });
      } else {
        setFormError('Unable to establish an authenticated session.');
      }
    } catch (err) {
      setFormError(err?.message || 'Sign in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!isValidEmail(email) || resending) return;
    setResending(true);
    setFormError('');
    setFormSuccess('');
    try {
      const { error } = await resendConfirmationEmail(
        email.trim(),
        `${window.location.origin}/verify-email`
      );
      if (error) {
        setFormError(error.message || 'Unable to resend verification email.');
        return;
      }
      setNeedsConfirmation(false);
      setFormSuccess(
        'Verification email sent. Please check your inbox (and spam folder) and click the link before signing in.'
      );
    } catch (err) {
      setFormError(err?.message || 'Unable to resend verification email.');
    } finally {
      setResending(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError('');
    if (!isConfigured) {
      setFormError('Supabase authentication is not configured in this environment.');
      return;
    }
    setGoogleLoading(true);
    try {
      const { error } = await signInWithGoogle(`${window.location.origin}/workspace`);
      if (error) {
        setFormError(error.message || 'Unable to start Google sign-in.');
      }
    } catch (err) {
      setFormError(err?.message || 'Unable to start Google sign-in.');
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <AuthLayout maxWidth="max-w-7xl">
      <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16 xl:gap-20">
        <div className="flex justify-center lg:col-span-6">
          <AuthBrandPanel variant="login" />
        </div>

        <div className="flex justify-center lg:col-span-6">
          <AuthCard className="w-full max-w-[460px]">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#087BFF]/30 bg-[#EAF2FF] text-[#087BFF] dark:border-[#43D9F5]/35 dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#0b1736] sm:text-2xl dark:text-white">
                  Sign In
                </h2>
                <p className="text-xs text-slate-600 sm:text-sm dark:text-slate-300">
                  Access your account to continue
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              <AuthFeedback type="error" message={formError} />
              <AuthFeedback type="success" message={formSuccess} />
              {needsConfirmation && (
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={resending}
                  className="w-full rounded-xl border border-[#087BFF]/40 bg-[#EAF2FF]/70 px-3.5 py-2 text-xs font-semibold text-[#087BFF] transition hover:bg-[#EAF2FF] disabled:opacity-60 dark:border-[#43D9F5]/40 dark:bg-[#087BFF]/15 dark:text-[#43D9F5] dark:hover:bg-[#087BFF]/25"
                >
                  {resending ? 'Sending verification email...' : 'Resend verification email'}
                </button>
              )}

              <AuthInput
                id="login-email"
                label="Email Address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                icon={Mail}
                autoComplete="email"
                error={fieldErrors.email}
                required
                disabled={loading}
              />

              <PasswordInput
                id="login-password"
                label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                error={fieldErrors.password}
                required
                disabled={loading}
              />

              <div className="flex items-center justify-between gap-2 pt-1 text-xs sm:text-[13px]">
                <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600 select-none dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-blue-300 text-[#087BFF] focus:ring-[#087BFF]/30 dark:border-[#087BFF]/50 dark:bg-[#071329]"
                  />
                  <span>Remember me</span>
                </label>

                <Link
                  to="/forgot-password"
                  className="font-semibold text-[#087BFF] transition hover:underline dark:text-[#43D9F5]"
                >
                  Forgot Password?
                </Link>
              </div>

              <div className="pt-1">
                <AuthButton loading={loading}>Sign In</AuthButton>
              </div>
            </form>

            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-blue-100 dark:bg-[#087BFF]/25" />
              <span className="text-[11px] font-medium tracking-wider text-slate-400 uppercase">
                or
              </span>
              <div className="h-px flex-1 bg-blue-100 dark:bg-[#087BFF]/25" />
            </div>

            <GoogleAuthButton
              onClick={handleGoogleSignIn}
              loading={googleLoading}
              disabled={loading}
              label="Continue with Google"
            />

            <p className="mt-4 text-center text-xs text-slate-600 sm:text-sm dark:text-slate-300">
              Don&apos;t have an account?{' '}
              <Link
                to="/signup"
                className="font-semibold text-[#087BFF] transition hover:underline dark:text-[#43D9F5]"
              >
                Create one
              </Link>
            </p>
          </AuthCard>
        </div>
      </div>
    </AuthLayout>
  );
}
