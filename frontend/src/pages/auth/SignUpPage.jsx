import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, User, UserPlus } from 'lucide-react';
import AuthLayout from '../../components/auth/AuthLayout.jsx';
import AuthBrandPanel from '../../components/auth/AuthBrandPanel.jsx';
import AuthCard from '../../components/auth/AuthCard.jsx';
import AuthInput from '../../components/auth/AuthInput.jsx';
import PasswordInput from '../../components/auth/PasswordInput.jsx';
import PasswordRequirements from '../../components/auth/PasswordRequirements.jsx';
import AuthButton from '../../components/auth/AuthButton.jsx';
import GoogleAuthButton from '../../components/auth/GoogleAuthButton.jsx';
import AuthFeedback from '../../components/auth/AuthFeedback.jsx';
import { signInWithGoogle, signUp } from '../../services/authService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { evaluatePassword, isValidEmail } from '../../utils/passwordValidation.js';

export default function SignUpPage() {
  const navigate = useNavigate();
  const { isConfigured } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', message: '' });
    const errors = {};

    if (!fullName.trim() || fullName.trim().length < 2) {
      errors.fullName = 'Please enter your full name.';
    }
    if (!isValidEmail(email)) {
      errors.email = 'Please enter a valid email address.';
    }
    const { isValid } = evaluatePassword(password);
    if (!isValid) {
      errors.password = 'Password must satisfy all listed requirements.';
    }
    if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    if (!isConfigured) {
      setFeedback({
        type: 'error',
        message: 'Supabase authentication is not configured in this environment.',
      });
      return;
    }

    setLoading(true);
    try {
      const emailRedirectTo = `${window.location.origin}/verify-email`;
      const { data, error } = await signUp(
        email.trim(),
        password,
        { full_name: fullName.trim() },
        { emailRedirectTo }
      );

      if (error) {
        setFeedback({
          type: 'error',
          message: error.message || 'Unable to create account.',
        });
        return;
      }

      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setFeedback({
          type: 'info',
          message:
            'An account with this email may already exist. Please sign in or use Forgot Password.',
        });
        return;
      }

      if (data?.session) {
        navigate('/workspace', { replace: true });
      } else {
        setFeedback({
          type: 'success',
          message:
            'Account created. Please check your email inbox and click the verification link before signing in.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Registration failed. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setFeedback({ type: '', message: '' });
    if (!isConfigured) {
      setFeedback({
        type: 'error',
        message: 'Supabase authentication is not configured in this environment.',
      });
      return;
    }
    setGoogleLoading(true);
    try {
      const { error } = await signInWithGoogle(`${window.location.origin}/workspace`);
      if (error) {
        setFeedback({
          type: 'error',
          message: error.message || 'Unable to start Google sign-up.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to start Google sign-up.',
      });
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <AuthLayout maxWidth="max-w-7xl">
      <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16 xl:gap-20">
        <div className="flex justify-center lg:col-span-6">
          <AuthBrandPanel variant="signup" />
        </div>

        <div className="flex justify-center lg:col-span-6">
          <AuthCard className="w-full max-w-[460px] sm:p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#087BFF]/30 bg-[#EAF2FF] text-[#087BFF] dark:border-[#43D9F5]/35 dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
                <UserPlus className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#0b1736] sm:text-2xl dark:text-white">
                  Create Account
                </h2>
                <p className="text-xs text-slate-600 sm:text-sm dark:text-slate-300">
                  Join Cyber Black Sentinel
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} noValidate className="mt-3.5 space-y-2.5">
              <AuthFeedback type={feedback.type} message={feedback.message} />

              <AuthInput
                id="signup-fullname"
                label="Full Name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                icon={User}
                autoComplete="name"
                error={fieldErrors.fullName}
                required
                disabled={loading}
              />

              <AuthInput
                id="signup-email"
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

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <PasswordInput
                  id="signup-password"
                  label="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create password"
                  autoComplete="new-password"
                  error={fieldErrors.password}
                  required
                  disabled={loading}
                />

                <PasswordInput
                  id="signup-confirm-password"
                  label="Confirm Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm password"
                  autoComplete="new-password"
                  error={fieldErrors.confirmPassword}
                  required
                  disabled={loading}
                />
              </div>

              <PasswordRequirements password={password} variant="compact" />

              <div className="pt-0.5">
                <AuthButton loading={loading} disabled={googleLoading}>
                  Create Account
                </AuthButton>
              </div>
            </form>

            <div className="my-2.5 flex items-center gap-3">
              <div className="h-px flex-1 bg-blue-100 dark:bg-[#087BFF]/25" />
              <span className="text-[11px] font-medium tracking-wider text-slate-400 uppercase">
                or
              </span>
              <div className="h-px flex-1 bg-blue-100 dark:bg-[#087BFF]/25" />
            </div>

            <GoogleAuthButton
              onClick={handleGoogleSignUp}
              loading={googleLoading}
              disabled={loading}
              label="Continue with Google"
            />

            <p className="mt-3 text-center text-xs text-slate-600 sm:text-sm dark:text-slate-300">
              Already have an account?{' '}
              <Link
                to="/login"
                className="font-semibold text-[#087BFF] transition hover:underline dark:text-[#43D9F5]"
              >
                Sign In
              </Link>
            </p>
          </AuthCard>
        </div>
      </div>
    </AuthLayout>
  );
}
