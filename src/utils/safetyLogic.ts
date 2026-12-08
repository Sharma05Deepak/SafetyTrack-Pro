import {
  SAFETY_REPORT_CATEGORIES,
  type AdminMetrics,
  type AppScreen,
  type AttendanceRecord,
  type GpsFix,
  type ProjectSite,
  type SafetyReport,
  type SafetyReportCategory,
  type SafetyReportDraft,
  type UserAccount,
  type UserRole,
} from '../types/safety';

export interface ValidationResult {
  ok: boolean;
  error?: string;
}

export function authenticateDemoUser(
  employeeIdInput: string,
  passwordInput: string,
  users: UserAccount[]
): { ok: true; user: UserAccount } | { ok: false; error: string } {
  const normalizedId = employeeIdInput.trim().toUpperCase();
  const password = passwordInput.trim();

  if (!normalizedId) {
    return { ok: false, error: 'Enter your Employee ID to continue.' };
  }
  if (!password) {
    return { ok: false, error: 'Enter your password to continue.' };
  }

  const matched = users.find((u) => u.employeeId.toUpperCase() === normalizedId);
  if (!matched || matched.password !== password) {
    return {
      ok: false,
      error: 'Invalid Employee ID or password. Use a demo account listed below.',
    };
  }

  return { ok: true, user: matched };
}

export function canAccessScreen(role: UserRole, screen: AppScreen): boolean {
  if (screen === 'admin') {
    return role === 'admin';
  }
  return true;
}

export function getTodayAttendanceForEmployee(
  records: AttendanceRecord[],
  employeeId: string,
  todayDateKey: string,
  uid?: string
): AttendanceRecord | undefined {
  return records.find(
    (rec) =>
      rec.dateKey === todayDateKey &&
      (uid && rec.uid ? rec.uid === uid : rec.employeeId === employeeId)
  );
}

export type AttendanceStatusCode = 'not_checked_in' | 'on_duty' | 'shift_completed';

export function getAttendanceStatus(record?: AttendanceRecord): {
  code: AttendanceStatusCode;
  label: string;
  detail: string;
} {
  if (!record || !record.checkIn) {
    return {
      code: 'not_checked_in',
      label: 'Not Checked In',
      detail: 'Capture a live photo and submit Attendance IN to start your shift.',
    };
  }
  if (record.checkIn && !record.checkOut) {
    return {
      code: 'on_duty',
      label: 'On Duty',
      detail: `Checked IN at ${formatTimeShort(record.checkIn.timestampIso)}`,
    };
  }
  return {
    code: 'shift_completed',
    label: 'Shift Completed',
    detail: `IN ${formatTimeShort(record.checkIn.timestampIso)} · OUT ${formatTimeShort(
      record.checkOut!.timestampIso
    )}`,
  };
}

export function validateAttendanceSubmission(
  action: 'IN' | 'OUT',
  todayRecord: AttendanceRecord | undefined,
  photoUrl: string | null | undefined,
  gpsFix: GpsFix | null | undefined
): ValidationResult {
  if (action === 'IN') {
    if (todayRecord?.checkIn) {
      return {
        ok: false,
        error: 'Duplicate Attendance IN blocked: you have already checked IN for today.',
      };
    }
  } else {
    if (!todayRecord?.checkIn) {
      return {
        ok: false,
        error: 'Invalid Attendance OUT blocked: you must submit Attendance IN first.',
      };
    }
    if (todayRecord.checkOut) {
      return {
        ok: false,
        error: 'Duplicate Attendance OUT blocked: your shift has already been closed today.',
      };
    }
  }

  if (!photoUrl || !photoUrl.trim()) {
    return {
      ok: false,
      error: `Capture a live camera photo before submitting Attendance ${action}.`,
    };
  }

  if (!gpsFix) {
    return {
      ok: false,
      error: `Foreground GPS fix is required to validate Attendance ${action}.`,
    };
  }

  if (
    !Number.isFinite(gpsFix.latitude) ||
    !Number.isFinite(gpsFix.longitude) ||
    Math.abs(gpsFix.latitude) > 90 ||
    Math.abs(gpsFix.longitude) > 180
  ) {
    return {
      ok: false,
      error: 'Captured GPS coordinates are invalid. Retry foreground location capture.',
    };
  }

  if (!Number.isFinite(gpsFix.accuracyMeters) || gpsFix.accuracyMeters <= 0) {
    return {
      ok: false,
      error: 'GPS accuracy reading is unavailable. Retry location capture.',
    };
  }

  return { ok: true };
}

