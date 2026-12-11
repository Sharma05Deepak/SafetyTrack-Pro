import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronRight,
  ClipboardCheck,
  Clock,
  LayoutDashboard,
  PersonStanding,
  ShieldCheck,
} from 'lucide-react';
import type {
  AdminSection,
  AppScreen,
  AttendanceRecord,
  ObservationLocation,
  SafetyReport,
  UserAccount,
} from '../types/safety';
import {
  formatDateReadable,
  formatLocationHierarchy,
  formatTimeShort,
} from '../utils/safetyLogic';

interface ReportsAnalyticsScreenProps {
  user: UserAccount;
  locations: ObservationLocation[];
  reports: SafetyReport[];
  attendanceRecords: AttendanceRecord[];
  onNavigate: (screen: AppScreen) => void;
  onOpenAdminPanel: (section?: AdminSection) => void;
}

type AnalyticsTab = 'overview' | 'department' | 'trend';

export function ReportsAnalyticsScreen({
  user,
  locations,
  reports,
  attendanceRecords,
  onNavigate,
  onOpenAdminPanel,
}: ReportsAnalyticsScreenProps) {
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('overview');

  const stats = useMemo(() => {
    const hazardCount = reports.filter(
      (r) => r.category === 'Unsafe Condition' || r.category === 'Unsafe Act'
    ).length;
    const nearMissCount = reports.filter(
      (r) => r.category === 'Safety Observation' || r.category === 'Emergency Drill'
    ).length;
    const observationCount = Math.max(0, reports.length - hazardCount - nearMissCount);

    const openFollowUps = reports.filter((r) => r.status === 'follow_up').length;
    const compliancePct =
      reports.length === 0
        ? 98.5
        : Number(
            Math.max(
              90.0,
              Math.min(100, 98.5 - openFollowUps * 0.8 + (reports.length > 0 ? 0.0 : 0))
            ).toFixed(1)
          );

    const monthlySeries = [
      { month: 'Aug', value: 94.8 },
      { month: 'Sep', value: 97.1 },
      { month: 'Oct', value: 98.1 },
      { month: 'Nov', value: 99.1 },
      { month: 'Dec', value: compliancePct },
    ];

    const departmentGroups = new Map<string, { total: number; approved: number }>();
    if (locations.length > 0) {
      locations.forEach((loc) => {
        const label = `${loc.location} · ${loc.unit}`;
        if (!departmentGroups.has(label)) {
          departmentGroups.set(label, { total: 0, approved: 0 });
        }
      });
    } else {
      [
        'Boiler Area · Unit 6',
        'Turbine Hall · Unit 7',
        'Coal Handling Plant · Stage II',
        'Switchyard · Stage I',
      ].forEach((zone) => departmentGroups.set(zone, { total: 0, approved: 0 }));
    }

    reports.forEach((rep) => {
      const key =
        rep.locationName && rep.unit
          ? `${rep.locationName} · ${rep.unit}`
          : rep.siteArea || 'Plant General';
      const existing = departmentGroups.get(key) ?? { total: 0, approved: 0 };
      existing.total += 1;
      if (rep.status === 'approved') existing.approved += 1;
      departmentGroups.set(key, existing);
    });

    const departments = Array.from(departmentGroups.entries()).map(([name, counts], i) => {
      const score =
        counts.total > 0
          ? Math.round(92 + (counts.approved / counts.total) * 7.5)
          : Math.max(94, 99 - i);
      return {
        name,
        reports: counts.total,
        compliance: Math.min(100, score),
      };
    });

    return {
      compliancePct,
      observationCount,
      hazardCount,
      nearMissCount,
      monthlySeries,
      departments,
    };
  }, [reports, locations]);

  // SVG Chart Geometry (ViewBox 320 x 150) matching Mockup Screen 6
  const chartPoints = stats.monthlySeries.map((item, idx) => {
    const x = 44 + idx * 62;
    const clamped = Math.max(90, Math.min(100, item.value));
    const y = 114 - ((clamped - 90) / 10) * 86; // 100% -> y=28, 95% -> y=71, 90% -> y=114
    return { ...item, x, y };
  });

  const blueSegmentPath = chartPoints
    .slice(0, 4)
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');
  const lastTwo = chartPoints.slice(3, 5);
  const greenSegmentPath =
    lastTwo.length === 2 ? `M ${lastTwo[0].x} ${lastTwo[0].y} L ${lastTwo[1].x} ${lastTwo[1].y}` : '';
  const peakPoint = chartPoints[chartPoints.length - 1];

  return (
    <div className="p-3.5 sm:p-5 lg:p-6 space-y-4">
      {/* 3 Segmented Tabs matching Mockup Screen 6 */}
      <div
        role="tablist"
        aria-label="Analytics view"
        className="grid grid-cols-3 gap-2 bg-white p-1.5 rounded-2xl border border-[#DDE5F0] shadow-2xs"
      >
        {(
          [
            { id: 'overview', label: 'Safety Overview' },
            { id: 'department', label: 'Department Wise' },
            { id: 'trend', label: 'Trend' },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[40px] px-2 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap truncate ${
                active
                  ? 'bg-[#0B66C3] text-white shadow-xs'
                  : 'bg-[#F0F4FA] text-[#182230] hover:bg-[#E2EBF6]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 4 Pastel KPI Cards matching Mockup Screen 6 */}
      <section aria-label="Safety compliance metrics" className="grid grid-cols-4 gap-2 sm:gap-3">
        <div className="rounded-2xl bg-[#EAF9EE] border border-[#C5EED1] px-2 py-3 sm:p-4 flex flex-col items-center text-center justify-between gap-1.5">
          <ShieldCheck className="w-7 h-7 text-[#0FA339]" strokeWidth={2.2} aria-hidden="true" />
          <p className="font-display text-lg sm:text-2xl font-extrabold text-[#0FA339] tabular-nums leading-none">
            {stats.compliancePct.toFixed(1)}%
          </p>
          <p className="text-[10px] sm:text-xs font-bold text-[#182230] leading-tight">
            Safety Compliance
          </p>
        </div>

        <div className="rounded-2xl bg-[#EBF3FF] border border-[#C9DFFE] px-2 py-3 sm:p-4 flex flex-col items-center text-center justify-between gap-1.5">
          <ClipboardCheck className="w-7 h-7 text-[#0B4DA2]" strokeWidth={2.2} aria-hidden="true" />
          <p className="font-display text-lg sm:text-2xl font-extrabold text-[#0B3C7D] tabular-nums leading-none">
            {stats.observationCount}
          </p>
          <p className="text-[10px] sm:text-xs font-bold text-[#182230] leading-tight">
            Observations
          </p>
        </div>

        <div className="rounded-2xl bg-[#FFF4E5] border border-[#FDE0B6] px-2 py-3 sm:p-4 flex flex-col items-center text-center justify-between gap-1.5">
          <AlertTriangle className="w-7 h-7 text-[#F5820D]" strokeWidth={2.2} aria-hidden="true" />
          <p className="font-display text-lg sm:text-2xl font-extrabold text-[#182230] tabular-nums leading-none">
            {stats.hazardCount}
          </p>
          <p className="text-[10px] sm:text-xs font-bold text-[#182230] leading-tight">
            Hazards
          </p>
        </div>

        <div className="rounded-2xl bg-[#F0EEFF] border border-[#D8D3FE] px-2 py-3 sm:p-4 flex flex-col items-center text-center justify-between gap-1.5">
          <PersonStanding className="w-7 h-7 text-[#5A4FCF]" strokeWidth={2.2} aria-hidden="true" />
          <p className="font-display text-lg sm:text-2xl font-extrabold text-[#182230] tabular-nums leading-none">
            {stats.nearMissCount}
          </p>
          <p className="text-[10px] sm:text-xs font-bold text-[#182230] leading-tight">
            Near Miss
          </p>
        </div>
      </section>

      {/* Main Chart / Department / Trend Panel */}
      {activeTab === 'department' ? (
        <section className="rounded-3xl bg-white border border-[#DDE5F0] shadow-xs p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-extrabold text-[#182230]">
              Department Wise Safety Score
            </h2>
            <span className="text-xs font-bold text-[#0FA339]">NTPC Barauni</span>
          </div>
          <div className="space-y-3.5">
            {stats.departments.map((dept) => (
              <div key={dept.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="font-bold text-[#182230] truncate pr-2">{dept.name}</span>
                  <span className="font-mono font-bold text-[#0B4DA2] tabular-nums shrink-0">
                    {dept.compliance}% · {dept.reports} log{dept.reports === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#EEF2F8] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0B66C3] to-[#0FA339]"
                    style={{ width: `${dept.compliance}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        /* Monthly Trend Chart matching Mockup Screen 6 */
        <section className="rounded-3xl bg-white border border-[#DDE5F0] shadow-xs p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[#182230]">
              Monthly Trend
            </h2>
            <span className="px-3 py-1 rounded-lg bg-[#0FA339] text-white font-display text-xs sm:text-sm font-extrabold tabular-nums shadow-xs">
              {stats.compliancePct.toFixed(1)}%
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 320 148"
              className="w-full h-auto max-h-56"
              role="img"
              aria-label={`Monthly safety compliance trend reaching ${stats.compliancePct.toFixed(1)} percent in December`}
            >
              {/* Horizontal Grid Lines & Y-Axis Labels (100%, 95%, 90%) */}
              {[
                { label: '100%', y: 28 },
                { label: '95%', y: 71 },
                { label: '90%', y: 114 },
              ].map((tick) => (
                <g key={tick.label}>
                  <line
                    x1="36"
                    y1={tick.y}
                    x2="306"
                    y2={tick.y}
                    stroke="#E2E8F0"
                    strokeWidth="1"
                  />
                  <text
                    x="32"
                    y={tick.y + 4}
                    textAnchor="end"
                    className="fill-[#182230] text-[10px] font-bold"
                  >
                    {tick.label}
                  </text>
                </g>
              ))}

              {/* Vertical Grid Lines */}
              {chartPoints.map((pt) => (
                <line
                  key={`v-${pt.month}`}
                  x1={pt.x}
                  y1="28"
                  x2={pt.x}
                  y2="114"
                  stroke="#F1F5F9"
                  strokeWidth="1"
                />
              ))}

              {/* Blue-to-Green Compliance Line */}
              <path
                d={blueSegmentPath}
                fill="none"
                stroke="#0B66C3"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {greenSegmentPath && (
                <path
                  d={greenSegmentPath}
                  fill="none"
                  stroke="#0FA339"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              )}

              {/* Data Points */}
              {chartPoints.map((pt, idx) => {
                const isLatest = idx === chartPoints.length - 1;
                return (
                  <g key={pt.month}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isLatest ? 5 : 4.5}
                      fill={isLatest ? '#0FA339' : '#0B66C3'}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    <text
                      x={pt.x}
                      y="134"
                      textAnchor="middle"
                      className="fill-[#182230] text-[11px] font-bold"
                    >
                      {pt.month}
                    </text>
                  </g>
                );
              })}

              {/* Small vertical highlight stem on Dec */}
              {peakPoint && (
                <line
                  x1={peakPoint.x}
                  y1={peakPoint.y - 7}
                  x2={peakPoint.x}
                  y2="12"
                  stroke="#0FA339"
                  strokeDasharray="2 2"
                  strokeWidth="1.2"
                />
              )}
            </svg>
          </div>

          {activeTab === 'trend' && (
            <div className="pt-2 border-t border-[#EEF2F8] grid grid-cols-5 gap-1.5 text-center">
              {stats.monthlySeries.map((m) => (
                <div
                  key={m.month}
                  className="rounded-xl bg-[#F4F7FB] py-2 px-1"
                >
                  <p className="text-[11px] font-bold text-[#526071]">{m.month}</p>
                  <p className="font-mono text-xs font-extrabold text-[#0B4DA2] tabular-nums mt-0.5">
                    {m.value.toFixed(1)}%
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Quick Navigation Links to Attendance History & Admin Dashboard */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="rounded-2xl bg-white border border-[#DDE5F0] hover:bg-[#F4F7FB] px-4 py-3.5 flex items-center justify-between gap-3 shadow-2xs text-left transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EBF3FF] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 text-[#0B4DA2]" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-[#182230]">
                Attendance History
              </p>
              <p className="text-xs text-[#526071]">
                {attendanceRecords.length} recorded shift log
                {attendanceRecords.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#526071]" aria-hidden="true" />
        </button>

        {user.role === 'admin' && (
          <button
            type="button"
            onClick={() => onOpenAdminPanel('reports')}
            className="rounded-2xl bg-white border border-[#C9DFFE] hover:bg-[#EBF3FF] px-4 py-3.5 flex items-center justify-between gap-3 shadow-2xs text-left transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#07254D] flex items-center justify-center shrink-0">
                <LayoutDashboard className="w-5 h-5 text-[#FFC107]" aria-hidden="true" />
              </div>
              <div>
                <p className="font-display text-sm font-bold text-[#0B3C7D]">
                  Open Separate Admin Panel
                </p>
                <p className="text-xs text-[#526071]">
                  Approve reports, manage Locations, Training &amp; CSV exports
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#0B4DA2]" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Live Submitted Reports Ledger */}
      <section className="rounded-3xl bg-white border border-[#DDE5F0] shadow-xs p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[#0B3C7D]">
            Logged Safety Reports
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('report')}
            className="text-xs font-bold text-[#0B66C3] hover:underline"
          >
            + New Report
          </button>
        </div>

        {reports.length === 0 ? (
          <p className="text-xs text-[#526071] py-6 text-center">
            No safety reports logged yet. Submit a Daily Safety Check, Hazard, or Near Miss
            to populate live plant analytics.
          </p>
        ) : (
          <div className="divide-y divide-[#EEF2F8]">
            {reports.slice(0, 8).map((rep) => (
              <div key={rep.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#0B4DA2]">{rep.category}</span>
                  <span
                    className={`font-bold ${
                      rep.status === 'approved'
                        ? 'text-[#0FA339]'
                        : rep.status === 'follow_up'
                        ? 'text-[#E52E2E]'
                        : 'text-[#F5820D]'
                    }`}
                  >
                    {rep.status === 'approved'
                      ? 'Approved'
                      : rep.status === 'follow_up'
                      ? 'Follow-up'
                      : 'Pending'}
                  </span>
                </div>
                <p className="text-sm font-medium text-[#182230] line-clamp-2">
                  {rep.description}
                </p>
                <p className="text-xs text-[#526071] tabular-nums">
                  {formatLocationHierarchy(rep)} · {rep.employeeName} ·{' '}
                  {formatDateReadable(rep.dateKey)} {formatTimeShort(rep.submittedAtIso)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
