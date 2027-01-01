import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { formatProfileTimestamp } from '../../services/profileService.js';

export default function AccountInformationCard({ profile, user }) {
  const [copied, setCopied] = useState(false);
  const userId = user?.id || profile?.user_id || '';
  const provider = user?.app_metadata?.provider || 'email';
  const emailVerified = Boolean(user?.email_confirmed_at || user?.confirmed_at);

  const handleCopyId = async () => {
    if (!userId) return;
    try {
      await navigator.clipboard.writeText(userId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_-12px_rgba(79,70,229,0.12)] transition-colors duration-300 sm:p-7 dark:border-[#087BFF]/25 dark:bg-[#0B1932]/90 dark:shadow-none">
      <h2 className="text-lg font-bold text-[#0b1736] dark:text-white">
        Account Information
      </h2>
      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
        Verified identity and profile timestamps from Supabase Auth and your account record.
      </p>

      <dl className="mt-6 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200/70 bg-slate-50/90 p-3.5 dark:border-[#087BFF]/15 dark:bg-[#071329]/85">
          <dt className="font-medium text-slate-500 dark:text-slate-400">Account Email</dt>
          <dd className="mt-1.5 font-mono text-xs font-semibold text-[#0b1736] dark:text-white">
            {user?.email || 'Unavailable'}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200/70 bg-slate-50/90 p-3.5 dark:border-[#087BFF]/15 dark:bg-[#071329]/85">
          <dt className="flex items-center justify-between font-medium text-slate-500 dark:text-slate-400">
            <span>User ID (UUID)</span>
            {userId && (
              <button
                type="button"
                onClick={handleCopyId}
                className="inline-flex items-center gap-1 font-semibold text-[#3B5BFF] hover:underline dark:text-[#43D9F5]"
              >
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            )}
          </dt>
          <dd className="mt-1.5 truncate font-mono text-xs font-semibold text-[#0b1736] dark:text-white">
            {userId || 'Unavailable'}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200/70 bg-slate-50/90 p-3.5 dark:border-[#087BFF]/15 dark:bg-[#071329]/85">
          <dt className="font-medium text-slate-500 dark:text-slate-400">Account Status</dt>
          <dd className="mt-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
            Active · {emailVerified ? 'Email Verified' : 'Verification Pending'}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200/70 bg-slate-50/90 p-3.5 dark:border-[#087BFF]/15 dark:bg-[#071329]/85">
          <dt className="font-medium text-slate-500 dark:text-slate-400">Auth Provider</dt>
          <dd className="mt-1.5 font-semibold capitalize text-[#0b1736] dark:text-white">
            {provider}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200/70 bg-slate-50/90 p-3.5 dark:border-[#087BFF]/15 dark:bg-[#071329]/85">
          <dt className="font-medium text-slate-500 dark:text-slate-400">Account Created</dt>
          <dd className="mt-1.5 font-mono font-semibold text-[#0b1736] dark:text-white">
            {formatProfileTimestamp(user?.created_at)}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200/70 bg-slate-50/90 p-3.5 dark:border-[#087BFF]/15 dark:bg-[#071329]/85">
          <dt className="font-medium text-slate-500 dark:text-slate-400">Last Sign-In</dt>
          <dd className="mt-1.5 font-mono font-semibold text-[#0b1736] dark:text-white">
            {formatProfileTimestamp(user?.last_sign_in_at)}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200/70 bg-slate-50/90 p-3.5 dark:border-[#087BFF]/15 dark:bg-[#071329]/85">
          <dt className="font-medium text-slate-500 dark:text-slate-400">Profile Created</dt>
          <dd className="mt-1.5 font-mono font-semibold text-[#0b1736] dark:text-white">
            {formatProfileTimestamp(profile?.created_at)}
          </dd>
        </div>

        <div className="rounded-xl border border-slate-200/70 bg-slate-50/90 p-3.5 dark:border-[#087BFF]/15 dark:bg-[#071329]/85">
          <dt className="font-medium text-slate-500 dark:text-slate-400">Last Profile Update</dt>
          <dd className="mt-1.5 font-mono font-semibold text-[#0b1736] dark:text-white">
            {formatProfileTimestamp(profile?.updated_at)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
