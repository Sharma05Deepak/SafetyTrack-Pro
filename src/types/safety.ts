export type UserRole = 'steward' | 'admin';

export type AppViewMode = 'field' | 'admin';

export type AppScreen =
  | 'home'
  | 'attendance'
  | 'report'
  | 'dashboard'
  | 'library'
  | 'history'
  | 'profile';

export type AdminSection =
  | 'overview'
  | 'locations'
  | 'training'
  | 'members'
  | 'attendance'
  | 'reports'
  | 'audit';

export type ReportQuickPreset =
  | 'daily_check'
  | 'hazard'
  | 'near_miss'
  | 'unsafe_act'
  | 'emergency';

export const SAFETY_REPORT_CATEGORIES = [
  'Toolbox Talk',
  'Site Inspection',
  'Safety Observation',
  'Unsafe Act',
  'Unsafe Condition',
  'PTW Monitoring',
  'PPE Compliance',
  'Safety Training',
  'Emergency Drill',
  'Other',
] as const;

export type SafetyReportCategory = (typeof SAFETY_REPORT_CATEGORIES)[number];

export const TRAINING_MODULE_CATEGORIES = [
  'Safety Induction',
  'Permit-to-Work & LOTO',
  'Work at Height',
  'Electrical Safety',
  'Fire & Emergency',
  'PPE & Ergonomics',
  'Material Handling',
  'Boiler & Turbine Safety',
  'Other',
] as const;

export type TrainingModuleCategory = (typeof TRAINING_MODULE_CATEGORIES)[number];

export const ALLOWED_TRAINING_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'text/csv',
] as const;

export interface ObservationLocation {
  id: string;
  code: string;
  location: string;
  subLocation: string;
  unit: string;
  stage: string;
  leadSupervisor: string;
  referenceLat: number;
  referenceLng: number;
}

export interface TrainingModule {
  id: string;
  title: string;
  category: TrainingModuleCategory;
  summary: string;
  content: string;
  targetLocation: string;
  targetUnit: string;
  targetStage: string;
  durationMinutes: number;
  resourceUrl?: string;
  fileName?: string;
  fileMimeType?: string;
  fileDataUrl?: string;
  uploadedByUid: string;
  uploadedByName: string;
  isActive: boolean;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface TrainingModuleDraft {
  title: string;
  category: TrainingModuleCategory | '';
  summary: string;
  content: string;
  targetLocation: string;
  targetUnit: string;
  targetStage: string;
  durationMinutes: string;
  resourceUrl: string;
  fileName?: string;
  fileMimeType?: string;
  fileDataUrl?: string;
}

export interface MemberOnboardingDraft {
  fullName: string;
  employeeId: string;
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

export interface UserAccount {
  id: string;
  employeeId: string;
  password: string;
  fullName: string;
  role: UserRole;
  jobTitle: string;
  department: string;
  assignedLocationId: string;
  assignedLocation: string;
  assignedSubLocation: string;
  assignedUnit: string;
  assignedStage: string;
  assignedSiteArea: string;
  shiftWindow: string;
  certificationCode: string;
  email: string;
  phone: string;
  avatarUrl: string;
  profileCompleted: boolean;
}

export interface GpsFix {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  capturedAtIso: string;
  source: 'device_foreground' | 'demo_site_gps';
}

export interface AttendancePunch {
  timestampIso: string;
  photoUrl: string;
  photoSourceLabel: string;
  gps: GpsFix;
  validationStatus: 'server_verified' | 'demo_verified';
}

export interface AttendanceRecord {
  id: string;
  uid?: string;
  employeeId: string;
  employeeName: string;
  locationId: string;
  locationName: string;
  subLocation: string;
  unit: string;
  stage: string;
  dateKey: string; // YYYY-MM-DD
  checkIn?: AttendancePunch;
  checkOut?: AttendancePunch;
  isDemoSessionEntry?: boolean;
}

export type SafetyReportStatus = 'pending' | 'approved' | 'follow_up';

export interface SafetyReport {
  id: string;
  uid?: string;
  employeeId: string;
  employeeName: string;
  category: SafetyReportCategory;
  locationId: string;
  locationName: string;
  subLocation: string;
  unit: string;
  stage: string;
  siteArea: string;
  description: string;
  correctiveAction: string;
  photoUrl?: string;
  submittedAtIso: string;
  dateKey: string; // YYYY-MM-DD
  status: SafetyReportStatus;
  reviewedBy?: string;
  isDemoSessionEntry?: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestampIso: string;
  actorUid?: string;
  actorEmployeeId: string;
  actorName: string;
  action: string;
  target: string;
  outcome: 'confirmed' | 'confirmed_demo' | 'blocked' | 'reviewed';
  detail: string;
}

export interface SafetyReportDraft {
  category: SafetyReportCategory | '';
  locationId: string;
  locationName: string;
  subLocation: string;
  unit: string;
  stage: string;
  description: string;
  correctiveAction: string;
  photoUrl?: string;
}

export interface AdminMetrics {
  totalEmployees: number;
  totalLocations: number;
  totalTrainingModules: number;
  presentEmployees: number;
  absentEmployees: number;
  currentlyOnDuty: number;
  pendingSafetyReports: number;
}
