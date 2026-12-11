import { useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  Camera,
  ClipboardCheck,
  Clock,
  Headphones,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  X,
} from 'lucide-react';
import type {
  AdminSection,
  AppScreen,
  SafetyReport,
  UserAccount,
} from '../types/safety';
import { formatTimeShort } from '../utils/safetyLogic';
import { NtpcLogoBadge, SafetyHardHatIcon } from './NtpcBrandMark';

interface AppShellProps {
  user: UserAccount;
  activeScreen: AppScreen;
  headerTitle?: string;
  onNavigate: (screen: AppScreen) => void;
  onOpenAdminPanel?: (section?: AdminSection) => void;
  onLogout: () => void;
  pendingReportsCount: number;
  recentReports: SafetyReport[];
  children: ReactNode;
}

interface SidebarNavItem {
  id: AppScreen;
  label: string;
  icon: typeof Home;
}

const SIDEBAR_ITEMS: SidebarNavItem[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'attendance', label: 'Attendance Check-In', icon: Camera },
  { id: 'report', label: 'Raise Near Miss / Report', icon: ClipboardCheck },
  { id: 'dashboard', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'library', label: 'Safety Library', icon: BookOpen },
  { id: 'history', label: 'Attendance History', icon: Clock },
  { id: 'profile', label: 'Settings & Support', icon: Settings },
];

const BOTTOM_TABS: Array<{
  id: AppScreen;
  label: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'library', label: 'Safety Library', icon: BookOpen },
  { id: 'profile', label: 'Help & Support', icon: Headphones },
];

const DEFAULT_SCREEN_TITLES: Record<AppScreen, string> = {
  home: 'NTPC Barauni',
  attendance: 'Attendance Check-In',
  report: 'Raise Near Miss',
  dashboard: 'Reports & Analytics',
  library: 'Safety Library',
  history: 'Attendance History',
  profile: 'Settings',
};

