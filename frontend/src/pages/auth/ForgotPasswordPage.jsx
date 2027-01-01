import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail } from 'lucide-react';
import AuthLayout from '../../components/auth/AuthLayout.jsx';
import AuthCard from '../../components/auth/AuthCard.jsx';
import AuthInput from '../../components/auth/AuthInput.jsx';
import AuthButton from '../../components/auth/AuthButton.jsx';
import AuthFeedback from '../../components/auth/AuthFeedback.jsx';
import { resetPasswordForEmail } from '../../services/authService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { isValidEmail } from '../../utils/passwordValidation.js';

export default function ForgotPasswordPage() {
  const { isConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', message: '' });

    if (!isValidEmail(email)) {
      setEmailError('Please enter a valid email address.');
      return;
    }

    setEmailError('');
    if (!isConfigured) {
      setFeedback({
        type: 'error',
        message: 'Supabase authentication is not configured in this environment.',
      });
      return;
    }

    setLoading(true);
    try {
      const redirectTo = `${window.location.origin}/reset-password`;
      const { error } = await resetPasswordForEmail(email.trim(), redirectTo);
      if (error) {
        setFeedback({
          type: 'error',
          message: 'Unable to process the password reset request right now. Please try again later.',
        });
        return;
      }

      // Generic confirmation that does not disclose whether the email is registered
      setFeedback({
        type: 'success',
        message:
          'If an account exists for that email address, a password reset link has been sent.',
      });
    } catch {
      setFeedback({
        type: 'error',
        message: 'Unable to process the password reset request right now. Please try again later.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout maxWidth="max-w-lg" showHeader={false}>
      <AuthCard className="mx-auto w-full text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#087BFF]/30 bg-[#EAF2FF] text-[#087BFF] shadow-[0_0_24px_rgba(8,123,255,0.2)] dark:border-[#43D9F5]/40 dark:bg-[#087BFF]/15 dark:text-[#43D9F5]">
          <Mail className="h-7 w-7" />
        </div>

        <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-[#0b1736] dark:text-white">
          Forgot Your Password?
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
          Enter your registered email address and we&apos;ll send you a password reset link.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4 text-left">
          <AuthFeedback type={feedback.type} message={feedback.message} />

          <AuthInput
            id="forgot-email"
            label="Email Address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
            icon={Mail}
            autoComplete="email"
            error={emailError}
            required
            disabled={loading}
          />

          <AuthButton loading={loading}>Send Reset Link</AuthButton>
        </form>

        <Link
          to="/login"
          className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#087BFF] transition hover:underline sm:text-sm dark:text-[#43D9F5]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Sign In</span>
        </Link>
      </AuthCard>
    </AuthLayout>
  );
}
