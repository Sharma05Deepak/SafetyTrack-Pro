import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronRight,
  Globe,
  Headphones,
  Info,
  LayoutDashboard,
  Lock,
  LogOut,
  User,
  X,
} from 'lucide-react';
import type { AppScreen, AuditLogEntry, ProjectSite, UserAccount } from '../types/safety';
import {
  formatTimeShort,
  validateProfileUpdateDraft,
  type ProfileUpdateDraft,
} from '../utils/safetyLogic';

interface ProfileScreenProps {
  user: UserAccount;
  assignedProject: ProjectSite;
  auditEntries: AuditLogEntry[];
  onUpdateProfile: (
    draft: ProfileUpdateDraft
  ) => Promise<{ ok: boolean; error?: string }>;
  onNavigate: (screen: AppScreen) => void;
  onLogout: () => void;
}

type SettingsModal = null | 'account' | 'about' | 'support';

export function ProfileScreen({
  user,
  assignedProject,
  auditEntries,
  onUpdateProfile,
  onNavigate,
  onLogout,
}: ProfileScreenProps) {
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('ntpc_safety_notifications');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [language, setLanguage] = useState<'English' | 'हिन्दी'>(() => {
    try {
      const saved = window.localStorage.getItem('ntpc_safety_language');
      return saved === 'हिन्दी' ? 'हिन्दी' : 'English';
    } catch {
      return 'English';
    }
  });

  const [activeModal, setActiveModal] = useState<SettingsModal>(null);
  const [draft, setDraft] = useState<ProfileUpdateDraft>({
    fullName: user.fullName,
    jobTitle: user.jobTitle,
    certificationCode: user.certificationCode,
    phone: user.phone,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const userAudits = auditEntries
    .filter((entry) => entry.actorEmployeeId === user.employeeId)
    .slice(0, 5);

  const toggleNotifications = () => {
    const next = !notificationsEnabled;
    setNotificationsEnabled(next);
    try {
      window.localStorage.setItem('ntpc_safety_notifications', String(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleLanguageChange = (next: 'English' | 'हिन्दी') => {
    setLanguage(next);
    try {
      window.localStorage.setItem('ntpc_safety_language', next);
    } catch {
      // ignore storage quota errors
    }
  };

  const openAccountModal = () => {
    setDraft({
      fullName: user.fullName,
      jobTitle: user.jobTitle,
      certificationCode: user.certificationCode,
      phone: user.phone,
    });
    setError(null);
    setActiveModal('account');
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const check = validateProfileUpdateDraft(draft);
    if (!check.ok) {
      setError(check.error ?? 'Check your profile details.');
      return;
    }

    setSaving(true);
    const res = await onUpdateProfile(draft);
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not save profile changes.');
      return;
    }

    setActiveModal(null);
    setSavedNotice('Account profile and contact details updated in Cloud Firestore.');
  };

  return (
    <div className="p-3.5 sm:p-5 lg:p-6 space-y-4">
      {savedNotice && (
        <div
          role="status"
          className="rounded-2xl bg-[#E5F7E6] border border-[#C2EBC5] px-4 py-3 text-xs font-bold text-[#11693B] flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Main White Settings Card matching Mockup Screen 8 */}
      <section className="rounded-3xl bg-white border border-[#DDE5F0] shadow-xs overflow-hidden">
        {/* User Profile Header matching Mockup Screen 8 */}
        <div className="px-5 py-5 flex items-center gap-4 border-b border-[#EEF2F8]">
          <div className="w-16 h-16 rounded-full bg-[#DCEBFF] flex items-center justify-center overflow-hidden shrink-0 border-2 border-[#C9DFFE]">
            {user.avatarUrl && user.avatarUrl.startsWith('http') ? (
              <img
                src={user.avatarUrl}
                alt={`${user.fullName} profile`}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <User className="w-9 h-9 text-[#0B66C3]" strokeWidth={2} aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 space-y-0.5">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#182230] truncate">
              {user.fullName}
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[#526071] font-mono">
              Employee ID: {user.employeeId}
            </p>
            <p className="text-xs sm:text-sm font-medium text-[#526071] truncate">
              Department: {user.assignedSiteArea || user.jobTitle || 'Operation'}
            </p>
          </div>
        </div>

        {/* Settings List Rows matching Mockup Screen 8 */}
        <div className="divide-y divide-[#EEF2F8]">
          {/* Notifications Row with Blue Toggle Switch */}
          <div className="px-5 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <Bell className="w-5 h-5 text-[#153B6E] fill-[#153B6E]" aria-hidden="true" />
              <span className="font-display text-sm sm:text-base font-bold text-[#182230]">
                Notifications
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={notificationsEnabled}
              aria-label="Toggle safety notifications"
              onClick={toggleNotifications}
              className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B4DA2] ${
                notificationsEnabled ? 'bg-[#0B66C3]' : 'bg-[#CBD5E1]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                  notificationsEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Language Row with Dropdown */}
          <div className="px-5 py-4 flex items-center justify-between gap-4">
            <label
              htmlFor="settings-language"
              className="flex items-center gap-3.5 cursor-pointer"
            >
              <Globe className="w-5 h-5 text-[#153B6E]" aria-hidden="true" />
              <span className="font-display text-sm sm:text-base font-bold text-[#182230]">
                Language
              </span>
            </label>
            <select
              id="settings-language"
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value as 'English' | 'हिन्दी')}
              className="bg-transparent text-sm font-semibold text-[#334155] focus:outline-none cursor-pointer pr-1"
            >
              <option value="English">English</option>
              <option value="हिन्दी">हिन्दी</option>
            </select>
          </div>

          {/* Change Password / Profile Details Row */}
          <button
            type="button"
            onClick={openAccountModal}
            className="w-full px-5 py-4 hover:bg-[#F4F7FB] transition-colors flex items-center justify-between gap-4 text-left"
          >
            <div className="flex items-center gap-3.5">
              <Lock className="w-5 h-5 text-[#153B6E]" aria-hidden="true" />
              <span className="font-display text-sm sm:text-base font-bold text-[#182230]">
                Change Password &amp; Profile
              </span>
            </div>
            <ChevronRight className="w-5 h-5 text-[#334155]" aria-hidden="true" />
          </button>

          {/* About NTPC SafetyTrack Row */}
          <button
            type="button"
            onClick={() => setActiveModal('about')}
            className="w-full px-5 py-4 hover:bg-[#F4F7FB] transition-colors flex items-center justify-between gap-4 text-left"
          >
            <div className="flex items-center gap-3.5">
              <Info className="w-5 h-5 text-[#153B6E]" aria-hidden="true" />
              <span className="font-display text-sm sm:text-base font-bold text-[#182230]">
                About NTPC SafetyTrack
              </span>
            </div>
            <ChevronRight className="w-5 h-5 text-[#334155]" aria-hidden="true" />
          </button>

          {/* Help & Support Row */}
          <button
            type="button"
            onClick={() => setActiveModal('support')}
            className="w-full px-5 py-4 hover:bg-[#F4F7FB] transition-colors flex items-center justify-between gap-4 text-left"
          >
            <div className="flex items-center gap-3.5">
              <Headphones className="w-5 h-5 text-[#153B6E]" aria-hidden="true" />
              <span className="font-display text-sm sm:text-base font-bold text-[#182230]">
                Help &amp; Support
              </span>
            </div>
            <ChevronRight className="w-5 h-5 text-[#334155]" aria-hidden="true" />
          </button>

          {/* Admin Dashboard Row (HSE Admin Users Only) */}
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="w-full px-5 py-4 hover:bg-[#EBF3FF] transition-colors flex items-center justify-between gap-4 text-left"
            >
              <div className="flex items-center gap-3.5">
                <LayoutDashboard className="w-5 h-5 text-[#0B4DA2]" aria-hidden="true" />
                <span className="font-display text-sm sm:text-base font-bold text-[#0B4DA2]">
                  Admin Dashboard
                </span>
              </div>
              <ChevronRight className="w-5 h-5 text-[#0B4DA2]" aria-hidden="true" />
            </button>
          )}

          {/* Logout Row matching Mockup Screen 8 (Bold Red) */}
          <button
            type="button"
            onClick={onLogout}
            className="w-full px-5 py-4 hover:bg-[#FDEEEE] transition-colors flex items-center justify-between gap-4 text-left"
          >
            <div className="flex items-center gap-3.5">
              <LogOut className="w-5 h-5 text-[#E52E2E]" aria-hidden="true" />
              <span className="font-display text-sm sm:text-base font-extrabold text-[#E52E2E]">
                Logout
              </span>
            </div>
            <ChevronRight className="w-5 h-5 text-[#E52E2E]" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Edit Profile & Security Modal */}
      {activeModal === 'account' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[#DDE5F0] overflow-hidden shadow-2xl">
            <div className="bg-[#0B4DA2] text-white px-5 py-4 flex items-center justify-between">
              <h3 id="account-modal-title" className="font-display text-base font-bold">
                Account Security &amp; Profile
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close account modal"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="p-5 space-y-4" noValidate>
              <p className="text-xs text-[#526071] bg-[#EBF3FF] border border-[#C9DFFE] rounded-xl p-3">
                Sign-in is protected by Google OAuth ({user.email}). To change your Google
                password, visit Google Account Security. Update your NTPC Barauni profile
                details below.
              </p>

              <div className="space-y-1">
                <label htmlFor="prof-name" className="block text-xs font-bold text-[#182230]">
                  Full Name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  value={draft.fullName}
                  onChange={(e) => setDraft((d) => ({ ...d, fullName: e.target.value }))}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-sm focus:border-[#0B4DA2] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="prof-title" className="block text-xs font-bold text-[#182230]">
                  Designation / Department
                </label>
                <input
                  id="prof-title"
                  type="text"
                  value={draft.jobTitle}
                  onChange={(e) => setDraft((d) => ({ ...d, jobTitle: e.target.value }))}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-sm focus:border-[#0B4DA2] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="prof-cert" className="block text-xs font-bold text-[#182230]">
                  Safety Certifications
                </label>
                <input
                  id="prof-cert"
                  type="text"
                  value={draft.certificationCode}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, certificationCode: e.target.value }))
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-sm focus:border-[#0B4DA2] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="prof-phone" className="block text-xs font-bold text-[#182230]">
                  Private Phone Contact
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  value={draft.phone}
                  onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] font-mono text-sm focus:border-[#0B4DA2] focus:outline-none"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FDEEEE] border border-[#F8D0D0] px-3.5 py-2.5 text-xs font-semibold text-[#B42318] flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#CBD5E1] text-sm font-bold text-[#182230]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0B4DA2] hover:bg-[#083A7E] text-white text-sm font-bold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* About NTPC SafetyTrack Modal */}
      {activeModal === 'about' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="about-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[#DDE5F0] overflow-hidden shadow-2xl">
            <div className="bg-[#0B4DA2] text-white px-5 py-4 flex items-center justify-between">
              <h3 id="about-modal-title" className="font-display text-base font-bold">
                About NTPC SafetyTrack
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close about modal"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm text-[#334155]">
              <div>
                <p className="font-display text-base font-extrabold text-[#0B3C7D]">
                  NTPC Barauni SafetyTrack
                </p>
                <p className="text-xs font-bold text-[#0FA339] mt-0.5">
                  Track • Prevent • Stay Safe · Version 1.0
                </p>
              </div>
              <p className="text-xs leading-relaxed">
                Built for NTPC Barauni Thermal Power Station personnel and HSE stewards to
                verify shift check-in/out with live camera &amp; foreground-only GPS, log
                near misses and daily safety checks, review compliance analytics, and access
                emergency SOPs.
              </p>
              <dl className="rounded-2xl bg-[#F4F7FB] border border-[#DDE5F0] p-3.5 text-xs space-y-2">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#526071]">Assigned Project</dt>
                  <dd className="font-bold text-[#182230] text-right">{assignedProject.name}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#526071]">Shift Schedule</dt>
                  <dd className="font-mono font-bold text-[#182230]">{user.shiftWindow}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}

      {/* Help & Support Modal */}
      {activeModal === 'support' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="support-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[#DDE5F0] max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-[#0B4DA2] text-white px-5 py-4 flex items-center justify-between">
              <h3 id="support-modal-title" className="font-display text-base font-bold">
                Help &amp; Support
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close help modal"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs text-[#334155]">
              <div className="rounded-2xl bg-[#EBF3FF] border border-[#C9DFFE] p-4 space-y-1.5">
                <p className="font-display text-sm font-extrabold text-[#0B3C7D]">
                  NTPC Barauni HSE Control Desk
                </p>
                <p>Emergency Fire &amp; Rescue: Ext. 101 / 2222</p>
                <p>Plant Safety Control Room: Ext. 2400</p>
                <p>Occupational Health Centre: Ext. 102 / 2333</p>
              </div>

              <div className="space-y-1.5">
                <p className="font-display text-sm font-bold text-[#182230]">
                  Privacy &amp; Location Policy
                </p>
                <p className="leading-relaxed">
                  Foreground GPS is captured strictly once when submitting Attendance Check-In
                  or Check-Out. Background tracking is disabled by design.
                </p>
              </div>

              {userAudits.length > 0 && (
                <div className="pt-3 border-t border-[#EEF2F8] space-y-2">
                  <p className="font-display text-sm font-bold text-[#182230]">
                    Your Recent Activity
                  </p>
                  <div className="divide-y divide-[#EEF2F8]">
                    {userAudits.map((entry) => (
                      <div key={entry.id} className="py-2 flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#182230] truncate">
                          {entry.action} · {entry.target}
                        </span>
                        <span className="font-mono text-[#526071] tabular-nums shrink-0">
                          {formatTimeShort(entry.timestampIso)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