export function AppShell({
  user,
  activeScreen,
  headerTitle,
  onNavigate,
  onOpenAdminPanel,
  onLogout,
  pendingReportsCount,
  recentReports,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const visibleSidebarItems = SIDEBAR_ITEMS;

  const resolvedTitle = headerTitle || DEFAULT_SCREEN_TITLES[activeScreen];
  const isSubScreen =
    activeScreen === 'attendance' ||
    activeScreen === 'report' ||
    activeScreen === 'history';

  const handleDrawerNav = (screen: AppScreen) => {
    setDrawerOpen(false);
    onNavigate(screen);
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-[#182230] flex flex-col lg:flex-row">
      {/* Desktop NTPC Royal Blue Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-68 lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 bg-[#0B4DA2] text-white px-4 py-5 justify-between z-30 shadow-lg">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="w-full flex items-center gap-3 px-2 py-1 text-left rounded-2xl hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-[#FFC107]"
          >
            <NtpcLogoBadge compact />
            <div className="min-w-0">
              <p className="font-display text-sm font-extrabold text-white leading-tight truncate">
                NTPC Barauni
              </p>
              <p className="font-display text-sm font-extrabold text-[#FFC107] leading-tight">
                SafetyTrack
              </p>
            </div>
          </button>

          <nav aria-label="Primary navigation" className="space-y-1">
            {visibleSidebarItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#FFC107] ${
                    isActive
                      ? 'bg-white text-[#0B4DA2] shadow-xs'
                      : 'text-white/90 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 ${
                        isActive ? 'text-[#0B4DA2]' : 'text-[#FFC107]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          {user.role === 'admin' && onOpenAdminPanel && (
            <div className="pt-3 border-t border-white/15">
              <button
                type="button"
                onClick={() => onOpenAdminPanel('overview')}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#07254D] hover:bg-[#051C3B] border border-[#FFC107]/45 text-white flex items-center justify-between text-sm font-bold shadow-sm transition-colors"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <LayoutDashboard className="w-[18px] h-[18px] text-[#FFC107] shrink-0" aria-hidden="true" />
                  <span className="truncate">Open Admin Panel</span>
                </span>
                {pendingReportsCount > 0 && (
                  <span className="font-mono text-xs tabular-nums font-extrabold text-[#07254D] bg-[#FFC107] px-1.5 py-0.5 rounded-md">
                    {pendingReportsCount}
                  </span>
                )}
              </button>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-white/15 space-y-2.5">
          <div className="px-2">
            <p className="text-sm font-bold text-white truncate">{user.fullName}</p>
            <p className="text-xs text-white/75 font-mono mt-0.5 truncate">
              {user.employeeId} · {user.role === 'admin' ? 'HSE Admin' : 'Safety Steward'}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl flex items-center gap-2.5 text-sm font-semibold text-white/90 hover:bg-[#E52E2E] hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col lg:pl-68 min-w-0">
        {/* NTPC Royal Blue Top App Bar matching Mockup Screens 2-8 */}
        <header className="sticky top-0 z-20 h-14 bg-[#0B4DA2] text-white px-3 sm:px-6 flex items-center justify-between gap-3 shadow-sm">
          {/* Left Header Control */}
          <div className="flex items-center gap-2 min-w-[44px]">
            {activeScreen === 'home' ? (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-white/12 transition-colors focus-visible:outline-2 focus-visible:outline-[#FFC107]"
              >
                <Menu className="w-6 h-6 text-white" aria-hidden="true" />
              </button>
            ) : isSubScreen ? (
              <button
                type="button"
                onClick={() => onNavigate('home')}
                aria-label="Back to Home"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-white/12 transition-colors focus-visible:outline-2 focus-visible:outline-[#FFC107]"
              >
                <ArrowLeft className="w-6 h-6 text-white" aria-hidden="true" />
              </button>
            ) : activeScreen === 'dashboard' ? (
              <span className="min-h-[44px] min-w-[44px] flex items-center justify-center">
                <BarChart3 className="w-6 h-6 text-white" aria-hidden="true" />
              </span>
            ) : activeScreen === 'library' ? (
              <span className="min-h-[44px] min-w-[44px] flex items-center justify-center">
                <BookOpen className="w-6 h-6 text-white" aria-hidden="true" />
              </span>
            ) : (
              <span className="min-h-[44px] min-w-[44px] flex items-center justify-center">
                <Settings className="w-6 h-6 text-white" aria-hidden="true" />
              </span>
            )}
          </div>

          {/* Center Title matching Mockup */}
          {activeScreen === 'home' ? (
            <div className="flex flex-col items-center justify-center text-center leading-tight min-w-0">
              <span className="font-display text-sm sm:text-base font-bold text-white tracking-tight truncate">
                NTPC Barauni
              </span>
              <span className="font-display text-sm sm:text-base font-extrabold text-[#FFC107] tracking-tight -mt-0.5">
                SafetyTrack
              </span>
            </div>
          ) : (
            <h1 className="font-display text-base sm:text-lg font-bold text-white tracking-tight truncate text-center flex-1">
              {resolvedTitle}
            </h1>
          )}

          {/* Right Header Control */}
          <div className="flex items-center justify-end gap-1 min-w-[44px]">
            {activeScreen === 'home' ? (
              <button
                type="button"
                onClick={() => setNotificationsOpen(true)}
                aria-label="Open safety notifications"
                className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-white/12 transition-colors focus-visible:outline-2 focus-visible:outline-[#FFC107]"
              >
                <Bell className="w-5 h-5 text-white fill-white" aria-hidden="true" />
                {pendingReportsCount > 0 && (
                  <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#FFC107] text-[#0B3C7D] text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                    {pendingReportsCount > 9 ? '9+' : pendingReportsCount}
                  </span>
                )}
              </button>
            ) : (
              <div className="w-[44px]" aria-hidden="true" />
            )}
          </div>
        </header>

        {/* Scrollable Screen Container */}
        <main className="flex-1 w-full max-w-5xl mx-auto pb-20 lg:pb-10">
          {children}
        </main>
      </div>

      {/* NTPC Royal Blue Fixed Bottom Navigation Bar matching Mockup Screens 2 & 8 */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-[#0B4DA2] text-white border-t border-white/15 px-1 shadow-lg"
      >
        <div className="grid grid-cols-4 h-full items-center">
          {BOTTOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive =
              activeScreen === tab.id ||
              (tab.id === 'home' &&
                (activeScreen === 'attendance' || activeScreen === 'report'));
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onNavigate(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className="min-h-[44px] flex flex-col items-center justify-center gap-1 rounded-xl focus-visible:outline-2 focus-visible:outline-[#FFC107]"
              >
                <Icon
                  className={`w-5 h-5 transition-colors ${
                    isActive ? 'text-[#FFC107]' : 'text-white'
                  }`}
                  aria-hidden="true"
                />
                <span
                  className={`text-[11px] leading-none whitespace-nowrap transition-colors ${
                    isActive
                      ? 'font-bold text-[#FFC107]'
                      : 'font-medium text-white/95'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Slide-out Mobile Navigation Drawer (Hamburger Menu) */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-50 flex"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white h-full flex flex-col justify-between shadow-2xl">
            <div>
              <div className="bg-[#0B4DA2] text-white px-5 py-6 space-y-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <SafetyHardHatIcon className="w-9 h-7" />
                    <div>
                      <p className="font-display text-sm font-extrabold text-white">
                        NTPC Barauni
                      </p>
                      <p className="font-display text-xs font-bold text-[#FFC107]">
                        SafetyTrack
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close navigation menu"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>
                <div className="pt-1 border-t border-white/15">
                  <p className="text-sm font-bold truncate">{user.fullName}</p>
                  <p className="text-xs text-white/80 font-mono">
                    ID: {user.employeeId} · {user.role === 'admin' ? 'Admin' : 'Steward'}
                  </p>
                </div>
              </div>

              <nav className="p-3 space-y-1">
                {visibleSidebarItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeScreen === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleDrawerNav(item.id)}
                      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm font-semibold transition-colors ${
                        isActive
                          ? 'bg-[#EBF3FF] text-[#0B4DA2]'
                          : 'text-[#182230] hover:bg-[#F4F7FB]'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="w-4 h-4 text-[#0B4DA2]" aria-hidden="true" />
                        <span>{item.label}</span>
                      </span>
                    </button>
                  );
                })}

                {user.role === 'admin' && onOpenAdminPanel && (
                  <div className="pt-2 mt-2 border-t border-[#DDE5F0]">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        onOpenAdminPanel('overview');
                      }}
                      className="w-full min-h-[46px] px-3.5 py-2.5 rounded-xl bg-[#07254D] hover:bg-[#051C3B] text-white flex items-center justify-between text-sm font-bold shadow-xs"
                    >
                      <span className="flex items-center gap-2.5">
                        <LayoutDashboard className="w-4 h-4 text-[#FFC107]" aria-hidden="true" />
                        <span>Open Admin Panel</span>
                      </span>
                      {pendingReportsCount > 0 && (
                        <span className="font-mono text-xs font-extrabold text-[#07254D] bg-[#FFC107] px-1.5 py-0.5 rounded-md">
                          {pendingReportsCount}
                        </span>
                      )}
                    </button>
                  </div>
                )}
              </nav>
            </div>

            <div className="p-4 border-t border-[#DDE5F0] space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onLogout();
                }}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl flex items-center gap-2.5 text-sm font-bold text-[#E52E2E] hover:bg-[#FDEEEE]"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Safety Notifications Sheet (Bell Icon) */}
      {notificationsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="notifications-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[#DDE5F0] max-h-[80vh] flex flex-col overflow-hidden">
            <div className="bg-[#0B4DA2] text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Bell className="w-5 h-5 text-[#FFC107]" aria-hidden="true" />
                <h2 id="notifications-title" className="font-display text-base font-bold">
                  Plant Safety Alerts
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setNotificationsOpen(false)}
                aria-label="Close notifications"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto divide-y divide-[#DDE5F0]">
              {recentReports.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#526071]">
                  All plant areas are clear. No open safety alerts right now.
                </p>
              ) : (
                recentReports.slice(0, 6).map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => {
                      setNotificationsOpen(false);
                      onNavigate('dashboard');
                    }}
                    className="w-full text-left py-3 hover:bg-[#F4F7FB] rounded-xl px-2 transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0B4DA2]">{rep.category}</span>
                      <span className="font-mono text-[#526071] tabular-nums">
                        {formatTimeShort(rep.submittedAtIso)}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#182230] line-clamp-2">
                      {rep.description}
                    </p>
                    <p className="text-xs text-[#526071]">
                      {rep.siteArea} · {rep.employeeName}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
