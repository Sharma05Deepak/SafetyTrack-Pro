import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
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
  MemberOnboardingDraft,
  ObservationLocation,
  SafetyReport,
  SafetyReportCategory,
  SafetyReportDraft,
  SafetyReportStatus,
  TrainingModule,
  TrainingModuleCategory,
  TrainingModuleDraft,
  UserAccount,
  UserRole,
} from '../types/safety';
import { formatLocationHierarchy, MAX_TRAINING_FILE_DATA_URL_CHARS } from '../utils/safetyLogic';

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

function sanitizeCode(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return cleaned.length >= 2 ? cleaned.slice(0, 24) : 'LOC-01';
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

export async function loadLiveLocations(): Promise<ObservationLocation[]> {
  const locationsPath = 'locations';
  try {
    const q = query(
      collection(db, locationsPath),
      where('isActive', '==', true),
      limit(250)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          code: String(data.code),
          location: String(data.location),
          subLocation: String(data.subLocation),
          unit: String(data.unit),
          stage: String(data.stage),
          leadSupervisor: String(data.leadSupervisor),
          referenceLat: Number(data.referenceLat),
          referenceLng: Number(data.referenceLng),
        };
      })
      .sort((a, b) => a.location.localeCompare(b.location));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, locationsPath);
  }
}

function mapUserDoc(
  id: string,
  d: Record<string, unknown>,
  email: string,
  phone: string,
  overrideRole?: UserRole
): UserAccount {
  const role: UserRole =
    overrideRole ?? (d.role === 'admin' ? 'admin' : 'steward');
  const assignedLocation = String(
    d.assignedLocation || d.assignedSiteArea || 'Unassigned'
  );
  const assignedSubLocation = String(d.assignedSubLocation || 'General Area');
  const assignedUnit = String(d.assignedUnit || 'Common');
  const assignedStage = String(d.assignedStage || 'Stage I');

  return {
    id,
    employeeId: String(d.employeeId || 'STW-1001'),
    password: '',
    fullName: String(d.fullName || 'Safety Officer'),
    role,
    jobTitle: String(d.jobTitle || 'Field Safety Steward'),
    department: String(d.department || 'Safety & Operations'),
    assignedLocationId: String(d.assignedLocationId || 'unassigned'),
    assignedLocation,
    assignedSubLocation,
    assignedUnit,
    assignedStage,
    assignedSiteArea: String(
      d.assignedSiteArea ||
        formatLocationHierarchy({
          location: assignedLocation,
          subLocation: assignedSubLocation,
          unit: assignedUnit,
          stage: assignedStage,
        })
    ),
    shiftWindow: String(d.shiftWindow || '06:30 – 18:30 (Day Shift)'),
    certificationCode: String(d.certificationCode || 'Plant Safety Induction'),
    email,
    phone,
    avatarUrl: String(d.avatarUrl || DEMO_ASSETS.stewardAvatar),
    profileCompleted:
      role === 'admin' ? true : Boolean(d.profileCompleted === true),
  };
}

