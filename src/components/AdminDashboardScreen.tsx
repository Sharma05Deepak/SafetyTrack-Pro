import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Flag,
  History,
  Pencil,
  Plus,
  Printer,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  SAFETY_REPORT_CATEGORIES,
  type AdminMetrics,
  type AttendanceRecord,
  type AuditLogEntry,
  type ProjectSite,
  type SafetyReport,
  type SafetyReportCategory,
  type SafetyReportStatus,
  type UserAccount,
  type UserRole,
} from '../types/safety';
import {
  buildAttendanceCsv,
  buildSafetyReportsCsv,
  computeAdminMetrics,
  evaluateSiteProximity,
  formatCoord,
  formatDateReadable,
  formatShiftDuration,
  formatTimeShort,
  getAttendanceStatus,
  validateNewProjectDraft,
  type NewProjectDraft,
} from '../utils/safetyLogic';
import type {
  EmployeeAssignmentUpdates,
  SafetyReportAdminUpdates,
} from '../services/firestoreService';
import { SafeImage } from './SafeImage';

interface AdminDashboardScreenProps {
  currentAdminId: string;
  metrics: AdminMetrics;
  users: UserAccount[];
  projects: ProjectSite[];
  attendanceRecords: AttendanceRecord[];
  reports: SafetyReport[];
  auditLog: AuditLogEntry[];
  todayDateKey: string;
  onReviewReport: (reportId: string, nextStatus: SafetyReportStatus) => void;
  onUpdateReport: (
    report: SafetyReport,
    updates: SafetyReportAdminUpdates
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteReport: (report: SafetyReport) => Promise<{ ok: boolean; error?: string }>;
  onCreateProject: (draft: NewProjectDraft) => Promise<{ ok: boolean; error?: string }>;
  onUpdateProject: (
    projectId: string,
    draft: NewProjectDraft
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteProject: (project: ProjectSite) => Promise<{ ok: boolean; error?: string }>;
  onUpdateEmployee: (
    targetUser: UserAccount,
    updates: EmployeeAssignmentUpdates
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteEmployee: (targetUser: UserAccount) => Promise<{ ok: boolean; error?: string }>;
  onUpdateAttendance: (
    record: AttendanceRecord,
    updates: {
      projectId: string;
      projectName: string;
      status: 'on_duty' | 'shift_completed';
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteAttendance: (
    record: AttendanceRecord
  ) => Promise<{ ok: boolean; error?: string }>;
}

type AdminTab = 'roster' | 'attendance' | 'reports' | 'projects' | 'audit';

interface DeleteConfirmState {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<{ ok: boolean; error?: string }>;
}

const EMPTY_PROJECT_DRAFT: NewProjectDraft = {
  code: '',
  name: '',
  location: '',
  defaultSiteArea: '',
  leadSupervisor: '',
  referenceLat: '29.7400',
  referenceLng: '-95.0200',
};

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

export function AdminDashboardScreen({
  currentAdminId,
  metrics,
  users,
  projects,
  attendanceRecords,
  reports,
  auditLog,
  todayDateKey,
  onReviewReport,
  onUpdateReport,
  onDeleteReport,
  onCreateProject,
  onUpdateProject,
  onDeleteProject,
  onUpdateEmployee,
  onDeleteEmployee,
  onUpdateAttendance,
  onDeleteAttendance,
}: AdminDashboardScreenProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>(
    projects.length === 0 ? 'projects' : 'roster'
  );
  const [selectedProjectId, setSelectedProjectId] = useState<string>('ALL');

  // Create / Edit Project modal state
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projectDraft, setProjectDraft] = useState<NewProjectDraft>(EMPTY_PROJECT_DRAFT);
  const [projectError, setProjectError] = useState<string | null>(null);
  const [savingProject, setSavingProject] = useState(false);

  // Edit Employee modal state (full options)
  const [editingEmployee, setEditingEmployee] = useState<UserAccount | null>(null);
  const [employeeForm, setEmployeeForm] = useState<EmployeeAssignmentUpdates>({
    fullName: '',
    employeeId: '',
    jobTitle: '',
    certificationCode: '',
    assignedProjectId: 'unassigned',
    assignedSiteArea: '',
    shiftWindow: '',
    role: 'steward',
  });
  const [employeeError, setEmployeeError] = useState<string | null>(null);
  const [savingEmployee, setSavingEmployee] = useState(false);

  // Edit Attendance modal state
  const [editingAttendance, setEditingAttendance] = useState<AttendanceRecord | null>(null);
  const [attendanceProjectId, setAttendanceProjectId] = useState<string>('');
  const [attendanceStatus, setAttendanceStatus] = useState<'on_duty' | 'shift_completed'>(
    'on_duty'
  );
  const [attendanceError, setAttendanceError] = useState<string | null>(null);
  const [savingAttendance, setSavingAttendance] = useState(false);

  // Edit Safety Report modal state
  const [editingReport, setEditingReport] = useState<SafetyReport | null>(null);
  const [reportForm, setReportForm] = useState<{
    category: SafetyReportCategory;
    projectId: string;
    siteArea: string;
    description: string;
    correctiveAction: string;
    status: SafetyReportStatus;
  }>({
    category: 'Site Inspection',
    projectId: '',
    siteArea: '',
    description: '',
    correctiveAction: '',
    status: 'pending',
  });
  const [reportEditError, setReportEditError] = useState<string | null>(null);
  const [savingReportEdit, setSavingReportEdit] = useState(false);

  // Destructive confirmation modal state
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirmState | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [reportStatusFilter, setReportStatusFilter] = useState<
    'pending' | 'approved' | 'follow_up' | 'ALL'
  >('ALL');
  const [inspectedAttendance, setInspectedAttendance] = useState<{
    record: AttendanceRecord;
    project?: ProjectSite;
  } | null>(null);
  const [inspectedReportPhoto, setInspectedReportPhoto] = useState<SafetyReport | null>(
    null
  );
  const [showBriefModal, setShowBriefModal] = useState(false);

  const scopedProjects =
    selectedProjectId === 'ALL'
      ? projects
      : projects.filter((p) => p.id === selectedProjectId);

  const filteredUsers = users.filter(
    (u) => selectedProjectId === 'ALL' || u.assignedProjectId === selectedProjectId
  );

  const scopedAttendance = [...attendanceRecords]
    .filter((a) => selectedProjectId === 'ALL' || a.projectId === selectedProjectId)
    .sort((a, b) => {
      const dateCmp = b.dateKey.localeCompare(a.dateKey);
      if (dateCmp !== 0) return dateCmp;
      return (b.checkIn?.timestampIso ?? '').localeCompare(a.checkIn?.timestampIso ?? '');
    });

  const filteredReports = reports.filter(
    (r) => selectedProjectId === 'ALL' || r.projectId === selectedProjectId
  );

  const scopedMetrics =
    selectedProjectId === 'ALL'
      ? metrics
      : computeAdminMetrics(
          filteredUsers,
          scopedProjects,
          scopedAttendance,
          filteredReports,
          todayDateKey
        );

  const pendingReports = filteredReports.filter((r) => r.status === 'pending');
  const visibleReports =
    reportStatusFilter === 'ALL'
      ? filteredReports
      : filteredReports.filter((r) => r.status === reportStatusFilter);

  // --- Project Modal Handlers ---
  const openCreateProjectModal = () => {
    setEditingProjectId(null);
    setProjectDraft(EMPTY_PROJECT_DRAFT);
    setProjectError(null);
    setShowProjectModal(true);
  };

  const openEditProjectModal = (proj: ProjectSite) => {
    setEditingProjectId(proj.id);
    setProjectDraft({
      code: proj.code,
      name: proj.name,
      location: proj.location,
      defaultSiteArea: proj.defaultSiteArea,
      leadSupervisor: proj.leadSupervisor,
      referenceLat: String(proj.referenceLat),
      referenceLng: String(proj.referenceLng),
    });
    setProjectError(null);
    setShowProjectModal(true);
  };

  const handleProjectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setProjectError(null);
    const check = validateNewProjectDraft(projectDraft);
    if (!check.ok) {
      setProjectError(check.error ?? 'Check project details.');
      return;
    }

    setSavingProject(true);
    const res = editingProjectId
      ? await onUpdateProject(editingProjectId, projectDraft)
      : await onCreateProject(projectDraft);
    setSavingProject(false);
    if (!res.ok) {
      setProjectError(res.error ?? 'Could not save project.');
      return;
    }

    setShowProjectModal(false);
    setEditingProjectId(null);
    setProjectDraft(EMPTY_PROJECT_DRAFT);
    setBannerSuccess(
      editingProjectId
        ? `Updated project ${projectDraft.name.trim()} in Cloud Firestore.`
        : `Created project ${projectDraft.name.trim()} in Cloud Firestore.`
    );
  };

  const promptDeleteProject = (proj: ProjectSite) => {
    setDeleteError(null);
    setDeleteConfirm({
      title: `Delete Project "${proj.name}"?`,
      description: `This permanently removes project ${proj.code} (${proj.location}) from Cloud Firestore. Assigned employees and historical records referencing this site will remain visible for audit.`,
      confirmLabel: 'Delete Project',
      onConfirm: async () => {
        const res = await onDeleteProject(proj);
        if (res.ok) {
          if (selectedProjectId === proj.id) setSelectedProjectId('ALL');
          setBannerSuccess(`Deleted project ${proj.name} (${proj.code}).`);
        }
        return res;
      },
    });
  };

  // --- Employee Modal Handlers ---
  const openEditEmployeeModal = (emp: UserAccount) => {
    setEditingEmployee(emp);
    setEmployeeError(null);
    setEmployeeForm({
      fullName: emp.fullName,
      employeeId: emp.employeeId,
      jobTitle: emp.jobTitle,
      certificationCode: emp.certificationCode,
      assignedProjectId: emp.assignedProjectId || 'unassigned',
      assignedSiteArea: emp.assignedSiteArea,
      shiftWindow: emp.shiftWindow,
      role: emp.role,
    });
  };

  const handleEmployeeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;
    setEmployeeError(null);

    if (employeeForm.fullName.trim().length < 2) {
      setEmployeeError('Full name must be at least 2 characters.');
      return;
    }
    if (employeeForm.employeeId.trim().length < 3) {
      setEmployeeError('Employee ID must be at least 3 characters.');
      return;
    }
    if (employeeForm.jobTitle.trim().length < 2) {
      setEmployeeError('Job title must be at least 2 characters.');
      return;
    }
    if (employeeForm.assignedSiteArea.trim().length < 2) {
      setEmployeeError('Specify the assigned site area.');
      return;
    }
    if (employeeForm.shiftWindow.trim().length < 3) {
      setEmployeeError('Specify the shift window.');
      return;
    }

    setSavingEmployee(true);
    const res = await onUpdateEmployee(editingEmployee, employeeForm);
    setSavingEmployee(false);
    if (!res.ok) {
      setEmployeeError(res.error ?? 'Unable to update employee.');
      return;
    }

    setBannerSuccess(
      `Updated ${employeeForm.fullName.trim()} (${employeeForm.employeeId.toUpperCase()}).`
    );
    setEditingEmployee(null);
  };

  const promptDeleteEmployee = (emp: UserAccount) => {
    setDeleteError(null);
    setDeleteConfirm({
      title: `Remove Employee "${emp.fullName}"?`,
      description: `This permanently deletes ${emp.fullName}'s profile (${emp.employeeId}) and revokes their workspace access in Cloud Firestore.`,
      confirmLabel: 'Delete Employee',
      onConfirm: async () => {
        const res = await onDeleteEmployee(emp);
        if (res.ok) {
          setBannerSuccess(`Removed employee ${emp.fullName} (${emp.employeeId}).`);
        }
        return res;
      },
    });
  };

  // --- Attendance Modal Handlers ---
  const openEditAttendanceModal = (rec: AttendanceRecord) => {
    setEditingAttendance(rec);
    setAttendanceProjectId(rec.projectId);
    setAttendanceStatus(rec.checkOut ? 'shift_completed' : 'on_duty');
    setAttendanceError(null);
  };

  const handleAttendanceEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingAttendance) return;
    setAttendanceError(null);

    const chosenProject = projects.find((p) => p.id === attendanceProjectId);
    const projectName = chosenProject?.name ?? editingAttendance.projectName;

    if (attendanceStatus === 'shift_completed' && !editingAttendance.checkOut) {
      setAttendanceError(
        'Cannot mark shift completed without a Check-OUT punch. Keep status as On Duty until the employee checks OUT.'
      );
      return;
    }

    setSavingAttendance(true);
    const res = await onUpdateAttendance(editingAttendance, {
      projectId: attendanceProjectId || editingAttendance.projectId,
      projectName,
      status: attendanceStatus,
    });
    setSavingAttendance(false);
    if (!res.ok) {
      setAttendanceError(res.error ?? 'Could not update attendance record.');
      return;
    }

    setBannerSuccess(
      `Updated attendance record for ${editingAttendance.employeeName} (${editingAttendance.dateKey}).`
    );
    setEditingAttendance(null);
  };

