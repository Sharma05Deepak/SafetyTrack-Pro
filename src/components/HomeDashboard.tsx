import { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  HardHat,
  LayoutDashboard,
  PersonStanding,
  ShieldCheck,
  Siren,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  AdminSection,
  AppScreen,
  AttendanceRecord,
  ObservationLocation,
  ReportQuickPreset,
  SafetyReport,
  UserAccount,
} from '../types/safety';
import {
  formatLocationHierarchy,
  formatTimeShort,
  getAttendanceStatus,
} from '../utils/safetyLogic';
import { SafeImage } from './SafeImage';

const PLANT_HERO_IMAGE = `${import.meta.env.BASE_URL}src/assets/images/ntpc_barauni_plant_hero_1796642137506.jpg`;

interface HomeDashboardProps {
  user: UserAccount;
  assignedLocation: ObservationLocation;
  hasLocations: boolean;
  trainingCount: number;
  todayRecord?: AttendanceRecord;
  todayReports: SafetyReport[];
  todayDateKey: string;
  onNavigate: (screen: AppScreen) => void;
  onOpenReport: (preset: ReportQuickPreset) => void;
  onOpenAdminPanel: (section?: AdminSection) => void;
}

function formatCompactDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(y, m - 1, d);
  const day = String(dt.getDate()).padStart(2, '0');
  const mon = dt.toLocaleDateString('en-GB', { month: 'short' });
  return `${day} ${mon} ${dt.getFullYear()}`;
}