export async function bootstrapLiveUser(
  firebaseUser: FirebaseUser
): Promise<{ user: UserAccount; locations: ObservationLocation[] }> {
  const isAdminUser = await resolveIsAdmin(firebaseUser);
  const locations = await loadLiveLocations();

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
      locations,
      user: mapUserDoc(
        firebaseUser.uid,
        d,
        contactEmail,
        contactPhone,
        effectiveRole
      ),
    };
  }

  // First-time user profile creation in live Cloud Firestore.
  // Non-admin members start with profileCompleted: false so onboarding prompts them
  // for their job details and allotted observation Location/Sub location/Unit/Stage.
  const defaultLoc = locations[0];
  const role: UserRole = isAdminUser ? 'admin' : 'steward';
  const employeeId = sanitizeEmployeeId(
    isAdminUser
      ? `ADM-${firebaseUser.uid.slice(0, 4)}`
      : `STW-${firebaseUser.uid.slice(0, 4)}`
  );
  const fullName = clampString(
    firebaseUser.displayName ||
      (isAdminUser ? 'HSE Administrator' : 'Field Safety Steward'),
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
    department: isAdminUser ? 'HSE Administration' : 'Plant Operations',
    assignedLocationId: defaultLoc ? defaultLoc.id : 'unassigned',
    assignedLocation: defaultLoc ? defaultLoc.location : 'Unassigned',
    assignedSubLocation: defaultLoc ? defaultLoc.subLocation : 'General Area',
    assignedUnit: defaultLoc ? defaultLoc.unit : 'Common',
    assignedStage: defaultLoc ? defaultLoc.stage : 'Stage I',
    assignedSiteArea: defaultLoc
      ? clampString(formatLocationHierarchy(defaultLoc), 120)
      : 'Unassigned',
    shiftWindow: '06:30 – 18:30 (Day Shift)',
    certificationCode: isAdminUser ? 'CSP · ISO 45001' : 'Plant Safety Induction',
    avatarUrl,
    profileCompleted: isAdminUser,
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
    locations,
    user: mapUserDoc(firebaseUser.uid, newProfile, contactEmail, contactPhone, role),
  };
}

