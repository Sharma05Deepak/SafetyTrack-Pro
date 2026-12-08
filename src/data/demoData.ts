import type {
  AttendanceRecord,
  AuditLogEntry,
  ProjectSite,
  SafetyReport,
  UserAccount,
} from '../types/safety';

const ASSET_BASE =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL) ||
  '/';

export const DEMO_ASSETS = {
  stewardAvatar: `${ASSET_BASE}src/assets/images/steward_avatar_1796362136290.jpg`,
  attendanceGate: `${ASSET_BASE}src/assets/images/attendance_site_gate_1796362137836.jpg`,
  toolboxTalk: `${ASSET_BASE}src/assets/images/safety_toolbox_talk_1796362135519.jpg`,
  ppeInspection: `${ASSET_BASE}src/assets/images/safety_ppe_inspection_1796362137990.jpg`,
};

export function getTodayDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getOffsetDateKey(daysAgo: number, now: Date = new Date()): string {
  const d = new Date(now);
  d.setDate(d.getDate() - daysAgo);
  return getTodayDateKey(d);
}

export const DEMO_PROJECTS: ProjectSite[] = [
  {
    id: 'proj-north-ridge',
    code: 'NRR-04',
    name: 'North Ridge Refinery',
    location: 'Houston Ship Channel, TX',
    defaultSiteArea: 'Unit 4 — Hydrocracker Deck',
    leadSupervisor: 'Sarah Lindholm',
    referenceLat: 29.73482,
    referenceLng: -95.01944,
  },
  {
    id: 'proj-harbor-lng',
    code: 'HLG-02',
    name: 'Harbor LNG Terminal',
    location: 'Corpus Christi, TX',
    defaultSiteArea: 'Berth B — Cryogenic Manifold',
    leadSupervisor: 'Victor Alverez',
    referenceLat: 27.81245,
    referenceLng: -97.39112,
  },
  {
    id: 'proj-crestview-sub',
    code: 'CSB-09',
    name: 'Crestview Solar Substation',
    location: 'Midland Basin, TX',
    defaultSiteArea: 'Switchyard Sector C',
    leadSupervisor: 'Sarah Lindholm',
    referenceLat: 31.99734,
    referenceLng: -102.07791,
  },
];

export const DEMO_USERS: UserAccount[] = [
  {
    id: 'usr-1042',
    employeeId: 'STW-1042',
    password: 'safety2026',
    fullName: 'Michael Evans',
    role: 'steward',
    jobTitle: 'Senior Safety Steward',
    assignedProjectId: 'proj-north-ridge',
    assignedSiteArea: 'Unit 4 — Hydrocracker Deck',
    shiftWindow: '06:30 – 18:30 (Day Shift)',
    certificationCode: 'OSHA-30 · NEBOSH IGC',
    email: 'm.evans@safetytrack-demo.local',
    phone: '+1 (713) 555-0142',
    avatarUrl: DEMO_ASSETS.stewardAvatar,
  },
  {
    id: 'usr-0001',
    employeeId: 'ADM-0001',
    password: 'admin2026',
    fullName: 'Sarah Lindholm',
    role: 'admin',
    jobTitle: 'HSE Operations Director',
    assignedProjectId: 'proj-north-ridge',
    assignedSiteArea: 'Central HSE Command Office',
    shiftWindow: '07:00 – 17:00 (Operations)',
    certificationCode: 'CSP · ISO 45001 Lead Auditor',
    email: 's.lindholm@safetytrack-demo.local',
    phone: '+1 (713) 555-0100',
    avatarUrl: DEMO_ASSETS.stewardAvatar,
  },
  {
    id: 'usr-1088',
    employeeId: 'STW-1088',
    password: 'safety2026',
    fullName: 'Priya Nair',
    role: 'steward',
    jobTitle: 'Field Safety Steward',
    assignedProjectId: 'proj-harbor-lng',
    assignedSiteArea: 'Berth B — Cryogenic Manifold',
    shiftWindow: '06:30 – 18:30 (Day Shift)',
    certificationCode: 'OSHA-30 · PTW Authorized',
    email: 'p.nair@safetytrack-demo.local',
    phone: '+1 (361) 555-0188',
    avatarUrl: DEMO_ASSETS.attendanceGate,
  },
  {
    id: 'usr-1104',
    employeeId: 'STW-1104',
    password: 'safety2026',
    fullName: 'Daniel Ortiz',
    role: 'steward',
    jobTitle: 'Safety Inspector',
    assignedProjectId: 'proj-north-ridge',
    assignedSiteArea: 'East Tank Farm — Gate 2',
    shiftWindow: '06:30 – 18:30 (Day Shift)',
    certificationCode: 'OSHA-30 · Confined Space',
    email: 'd.ortiz@safetytrack-demo.local',
    phone: '+1 (713) 555-0194',
    avatarUrl: DEMO_ASSETS.stewardAvatar,
  },
  {
    id: 'usr-1120',
    employeeId: 'STW-1120',
    password: 'safety2026',
    fullName: 'Hannah Brooks',
    role: 'steward',
    jobTitle: 'Electrical Safety Steward',
    assignedProjectId: 'proj-crestview-sub',
    assignedSiteArea: 'Switchyard Sector C',
    shiftWindow: '06:30 – 18:30 (Day Shift)',
    certificationCode: 'NFPA 70E · LOTO Certified',
    email: 'h.brooks@safetytrack-demo.local',
    phone: '+1 (432) 555-0120',
    avatarUrl: DEMO_ASSETS.attendanceGate,
  },
  {
    id: 'usr-1152',
    employeeId: 'STW-1152',
    password: 'safety2026',
    fullName: 'Kofi Mensah',
    role: 'steward',
    jobTitle: 'Rigging & Lifting Steward',
    assignedProjectId: 'proj-harbor-lng',
    assignedSiteArea: 'Laydown Yard North',
    shiftWindow: '06:30 – 18:30 (Day Shift)',
    certificationCode: 'NCCCO Signal · OSHA-30',
    email: 'k.mensah@safetytrack-demo.local',
    phone: '+1 (361) 555-0152',
    avatarUrl: DEMO_ASSETS.stewardAvatar,
  },
];

