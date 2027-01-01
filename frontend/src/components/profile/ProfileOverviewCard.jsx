import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MapPin,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  computeProfileCompletion,
  deriveProfileInitials,
  formatJoinedDate,
  validateAvatarFile,
} from '../../services/profileService.js';

export default function ProfileOverviewCard({
  profile,
  user,
  extras = {},
  avatarSrc = '',
  avatarBusy = false,
  avatarError = '',
  loading,
  onAvatarUpload,
  onAvatarRemove,
}) {
  const fileInputRef = useRef(null);
  const avatarMenuRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (e) => {
      if (avatarMenuRef.current && !avatarMenuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const displayName =
    extras.fullName ||
    profile?.display_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'SOC Analyst';
  const email = user?.email || 'Unavailable';
  const title = extras.title || profile?.role || user?.user_metadata?.role || 'SOC Analyst';
  const organization = extras.organization || user?.user_metadata?.organization || '';
  const location = extras.location || user?.user_metadata?.location || '';
  const bio = extras.bio || user?.user_metadata?.bio || '';
  const avatarUrl = avatarSrc || extras.avatarUrl || '';
  const hasAvatar = Boolean(avatarUrl || profile?.avatar_url);
  const initials = deriveProfileInitials(displayName, email);
  const emailVerified = Boolean(user?.email_confirmed_at || user?.confirmed_at);

  const { percent, missing } = computeProfileCompletion({
    avatarUrl: avatarUrl || profile?.avatar_url,
    fullName: displayName,
    username: extras.username || user?.user_metadata?.username || '',
    phone: extras.phone || user?.user_metadata?.phone || user?.phone || '',
    title,
    location,
    bio,
  });

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const check = validateAvatarFile(file);
    if (!check.valid) {
      onAvatarUpload?.(null, check.error);
      return;
    }
    onAvatarUpload?.(file, '');
  };

  const missingCaption =
    missing.length === 0
      ? 'Your profile is 100% complete.'
      : `Add your ${missing.slice(0, 4).join(', ')} to complete your profile.`;

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_-12px_rgba(79,70,229,0.12)] transition-colors duration-300 sm:p-7 dark:border-[#087BFF]/25 dark:bg-[#0B1932]/90 dark:shadow-none">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
        {/* Left: Avatar + User Summary */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div ref={avatarMenuRef} className="relative h-24 w-24 shrink-0">
            <button
              type="button"
              disabled={avatarBusy}
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Profile photo options"
              className="group relative h-24 w-24 cursor-pointer overflow-hidden rounded-2xl focus:ring-2 focus:ring-[#3B5BFF]/50 focus:outline-none disabled:cursor-not-allowed disabled:opacity-70 dark:focus:ring-[#43D9F5]/50"
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={`${displayName} avatar`}
                  className="h-24 w-24 rounded-2xl border border-slate-200 object-cover shadow-sm transition group-hover:brightness-95 dark:border-[#087BFF]/40"
                />
              ) : (
                <div
                  aria-label={`Avatar initials ${initials}`}
                  className="flex h-24 w-24 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3B5BFF] to-[#2563EB] text-3xl font-bold tracking-tight text-white shadow-[0_8px_20px_-6px_rgba(59,91,255,0.55)] transition group-hover:brightness-105 dark:from-[#087BFF] dark:to-[#00B9E8]"
                >
                  {initials}
                </div>
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={avatarBusy}
              onClick={() => setMenuOpen((prev) => !prev)}
              title={hasAvatar ? 'Update or remove profile photo' : 'Upload or remove profile photo'}
              aria-label="Profile photo menu"
              className="absolute -top-1.5 -right-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-[#3B5BFF] hover:text-[#3B5BFF] disabled:opacity-60 dark:border-[#087BFF]/40 dark:bg-[#071329] dark:text-slate-300 dark:hover:border-[#43D9F5] dark:hover:text-[#43D9F5]"
            >
              {avatarBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Profile photo actions"
                className="absolute top-[calc(100%+8px)] left-0 z-30 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-[#087BFF]/35 dark:bg-[#0B1932]"
              >
                <button
                  type="button"
                  role="menuitem"
                  disabled={avatarBusy}
                  onClick={() => {
                    setMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#0b1736] transition hover:bg-[#EAF2FF] hover:text-[#3B5BFF] disabled:opacity-50 dark:text-slate-200 dark:hover:bg-[#13294B] dark:hover:text-[#43D9F5]"
                >
                  {hasAvatar ? (
                    <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Upload className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>{hasAvatar ? 'Update' : 'Upload'}</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  disabled={avatarBusy || !hasAvatar}
                  onClick={() => {
                    setMenuOpen(false);
                    onAvatarRemove?.();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-45 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Remove</span>
                </button>
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-bold tracking-tight text-[#0b1736] dark:text-white">
                {loading ? 'Loading...' : displayName}
              </h2>
              <span className="inline-flex items-center rounded-full border border-emerald-200/90 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                Active
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200/90 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:border-[#087BFF]/35 dark:bg-[#087BFF]/20 dark:text-[#43D9F5]">
                <CheckCircle2 className="h-3 w-3" />
                <span>{emailVerified ? 'Verified' : 'Pending'}</span>
              </span>
            </div>

            {(title || organization) && (
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                {title}
                {organization ? ` · ${organization}` : ''}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-slate-400 dark:text-[#43D9F5]/80" />
                <span>{email}</span>
              </span>
              {location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400 dark:text-[#43D9F5]/80" />
                  <span>{location}</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-slate-400 dark:text-[#43D9F5]/80" />
                <span>Joined {formatJoinedDate(user?.created_at)}</span>
              </span>
            </div>

            {bio && (
              <p className="max-w-2xl pt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {bio}
              </p>
            )}

            {avatarError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {avatarError}
              </p>
            )}
          </div>
        </div>

        {/* Right: Profile Completion Card */}
        <div className="w-full shrink-0 rounded-xl border border-slate-200/80 bg-slate-50/80 p-5 lg:w-[320px] dark:border-[#087BFF]/20 dark:bg-[#071329]/80">
          <div className="flex items-center justify-between text-sm font-semibold">
            <span className="text-[#0b1736] dark:text-white">Profile Completion</span>
            <span className="text-[#3B5BFF] dark:text-[#43D9F5]">{percent}%</span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#3B5BFF] to-[#4F46E5] transition-all duration-300 dark:from-[#087BFF] dark:to-[#43D9F5]"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {missingCaption}
          </p>
        </div>
      </div>
    </section>
  );
}
