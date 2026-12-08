import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { DEMO_ASSETS } from '../data/demoData';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type {
  AttendancePunch,
  AttendanceRecord,
  AuditLogEntry,
  ProjectSite,
  SafetyReport,
  SafetyReportCategory,
  SafetyReportDraft,
  SafetyReportStatus,
  UserAccount,
  UserRole,
} from '../types/safety';

const MAX_PHOTO_CHARS = 44000;

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return new Date().toISOString();
}

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function sanitizeEmployeeId(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return cleaned.length >= 3 ? cleaned.slice(0, 32) : 'STW-1001';
}

export async function compressPhotoForFirestore(
  photoUrl?: string
): Promise<string | undefined> {
  if (!photoUrl) return undefined;
  if (!photoUrl.startsWith('data:image/')) {
    return photoUrl.slice(0, MAX_PHOTO_CHARS);
  }
  if (photoUrl.length <= MAX_PHOTO_CHARS) {
    return photoUrl;
  }
  if (typeof document === 'undefined') {
    return undefined;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxWidth = 360;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(undefined);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      let compressed = canvas.toDataURL('image/jpeg', 0.58);
      if (compressed.length > MAX_PHOTO_CHARS) {
        compressed = canvas.toDataURL('image/jpeg', 0.35);
      }
      resolve(compressed.length <= MAX_PHOTO_CHARS ? compressed : undefined);
    };
    img.onerror = () => resolve(undefined);
    img.src = photoUrl;
  });
}

