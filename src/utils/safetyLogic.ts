import {
  ALLOWED_TRAINING_MIME_TYPES,
  SAFETY_REPORT_CATEGORIES,
  TRAINING_MODULE_CATEGORIES,
  type AdminMetrics,
  type AttendanceRecord,
  type GpsFix,
  type MemberOnboardingDraft,
  type ObservationLocation,
  type SafetyReport,
  type SafetyReportCategory,
  type SafetyReportDraft,
  type TrainingModule,
  type TrainingModuleCategory,
  type TrainingModuleDraft,
  type UserAccount,
  type UserRole,
} from '../types/safety';

export const MAX_TRAINING_FILE_DATA_URL_CHARS = 445000;

export interface ValidationResult {
  ok: boolean;
  error?: string;
}

export function canAccessAdminPanel(role: UserRole): boolean {
  return role === 'admin';
}

export function formatLocationHierarchy(loc: {
  location?: string;
  locationName?: string;
  subLocation?: string;
  unit?: string;
  stage?: string;
}): string {
  const parts = [
    loc.location || loc.locationName,
    loc.subLocation,
    loc.unit,
    loc.stage,
  ]
    .map((p) => (p ?? '').trim())
    .filter((p) => p.length > 0 && p.toLowerCase() !== 'unassigned');
  return parts.length > 0 ? parts.join(' · ') : 'NTPC Barauni Plant';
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
  if (!draft.locationId.trim()) {
    return { ok: false, error: 'Select an observation location for this safety report.' };
  }
  if (draft.locationName.trim().length < 2) {
    return { ok: false, error: 'Location is required.' };
  }
  if (draft.subLocation.trim().length < 2) {
    return { ok: false, error: 'Sub location is required.' };
  }
  if (draft.unit.trim().length < 1) {
    return { ok: false, error: 'Unit is required.' };
  }
  if (draft.stage.trim().length < 1) {
    return { ok: false, error: 'Stage is required.' };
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

export interface NewLocationDraft {
  code: string;
  location: string;
  subLocation: string;
  unit: string;
  stage: string;
  leadSupervisor: string;
  referenceLat: string;
  referenceLng: string;
}

export function validateLocationDraft(draft: NewLocationDraft): ValidationResult {
  const code = draft.code.trim().toUpperCase();
  if (!/^[A-Z0-9-]{2,24}$/.test(code)) {
    return {
      ok: false,
      error: 'Location code must be 2–24 uppercase letters, numbers, or hyphens (e.g. BLR-U6-S2).',
    };
  }
  if (draft.location.trim().length < 2 || draft.location.trim().length > 120) {
    return { ok: false, error: 'Location name must be between 2 and 120 characters.' };
  }
  if (draft.subLocation.trim().length < 2 || draft.subLocation.trim().length > 120) {
    return { ok: false, error: 'Sub location must be between 2 and 120 characters.' };
  }
  if (draft.unit.trim().length < 1 || draft.unit.trim().length > 60) {
    return { ok: false, error: 'Unit is required (e.g. Unit 6, Unit 7, Common).' };
  }
  if (draft.stage.trim().length < 1 || draft.stage.trim().length > 60) {
    return { ok: false, error: 'Stage is required (e.g. Stage I, Stage II).' };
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

export function validateMemberOnboardingDraft(
  draft: MemberOnboardingDraft
): ValidationResult {
  if (draft.fullName.trim().length < 2 || draft.fullName.trim().length > 100) {
    return { ok: false, error: 'Enter your full name (2–100 characters).' };
  }
  const empId = draft.employeeId.trim().toUpperCase();
  if (!/^[A-Z0-9-]{3,32}$/.test(empId)) {
    return {
      ok: false,
      error: 'Employee ID must be 3–32 uppercase letters, numbers, or hyphens (e.g. NTPC-2041).',
    };
  }
  if (draft.jobTitle.trim().length < 2 || draft.jobTitle.trim().length > 100) {
    return { ok: false, error: 'Enter your job title / designation.' };
  }
  if (draft.department.trim().length < 2 || draft.department.trim().length > 100) {
    return { ok: false, error: 'Enter your department (e.g. Boiler Operations, Safety/HSE).' };
  }
  if (draft.shiftWindow.trim().length < 2 || draft.shiftWindow.trim().length > 80) {
    return { ok: false, error: 'Select or enter your duty shift window.' };
  }
  if (draft.certificationCode.trim().length < 2 || draft.certificationCode.trim().length > 120) {
    return { ok: false, error: 'Enter your safety qualification or certification.' };
  }
  if (draft.phone.trim().length < 3 || draft.phone.trim().length > 40) {
    return { ok: false, error: 'Enter a valid contact phone number.' };
  }
  if (draft.assignedLocation.trim().length < 2 || draft.assignedLocation.trim().length > 120) {
    return { ok: false, error: 'Select or enter the Location you are allotted to observe.' };
  }
  if (
    draft.assignedSubLocation.trim().length < 2 ||
    draft.assignedSubLocation.trim().length > 120
  ) {
    return { ok: false, error: 'Select or enter your allotted Sub location.' };
  }
  if (draft.assignedUnit.trim().length < 1 || draft.assignedUnit.trim().length > 60) {
    return { ok: false, error: 'Select or enter your allotted Unit.' };
  }
  if (draft.assignedStage.trim().length < 1 || draft.assignedStage.trim().length > 60) {
    return { ok: false, error: 'Select or enter your allotted Stage.' };
  }
  return { ok: true };
}

export function validateTrainingModuleDraft(draft: TrainingModuleDraft): ValidationResult {
  if (draft.title.trim().length < 3 || draft.title.trim().length > 140) {
    return { ok: false, error: 'Module title must be between 3 and 140 characters.' };
  }
  if (
    !draft.category ||
    !TRAINING_MODULE_CATEGORIES.includes(draft.category as TrainingModuleCategory)
  ) {
    return { ok: false, error: 'Select a valid safety training category.' };
  }
  if (draft.summary.trim().length < 5 || draft.summary.trim().length > 400) {
    return { ok: false, error: 'Provide a short summary (5–400 characters).' };
  }
  if (draft.content.trim().length < 10 || draft.content.trim().length > 8000) {
    return {
      ok: false,
      error: 'Enter detailed training points or module instructions (at least 10 characters).',
    };
  }
  if (draft.targetLocation.trim().length < 2 || draft.targetLocation.trim().length > 120) {
    return { ok: false, error: 'Specify target Location (e.g. All Plant Locations or Boiler Area).' };
  }
  if (draft.targetUnit.trim().length < 1 || draft.targetUnit.trim().length > 60) {
    return { ok: false, error: 'Specify target Unit (e.g. All Units or Unit 6).' };
  }
  if (draft.targetStage.trim().length < 1 || draft.targetStage.trim().length > 60) {
    return { ok: false, error: 'Specify target Stage (e.g. All Stages or Stage II).' };
  }
  const mins = Number(draft.durationMinutes);
  if (!Number.isFinite(mins) || mins < 1 || mins > 480) {
    return { ok: false, error: 'Duration must be between 1 and 480 minutes.' };
  }
  const url = draft.resourceUrl.trim();
  if (url) {
    if (url.length > 500 || !/^https?:\/\/.+/i.test(url)) {
      return {
        ok: false,
        error: 'External training link must start with https:// or http:// (max 500 chars).',
      };
    }
  }
  if (draft.fileDataUrl) {
    if (draft.fileDataUrl.length > MAX_TRAINING_FILE_DATA_URL_CHARS) {
      return {
        ok: false,
        error:
          'Uploaded file is too large for direct storage (max ~320 KB). Compress the PDF/image or paste a Google Drive / YouTube link in External Training Link.',
      };
    }
    if (
      draft.fileMimeType &&
      !ALLOWED_TRAINING_MIME_TYPES.includes(
        draft.fileMimeType as (typeof ALLOWED_TRAINING_MIME_TYPES)[number]
      )
    ) {
      return {
        ok: false,
        error: 'Supported file formats: PDF, PNG, JPEG, WebP, TXT, or CSV.',
      };
    }
  }
  return { ok: true };
}

export interface ProfileUpdateDraft {
  fullName: string;
  jobTitle: string;
  department: string;
  shiftWindow: string;
  certificationCode: string;
  phone: string;
  assignedLocationId: string;
  assignedLocation: string;
  assignedSubLocation: string;
  assignedUnit: string;
  assignedStage: string;
}

export function validateProfileUpdateDraft(draft: ProfileUpdateDraft): ValidationResult {
  if (draft.fullName.trim().length < 2 || draft.fullName.trim().length > 100) {
    return { ok: false, error: 'Full name must be between 2 and 100 characters.' };
  }
  if (draft.jobTitle.trim().length < 2 || draft.jobTitle.trim().length > 100) {
    return { ok: false, error: 'Job title must be between 2 and 100 characters.' };
  }
  if (draft.department.trim().length < 2 || draft.department.trim().length > 100) {
    return { ok: false, error: 'Department must be between 2 and 100 characters.' };
  }
  if (draft.shiftWindow.trim().length < 2 || draft.shiftWindow.trim().length > 80) {
    return { ok: false, error: 'Shift window must be between 2 and 80 characters.' };
  }
  if (draft.certificationCode.trim().length < 2 || draft.certificationCode.trim().length > 120) {
    return { ok: false, error: 'Certification summary must be between 2 and 120 characters.' };
  }
  if (draft.phone.trim().length < 3 || draft.phone.trim().length > 40) {
    return { ok: false, error: 'Phone contact must be between 3 and 40 characters.' };
  }
  if (draft.assignedLocation.trim().length < 2 || draft.assignedLocation.trim().length > 120) {
    return { ok: false, error: 'Allotted Location must be between 2 and 120 characters.' };
  }
  if (
    draft.assignedSubLocation.trim().length < 2 ||
    draft.assignedSubLocation.trim().length > 120
  ) {
    return { ok: false, error: 'Allotted Sub location must be between 2 and 120 characters.' };
  }
  if (draft.assignedUnit.trim().length < 1 || draft.assignedUnit.trim().length > 60) {
    return { ok: false, error: 'Allotted Unit is required.' };
  }
  if (draft.assignedStage.trim().length < 1 || draft.assignedStage.trim().length > 60) {
    return { ok: false, error: 'Allotted Stage is required.' };
  }
  return { ok: true };
}

export function computeAdminMetrics(
  users: UserAccount[],
  locations: ObservationLocation[],
  trainingModules: TrainingModule[],
  attendanceRecords: AttendanceRecord[],
  reports: SafetyReport[],
  todayDateKey: string
): AdminMetrics {
  const totalEmployees = users.length;
  const totalLocations = locations.length;
  const totalTrainingModules = trainingModules.length;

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
    totalLocations,
    totalTrainingModules,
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
    'Location',
    'Sub Location',
    'Unit',
    'Stage',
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
    r.locationName,
    r.subLocation,
    r.unit,
    r.stage,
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
    'Location',
    'Sub Location',
    'Unit',
    'Stage',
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
    r.locationName,
    r.subLocation,
    r.unit,
    r.stage,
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
  location: Pick<ObservationLocation, 'location' | 'subLocation' | 'referenceLat' | 'referenceLng'> | undefined,
  perimeterMeters = 500
): SiteProximityResult | null {
  if (!location) return null;
  const distanceMeters = calculateDistanceMeters(
    gps.latitude,
    gps.longitude,
    location.referenceLat,
    location.referenceLng
  );
  const distanceLabel =
    distanceMeters >= 1000
      ? `${(distanceMeters / 1000).toFixed(2)} km`
      : `${distanceMeters} m`;
  const withinPerimeter = distanceMeters <= perimeterMeters;
  const label = `${location.location} (${location.subLocation})`;
  return {
    distanceMeters,
    distanceLabel,
    withinPerimeter,
    summary: withinPerimeter
      ? `${distanceLabel} from ${label} · Within ${perimeterMeters} m perimeter`
      : `${distanceLabel} from ${label} · Outside ${perimeterMeters} m perimeter`,
  };
}

export interface AttendanceHistoryFilters {
  employeeId: string;
  locationId: string;
  unit?: string;
  stage?: string;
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
    if (filters.locationId !== 'ALL' && rec.locationId !== filters.locationId) {
      return false;
    }
    if (filters.unit && filters.unit !== 'ALL' && rec.unit !== filters.unit) {
      return false;
    }
    if (filters.stage && filters.stage !== 'ALL' && rec.stage !== filters.stage) {
      return false;
    }
    if (filters.status !== 'ALL') {
      const st = getAttendanceStatus(rec).code;
      if (st !== filters.status) return false;
    }
    if (q) {
      const hay =
        `${rec.employeeName} ${rec.employeeId} ${rec.locationName} ${rec.subLocation} ${rec.unit} ${rec.stage} ${rec.dateKey}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
