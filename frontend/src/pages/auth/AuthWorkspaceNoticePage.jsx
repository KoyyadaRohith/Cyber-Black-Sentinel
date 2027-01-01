import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import AuthLayout from '../../components/auth/AuthLayout.jsx';
import AuthCard from '../../components/auth/AuthCard.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export default function AuthWorkspaceNoticePage() {
  const navigate = useNavigate();
  const { user, loading, signOut } = useAuth();

  if (!loading && !user) {
    return <Navigate to="/login" replace />;
  }

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <AuthLayout maxWidth="max-w-lg">
      <AuthCard className="mx-auto w-full text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
          <ShieldCheck className="h-7 w-7" />
        </div>

        <h1 className="mt-5 text-2xl font-extrabold text-[#0b1736] dark:text-white">
          Authenticated Session Active
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Signed in as{' '}
          <span className="font-semibold text-[#087BFF] dark:text-[#43D9F5]">
            {user?.email || 'Verified Analyst'}
          </span>
        </p>

        <div className="mt-5 rounded-xl border border-blue-200/80 bg-[#EAF2FF]/70 p-4 text-xs leading-relaxed text-slate-600 dark:border-[#087BFF]/30 dark:bg-[#071329]/75 dark:text-slate-300">
          Phase 5B authentication is verified. The six-module SOC workspace (Phase 5C) will be enabled upon project owner approval.
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-blue-200/90 bg-white/85 px-5 py-2.5 text-sm font-semibold text-[#0b1736] transition hover:border-[#087BFF] hover:bg-blue-50 dark:border-[#087BFF]/35 dark:bg-[#0B1932]/85 dark:text-white dark:hover:border-[#43D9F5] dark:hover:bg-[#13294B]"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </AuthCard>
    </AuthLayout>
  );
}
