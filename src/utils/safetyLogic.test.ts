import test from 'node:test';
import assert from 'node:assert/strict';
import {
  authenticateDemoUser,
  buildAttendanceCsv,
  buildSafetyReportsCsv,
  calculateDistanceMeters,
  canAccessScreen,
  computeAdminMetrics,
  evaluateSiteProximity,
  filterAttendanceRecords,
  formatShiftDuration,
  getAttendanceStatus,
  getTodayAttendanceForEmployee,
  validateAttendanceSubmission,
  validateNewProjectDraft,
  validateProfileUpdateDraft,
  validateSafetyReportDraft,
} from './safetyLogic';
import {
  createInitialDemoAttendance,
  createInitialDemoReports,
  DEMO_PROJECTS,
  DEMO_USERS,
  getTodayDateKey,
} from '../data/demoData';
import type { AttendanceRecord, GpsFix } from '../types/safety';

const sampleGps: GpsFix = {
  latitude: 29.73482,
  longitude: -95.01944,
  accuracyMeters: 5.5,
  capturedAtIso: '2026-12-03T08:00:00.000Z',
  source: 'demo_site_gps',
};

test('authenticateDemoUser validates credentials and normalizes Employee ID', () => {
  const emptyId = authenticateDemoUser('', 'safety2026', DEMO_USERS);
  assert.equal(emptyId.ok, false);

  const wrongPass = authenticateDemoUser('STW-1042', 'wrong', DEMO_USERS);
  assert.equal(wrongPass.ok, false);

  const validLowercase = authenticateDemoUser('stw-1042', 'safety2026', DEMO_USERS);
  assert.equal(validLowercase.ok, true);
  if (validLowercase.ok) {
    assert.equal(validLowercase.user.fullName, 'Michael Evans');
    assert.equal(validLowercase.user.role, 'steward');
  }
});

test('RBAC restricts Admin Dashboard to admin role only', () => {
  assert.equal(canAccessScreen('steward', 'admin'), false);
  assert.equal(canAccessScreen('steward', 'attendance'), true);
  assert.equal(canAccessScreen('admin', 'admin'), true);
});

test('attendance validation prevents duplicate IN and invalid OUT', () => {
  // Invalid OUT before IN
  const outWithoutIn = validateAttendanceSubmission(
    'OUT',
    undefined,
    'data:image/jpeg;base64,abc',
    sampleGps
  );
  assert.equal(outWithoutIn.ok, false);
  assert.match(outWithoutIn.error ?? '', /Invalid Attendance OUT/i);

  // Missing photo blocks IN
  const inNoPhoto = validateAttendanceSubmission('IN', undefined, null, sampleGps);
  assert.equal(inNoPhoto.ok, false);

  // Missing GPS blocks IN
  const inNoGps = validateAttendanceSubmission('IN', undefined, '/photo.jpg', null);
  assert.equal(inNoGps.ok, false);

  // Valid IN passes
  const validIn = validateAttendanceSubmission('IN', undefined, '/photo.jpg', sampleGps);
  assert.equal(validIn.ok, true);

  // Duplicate IN blocked when already checked in
  const checkedInRecord: AttendanceRecord = {
    id: 'att-1',
    employeeId: 'STW-1042',
    employeeName: 'Michael Evans',
    projectId: 'proj-north-ridge',
    projectName: 'North Ridge Refinery',
    dateKey: '2026-12-03',
    checkIn: {
      timestampIso: '2026-12-03T06:30:00.000Z',
      photoUrl: '/photo.jpg',
      photoSourceLabel: 'Live',
      gps: sampleGps,
      validationStatus: 'demo_verified',
    },
  };

  const duplicateIn = validateAttendanceSubmission('IN', checkedInRecord, '/photo.jpg', sampleGps);
  assert.equal(duplicateIn.ok, false);
  assert.match(duplicateIn.error ?? '', /Duplicate Attendance IN/i);

  // Valid OUT passes when checked in
  const validOut = validateAttendanceSubmission('OUT', checkedInRecord, '/photo.jpg', sampleGps);
  assert.equal(validOut.ok, true);

  // Duplicate OUT blocked after checkout
  const completedRecord: AttendanceRecord = {
    ...checkedInRecord,
    checkOut: checkedInRecord.checkIn,
  };
  const duplicateOut = validateAttendanceSubmission('OUT', completedRecord, '/photo.jpg', sampleGps);
  assert.equal(duplicateOut.ok, false);
  assert.match(duplicateOut.error ?? '', /Duplicate Attendance OUT/i);
});

