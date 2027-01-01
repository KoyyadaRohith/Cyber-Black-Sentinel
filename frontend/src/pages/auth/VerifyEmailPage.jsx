import React, { useEffect, useState } from 'react';
import AuthLayout from '../../components/auth/AuthLayout.jsx';
import AuthCard from '../../components/auth/AuthCard.jsx';
import VerificationStatus from '../../components/auth/VerificationStatus.jsx';
import {
  exchangeCodeForSession,
  getSession,
  verifyEmailOtp,
} from '../../services/authService.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function VerifyEmailPage() {
  const { isConfigured } = useAuth();
  const [state, setState] = useState({
    status: 'loading',
    title: '',
    message: '',
  });

  useEffect(() => {
    let mounted = true;

    async function checkVerification() {
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

      const urlError =
        searchParams.get('error_description') ||
        hashParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error');

      if (urlError) {
        if (mounted) {
          setState({
            status: 'error',
            title: 'Verification Link Invalid or Expired',
            message:
              'This email verification link is invalid or has expired. Please sign up again or request a fresh confirmation email.',
          });
        }
        return;
      }

      if (!isConfigured) {
        if (mounted) {
          setState({
            status: 'error',
            title: 'Verification Unavailable',
            message: 'Supabase authentication is not configured in this environment.',
          });
        }
        return;
      }

      const code = searchParams.get('code');
      const tokenHash = searchParams.get('token_hash');
      const type = searchParams.get('type') || 'signup';

      try {
        if (code) {
          const { data, error } = await exchangeCodeForSession(code);
          if (error || !data?.session?.user?.email_confirmed_at) {
            throw new Error(error?.message || 'Verification failed.');
          }
          if (mounted) {
            setState({
              status: 'success',
              title: 'Email Verified!',
              message:
                'Your email address has been successfully verified. You can now sign in to your account.',
            });
          }
          return;
        }

        if (tokenHash) {
          const { data, error } = await verifyEmailOtp(tokenHash, type);
          if (error || !data?.user?.email_confirmed_at) {
            throw new Error(error?.message || 'Verification failed.');
          }
          if (mounted) {
            setState({
              status: 'success',
              title: 'Email Verified!',
              message:
                'Your email address has been successfully verified. You can now sign in to your account.',
            });
          }
          return;
        }

        const { session } = await getSession();
        if (session?.user?.email_confirmed_at) {
          if (mounted) {
            setState({
              status: 'success',
              title: 'Email Verified!',
              message:
                'Your email address has been successfully verified. You can now sign in to your account.',
            });
          }
          return;
        }

        if (mounted) {
          setState({
            status: 'error',
            title: 'Email Not Yet Verified',
            message:
              'No verified confirmation token was found. Open the verification link from your email inbox to confirm your account.',
          });
        }
      } catch {
        if (mounted) {
          setState({
            status: 'error',
            title: 'Verification Link Invalid or Expired',
            message:
              'This email verification link could not be confirmed. It may have expired or already been used.',
          });
        }
      }
    }

    checkVerification();
    return () => {
      mounted = false;
    };
  }, [isConfigured]);

  return (
    <AuthLayout maxWidth="max-w-lg" showHeader={false}>
      <AuthCard className="mx-auto w-full">
        <VerificationStatus
          status={state.status}
          title={state.title}
          message={state.message}
        />
      </AuthCard>
    </AuthLayout>
  );
}