export function HomeDashboard({
  user,
  assignedLocation,
  hasLocations,
  trainingCount,
  todayRecord,
  todayReports,
  todayDateKey,
  onNavigate,
  onOpenReport,
  onOpenAdminPanel,
}: HomeDashboardProps) {
  const [selectedReport, setSelectedReport] = useState<SafetyReport | null>(null);
  const status = getAttendanceStatus(todayRecord);
  const heroLocationLabel =
    user.assignedLocation && user.assignedLocation !== 'Unassigned'
      ? formatLocationHierarchy({
          locationName: user.assignedLocation,
          subLocation: user.assignedSubLocation,
          unit: user.assignedUnit,
          stage: user.assignedStage,
        })
      : formatLocationHierarchy(assignedLocation);

  const latestReport = todayReports[0];
  const lastUpdatedDate = formatCompactDate(todayDateKey);
  const lastUpdatedTime = latestReport
    ? formatTimeShort(latestReport.submittedAtIso)
    : new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });

  const hasFollowUpAlert = todayReports.some((r) => r.status === 'follow_up');

  const quickTiles: Array<{
    id: string;
    line1: string;
    line2: string;
    bg: string;
    border: string;
    iconColor: string;
    icon: typeof ClipboardCheck;
    onClick: () => void;
  }> = [
    {
      id: 'daily_check',
      line1: 'Daily',
      line2: 'Safety Check',
      bg: 'bg-[#EBF3FF] hover:bg-[#DFECFF]',
      border: 'border-[#C9DFFE]',
      iconColor: 'text-[#0B4DA2]',
      icon: ClipboardCheck,
      onClick: () => onOpenReport('daily_check'),
    },
    {
      id: 'hazard',
      line1: 'Report',
      line2: 'Hazard',
      bg: 'bg-[#FDEEEE] hover:bg-[#FCE2E2]',
      border: 'border-[#F8D0D0]',
      iconColor: 'text-[#E52E2E]',
      icon: AlertTriangle,
      onClick: () => onOpenReport('hazard'),
    },
    {
      id: 'near_miss',
      line1: 'Raise',
      line2: 'Near Miss',
      bg: 'bg-[#FFF4E5] hover:bg-[#FFECD2]',
      border: 'border-[#FDE0B6]',
      iconColor: 'text-[#F5820D]',
      icon: PersonStanding,
      onClick: () => onOpenReport('near_miss'),
    },
    {
      id: 'unsafe_act',
      line1: 'Report',
      line2: 'Unsafe Act',
      bg: 'bg-[#F0EEFF] hover:bg-[#E5E2FF]',
      border: 'border-[#D8D3FE]',
      iconColor: 'text-[#5A4FCF]',
      icon: HardHat,
      onClick: () => onOpenReport('unsafe_act'),
    },
    {
      id: 'emergency',
      line1: 'Emergency',
      line2: 'Incident',
      bg: 'bg-[#EAF9EE] hover:bg-[#DCF4E3]',
      border: 'border-[#C5EED1]',
      iconColor: 'text-[#139B38]',
      icon: Siren,
      onClick: () => onOpenReport('emergency'),
    },
    {
      id: 'view_reports',
      line1: 'View',
      line2: 'Reports',
      bg: 'bg-[#E6F7F5] hover:bg-[#D6F1EE]',
      border: 'border-[#BCECE6]',
      iconColor: 'text-[#0E8A7D]',
      icon: BarChart3,
      onClick: () => onNavigate('dashboard'),
    },
  ];

  return (
    <div className="space-y-4 pb-4 lg:px-6 lg:pt-5">
      {/* NTPC Barauni Hero Banner matching Mockup Screen 2 */}
      <section className="relative w-full h-40 sm:h-52 lg:h-60 lg:rounded-2xl overflow-hidden bg-[#0B4DA2] shadow-sm">
        <SafeImage
          src={PLANT_HERO_IMAGE}
          alt="NTPC Barauni thermal power plant cooling towers and striped chimneys"
          className="w-full h-full object-cover object-center"
          fallbackLabel="NTPC Barauni Plant"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#072859]/85 via-[#0B4DA2]/40 to-transparent"
          aria-hidden="true"
        />
        <div className="absolute inset-0 flex flex-col justify-center px-5 sm:px-7">
          <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#FFC107] leading-[1.12] drop-shadow-sm">
            Safety First...
            <br />
            Always
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm font-medium text-white/90 hidden sm:block">
            {heroLocationLabel}
          </p>
        </div>
      </section>

      <div className="px-3.5 sm:px-5 lg:px-0 space-y-3.5">
        {/* Plant Safety Status Card matching Mockup Screen 2 */}
        <section
          aria-label="Plant Safety Status"
          className="rounded-2xl bg-white border border-[#DDE5F0] shadow-xs px-4 py-3.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                hasFollowUpAlert ? 'bg-[#FFF4E5]' : 'bg-[#EAF9EE]'
              }`}
            >
              <ShieldCheck
                className={`w-8 h-8 ${
                  hasFollowUpAlert ? 'text-[#F5820D]' : 'text-[#0FA339]'
                }`}
                strokeWidth={2.2}
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#182230] leading-tight">
                Plant Safety Status
              </p>
              <p
                data-testid="plant-safety-status"
                className={`font-display text-2xl font-extrabold leading-tight mt-0.5 ${
                  hasFollowUpAlert ? 'text-[#F5820D]' : 'text-[#0FA339]'
                }`}
              >
                {hasFollowUpAlert ? 'Alert' : 'Safe'}
              </p>
            </div>
          </div>

          <div className="h-10 w-px bg-[#DDE5F0] shrink-0" aria-hidden="true" />

          <div className="text-right shrink-0">
            <p className="text-[11px] sm:text-xs font-medium text-[#526071]">
              Last Updated
            </p>
            <p className="text-xs sm:text-sm font-bold text-[#182230] tabular-nums mt-0.5">
              {lastUpdatedDate}
            </p>
            <p className="text-xs sm:text-sm font-bold text-[#182230] tabular-nums leading-tight">
              {lastUpdatedTime}
            </p>
          </div>
        </section>

        {/* Admin First-Run Empty Location Banner */}
        {!hasLocations && (
          <section className="rounded-2xl bg-[#EBF3FF] border border-[#C9DFFE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Building2
                className="w-5 h-5 text-[#0B4DA2] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <h3 className="font-display text-sm font-bold text-[#0B3C7D]">
                  {user.role === 'admin'
                    ? 'Configure plant observation locations'
                    : 'Waiting for observation location assignment'}
                </h3>
                <p className="text-xs text-[#526071]">
                  {user.role === 'admin'
                    ? 'Add Location, Sub location, Unit, and Stage entries in the Admin Panel to enable shift attendance & reports.'
                    : 'Your HSE Administrator will configure active plant observation locations shortly.'}
                </p>
              </div>
            </div>
            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => onOpenAdminPanel('locations')}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0B4DA2] hover:bg-[#083A7E] text-white text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
              >
                Add Locations
              </button>
            )}
          </section>
        )}

        {/* 3x2 Pastel Quick Action Grid matching Mockup Screen 2 */}
        <section aria-label="Safety quick actions">
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
            {quickTiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={tile.onClick}
                  className={`rounded-2xl border ${tile.bg} ${tile.border} px-2 py-3.5 sm:py-5 flex flex-col items-center justify-center text-center gap-2 min-h-[108px] sm:min-h-[126px] shadow-2xs active:scale-[0.98] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B4DA2]`}
                >
                  <Icon
                    className={`w-8 h-8 sm:w-9 sm:h-9 ${tile.iconColor} shrink-0`}
                    strokeWidth={2.2}
                    aria-hidden="true"
                  />
                  <span className="font-display text-xs sm:text-sm font-bold text-[#182230] leading-tight">
                    {tile.line1}
                    <br />
                    {tile.line2}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Attendance Status Row Card matching Mockup Screen 2 */}
        <section aria-label="Daily attendance status">
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="w-full rounded-2xl bg-white border-[1.5px] border-[#2E9B4E] hover:bg-[#F5FBF6] px-4 py-3.5 flex items-center justify-between gap-3 shadow-xs transition-colors text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0FA339]"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-full bg-[#EAF9EE] flex items-center justify-center shrink-0">
                <UserCheck
                  className="w-6 h-6 text-[#0FA339]"
                  strokeWidth={2.2}
                  aria-hidden="true"
                />
              </div>
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-[#182230] leading-tight">
                  Attendance
                </p>
                <p
                  data-testid="home-attendance-status"
                  className={`text-sm font-bold mt-0.5 truncate ${
                    status.code === 'not_checked_in'
                      ? 'text-[#E52E2E]'
                      : status.code === 'on_duty'
                      ? 'text-[#0FA339]'
                      : 'text-[#0B4DA2]'
                  }`}
                >
                  {status.code === 'not_checked_in'
                    ? 'Not Checked In'
                    : status.code === 'on_duty'
                    ? `Checked In · ${formatTimeShort(todayRecord!.checkIn!.timestampIso)}`
                    : `Checked Out · ${formatTimeShort(todayRecord!.checkOut!.timestampIso)}`}
                </p>
              </div>
            </div>
            <ChevronRight
              className="w-5 h-5 text-[#139B38] shrink-0"
              aria-hidden="true"
            />
          </button>
        </section>

        {/* Separate HSE Admin Panel Launcher (Admin Users Only) */}
        {user.role === 'admin' && (
          <section className="space-y-2.5">
            <button
              type="button"
              onClick={() => onOpenAdminPanel('overview')}
              className="w-full rounded-2xl bg-[#07254D] hover:bg-[#0A3063] border border-[#0B4DA2] px-4 py-3.5 flex items-center justify-between gap-3 shadow-sm transition-colors text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white/12 flex items-center justify-center shrink-0">
                  <LayoutDashboard className="w-5 h-5 text-[#FFC107]" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-white">
                    Open Separate HSE Admin Panel
                  </p>
                  <p className="text-xs text-white/75 truncate">
                    Locations, Units &amp; Stages · Training Modules ({trainingCount}) · Members &amp; Approvals
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#FFC107] shrink-0" aria-hidden="true" />
            </button>
          </section>
        )}

        {/* Today's Submitted Safety Reports Feed (Visible when logs exist) */}
        {todayReports.length > 0 && (
          <section aria-labelledby="todays-reports-heading" className="pt-1 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3
                id="todays-reports-heading"
                className="font-display text-sm font-bold text-[#0B3C7D]"
              >
                Today&apos;s Activity ({todayReports.length})
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="text-xs font-bold text-[#0B4DA2] hover:underline"
              >
                View Analytics
              </button>
            </div>

            <div
              data-testid="home-today-reports"
              className="rounded-2xl bg-white border border-[#DDE5F0] divide-y divide-[#DDE5F0] overflow-hidden shadow-2xs"
            >
              {todayReports.slice(0, 4).map((report) => (
                <button
                  key={report.id}
                  type="button"
                  onClick={() => setSelectedReport(report)}
                  className="w-full text-left px-4 py-3 hover:bg-[#F4F7FB] transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-[#0B4DA2]">{report.category}</span>
                      <span className="text-[#94A3B8]">·</span>
                      <span className="font-mono text-[#526071] tabular-nums">
                        {formatTimeShort(report.submittedAtIso)}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#182230] truncate">
                      {report.description}
                    </p>
                    <p className="text-xs text-[#526071] truncate">
                      {report.siteArea} · {report.employeeName}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Report Detail Modal */}
      {selectedReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-detail-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#DDE5F0] max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-[#0B4DA2]">
                  {selectedReport.category} · {selectedReport.locationName}
                </p>
                <h3
                  id="report-detail-title"
                  className="font-display text-lg font-bold text-[#182230] mt-1"
                >
                  {formatLocationHierarchy(selectedReport)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                aria-label="Close safety report details"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F4F7FB] text-[#526071]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {selectedReport.photoUrl && (
              <div className="overflow-hidden rounded-2xl border border-[#DDE5F0] aspect-[4/3]">
                <SafeImage
                  src={selectedReport.photoUrl}
                  alt={`${selectedReport.category} site evidence`}
                  className="w-full h-full object-cover"
                  fallbackLabel="Safety Report Attachment"
                />
              </div>
            )}

            <div className="space-y-3 text-sm">
              <div>
                <p className="text-xs font-bold text-[#526071]">Event Details &amp; Remarks</p>
                <p className="text-[#182230] mt-1 leading-relaxed">
                  {selectedReport.description}
                </p>
              </div>
              <div>
                <p className="text-xs font-bold text-[#526071]">Corrective Action</p>
                <p className="text-[#182230] mt-1 leading-relaxed">
                  {selectedReport.correctiveAction}
                </p>
              </div>
              <div className="pt-3 border-t border-[#DDE5F0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#526071]">
                <span>
                  {selectedReport.employeeName} ({selectedReport.employeeId})
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-[#0FA339]">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {selectedReport.status === 'approved'
                    ? `Approved by ${selectedReport.reviewedBy ?? 'Admin'}`
                    : selectedReport.status === 'follow_up'
                    ? 'Follow-up Requested'
                    : 'Pending Review'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
