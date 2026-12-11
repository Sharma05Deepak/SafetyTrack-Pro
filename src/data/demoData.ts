import type {
  AttendanceRecord,
  AuditLogEntry,
  ObservationLocation,
  SafetyReport,
  TrainingModule,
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

export const SAMPLE_LOCATIONS: ObservationLocation[] = [
  {
    id: 'loc-boiler-u6',
    code: 'BLR-U6-S2',
    location: 'Boiler Area',
    subLocation: 'Coal Mill Bay 2',
    unit: 'Unit 6',
    stage: 'Stage II',
    leadSupervisor: 'Rakesh Kumar',
    referenceLat: 25.39882,
    referenceLng: 86.02194,
  },
  {
    id: 'loc-turbine-u7',
    code: 'TRB-U7-S2',
    location: 'Turbine Hall',
    subLocation: 'TG Floor 12m Deck',
    unit: 'Unit 7',
    stage: 'Stage II',
    leadSupervisor: 'Amit Verma',
    referenceLat: 25.39945,
    referenceLng: 86.02261,
  },
  {
    id: 'loc-chp-common',
    code: 'CHP-COM-S1',
    location: 'Coal Handling Plant',
    subLocation: 'Conveyor Belt 4B Transfer Point',
    unit: 'Common',
    stage: 'Stage I',
    leadSupervisor: 'Suman Jha',
    referenceLat: 25.39712,
    referenceLng: 86.02011,
  },
];

export const SAMPLE_TRAINING_MODULES: TrainingModule[] = [
  {
    id: 'trn-loto-01',
    title: 'Positive Isolation & LOTO Verification for Boiler Decks',
    category: 'Permit-to-Work & LOTO',
    summary: 'Mandatory lockout/tagout verification steps before servicing pressurized steam or electrical equipment.',
    content: '1. Identify all energy sources.\n2. Isolate breakers and valves.\n3. Attach personal padlock and signed danger tag.\n4. Perform zero-energy test with Shift Charge Engineer.',
    targetLocation: 'Boiler Area',
    targetUnit: 'Unit 6',
    targetStage: 'Stage II',
    durationMinutes: 25,
    uploadedByUid: 'usr-admin',
    uploadedByName: 'Deepak Sharma',
    isActive: true,
    createdAtIso: '2026-12-01T08:00:00.000Z',
    updatedAtIso: '2026-12-01T08:00:00.000Z',
  },
];

export const SAMPLE_USERS: UserAccount[] = [
  {
    id: 'usr-1042',
    employeeId: 'STW-1042',
    password: '',
    fullName: 'Michael Evans',
    role: 'steward',
    jobTitle: 'Senior Safety Steward',
    department: 'Boiler Operations',
    assignedLocationId: 'loc-boiler-u6',
    assignedLocation: 'Boiler Area',
    assignedSubLocation: 'Coal Mill Bay 2',
    assignedUnit: 'Unit 6',
    assignedStage: 'Stage II',
    assignedSiteArea: 'Boiler Area · Coal Mill Bay 2',
    shiftWindow: '06:30 – 18:30 (Day Shift)',
    certificationCode: 'OSHA-30 · NEBOSH IGC',
    email: 'm.evans@safetytrack.local',
    phone: '+91 9800001042',
    avatarUrl: DEMO_ASSETS.stewardAvatar,
    profileCompleted: true,
  },
  {
    id: 'usr-0001',
    employeeId: 'ADM-0001',
    password: '',
    fullName: 'Deepak Sharma',
    role: 'admin',
    jobTitle: 'HSE Operations Lead',
    department: 'Safety & HSE',
    assignedLocationId: 'loc-boiler-u6',
    assignedLocation: 'Boiler Area',
    assignedSubLocation: 'Central HSE Control Room',
    assignedUnit: 'Common',
    assignedStage: 'Stage II',
    assignedSiteArea: 'Central HSE Control Room',
    shiftWindow: '07:00 – 17:00 (General Shift)',
    certificationCode: 'CSP · ISO 45001 Lead Auditor',
    email: 'ds979896@gmail.com',
    phone: '+91 9800000001',
    avatarUrl: DEMO_ASSETS.stewardAvatar,
    profileCompleted: true,
  },
  {
    id: 'usr-1088',
    employeeId: 'STW-1088',
    password: '',
    fullName: 'Priya Nair',
    role: 'steward',
    jobTitle: 'Field Safety Officer',
    department: 'Turbine Maintenance',
    assignedLocationId: 'loc-turbine-u7',
    assignedLocation: 'Turbine Hall',
    assignedSubLocation: 'TG Floor 12m Deck',
    assignedUnit: 'Unit 7',
    assignedStage: 'Stage II',
    assignedSiteArea: 'Turbine Hall · TG Floor 12m Deck',
    shiftWindow: '06:30 – 18:30 (Day Shift)',
    certificationCode: 'PTW Authorized',
    email: 'p.nair@safetytrack.local',
    phone: '+91 9800001088',
    avatarUrl: DEMO_ASSETS.attendanceGate,
    profileCompleted: true,
  },
];

export function createSampleAttendance(now: Date = new Date()): AttendanceRecord[] {
  const today = getTodayDateKey(now);
  const yesterday = getOffsetDateKey(1, now);
  return [
    {
      id: 'att-today-1088',
      employeeId: 'STW-1088',
      employeeName: 'Priya Nair',
      locationId: 'loc-turbine-u7',
      locationName: 'Turbine Hall',
      subLocation: 'TG Floor 12m Deck',
      unit: 'Unit 7',
      stage: 'Stage II',
      dateKey: today,
      checkIn: {
        timestampIso: `${today}T06:28:14.000Z`,
        photoUrl: DEMO_ASSETS.attendanceGate,
        photoSourceLabel: 'Gate Verification Photo',
        gps: {
          latitude: 25.39945,
          longitude: 86.02261,
          accuracyMeters: 6.4,
          capturedAtIso: `${today}T06:28:12.000Z`,
          source: 'device_foreground',
        },
        validationStatus: 'server_verified',
      },
    },
    {
      id: 'att-today-0001',
      employeeId: 'ADM-0001',
      employeeName: 'Deepak Sharma',
      locationId: 'loc-boiler-u6',
      locationName: 'Boiler Area',
      subLocation: 'Coal Mill Bay 2',
      unit: 'Unit 6',
      stage: 'Stage II',
      dateKey: today,
      checkIn: {
        timestampIso: `${today}T07:05:19.000Z`,
        photoUrl: DEMO_ASSETS.attendanceGate,
        photoSourceLabel: 'Gate Verification Photo',
        gps: {
          latitude: 25.39882,
          longitude: 86.02194,
          accuracyMeters: 4.8,
          capturedAtIso: `${today}T07:05:18.000Z`,
          source: 'device_foreground',
        },
        validationStatus: 'server_verified',
      },
      checkOut: {
        timestampIso: `${today}T16:10:00.000Z`,
        photoUrl: DEMO_ASSETS.ppeInspection,
        photoSourceLabel: 'Shift Exit Photo',
        gps: {
          latitude: 25.39884,
          longitude: 86.02195,
          accuracyMeters: 5.1,
          capturedAtIso: `${today}T16:10:00.000Z`,
          source: 'device_foreground',
        },
        validationStatus: 'server_verified',
      },
    },
    {
      id: 'att-prev-1042',
      employeeId: 'STW-1042',
      employeeName: 'Michael Evans',
      locationId: 'loc-boiler-u6',
      locationName: 'Boiler Area',
      subLocation: 'Coal Mill Bay 2',
      unit: 'Unit 6',
      stage: 'Stage II',
      dateKey: yesterday,
      checkIn: {
        timestampIso: `${yesterday}T06:27:18.000Z`,
        photoUrl: DEMO_ASSETS.attendanceGate,
        photoSourceLabel: 'Gate Photo',
        gps: {
          latitude: 25.39884,
          longitude: 86.02191,
          accuracyMeters: 5.8,
          capturedAtIso: `${yesterday}T06:27:16.000Z`,
          source: 'device_foreground',
        },
        validationStatus: 'server_verified',
      },
      checkOut: {
        timestampIso: `${yesterday}T18:34:52.000Z`,
        photoUrl: DEMO_ASSETS.ppeInspection,
        photoSourceLabel: 'Exit Photo',
        gps: {
          latitude: 25.39876,
          longitude: 86.02198,
          accuracyMeters: 6.9,
          capturedAtIso: `${yesterday}T18:34:50.000Z`,
          source: 'device_foreground',
        },
        validationStatus: 'server_verified',
      },
    },
  ];
}

export function createSampleReports(now: Date = new Date()): SafetyReport[] {
  const today = getTodayDateKey(now);
  return [
    {
      id: 'rep-2026-001',
      employeeId: 'STW-1042',
      employeeName: 'Michael Evans',
      category: 'Toolbox Talk',
      locationId: 'loc-boiler-u6',
      locationName: 'Boiler Area',
      subLocation: 'Coal Mill Bay 2',
      unit: 'Unit 6',
      stage: 'Stage II',
      siteArea: 'Boiler Area · Coal Mill Bay 2 · Unit 6 · Stage II',
      description: 'Conducted pre-shift toolbox talk with 14 fitters covering hot-work spark containment.',
      correctiveAction: 'Verified all crew signatures and positioned Class ABC fire extinguishers.',
      photoUrl: DEMO_ASSETS.toolboxTalk,
      submittedAtIso: `${today}T07:15:00.000Z`,
      dateKey: today,
      status: 'approved',
      reviewedBy: 'Deepak Sharma',
    },
    {
      id: 'rep-2026-002',
      employeeId: 'STW-1088',
      employeeName: 'Priya Nair',
      category: 'Unsafe Condition',
      locationId: 'loc-turbine-u7',
      locationName: 'Turbine Hall',
      subLocation: 'TG Floor 12m Deck',
      unit: 'Unit 7',
      stage: 'Stage II',
      siteArea: 'Turbine Hall · TG Floor 12m Deck · Unit 7 · Stage II',
      description: 'Loose walkway grating near Post 11 created a trip hazard during shift patrol.',
      correctiveAction: 'Barricaded 2m zone and raised maintenance work order.',
      photoUrl: DEMO_ASSETS.ppeInspection,
      submittedAtIso: `${today}T08:42:00.000Z`,
      dateKey: today,
      status: 'pending',
    },
  ];
}

export function createSampleAuditLog(now: Date = new Date()): AuditLogEntry[] {
  const today = getTodayDateKey(now);
  return [
    {
      id: 'aud-001',
      timestampIso: `${today}T08:42:11.000Z`,
      actorEmployeeId: 'STW-1088',
      actorName: 'Priya Nair',
      action: 'Safety Report Submitted',
      target: 'Unsafe Condition · Turbine Hall · Unit 7',
      outcome: 'confirmed',
      detail: 'Submitted for HSE review.',
    },
  ];
}
