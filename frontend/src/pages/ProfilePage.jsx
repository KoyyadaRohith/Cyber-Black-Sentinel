import React, { useEffect, useState } from 'react';
import {
  Activity,
  Clock,
  Shield,
  User,
  UserCog,
} from 'lucide-react';
import DashboardLayout from '../components/dashboard/DashboardLayout.jsx';
import ProfileOverviewCard from '../components/profile/ProfileOverviewCard.jsx';
import PersonalInformationCard from '../components/profile/PersonalInformationCard.jsx';
import AccountInformationCard from '../components/profile/AccountInformationCard.jsx';
import SecurityInformationCard from '../components/profile/SecurityInformationCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  deleteAvatar,
  formatProfileTimestamp,
  getAvatarBlobUrl,
  getProfile,
  getProfileActivity,
  getProfileExtras,
  saveProfileExtras,
  uploadAvatar,
} from '../services/profileService.js';

const TABS = [
  { id: 'personal', label: 'Personal Information', icon: User },
  { id: 'account', label: 'Account Information', icon: UserCog },
  { id: 'security', label: 'Account Security', icon: Shield },
  { id: 'activity', label: 'Activity', icon: Activity },
];

export default function ProfilePage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [extras, setExtras] = useState({});
  const [activity, setActivity] = useState([]);
  const [avatarSrc, setAvatarSrc] = useState('');
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [activeTab, setActiveTab] = useState('personal');
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.id) {
      setExtras(getProfileExtras(user.id));
    }
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    let objectUrlToRevoke = '';
    setLoading(true);
    Promise.allSettled([getProfile(), getProfileActivity()])
      .then(async ([profRes, actRes]) => {
        if (!active) return;
        if (profRes.status === 'fulfilled') {
          setProfile(profRes.value);
          if (profRes.value?.avatar_url) {
            const url = await getAvatarBlobUrl();
            if (active && url) {
              objectUrlToRevoke = url;
              setAvatarSrc(url);
            }
          }
        } else {
          setError(profRes.reason?.response?.data?.message || 'Unable to load profile record.');
        }
        if (actRes.status === 'fulfilled' && Array.isArray(actRes.value)) {
          setActivity(actRes.value);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      if (objectUrlToRevoke) URL.revokeObjectURL(objectUrlToRevoke);
    };
  }, []);

  const handleExtrasUpdated = (nextExtras) => {
    setExtras(nextExtras);
    if (user?.id) {
      saveProfileExtras(user.id, nextExtras);
    }
  };

  const handleAvatarUpload = async (file, validationError) => {
    if (validationError) {
      setAvatarError(validationError);
      return;
    }
    if (!file) return;
    setAvatarError('');
    setAvatarBusy(true);
    try {
      const updated = await uploadAvatar(file);
      setProfile(updated);
      const url = await getAvatarBlobUrl();
      if (url) {
        setAvatarSrc(url);
      } else {
        setAvatarSrc(URL.createObjectURL(file));
      }
    } catch (err) {
      setAvatarError(err?.response?.data?.message || err?.message || 'Avatar upload failed.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleAvatarRemove = async () => {
    setAvatarError('');
    setAvatarBusy(true);
    try {
      const updated = await deleteAvatar();
      setProfile(updated);
      setAvatarSrc('');
      if (extras.avatarUrl) {
        const nextExtras = { ...extras };
        delete nextExtras.avatarUrl;
        handleExtrasUpdated(nextExtras);
      }
    } catch (err) {
      setAvatarError(err?.response?.data?.message || err?.message || 'Unable to remove avatar.');
    } finally {
      setAvatarBusy(false);
    }
  };

  return (
    <DashboardLayout activeModuleId="profile" profile={profile} avatarUrl={avatarSrc}>
      <div className="w-full space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#0b1736] dark:text-white">
            Profile
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage your personal details, account information, and security preferences.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-500/35 dark:bg-red-950/40 dark:text-red-300"
          >
            {error}
          </div>
        )}

        {/* Top Profile Summary Hero */}
        <ProfileOverviewCard
          profile={profile}
          user={user}
          extras={extras}
          avatarSrc={avatarSrc}
          avatarBusy={avatarBusy}
          avatarError={avatarError}
          loading={loading}
          onAvatarUpload={handleAvatarUpload}
          onAvatarRemove={handleAvatarRemove}
        />

        {/* Two-Column Body: Sidebar Tabs + Active Content */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[260px_1fr]">
          {/* Left Sidebar Tabs Card */}
          <aside className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-[0_8px_30px_-12px_rgba(79,70,229,0.12)] transition-colors duration-300 lg:sticky lg:top-20 dark:border-[#087BFF]/25 dark:bg-[#0B1932]/90 dark:shadow-none">
            <nav aria-label="Profile sections" className="flex flex-row gap-1.5 overflow-x-auto lg:flex-col">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      if (tab.id !== 'personal') setEditing(false);
                    }}
                    className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold whitespace-nowrap transition ${
                      isActive
                        ? 'bg-gradient-to-r from-[#3B5BFF] to-[#2563EB] text-white shadow-[0_6px_16px_-6px_rgba(59,91,255,0.6)] dark:from-[#087BFF] dark:to-[#00B9E8]'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-[#0b1736] dark:text-slate-300 dark:hover:bg-[#13294B]/70 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Active Tab Panel */}
          <div className="min-w-0">
              {activeTab === 'personal' && (
                <PersonalInformationCard
                  profile={profile}
                  user={user}
                  extras={extras}
                  editing={editing}
                  onSetEditing={setEditing}
                  onProfileUpdated={(updated) => setProfile(updated)}
                  onExtrasUpdated={handleExtrasUpdated}
                />
              )}

              {activeTab === 'account' && (
                <AccountInformationCard profile={profile} user={user} />
              )}

              {activeTab === 'security' && (
                <SecurityInformationCard user={user} />
              )}

              {activeTab === 'activity' && (
                <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_-12px_rgba(79,70,229,0.12)] transition-colors duration-300 sm:p-7 dark:border-[#087BFF]/25 dark:bg-[#0B1932]/90 dark:shadow-none">
                  <h2 className="text-lg font-bold text-[#0b1736] dark:text-white">
                    Activity
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Real account, profile, and workspace activity retrieved from the backend API.
                  </p>

                  {activity.length === 0 ? (
                    <div className="mt-6 rounded-xl border border-slate-200/70 bg-slate-50/90 p-5 text-center text-xs text-slate-500 dark:border-[#087BFF]/15 dark:bg-[#071329]/85 dark:text-slate-400">
                      No recorded activity events found yet.
                    </div>
                  ) : (
                    <ul className="mt-6 space-y-3">
                      {activity.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-200/70 bg-slate-50/90 p-3.5 text-xs dark:border-[#087BFF]/15 dark:bg-[#071329]/85"
                        >
                          <div>
                            <p className="font-semibold text-[#0b1736] dark:text-white">
                              {item.action}
                            </p>
                            <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                              {item.detail}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            <Clock className="h-3 w-3" />
                            <span>{formatProfileTimestamp(item.timestamp)}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