export function createInitialDemoAttendance(now: Date = new Date()): AttendanceRecord[] {
  const today = getTodayDateKey(now);
  const yesterday = getOffsetDateKey(1, now);
  const twoDaysAgo = getOffsetDateKey(2, now);

  return [
    // Today's active stewards (Michael Evans STW-1042 starts NOT checked in so user can test full IN -> OUT workflow)
    {
      id: 'att-today-1088',
      employeeId: 'STW-1088',
      employeeName: 'Priya Nair',
      projectId: 'proj-harbor-lng',
      projectName: 'Harbor LNG Terminal',
      dateKey: today,
      checkIn: {
        timestampIso: `${today}T06:28:14.000Z`,
        photoUrl: DEMO_ASSETS.attendanceGate,
        photoSourceLabel: 'Demo Gate Verification Photo',
        gps: {
          latitude: 27.81251,
          longitude: -97.39108,
          accuracyMeters: 6.4,
          capturedAtIso: `${today}T06:28:12.000Z`,
          source: 'demo_site_gps',
        },
        validationStatus: 'demo_verified',
      },
    },
    {
      id: 'att-today-1104',
      employeeId: 'STW-1104',
      employeeName: 'Daniel Ortiz',
      projectId: 'proj-north-ridge',
      projectName: 'North Ridge Refinery',
      dateKey: today,
      checkIn: {
        timestampIso: `${today}T06:34:09.000Z`,
        photoUrl: DEMO_ASSETS.attendanceGate,
        photoSourceLabel: 'Demo Gate Verification Photo',
        gps: {
          latitude: 29.73479,
          longitude: -95.01951,
          accuracyMeters: 8.1,
          capturedAtIso: `${today}T06:34:07.000Z`,
          source: 'demo_site_gps',
        },
        validationStatus: 'demo_verified',
      },
    },
    {
      id: 'att-today-1120',
      employeeId: 'STW-1120',
      employeeName: 'Hannah Brooks',
      projectId: 'proj-crestview-sub',
      projectName: 'Crestview Solar Substation',
      dateKey: today,
      checkIn: {
        timestampIso: `${today}T06:22:41.000Z`,
        photoUrl: DEMO_ASSETS.ppeInspection,
        photoSourceLabel: 'Demo Gate Verification Photo',
        gps: {
          latitude: 31.99738,
          longitude: -102.07786,
          accuracyMeters: 5.2,
          capturedAtIso: `${today}T06:22:40.000Z`,
          source: 'demo_site_gps',
        },
        validationStatus: 'demo_verified',
      },
      checkOut: {
        timestampIso: `${today}T14:45:02.000Z`,
        photoUrl: DEMO_ASSETS.attendanceGate,
        photoSourceLabel: 'Demo Shift Checkout Photo',
        gps: {
          latitude: 31.99741,
          longitude: -102.07789,
          accuracyMeters: 7.0,
          capturedAtIso: `${today}T14:45:00.000Z`,
          source: 'demo_site_gps',
        },
        validationStatus: 'demo_verified',
      },
    },
    {
      id: 'att-today-0001',
      employeeId: 'ADM-0001',
      employeeName: 'Sarah Lindholm',
      projectId: 'proj-north-ridge',
      projectName: 'North Ridge Refinery',
      dateKey: today,
      checkIn: {
        timestampIso: `${today}T07:05:19.000Z`,
        photoUrl: DEMO_ASSETS.attendanceGate,
        photoSourceLabel: 'Demo Gate Verification Photo',
        gps: {
          latitude: 29.7349,
          longitude: -95.0193,
          accuracyMeters: 4.8,
          capturedAtIso: `${today}T07:05:18.000Z`,
          source: 'demo_site_gps',
        },
        validationStatus: 'demo_verified',
      },
    },
    // Previous attendance records for Michael Evans (STW-1042)
    {
      id: 'att-prev-1042-1',
      employeeId: 'STW-1042',
      employeeName: 'Michael Evans',
      projectId: 'proj-north-ridge',
      projectName: 'North Ridge Refinery',
      dateKey: yesterday,
      checkIn: {
        timestampIso: `${yesterday}T06:27:18.000Z`,
        photoUrl: DEMO_ASSETS.attendanceGate,
        photoSourceLabel: 'Gate A Check-In Photo',
        gps: {
          latitude: 29.73484,
          longitude: -95.01941,
          accuracyMeters: 5.8,
          capturedAtIso: `${yesterday}T06:27:16.000Z`,
          source: 'demo_site_gps',
        },
        validationStatus: 'demo_verified',
      },
      checkOut: {
        timestampIso: `${yesterday}T18:34:52.000Z`,
        photoUrl: DEMO_ASSETS.ppeInspection,
        photoSourceLabel: 'Unit 4 Check-Out Photo',
        gps: {
          latitude: 29.73476,
          longitude: -95.01948,
          accuracyMeters: 6.9,
          capturedAtIso: `${yesterday}T18:34:50.000Z`,
          source: 'demo_site_gps',
        },
        validationStatus: 'demo_verified',
      },
    },
    {
      id: 'att-prev-1042-2',
      employeeId: 'STW-1042',
      employeeName: 'Michael Evans',
      projectId: 'proj-north-ridge',
      projectName: 'North Ridge Refinery',
      dateKey: twoDaysAgo,
      checkIn: {
        timestampIso: `${twoDaysAgo}T06:29:04.000Z`,
        photoUrl: DEMO_ASSETS.attendanceGate,
        photoSourceLabel: 'Gate A Check-In Photo',
        gps: {
          latitude: 29.73488,
          longitude: -95.01939,
          accuracyMeters: 7.4,
          capturedAtIso: `${twoDaysAgo}T06:29:02.000Z`,
          source: 'demo_site_gps',
        },
        validationStatus: 'demo_verified',
      },
      checkOut: {
        timestampIso: `${twoDaysAgo}T18:31:15.000Z`,
        photoUrl: DEMO_ASSETS.toolboxTalk,
        photoSourceLabel: 'Unit 4 Check-Out Photo',
        gps: {
          latitude: 29.7348,
          longitude: -95.01944,
          accuracyMeters: 6.1,
          capturedAtIso: `${twoDaysAgo}T18:31:14.000Z`,
          source: 'demo_site_gps',
        },
        validationStatus: 'demo_verified',
      },
    },
  ];
}