export async function completeMemberOnboarding(
  user: UserAccount,
  draft: MemberOnboardingDraft
): Promise<UserAccount> {
  const userPath = `users/${user.id}`;
  const contactPath = `users/${user.id}/private/contact`;

  const cleanEmpId = sanitizeEmployeeId(draft.employeeId);
  const cleanLocation = clampString(draft.assignedLocation, 120);
  const cleanSubLocation = clampString(draft.assignedSubLocation, 120);
  const cleanUnit = clampString(draft.assignedUnit, 60);
  const cleanStage = clampString(draft.assignedStage, 60);
  const cleanSiteArea = clampString(
    formatLocationHierarchy({
      location: cleanLocation,
      subLocation: cleanSubLocation,
      unit: cleanUnit,
      stage: cleanStage,
    }),
    120
  );

  const updates = {
    employeeId: cleanEmpId,
    fullName: clampString(draft.fullName, 100),
    jobTitle: clampString(draft.jobTitle, 100),
    department: clampString(draft.department, 100),
    shiftWindow: clampString(draft.shiftWindow, 80),
    certificationCode: clampString(draft.certificationCode, 120),
    assignedLocationId: draft.assignedLocationId || 'unassigned',
    assignedLocation: cleanLocation,
    assignedSubLocation: cleanSubLocation,
    assignedUnit: cleanUnit,
    assignedStage: cleanStage,
    assignedSiteArea: cleanSiteArea,
    profileCompleted: true,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'users', user.id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  try {
    const contactRef = doc(db, 'users', user.id, 'private', 'contact');
    const existingContact = await getDoc(contactRef);
    const cleanPhone = clampString(draft.phone, 40);
    if (existingContact.exists()) {
      await updateDoc(contactRef, {
        email: clampString(user.email, 160),
        phone: cleanPhone,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(contactRef, {
        uid: user.id,
        email: clampString(user.email, 160),
        phone: cleanPhone,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, contactPath);
  }

  const completedUser: UserAccount = {
    ...user,
    employeeId: cleanEmpId,
    fullName: updates.fullName,
    jobTitle: updates.jobTitle,
    department: updates.department,
    shiftWindow: updates.shiftWindow,
    certificationCode: updates.certificationCode,
    phone: clampString(draft.phone, 40),
    assignedLocationId: updates.assignedLocationId,
    assignedLocation: cleanLocation,
    assignedSubLocation: cleanSubLocation,
    assignedUnit: cleanUnit,
    assignedStage: cleanStage,
    assignedSiteArea: cleanSiteArea,
    profileCompleted: true,
  };

  await appendLiveAuditLog(
    completedUser,
    'Member Onboarding Completed',
    cleanSiteArea,
    'confirmed',
    `${updates.jobTitle} (${updates.department}) registered for ${cleanSiteArea}.`
  );

  return completedUser;
}

export function subscribeLiveWorkspace(
  user: UserAccount,
  callbacks: {
    onLocations: (locations: ObservationLocation[]) => void;
    onTrainingModules: (modules: TrainingModule[]) => void;
    onUsers: (users: UserAccount[]) => void;
    onAttendance: (records: AttendanceRecord[]) => void;
    onReports: (reports: SafetyReport[]) => void;
    onAuditLogs: (logs: AuditLogEntry[]) => void;
    onError: (err: Error) => void;
  }
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];
  const isAdmin = user.role === 'admin';

  // 1. Observation Locations
  const locationsQuery = query(
    collection(db, 'locations'),
    where('isActive', '==', true),
    limit(250)
  );
  unsubs.push(
    onSnapshot(
      locationsQuery,
      (snap) => {
        const list: ObservationLocation[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              code: String(data.code),
              location: String(data.location),
              subLocation: String(data.subLocation),
              unit: String(data.unit),
              stage: String(data.stage),
              leadSupervisor: String(data.leadSupervisor),
              referenceLat: Number(data.referenceLat),
              referenceLng: Number(data.referenceLng),
            };
          })
          .sort((a, b) => a.location.localeCompare(b.location));
        callbacks.onLocations(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'locations');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  // 2. Safety Training Modules
  const trainingQuery = isAdmin
    ? query(collection(db, 'training_modules'), limit(150))
    : query(
        collection(db, 'training_modules'),
        where('isActive', '==', true),
        limit(150)
      );
  unsubs.push(
    onSnapshot(
      trainingQuery,
      (snap) => {
        const list: TrainingModule[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: String(data.title),
              category: data.category as TrainingModuleCategory,
              summary: String(data.summary),
              content: String(data.content),
              targetLocation: String(data.targetLocation),
              targetUnit: String(data.targetUnit),
              targetStage: String(data.targetStage),
              durationMinutes: Number(data.durationMinutes || 15),
              resourceUrl: data.resourceUrl ? String(data.resourceUrl) : undefined,
              fileName: data.fileName ? String(data.fileName) : undefined,
              fileMimeType: data.fileMimeType ? String(data.fileMimeType) : undefined,
              fileDataUrl: data.fileDataUrl ? String(data.fileDataUrl) : undefined,
              uploadedByUid: String(data.uploadedByUid),
              uploadedByName: String(data.uploadedByName),
              isActive: Boolean(data.isActive !== false),
              createdAtIso: toIsoString(data.createdAt),
              updatedAtIso: toIsoString(data.updatedAt),
            };
          })
          .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
        callbacks.onTrainingModules(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'training_modules');
        } catch (wrapped) {
          callbacks.onError(wrapped as Error);
        }
      }
    )
  );

  // 3. Users
  const usersQuery = isAdmin
    ? query(collection(db, 'users'), limit(250))
    : query(collection(db, 'users'), where('uid', '==', user.id), limit(1));
  unsubs.push(
    onSnapshot(
      usersQuery,
      (snap) => {
        const list: UserAccount[] = snap.docs
          .map((d) =>
            mapUserDoc(
              d.id,
              d.data(),
              d.id === user.id ? user.email : 'Private',
              d.id === user.id ? user.phone : 'Private'
            )
          )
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

  // 4. Attendance records
  const attendanceQuery = isAdmin
    ? query(collection(db, 'attendance'), limit(300))
    : query(collection(db, 'attendance'), where('uid', '==', user.id), limit(120));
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
              locationId: String(data.locationId ?? data.projectId ?? 'unassigned'),
              locationName: String(
                data.locationName ?? data.projectName ?? 'NTPC Barauni Plant'
              ),
              subLocation: String(data.subLocation ?? 'General Area'),
              unit: String(data.unit ?? 'Common'),
              stage: String(data.stage ?? 'Stage I'),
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

  // 5. Safety Reports
  const reportsQuery = isAdmin
    ? query(collection(db, 'safety_reports'), limit(300))
    : query(collection(db, 'safety_reports'), where('uid', '==', user.id), limit(120));
  unsubs.push(
    onSnapshot(
      reportsQuery,
      (snap) => {
        const list: SafetyReport[] = snap.docs
          .map((d) => {
            const data = d.data();
            const locationName = String(
              data.locationName ?? data.projectName ?? 'NTPC Barauni Plant'
            );
            const subLocation = String(
              data.subLocation ?? data.siteArea ?? 'General Area'
            );
            const unit = String(data.unit ?? 'Common');
            const stage = String(data.stage ?? 'Stage I');
            return {
              id: d.id,
              uid: String(data.uid),
              employeeId: String(data.employeeId),
              employeeName: String(data.employeeName),
              category: data.category as SafetyReportCategory,
              locationId: String(data.locationId ?? data.projectId ?? 'unassigned'),
              locationName,
              subLocation,
              unit,
              stage,
              siteArea: String(
                data.siteArea ||
                  formatLocationHierarchy({
                    location: locationName,
                    subLocation,
                    unit,
                    stage,
                  })
              ),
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

  // 6. Audit Logs
  const auditQuery = isAdmin
    ? query(collection(db, 'audit_logs'), limit(250))
    : query(collection(db, 'audit_logs'), where('actorUid', '==', user.id), limit(100));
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
  location: ObservationLocation,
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
          locationId: location.id,
          locationName: clampString(location.location, 120),
          subLocation: clampString(location.subLocation, 120),
          unit: clampString(location.unit, 60),
          stage: clampString(location.stage, 60),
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
      formatLocationHierarchy(location),
      'confirmed',
      `Server-validated foreground GPS (±${verifiedPunch.gps.accuracyMeters.toFixed(1)} m) and photo record.`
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
    locationId: string;
    locationName: string;
    subLocation: string;
    unit: string;
    stage: string;
    status: 'on_duty' | 'shift_completed';
  }
): Promise<void> {
  const path = `attendance/${record.id}`;
  const payload: Record<string, unknown> = {
    locationId: updates.locationId,
    locationName: clampString(updates.locationName, 120),
    subLocation: clampString(updates.subLocation, 120),
    unit: clampString(updates.unit, 60),
    stage: clampString(updates.stage, 60),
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
    `Admin updated location to ${formatLocationHierarchy(updates)} and status to ${updates.status}.`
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
    `Admin removed attendance record for ${formatLocationHierarchy(record)}.`
  );
}

export async function submitLiveSafetyReport(
  user: UserAccount,
  location: ObservationLocation,
  draft: SafetyReportDraft,
  dateKey: string
): Promise<{ ok: boolean; error?: string }> {
  const reportId = `rep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `safety_reports/${reportId}`;

  const safePhoto = await compressPhotoForFirestore(draft.photoUrl);
  const hierarchyLabel = clampString(
    formatLocationHierarchy({
      location: draft.locationName || location.location,
      subLocation: draft.subLocation || location.subLocation,
      unit: draft.unit || location.unit,
      stage: draft.stage || location.stage,
    }),
    120
  );

  const payload: Record<string, unknown> = {
    uid: user.id,
    employeeId: sanitizeEmployeeId(user.employeeId),
    employeeName: clampString(user.fullName, 100),
    category: draft.category,
    locationId: location.id,
    locationName: clampString(draft.locationName || location.location, 120),
    subLocation: clampString(draft.subLocation || location.subLocation, 120),
    unit: clampString(draft.unit || location.unit, 60),
    stage: clampString(draft.stage || location.stage, 60),
    siteArea: hierarchyLabel,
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
    `${draft.category} · ${hierarchyLabel}`,
    'confirmed',
    `Persisted to Cloud Firestore for ${hierarchyLabel}.`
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
    `${report.category} · ${report.locationName}`,
    'reviewed',
    `Admin updated status to ${nextStatus} for ${report.employeeName}.`
  );
}

export interface SafetyReportAdminUpdates {
  category: SafetyReportCategory;
  locationId: string;
  locationName: string;
  subLocation: string;
  unit: string;
  stage: string;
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
  const siteArea = clampString(
    formatLocationHierarchy({
      location: updates.locationName,
      subLocation: updates.subLocation,
      unit: updates.unit,
      stage: updates.stage,
    }),
    120
  );
  try {
    await updateDoc(doc(db, 'safety_reports', report.id), {
      category: updates.category,
      locationId: updates.locationId,
      locationName: clampString(updates.locationName, 120),
      subLocation: clampString(updates.subLocation, 120),
      unit: clampString(updates.unit, 60),
      stage: clampString(updates.stage, 60),
      siteArea,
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
    `${updates.category} · ${siteArea}`,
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
    `${report.category} · ${report.locationName}`,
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

// =========================================================================
// Observation Location CRUD (Location / Sub location / Unit / Stage)
// =========================================================================
export async function createLiveLocation(
  adminUser: UserAccount,
  loc: Omit<ObservationLocation, 'id'>
): Promise<ObservationLocation> {
  const slug = loc.code
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');
  const locationId = `loc-${slug}-${Date.now().toString(36).slice(-4)}`;
  const path = `locations/${locationId}`;

  const cleanCode = sanitizeCode(loc.code);
  const payload = {
    code: cleanCode,
    location: clampString(loc.location, 120),
    subLocation: clampString(loc.subLocation, 120),
    unit: clampString(loc.unit, 60),
    stage: clampString(loc.stage, 60),
    leadSupervisor: clampString(loc.leadSupervisor, 100),
    referenceLat: Number(loc.referenceLat),
    referenceLng: Number(loc.referenceLng),
    isActive: true,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'locations', locationId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  await appendLiveAuditLog(
    adminUser,
    'Observation Location Added',
    `${payload.location} · ${payload.subLocation} (${cleanCode})`,
    'confirmed',
    `Added ${payload.unit} / ${payload.stage} under supervisor ${payload.leadSupervisor}.`
  );

  return {
    id: locationId,
    code: payload.code,
    location: payload.location,
    subLocation: payload.subLocation,
    unit: payload.unit,
    stage: payload.stage,
    leadSupervisor: payload.leadSupervisor,
    referenceLat: payload.referenceLat,
    referenceLng: payload.referenceLng,
  };
}

export async function updateLiveLocation(
  adminUser: UserAccount,
  locationId: string,
  loc: Omit<ObservationLocation, 'id'>
): Promise<void> {
  const path = `locations/${locationId}`;
  const cleanCode = sanitizeCode(loc.code);
  const payload = {
    code: cleanCode,
    location: clampString(loc.location, 120),
    subLocation: clampString(loc.subLocation, 120),
    unit: clampString(loc.unit, 60),
    stage: clampString(loc.stage, 60),
    leadSupervisor: clampString(loc.leadSupervisor, 100),
    referenceLat: Number(loc.referenceLat),
    referenceLng: Number(loc.referenceLng),
    isActive: true,
  };

  try {
    await updateDoc(doc(db, 'locations', locationId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await appendLiveAuditLog(
    adminUser,
    'Observation Location Updated',
    `${payload.location} · ${payload.subLocation} (${cleanCode})`,
    'reviewed',
    `Admin updated ${payload.unit} / ${payload.stage}.`
  );
}

export async function deleteLiveLocation(
  adminUser: UserAccount,
  loc: ObservationLocation
): Promise<void> {
  const path = `locations/${loc.id}`;
  try {
    await deleteDoc(doc(db, 'locations', loc.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  await appendLiveAuditLog(
    adminUser,
    'Observation Location Deleted',
    `${loc.location} · ${loc.subLocation} (${loc.code})`,
    'reviewed',
    `Admin removed observation location ${loc.code}.`
  );
}

// =========================================================================
// Safety Training Module Upload & Management CRUD
// =========================================================================
export async function createLiveTrainingModule(
  adminUser: UserAccount,
  draft: TrainingModuleDraft
): Promise<void> {
  const moduleId = `trn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `training_modules/${moduleId}`;

  const payload: Record<string, unknown> = {
    title: clampString(draft.title, 140),
    category: draft.category,
    summary: clampString(draft.summary, 400),
    content: clampString(draft.content, 8000),
    targetLocation: clampString(draft.targetLocation, 120),
    targetUnit: clampString(draft.targetUnit, 60),
    targetStage: clampString(draft.targetStage, 60),
    durationMinutes: Math.max(1, Math.min(480, Number(draft.durationMinutes) || 15)),
    uploadedByUid: adminUser.id,
    uploadedByName: clampString(adminUser.fullName, 100),
    isActive: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const trimmedUrl = draft.resourceUrl.trim();
  if (trimmedUrl) {
    payload.resourceUrl = trimmedUrl.slice(0, 500);
  }
  if (
    draft.fileDataUrl &&
    draft.fileName &&
    draft.fileMimeType &&
    draft.fileDataUrl.length <= MAX_TRAINING_FILE_DATA_URL_CHARS
  ) {
    payload.fileName = clampString(draft.fileName, 160);
    payload.fileMimeType = clampString(draft.fileMimeType, 120);
    payload.fileDataUrl = draft.fileDataUrl;
  }

  try {
    await setDoc(doc(db, 'training_modules', moduleId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  await appendLiveAuditLog(
    adminUser,
    'Training Module Uploaded',
    clampString(draft.title, 140),
    'confirmed',
    `Published ${draft.category} module for ${draft.targetLocation} · ${draft.targetUnit} · ${draft.targetStage}.`
  );
}

export async function updateLiveTrainingModule(
  adminUser: UserAccount,
  moduleId: string,
  draft: TrainingModuleDraft,
  isActive = true
): Promise<void> {
  const path = `training_modules/${moduleId}`;

  const payload: Record<string, unknown> = {
    title: clampString(draft.title, 140),
    category: draft.category,
    summary: clampString(draft.summary, 400),
    content: clampString(draft.content, 8000),
    targetLocation: clampString(draft.targetLocation, 120),
    targetUnit: clampString(draft.targetUnit, 60),
    targetStage: clampString(draft.targetStage, 60),
    durationMinutes: Math.max(1, Math.min(480, Number(draft.durationMinutes) || 15)),
    uploadedByName: clampString(adminUser.fullName, 100),
    isActive,
    updatedAt: serverTimestamp(),
  };

  const trimmedUrl = draft.resourceUrl.trim();
  payload.resourceUrl = trimmedUrl ? trimmedUrl.slice(0, 500) : deleteField();

  if (
    draft.fileDataUrl &&
    draft.fileName &&
    draft.fileMimeType &&
    draft.fileDataUrl.length <= MAX_TRAINING_FILE_DATA_URL_CHARS
  ) {
    payload.fileName = clampString(draft.fileName, 160);
    payload.fileMimeType = clampString(draft.fileMimeType, 120);
    payload.fileDataUrl = draft.fileDataUrl;
  } else {
    payload.fileName = deleteField();
    payload.fileMimeType = deleteField();
    payload.fileDataUrl = deleteField();
  }

  try {
    await updateDoc(doc(db, 'training_modules', moduleId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }

  await appendLiveAuditLog(
    adminUser,
    'Training Module Updated',
    clampString(draft.title, 140),
    'reviewed',
    `Admin updated training module (${draft.category}).`
  );
}

export async function deleteLiveTrainingModule(
  adminUser: UserAccount,
  mod: TrainingModule
): Promise<void> {
  const path = `training_modules/${mod.id}`;
  try {
    await deleteDoc(doc(db, 'training_modules', mod.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  await appendLiveAuditLog(
    adminUser,
    'Training Module Deleted',
    mod.title,
    'reviewed',
    `Admin removed safety training module (${mod.category}).`
  );
}

// =========================================================================
// Employee / Member Management
// =========================================================================
export interface EmployeeAssignmentUpdates {
  fullName: string;
  employeeId: string;
  jobTitle: string;
  department: string;
  certificationCode: string;
  assignedLocationId: string;
  assignedLocation: string;
  assignedSubLocation: string;
  assignedUnit: string;
  assignedStage: string;
  shiftWindow: string;
  role: UserRole;
}

export async function updateLiveEmployeeAssignment(
  adminUser: UserAccount,
  targetUser: UserAccount,
  updates: EmployeeAssignmentUpdates
): Promise<void> {
  const userPath = `users/${targetUser.id}`;
  const cleanEmpId = sanitizeEmployeeId(updates.employeeId);
  const cleanLocation = clampString(updates.assignedLocation, 120);
  const cleanSubLocation = clampString(updates.assignedSubLocation, 120);
  const cleanUnit = clampString(updates.assignedUnit, 60);
  const cleanStage = clampString(updates.assignedStage, 60);
  const siteArea = clampString(
    formatLocationHierarchy({
      location: cleanLocation,
      subLocation: cleanSubLocation,
      unit: cleanUnit,
      stage: cleanStage,
    }),
    120
  );

  try {
    await updateDoc(doc(db, 'users', targetUser.id), {
      fullName: clampString(updates.fullName, 100),
      employeeId: cleanEmpId,
      jobTitle: clampString(updates.jobTitle, 100),
      department: clampString(updates.department, 100),
      certificationCode: clampString(updates.certificationCode, 120),
      assignedLocationId: updates.assignedLocationId || 'unassigned',
      assignedLocation: cleanLocation,
      assignedSubLocation: cleanSubLocation,
      assignedUnit: cleanUnit,
      assignedStage: cleanStage,
      assignedSiteArea: siteArea,
      shiftWindow: clampString(updates.shiftWindow, 80),
      role: updates.role,
      profileCompleted: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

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
    'Member Updated',
    `${clampString(updates.fullName, 100)} (${cleanEmpId})`,
    'reviewed',
    `Updated allotment to ${siteArea} (${updates.role}).`
  );
}

export async function deleteLiveEmployee(
  adminUser: UserAccount,
  targetUser: UserAccount
): Promise<void> {
  if (targetUser.id === adminUser.id) {
    throw new Error('You cannot delete your own active administrator account.');
  }

  try {
    await deleteDoc(doc(db, 'users', targetUser.id, 'private', 'contact'));
  } catch {
    // Ignore if private contact did not exist
  }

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
    'Member Deleted',
    `${targetUser.fullName} (${targetUser.employeeId})`,
    'reviewed',
    'Admin removed member profile and revoked access.'
  );
}

export async function updateLiveOwnProfile(
  user: UserAccount,
  updates: {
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
): Promise<void> {
  const userPath = `users/${user.id}`;
  const contactPath = `users/${user.id}/private/contact`;

  const cleanLocation = clampString(updates.assignedLocation, 120);
  const cleanSubLocation = clampString(updates.assignedSubLocation, 120);
  const cleanUnit = clampString(updates.assignedUnit, 60);
  const cleanStage = clampString(updates.assignedStage, 60);
  const siteArea = clampString(
    formatLocationHierarchy({
      location: cleanLocation,
      subLocation: cleanSubLocation,
      unit: cleanUnit,
      stage: cleanStage,
    }),
    120
  );

  try {
    await updateDoc(doc(db, 'users', user.id), {
      fullName: clampString(updates.fullName, 100),
      jobTitle: clampString(updates.jobTitle, 100),
      department: clampString(updates.department, 100),
      shiftWindow: clampString(updates.shiftWindow, 80),
      certificationCode: clampString(updates.certificationCode, 120),
      assignedLocationId: updates.assignedLocationId || 'unassigned',
      assignedLocation: cleanLocation,
      assignedSubLocation: cleanSubLocation,
      assignedUnit: cleanUnit,
      assignedStage: cleanStage,
      assignedSiteArea: siteArea,
      profileCompleted: true,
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
    `Updated job details and allotted observation location (${siteArea}).`
  );
}
