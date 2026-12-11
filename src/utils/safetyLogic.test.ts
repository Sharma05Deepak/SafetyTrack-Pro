import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAttendanceCsv,
  buildSafetyReportsCsv,
  calculateDistanceMeters,
  canAccessAdminPanel,
  computeAdminMetrics,
  evaluateSiteProximity,
  filterAttendanceRecords,
  formatLocationHierarchy,
  formatShiftDuration,
  getAttendanceStatus,
  getTodayAttendanceForEmployee,
  MAX_TRAINING_FILE_DATA_URL_CHARS,
  validateAttendanceSubmission,
  validateLocationDraft,
  validateMemberOnboardingDraft,
  validateProfileUpdateDraft,
  validateSafetyReportDraft,
  validateTrainingModuleDraft,
} from './safetyLogic';
import {
  createSampleAttendance,
  createSampleReports,
  getTodayDateKey,
  SAMPLE_LOCATIONS,
  SAMPLE_TRAINING_MODULES,
  SAMPLE_USERS,
} from '../data/demoData';
import type { AttendanceRecord, GpsFix } from '../types/safety';

const sampleGps: GpsFix = {
  latitude: 25.39882,
  longitude: 86.02194,
  accuracyMeters: 5.5,
  capturedAtIso: '2026-12-03T08:00:00.000Z',
  source: 'device_foreground',
};

test('RBAC restricts standalone Admin Panel to admin role only', () => {
  assert.equal(canAccessAdminPanel('steward'), false);
  assert.equal(canAccessAdminPanel('admin'), true);
});

test('formatLocationHierarchy formats Location, Sub location, Unit, and Stage cleanly', () => {
  assert.equal(
    formatLocationHierarchy({
      location: 'Boiler Area',
      subLocation: 'Coal Mill Bay 2',
      unit: 'Unit 6',
      stage: 'Stage II',
    }),
    'Boiler Area · Coal Mill Bay 2 · Unit 6 · Stage II'
  );
  assert.equal(
    formatLocationHierarchy({ location: 'Unassigned', subLocation: '' }),
    'NTPC Barauni Plant'
  );
});

test('attendance validation prevents duplicate IN and invalid OUT', () => {
  const outWithoutIn = validateAttendanceSubmission(
    'OUT',
    undefined,
    'data:image/jpeg;base64,abc',
    sampleGps
  );
  assert.equal(outWithoutIn.ok, false);
  assert.match(outWithoutIn.error ?? '', /Invalid Attendance OUT/i);

  assert.equal(validateAttendanceSubmission('IN', undefined, null, sampleGps).ok, false);
  assert.equal(validateAttendanceSubmission('IN', undefined, '/photo.jpg', null).ok, false);
  assert.equal(validateAttendanceSubmission('IN', undefined, '/photo.jpg', sampleGps).ok, true);

  const checkedInRecord: AttendanceRecord = {
    id: 'att-1',
    employeeId: 'STW-1042',
    employeeName: 'Michael Evans',
    locationId: 'loc-boiler-u6',
    locationName: 'Boiler Area',
    subLocation: 'Coal Mill Bay 2',
    unit: 'Unit 6',
    stage: 'Stage II',
    dateKey: '2026-12-03',
    checkIn: {
      timestampIso: '2026-12-03T06:30:00.000Z',
      photoUrl: '/photo.jpg',
      photoSourceLabel: 'Live',
      gps: sampleGps,
      validationStatus: 'server_verified',
    },
  };

  const duplicateIn = validateAttendanceSubmission('IN', checkedInRecord, '/photo.jpg', sampleGps);
  assert.equal(duplicateIn.ok, false);
  assert.match(duplicateIn.error ?? '', /Duplicate Attendance IN/i);

  assert.equal(validateAttendanceSubmission('OUT', checkedInRecord, '/photo.jpg', sampleGps).ok, true);

  const completedRecord: AttendanceRecord = {
    ...checkedInRecord,
    checkOut: checkedInRecord.checkIn,
  };
  const duplicateOut = validateAttendanceSubmission('OUT', completedRecord, '/photo.jpg', sampleGps);
  assert.equal(duplicateOut.ok, false);
  assert.match(duplicateOut.error ?? '', /Duplicate Attendance OUT/i);
});

test('safety report validation enforces Location, Sub location, Unit, and Stage', () => {
  const missingHierarchy = validateSafetyReportDraft({
    category: 'PPE Compliance',
    locationId: 'loc-boiler-u6',
    locationName: 'Boiler Area',
    subLocation: '',
    unit: 'Unit 6',
    stage: 'Stage II',
    description: 'Observed missing ear protection near coal mill bay.',
    correctiveAction: 'Issued ear plugs immediately.',
  });
  assert.equal(missingHierarchy.ok, false);

  const valid = validateSafetyReportDraft({
    category: 'Emergency Drill',
    locationId: 'loc-boiler-u6',
    locationName: 'Boiler Area',
    subLocation: 'Coal Mill Bay 2',
    unit: 'Unit 6',
    stage: 'Stage II',
    description: 'Completed scheduled steam release evacuation drill in 4m 18s.',
    correctiveAction: 'Updated muster headcount board for contractor crew B.',
  });
  assert.equal(valid.ok, true);
});