export function createInitialDemoReports(now: Date = new Date()): SafetyReport[] {
  const today = getTodayDateKey(now);
  const yesterday = getOffsetDateKey(1, now);

  return [
    {
      id: 'rep-2026-001',
      employeeId: 'STW-1042',
      employeeName: 'Michael Evans',
      category: 'Toolbox Talk',
      projectId: 'proj-north-ridge',
      projectName: 'North Ridge Refinery',
      siteArea: 'Unit 4 — Hydrocracker Deck',
      description:
        'Conducted pre-shift toolbox briefing with 14 mechanical fitters covering hot-work spark containment, atmospheric gas testing intervals, and muster route updates.',
      correctiveAction:
        'Verified all 14 crew signatures on briefing sheet and positioned two additional Class ABC extinguishers near Weld Bay 3.',
      photoUrl: DEMO_ASSETS.toolboxTalk,
      submittedAtIso: `${today}T07:15:00.000Z`,
      dateKey: today,
      status: 'approved',
      reviewedBy: 'Sarah Lindholm',
    },
    {
      id: 'rep-2026-002',
      employeeId: 'STW-1088',
      employeeName: 'Priya Nair',
      category: 'Unsafe Condition',
      projectId: 'proj-harbor-lng',
      projectName: 'Harbor LNG Terminal',
      siteArea: 'Berth B — Cryogenic Manifold',
      description:
        'Temporary cable tray grating near Walkway Post 11 showed a 3 cm vertical lip creating a trip hazard during morning equipment transfer.',
      correctiveAction:
        'Barricaded 2 m perimeter with high-visibility tape and issued immediate maintenance work order #MW-4418 for grating clamp replacement.',
      photoUrl: DEMO_ASSETS.ppeInspection,
      submittedAtIso: `${today}T08:42:00.000Z`,
      dateKey: today,
      status: 'pending',
    },
    {
      id: 'rep-2026-003',
      employeeId: 'STW-1104',
      employeeName: 'Daniel Ortiz',
      category: 'PTW Monitoring',
      projectId: 'proj-north-ridge',
      projectName: 'North Ridge Refinery',
      siteArea: 'East Tank Farm — Gate 2',
      description:
        'Audited active Confined Space Entry Permit #PTW-8892. Gas monitor calibration sticker current; standby attendant log complete.',
      correctiveAction:
        'Reminded entry supervisor to log continuous LEL readings every 30 minutes rather than 45 minutes per site addendum.',
      photoUrl: DEMO_ASSETS.ppeInspection,
      submittedAtIso: `${today}T09:20:00.000Z`,
      dateKey: today,
      status: 'pending',
    },
    {
      id: 'rep-2026-004',
      employeeId: 'STW-1042',
      employeeName: 'Michael Evans',
      category: 'PPE Compliance',
      projectId: 'proj-north-ridge',
      projectName: 'North Ridge Refinery',
      siteArea: 'Unit 4 — Upper Pipe Rack',
      description:
        'Routine walkway audit confirmed 100% compliance with hard hats, ANSI Z87.1 eye protection, FR coveralls, and H2S personal monitors.',
      correctiveAction:
        'Replaced scratched face shield visor on grinding station #2 from safety crib stock.',
      photoUrl: DEMO_ASSETS.ppeInspection,
      submittedAtIso: `${yesterday}T14:10:00.000Z`,
      dateKey: yesterday,
      status: 'approved',
      reviewedBy: 'Sarah Lindholm',
    },
  ];
}