  const promptDeleteAttendance = (rec: AttendanceRecord) => {
    setDeleteError(null);
    setDeleteConfirm({
      title: `Delete Attendance Record (${rec.dateKey})?`,
      description: `Permanently deletes the attendance record for ${rec.employeeName} (${rec.employeeId}) on ${formatDateReadable(
        rec.dateKey
      )}. The employee will be able to submit a fresh check-in for that date.`,
      confirmLabel: 'Delete Record',
      onConfirm: async () => {
        const res = await onDeleteAttendance(rec);
        if (res.ok) {
          setBannerSuccess(
            `Deleted attendance record for ${rec.employeeName} (${rec.dateKey}).`
          );
        }
        return res;
      },
    });
  };

  // --- Safety Report Edit & Delete Handlers ---
  const openEditReportModal = (rep: SafetyReport) => {
    setEditingReport(rep);
    setReportEditError(null);
    setReportForm({
      category: rep.category,
      projectId: rep.projectId,
      siteArea: rep.siteArea,
      description: rep.description,
      correctiveAction: rep.correctiveAction,
      status: rep.status,
    });
  };

  const handleReportEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingReport) return;
    setReportEditError(null);

    if (reportForm.siteArea.trim().length < 2) {
      setReportEditError('Enter a valid site or work area.');
      return;
    }
    if (reportForm.description.trim().length < 5) {
      setReportEditError('Description must be at least 5 characters.');
      return;
    }
    if (reportForm.correctiveAction.trim().length < 3) {
      setReportEditError('Corrective action must be at least 3 characters.');
      return;
    }

    const proj = projects.find((p) => p.id === reportForm.projectId);
    const projectName = proj?.name ?? editingReport.projectName;

    setSavingReportEdit(true);
    const res = await onUpdateReport(editingReport, {
      category: reportForm.category,
      projectId: reportForm.projectId || editingReport.projectId,
      projectName,
      siteArea: reportForm.siteArea.trim(),
      description: reportForm.description.trim(),
      correctiveAction: reportForm.correctiveAction.trim(),
      status: reportForm.status,
    });
    setSavingReportEdit(false);
    if (!res.ok) {
      setReportEditError(res.error ?? 'Could not update safety report.');
      return;
    }

    setBannerSuccess(
      `Updated ${reportForm.category} report (${projectName}).`
    );
    setEditingReport(null);
  };

  const promptDeleteReport = (rep: SafetyReport) => {
    setDeleteError(null);
    setDeleteConfirm({
      title: `Delete ${rep.category} Report?`,
      description: `Permanently removes this ${rep.category} report submitted by ${rep.employeeName} for ${rep.projectName}. This action cannot be undone.`,
      confirmLabel: 'Delete Report',
      onConfirm: async () => {
        const res = await onDeleteReport(rep);
        if (res.ok) {
          setBannerSuccess(`Deleted ${rep.category} report from ${rep.projectName}.`);
        }
        return res;
      },
    });
  };

  // --- Confirm Delete Execution ---
  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    setDeleting(true);
    setDeleteError(null);
    const res = await deleteConfirm.onConfirm();
    setDeleting(false);
    if (!res.ok) {
      setDeleteError(res.error ?? 'Delete operation failed.');
      return;
    }
    setDeleteConfirm(null);
  };

  const handleExportCsv = () => {
    if (activeTab === 'reports') {
      const csv = buildSafetyReportsCsv(filteredReports);
      triggerCsvDownload(`safetytrack-reports-${todayDateKey}.csv`, csv);
      setBannerSuccess(`Exported ${filteredReports.length} safety reports to CSV.`);
    } else {
      const csv = buildAttendanceCsv(scopedAttendance);
      triggerCsvDownload(`safetytrack-attendance-${todayDateKey}.csv`, csv);
      setBannerSuccess(`Exported ${scopedAttendance.length} attendance records to CSV.`);
    }
  };

  const kpiCards = [
    {
      id: 'kpi-total-employees',
      label: 'Total Employees',
      value: scopedMetrics.totalEmployees,
      note: 'Stewards & HSE Ops',
      tone: 'text-[#1F2421]',
    },
    {
      id: 'kpi-total-projects',
      label: 'Total Projects',
      value: scopedMetrics.totalProjects,
      note: 'Active industrial sites',
      tone: 'text-[#1F2421]',
    },
    {
      id: 'kpi-present-employees',
      label: 'Present Employees',
      value: scopedMetrics.presentEmployees,
      note: 'Checked IN today',
      tone: 'text-[#16834A]',
    },
    {
      id: 'kpi-absent-employees',
      label: 'Absent Employees',
      value: scopedMetrics.absentEmployees,
      note: 'No check-in today',
      tone: scopedMetrics.absentEmployees > 0 ? 'text-[#B42318]' : 'text-[#1F2421]',
    },
    {
      id: 'kpi-on-duty',
      label: 'Currently On Duty',
      value: scopedMetrics.currentlyOnDuty,
      note: 'Active on site now',
      tone: 'text-[#16834A]',
    },
    {
      id: 'kpi-pending-reports',
      label: 'Pending Safety Reports',
      value: scopedMetrics.pendingSafetyReports,
      note: 'Awaiting HSE sign-off',
      tone: scopedMetrics.pendingSafetyReports > 0 ? 'text-[#B45309]' : 'text-[#16834A]',
    },
  ];

  return (
    <div className="space-y-7">
      {/* Header & Project Filter + Export */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#16834A]">
            Multi-Site HSE Administration
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#1F2421] mt-0.5">
            Workforce &amp; Compliance Control
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            id="admin-project-filter"
            aria-label="Project Scope"
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm text-[#1F2421] focus:outline-none focus:bg-white focus:border-[#16834A]"
          >
            <option value="ALL">All Projects ({projects.length})</option>
            {projects.map((proj) => (
              <option key={proj.id} value={proj.id}>
                {proj.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowBriefModal(true)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F4F5F4] hover:bg-[#EAECEB] border border-[#E2E6E3] text-xs font-semibold text-[#1F2421] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-[#16834A]" aria-hidden="true" />
            <span>Shift Brief</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#F4F5F4] hover:bg-[#EAECEB] border border-[#E2E6E3] text-xs font-semibold text-[#1F2421] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#16834A]" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={openCreateProjectModal}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#16834A] hover:bg-[#11693B] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Project</span>
          </button>
        </div>
      </div>

      {bannerSuccess && (
        <div
          role="status"
          className="rounded-2xl bg-[#EDF7F1] border border-[#BFE4CE] px-4 py-3 text-sm text-[#11693B] flex items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{bannerSuccess}</span>
          </span>
          <button
            type="button"
            onClick={() => setBannerSuccess(null)}
            aria-label="Dismiss notification"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-[#DCF2E4]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* 6 Required Admin KPI Metrics */}
      <section aria-label="Operations summary metrics">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {kpiCards.map((card) => (
            <div
              key={card.id}
              data-testid={card.id}
              className="rounded-2xl bg-[#F4F5F4] border border-[#E2E6E3] p-4 flex flex-col justify-between gap-3"
            >
              <p className="text-xs font-medium text-[#525D57] leading-snug">
                {card.label}
              </p>
              <div>
                <p
                  className={`font-mono text-2xl sm:text-3xl font-semibold tabular-nums ${card.tone}`}
                >
                  {card.value}
                </p>
                <p className="text-[11px] text-[#525D57] mt-1">{card.note}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Segmented Tab Bar */}
      <div
        role="tablist"
        aria-label="Admin dashboard views"
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[#F4F5F4] border border-[#E2E6E3]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'projects'}
          onClick={() => setActiveTab('projects')}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
            activeTab === 'projects'
              ? 'bg-white text-[#1F2421] font-semibold shadow-xs'
              : 'text-[#525D57] hover:text-[#1F2421]'
          }`}
        >
          <Building2 className="w-4 h-4" aria-hidden="true" />
          <span>Projects ({projects.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'roster'}
          onClick={() => setActiveTab('roster')}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
            activeTab === 'roster'
              ? 'bg-white text-[#1F2421] font-semibold shadow-xs'
              : 'text-[#525D57] hover:text-[#1F2421]'
          }`}
        >
          <Users className="w-4 h-4" aria-hidden="true" />
          <span>Employees ({filteredUsers.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'attendance'}
          onClick={() => setActiveTab('attendance')}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
            activeTab === 'attendance'
              ? 'bg-white text-[#1F2421] font-semibold shadow-xs'
              : 'text-[#525D57] hover:text-[#1F2421]'
          }`}
        >
          <CalendarClock className="w-4 h-4" aria-hidden="true" />
          <span>Attendance ({scopedAttendance.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'reports'}
          onClick={() => setActiveTab('reports')}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
            activeTab === 'reports'
              ? 'bg-white text-[#1F2421] font-semibold shadow-xs'
              : 'text-[#525D57] hover:text-[#1F2421]'
          }`}
        >
          <ClipboardList className="w-4 h-4" aria-hidden="true" />
          <span>Safety Reports ({filteredReports.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'audit'}
          onClick={() => setActiveTab('audit')}
          className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
            activeTab === 'audit'
              ? 'bg-white text-[#1F2421] font-semibold shadow-xs'
              : 'text-[#525D57] hover:text-[#1F2421]'
          }`}
        >
          <History className="w-4 h-4" aria-hidden="true" />
          <span>Audit Log ({auditLog.length})</span>
        </button>
      </div>

      {/* Tab 1: Projects Directory (Full Create / Edit / Delete) */}
      {activeTab === 'projects' && (
        <section aria-label="Industrial project sites" className="space-y-4">
          {projects.length === 0 ? (
            <div className="rounded-3xl bg-[#F4F5F4] border border-[#E2E6E3] p-10 text-center space-y-4">
              <Building2 className="w-10 h-10 text-[#16834A] mx-auto" aria-hidden="true" />
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-[#1F2421]">
                  No Industrial Projects Added Yet
                </h3>
                <p className="text-sm text-[#525D57] max-w-md mx-auto">
                  Add your first project site with its location, default work area, lead
                  supervisor, and GPS coordinates to start managing field teams.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateProjectModal}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#11693B] text-white text-sm font-semibold"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add First Project</span>
              </button>
            </div>
          ) : (
            <div
              data-testid="admin-projects-grid"
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              {scopedProjects.map((proj) => {
                const assignedCount = users.filter(
                  (u) => u.assignedProjectId === proj.id
                ).length;
                const projReportsCount = reports.filter(
                  (r) => r.projectId === proj.id
                ).length;
                return (
                  <article
                    key={proj.id}
                    className="rounded-3xl bg-[#F4F5F4] border border-[#E2E6E3] p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <p className="font-mono text-xs font-semibold text-[#16834A]">
                        {proj.code}
                      </p>
                      <h3 className="font-display text-base font-bold text-[#1F2421]">
                        {proj.name}
                      </h3>
                      <p className="text-xs text-[#525D57]">{proj.location}</p>
                    </div>

                    <dl className="pt-3 border-t border-[#E2E6E3] space-y-1.5 text-xs">
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#525D57]">Default Zone</dt>
                        <dd className="text-[#1F2421] font-medium text-right truncate">
                          {proj.defaultSiteArea}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#525D57]">Lead Supervisor</dt>
                        <dd className="text-[#1F2421] font-medium text-right">
                          {proj.leadSupervisor}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-[#525D57]">Reference GPS</dt>
                        <dd className="font-mono tabular-nums text-[#525D57] text-right">
                          {formatCoord(proj.referenceLat, 'lat')},{' '}
                          {formatCoord(proj.referenceLng, 'lng')}
                        </dd>
                      </div>
                    </dl>

                    <div className="pt-3 border-t border-[#E2E6E3] space-y-3">
                      <div className="flex items-center justify-between text-xs text-[#525D57]">
                        <span className="font-mono tabular-nums">
                          {assignedCount} employee{assignedCount === 1 ? '' : 's'}
                        </span>
                        <span className="font-mono tabular-nums">
                          {projReportsCount} report{projReportsCount === 1 ? '' : 's'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditProjectModal(proj)}
                          aria-label={`Edit project ${proj.name}`}
                          className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-white hover:bg-[#EAECEB] border border-[#E2E6E3] text-xs font-semibold text-[#1F2421] inline-flex items-center justify-center gap-1.5"
                        >
                          <Pencil className="w-3.5 h-3.5 text-[#16834A]" aria-hidden="true" />
                          <span>Edit Details</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => promptDeleteProject(proj)}
                          aria-label={`Delete project ${proj.name}`}
                          className="min-h-[40px] px-3 py-2 rounded-xl bg-white hover:bg-[#FDF2F2] border border-[#E2E6E3] hover:border-[#F5C6C6] text-xs font-semibold text-[#B42318] inline-flex items-center justify-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Tab 2: Duty Roster & Full Employee Management */}
      {activeTab === 'roster' && (
        <section
          aria-label="Employee duty roster and management"
          className="rounded-3xl bg-[#F4F5F4] border border-[#E2E6E3] overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E2E6E3] text-xs text-[#525D57]">
                  <th className="py-3.5 px-5 font-semibold">Employee</th>
                  <th className="py-3.5 px-4 font-semibold">Project &amp; Zone</th>
                  <th className="py-3.5 px-4 font-semibold">Today&apos;s Status</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Check IN</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Check OUT</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6E3]">
                {filteredUsers.map((emp) => {
                  const rec = attendanceRecords.find(
                    (a) =>
                      (a.uid === emp.id || a.employeeId === emp.employeeId) &&
                      a.dateKey === todayDateKey
                  );
                  const proj = projects.find((p) => p.id === emp.assignedProjectId);
                  const status = getAttendanceStatus(rec);
                  const tone =
                    status.code === 'on_duty'
                      ? 'text-[#16834A]'
                      : status.code === 'shift_completed'
                      ? 'text-[#1F2421]'
                      : 'text-[#B42318]';
                  const isSelf = emp.id === currentAdminId;

                  return (
                    <tr
                      key={emp.id}
                      className="hover:bg-[#EAECEB]/60 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-[#1F2421]">
                          {emp.fullName}
                          {isSelf ? ' (You)' : ''}
                        </p>
                        <p className="text-xs text-[#525D57] font-mono">
                          {emp.employeeId} · {emp.role === 'admin' ? 'Admin' : 'Steward'}
                        </p>
                        <p className="text-xs text-[#525D57]">{emp.jobTitle}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-[#1F2421] font-medium">
                          {proj?.name ?? 'Unassigned'}
                        </p>
                        <p className="text-xs text-[#525D57]">{emp.assignedSiteArea}</p>
                        <p className="text-[11px] text-[#525D57] tabular-nums">
                          {emp.shiftWindow}
                        </p>
                      </td>
                      <td className={`py-3.5 px-4 font-semibold text-xs ${tone}`}>
                        {status.code === 'not_checked_in'
                          ? 'Absent / Not Checked In'
                          : status.label}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#1F2421]">
                        {rec?.checkIn ? formatTimeShort(rec.checkIn.timestampIso) : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-[#525D57]">
                        {rec?.checkOut ? formatTimeShort(rec.checkOut.timestampIso) : '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {rec?.checkIn && (
                            <button
                              type="button"
                              onClick={() =>
                                setInspectedAttendance({ record: rec, project: proj })
                              }
                              aria-label={`Inspect verification photo for ${emp.fullName}`}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-[#EAECEB] border border-[#E2E6E3] text-xs font-semibold text-[#1F2421] inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Camera className="w-3.5 h-3.5 text-[#16834A]" aria-hidden="true" />
                              <span>Photo</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditEmployeeModal(emp)}
                            aria-label={`Edit employee ${emp.fullName}`}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-[#EAECEB] border border-[#E2E6E3] text-xs font-semibold text-[#1F2421] inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Pencil className="w-3.5 h-3.5 text-[#16834A]" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => promptDeleteEmployee(emp)}
                              aria-label={`Delete employee ${emp.fullName}`}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#FDF2F2] border border-[#E2E6E3] hover:border-[#F5C6C6] text-xs font-semibold text-[#B42318] inline-flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Tab 3: All Attendance Records (Inspect / Edit / Delete) */}
      {activeTab === 'attendance' && (
        <section aria-label="Attendance records management" className="space-y-4">
          {scopedAttendance.length === 0 ? (
            <div className="rounded-3xl bg-[#F4F5F4] border border-[#E2E6E3] p-8 text-center space-y-2">
              <CalendarClock
                className="w-8 h-8 text-[#16834A] mx-auto"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-[#1F2421]">
                No attendance records logged yet
              </p>
              <p className="text-xs text-[#525D57]">
                Once employees submit Attendance IN or OUT, every shift record can be
                reviewed, edited, or deleted here.
              </p>
            </div>
          ) : (
            <div className="rounded-3xl bg-[#F4F5F4] border border-[#E2E6E3] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E6E3] text-xs text-[#525D57]">
                      <th className="py-3.5 px-5 font-semibold">Date &amp; Employee</th>
                      <th className="py-3.5 px-4 font-semibold">Project</th>
                      <th className="py-3.5 px-4 font-semibold">IN / OUT</th>
                      <th className="py-3.5 px-4 font-semibold">Duration</th>
                      <th className="py-3.5 px-5 font-semibold text-right">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E6E3]">
                    {scopedAttendance.map((rec) => {
                      const proj = projects.find((p) => p.id === rec.projectId);
                      const status = getAttendanceStatus(rec);
                      return (
                        <tr
                          key={rec.id}
                          className="hover:bg-[#EAECEB]/60 transition-colors"
                        >
                          <td className="py-3.5 px-5">
                            <p className="font-semibold text-[#1F2421]">
                              {formatDateReadable(rec.dateKey)}
                            </p>
                            <p className="text-xs text-[#525D57]">
                              {rec.employeeName}{' '}
                              <span className="font-mono">({rec.employeeId})</span>
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-[#1F2421]">{rec.projectName}</p>
                            <p
                              className={`text-xs font-semibold ${
                                status.code === 'on_duty'
                                  ? 'text-[#16834A]'
                                  : 'text-[#525D57]'
                              }`}
                            >
                              {status.label}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#1F2421]">
                            <p>
                              IN:{' '}
                              {rec.checkIn
                                ? formatTimeShort(rec.checkIn.timestampIso)
                                : '—'}
                            </p>
                            <p className="text-[#525D57]">
                              OUT:{' '}
                              {rec.checkOut
                                ? formatTimeShort(rec.checkOut.timestampIso)
                                : 'Active'}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#1F2421]">
                            {formatShiftDuration(
                              rec.checkIn?.timestampIso,
                              rec.checkOut?.timestampIso
                            )}
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              {rec.checkIn && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setInspectedAttendance({ record: rec, project: proj })
                                  }
                                  aria-label={`Inspect photo for ${rec.employeeName} on ${rec.dateKey}`}
                                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-[#EAECEB] border border-[#E2E6E3] text-xs font-semibold text-[#1F2421] inline-flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <Camera
                                    className="w-3.5 h-3.5 text-[#16834A]"
                                    aria-hidden="true"
                                  />
                                  <span>Photo</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditAttendanceModal(rec)}
                                aria-label={`Edit attendance for ${rec.employeeName} on ${rec.dateKey}`}
                                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white hover:bg-[#EAECEB] border border-[#E2E6E3] text-xs font-semibold text-[#1F2421] inline-flex items-center gap-1.5 whitespace-nowrap"
                              >
                                <Pencil
                                  className="w-3.5 h-3.5 text-[#16834A]"
                                  aria-hidden="true"
                                />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => promptDeleteAttendance(rec)}
                                aria-label={`Delete attendance for ${rec.employeeName} on ${rec.dateKey}`}
                                className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-white hover:bg-[#FDF2F2] border border-[#E2E6E3] hover:border-[#F5C6C6] text-xs font-semibold text-[#B42318] inline-flex items-center justify-center"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Tab 4: Safety Reports Queue (Review / Edit / Delete) */}
      {activeTab === 'reports' && (
        <section aria-label="Safety reports management" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#525D57]">
              Showing {visibleReports.length} of {filteredReports.length} reports in
              project scope
            </p>
            <div className="flex items-center gap-2">
              <label
                htmlFor="admin-report-status-filter"
                className="text-xs font-medium text-[#525D57]"
              >
                Review Status
              </label>
              <select
                id="admin-report-status-filter"
                value={reportStatusFilter}
                onChange={(e) =>
                  setReportStatusFilter(
                    e.target.value as 'pending' | 'approved' | 'follow_up' | 'ALL'
                  )
                }
                className="min-h-[40px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-xs font-medium text-[#1F2421] focus:outline-none focus:bg-white focus:border-[#16834A]"
              >
                <option value="ALL">All Statuses ({filteredReports.length})</option>
                <option value="pending">Pending Review ({pendingReports.length})</option>
                <option value="follow_up">
                  Follow-up (
                  {filteredReports.filter((r) => r.status === 'follow_up').length})
                </option>
                <option value="approved">
                  Approved (
                  {filteredReports.filter((r) => r.status === 'approved').length})
                </option>
              </select>
            </div>
          </div>

          {visibleReports.length === 0 ? (
            <div className="rounded-3xl bg-[#F4F5F4] border border-[#E2E6E3] p-8 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-[#16834A] mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#1F2421]">
                No safety reports in this filter view
              </p>
              <p className="text-xs text-[#525D57]">
                Switch the review status filter above or submit a new safety report.
              </p>
            </div>
          ) : (
            <div className="space-y-4" data-testid="admin-reports-list">
              {visibleReports.map((rep) => (
                <article
                  key={rep.id}
                  className="rounded-3xl bg-[#F4F5F4] border border-[#E2E6E3] p-5 sm:p-6 flex flex-col md:flex-row gap-5 justify-between"
                >
                  <div className="space-y-2.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#525D57]">
                      <span className="font-semibold text-[#16834A]">{rep.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{rep.projectName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{rep.siteArea}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatDateReadable(rep.dateKey)}{' '}
                        {formatTimeShort(rep.submittedAtIso)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          rep.status === 'approved'
                            ? 'text-[#16834A]'
                            : rep.status === 'follow_up'
                            ? 'text-[#B42318]'
                            : 'text-[#B45309]'
                        }`}
                      >
                        {rep.status === 'approved'
                          ? 'Approved'
                          : rep.status === 'follow_up'
                          ? 'Follow-up'
                          : 'Pending Review'}
                      </span>
                    </div>

                    <p className="text-sm font-medium text-[#1F2421] leading-relaxed">
                      {rep.description}
                    </p>

                    <p className="text-xs text-[#525D57]">
                      <span className="font-semibold text-[#1F2421]">
                        Corrective Action:
                      </span>{' '}
                      {rep.correctiveAction}
                    </p>

                    <p className="text-xs text-[#525D57]">
                      Submitted by {rep.employeeName} ({rep.employeeId})
                      {rep.reviewedBy ? ` · Reviewed by ${rep.reviewedBy}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-col justify-between gap-4 md:w-56 shrink-0">
                    {rep.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setInspectedReportPhoto(rep)}
                        aria-label={`Inspect ${rep.category} photo from ${rep.employeeName}`}
                        className="overflow-hidden rounded-2xl border border-[#E2E6E3] aspect-[16/10] group focus-visible:outline-2 focus-visible:outline-[#16834A]"
                      >
                        <SafeImage
                          src={rep.photoUrl}
                          alt={`${rep.category} evidence`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          fallbackLabel="Evidence Photo"
                        />
                      </button>
                    )}

                    <div className="flex flex-col gap-2">
                      {rep.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => onReviewReport(rep.id, 'approved')}
                          className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#16834A] hover:bg-[#11693B] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                          <span>Approve Report</span>
                        </button>
                      )}
                      {rep.status !== 'follow_up' && (
                        <button
                          type="button"
                          onClick={() => onReviewReport(rep.id, 'follow_up')}
                          className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-white hover:bg-[#EAECEB] border border-[#E2E6E3] text-[#1F2421] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Flag className="w-3.5 h-3.5 text-[#B42318]" aria-hidden="true" />
                          <span>Request Follow-up</span>
                        </button>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => openEditReportModal(rep)}
                          aria-label={`Edit ${rep.category} report`}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white hover:bg-[#EAECEB] border border-[#E2E6E3] text-xs font-semibold text-[#1F2421] inline-flex items-center justify-center gap-1.5"
                        >
                          <Pencil
                            className="w-3.5 h-3.5 text-[#16834A]"
                            aria-hidden="true"
                          />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => promptDeleteReport(rep)}
                          aria-label={`Delete ${rep.category} report`}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white hover:bg-[#FDF2F2] border border-[#E2E6E3] hover:border-[#F5C6C6] text-xs font-semibold text-[#B42318] inline-flex items-center justify-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tab 5: Immutable Audit History */}
      {activeTab === 'audit' && (
        <section
          aria-label="Audit history log"
          className="rounded-3xl bg-[#F4F5F4] border border-[#E2E6E3] divide-y divide-[#E2E6E3] overflow-hidden"
        >
          {auditLog.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#525D57]">
              No audit entries recorded yet.
            </div>
          ) : (
            auditLog.map((entry) => (
              <div
                key={entry.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-[#1F2421]">
                    {entry.action}{' '}
                    <span className="font-normal text-[#525D57]">· {entry.target}</span>
                  </p>
                  <p className="text-xs text-[#525D57]">
                    {entry.actorName} ({entry.actorEmployeeId}) — {entry.detail}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#525D57] shrink-0">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="font-mono tabular-nums">
                    {formatTimeShort(entry.timestampIso)}
                  </span>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* Modal 1: Create or Edit Industrial Project */}
      {showProjectModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#E2E6E3] max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3
                  id="project-modal-title"
                  className="font-display text-lg font-bold text-[#1F2421]"
                >
                  {editingProjectId ? 'Edit Project Details' : 'Add Industrial Project'}
                </h3>
                <p className="text-xs text-[#525D57]">
                  {editingProjectId
                    ? 'Modify any site detail, supervisor, default zone, or reference GPS coordinate.'
                    : 'Register a new project site for steward attendance and HSE reporting.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowProjectModal(false)}
                aria-label="Close project dialog"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F4F5F4] text-[#525D57]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleProjectSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="proj-code"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Project Code
                  </label>
                  <input
                    id="proj-code"
                    type="text"
                    placeholder="SITE-01"
                    value={projectDraft.code}
                    onChange={(e) =>
                      setProjectDraft((p) => ({
                        ...p,
                        code: e.target.value.toUpperCase(),
                      }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] font-mono text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label
                    htmlFor="proj-name"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Project Name
                  </label>
                  <input
                    id="proj-name"
                    type="text"
                    placeholder="Industrial Plant Expansion"
                    value={projectDraft.name}
                    onChange={(e) =>
                      setProjectDraft((p) => ({ ...p, name: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="proj-loc"
                  className="block text-xs font-semibold text-[#1F2421]"
                >
                  Location
                </label>
                <input
                  id="proj-loc"
                  type="text"
                  placeholder="City, Region or Facility Address"
                  value={projectDraft.location}
                  onChange={(e) =>
                    setProjectDraft((p) => ({ ...p, location: e.target.value }))
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="proj-area"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Default Site Area
                  </label>
                  <input
                    id="proj-area"
                    type="text"
                    placeholder="Main Gate / Process Deck"
                    value={projectDraft.defaultSiteArea}
                    onChange={(e) =>
                      setProjectDraft((p) => ({ ...p, defaultSiteArea: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="proj-lead"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Lead Supervisor
                  </label>
                  <input
                    id="proj-lead"
                    type="text"
                    placeholder="Supervisor Full Name"
                    value={projectDraft.leadSupervisor}
                    onChange={(e) =>
                      setProjectDraft((p) => ({ ...p, leadSupervisor: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="proj-lat"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Reference Latitude
                  </label>
                  <input
                    id="proj-lat"
                    type="text"
                    value={projectDraft.referenceLat}
                    onChange={(e) =>
                      setProjectDraft((p) => ({ ...p, referenceLat: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] font-mono text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="proj-lng"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Reference Longitude
                  </label>
                  <input
                    id="proj-lng"
                    type="text"
                    value={projectDraft.referenceLng}
                    onChange={(e) =>
                      setProjectDraft((p) => ({ ...p, referenceLng: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] font-mono text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  />
                </div>
              </div>

              {projectError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FDF2F2] border border-[#F5C6C6] px-3.5 py-2.5 text-xs text-[#B42318] flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{projectError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProjectModal(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F4F5F4] hover:bg-[#EAECEB] text-sm font-medium text-[#1F2421]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProject}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#16834A] hover:bg-[#11693B] text-white text-sm font-semibold disabled:opacity-60"
                >
                  {savingProject
                    ? 'Saving...'
                    : editingProjectId
                    ? 'Save Project Changes'
                    : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Edit Employee Details & Assignment */}
      {editingEmployee && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-employee-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#E2E6E3] max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3
                  id="edit-employee-title"
                  className="font-display text-lg font-bold text-[#1F2421]"
                >
                  Edit Employee: {editingEmployee.fullName}
                </h3>
                <p className="text-xs text-[#525D57]">
                  Modify employee credentials, project assignment, work zone, shift, or
                  role.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingEmployee(null)}
                aria-label="Close edit employee dialog"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F4F5F4] text-[#525D57]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleEmployeeSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="emp-fullname"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Full Name
                  </label>
                  <input
                    id="emp-fullname"
                    type="text"
                    value={employeeForm.fullName}
                    onChange={(e) =>
                      setEmployeeForm((f) => ({ ...f, fullName: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="emp-id"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Employee ID
                  </label>
                  <input
                    id="emp-id"
                    type="text"
                    value={employeeForm.employeeId}
                    onChange={(e) =>
                      setEmployeeForm((f) => ({
                        ...f,
                        employeeId: e.target.value.toUpperCase(),
                      }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] font-mono text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="emp-jobtitle"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Job Title
                  </label>
                  <input
                    id="emp-jobtitle"
                    type="text"
                    value={employeeForm.jobTitle}
                    onChange={(e) =>
                      setEmployeeForm((f) => ({ ...f, jobTitle: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="emp-cert"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Certifications
                  </label>
                  <input
                    id="emp-cert"
                    type="text"
                    value={employeeForm.certificationCode}
                    onChange={(e) =>
                      setEmployeeForm((f) => ({
                        ...f,
                        certificationCode: e.target.value,
                      }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="emp-project"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Assigned Project
                  </label>
                  <select
                    id="emp-project"
                    value={employeeForm.assignedProjectId}
                    onChange={(e) => {
                      const nextProj = projects.find((p) => p.id === e.target.value);
                      setEmployeeForm((f) => ({
                        ...f,
                        assignedProjectId: e.target.value,
                        assignedSiteArea:
                          nextProj?.defaultSiteArea ?? f.assignedSiteArea,
                      }));
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  >
                    <option value="unassigned">Unassigned</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="emp-role"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Access Role
                  </label>
                  <select
                    id="emp-role"
                    value={employeeForm.role}
                    disabled={editingEmployee.id === currentAdminId}
                    onChange={(e) =>
                      setEmployeeForm((f) => ({
                        ...f,
                        role: e.target.value as UserRole,
                      }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none disabled:opacity-60"
                  >
                    <option value="steward">Field Steward</option>
                    <option value="admin">HSE Admin</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="emp-area"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Assigned Site Area
                  </label>
                  <input
                    id="emp-area"
                    type="text"
                    value={employeeForm.assignedSiteArea}
                    onChange={(e) =>
                      setEmployeeForm((f) => ({ ...f, assignedSiteArea: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="emp-shift"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Shift Window
                  </label>
                  <input
                    id="emp-shift"
                    type="text"
                    value={employeeForm.shiftWindow}
                    onChange={(e) =>
                      setEmployeeForm((f) => ({ ...f, shiftWindow: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  />
                </div>
              </div>

              {employeeError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FDF2F2] border border-[#F5C6C6] px-3.5 py-2.5 text-xs text-[#B42318] flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{employeeError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingEmployee(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F4F5F4] hover:bg-[#EAECEB] text-sm font-medium text-[#1F2421]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEmployee}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#16834A] hover:bg-[#11693B] text-white text-sm font-semibold disabled:opacity-60"
                >
                  {savingEmployee ? 'Saving...' : 'Save Employee Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Edit Attendance Record */}
      {editingAttendance && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-attendance-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[#E2E6E3] max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3
                  id="edit-attendance-title"
                  className="font-display text-lg font-bold text-[#1F2421]"
                >
                  Edit Attendance Record
                </h3>
                <p className="text-xs text-[#525D57]">
                  {editingAttendance.employeeName} ·{' '}
                  {formatDateReadable(editingAttendance.dateKey)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingAttendance(null)}
                aria-label="Close edit attendance dialog"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F4F5F4] text-[#525D57]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleAttendanceEditSubmit} className="space-y-4" noValidate>
              <div className="space-y-1">
                <label
                  htmlFor="att-edit-proj"
                  className="block text-xs font-semibold text-[#1F2421]"
                >
                  Project Site
                </label>
                <select
                  id="att-edit-proj"
                  value={attendanceProjectId}
                  onChange={(e) => setAttendanceProjectId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code})
                    </option>
                  ))}
                  {!projects.some((p) => p.id === attendanceProjectId) && (
                    <option value={attendanceProjectId}>
                      {editingAttendance.projectName}
                    </option>
                  )}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="att-edit-status"
                  className="block text-xs font-semibold text-[#1F2421]"
                >
                  Shift Status
                </label>
                <select
                  id="att-edit-status"
                  value={attendanceStatus}
                  onChange={(e) =>
                    setAttendanceStatus(e.target.value as 'on_duty' | 'shift_completed')
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                >
                  <option value="on_duty">Currently On Duty</option>
                  <option value="shift_completed" disabled={!editingAttendance.checkOut}>
                    Shift Completed
                  </option>
                </select>
                {editingAttendance.checkOut && attendanceStatus === 'on_duty' && (
                  <p className="text-xs text-[#B45309] pt-1">
                    Reopening this shift back to On Duty will clear the previous Check-OUT
                    punch so the employee can check out again.
                  </p>
                )}
              </div>

              {attendanceError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FDF2F2] border border-[#F5C6C6] px-3.5 py-2.5 text-xs text-[#B42318] flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{attendanceError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAttendance(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F4F5F4] hover:bg-[#EAECEB] text-sm font-medium text-[#1F2421]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAttendance}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#16834A] hover:bg-[#11693B] text-white text-sm font-semibold disabled:opacity-60"
                >
                  {savingAttendance ? 'Saving...' : 'Save Attendance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 4: Edit Safety Report */}
      {editingReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-report-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#E2E6E3] max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3
                  id="edit-report-title"
                  className="font-display text-lg font-bold text-[#1F2421]"
                >
                  Edit Safety Report
                </h3>
                <p className="text-xs text-[#525D57]">
                  Submitted by {editingReport.employeeName} ({editingReport.employeeId})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingReport(null)}
                aria-label="Close edit safety report dialog"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F4F5F4] text-[#525D57]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleReportEditSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="rep-edit-cat"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Category
                  </label>
                  <select
                    id="rep-edit-cat"
                    value={reportForm.category}
                    onChange={(e) =>
                      setReportForm((f) => ({
                        ...f,
                        category: e.target.value as SafetyReportCategory,
                      }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  >
                    {SAFETY_REPORT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="rep-edit-status"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Review Status
                  </label>
                  <select
                    id="rep-edit-status"
                    value={reportForm.status}
                    onChange={(e) =>
                      setReportForm((f) => ({
                        ...f,
                        status: e.target.value as SafetyReportStatus,
                      }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  >
                    <option value="pending">Pending Review</option>
                    <option value="approved">Approved</option>
                    <option value="follow_up">Follow-up Required</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="rep-edit-proj"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Project
                  </label>
                  <select
                    id="rep-edit-proj"
                    value={reportForm.projectId}
                    onChange={(e) =>
                      setReportForm((f) => ({ ...f, projectId: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.code})
                      </option>
                    ))}
                    {!projects.some((p) => p.id === reportForm.projectId) && (
                      <option value={reportForm.projectId}>
                        {editingReport.projectName}
                      </option>
                    )}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="rep-edit-site"
                    className="block text-xs font-semibold text-[#1F2421]"
                  >
                    Site / Zone
                  </label>
                  <input
                    id="rep-edit-site"
                    type="text"
                    value={reportForm.siteArea}
                    onChange={(e) =>
                      setReportForm((f) => ({ ...f, siteArea: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="rep-edit-desc"
                  className="block text-xs font-semibold text-[#1F2421]"
                >
                  Description
                </label>
                <textarea
                  id="rep-edit-desc"
                  rows={3}
                  value={reportForm.description}
                  onChange={(e) =>
                    setReportForm((f) => ({ ...f, description: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none resize-y"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="rep-edit-action"
                  className="block text-xs font-semibold text-[#1F2421]"
                >
                  Corrective Action
                </label>
                <textarea
                  id="rep-edit-action"
                  rows={2}
                  value={reportForm.correctiveAction}
                  onChange={(e) =>
                    setReportForm((f) => ({ ...f, correctiveAction: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F4F5F4] border border-[#E2E6E3] text-sm focus:bg-white focus:border-[#16834A] focus:outline-none resize-y"
                />
              </div>

              {reportEditError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FDF2F2] border border-[#F5C6C6] px-3.5 py-2.5 text-xs text-[#B42318] flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{reportEditError}</span>
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingReport(null)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F4F5F4] hover:bg-[#EAECEB] text-sm font-medium text-[#1F2421]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingReportEdit}
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-[#16834A] hover:bg-[#11693B] text-white text-sm font-semibold disabled:opacity-60"
                >
                  {savingReportEdit ? 'Saving...' : 'Save Report Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 5: Destructive Delete Confirmation */}
      {deleteConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[#E2E6E3] p-6 space-y-5">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#FDF2F2] text-[#B42318] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h3
                  id="delete-confirm-title"
                  className="font-display text-base font-bold text-[#1F2421]"
                >
                  {deleteConfirm.title}
                </h3>
                <p className="text-xs text-[#525D57] leading-relaxed">
                  {deleteConfirm.description}
                </p>
              </div>
            </div>

            {deleteError && (
              <div
                role="alert"
                className="rounded-xl bg-[#FDF2F2] border border-[#F5C6C6] px-3.5 py-2.5 text-xs text-[#B42318] flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteConfirm(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F4F5F4] hover:bg-[#EAECEB] text-sm font-medium text-[#1F2421]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={executeConfirmedDelete}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#B42318] hover:bg-[#912018] text-white text-sm font-semibold disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : deleteConfirm.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 6: Attendance Photo & GPS Verification */}
      {inspectedAttendance && inspectedAttendance.record.checkIn && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-photo-verify-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white w-full max-w-lg rounded-3xl border border-[#E2E6E3] overflow-hidden">
            <div className="p-4 sm:p-5 flex items-center justify-between border-b border-[#E2E6E3]">
              <div>
                <h3
                  id="admin-photo-verify-title"
                  className="font-display text-base font-bold text-[#1F2421]"
                >
                  {inspectedAttendance.record.employeeName} (
                  {inspectedAttendance.record.employeeId})
                </h3>
                <p className="text-xs text-[#525D57]">
                  {inspectedAttendance.record.projectName} ·{' '}
                  {formatDateReadable(inspectedAttendance.record.dateKey)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedAttendance(null)}
                aria-label="Close attendance verification modal"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F4F5F4] text-[#525D57]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#16834A]">
                  Attendance IN ·{' '}
                  {formatTimeShort(inspectedAttendance.record.checkIn.timestampIso)}
                </p>
                <div className="overflow-hidden rounded-2xl border border-[#E2E6E3] aspect-[4/3] bg-[#1F2421]">
                  <SafeImage
                    src={inspectedAttendance.record.checkIn.photoUrl}
                    alt={`Check-in photo for ${inspectedAttendance.record.employeeName}`}
                    className="w-full h-full object-cover"
                    fallbackLabel="IN Verification Photo"
                  />
                </div>
                <p className="text-xs font-mono text-[#525D57] tabular-nums">
                  {formatCoord(
                    inspectedAttendance.record.checkIn.gps.latitude,
                    'lat'
                  )}
                  ,{' '}
                  {formatCoord(
                    inspectedAttendance.record.checkIn.gps.longitude,
                    'lng'
                  )}{' '}
                  (±
                  {inspectedAttendance.record.checkIn.gps.accuracyMeters.toFixed(1)} m)
                </p>
                {(() => {
                  const prox = evaluateSiteProximity(
                    inspectedAttendance.record.checkIn!.gps,
                    inspectedAttendance.project
                  );
                  return prox ? (
                    <p
                      className={`text-xs font-medium ${
                        prox.withinPerimeter ? 'text-[#11693B]' : 'text-[#9A5B13]'
                      }`}
                    >
                      {prox.summary}
                    </p>
                  ) : null;
                })()}
              </div>

              {inspectedAttendance.record.checkOut && (
                <div className="pt-4 border-t border-[#E2E6E3] space-y-2">
                  <p className="text-xs font-semibold text-[#1F2421]">
                    Attendance OUT ·{' '}
                    {formatTimeShort(inspectedAttendance.record.checkOut.timestampIso)}
                  </p>
                  <div className="overflow-hidden rounded-2xl border border-[#E2E6E3] aspect-[4/3] bg-[#1F2421]">
                    <SafeImage
                      src={inspectedAttendance.record.checkOut.photoUrl}
                      alt={`Check-out photo for ${inspectedAttendance.record.employeeName}`}
                      className="w-full h-full object-cover"
                      fallbackLabel="OUT Verification Photo"
                    />
                  </div>
                  <p className="text-xs font-mono text-[#525D57] tabular-nums">
                    {formatCoord(
                      inspectedAttendance.record.checkOut.gps.latitude,
                      'lat'
                    )}
                    ,{' '}
                    {formatCoord(
                      inspectedAttendance.record.checkOut.gps.longitude,
                      'lng'
                    )}{' '}
                    (±
                    {inspectedAttendance.record.checkOut.gps.accuracyMeters.toFixed(1)} m)
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal 7: Safety Report Evidence Lightbox */}
      {inspectedReportPhoto && inspectedReportPhoto.photoUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-report-photo-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white w-full max-w-lg rounded-3xl border border-[#E2E6E3] overflow-hidden">
            <div className="p-4 sm:p-5 flex items-center justify-between border-b border-[#E2E6E3]">
              <div>
                <h3
                  id="admin-report-photo-title"
                  className="font-display text-base font-bold text-[#1F2421]"
                >
                  {inspectedReportPhoto.category} · {inspectedReportPhoto.projectName}
                </h3>
                <p className="text-xs text-[#525D57]">
                  {inspectedReportPhoto.siteArea} · {inspectedReportPhoto.employeeName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedReportPhoto(null)}
                aria-label="Close evidence photo lightbox"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F4F5F4] text-[#525D57]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="aspect-[16/10] bg-[#1F2421]">
              <SafeImage
                src={inspectedReportPhoto.photoUrl}
                alt={`${inspectedReportPhoto.category} site evidence`}
                className="w-full h-full object-cover"
                fallbackLabel="Evidence Photo"
              />
            </div>
            <div className="p-4 sm:p-5 space-y-2 text-xs text-[#525D57]">
              <p className="text-sm text-[#1F2421]">{inspectedReportPhoto.description}</p>
              <p>
                <span className="font-semibold text-[#1F2421]">Corrective Action:</span>{' '}
                {inspectedReportPhoto.correctiveAction}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Modal 8: Printable Shift Compliance Brief */}
      {showBriefModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="shift-brief-title"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl border border-[#E2E6E3] max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E6E3] pb-4">
              <div>
                <p className="text-xs font-semibold text-[#16834A]">
                  SafetyTrack Pro · Daily HSE Shift Brief
                </p>
                <h3
                  id="shift-brief-title"
                  className="font-display text-lg font-bold text-[#1F2421] mt-0.5"
                >
                  {formatDateReadable(todayDateKey)} —{' '}
                  {selectedProjectId === 'ALL'
                    ? 'All Active Projects'
                    : projects.find((p) => p.id === selectedProjectId)?.name ?? 'Project'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBriefModal(false)}
                aria-label="Close shift brief"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-[#F4F5F4] text-[#525D57]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl bg-[#F4F5F4] p-3">
                <p className="text-[11px] text-[#525D57]">Present / Total</p>
                <p className="font-mono text-lg font-semibold text-[#16834A] tabular-nums mt-0.5">
                  {scopedMetrics.presentEmployees}/{scopedMetrics.totalEmployees}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F4F5F4] p-3">
                <p className="text-[11px] text-[#525D57]">On Duty Now</p>
                <p className="font-mono text-lg font-semibold text-[#1F2421] tabular-nums mt-0.5">
                  {scopedMetrics.currentlyOnDuty}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F4F5F4] p-3">
                <p className="text-[11px] text-[#525D57]">Pending Reports</p>
                <p className="font-mono text-lg font-semibold text-[#B45309] tabular-nums mt-0.5">
                  {scopedMetrics.pendingSafetyReports}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-[#1F2421]">
                Crew Attendance Summary ({filteredUsers.length} Personnel)
              </h4>
              <div className="rounded-2xl border border-[#E2E6E3] divide-y divide-[#E2E6E3] text-xs">
                {filteredUsers.map((emp) => {
                  const rec = attendanceRecords.find(
                    (a) =>
                      (a.uid === emp.id || a.employeeId === emp.employeeId) &&
                      a.dateKey === todayDateKey
                  );
                  const status = getAttendanceStatus(rec);
                  return (
                    <div
                      key={emp.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <span className="font-medium text-[#1F2421]">
                        {emp.fullName}{' '}
                        <span className="font-mono text-[#525D57]">
                          ({emp.employeeId})
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-[#525D57]">
                        {rec?.checkIn
                          ? `IN ${formatTimeShort(rec.checkIn.timestampIso)}${
                              rec.checkOut
                                ? ` · OUT ${formatTimeShort(rec.checkOut.timestampIso)}`
                                : ''
                            }`
                          : status.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-[#E2E6E3]">
              <button
                type="button"
                onClick={() => setShowBriefModal(false)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#F4F5F4] hover:bg-[#EAECEB] text-sm font-medium text-[#1F2421]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#16834A] hover:bg-[#11693B] text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Print Shift Brief</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
