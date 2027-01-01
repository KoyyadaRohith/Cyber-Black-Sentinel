import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, KeyRound, Loader2, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { supabase } from '../../lib/supabaseClient.js';
import {
  resendConfirmationEmail,
  signIn,
  updateEmail,
  updatePassword,
} from '../../services/authService.js';
import { evaluatePassword, isValidEmail } from '../../utils/passwordValidation.js';

function formatSessionExpiry(expiresAt) {
  if (!expiresAt) return null;
  const ms = typeof expiresAt === 'number' && expiresAt < 1e12 ? expiresAt * 1000 : expiresAt;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function SecurityInformationCard({ user }) {
  const navigate = useNavigate();
  const { session, signOut } = useAuth();

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  // Email Address & Verification state
  const [accountEmail, setAccountEmail] = useState(user?.email || '');
  const [savingEmail, setSavingEmail] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [emailSuccess, setEmailSuccess] = useState('');

  // Active Sessions state
  const [sessionBusy, setSessionBusy] = useState(false);
  const [sessionFeedback, setSessionFeedback] = useState({ type: '', message: '' });

  useEffect(() => {
    setAccountEmail(user?.email || '');
  }, [user?.email]);

  const emailConfirmed = Boolean(user?.email_confirmed_at || user?.confirmed_at);
  const expiryText = formatSessionExpiry(session?.expires_at);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');

    if (!currentPassword) {
      setPwError('Please enter your current password.');
      return;
    }

    const pwCheck = evaluatePassword(newPassword);
    if (!pwCheck.isValid) {
      setPwError('Use a strong password with at least 8 characters, including letters, numbers, and symbols.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.');
      return;
    }

    setSavingPw(true);
    try {
      // Re-verify current password before updating
      if (user?.email) {
        const { error: verifyErr } = await signIn(user.email, currentPassword);
        if (verifyErr) {
          setPwError('Current password is incorrect.');
          return;
        }
      }

      const { error: authErr } = await updatePassword(newPassword);
      if (authErr) {
        setPwError(authErr.message || 'Unable to update password.');
      } else {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPwSuccess('Password updated successfully.');
      }
    } catch (err) {
      setPwError(err?.message || 'Unable to update password.');
    } finally {
      setSavingPw(false);
    }
  };

  const handleUpdateEmail = async (e) => {
    e.preventDefault();
    setEmailError('');
    setEmailSuccess('');

    const trimmed = accountEmail.trim();
    if (!isValidEmail(trimmed)) {
      setEmailError('Please enter a valid email address.');
      return;
    }
    if (trimmed.toLowerCase() === (user?.email || '').toLowerCase()) {
      setEmailError('Enter a different email address to update your login email.');
      return;
    }

    setSavingEmail(true);
    try {
      const { error } = await updateEmail(trimmed, `${window.location.origin}/profile`);
      if (error) {
        setEmailError(error.message || 'Unable to update email address.');
      } else {
        setEmailSuccess(
          'Verification link sent to your new email address. Confirm it to complete the update.'
        );
      }
    } catch (err) {
      setEmailError(err?.message || 'Unable to update email address.');
    } finally {
      setSavingEmail(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user?.email || resendingEmail) return;
    setEmailError('');
    setEmailSuccess('');
    setResendingEmail(true);
    try {
      const { error } = await resendConfirmationEmail(
        user.email,
        `${window.location.origin}/verify-email`
      );
      if (error) {
        setEmailError(error.message || 'Unable to resend verification email.');
      } else {
        setEmailSuccess('Verification link resent to your email address.');
      }
    } catch (err) {
      setEmailError(err?.message || 'Unable to resend verification email.');
    } finally {
      setResendingEmail(false);
    }
  };

  const handleSignOutOthers = async () => {
    setSessionFeedback({ type: '', message: '' });
    if (!supabase) {
      setSessionFeedback({
        type: 'error',
        message: 'Authentication client is not configured.',
      });
      return;
    }
    setSessionBusy(true);
    try {
      const { error } = await supabase.auth.signOut({ scope: 'others' });
      if (error) {
        setSessionFeedback({
          type: 'error',
          message: error.message || 'Unable to sign out other sessions.',
        });
      } else {
        setSessionFeedback({
          type: 'success',
          message: 'All other active sessions have been signed out.',
        });
      }
    } catch (err) {
      setSessionFeedback({
        type: 'error',
        message: err?.message || 'Unable to sign out other sessions.',
      });
    } finally {
      setSessionBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const inputClass =
    'w-full rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-[#0b1736] outline-none transition placeholder:text-slate-400 focus:border-[#3B5BFF] focus:ring-2 focus:ring-[#3B5BFF]/15 dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-[#43D9F5] dark:focus:ring-[#43D9F5]/20';

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_-12px_rgba(79,70,229,0.12)] transition-colors duration-300 sm:p-8 dark:border-[#087BFF]/25 dark:bg-[#0B1932]/90 dark:shadow-none">
      {/* Section 1: Change Password */}
      <div>
        <div className="border-b border-slate-100 pb-4 dark:border-[#087BFF]/15">
          <h2 className="flex items-center gap-2 text-xl font-bold text-[#0b1736] dark:text-white">
            <KeyRound className="h-5 w-5 text-[#3B5BFF] dark:text-[#43D9F5]" />
            <span>Change Password</span>
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Use a strong password with at least 8 characters, including letters and numbers.
          </p>
        </div>

        <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="sec-current-pw"
              className="mb-1.5 block text-sm font-semibold text-[#0b1736] dark:text-slate-200"
            >
              Current Password
            </label>
            <input
              id="sec-current-pw"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sec-new-pw"
                className="mb-1.5 block text-sm font-semibold text-[#0b1736] dark:text-slate-200"
              >
                New Password
              </label>
              <input
                id="sec-new-pw"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="sec-confirm-pw"
                className="mb-1.5 block text-sm font-semibold text-[#0b1736] dark:text-slate-200"
              >
                Confirm New Password
              </label>
              <input
                id="sec-confirm-pw"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                className={inputClass}
              />
            </div>
          </div>

          {pwError && (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {pwError}
            </p>
          )}
          {pwSuccess && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{pwSuccess}</span>
            </p>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingPw}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#3B5BFF] to-[#4F46E5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60 dark:from-[#087BFF] dark:to-[#00B9E8]"
            >
              {savingPw && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Update Password</span>
            </button>
          </div>
        </form>
      </div>

      {/* Section 2: Email Address & Verification */}
      <div className="mt-8 border-t border-slate-100 pt-7 dark:border-[#087BFF]/15">
        <div className="border-b border-slate-100 pb-4 dark:border-[#087BFF]/15">
          <h3 className="text-lg font-bold text-[#0b1736] dark:text-white">
            Email Address &amp; Verification
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Update your login email or resend your email verification link.
          </p>
        </div>

        <form onSubmit={handleUpdateEmail} className="mt-5 space-y-3">
          <label
            htmlFor="sec-account-email"
            className="block text-sm font-semibold text-[#0b1736] dark:text-slate-200"
          >
            Account Email
          </label>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              id="sec-account-email"
              type="email"
              value={accountEmail}
              onChange={(e) => setAccountEmail(e.target.value)}
              className={`${inputClass} sm:flex-1`}
            />
            <button
              type="submit"
              disabled={savingEmail}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-[#3B5BFF]/70 bg-white px-8 py-2.5 text-sm font-semibold text-[#3B5BFF] transition hover:bg-indigo-50 disabled:opacity-60 sm:min-w-[220px] dark:border-[#43D9F5]/70 dark:bg-transparent dark:text-[#43D9F5] dark:hover:bg-[#087BFF]/15"
            >
              {savingEmail && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Update Email</span>
            </button>
          </div>

          {!emailConfirmed && (
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={resendingEmail}
              className="text-xs font-semibold text-[#3B5BFF] hover:underline disabled:opacity-60 dark:text-[#43D9F5]"
            >
              {resendingEmail ? 'Sending verification link...' : 'Resend verification email'}
            </button>
          )}

          {emailError && (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {emailError}
            </p>
          )}
          {emailSuccess && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{emailSuccess}</span>
            </p>
          )}
        </form>
      </div>

      {/* Section 3: Active Sessions */}
      <div className="mt-8 border-t border-slate-100 pt-7 dark:border-[#087BFF]/15">
        <div className="border-b border-slate-100 pb-4 dark:border-[#087BFF]/15">
          <h3 className="text-lg font-bold text-[#0b1736] dark:text-white">
            Active Sessions
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Current session is active and refreshes automatically
            {expiryText ? ` (expires ${expiryText}).` : '.'}
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={sessionBusy}
            onClick={handleSignOutOthers}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-[#087BFF]/35 dark:bg-[#071329] dark:text-slate-200 dark:hover:bg-[#13294B]"
          >
            {sessionBusy && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Sign Out of Other Sessions</span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50 dark:border-red-500/45 dark:bg-transparent dark:text-red-400 dark:hover:bg-red-950/40"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>

        {sessionFeedback.message && (
          <p
            role={sessionFeedback.type === 'error' ? 'alert' : 'status'}
            className={`mt-3 text-xs font-medium ${
              sessionFeedback.type === 'error'
                ? 'text-red-600 dark:text-red-400'
                : 'text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {sessionFeedback.message}
          </p>
        )}
      </div>
    </section>
  );
}