test('validateLocationDraft enforces code, Location, Sub location, Unit, Stage, and coordinates', () => {
  const badCode = validateLocationDraft({
    code: 'bad code!',
    location: 'Boiler Area',
    subLocation: 'Coal Mill Bay 2',
    unit: 'Unit 6',
    stage: 'Stage II',
    leadSupervisor: 'Rakesh Kumar',
    referenceLat: '25.3988',
    referenceLng: '86.0219',
  });
  assert.equal(badCode.ok, false);

  const missingStage = validateLocationDraft({
    code: 'BLR-U6-S2',
    location: 'Boiler Area',
    subLocation: 'Coal Mill Bay 2',
    unit: 'Unit 6',
    stage: '',
    leadSupervisor: 'Rakesh Kumar',
    referenceLat: '25.3988',
    referenceLng: '86.0219',
  });
  assert.equal(missingStage.ok, false);

  const valid = validateLocationDraft({
    code: 'BLR-U6-S2',
    location: 'Boiler Area',
    subLocation: 'Coal Mill Bay 2',
    unit: 'Unit 6',
    stage: 'Stage II',
    leadSupervisor: 'Rakesh Kumar',
    referenceLat: '25.3988',
    referenceLng: '86.0219',
  });
  assert.equal(valid.ok, true);
});

test('validateMemberOnboardingDraft enforces job details and allotted observation location', () => {
  const missingDept = validateMemberOnboardingDraft({
    fullName: 'Ravi Shankar',
    employeeId: 'NTPC-3041',
    jobTitle: 'Junior Safety Steward',
    department: '',
    shiftWindow: '06:00 – 14:00 (Shift A)',
    certificationCode: 'Industrial Safety Diploma',
    phone: '+91 9876543210',
    assignedLocationId: 'loc-boiler-u6',
    assignedLocation: 'Boiler Area',
    assignedSubLocation: 'Coal Mill Bay 2',
    assignedUnit: 'Unit 6',
    assignedStage: 'Stage II',
  });
  assert.equal(missingDept.ok, false);

  const missingUnit = validateMemberOnboardingDraft({
    fullName: 'Ravi Shankar',
    employeeId: 'NTPC-3041',
    jobTitle: 'Junior Safety Steward',
    department: 'Boiler Operations',
    shiftWindow: '06:00 – 14:00 (Shift A)',
    certificationCode: 'Industrial Safety Diploma',
    phone: '+91 9876543210',
    assignedLocationId: 'loc-boiler-u6',
    assignedLocation: 'Boiler Area',
    assignedSubLocation: 'Coal Mill Bay 2',
    assignedUnit: '',
    assignedStage: 'Stage II',
  });
  assert.equal(missingUnit.ok, false);

  const valid = validateMemberOnboardingDraft({
    fullName: 'Ravi Shankar',
    employeeId: 'NTPC-3041',
    jobTitle: 'Junior Safety Steward',
    department: 'Boiler Operations',
    shiftWindow: '06:00 – 14:00 (Shift A)',
    certificationCode: 'Industrial Safety Diploma',
    phone: '+91 9876543210',
    assignedLocationId: 'loc-boiler-u6',
    assignedLocation: 'Boiler Area',
    assignedSubLocation: 'Coal Mill Bay 2',
    assignedUnit: 'Unit 6',
    assignedStage: 'Stage II',
  });
  assert.equal(valid.ok, true);
});

test('validateTrainingModuleDraft validates metadata, URL safety, and file size/type', () => {
  const badUrl = validateTrainingModuleDraft({
    title: 'Arc Flash Safety Basics',
    category: 'Electrical Safety',
    summary: 'Essential clearance rules in switchyard.',
    content: 'Always maintain minimum safe approach distance and wear arc-rated PPE.',
    targetLocation: 'Switchyard',
    targetUnit: 'Common',
    targetStage: 'Stage II',
    durationMinutes: '20',
    resourceUrl: 'javascript:alert(1)',
  });
  assert.equal(badUrl.ok, false);

  const hugeFile = validateTrainingModuleDraft({
    title: 'Arc Flash Safety Basics',
    category: 'Electrical Safety',
    summary: 'Essential clearance rules in switchyard.',
    content: 'Always maintain minimum safe approach distance and wear arc-rated PPE.',
    targetLocation: 'Switchyard',
    targetUnit: 'Common',
    targetStage: 'Stage II',
    durationMinutes: '20',
    resourceUrl: '',
    fileName: 'manual.pdf',
    fileMimeType: 'application/pdf',
    fileDataUrl: 'data:application/pdf;base64,' + 'A'.repeat(MAX_TRAINING_FILE_DATA_URL_CHARS + 10),
  });
  assert.equal(hugeFile.ok, false);

  const badMime = validateTrainingModuleDraft({
    title: 'Arc Flash Safety Basics',
    category: 'Electrical Safety',
    summary: 'Essential clearance rules in switchyard.',
    content: 'Always maintain minimum safe approach distance and wear arc-rated PPE.',
    targetLocation: 'Switchyard',
    targetUnit: 'Common',
    targetStage: 'Stage II',
    durationMinutes: '20',
    resourceUrl: '',
    fileName: 'exploit.html',
    fileMimeType: 'text/html',
    fileDataUrl: 'data:text/html;base64,PGh0bWw+',
  });
  assert.equal(badMime.ok, false);

  const valid = validateTrainingModuleDraft({
    title: 'Arc Flash Safety Basics',
    category: 'Electrical Safety',
    summary: 'Essential clearance rules in switchyard.',
    content: 'Always maintain minimum safe approach distance and wear arc-rated PPE.',
    targetLocation: 'Switchyard',
    targetUnit: 'Common',
    targetStage: 'Stage II',
    durationMinutes: '20',
    resourceUrl: 'https://example.com/ntpc-training.pdf',
    fileName: 'arc-flash-checklist.pdf',
    fileMimeType: 'application/pdf',
    fileDataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
  });
  assert.equal(valid.ok, true);
});

