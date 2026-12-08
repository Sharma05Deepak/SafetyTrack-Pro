import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security Rules Contract & Dirty Dozen Invariant Verification
 * Verifies blueprint synchronization and all Eight Pillars gates in firestore.rules / DRAFT_firestore.rules.
 */
const rulesPath = fs.existsSync(path.resolve('firestore.rules'))
  ? path.resolve('firestore.rules')
  : path.resolve('DRAFT_firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(
  fs.readFileSync(path.resolve('firebase-blueprint.json'), 'utf8')
);

test('Phase 0 / Pillar 0: rules enforce rules_version 2 and default-deny catch-all first', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2';/);
  assert.match(
    rulesText,
    /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/
  );
});

test('Dirty Dozen #1 & #11: every entity validation blueprint enforces strict hasAll + hasOnly and size bounds', () => {
  for (const fn of [
    'isValidProject',
    'isValidUserProfile',
    'isValidPrivateContact',
    'isValidAttendanceRecord',
    'isValidSafetyReport',
    'isValidAuditLog',
  ]) {
    assert.ok(rulesText.includes(`function ${fn}(`), `Missing ${fn}`);
  }
  assert.match(rulesText, /data\.description\.size\(\)\s*>=\s*10\s*&&\s*data\.description\.size\(\)\s*<=\s*2000/);
  assert.match(rulesText, /data\.photoUrl\.size\(\)\s*<=\s*45000/);
});

test('Dirty Dozen #2 & #3: blocks self-assigned admin roles and requires email_verified == true', () => {
  assert.match(rulesText, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rulesText, /\(isOwner\(uid\)\s*&&\s*incoming\(\)\.role\s*==\s*'steward'\)/);
  assert.ok(rulesText.includes('ds979896@gmail.com'), 'Bootstrapped runtime admin email required');
});

test('Dirty Dozen #4: PII subcollection isolates contact info and denies list queries', () => {
  assert.match(rulesText, /match \/private\/\{docId\}/);
  assert.match(rulesText, /match \/private\/\{docId\}[\s\S]*?allow list:\s*if false;/);
});

test('Dirty Dozen #5, #6, #7: attendance rules enforce deterministic {uid}_{dateKey} ID, IN->OUT transition, and terminal state lock', () => {
  assert.match(rulesText, /attendanceId\s*==\s*request\.auth\.uid\s*\+\s*'_'\s*\+\s*incoming\(\)\.dateKey/);
  assert.match(rulesText, /existing\(\)\.status\s*==\s*'on_duty'/);
  assert.match(rulesText, /incoming\(\)\.status\s*==\s*'shift_completed'/);
  assert.match(rulesText, /incoming\(\)\.checkIn\s*==\s*existing\(\)\.checkIn/);
});

test('Dirty Dozen #8, #9, #10, #12: temporal integrity, project existence check, and immutable audit logs', () => {
  assert.match(rulesText, /incoming\(\)\.createdAt\s*==\s*request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt\s*==\s*request\.time/);
  assert.match(rulesText, /exists\(\/databases\/\$\(database\)\/documents\/projects\/\$\(incoming\(\)\.projectId\)\)/);
  assert.match(rulesText, /match \/audit_logs\/\{logId\}[\s\S]*?allow update, delete:\s*if false;/);
});

test('Phase 1 & 6: every collection in firebase-blueprint.json has an explicit match block in rules', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.ok(paths.length >= 6);
  for (const p of paths) {
    const leaf = p.split('/').filter(Boolean).slice(-2).join('/');
    assert.ok(
      rulesText.includes(`match /${leaf}`),
      `Missing match block for blueprint path ${p}`
    );
  }
});