test('safety report validation rejects incomplete drafts and accepts valid submissions', () => {
  const missingCategory = validateSafetyReportDraft({
    category: '',
    projectId: 'proj-north-ridge',
    siteArea: 'Unit 4',
    description: 'Valid description over ten characters.',
    correctiveAction: 'Fixed immediately.',
  });
  assert.equal(missingCategory.ok, false);

  const shortDesc = validateSafetyReportDraft({
    category: 'PPE Compliance',
    projectId: 'proj-north-ridge',
    siteArea: 'Unit 4',
    description: 'Too short',
    correctiveAction: 'Issued replacement gloves.',
  });
  assert.equal(shortDesc.ok, false);

  const valid = validateSafetyReportDraft({
    category: 'Emergency Drill',
    projectId: 'proj-north-ridge',
    siteArea: 'Unit 4 Muster Point',
    description: 'Completed scheduled gas release evacuation drill in 4m 18s.',
    correctiveAction: 'Updated muster headcount board for contractor crew B.',
  });
  assert.equal(valid.ok, true);
});

test('computeAdminMetrics accurately counts workforce attendance and pending reports', () => {
  const fixedNow = new Date('2026-12-03T12:00:00.000Z');
  const todayKey = getTodayDateKey(fixedNow);
  const attendance = createInitialDemoAttendance(fixedNow);
  const reports = createInitialDemoReports(fixedNow);

  const metrics = computeAdminMetrics(
    DEMO_USERS,
    DEMO_PROJECTS,
    attendance,
    reports,
    todayKey
  );

  assert.equal(metrics.totalEmployees, 6);
  assert.equal(metrics.totalProjects, 3);
  assert.equal(metrics.presentEmployees, 4); // Priya, Daniel, Hannah (completed), Sarah
  assert.equal(metrics.absentEmployees, 2); // Michael, Kofi
  assert.equal(metrics.currentlyOnDuty, 3); // Priya, Daniel, Sarah
  assert.equal(metrics.pendingSafetyReports, 2); // rep-2026-002 & rep-2026-003
});

test('status and shift duration helpers format properly', () => {
  assert.equal(getAttendanceStatus(undefined).code, 'not_checked_in');
  assert.equal(
    formatShiftDuration('2026-12-03T06:30:00.000Z', '2026-12-03T18:45:00.000Z'),
    '12h 15m'
  );
});

test('validateNewProjectDraft enforces blueprint code format and valid coordinates', () => {
  const badCode = validateNewProjectDraft({
    code: 'bad code!',
    name: 'Bayou Refinery',
    location: 'Beaumont, TX',
    defaultSiteArea: 'Gate 1',
    leadSupervisor: 'Sarah Lindholm',
    referenceLat: '30.08',
    referenceLng: '-94.12',
  });
  assert.equal(badCode.ok, false);

  const badLat = validateNewProjectDraft({
    code: 'BAY-05',
    name: 'Bayou Refinery',
    location: 'Beaumont, TX',
    defaultSiteArea: 'Gate 1',
    leadSupervisor: 'Sarah Lindholm',
    referenceLat: '120',
    referenceLng: '-94.12',
  });
  assert.equal(badLat.ok, false);

  const valid = validateNewProjectDraft({
    code: 'BAY-05',
    name: 'Bayou Refinery',
    location: 'Beaumont, TX',
    defaultSiteArea: 'Unit 2 — Flare Deck',
    leadSupervisor: 'Sarah Lindholm',
    referenceLat: '30.0802',
    referenceLng: '-94.1266',
  });
  assert.equal(valid.ok, true);
});

