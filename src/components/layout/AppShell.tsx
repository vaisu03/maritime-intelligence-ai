import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  ChevronDown,
  Compass,
  Database,
  DollarSign,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  RotateCcw,
  Search,
  Ship,
  Users,
  X,
} from 'lucide-react';
import { useMaritime } from '@/src/context/MaritimeContext';
import { ModuleId, UserRole } from '@/src/types/maritime';

interface NavGroup {
  label: string;
  items: Array<{
    id: ModuleId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Operations & Finance',
    items: [
      { id: 'financials', label: 'Financial Intelligence', icon: DollarSign },
      { id: 'vessels', label: 'Vessel Tracking & Fleet', icon: Ship },
      { id: 'invoices', label: 'Invoice Management', icon: FileText },
      { id: 'cargo', label: 'Cargo Logistics', icon: Package },
    ],
  },
  {
    label: 'Data & Analytics',
    items: [
      { id: 'data-hub', label: 'Maritime Data Hub', icon: Database },
      { id: 'reports', label: 'BI Reports', icon: BarChart3 },
      { id: 'ai-search', label: 'AI Natural Search', icon: Search },
      { id: 'ai-analytics', label: 'Generative Analytics', icon: Bot },
      { id: 'predictive', label: 'Predictive Risk', icon: Activity },
    ],
  },
  {
    label: 'Governance',
    items: [{ id: 'users', label: 'Users & Roles', icon: Users }],
  },
];

const MODULE_TITLES: Record<ModuleId, string> = {
  dashboard: 'Executive Dashboard',
  financials: 'Financial Intelligence',
  vessels: 'Vessel Tracking & Fleet Management',
  invoices: 'Invoice Management',
  cargo: 'Cargo Logistics',
  'data-hub': 'Maritime Data Hub',
  reports: 'BI Reports & Power BI Catalogue',
  'ai-search': 'AI Natural Language Search',
  'ai-analytics': 'Generative AI Analytics',
  predictive: 'Predictive Delay & Operational Risk',
  users: 'User, Role & Audit Governance',
};

const ROLES: UserRole[] = ['Admin', 'Finance Analyst', 'Operations Analyst', 'Executive'];