export function createInitialDemoAuditLog(now: Date = new Date()): AuditLogEntry[] {
  const today = getTodayDateKey(now);
  return [
    {
      id: 'aud-001',
      timestampIso: `${today}T09:20:04.000Z`,
      actorEmployeeId: 'STW-1104',
      actorName: 'Daniel Ortiz',
      action: 'Safety Report Submitted',
      target: 'PTW Monitoring · East Tank Farm',
      outcome: 'confirmed_demo',
      detail: 'Demo sample report logged for HSE review.',
    },
    {
      id: 'aud-002',
      timestampIso: `${today}T08:42:11.000Z`,
      actorEmployeeId: 'STW-1088',
      actorName: 'Priya Nair',
      action: 'Safety Report Submitted',
      target: 'Unsafe Condition · Berth B',
      outcome: 'confirmed_demo',
      detail: 'Photo attached; awaiting HSE supervisor approval.',
    },
    {
      id: 'aud-003',
      timestampIso: `${today}T07:32:00.000Z`,
      actorEmployeeId: 'ADM-0001',
      actorName: 'Sarah Lindholm',
      action: 'Safety Report Approved',
      target: 'Toolbox Talk · Unit 4',
      outcome: 'reviewed',
      detail: 'Verified briefing attendance and corrective controls.',
    },
    {
      id: 'aud-004',
      timestampIso: `${today}T06:28:14.000Z`,
      actorEmployeeId: 'STW-1088',
      actorName: 'Priya Nair',
      action: 'Attendance IN Verified',
      target: 'Harbor LNG Terminal',
      outcome: 'confirmed_demo',
      detail: 'Foreground GPS (±6.4 m) and gate photo attached.',
    },
  ];
}
