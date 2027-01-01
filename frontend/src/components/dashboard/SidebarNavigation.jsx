import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  Code2,
  FileSearch,
  Globe,
  LayoutDashboard,
  Settings,
  User,
} from 'lucide-react';

export const MAIN_MODULE_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, implemented: true },
  { id: 'log-analysis', label: 'Log Analysis', icon: FileSearch, implemented: true },
  { id: 'threat-intelligence', label: 'Threat Intelligence', icon: Globe, implemented: true },
  { id: 'decode', label: 'Decode', icon: Code2, implemented: true },
  { id: 'incident-management', label: 'Incident Management', icon: AlertTriangle, implemented: false },
  { id: 'automation-reports', label: 'Automation & Reports', icon: BarChart3, implemented: false },
];

export const SYSTEM_ITEMS = [
  { id: 'profile', label: 'Profile', icon: User, implemented: true },
  { id: 'setting', label: 'Setting', icon: Settings, implemented: true },
];

export default function SidebarNavigation({
  activeId = 'dashboard',
  collapsed = false,
  onSelectModule,
}) {
  const renderNavGroup = (heading, items) => (
    <div>
      {!collapsed && (
        <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-400/80">
          {heading}
        </p>
      )}
      <ul className="space-y-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeId === item.id;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelectModule(item)}
                title={collapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition duration-200 ${collapsed ? 'justify-center px-2' : ''
                  } ${isActive
                    ? 'bg-gradient-to-r from-[#0866E9] to-[#087BFF] text-white shadow-[0_6px_18px_rgba(8,123,255,0.28)]'
                    : 'text-slate-600 hover:bg-[#EAF2FF] hover:text-[#0866E9] dark:text-slate-300 dark:hover:bg-[#0D2545]/85 dark:hover:text-white'
                  }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <nav
      aria-label="SOC workspace navigation"
      className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-4"
    >
      {renderNavGroup('MAIN MODULES', MAIN_MODULE_ITEMS)}
      {renderNavGroup('SYSTEM', SYSTEM_ITEMS)}
    </nav>
  );
}