test('validateProfileUpdateDraft rejects empty fields and accepts valid updates', () => {
  const emptyPhone = validateProfileUpdateDraft({
    fullName: 'Michael Evans',
    jobTitle: 'Senior Safety Steward',
    certificationCode: 'OSHA-30',
    phone: '',
  });
  assert.equal(emptyPhone.ok, false);

  const valid = validateProfileUpdateDraft({
    fullName: 'Michael Evans',
    jobTitle: 'Lead Safety Steward',
    certificationCode: 'OSHA-30 · NEBOSH IGC',
    phone: '+1 (713) 555-0199',
  });
  assert.equal(valid.ok, true);
});

test('CSV export builders escape quotes and neutralize spreadsheet formulas', () => {
  const fixedNow = new Date('2026-12-03T12:00:00.000Z');
  const attCsv = buildAttendanceCsv(createInitialDemoAttendance(fixedNow));
  assert.match(attCsv, /^Date,Employee ID,Employee Name,Project/);
  assert.match(attCsv, /Priya Nair/);

  const repCsv = buildSafetyReportsCsv([
    {
      ...createInitialDemoReports(fixedNow)[0],
      description: '=CMD("danger"), checked PPE',
    },
  ]);
  assert.match(repCsv, /"'=CMD\(""danger""\), checked PPE"/);
});

test('calculateDistanceMeters and evaluateSiteProximity accurately assess site geofence', () => {
  assert.equal(calculateDistanceMeters(29.73482, -95.01944, 29.73482, -95.01944), 0);

  // ~1 degree latitude is ~111.195 km
  const oneDeg = calculateDistanceMeters(29.0, -95.0, 30.0, -95.0);
  assert.ok(oneDeg > 110500 && oneDeg < 112000, `Expected ~111km, got ${oneDeg}`);

  const proj = DEMO_PROJECTS[0]; // North Ridge Refinery
  const inside = evaluateSiteProximity(
    { latitude: proj.referenceLat + 0.0002, longitude: proj.referenceLng },
    proj,
    500
  );
  assert.ok(inside);
  assert.equal(inside.withinPerimeter, true);
  assert.match(inside.summary, /Within 500 m perimeter/);

  const outside = evaluateSiteProximity(
    { latitude: proj.referenceLat + 0.02, longitude: proj.referenceLng },
    proj,
    500
  );
  assert.ok(outside);
  assert.equal(outside.withinPerimeter, false);
  assert.match(outside.summary, /Outside 500 m perimeter/);
});

test('filterAttendanceRecords filters by employee, project, status, and search text', () => {
  const fixedNow = new Date('2026-12-03T12:00:00.000Z');
  const records = createInitialDemoAttendance(fixedNow);

  const onDuty = filterAttendanceRecords(records, {
    employeeId: 'ALL',
    projectId: 'ALL',
    status: 'on_duty',
    query: '',
  });
  assert.equal(onDuty.length, 3); // Priya, Daniel, Sarah

  const completedHarbor = filterAttendanceRecords(records, {
    employeeId: 'ALL',
    projectId: 'proj-north-ridge',
    status: 'shift_completed',
    query: 'michael',
  });
  assert.equal(completedHarbor.length, 2); // Michael's 2 prior completed shifts

  const uidMatch = getTodayAttendanceForEmployee(
    [{ ...records[0], uid: 'firebase-uid-1', employeeId: 'OLD-ID' }],
    'NEW-ID',
    records[0].dateKey,
    'firebase-uid-1'
  );
  assert.ok(uidMatch);
});