async function resolveIsAdmin(firebaseUser: FirebaseUser): Promise<boolean> {
  if (
    firebaseUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
    firebaseUser.emailVerified
  ) {
    return true;
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export async function loadLiveProjects(): Promise<ProjectSite[]> {
  const projectsPath = 'projects';
  try {
    const q = query(collection(db, projectsPath), where('isActive', '==', true));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        code: String(data.code),
        name: String(data.name),
        location: String(data.location),
        defaultSiteArea: String(data.defaultSiteArea),
        leadSupervisor: String(data.leadSupervisor),
        referenceLat: Number(data.referenceLat),
        referenceLng: Number(data.referenceLng),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, projectsPath);
  }
}

export async function bootstrapLiveUser(
  firebaseUser: FirebaseUser
): Promise<{ user: UserAccount; projects: ProjectSite[] }> {
  const isAdminUser = await resolveIsAdmin(firebaseUser);
  const projects = await loadLiveProjects();

  const userPath = `users/${firebaseUser.uid}`;
  const contactPath = `users/${firebaseUser.uid}/private/contact`;

  let profileSnap;
  try {
    profileSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  let contactEmail = firebaseUser.email ?? 'steward@safetytrack.app';
  let contactPhone = 'Not provided';

  if (profileSnap.exists()) {
    try {
      const contactSnap = await getDoc(
        doc(db, 'users', firebaseUser.uid, 'private', 'contact')
      );
      if (contactSnap.exists()) {
        contactEmail = String(contactSnap.data().email ?? contactEmail);
        contactPhone = String(contactSnap.data().phone ?? contactPhone);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, contactPath);
    }

    const d = profileSnap.data();
    const effectiveRole: UserRole = isAdminUser
      ? 'admin'
      : d.role === 'admin'
      ? 'admin'
      : 'steward';

    return {
      projects,
      user: {
        id: firebaseUser.uid,
        employeeId: String(d.employeeId),
        password: '',
        fullName: String(d.fullName),
        role: effectiveRole,
        jobTitle: String(d.jobTitle),
        assignedProjectId: String(d.assignedProjectId),
        assignedSiteArea: String(d.assignedSiteArea),
        shiftWindow: String(d.shiftWindow),
        certificationCode: String(d.certificationCode),
        email: contactEmail,
        phone: contactPhone,
        avatarUrl: String(d.avatarUrl || DEMO_ASSETS.stewardAvatar),
      },
    };
  }

  // First-time user profile creation in live Cloud Firestore
  const defaultProject = projects[0];
  const role: UserRole = isAdminUser ? 'admin' : 'steward';
  const employeeId = sanitizeEmployeeId(
    isAdminUser
      ? `ADM-${firebaseUser.uid.slice(0, 4)}`
      : `STW-${firebaseUser.uid.slice(0, 4)}`
  );
  const fullName = clampString(
    firebaseUser.displayName || (isAdminUser ? 'HSE Administrator' : 'Field Safety Steward'),
    100
  );
  const avatarUrl = clampString(
    firebaseUser.photoURL || DEMO_ASSETS.stewardAvatar,
    500
  );

  const newProfile = {
    uid: firebaseUser.uid,
    employeeId,
    fullName: fullName.length >= 2 ? fullName : 'Safety Officer',
    role,
    jobTitle: isAdminUser ? 'HSE Operations Director' : 'Field Safety Steward',
    assignedProjectId: defaultProject ? defaultProject.id : 'unassigned',
    assignedSiteArea: defaultProject ? defaultProject.defaultSiteArea : 'Unassigned',
    shiftWindow: '06:30 – 18:30 (Day Shift)',
    certificationCode: isAdminUser ? 'CSP · ISO 45001' : 'OSHA-30 Certified',
    avatarUrl,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', firebaseUser.uid), newProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  try {
    await setDoc(doc(db, 'users', firebaseUser.uid, 'private', 'contact'), {
      uid: firebaseUser.uid,
      email: clampString(contactEmail, 160),
      phone: clampString(contactPhone, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, contactPath);
  }

  return {
    projects,
    user: {
      id: firebaseUser.uid,
      employeeId: newProfile.employeeId,
      password: '',
      fullName: newProfile.fullName,
      role: newProfile.role,
      jobTitle: newProfile.jobTitle,
      assignedProjectId: newProfile.assignedProjectId,
      assignedSiteArea: newProfile.assignedSiteArea,
      shiftWindow: newProfile.shiftWindow,
      certificationCode: newProfile.certificationCode,
      email: contactEmail,
      phone: contactPhone,
      avatarUrl: newProfile.avatarUrl,
    },
  };
}

export function subscribeLiveWorkspace(
  user: UserAccount,
  callbacks: {
    onProjects: (projects: ProjectSite[]) => void;
    onUsers: (users: UserAccount[]) => void;
    onAttendance: (records: AttendanceRecord[]) => void;
    onReports: (reports: SafetyReport[]) => void;
    onAuditLogs: (logs: AuditLogEntry[]) => void;
    onError: (err: Error) => void;
  }
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];
  const isAdmin = user.role === 'admin';

  // 1. Projects
  const projectsQuery = query(
    collection(db, 'projects'),
    where('isActive', '==', true)
  );
  unsubs.push(
    onSnapshot(
      projectsQuery,
      (snap) => {
        const list: ProjectSite[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              code: String(data.code),
              name: String(data.name),
              location: String(data.location),
              defaultSiteArea: String(data.defaultSiteArea),
              leadSupervisor: String(data.leadSupervisor),
              referenceLat: Number(data.referenceLat),
              referenceLng: Number(data.referenceLng),
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name));
        callbacks.onProjects(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'projects');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  // 2. Users (Admin sees all registered employees; steward sees own profile)
  const usersQuery = isAdmin
    ? collection(db, 'users')
    : query(collection(db, 'users'), where('uid', '==', user.id));
  unsubs.push(
    onSnapshot(
      usersQuery,
      (snap) => {
        const list: UserAccount[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              employeeId: String(data.employeeId),
              password: '',
              fullName: String(data.fullName),
              role: (data.role === 'admin' ? 'admin' : 'steward') as UserRole,
              jobTitle: String(data.jobTitle),
              assignedProjectId: String(data.assignedProjectId),
              assignedSiteArea: String(data.assignedSiteArea),
              shiftWindow: String(data.shiftWindow),
              certificationCode: String(data.certificationCode),
              email: d.id === user.id ? user.email : 'Private',
              phone: d.id === user.id ? user.phone : 'Private',
              avatarUrl: String(data.avatarUrl || DEMO_ASSETS.stewardAvatar),
            };
          })
          .sort((a, b) => a.fullName.localeCompare(b.fullName));
        callbacks.onUsers(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'users');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  // 3. Attendance records
  const attendanceQuery = isAdmin
    ? collection(db, 'attendance')
    : query(collection(db, 'attendance'), where('uid', '==', user.id));
  unsubs.push(
    onSnapshot(
      attendanceQuery,
      (snap) => {
        const list: AttendanceRecord[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              uid: String(data.uid),
              employeeId: String(data.employeeId),
              employeeName: String(data.employeeName),
              projectId: String(data.projectId),
              projectName: String(data.projectName),
              dateKey: String(data.dateKey),
              checkIn: data.checkIn as AttendancePunch | undefined,
              checkOut: data.checkOut as AttendancePunch | undefined,
              isDemoSessionEntry: false,
            };
          })
          .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
        callbacks.onAttendance(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'attendance');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  // 4. Safety Reports
  const reportsQuery = isAdmin
    ? collection(db, 'safety_reports')
    : query(collection(db, 'safety_reports'), where('uid', '==', user.id));
  unsubs.push(
    onSnapshot(
      reportsQuery,
      (snap) => {
        const list: SafetyReport[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              uid: String(data.uid),
              employeeId: String(data.employeeId),
              employeeName: String(data.employeeName),
              category: data.category as SafetyReportCategory,
              projectId: String(data.projectId),
              projectName: String(data.projectName),
              siteArea: String(data.siteArea),
              description: String(data.description),
              correctiveAction: String(data.correctiveAction),
              photoUrl: data.photoUrl ? String(data.photoUrl) : undefined,
              submittedAtIso: toIsoString(data.createdAt),
              dateKey: String(data.dateKey),
              status: data.status as SafetyReportStatus,
              reviewedBy: data.reviewedBy ? String(data.reviewedBy) : undefined,
              isDemoSessionEntry: false,
            };
          })
          .sort((a, b) => b.submittedAtIso.localeCompare(a.submittedAtIso));
        callbacks.onReports(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'safety_reports');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  // 5. Audit Logs
  const auditQuery = isAdmin
    ? collection(db, 'audit_logs')
    : query(collection(db, 'audit_logs'), where('actorUid', '==', user.id));
  unsubs.push(
    onSnapshot(
      auditQuery,
      (snap) => {
        const list: AuditLogEntry[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              timestampIso: toIsoString(data.createdAt),
              actorUid: String(data.actorUid),
              actorEmployeeId: String(data.actorEmployeeId),
              actorName: String(data.actorName),
              action: String(data.action),
              target: String(data.target),
              outcome: data.outcome as AuditLogEntry['outcome'],
              detail: String(data.detail),
            };
          })
          .sort((a, b) => b.timestampIso.localeCompare(a.timestampIso));
        callbacks.onAuditLogs(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'audit_logs');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}

export async function recordLiveAttendanceInFirestore(
  user: UserAccount,
  project: ProjectSite,
  action: 'IN' | 'OUT',
  dateKey: string,
  punch: AttendancePunch
): Promise<{ ok: boolean; error?: string }> {
  const attendanceId = `${user.id}_${dateKey}`;
  const path = `attendance/${attendanceId}`;
  const docRef = doc(db, 'attendance', attendanceId);

  const safePhoto = await compressPhotoForFirestore(punch.photoUrl);
  if (!safePhoto) {
    return {
      ok: false,
      error: 'Unable to process verification photo. Retake or upload a smaller image.',
    };
  }

  const verifiedPunch: AttendancePunch = {
    timestampIso: punch.timestampIso,
    photoUrl: safePhoto,
    photoSourceLabel: clampString(punch.photoSourceLabel || 'Live Camera Photo', 120),
    gps: {
      latitude: Number(punch.gps.latitude),
      longitude: Number(punch.gps.longitude),
      accuracyMeters: Math.max(0.1, Math.min(5000, Number(punch.gps.accuracyMeters))),
      capturedAtIso: punch.gps.capturedAtIso,
      source: punch.gps.source,
    },
    validationStatus: 'server_verified',
  };

  try {
    await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(docRef);

      if (action === 'IN') {
        if (existingSnap.exists()) {
          throw new Error(
            'Duplicate Attendance IN blocked by server: you have already checked IN for today.'
          );
        }
        tx.set(docRef, {
          uid: user.id,
          employeeId: sanitizeEmployeeId(user.employeeId),
          employeeName: clampString(user.fullName, 100),
          projectId: project.id,
          projectName: clampString(project.name, 120),
          dateKey,
          status: 'on_duty',
          checkIn: verifiedPunch,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        if (!existingSnap.exists()) {
          throw new Error(
            'Invalid Attendance OUT blocked by server: you must submit Attendance IN first.'
          );
        }
        if (existingSnap.data().status === 'shift_completed') {
          throw new Error(
            'Duplicate Attendance OUT blocked by server: your shift is already completed.'
          );
        }
        tx.update(docRef, {
          checkOut: verifiedPunch,
          status: 'shift_completed',
          updatedAt: serverTimestamp(),
        });
      }
    });

    await appendLiveAuditLog(
      user,
      `Attendance ${action} Confirmed`,
      project.name,
      'confirmed',
      `Server-validated foreground GPS (±${verifiedPunch.gps.accuracyMeters.toFixed(1)} m) and private photo record.`
    );

    return { ok: true };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Duplicate Attendance') ||
        error.message.includes('Invalid Attendance'))
    ) {
      return { ok: false, error: error.message };
    }
    handleFirestoreError(
      error,
      action === 'IN' ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function updateLiveAttendanceRecord(
  adminUser: UserAccount,
  record: AttendanceRecord,
  updates: {
    projectId: string;
    projectName: string;
    status: 'on_duty' | 'shift_completed';
  }
): Promise<void> {
  const path = `attendance/${record.id}`;
  const payload: Record<string, unknown> = {
    projectId: updates.projectId,
    projectName: clampString(updates.projectName, 120),
    status: updates.status,
    updatedAt: serverTimestamp(),
  };

  if (updates.status === 'on_duty' && record.checkOut) {
    payload.checkOut = deleteField();
  }

  try {
    await updateDoc(doc(db, 'attendance', record.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await appendLiveAuditLog(
    adminUser,
    'Attendance Record Edited',
    `${record.employeeName} · ${record.dateKey}`,
    'reviewed',
    `Admin updated project to ${updates.projectName} and status to ${updates.status}.`
  );
}

export async function deleteLiveAttendanceRecord(
  adminUser: UserAccount,
  record: AttendanceRecord
): Promise<void> {
  const path = `attendance/${record.id}`;
  try {
    await deleteDoc(doc(db, 'attendance', record.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  await appendLiveAuditLog(
    adminUser,
    'Attendance Record Deleted',
    `${record.employeeName} · ${record.dateKey}`,
    'reviewed',
    `Admin removed attendance record for ${record.projectName}.`
  );
}

export async function submitLiveSafetyReport(
  user: UserAccount,
  project: ProjectSite,
  draft: SafetyReportDraft,
  dateKey: string
): Promise<{ ok: boolean; error?: string }> {
  const reportId = `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `safety_reports/${reportId}`;

  const safePhoto = await compressPhotoForFirestore(draft.photoUrl);

  const payload: Record<string, unknown> = {
    uid: user.id,
    employeeId: sanitizeEmployeeId(user.employeeId),
    employeeName: clampString(user.fullName, 100),
    category: draft.category,
    projectId: project.id,
    projectName: clampString(project.name, 120),
    siteArea: clampString(draft.siteArea, 120),
    description: clampString(draft.description, 2000),
    correctiveAction: clampString(draft.correctiveAction, 2000),
    dateKey,
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (safePhoto) {
    payload.photoUrl = safePhoto;
  }

  try {
    await setDoc(doc(db, 'safety_reports', reportId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  await appendLiveAuditLog(
    user,
    'Safety Report Submitted',
    `${draft.category} · ${project.name}`,
    'confirmed',
    `Persisted to Cloud Firestore for ${clampString(draft.siteArea, 120)}.`
  );

  return { ok: true };
}

export async function reviewLiveSafetyReport(
  adminUser: UserAccount,
  report: SafetyReport,
  nextStatus: SafetyReportStatus
): Promise<void> {
  const path = `safety_reports/${report.id}`;
  try {
    await updateDoc(doc(db, 'safety_reports', report.id), {
      status: nextStatus,
      reviewedBy: clampString(adminUser.fullName, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await appendLiveAuditLog(
    adminUser,
    nextStatus === 'approved' ? 'Safety Report Approved' : 'Follow-up Requested',
    `${report.category} · ${report.projectName}`,
    'reviewed',
    `Admin updated status to ${nextStatus} for ${report.employeeName}.`
  );
}

export interface SafetyReportAdminUpdates {
  category: SafetyReportCategory;
  projectId: string;
  projectName: string;
  siteArea: string;
  description: string;
  correctiveAction: string;
  status: SafetyReportStatus;
}

export async function updateLiveSafetyReport(
  adminUser: UserAccount,
  report: SafetyReport,
  updates: SafetyReportAdminUpdates
): Promise<void> {
  const path = `safety_reports/${report.id}`;
  try {
    await updateDoc(doc(db, 'safety_reports', report.id), {
      category: updates.category,
      projectId: updates.projectId,
      projectName: clampString(updates.projectName, 120),
      siteArea: clampString(updates.siteArea, 120),
      description: clampString(updates.description, 2000),
      correctiveAction: clampString(updates.correctiveAction, 2000),
      status: updates.status,
      reviewedBy: clampString(adminUser.fullName, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await appendLiveAuditLog(
    adminUser,
    'Safety Report Edited',
    `${updates.category} · ${updates.projectName}`,
    'reviewed',
    `Admin modified report ${report.id} (status: ${updates.status}).`
  );
}

export async function deleteLiveSafetyReport(
  adminUser: UserAccount,
  report: SafetyReport
): Promise<void> {
  const path = `safety_reports/${report.id}`;
  try {
    await deleteDoc(doc(db, 'safety_reports', report.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  await appendLiveAuditLog(
    adminUser,
    'Safety Report Deleted',
    `${report.category} · ${report.projectName}`,
    'reviewed',
    `Admin deleted safety report submitted by ${report.employeeName}.`
  );
}

export async function appendLiveAuditLog(
  user: UserAccount,
  action: string,
  target: string,
  outcome: 'confirmed' | 'blocked' | 'reviewed',
  detail: string
): Promise<void> {
  const logId = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `audit_logs/${logId}`;
  try {
    await setDoc(doc(db, 'audit_logs', logId), {
      actorUid: user.id,
      actorEmployeeId: sanitizeEmployeeId(user.employeeId),
      actorName: clampString(user.fullName, 100),
      action: clampString(action, 120),
      target: clampString(target, 160),
      outcome,
      detail: clampString(detail, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createLiveProject(
  adminUser: UserAccount,
  project: Omit<ProjectSite, 'id'>
): Promise<ProjectSite> {
  const slug = project.code
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');
  const projectId = `proj-${slug}-${Date.now().toString(36).slice(-4)}`;
  const path = `projects/${projectId}`;

  const cleanCode = project.code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
  const payload = {
    code: cleanCode,
    name: clampString(project.name, 120),
    location: clampString(project.location, 160),
    defaultSiteArea: clampString(project.defaultSiteArea, 120),
    leadSupervisor: clampString(project.leadSupervisor, 100),
    referenceLat: Number(project.referenceLat),
    referenceLng: Number(project.referenceLng),
    isActive: true,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'projects', projectId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  await appendLiveAuditLog(
    adminUser,
    'Project Created',
    `${payload.name} (${payload.code})`,
    'confirmed',
    `Initialized project site at ${payload.location}.`
  );

  return {
    id: projectId,
    code: payload.code,
    name: payload.name,
    location: payload.location,
    defaultSiteArea: payload.defaultSiteArea,
    leadSupervisor: payload.leadSupervisor,
    referenceLat: payload.referenceLat,
    referenceLng: payload.referenceLng,
  };
}

export async function updateLiveProject(
  adminUser: UserAccount,
  projectId: string,
  project: Omit<ProjectSite, 'id'>
): Promise<void> {
  const path = `projects/${projectId}`;
  const cleanCode = project.code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
  const payload = {
    code: cleanCode,
    name: clampString(project.name, 120),
    location: clampString(project.location, 160),
    defaultSiteArea: clampString(project.defaultSiteArea, 120),
    leadSupervisor: clampString(project.leadSupervisor, 100),
    referenceLat: Number(project.referenceLat),
    referenceLng: Number(project.referenceLng),
    isActive: true,
  };

  try {
    await updateDoc(doc(db, 'projects', projectId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await appendLiveAuditLog(
    adminUser,
    'Project Updated',
    `${payload.name} (${payload.code})`,
    'reviewed',
    `Admin updated site details for ${payload.location}.`
  );
}

export async function deleteLiveProject(
  adminUser: UserAccount,
  project: ProjectSite
): Promise<void> {
  const path = `projects/${project.id}`;
  try {
    await deleteDoc(doc(db, 'projects', project.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  await appendLiveAuditLog(
    adminUser,
    'Project Deleted',
    `${project.name} (${project.code})`,
    'reviewed',
    `Admin permanently removed project site ${project.code}.`
  );
}

export interface EmployeeAssignmentUpdates {
  fullName: string;
  employeeId: string;
  jobTitle: string;
  certificationCode: string;
  assignedProjectId: string;
  assignedSiteArea: string;
  shiftWindow: string;
  role: UserRole;
}

export async function updateLiveEmployeeAssignment(
  adminUser: UserAccount,
  targetUser: UserAccount,
  updates: EmployeeAssignmentUpdates,
  projectName: string
): Promise<void> {
  const userPath = `users/${targetUser.id}`;
  const cleanEmpId = sanitizeEmployeeId(updates.employeeId);
  try {
    await updateDoc(doc(db, 'users', targetUser.id), {
      fullName: clampString(updates.fullName, 100),
      employeeId: cleanEmpId,
      jobTitle: clampString(updates.jobTitle, 100),
      certificationCode: clampString(updates.certificationCode, 120),
      assignedProjectId: updates.assignedProjectId || 'unassigned',
      assignedSiteArea: clampString(updates.assignedSiteArea, 120),
      shiftWindow: clampString(updates.shiftWindow, 80),
      role: updates.role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  // Sync /admins/{uid} grant document when role changes
  if (updates.role !== targetUser.role && targetUser.id !== adminUser.id) {
    const adminPath = `admins/${targetUser.id}`;
    try {
      if (updates.role === 'admin') {
        await setDoc(doc(db, 'admins', targetUser.id), {
          uid: targetUser.id,
          grantedBy: adminUser.id,
          createdAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'admins', targetUser.id));
      }
    } catch (error) {
      handleFirestoreError(
        error,
        updates.role === 'admin' ? OperationType.CREATE : OperationType.DELETE,
        adminPath
      );
    }
  }

  await appendLiveAuditLog(
    adminUser,
    'Employee Updated',
    `${clampString(updates.fullName, 100)} (${cleanEmpId})`,
    'reviewed',
    `Updated profile/assignment: ${projectName} · ${clampString(updates.assignedSiteArea, 120)} (${updates.role}).`
  );
}

export async function deleteLiveEmployee(
  adminUser: UserAccount,
  targetUser: UserAccount
): Promise<void> {
  if (targetUser.id === adminUser.id) {
    throw new Error('You cannot delete your own active administrator account.');
  }

  // Delete isolated private contact doc if present
  try {
    await deleteDoc(doc(db, 'users', targetUser.id, 'private', 'contact'));
  } catch {
    // Ignore if private contact did not exist
  }

  // Delete admin grant doc if present
  if (targetUser.role === 'admin') {
    try {
      await deleteDoc(doc(db, 'admins', targetUser.id));
    } catch {
      // Ignore if not present
    }
  }

  const userPath = `users/${targetUser.id}`;
  try {
    await deleteDoc(doc(db, 'users', targetUser.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, userPath);
  }

  await appendLiveAuditLog(
    adminUser,
    'Employee Deleted',
    `${targetUser.fullName} (${targetUser.employeeId})`,
    'reviewed',
    'Admin removed employee profile and revoked access.'
  );
}

export async function updateLiveOwnProfile(
  user: UserAccount,
  updates: {
    fullName: string;
    jobTitle: string;
    certificationCode: string;
    phone: string;
  }
): Promise<void> {
  const userPath = `users/${user.id}`;
  const contactPath = `users/${user.id}/private/contact`;

  try {
    await updateDoc(doc(db, 'users', user.id), {
      fullName: clampString(updates.fullName, 100),
      jobTitle: clampString(updates.jobTitle, 100),
      certificationCode: clampString(updates.certificationCode, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  try {
    const contactRef = doc(db, 'users', user.id, 'private', 'contact');
    const existingContact = await getDoc(contactRef);
    if (existingContact.exists()) {
      await updateDoc(contactRef, {
        email: clampString(user.email, 160),
        phone: clampString(updates.phone, 40),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(contactRef, {
        uid: user.id,
        email: clampString(user.email, 160),
        phone: clampString(updates.phone, 40),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, contactPath);
  }

  await appendLiveAuditLog(
    user,
    'Profile Updated',
    user.employeeId,
    'confirmed',
    'Updated employee credentials and private contact information.'
  );
}