test('computeAdminMetrics counts members, locations, training modules, attendance, and pending reports', () => {
  const fixedNow = new Date('2026-12-03T12:00:00.000Z');
  const todayKey = getTodayDateKey(fixedNow);
  const attendance = createSampleAttendance(fixedNow);
  const reports = createSampleReports(fixedNow);

  const metrics = computeAdminMetrics(
    SAMPLE_USERS,
    SAMPLE_LOCATIONS,
    SAMPLE_TRAINING_MODULES,
    attendance,
    reports,
    todayKey
  );

  assert.equal(metrics.totalEmployees, 3);
  assert.equal(metrics.totalLocations, 3);
  assert.equal(metrics.totalTrainingModules, 1);
  assert.equal(metrics.presentEmployees, 2); // Priya + Deepak
  assert.equal(metrics.absentEmployees, 1); // Michael
  assert.equal(metrics.currentlyOnDuty, 1); // Priya
  assert.equal(metrics.pendingSafetyReports, 1); // rep-2026-002
});

test('CSV export builders include Location, Sub Location, Unit, Stage and neutralize formulas', () => {
  const fixedNow = new Date('2026-12-03T12:00:00.000Z');
  const attCsv = buildAttendanceCsv(createSampleAttendance(fixedNow));
  assert.match(attCsv, /^Date,Employee ID,Employee Name,Location,Sub Location,Unit,Stage/);
  assert.match(attCsv, /Turbine Hall,TG Floor 12m Deck,Unit 7,Stage II/);

  const repCsv = buildSafetyReportsCsv([
    {
      ...createSampleReports(fixedNow)[0],
      description: '=CMD("danger"), checked PPE',
    },
  ]);
  assert.match(repCsv, /^Date,Employee ID,Employee Name,Category,Location,Sub Location,Unit,Stage/);
  assert.match(repCsv, /"'=CMD\(""danger""\), checked PPE"/);
});

test('status, shift duration, proximity, and filtering helpers work accurately', () => {
  assert.equal(getAttendanceStatus(undefined).code, 'not_checked_in');
  assert.equal(
    formatShiftDuration('2026-12-03T06:30:00.000Z', '2026-12-03T18:45:00.000Z'),
    '12h 15m'
  );
  assert.equal(calculateDistanceMeters(25.39882, 86.02194, 25.39882, 86.02194), 0);

  const loc = SAMPLE_LOCATIONS[0];
  const inside = evaluateSiteProximity(
    { latitude: loc.referenceLat + 0.0002, longitude: loc.referenceLng },
    loc,
    500
  );
  assert.ok(inside?.withinPerimeter);

  const fixedNow = new Date('2026-12-03T12:00:00.000Z');
  const records = createSampleAttendance(fixedNow);
  const unit7Only = filterAttendanceRecords(records, {
    employeeId: 'ALL',
    locationId: 'ALL',
    unit: 'Unit 7',
    stage: 'Stage II',
    status: 'on_duty',
    query: 'turbine',
  });
  assert.equal(unit7Only.length, 1);
  assert.equal(unit7Only[0].employeeName, 'Priya Nair');

  const uidMatch = getTodayAttendanceForEmployee(
    [{ ...records[0], uid: 'firebase-uid-1', employeeId: 'OLD-ID' }],
    'NEW-ID',
    records[0].dateKey,
    'firebase-uid-1'
  );
  assert.ok(uidMatch);

  const profileOk = validateProfileUpdateDraft({
    fullName: 'Michael Evans',
    jobTitle: 'Lead Safety Steward',
    department: 'Boiler Operations',
    shiftWindow: '06:30 – 18:30',
    certificationCode: 'OSHA-30',
    phone: '+91 9800001042',
    assignedLocationId: 'loc-boiler-u6',
    assignedLocation: 'Boiler Area',
    assignedSubLocation: 'Coal Mill Bay 2',
    assignedUnit: 'Unit 6',
    assignedStage: 'Stage II',
  });
  assert.equal(profileOk.ok, true);
});
