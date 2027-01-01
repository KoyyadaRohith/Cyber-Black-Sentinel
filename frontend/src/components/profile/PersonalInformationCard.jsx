import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Loader2,
  MapPin,
  Phone,
} from 'lucide-react';
import { updateEmail } from '../../services/authService.js';
import { supabase } from '../../lib/supabaseClient.js';
import {
  updateProfileDisplayName,
  validateDisplayName,
} from '../../services/profileService.js';
import { isValidEmail } from '../../utils/passwordValidation.js';

const MAX_BIO = 500;

export default function PersonalInformationCard({
  profile,
  user,
  extras = {},
  editing,
  onSetEditing,
  onProfileUpdated,
  onExtrasUpdated,
}) {
  const initialFullName =
    extras.fullName ||
    profile?.display_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    '';
  const initialUsername =
    extras.username ||
    user?.user_metadata?.username ||
    (user?.email ? user.email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '_') : '');
  const initialEmail = user?.email || '';
  const initialPhone = extras.phone || user?.user_metadata?.phone || user?.phone || '';
  const initialTitle = extras.title || profile?.role || user?.user_metadata?.role || 'SOC Analyst';
  const initialOrganization = extras.organization || user?.user_metadata?.organization || '';
  const initialLocation = extras.location || user?.user_metadata?.location || '';
  const initialBio = extras.bio || user?.user_metadata?.bio || '';

  const [form, setForm] = useState({
    fullName: initialFullName,
    username: initialUsername,
    email: initialEmail,
    phone: initialPhone,
    title: initialTitle,
    organization: initialOrganization,
    location: initialLocation,
    bio: initialBio,
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    setForm({
      fullName: initialFullName,
      username: initialUsername,
      email: initialEmail,
      phone: initialPhone,
      title: initialTitle,
      organization: initialOrganization,
      location: initialLocation,
      bio: initialBio,
    });
  }, [
    initialFullName,
    initialUsername,
    initialEmail,
    initialPhone,
    initialTitle,
    initialOrganization,
    initialLocation,
    initialBio,
  ]);

  const handleChange = (field) => (e) => {
    const value = field === 'bio' ? e.target.value.slice(0, MAX_BIO) : e.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleCancel = () => {
    setForm({
      fullName: initialFullName,
      username: initialUsername,
      email: initialEmail,
      phone: initialPhone,
      title: initialTitle,
      organization: initialOrganization,
      location: initialLocation,
      bio: initialBio,
    });
    setError('');
    setSuccess('');
    onSetEditing?.(false);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const nameCheck = validateDisplayName(form.fullName);
    if (!nameCheck.valid) {
      setError(nameCheck.error);
      return;
    }

    const emailTrimmed = form.email.trim();
    const emailChanged =
      emailTrimmed.toLowerCase() !== (user?.email || '').toLowerCase();
    if (emailChanged && !isValidEmail(emailTrimmed)) {
      setError('Please enter a valid email address.');
      return;
    }

    setSaving(true);
    try {
      const updatedExtras = {
        ...extras,
        fullName: nameCheck.value,
        username: form.username.trim(),
        phone: form.phone.trim(),
        title: form.title.trim(),
        organization: form.organization.trim(),
        location: form.location.trim(),
        bio: form.bio.trim(),
      };

      const updatedProfile = await updateProfileDisplayName(nameCheck.value);
      onProfileUpdated?.(updatedProfile);

      if (supabase) {
        await supabase.auth.updateUser({
          data: {
            full_name: updatedExtras.fullName,
            username: updatedExtras.username,
            phone: updatedExtras.phone,
            role: updatedExtras.title,
            organization: updatedExtras.organization,
            location: updatedExtras.location,
            bio: updatedExtras.bio,
          },
        });
      }

      onExtrasUpdated?.(updatedExtras);

      let emailNotice = '';
      if (emailChanged) {
        const { error: emailErr } = await updateEmail(
          emailTrimmed,
          `${window.location.origin}/profile`
        );
        if (emailErr) {
          setError(emailErr.message || 'Profile saved, but email verification could not be sent.');
          onSetEditing?.(false);
          return;
        }
        emailNotice = ' A verification link has been sent to your new email address.';
      }

      onSetEditing?.(false);
      setSuccess(`Profile details updated successfully.${emailNotice}`);
    } catch (err) {
      setError(
        err?.response?.data?.message || err?.message || 'Failed to update profile details.'
      );
    } finally {
      setSaving(false);
    }
  };

  const inputBase = editing
    ? 'w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm text-[#0b1736] outline-none transition focus:border-[#3B5BFF] focus:ring-2 focus:ring-[#3B5BFF]/15 dark:border-[#087BFF]/45 dark:bg-[#071329] dark:text-white dark:focus:border-[#43D9F5] dark:focus:ring-[#43D9F5]/20'
    : 'w-full rounded-lg border border-transparent bg-slate-100/90 px-4 py-3 text-sm text-slate-800 outline-none dark:border-[#087BFF]/15 dark:bg-[#071329]/85 dark:text-slate-200';

  const iconBoxClass = editing
    ? 'flex items-center justify-center border-r border-slate-200 bg-slate-50 px-3.5 text-slate-500 dark:border-[#087BFF]/30 dark:bg-[#0B1932] dark:text-[#43D9F5]'
    : 'flex items-center justify-center border-r border-slate-200/80 bg-white px-3.5 text-slate-500 dark:border-[#087BFF]/20 dark:bg-[#0B1932]/90 dark:text-slate-400';

  const iconWrapClass = editing
    ? 'flex overflow-hidden rounded-lg border border-slate-300 bg-white transition focus-within:border-[#3B5BFF] focus-within:ring-2 focus-within:ring-[#3B5BFF]/15 dark:border-[#087BFF]/45 dark:bg-[#071329] dark:focus-within:border-[#43D9F5] dark:focus-within:ring-[#43D9F5]/20'
    : 'flex overflow-hidden rounded-lg border border-slate-200/80 bg-slate-100/90 dark:border-[#087BFF]/15 dark:bg-[#071329]/85';

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_-12px_rgba(79,70,229,0.12)] transition-colors duration-300 sm:p-8 dark:border-[#087BFF]/25 dark:bg-[#0B1932]/90 dark:shadow-none">
      <div className="border-b border-slate-100 pb-5 dark:border-[#087BFF]/15">
        <h2 className="text-xl font-bold text-[#0b1736] dark:text-white">
          Personal Information
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Update your name, contact details, role, and organization information.
        </p>
      </div>

      <form onSubmit={handleSave} className="mt-6 space-y-5">
        <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
          {/* Full Name */}
          <div>
            <label
              htmlFor="profile-full-name"
              className="mb-1.5 block text-xs font-semibold text-[#0b1736] dark:text-slate-200"
            >
              Full Name
            </label>
            <input
              id="profile-full-name"
              type="text"
              value={form.fullName}
              onChange={handleChange('fullName')}
              disabled={!editing}
              placeholder="Enter your full name"
              className={inputBase}
            />
          </div>

          {/* Username */}
          <div>
            <label
              htmlFor="profile-username"
              className="mb-1.5 block text-xs font-semibold text-[#0b1736] dark:text-slate-200"
            >
              Username
            </label>
            <input
              id="profile-username"
              type="text"
              value={form.username}
              onChange={handleChange('username')}
              disabled={!editing}
              placeholder="your_username"
              className={inputBase}
            />
          </div>

          {/* Email Address */}
          <div>
            <label
              htmlFor="profile-email"
              className="mb-1.5 block text-xs font-semibold text-[#0b1736] dark:text-slate-200"
            >
              Email Address
            </label>
            <input
              id="profile-email"
              type="email"
              value={form.email}
              onChange={handleChange('email')}
              disabled={!editing}
              placeholder="you@example.com"
              className={inputBase}
            />
            <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              Updating your email sends a verification link to the new address.
            </p>
          </div>

          {/* Phone Number */}
          <div>
            <label
              htmlFor="profile-phone"
              className="mb-1.5 block text-xs font-semibold text-[#0b1736] dark:text-slate-200"
            >
              Phone Number
            </label>
            <div className={iconWrapClass}>
              <span className={iconBoxClass}>
                <Phone className="h-3.5 w-3.5" />
              </span>
              <input
                id="profile-phone"
                type="tel"
                value={form.phone}
                onChange={handleChange('phone')}
                disabled={!editing}
                placeholder="+1 000 000 0000"
                className="w-full bg-transparent px-3.5 py-2.5 text-sm text-[#0b1736] outline-none disabled:text-slate-800 dark:text-white dark:disabled:text-slate-200"
              />
            </div>
          </div>

          {/* Professional Title */}
          <div>
            <label
              htmlFor="profile-title"
              className="mb-1.5 block text-xs font-semibold text-[#0b1736] dark:text-slate-200"
            >
              Professional Title
            </label>
            <input
              id="profile-title"
              type="text"
              value={form.title}
              onChange={handleChange('title')}
              disabled={!editing}
              placeholder="e.g. SOC Analyst"
              className={inputBase}
            />
          </div>

          {/* Organization / Company */}
          <div>
            <label
              htmlFor="profile-organization"
              className="mb-1.5 block text-xs font-semibold text-[#0b1736] dark:text-slate-200"
            >
              Organization / Company
            </label>
            <div className={iconWrapClass}>
              <span className={iconBoxClass}>
                <Building2 className="h-3.5 w-3.5" />
              </span>
              <input
                id="profile-organization"
                type="text"
                value={form.organization}
                onChange={handleChange('organization')}
                disabled={!editing}
                placeholder="Organization name"
                className="w-full bg-transparent px-3.5 py-2.5 text-sm text-[#0b1736] outline-none disabled:text-slate-800 dark:text-white dark:disabled:text-slate-200"
              />
            </div>
          </div>

          {/* Location */}
          <div>
            <label
              htmlFor="profile-location"
              className="mb-1.5 block text-xs font-semibold text-[#0b1736] dark:text-slate-200"
            >
              Location
            </label>
            <div className={iconWrapClass}>
              <span className={iconBoxClass}>
                <MapPin className="h-3.5 w-3.5" />
              </span>
              <input
                id="profile-location"
                type="text"
                value={form.location}
                onChange={handleChange('location')}
                disabled={!editing}
                placeholder="City, Country"
                className="w-full bg-transparent px-3.5 py-2.5 text-sm text-[#0b1736] outline-none disabled:text-slate-800 dark:text-white dark:disabled:text-slate-200"
              />
            </div>
          </div>

          {/* Professional Bio */}
          <div className="sm:col-span-2">
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="profile-bio"
                className="text-xs font-semibold text-[#0b1736] dark:text-slate-200"
              >
                Professional Bio
              </label>
              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {form.bio.length}/{MAX_BIO}
              </span>
            </div>
            <textarea
              id="profile-bio"
              rows={3}
              maxLength={MAX_BIO}
              value={form.bio}
              onChange={handleChange('bio')}
              disabled={!editing}
              placeholder="Write a short summary about your security experience and interests..."
              className={`${inputBase} resize-y`}
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          {editing ? (
            <>
              <button
                type="button"
                onClick={handleCancel}
                disabled={saving}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60 dark:border-[#087BFF]/30 dark:bg-[#071329] dark:text-slate-300 dark:hover:bg-[#13294B]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#3B5BFF] to-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60 dark:from-[#087BFF] dark:to-[#00B9E8]"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save Changes</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setError('');
                setSuccess('');
                onSetEditing?.(true);
              }}
              className="rounded-lg border border-[#3B5BFF]/65 bg-white px-4 py-2 text-xs font-semibold text-[#3B5BFF] transition hover:bg-indigo-50 dark:border-[#43D9F5]/65 dark:bg-transparent dark:text-[#43D9F5] dark:hover:bg-[#087BFF]/15"
            >
              Edit Details
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