const OceanicLogoMark: React.FC = () => (
  <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" fill="none" aria-hidden="true">
    <rect width="32" height="32" rx="8" fill="#063F40" />
    <circle cx="16" cy="14" r="6.5" stroke="#20B9B0" strokeWidth="1.75" />
    <path d="M16 9.5L18.2 14L16 18.5L13.8 14L16 9.5Z" fill="#FFFFFF" />
    <path d="M7 23.5C9.5 21.8 12.2 21.8 16 23.5C19.8 25.2 22.5 25.2 25 23.5" stroke="#20B9B0" strokeWidth="1.75" strokeLinecap="round" />
  </svg>
);

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    currentUser,
    activeModule,
    setActiveModule,
    switchRolePreview,
    signOut,
    resetSyntheticData,
  } = useMaritime();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectModule = (id: ModuleId) => {
    setActiveModule(id);
    setMobileMenuOpen(false);
  };

  const initials = currentUser.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2);

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-[#D9E6E5] bg-white">
      <div className="flex h-16 items-center gap-2.5 border-b border-[#D9E6E5] px-4">
        <OceanicLogoMark />
        <div className="min-w-0">
          <div className="truncate font-display text-sm font-bold tracking-tight text-[#063F40]">
            Oceanic Maritime
          </div>
          <div className="truncate text-[10px] font-medium tracking-wide text-[#087F83]">
            Intelligence Platform
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Primary Sidebar">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-3 pb-1.5 text-[11px] font-semibold tracking-wide text-[#4A6873]/80">
              {group.label}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectModule(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[#E8F4F2] text-[#063F40] shadow-2xs'
                          : 'text-[#4A6873] hover:bg-[#F3F7F7] hover:text-[#102F3B]'
                      }`}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#087F83]' : 'text-[#4A6873]/75'}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#D9E6E5] bg-[#E8F4F2]/45 p-4">
        <div className="text-[11px] font-medium text-[#4A6873]">Active RBAC Persona</div>
        <div className="mt-0.5 text-xs font-semibold text-[#102F3B]">{currentUser.name}</div>
        <div className="mt-2">
          <select
            aria-label="Preview RBAC Role"
            value={currentUser.role}
            onChange={(e) => switchRolePreview(e.target.value as UserRole)}
            className="w-full rounded-lg border border-[#D9E6E5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#102F3B] focus:border-[#087F83] focus:outline-none"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F3F7F7] text-[#102F3B]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#063F40]/35" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-64 max-w-[82vw] bg-white">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-3 rounded-lg p-1.5 text-[#4A6873] hover:bg-[#E8F4F2]"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* White, Compact Top Navigation */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#D9E6E5] bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-[#102F3B] hover:bg-[#E8F4F2] lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
              <Compass className="hidden h-4 w-4 shrink-0 text-[#087F83] sm:block" />
              <span className="hidden text-[#4A6873] sm:inline whitespace-nowrap">Oceanic Workspace</span>
              <span className="hidden text-[#BDD4D2] sm:inline">/</span>
              <h1 className="truncate font-semibold text-[#102F3B]">{MODULE_TITLES[activeModule]}</h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden text-xs text-[#4A6873] xl:inline whitespace-nowrap">
              Synthetic Dataset · Ref 2026-11-27
            </span>

            <button
              type="button"
              onClick={() => handleSelectModule('ai-search')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9E6E5] bg-[#E8F4F2]/60 px-3 py-1.5 text-xs font-medium text-[#063F40] transition-colors hover:border-[#087F83] hover:bg-[#E8F4F2] whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5 text-[#087F83]" />
              <span>Ask AI</span>
            </button>

            {/* Profile Menu */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full border border-[#D9E6E5] bg-white py-1 pr-2.5 pl-1 text-left transition-colors hover:border-[#087F83]"
              >
                {!avatarError ? (
                  <img
                    src="/src/assets/images/ocean_executive_avatar_1795792715441.jpg"
                    alt={currentUser.name}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#063F40] text-[11px] font-semibold text-white">
                    {initials}
                  </div>
                )}
                <div className="hidden sm:block">
                  <div className="text-xs font-semibold leading-none text-[#102F3B] whitespace-nowrap">
                    {currentUser.name}
                  </div>
                  <div className="mt-0.5 text-[10px] leading-none text-[#087F83] whitespace-nowrap">
                    {currentUser.role}
                  </div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[#4A6873]" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl border border-[#D9E6E5] bg-white p-3 shadow-lg">
                  <div className="border-b border-[#D9E6E5] pb-2.5">
                    <div className="text-xs font-semibold text-[#102F3B]">{currentUser.name}</div>
                    <div className="text-[11px] text-[#4A6873]">{currentUser.email}</div>
                    <div className="mt-1 text-[11px] font-medium text-[#087F83]">
                      {currentUser.role} · {currentUser.ssoProvider}
                    </div>
                  </div>

                  <div className="mt-2.5 space-y-2">
                    <div>
                      <label htmlFor="header-role-switch" className="block text-[11px] font-medium text-[#4A6873]">
                        Switch Role View
                      </label>
                      <select
                        id="header-role-switch"
                        value={currentUser.role}
                        onChange={(e) => {
                          switchRolePreview(e.target.value as UserRole);
                          setProfileOpen(false);
                        }}
                        className="mt-1 w-full rounded-lg border border-[#D9E6E5] bg-[#F3F7F7] px-2.5 py-1.5 text-xs font-medium text-[#102F3B]"
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        resetSyntheticData();
                        setProfileOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#4A6873] hover:bg-[#E8F4F2] hover:text-[#063F40]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset Synthetic Dataset</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        signOut();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-red-50"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Switch Account (SSO)</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
  );
};
