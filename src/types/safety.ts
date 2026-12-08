export type UserRole = 'steward' | 'admin';

export type AppScreen =
  | 'home'
  | 'attendance'
  | 'report'
  | 'dashboard'
  | 'library'
  | 'history'
  | 'profile'
  | 'admin';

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

export interface ProjectSite {
  id: string;
  code: string;
  name: string;
  location: string;
  defaultSiteArea: string;
  leadSupervisor: string;
  referenceLat: number;
  referenceLng: number;
}

export interface UserAccount {
  id: string;
  employeeId: string;
  password: string;
  fullName: string;
  role: UserRole;
  jobTitle: string;
  assignedProjectId: string;
  assignedSiteArea: string;
  shiftWindow: string;
  certificationCode: string;
  email: string;
  phone: string;
  avatarUrl: string;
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
  projectId: string;
  projectName: string;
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
  projectId: string;
  projectName: string;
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
  projectId: string;
  siteArea: string;
  description: string;
  correctiveAction: string;
  photoUrl?: string;
}

export interface AdminMetrics {
  totalEmployees: number;
  totalProjects: number;
  presentEmployees: number;
  absentEmployees: number;
  currentlyOnDuty: number;
  pendingSafetyReports: number;
}