export function validateSafetyReportDraft(draft: SafetyReportDraft): ValidationResult {
  if (
    !draft.category ||
    !SAFETY_REPORT_CATEGORIES.includes(draft.category as SafetyReportCategory)
  ) {
    return { ok: false, error: 'Select a valid Daily Safety Report category.' };
  }
  if (!draft.projectId.trim()) {
    return { ok: false, error: 'Select a project for this safety report.' };
  }
  if (!draft.siteArea.trim()) {
    return { ok: false, error: 'Specify the site or work zone location.' };
  }
  if (draft.description.trim().length < 10) {
    return {
      ok: false,
      error: 'Provide a clear observation or activity description (at least 10 characters).',
    };
  }
  if (draft.correctiveAction.trim().length < 5) {
    return {
      ok: false,
      error: 'Enter the corrective or preventive action taken (at least 5 characters).',
    };
  }
  return { ok: true };
}

export function computeAdminMetrics(
  users: UserAccount[],
  projects: ProjectSite[],
  attendanceRecords: AttendanceRecord[],
  reports: SafetyReport[],
  todayDateKey: string
): AdminMetrics {
  const totalEmployees = users.length;
  const totalProjects = projects.length;

  const todayRecords = attendanceRecords.filter((r) => r.dateKey === todayDateKey);
  const presentIds = new Set(
    todayRecords.filter((r) => Boolean(r.checkIn)).map((r) => r.employeeId)
  );
  const onDutyIds = new Set(
    todayRecords
      .filter((r) => Boolean(r.checkIn) && !r.checkOut)
      .map((r) => r.employeeId)
  );

  const presentEmployees = presentIds.size;
  const absentEmployees = Math.max(0, totalEmployees - presentEmployees);
  const currentlyOnDuty = onDutyIds.size;
  const pendingSafetyReports = reports.filter((r) => r.status === 'pending').length;

  return {
    totalEmployees,
    totalProjects,
    presentEmployees,
    absentEmployees,
    currentlyOnDuty,
    pendingSafetyReports,
  };
}

