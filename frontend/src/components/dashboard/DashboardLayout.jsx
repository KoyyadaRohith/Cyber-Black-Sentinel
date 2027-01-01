import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import TopBar from './TopBar.jsx';
import Phase5BModal from '../shared/Phase5BModal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { getAvatarBlobUrl } from '../../services/profileService.js';

function deriveInitials(name, email) {
  const source = (name || email || 'User').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function DashboardLayout({
  children,
  profile,
  avatarUrl: avatarUrlProp,
  notifications = [],
  searchQuery,
  onSearchChange,
  onClearSearch,
  activeModuleId = 'dashboard',
}) {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activeModule, setActiveModule] = useState({ id: activeModuleId, label: activeModuleId });
  const [modalNotice, setModalNotice] = useState({ open: false, title: '', message: '' });
  const [fetchedAvatarUrl, setFetchedAvatarUrl] = useState('');

  useEffect(() => {
    // If parent explicitly controls avatarUrl (e.g. ProfilePage), don't duplicate fetch
    if (avatarUrlProp !== undefined) return undefined;
    if (!profile?.avatar_url) {
      setFetchedAvatarUrl('');
      return undefined;
    }
    let active = true;
    let urlToRevoke = '';
    getAvatarBlobUrl().then((url) => {
      if (active && url) {
        urlToRevoke = url;
        setFetchedAvatarUrl(url);
      }
    });
    return () => {
      active = false;
      if (urlToRevoke) URL.revokeObjectURL(urlToRevoke);
    };
  }, [avatarUrlProp, profile?.avatar_url]);

  const resolvedAvatarUrl = avatarUrlProp !== undefined ? avatarUrlProp : fetchedAvatarUrl;

  const displayName =
    profile?.display_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Authenticated Analyst';
  const email = user?.email || '';
  const role = profile?.role || user?.user_metadata?.role || null;
  const initials = deriveInitials(displayName, email);

  const openPendingNotice = (label, moduleId = null, customMessage = null) => {
    if (moduleId) {
      setActiveModule({ id: moduleId, label });
    }
    setModalNotice({
      open: true,
      title: customMessage ? label : `${label} — Pending Next Module`,
      message:
        customMessage ||
        `${label} is scheduled for the next implementation checkpoint. All core SOC modules (Dashboard, Log Analysis, Threat Intelligence, Decode, Incident Management, Automation & Reports) are active.`,
    });
  };

  const handleSelectModule = (item) => {
    setMobileDrawerOpen(false);
    setActiveModule({ id: item.id, label: item.label });
    if (item.id === 'dashboard') {
      navigate('/dashboard');
      return;
    }
    if (item.id === 'log-analysis') {
      navigate('/log-analysis');
      return;
    }
    if (item.id === 'threat-intelligence') {
      navigate('/threat-intelligence');
      return;
    }
    if (item.id === 'decode') {
      navigate('/decode');
      return;
    }
    if (item.id === 'incident-management') {
      navigate('/incidents');
      return;
    }
    if (item.id === 'automation-reports') {
      navigate('/reports');
      return;
    }
    if (item.id === 'profile') {
      navigate('/profile');
      return;
    }
    if (item.id === 'setting') {
      navigate('/settings');
      return;
    }
    openPendingNotice(item.label, item.id);
  };

  const handleCloseModal = () => {
    setModalNotice({ open: false, title: '', message: '' });
    setActiveModule({ id: activeModuleId, label: activeModuleId });
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-dvh overflow-x-clip bg-[#F5F8FF] text-[#0b1736] transition-colors duration-300 dark:bg-[#030817] dark:text-slate-100">
      <Sidebar
        activeId={modalNotice.open ? activeModule.id : activeModuleId}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileDrawerOpen}
        onCloseMobile={() => setMobileDrawerOpen(false)}
        onToggleDesktopSidebar={() => setSidebarCollapsed((prev) => !prev)}
        onSelectModule={handleSelectModule}
        onSignOut={handleSignOut}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          onOpenMobileSidebar={() => setMobileDrawerOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          onClearSearch={onClearSearch}
          notifications={notifications}
          userDisplayName={displayName}
          userEmail={email}
          userInitials={initials}
          userRole={role}
          userAvatarUrl={resolvedAvatarUrl}
          onOpenProfile={() => navigate('/profile')}
          onSignOut={handleSignOut}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 lg:px-7">
          {typeof children === 'function'
            ? children({ openPendingNotice, displayName })
            : children}
        </main>
      </div>

      <Phase5BModal
        open={modalNotice.open}
        title={modalNotice.title}
        message={modalNotice.message}
        onClose={handleCloseModal}
      />
    </div>
  );
}
