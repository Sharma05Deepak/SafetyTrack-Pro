import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftRight,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Flag,
  GraduationCap,
  History,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Pencil,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  SAFETY_REPORT_CATEGORIES,
  type AdminMetrics,
  type AdminSection,
  type AttendanceRecord,
  type AuditLogEntry,
  type ObservationLocation,
  type SafetyReport,
  type SafetyReportCategory,
  type SafetyReportStatus,
  type TrainingModule,
  type TrainingModuleDraft,
  type UserAccount,
  type UserRole,
} from '../types/safety';
import {
  buildAttendanceCsv,
  buildSafetyReportsCsv,
  evaluateSiteProximity,
  formatCoord,
  formatDateReadable,
  formatLocationHierarchy,
  formatShiftDuration,
  formatTimeShort,
  getAttendanceStatus,
  type NewLocationDraft,
} from '../utils/safetyLogic';
import type {
  EmployeeAssignmentUpdates,
  SafetyReportAdminUpdates,
} from '../services/firestoreService';
import { AdminLocationsTab } from './admin/AdminLocationsTab';
import { AdminTrainingTab } from './admin/AdminTrainingTab';
import { NtpcLogoBadge } from './NtpcBrandMark';
import { SafeImage } from './SafeImage';

interface AdminPanelProps {
  currentAdmin: UserAccount;
  metrics: AdminMetrics;
  users: UserAccount[];
  locations: ObservationLocation[];
  trainingModules: TrainingModule[];
  attendanceRecords: AttendanceRecord[];
  reports: SafetyReport[];
  auditLog: AuditLogEntry[];
  todayDateKey: string;
  initialSection?: AdminSection;
  onSwitchToFieldApp: () => void;
  onLogout: () => void;
  onCreateLocation: (draft: NewLocationDraft) => Promise<{ ok: boolean; error?: string }>;
  onUpdateLocation: (
    locationId: string,
    draft: NewLocationDraft
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteLocation: (loc: ObservationLocation) => Promise<{ ok: boolean; error?: string }>;
  onCreateTrainingModule: (
    draft: TrainingModuleDraft
  ) => Promise<{ ok: boolean; error?: string }>;
  onUpdateTrainingModule: (
    moduleId: string,
    draft: TrainingModuleDraft
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteTrainingModule: (mod: TrainingModule) => Promise<{ ok: boolean; error?: string }>;
  onUpdateEmployee: (
    targetUser: UserAccount,
    updates: EmployeeAssignmentUpdates
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteEmployee: (targetUser: UserAccount) => Promise<{ ok: boolean; error?: string }>;
  onUpdateAttendance: (
    record: AttendanceRecord,
    updates: {
      locationId: string;
      locationName: string;
      subLocation: string;
      unit: string;
      stage: string;
      status: 'on_duty' | 'shift_completed';
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteAttendance: (
    record: AttendanceRecord
  ) => Promise<{ ok: boolean; error?: string }>;
  onReviewReport: (reportId: string, nextStatus: SafetyReportStatus) => void;
  onUpdateReport: (
    report: SafetyReport,
    updates: SafetyReportAdminUpdates
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteReport: (report: SafetyReport) => Promise<{ ok: boolean; error?: string }>;
}

interface DeleteConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<{ ok: boolean; error?: string }>;
}

const NAV_ITEMS: Array<{
  id: AdminSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'locations', label: 'Locations & Units', icon: MapPin },
  { id: 'training', label: 'Training Modules', icon: GraduationCap },
  { id: 'members', label: 'Members & Allotments', icon: Users },
  { id: 'attendance', label: 'Attendance Logs', icon: Clock },
  { id: 'reports', label: 'Safety Reports', icon: ClipboardList },
  { id: 'audit', label: 'Audit Trail', icon: History },
];

function triggerCsvDownload(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function AdminPanel({
  currentAdmin,
  metrics,
  users,
  locations,
  trainingModules,
  attendanceRecords,
  reports,
  auditLog,
  todayDateKey,
  initialSection = 'overview',
  onSwitchToFieldApp,
  onLogout,
  onCreateLocation,
  onUpdateLocation,
  onDeleteLocation,
  onCreateTrainingModule,
  onUpdateTrainingModule,
  onDeleteTrainingModule,
  onUpdateEmployee,
  onDeleteEmployee,
  onUpdateAttendance,
  onDeleteAttendance,
  onReviewReport,
  onUpdateReport,
  onDeleteReport,
}: AdminPanelProps) {
  const [section, setSection] = useState<AdminSection>(initialSection);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Scoped filter for attendance/reports/members
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [reportStatusFilter, setReportStatusFilter] = useState<
    'ALL' | 'pending' | 'approved' | 'follow_up'
  >('ALL');

  // Edit Member Modal
  const [editingMember, setEditingMember] = useState<UserAccount | null>(null);
  const [memberForm, setMemberForm] = useState<EmployeeAssignmentUpdates>({
    fullName: '',
    employeeId: '',
    jobTitle: '',
    department: '',
    certificationCode: '',
    assignedLocationId: 'unassigned',
    assignedLocation: '',
    assignedSubLocation: '',
    assignedUnit: '',
    assignedStage: '',
    shiftWindow: '',
    role: 'steward',
  });
  const [memberError, setMemberError] = useState<string | null>(null);
  const [savingMember, setSavingMember] = useState(false);

  // Edit Attendance Modal
  const [editingAttendance, setEditingAttendance] = useState<AttendanceRecord | null>(null);
  const [attLocationId, setAttLocationId] = useState('');
  const [attStatus, setAttStatus] = useState<'on_duty' | 'shift_completed'>('on_duty');
  const [attError, setAttError] = useState<string | null>(null);
  const [savingAtt, setSavingAtt] = useState(false);

  // Edit Report Modal
  const [editingReport, setEditingReport] = useState<SafetyReport | null>(null);
  const [reportForm, setReportForm] = useState<SafetyReportAdminUpdates>({
    category: 'Site Inspection',
    locationId: '',
    locationName: '',
    subLocation: '',
    unit: '',
    stage: '',
    description: '',
    correctiveAction: '',
    status: 'pending',
  });
  const [reportEditError, setReportEditError] = useState<string | null>(null);
  const [savingReport, setSavingReport] = useState(false);

  // Photo / GPS Inspection Modals
  const [inspectedAttendance, setInspectedAttendance] = useState<AttendanceRecord | null>(null);
  const [inspectedReportPhoto, setInspectedReportPhoto] = useState<SafetyReport | null>(null);

  // Destructive Confirmation Modal
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirmState | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const locationMap = useMemo(
    () => new Map(locations.map((l) => [l.id, l])),
    [locations]
  );

  const allUnits = useMemo(
    () =>
      Array.from(
        new Set([
          ...locations.map((l) => l.unit),
          ...users.map((u) => u.assignedUnit),
          ...reports.map((r) => r.unit),
        ])
      )
        .filter(Boolean)
        .sort(),
    [locations, users, reports]
  );

  const allStages = useMemo(
    () =>
      Array.from(
        new Set([
          ...locations.map((l) => l.stage),
          ...users.map((u) => u.assignedStage),
          ...reports.map((r) => r.stage),
        ])
      )
        .filter(Boolean)
        .sort(),
    [locations, users, reports]
  );

  const filteredMembers = useMemo(
    () =>
      users.filter((u) => {
        if (unitFilter !== 'ALL' && u.assignedUnit !== unitFilter) return false;
        if (stageFilter !== 'ALL' && u.assignedStage !== stageFilter) return false;
        return true;
      }),
    [users, unitFilter, stageFilter]
  );

  const filteredAttendance = useMemo(
    () =>
      attendanceRecords.filter((rec) => {
        if (unitFilter !== 'ALL' && rec.unit !== unitFilter) return false;
        if (stageFilter !== 'ALL' && rec.stage !== stageFilter) return false;
        return true;
      }),
    [attendanceRecords, unitFilter, stageFilter]
  );

  const filteredReports = useMemo(
    () =>
      reports.filter((rep) => {
        if (reportStatusFilter !== 'ALL' && rep.status !== reportStatusFilter) return false;
        if (unitFilter !== 'ALL' && rep.unit !== unitFilter) return false;
        if (stageFilter !== 'ALL' && rep.stage !== stageFilter) return false;
        return true;
      }),
    [reports, reportStatusFilter, unitFilter, stageFilter]
  );

  const showSuccess = (msg: string) => {
    setBannerSuccess(msg);
    window.setTimeout(() => {
      setBannerSuccess((curr) => (curr === msg ? null : curr));
    }, 5000);
  };

  const openEditMember = (member: UserAccount) => {
    setEditingMember(member);
    setMemberForm({
      fullName: member.fullName,
      employeeId: member.employeeId,
      jobTitle: member.jobTitle,
      department: member.department,
      certificationCode: member.certificationCode,
      assignedLocationId: member.assignedLocationId,
      assignedLocation: member.assignedLocation,
      assignedSubLocation: member.assignedSubLocation,
      assignedUnit: member.assignedUnit,
      assignedStage: member.assignedStage,
      shiftWindow: member.shiftWindow,
      role: member.role,
    });
    setMemberError(null);
  };

  const handleSaveMember = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setMemberError(null);
    if (memberForm.fullName.trim().length < 2) {
      setMemberError('Full name is required.');
      return;
    }
    if (memberForm.assignedLocation.trim().length < 2) {
      setMemberError('Allotted Location is required.');
      return;
    }

    setSavingMember(true);
    const res = await onUpdateEmployee(editingMember, memberForm);
    setSavingMember(false);
    if (!res.ok) {
      setMemberError(res.error ?? 'Could not update member.');
      return;
    }
    setEditingMember(null);
    showSuccess(`Updated ${memberForm.fullName}'s job details and observation allotment.`);
  };

  const openEditAttendance = (rec: AttendanceRecord) => {
    setEditingAttendance(rec);
    setAttLocationId(rec.locationId || locations[0]?.id || '');
    setAttStatus(rec.checkOut ? 'shift_completed' : 'on_duty');
    setAttError(null);
  };

  const handleSaveAttendance = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingAttendance) return;
    const loc = locationMap.get(attLocationId);
    if (!loc) {
      setAttError('Select a valid observation location.');
      return;
    }
    setSavingAtt(true);
    const res = await onUpdateAttendance(editingAttendance, {
      locationId: loc.id,
      locationName: loc.location,
      subLocation: loc.subLocation,
      unit: loc.unit,
      stage: loc.stage,
      status: attStatus,
    });
    setSavingAtt(false);
    if (!res.ok) {
      setAttError(res.error ?? 'Unable to update attendance record.');
      return;
    }
    setEditingAttendance(null);
    showSuccess(`Updated attendance record for ${editingAttendance.employeeName}.`);
  };

  const openEditReport = (rep: SafetyReport) => {
    setEditingReport(rep);
    setReportForm({
      category: rep.category,
      locationId: rep.locationId,
      locationName: rep.locationName,
      subLocation: rep.subLocation,
      unit: rep.unit,
      stage: rep.stage,
      description: rep.description,
      correctiveAction: rep.correctiveAction,
      status: rep.status,
    });
    setReportEditError(null);
  };

  const handleSaveReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingReport) return;
    if (reportForm.description.trim().length < 10) {
      setReportEditError('Description must be at least 10 characters.');
      return;
    }
    if (reportForm.correctiveAction.trim().length < 5) {
      setReportEditError('Corrective action must be at least 5 characters.');
      return;
    }
    setSavingReport(true);
    const res = await onUpdateReport(editingReport, reportForm);
    setSavingReport(false);
    if (!res.ok) {
      setReportEditError(res.error ?? 'Unable to update safety report.');
      return;
    }
    setEditingReport(null);
    showSuccess('Safety report updated in Cloud Firestore.');
  };