export function formatTimeShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function formatDateReadable(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShiftDuration(inIso?: string, outIso?: string): string {
  if (!inIso || !outIso) return 'In progress';
  const start = new Date(inIso).getTime();
  const end = new Date(outIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return '--';
  const totalMinutes = Math.round((end - start) / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

export function formatCoord(value: number, axis: 'lat' | 'lng'): string {
  const dir = axis === 'lat' ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
  return `${Math.abs(value).toFixed(5)}° ${dir}`;
}

export interface NewProjectDraft {
  code: string;
  name: string;
  location: string;
  defaultSiteArea: string;
  leadSupervisor: string;
  referenceLat: string;
  referenceLng: string;
}

export function validateNewProjectDraft(draft: NewProjectDraft): ValidationResult {
  const code = draft.code.trim().toUpperCase();
  if (!/^[A-Z0-9-]{2,24}$/.test(code)) {
    return {
      ok: false,
      error: 'Project code must be 2–24 uppercase letters, numbers, or hyphens (e.g. GULF-07).',
    };
  }
  if (draft.name.trim().length < 2 || draft.name.trim().length > 120) {
    return { ok: false, error: 'Project name must be between 2 and 120 characters.' };
  }
  if (draft.location.trim().length < 2 || draft.location.trim().length > 160) {
    return { ok: false, error: 'Project location is required.' };
  }
  if (draft.defaultSiteArea.trim().length < 2 || draft.defaultSiteArea.trim().length > 120) {
    return { ok: false, error: 'Default site area / work zone is required.' };
  }
  if (draft.leadSupervisor.trim().length < 2 || draft.leadSupervisor.trim().length > 100) {
    return { ok: false, error: 'Lead HSE supervisor name is required.' };
  }
  const lat = Number(draft.referenceLat);
  const lng = Number(draft.referenceLng);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    return { ok: false, error: 'Reference latitude must be between -90 and 90.' };
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    return { ok: false, error: 'Reference longitude must be between -180 and 180.' };
  }
  return { ok: true };
}

export interface ProfileUpdateDraft {
  fullName: string;
  jobTitle: string;
  certificationCode: string;
  phone: string;
}

export function validateProfileUpdateDraft(draft: ProfileUpdateDraft): ValidationResult {
  if (draft.fullName.trim().length < 2 || draft.fullName.trim().length > 100) {
    return { ok: false, error: 'Full name must be between 2 and 100 characters.' };
  }
  if (draft.jobTitle.trim().length < 2 || draft.jobTitle.trim().length > 100) {
    return { ok: false, error: 'Job title must be between 2 and 100 characters.' };
  }
  if (draft.certificationCode.trim().length < 2 || draft.certificationCode.trim().length > 120) {
    return { ok: false, error: 'Certification summary must be between 2 and 120 characters.' };
  }
  if (draft.phone.trim().length < 3 || draft.phone.trim().length > 40) {
    return { ok: false, error: 'Phone contact must be between 3 and 40 characters.' };
  }
  return { ok: true };
}

function escapeCsvCell(raw: string | number | undefined | null): string {
  const str = String(raw ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildAttendanceCsv(records: AttendanceRecord[]): string {
  const header = [
    'Date',
    'Employee ID',
    'Employee Name',
    'Project',
    'Check IN',
    'IN Lat',
    'IN Lng',
    'IN Accuracy (m)',
    'Check OUT',
    'OUT Lat',
    'OUT Lng',
    'Duration',
  ];
  const rows = records.map((r) => [
    r.dateKey,
    r.employeeId,
    r.employeeName,
    r.projectName,
    r.checkIn ? formatTimeShort(r.checkIn.timestampIso) : '',
    r.checkIn ? r.checkIn.gps.latitude.toFixed(5) : '',
    r.checkIn ? r.checkIn.gps.longitude.toFixed(5) : '',
    r.checkIn ? r.checkIn.gps.accuracyMeters.toFixed(1) : '',
    r.checkOut ? formatTimeShort(r.checkOut.timestampIso) : '',
    r.checkOut ? r.checkOut.gps.latitude.toFixed(5) : '',
    r.checkOut ? r.checkOut.gps.longitude.toFixed(5) : '',
    formatShiftDuration(r.checkIn?.timestampIso, r.checkOut?.timestampIso),
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function buildSafetyReportsCsv(reports: SafetyReport[]): string {
  const header = [
    'Date',
    'Employee ID',
    'Employee Name',
    'Category',
    'Project',
    'Site Area',
    'Status',
    'Description',
    'Corrective Action',
    'Reviewed By',
  ];
  const rows = reports.map((r) => [
    r.dateKey,
    r.employeeId,
    r.employeeName,
    r.category,
    r.projectName,
    r.siteArea,
    r.status,
    r.description,
    r.correctiveAction,
    r.reviewedBy ?? '',
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export interface SiteProximityResult {
  distanceMeters: number;
  distanceLabel: string;
  withinPerimeter: boolean;
  summary: string;
}

export function evaluateSiteProximity(
  gps: Pick<GpsFix, 'latitude' | 'longitude'>,
  project: Pick<ProjectSite, 'name' | 'referenceLat' | 'referenceLng'> | undefined,
  perimeterMeters = 500
): SiteProximityResult | null {
  if (!project) return null;
  const distanceMeters = calculateDistanceMeters(
    gps.latitude,
    gps.longitude,
    project.referenceLat,
    project.referenceLng
  );
  const distanceLabel =
    distanceMeters >= 1000
      ? `${(distanceMeters / 1000).toFixed(2)} km`
      : `${distanceMeters} m`;
  const withinPerimeter = distanceMeters <= perimeterMeters;
  return {
    distanceMeters,
    distanceLabel,
    withinPerimeter,
    summary: withinPerimeter
      ? `${distanceLabel} from ${project.name} · Within ${perimeterMeters} m perimeter`
      : `${distanceLabel} from ${project.name} · Outside ${perimeterMeters} m perimeter`,
  };
}

export interface AttendanceHistoryFilters {
  employeeId: string;
  projectId: string;
  status: 'ALL' | 'on_duty' | 'shift_completed';
  query: string;
}

export function filterAttendanceRecords(
  records: AttendanceRecord[],
  filters: AttendanceHistoryFilters
): AttendanceRecord[] {
  const q = filters.query.trim().toLowerCase();
  return records.filter((rec) => {
    if (filters.employeeId !== 'ALL' && rec.employeeId !== filters.employeeId) {
      return false;
    }
    if (filters.projectId !== 'ALL' && rec.projectId !== filters.projectId) {
      return false;
    }
    if (filters.status !== 'ALL') {
      const st = getAttendanceStatus(rec).code;
      if (st !== filters.status) return false;
    }
    if (q) {
      const hay = `${rec.employeeName} ${rec.employeeId} ${rec.projectName} ${rec.dateKey}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