  const runConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    setDeleting(true);
    setDeleteError(null);
    const res = await deleteConfirm.onConfirm();
    setDeleting(false);
    if (!res.ok) {
      setDeleteError(res.error ?? 'Delete failed.');
      return;
    }
    const label = deleteConfirm.title;
    setDeleteConfirm(null);
    showSuccess(`${label} completed.`);
  };

  const selectSection = (next: AdminSection) => {
    setSection(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-[#182230] flex flex-col lg:flex-row">
      {/* Standalone Admin Sidebar (Deep Navy Executive Console) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 bg-[#07254D] text-white px-4 py-5 justify-between z-30 shadow-xl">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2 py-1">
            <NtpcLogoBadge compact />
            <div className="min-w-0">
              <p className="font-display text-sm font-extrabold text-white leading-tight truncate">
                NTPC Barauni
              </p>
              <p className="font-display text-xs font-extrabold text-[#FFC107] uppercase tracking-wider mt-0.5">
                HSE Admin Panel
              </p>
            </div>
          </div>

          <nav aria-label="Admin panel navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectSection(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#FFC107] ${
                    active
                      ? 'bg-white text-[#07254D] shadow-xs'
                      : 'text-white/85 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 ${
                        active ? 'text-[#0B4DA2]' : 'text-[#FFC107]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'reports' && metrics.pendingSafetyReports > 0 && (
                    <span
                      className={`font-mono text-xs font-bold px-2 py-0.5 rounded-md tabular-nums ${
                        active
                          ? 'bg-[#FFF4E5] text-[#B45309]'
                          : 'bg-[#FFC107] text-[#07254D]'
                      }`}
                    >
                      {metrics.pendingSafetyReports}
                    </span>
                  )}
                  {item.id === 'locations' && (
                    <span className="font-mono text-xs opacity-75 tabular-nums">
                      {locations.length}
                    </span>
                  )}
                  {item.id === 'training' && (
                    <span className="font-mono text-xs opacity-75 tabular-nums">
                      {trainingModules.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-white/15 space-y-2.5">
          <div className="px-2">
            <p className="text-sm font-bold text-white truncate">{currentAdmin.fullName}</p>
            <p className="text-xs text-white/70 font-mono truncate">
              {currentAdmin.employeeId} · Administrator
            </p>
          </div>
          <button
            type="button"
            onClick={onSwitchToFieldApp}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <ArrowLeftRight className="w-4 h-4 text-[#FFC107]" aria-hidden="true" />
            <span>Switch to Field App</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl text-white/85 hover:bg-[#E52E2E] hover:text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col lg:pl-72 min-w-0">
        {/* Top Admin Bar */}
        <header className="sticky top-0 z-20 bg-[#07254D] lg:bg-white text-white lg:text-[#0B3C7D] border-b border-white/10 lg:border-[#DDE5F0] px-4 sm:px-6 h-16 flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl hover:bg-white/15"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-extrabold truncate">
                {NAV_ITEMS.find((i) => i.id === section)?.label ?? 'HSE Admin Panel'}
              </h1>
              <p className="text-[11px] text-white/75 lg:text-[#526071] truncate">
                NTPC Barauni Standalone Admin Console · {formatDateReadable(todayDateKey)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onSwitchToFieldApp}
              className="min-h-[40px] px-3 sm:px-4 py-2 rounded-xl bg-white/15 lg:bg-[#EBF3FF] hover:bg-white/25 lg:hover:bg-[#DCEBFF] text-white lg:text-[#0B4DA2] text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Field App</span>
            </button>
          </div>
        </header>

        {/* Mobile Quick Horizontal Tab Bar */}
        <div className="lg:hidden bg-white border-b border-[#DDE5F0] px-3 py-2 overflow-x-auto">
          <div className="flex items-center gap-1.5 min-w-max">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectSection(item.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#0B4DA2] text-white'
                      : 'bg-[#F4F7FB] text-[#334155] hover:bg-[#E2EBF6]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Content Body */}
        <main className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-6 space-y-5">
          {bannerSuccess && (
            <div
              role="status"
              className="rounded-2xl bg-[#E5F7E6] border border-[#C2EBC5] px-4 py-3 text-xs sm:text-sm font-bold text-[#11693B] flex items-center justify-between gap-3"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                {bannerSuccess}
              </span>
              <button
                type="button"
                onClick={() => setBannerSuccess(null)}
                aria-label="Dismiss notification"
                className="text-[#11693B] hover:opacity-75"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* SECTION 1: OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              {/* KPI Grid */}
              <section
                aria-label="Admin executive KPIs"
                className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3"
              >
                {[
                  {
                    label: 'Members',
                    value: metrics.totalEmployees,
                    tone: 'bg-white border-[#DDE5F0] text-[#0B3C7D]',
                  },
                  {
                    label: 'Locations',
                    value: metrics.totalLocations,
                    tone: 'bg-[#EBF3FF] border-[#C9DFFE] text-[#0B4DA2]',
                  },
                  {
                    label: 'Training Modules',
                    value: metrics.totalTrainingModules,
                    tone: 'bg-[#F0EEFF] border-[#D8D3FE] text-[#5A4FCF]',
                  },
                  {
                    label: 'Present Today',
                    value: metrics.presentEmployees,
                    tone: 'bg-[#EAF9EE] border-[#C5EED1] text-[#0FA339]',
                  },
                  {
                    label: 'On Duty Now',
                    value: metrics.currentlyOnDuty,
                    tone: 'bg-[#E6F7F5] border-[#BCECE6] text-[#0E8A7D]',
                  },
                  {
                    label: 'Pending Reports',
                    value: metrics.pendingSafetyReports,
                    tone: 'bg-[#FFF4E5] border-[#FDE0B6] text-[#B45309]',
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className={`rounded-2xl border p-4 shadow-2xs flex flex-col justify-between gap-2 ${kpi.tone}`}
                  >
                    <p className="text-xs font-bold opacity-85">{kpi.label}</p>
                    <p className="font-display text-2xl sm:text-3xl font-extrabold tabular-nums leading-none">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </section>

              {/* Quick Admin Actions */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <button
                  type="button"
                  onClick={() => selectSection('locations')}
                  className="rounded-2xl bg-white border border-[#DDE5F0] hover:border-[#0B4DA2] p-4 text-left space-y-1.5 shadow-2xs transition-colors"
                >
                  <MapPin className="w-6 h-6 text-[#0B4DA2]" aria-hidden="true" />
                  <p className="font-display text-sm font-extrabold text-[#182230]">
                    Manage Locations
                  </p>
                  <p className="text-xs text-[#526071]">
                    Add Location, Sub location, Unit &amp; Stage
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => selectSection('training')}
                  className="rounded-2xl bg-white border border-[#DDE5F0] hover:border-[#0B4DA2] p-4 text-left space-y-1.5 shadow-2xs transition-colors"
                >
                  <GraduationCap className="w-6 h-6 text-[#5A4FCF]" aria-hidden="true" />
                  <p className="font-display text-sm font-extrabold text-[#182230]">
                    Upload Training Module
                  </p>
                  <p className="text-xs text-[#526071]">
                    Publish PDFs, posters &amp; safety lessons
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    triggerCsvDownload(
                      `ntpc-barauni-attendance-${todayDateKey}.csv`,
                      buildAttendanceCsv(attendanceRecords)
                    )
                  }
                  className="rounded-2xl bg-white border border-[#DDE5F0] hover:border-[#0FA339] p-4 text-left space-y-1.5 shadow-2xs transition-colors"
                >
                  <Download className="w-6 h-6 text-[#0FA339]" aria-hidden="true" />
                  <p className="font-display text-sm font-extrabold text-[#182230]">
                    Export Attendance CSV
                  </p>
                  <p className="text-xs text-[#526071]">
                    Includes Location, Sub location, Unit &amp; Stage
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    triggerCsvDownload(
                      `ntpc-barauni-safety-reports-${todayDateKey}.csv`,
                      buildSafetyReportsCsv(reports)
                    )
                  }
                  className="rounded-2xl bg-white border border-[#DDE5F0] hover:border-[#F5820D] p-4 text-left space-y-1.5 shadow-2xs transition-colors"
                >
                  <Download className="w-6 h-6 text-[#F5820D]" aria-hidden="true" />
                  <p className="font-display text-sm font-extrabold text-[#182230]">
                    Export Safety Reports CSV
                  </p>
                  <p className="text-xs text-[#526071]">
                    Full safety log &amp; corrective actions
                  </p>
                </button>
              </section>

              {/* Recent Pending Reports & Recently Joined Members */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <section className="rounded-3xl bg-white border border-[#DDE5F0] p-5 space-y-3.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-extrabold text-[#0B3C7D]">
                      Pending Safety Reviews ({metrics.pendingSafetyReports})
                    </h2>
                    <button
                      type="button"
                      onClick={() => selectSection('reports')}
                      className="text-xs font-bold text-[#0B4DA2] hover:underline"
                    >
                      View All
                    </button>
                  </div>
                  {reports.filter((r) => r.status === 'pending').length === 0 ? (
                    <p className="text-xs text-[#526071] py-6 text-center">
                      All submitted safety reports have been reviewed.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#EEF2F8]">
                      {reports
                        .filter((r) => r.status === 'pending')
                        .slice(0, 4)
                        .map((rep) => (
                          <div key={rep.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-bold text-[#0B4DA2]">{rep.category}</span>
                              <span className="font-mono text-[#526071]">
                                {formatDateReadable(rep.dateKey)}
                              </span>
                            </div>
                            <p className="text-sm font-medium text-[#182230] line-clamp-2">
                              {rep.description}
                            </p>
                            <p className="text-xs text-[#526071]">
                              {formatLocationHierarchy(rep)} · {rep.employeeName}
                            </p>
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => onReviewReport(rep.id, 'approved')}
                                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#0FA339] hover:bg-[#0C862E] text-white text-xs font-bold"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => onReviewReport(rep.id, 'follow_up')}
                                className="min-h-[34px] px-3 py-1 rounded-lg bg-[#FFF4E5] border border-[#FDE0B6] text-[#B45309] text-xs font-bold"
                              >
                                Request Follow-up
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </section>

                <section className="rounded-3xl bg-white border border-[#DDE5F0] p-5 space-y-3.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-extrabold text-[#0B3C7D]">
                      Registered Members ({users.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => selectSection('members')}
                      className="text-xs font-bold text-[#0B4DA2] hover:underline"
                    >
                      Manage All
                    </button>
                  </div>
                  <div className="divide-y divide-[#EEF2F8]">
                    {users.slice(0, 5).map((m) => (
                      <div
                        key={m.id}
                        className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#182230] truncate">
                            {m.fullName}{' '}
                            <span className="font-mono text-xs text-[#526071]">
                              ({m.employeeId})
                            </span>
                          </p>
                          <p className="text-xs text-[#526071] truncate">
                            {m.jobTitle} · {m.department}
                          </p>
                          <p className="text-xs font-medium text-[#0B4DA2] truncate mt-0.5">
                            {formatLocationHierarchy({
                              location: m.assignedLocation,
                              subLocation: m.assignedSubLocation,
                              unit: m.assignedUnit,
                              stage: m.assignedStage,
                            })}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                            m.role === 'admin'
                              ? 'bg-[#07254D] text-[#FFC107]'
                              : 'bg-[#EBF3FF] text-[#0B4DA2]'
                          }`}
                        >
                          {m.role === 'admin' ? 'Admin' : 'Member'}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* SECTION 2: LOCATIONS */}
          {section === 'locations' && (
            <AdminLocationsTab
              locations={locations}
              onCreateLocation={async (d) => {
                const res = await onCreateLocation(d);
                if (res.ok) showSuccess(`Added observation location ${d.location} (${d.unit}).`);
                return res;
              }}
              onUpdateLocation={async (id, d) => {
                const res = await onUpdateLocation(id, d);
                if (res.ok) showSuccess(`Updated observation location ${d.location}.`);
                return res;
              }}
              onDeleteLocation={(loc) =>
                setDeleteConfirm({
                  title: `Delete ${loc.location}`,
                  description: `Remove "${formatLocationHierarchy(loc)}" (${loc.code}) permanently from Cloud Firestore?`,
                  confirmLabel: 'Delete Location',
                  onConfirm: () => onDeleteLocation(loc),
                })
              }
            />
          )}

          {/* SECTION 3: SAFETY TRAINING MODULES */}
          {section === 'training' && (
            <AdminTrainingTab
              trainingModules={trainingModules}
              locations={locations}
              onCreateModule={async (d) => {
                const res = await onCreateTrainingModule(d);
                if (res.ok) showSuccess(`Published safety training module "${d.title}".`);
                return res;
              }}
              onUpdateModule={async (id, d) => {
                const res = await onUpdateTrainingModule(id, d);
                if (res.ok) showSuccess(`Updated training module "${d.title}".`);
                return res;
              }}
              onDeleteModule={(mod) =>
                setDeleteConfirm({
                  title: `Delete Training Module`,
                  description: `Permanently delete "${mod.title}" from Safety Library for all members?`,
                  confirmLabel: 'Delete Module',
                  onConfirm: () => onDeleteTrainingModule(mod),
                })
              }
            />
          )}

          {/* SECTION 4: MEMBERS & ALLOTMENTS */}
          {section === 'members' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0B3C7D]">
                    Members, Job Details &amp; Observation Allotments
                  </h2>
                  <p className="text-xs sm:text-sm text-[#526071]">
                    Review member signup details and manage allotted Location, Sub location,
                    Unit, and Stage.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <select
                    aria-label="Filter members by Unit"
                    value={unitFilter}
                    onChange={(e) => setUnitFilter(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl bg-white border border-[#CBD5E1] text-xs font-bold"
                  >
                    <option value="ALL">All Units</option>
                    {allUnits.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter members by Stage"
                    value={stageFilter}
                    onChange={(e) => setStageFilter(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl bg-white border border-[#CBD5E1] text-xs font-bold"
                  >
                    <option value="ALL">All Stages</option>
                    {allStages.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                {filteredMembers.map((member) => {
                  const todayAtt = attendanceRecords.find(
                    (a) =>
                      a.dateKey === todayDateKey &&
                      (a.uid === member.id || a.employeeId === member.employeeId)
                  );
                  const st = getAttendanceStatus(todayAtt);
                  return (
                    <article
                      key={member.id}
                      className="rounded-2xl bg-white border border-[#DDE5F0] p-4 sm:p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-base font-extrabold text-[#182230]">
                            {member.fullName}
                          </h3>
                          <span className="font-mono text-xs font-bold text-[#0B4DA2] bg-[#EBF3FF] px-2 py-0.5 rounded-md">
                            {member.employeeId}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                              member.role === 'admin'
                                ? 'bg-[#07254D] text-[#FFC107]'
                                : 'bg-[#F4F7FB] text-[#334155]'
                            }`}
                          >
                            {member.role === 'admin' ? 'Admin' : 'Safety Member'}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                              st.code === 'on_duty'
                                ? 'bg-[#EAF9EE] text-[#0FA339]'
                                : st.code === 'shift_completed'
                                ? 'bg-[#EBF3FF] text-[#0B4DA2]'
                                : 'bg-[#F4F7FB] text-[#526071]'
                            }`}
                          >
                            {st.label}
                          </span>
                        </div>

                        <p className="text-xs sm:text-sm text-[#334155]">
                          <span className="font-semibold">{member.jobTitle}</span> ·{' '}
                          {member.department} · {member.shiftWindow}
                        </p>

                        <p className="text-xs text-[#0B3C7D] font-semibold flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#0B4DA2] shrink-0" aria-hidden="true" />
                          <span>
                            Allotted:{' '}
                            {formatLocationHierarchy({
                              location: member.assignedLocation,
                              subLocation: member.assignedSubLocation,
                              unit: member.assignedUnit,
                              stage: member.assignedStage,
                            })}
                          </span>
                        </p>

                        <p className="text-xs text-[#526071]">
                          Certification: {member.certificationCode}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditMember(member)}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#EBF3FF] hover:bg-[#DCEBFF] text-[#0B4DA2] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        {member.id !== currentAdmin.id && (
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteConfirm({
                                title: `Remove ${member.fullName}`,
                                description: `Delete ${member.fullName} (${member.employeeId}) and revoke their access?`,
                                confirmLabel: 'Remove Member',
                                onConfirm: () => onDeleteEmployee(member),
                              })
                            }
                            aria-label={`Delete member ${member.fullName}`}
                            className="min-h-[40px] px-3 py-2 rounded-xl bg-[#FDEEEE] hover:bg-[#FADADA] text-[#E52E2E] text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECTION 5: ATTENDANCE LOGS */}
          {section === 'attendance' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0B3C7D]">
                    Shift Attendance Records ({filteredAttendance.length})
                  </h2>
                  <p className="text-xs sm:text-sm text-[#526071]">
                    Verified Check-In/Out photos, foreground GPS fixes, and observation location.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    triggerCsvDownload(
                      `ntpc-barauni-attendance-${todayDateKey}.csv`,
                      buildAttendanceCsv(filteredAttendance)
                    )
                  }
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0FA339] hover:bg-[#0C862E] text-white text-xs font-bold inline-flex items-center gap-2 shrink-0"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Export CSV</span>
                </button>
              </div>

              {filteredAttendance.length === 0 ? (
                <div className="rounded-3xl bg-white border border-[#DDE5F0] p-8 text-center text-sm text-[#526071]">
                  No attendance records found for the selected filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredAttendance.map((rec) => (
                    <article
                      key={rec.id}
                      className="rounded-2xl bg-white border border-[#DDE5F0] p-4 sm:p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-base font-extrabold text-[#182230]">
                            {rec.employeeName}
                          </h3>
                          <span className="font-mono text-xs text-[#526071]">
                            {rec.employeeId}
                          </span>
                          <span className="text-xs font-bold text-[#0B4DA2]">
                            {formatDateReadable(rec.dateKey)}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-[#334155]">
                          {formatLocationHierarchy(rec)}
                        </p>
                        <p className="text-xs font-mono text-[#526071] tabular-nums">
                          IN: {rec.checkIn ? formatTimeShort(rec.checkIn.timestampIso) : '--'} ·
                          OUT: {rec.checkOut ? formatTimeShort(rec.checkOut.timestampIso) : '--'}{' '}
                          · Duration:{' '}
                          {formatShiftDuration(
                            rec.checkIn?.timestampIso,
                            rec.checkOut?.timestampIso
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setInspectedAttendance(rec)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F4F7FB] border border-[#DDE5F0] text-xs font-bold text-[#182230] inline-flex items-center gap-1.5 hover:bg-[#EBF3FF]"
                        >
                          <Camera className="w-3.5 h-3.5 text-[#0B4DA2]" aria-hidden="true" />
                          <span>GPS &amp; Photo</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditAttendance(rec)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#EBF3FF] text-[#0B4DA2] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteConfirm({
                              title: 'Delete Attendance Record',
                              description: `Remove ${rec.employeeName}'s attendance record for ${rec.dateKey}?`,
                              confirmLabel: 'Delete Record',
                              onConfirm: () => onDeleteAttendance(rec),
                            })
                          }
                          aria-label={`Delete attendance record for ${rec.employeeName}`}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FDEEEE] text-[#E52E2E] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SECTION 6: SAFETY REPORTS */}
          {section === 'reports' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0B3C7D]">
                    Safety Reports &amp; Approvals ({filteredReports.length})
                  </h2>
                  <p className="text-xs sm:text-sm text-[#526071]">
                    Review, approve, edit, or export field observations across all plant locations.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter reports by status"
                    value={reportStatusFilter}
                    onChange={(e) =>
                      setReportStatusFilter(
                        e.target.value as 'ALL' | 'pending' | 'approved' | 'follow_up'
                      )
                    }
                    className="min-h-[40px] px-3 rounded-xl bg-white border border-[#CBD5E1] text-xs font-bold"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="pending">Pending Review</option>
                    <option value="approved">Approved</option>
                    <option value="follow_up">Follow-up Requested</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      triggerCsvDownload(
                        `ntpc-barauni-safety-reports-${todayDateKey}.csv`,
                        buildSafetyReportsCsv(filteredReports)
                      )
                    }
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0B4DA2] hover:bg-[#083A7E] text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              {filteredReports.length === 0 ? (
                <div className="rounded-3xl bg-white border border-[#DDE5F0] p-8 text-center text-sm text-[#526071]">
                  No safety reports match the selected status/location filters.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredReports.map((rep) => (
                    <article
                      key={rep.id}
                      className="rounded-2xl bg-white border border-[#DDE5F0] p-4 sm:p-5 shadow-2xs space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#0B4DA2] bg-[#EBF3FF] px-2.5 py-0.5 rounded-md">
                            {rep.category}
                          </span>
                          <span
                            className={`text-xs font-bold px-2.5 py-0.5 rounded-md ${
                              rep.status === 'approved'
                                ? 'bg-[#EAF9EE] text-[#0FA339]'
                                : rep.status === 'follow_up'
                                ? 'bg-[#FDEEEE] text-[#E52E2E]'
                                : 'bg-[#FFF4E5] text-[#B45309]'
                            }`}
                          >
                            {rep.status === 'approved'
                              ? 'Approved'
                              : rep.status === 'follow_up'
                              ? 'Follow-up'
                              : 'Pending'}
                          </span>
                        </div>
                        <span className="font-mono text-xs text-[#526071]">
                          {formatDateReadable(rep.dateKey)} · {formatTimeShort(rep.submittedAtIso)}
                        </span>
                      </div>

                      <p className="text-sm font-medium text-[#182230] leading-relaxed">
                        {rep.description}
                      </p>
                      <p className="text-xs text-[#334155]">
                        <span className="font-bold">Corrective Action:</span> {rep.correctiveAction}
                      </p>
                      <p className="text-xs font-semibold text-[#0B3C7D]">
                        {formatLocationHierarchy(rep)} · Submitted by {rep.employeeName} (
                        {rep.employeeId})
                      </p>

                      <div className="pt-2 border-t border-[#EEF2F8] flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onReviewReport(rep.id, 'approved')}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0FA339] hover:bg-[#0C862E] text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onReviewReport(rep.id, 'follow_up')}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FFF4E5] border border-[#FDE0B6] text-[#B45309] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Follow-up</span>
                        </button>
                        {rep.photoUrl && (
                          <button
                            type="button"
                            onClick={() => setInspectedReportPhoto(rep)}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#F4F7FB] border border-[#DDE5F0] text-[#182230] text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <Camera className="w-3.5 h-3.5 text-[#0B4DA2]" aria-hidden="true" />
                            <span>View Photo</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditReport(rep)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#EBF3FF] text-[#0B4DA2] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteConfirm({
                              title: 'Delete Safety Report',
                              description: `Permanently delete this ${rep.category} report submitted by ${rep.employeeName}?`,
                              confirmLabel: 'Delete Report',
                              onConfirm: () => onDeleteReport(rep),
                            })
                          }
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FDEEEE] text-[#E52E2E] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SECTION 7: AUDIT TRAIL */}
          {section === 'audit' && (
            <div className="rounded-3xl bg-white border border-[#DDE5F0] p-5 space-y-3 shadow-2xs">
              <h2 className="font-display text-lg font-extrabold text-[#0B3C7D]">
                Immutable Operations Audit Log ({auditLog.length})
              </h2>
              {auditLog.length === 0 ? (
                <p className="text-sm text-[#526071] py-6 text-center">No audit events recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#EEF2F8]">
                  {auditLog.slice(0, 60).map((entry) => (
                    <div
                      key={entry.id}
                      className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#182230]">
                          {entry.action}{' '}
                          <span className="font-normal text-[#526071]">· {entry.target}</span>
                        </p>
                        <p className="text-xs text-[#526071] mt-0.5">{entry.detail}</p>
                      </div>
                      <div className="text-xs font-mono text-[#526071] shrink-0 sm:text-right">
                        <p className="font-bold text-[#0B4DA2]">{entry.actorName}</p>
                        <p>{formatTimeShort(entry.timestampIso)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div role="dialog" aria-modal="true" aria-label="Admin navigation" className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-[#07254D] text-white h-full flex flex-col justify-between p-4 shadow-2xl">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-extrabold text-[#FFC107]">
                  HSE ADMIN PANEL
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close admin menu"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectSection(item.id)}
                      className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl flex items-center gap-3 text-sm font-bold ${
                        active ? 'bg-white text-[#07254D]' : 'text-white/85 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="space-y-2 border-t border-white/15 pt-4">
              <button
                type="button"
                onClick={onSwitchToFieldApp}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white/15 text-xs font-bold flex items-center justify-center gap-2"
              >
                <ArrowLeftRight className="w-4 h-4 text-[#FFC107]" aria-hidden="true" />
                <span>Switch to Field App</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#E52E2E] text-white text-xs font-bold flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Member Modal */}
      {editingMember && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-member-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#DDE5F0] max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-[#07254D] text-white px-5 py-4 flex items-center justify-between">
              <h3 id="edit-member-title" className="font-display text-base font-bold">
                Edit Member &amp; Observation Allotment
              </h3>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                aria-label="Close edit member modal"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveMember} className="p-5 overflow-y-auto space-y-3.5" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="em-name" className="block text-xs font-bold">Full Name</label>
                  <input
                    id="em-name"
                    type="text"
                    value={memberForm.fullName}
                    onChange={(e) => setMemberForm((f) => ({ ...f, fullName: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="em-id" className="block text-xs font-bold">Employee ID</label>
                  <input
                    id="em-id"
                    type="text"
                    value={memberForm.employeeId}
                    onChange={(e) =>
                      setMemberForm((f) => ({ ...f, employeeId: e.target.value.toUpperCase() }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] font-mono text-sm uppercase"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="em-title" className="block text-xs font-bold">Job Title</label>
                  <input
                    id="em-title"
                    type="text"
                    value={memberForm.jobTitle}
                    onChange={(e) => setMemberForm((f) => ({ ...f, jobTitle: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="em-dept" className="block text-xs font-bold">Department</label>
                  <input
                    id="em-dept"
                    type="text"
                    value={memberForm.department}
                    onChange={(e) => setMemberForm((f) => ({ ...f, department: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="em-shift" className="block text-xs font-bold">Shift Window</label>
                  <input
                    id="em-shift"
                    type="text"
                    value={memberForm.shiftWindow}
                    onChange={(e) => setMemberForm((f) => ({ ...f, shiftWindow: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="em-role" className="block text-xs font-bold">Access Role</label>
                  <select
                    id="em-role"
                    value={memberForm.role}
                    disabled={editingMember.id === currentAdmin.id}
                    onChange={(e) =>
                      setMemberForm((f) => ({ ...f, role: e.target.value as UserRole }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-sm bg-white disabled:opacity-60"
                  >
                    <option value="steward">Safety Member (Field App)</option>
                    <option value="admin">HSE Administrator (Admin Panel)</option>
                  </select>
                </div>
              </div>

              {locations.length > 0 && (
                <div className="space-y-1">
                  <label htmlFor="em-loc-select" className="block text-xs font-bold text-[#0B3C7D]">
                    Assign Configured Observation Location
                  </label>
                  <select
                    id="em-loc-select"
                    value={memberForm.assignedLocationId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      const matched = locationMap.get(nextId);
                      setMemberForm((f) => ({
                        ...f,
                        assignedLocationId: nextId,
                        assignedLocation: matched ? matched.location : f.assignedLocation,
                        assignedSubLocation: matched ? matched.subLocation : f.assignedSubLocation,
                        assignedUnit: matched ? matched.unit : f.assignedUnit,
                        assignedStage: matched ? matched.stage : f.assignedStage,
                      }));
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B4DA2]/40 bg-[#F8FAFC] text-sm font-semibold"
                  >
                    <option value="unassigned">Custom / Manual Entry</option>
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.location} · {loc.subLocation} · {loc.unit} · {loc.stage}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="em-loc" className="block text-xs font-bold">Location</label>
                  <input
                    id="em-loc"
                    type="text"
                    value={memberForm.assignedLocation}
                    onChange={(e) =>
                      setMemberForm((f) => ({ ...f, assignedLocation: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="em-subloc" className="block text-xs font-bold">Sub Location</label>
                  <input
                    id="em-subloc"
                    type="text"
                    value={memberForm.assignedSubLocation}
                    onChange={(e) =>
                      setMemberForm((f) => ({ ...f, assignedSubLocation: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="em-unit" className="block text-xs font-bold">Unit</label>
                  <input
                    id="em-unit"
                    type="text"
                    value={memberForm.assignedUnit}
                    onChange={(e) => setMemberForm((f) => ({ ...f, assignedUnit: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="em-stage" className="block text-xs font-bold">Stage</label>
                  <input
                    id="em-stage"
                    type="text"
                    value={memberForm.assignedStage}
                    onChange={(e) =>
                      setMemberForm((f) => ({ ...f, assignedStage: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
              </div>

              {memberError && (
                <p role="alert" className="text-xs font-semibold text-[#B42318]">
                  {memberError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="min-h-[42px] px-4 rounded-xl border border-[#CBD5E1] text-sm font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMember}
                  className="min-h-[42px] px-5 rounded-xl bg-[#0B4DA2] text-white text-sm font-bold disabled:opacity-60"
                >
                  {savingMember ? 'Saving...' : 'Save Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Attendance Modal */}
      {editingAttendance && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-att-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white w-full max-w-md rounded-3xl border border-[#DDE5F0] overflow-hidden shadow-2xl">
            <div className="bg-[#07254D] text-white px-5 py-4 flex items-center justify-between">
              <h3 id="edit-att-title" className="font-display text-base font-bold">
                Edit Attendance Record
              </h3>
              <button
                type="button"
                onClick={() => setEditingAttendance(null)}
                aria-label="Close edit attendance modal"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveAttendance} className="p-5 space-y-4">
              <div className="space-y-1">
                <label htmlFor="ea-loc" className="block text-xs font-bold">Observation Location</label>
                <select
                  id="ea-loc"
                  value={attLocationId}
                  onChange={(e) => setAttLocationId(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {formatLocationHierarchy(loc)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ea-status" className="block text-xs font-bold">Shift Status</label>
                <select
                  id="ea-status"
                  value={attStatus}
                  onChange={(e) => setAttStatus(e.target.value as 'on_duty' | 'shift_completed')}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                >
                  <option value="on_duty">On Duty (Clears Check-Out if set)</option>
                  <option value="shift_completed" disabled={!editingAttendance.checkOut}>
                    Shift Completed
                  </option>
                </select>
              </div>
              {attError && <p role="alert" className="text-xs font-semibold text-[#B42318]">{attError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAttendance(null)}
                  className="min-h-[42px] px-4 rounded-xl border border-[#CBD5E1] text-sm font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAtt}
                  className="min-h-[42px] px-5 rounded-xl bg-[#0B4DA2] text-white text-sm font-bold disabled:opacity-60"
                >
                  {savingAtt ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Report Modal */}
      {editingReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-rep-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#DDE5F0] max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="bg-[#07254D] text-white px-5 py-4 flex items-center justify-between">
              <h3 id="edit-rep-title" className="font-display text-base font-bold">
                Edit Safety Report
              </h3>
              <button
                type="button"
                onClick={() => setEditingReport(null)}
                aria-label="Close edit report modal"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveReport} className="p-5 overflow-y-auto space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="er-cat" className="block text-xs font-bold">Category</label>
                  <select
                    id="er-cat"
                    value={reportForm.category}
                    onChange={(e) =>
                      setReportForm((f) => ({ ...f, category: e.target.value as SafetyReportCategory }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                  >
                    {SAFETY_REPORT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="er-status" className="block text-xs font-bold">Review Status</label>
                  <select
                    id="er-status"
                    value={reportForm.status}
                    onChange={(e) =>
                      setReportForm((f) => ({ ...f, status: e.target.value as SafetyReportStatus }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                  >
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="follow_up">Follow-up</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="er-loc" className="block text-xs font-bold">Location</label>
                  <input
                    id="er-loc"
                    type="text"
                    value={reportForm.locationName}
                    onChange={(e) => setReportForm((f) => ({ ...f, locationName: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="er-sub" className="block text-xs font-bold">Sub Location</label>
                  <input
                    id="er-sub"
                    type="text"
                    value={reportForm.subLocation}
                    onChange={(e) => setReportForm((f) => ({ ...f, subLocation: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="er-unit" className="block text-xs font-bold">Unit</label>
                  <input
                    id="er-unit"
                    type="text"
                    value={reportForm.unit}
                    onChange={(e) => setReportForm((f) => ({ ...f, unit: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="er-stage" className="block text-xs font-bold">Stage</label>
                  <input
                    id="er-stage"
                    type="text"
                    value={reportForm.stage}
                    onChange={(e) => setReportForm((f) => ({ ...f, stage: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label htmlFor="er-desc" className="block text-xs font-bold">Description</label>
                <textarea
                  id="er-desc"
                  rows={3}
                  value={reportForm.description}
                  onChange={(e) => setReportForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="er-act" className="block text-xs font-bold">Corrective Action</label>
                <textarea
                  id="er-act"
                  rows={2}
                  value={reportForm.correctiveAction}
                  onChange={(e) =>
                    setReportForm((f) => ({ ...f, correctiveAction: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
                />
              </div>
              {reportEditError && (
                <p role="alert" className="text-xs font-semibold text-[#B42318]">
                  {reportEditError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingReport(null)}
                  className="min-h-[42px] px-4 rounded-xl border border-[#CBD5E1] text-sm font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingReport}
                  className="min-h-[42px] px-5 rounded-xl bg-[#0B4DA2] text-white text-sm font-bold disabled:opacity-60"
                >
                  {savingReport ? 'Saving...' : 'Save Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Attendance GPS & Photo Modal */}
      {inspectedAttendance && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-att-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white w-full max-w-xl rounded-3xl border border-[#DDE5F0] overflow-hidden shadow-2xl max-h-[90vh] flex flex-col">
            <div className="bg-[#07254D] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <h3 id="inspect-att-title" className="font-display text-base font-bold">
                  {inspectedAttendance.employeeName} · {inspectedAttendance.dateKey}
                </h3>
                <p className="text-xs text-[#FFC107]">
                  {formatLocationHierarchy(inspectedAttendance)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedAttendance(null)}
                aria-label="Close attendance inspection"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
              {inspectedAttendance.checkIn && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#0FA339]">
                    Check-In · {formatTimeShort(inspectedAttendance.checkIn.timestampIso)}
                  </p>
                  <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#DDE5F0]">
                    <SafeImage
                      src={inspectedAttendance.checkIn.photoUrl}
                      alt="Check-In photo"
                      className="w-full h-full object-cover"
                      fallbackLabel="Check-In Photo"
                    />
                  </div>
                  <p className="font-mono text-[11px] text-[#334155]">
                    {formatCoord(inspectedAttendance.checkIn.gps.latitude, 'lat')},{' '}
                    {formatCoord(inspectedAttendance.checkIn.gps.longitude, 'lng')} (±
                    {inspectedAttendance.checkIn.gps.accuracyMeters.toFixed(1)} m)
                  </p>
                  {(() => {
                    const prox = evaluateSiteProximity(
                      inspectedAttendance.checkIn.gps,
                      locationMap.get(inspectedAttendance.locationId)
                    );
                    return prox ? <p className="text-[11px] text-[#0FA339]">{prox.summary}</p> : null;
                  })()}
                </div>
              )}
              {inspectedAttendance.checkOut && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#0B4DA2]">
                    Check-Out · {formatTimeShort(inspectedAttendance.checkOut.timestampIso)}
                  </p>
                  <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#DDE5F0]">
                    <SafeImage
                      src={inspectedAttendance.checkOut.photoUrl}
                      alt="Check-Out photo"
                      className="w-full h-full object-cover"
                      fallbackLabel="Check-Out Photo"
                    />
                  </div>
                  <p className="font-mono text-[11px] text-[#334155]">
                    {formatCoord(inspectedAttendance.checkOut.gps.latitude, 'lat')},{' '}
                    {formatCoord(inspectedAttendance.checkOut.gps.longitude, 'lng')} (±
                    {inspectedAttendance.checkOut.gps.accuracyMeters.toFixed(1)} m)
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Report Photo Modal */}
      {inspectedReportPhoto && inspectedReportPhoto.photoUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspect-rep-photo-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white w-full max-w-lg rounded-3xl border border-[#DDE5F0] overflow-hidden shadow-2xl">
            <div className="px-5 py-4 flex items-center justify-between border-b border-[#DDE5F0]">
              <h3 id="inspect-rep-photo-title" className="font-display text-base font-bold">
                {inspectedReportPhoto.category} · {formatLocationHierarchy(inspectedReportPhoto)}
              </h3>
              <button
                type="button"
                onClick={() => setInspectedReportPhoto(null)}
                aria-label="Close report photo"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-[#F4F7FB]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="aspect-[16/10] bg-[#182230]">
              <SafeImage
                src={inspectedReportPhoto.photoUrl}
                alt="Safety report evidence"
                className="w-full h-full object-cover"
                fallbackLabel="Evidence Photo"
              />
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white w-full max-w-md rounded-3xl border border-[#DDE5F0] p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#FDEEEE] text-[#E52E2E] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 id="delete-confirm-title" className="font-display text-base font-extrabold">
                  {deleteConfirm.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#526071] mt-1">
                  {deleteConfirm.description}
                </p>
              </div>
            </div>
            {deleteError && (
              <div
                role="alert"
                className="rounded-xl bg-[#FDEEEE] border border-[#F8D0D0] px-3 py-2 text-xs font-semibold text-[#B42318] flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{deleteError}</span>
              </div>
            )}
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteConfirm(null)}
                className="min-h-[42px] px-4 rounded-xl border border-[#CBD5E1] text-sm font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={runConfirmedDelete}
                className="min-h-[42px] px-5 rounded-xl bg-[#E52E2E] hover:bg-[#C81E1E] text-white text-sm font-bold disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : deleteConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
