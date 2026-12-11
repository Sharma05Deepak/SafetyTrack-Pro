/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../firebase-applet-config.json';
import { getTodayDateKey } from './data/demoData';
import { auth, googleProvider } from './firebase';
import {
  ANDROID_APP_PACKAGE,
  ANDROID_DEBUG_SHA1,
  isNativeAndroidApp,
  signInWithNativeGoogle,
  signOutNativeGoogle,
} from './utils/nativeGoogleAuth';
import {
  bootstrapLiveUser,
  completeMemberOnboarding,
  createLiveLocation,
  createLiveTrainingModule,
  deleteLiveAttendanceRecord,
  deleteLiveEmployee,
  deleteLiveLocation,
  deleteLiveSafetyReport,
  deleteLiveTrainingModule,
  recordLiveAttendanceInFirestore,
  reviewLiveSafetyReport,
  submitLiveSafetyReport,
  subscribeLiveWorkspace,
  updateLiveAttendanceRecord,
  updateLiveEmployeeAssignment,
  updateLiveLocation,
  updateLiveOwnProfile,
  updateLiveSafetyReport,
  updateLiveTrainingModule,
  type EmployeeAssignmentUpdates,
  type SafetyReportAdminUpdates,
} from './services/firestoreService';
import type {
  AdminSection,
  AppScreen,
  AppViewMode,
  AttendancePunch,
  AttendanceRecord,
  AuditLogEntry,
  MemberOnboardingDraft,
  ObservationLocation,
  ReportQuickPreset,
  SafetyReport,
  SafetyReportDraft,
  SafetyReportStatus,
  TrainingModule,
  TrainingModuleDraft,
  UserAccount,
} from './types/safety';
import {
  canAccessAdminPanel,
  computeAdminMetrics,
  formatLocationHierarchy,
  getTodayAttendanceForEmployee,
  validateLocationDraft,
  validateMemberOnboardingDraft,
  validateProfileUpdateDraft,
  validateSafetyReportDraft,
  validateTrainingModuleDraft,
  type NewLocationDraft,
  type ProfileUpdateDraft,
} from './utils/safetyLogic';
import { AdminPanel } from './components/AdminPanel';
import { AppShell } from './components/AppShell';
import { AttendanceHistoryScreen } from './components/AttendanceHistoryScreen';
import { AttendanceScreen } from './components/AttendanceScreen';
import { DailySafetyReportScreen } from './components/DailySafetyReportScreen';
import { HomeDashboard } from './components/HomeDashboard';
import { LoginScreen } from './components/LoginScreen';
import { MemberOnboardingScreen } from './components/MemberOnboardingScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileScreen } from './components/ProfileScreen';
import { ReportsAnalyticsScreen } from './components/ReportsAnalyticsScreen';
import { SafetyLibraryScreen } from './components/SafetyLibraryScreen';

const UNASSIGNED_LOCATION: ObservationLocation = {
  id: 'unassigned',
  code: 'NTPC-BRN',
  location: 'NTPC Barauni Plant',
  subLocation: 'Main Plant Area',
  unit: 'Common',
  stage: 'Stage I',
  leadSupervisor: 'HSE Administrator',
  referenceLat: 25.3988,
  referenceLng: 86.0219,
};

const REPORT_PRESET_TITLES: Record<ReportQuickPreset, string> = {
  near_miss: 'Raise Near Miss',
  daily_check: 'Daily Safety Check',
  hazard: 'Report Hazard',
  unsafe_act: 'Report Unsafe Act',
  emergency: 'Emergency Incident',
};

function hasAdminPanelQueryParam(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('panel') === 'admin';
  } catch {
    return false;
  }
}

export default function App() {
  const todayDateKey = useMemo(() => getTodayDateKey(), []);

  // Auth state
  const [authReady, setAuthReady] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [liveSyncError, setLiveSyncError] = useState<Error | null>(null);

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [viewMode, setViewMode] = useState<AppViewMode>(() =>
    hasAdminPanelQueryParam() ? 'admin' : 'field'
  );
  const [adminInitialSection, setAdminInitialSection] =
    useState<AdminSection>('overview');
  const [activeScreen, setActiveScreen] = useState<AppScreen>('home');
  const [reportPreset, setReportPreset] = useState<ReportQuickPreset>('near_miss');
  const [attendanceMode, setAttendanceMode] = useState<'IN' | 'OUT'>('IN');

  // Live Cloud Firestore state
  const [locations, setLocations] = useState<ObservationLocation[]>([]);
  const [trainingModules, setTrainingModules] = useState<TrainingModule[]>([]);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [reports, setReports] = useState<SafetyReport[]>([]);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);

  // Surface Firestore snapshot errors to ErrorBoundary cleanly
  if (liveSyncError) {
    throw liveSyncError;
  }

  // Firebase Auth listener
  useEffect(() => {
    let activeUnsub: (() => void) | null = null;
    let cancelled = false;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (activeUnsub) {
        activeUnsub();
        activeUnsub = null;
      }

      if (!firebaseUser) {
        if (!cancelled) {
          setAuthReady(true);
          setGoogleLoading(false);
          setCurrentUser(null);
          setLocations([]);
          setTrainingModules([]);
          setUsers([]);
          setAttendanceRecords([]);
          setReports([]);
          setAuditLog([]);
        }
        return;
      }

      setGoogleLoading(true);
      setAuthError(null);
      try {
        const { user, locations: loadedLocations } = await bootstrapLiveUser(
          firebaseUser
        );
        if (cancelled) return;
        setLocations(loadedLocations);
        setCurrentUser(user);
        setActiveScreen('home');
        if (canAccessAdminPanel(user.role) && hasAdminPanelQueryParam()) {
          setViewMode('admin');
        } else {
          setViewMode('field');
        }
        setGoogleLoading(false);
        setAuthReady(true);

        activeUnsub = subscribeLiveWorkspace(user, {
          onLocations: (nextLocations) => setLocations(nextLocations),
          onTrainingModules: (nextModules) => setTrainingModules(nextModules),
          onUsers: (nextUsers) => {
            setUsers(nextUsers);
            const updatedSelf = nextUsers.find((u) => u.id === user.id);
            if (updatedSelf) {
              setCurrentUser((prev) =>
                prev
                  ? {
                      ...prev,
                      ...updatedSelf,
                      email: prev.email,
                      phone: prev.phone,
                    }
                  : updatedSelf
              );
            }
          },
          onAttendance: (nextAttendance) => setAttendanceRecords(nextAttendance),
          onReports: (nextReports) => setReports(nextReports),
          onAuditLogs: (nextLogs) => setAuditLog(nextLogs),
          onError: (err) => {
            const msg = err?.message?.toLowerCase() ?? '';
            if (
              msg.includes('unavailable') ||
              msg.includes('client is offline') ||
              msg.includes('could not reach cloud firestore')
            ) {
              return;
            }
            setLiveSyncError(err);
          },
        });
      } catch (err) {
        if (!cancelled) {
          setGoogleLoading(false);
          setAuthReady(true);
          setCurrentUser(null);
          const msg =
            err instanceof Error
              ? err.message
              : 'Could not initialize Firebase workspace.';
          setAuthError(msg);
        }
      }
    });

    return () => {
      cancelled = true;
      unsubAuth();
      if (activeUnsub) activeUnsub();
    };
  }, []);

  const handleGoogleLogin = async (): Promise<{ ok: boolean; error?: string }> => {
    setAuthError(null);
    setGoogleLoading(true);
    try {
      if (isNativeAndroidApp()) {
        const idToken = await signInWithNativeGoogle(firebaseConfig.oAuthClientId);
        const credential = GoogleAuthProvider.credential(idToken);
        await signInWithCredential(auth, credential);
        return { ok: true };
      }

      await signInWithPopup(auth, googleProvider);
      return { ok: true };
    } catch (err) {
      setGoogleLoading(false);
      const rawMsg = err instanceof Error ? err.message : String(err ?? '');
      const errCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      const combined = `${errCode} ${rawMsg}`.toLowerCase();

      if (
        combined.includes('popup-closed-by-user') ||
        combined.includes('user_cancelled') ||
        combined.includes('cancelled') ||
        combined.includes('canceled')
      ) {
        return { ok: false, error: 'Google sign-in was cancelled before completing.' };
      }

      if (isNativeAndroidApp()) {
        if (
          combined.includes('no_credential') ||
          combined.includes('developer_error') ||
          combined.includes('28436') ||
          combined.includes('10:') ||
          combined.includes('reauth') ||
          combined.includes('cannot find a matching credential')
        ) {
          return {
            ok: false,
            error: `Android app "${ANDROID_APP_PACKAGE}" needs its SHA-1 (${ANDROID_DEBUG_SHA1}) registered in Firebase Console → Project Settings → Add Android App (handy-acumen-891ww).`,
          };
        }
        return {
          ok: false,
          error: rawMsg || 'Native Google sign-in failed on Android.',
        };
      }

      const message = rawMsg.includes('unauthorized-domain')
        ? `Domain "${window.location.hostname}" is not authorized yet in Firebase Auth. Open Firebase Console → Authentication → Settings → Authorized domains and add "${window.location.hostname}".`
        : rawMsg || 'Google sign-in failed.';
      return { ok: false, error: message };
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    await signOutNativeGoogle();
    setCurrentUser(null);
    setViewMode('field');
    setActiveScreen('home');
  };

  const handleNavigate = (screen: AppScreen) => {
    if (!currentUser) return;
    setActiveScreen(screen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAdminPanel = (section: AdminSection = 'overview') => {
    if (!currentUser || !canAccessAdminPanel(currentUser.role)) return;
    setAdminInitialSection(section);
    setViewMode('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSwitchToFieldApp = () => {
    setViewMode('field');
    setActiveScreen('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenReportPreset = (preset: ReportQuickPreset) => {
    setReportPreset(preset);
    handleNavigate('report');
  };

  const handleCompleteOnboarding = async (
    draft: MemberOnboardingDraft
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser) {
      return { ok: false, error: 'Sign in required.' };
    }
    const validation = validateMemberOnboardingDraft(draft);
    if (!validation.ok) return validation;

    try {
      const updated = await completeMemberOnboarding(currentUser, draft);
      setCurrentUser(updated);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to save member onboarding details.',
      };
    }
  };

  const handleRecordAttendance = async (
    action: 'IN' | 'OUT',
    punch: AttendancePunch
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser) {
      return { ok: false, error: 'Sign in required.' };
    }

    const assignedLocation =
      locations.find((loc) => loc.id === currentUser.assignedLocationId) ??
      locations[0];
    if (!assignedLocation) {
      return {
        ok: false,
        error:
          'No active observation location exists yet. Add a Location in the Admin Panel first.',
      };
    }

    return recordLiveAttendanceInFirestore(
      currentUser,
      assignedLocation,
      action,
      todayDateKey,
      punch
    );
  };

  const handleSubmitSafetyReport = async (
    draft: SafetyReportDraft
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser) {
      return { ok: false, error: 'Sign in required.' };
    }
    const validation = validateSafetyReportDraft(draft);
    if (!validation.ok) {
      return validation;
    }

    const location =
      locations.find((loc) => loc.id === draft.locationId) ?? locations[0];
    if (!location) {
      return {
        ok: false,
        error:
          'Add at least one plant observation location before submitting safety reports.',
      };
    }

    return submitLiveSafetyReport(currentUser, location, draft, todayDateKey);
  };

  const handleReviewReport = async (
    reportId: string,
    nextStatus: SafetyReportStatus
  ) => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const target = reports.find((r) => r.id === reportId);
    if (!target) return;
    await reviewLiveSafetyReport(currentUser, target, nextStatus);
  };

  const handleUpdateReport = async (
    report: SafetyReport,
    updates: SafetyReportAdminUpdates
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Administrator access required.' };
    }
    try {
      await updateLiveSafetyReport(currentUser, report, updates);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to update report.',
      };
    }
  };

  const handleDeleteReport = async (
    report: SafetyReport
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Administrator access required.' };
    }
    try {
      await deleteLiveSafetyReport(currentUser, report);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to delete report.',
      };
    }
  };

  const handleCreateLocation = async (
    draft: NewLocationDraft
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Administrator access required.' };
    }
    const check = validateLocationDraft(draft);
    if (!check.ok) return check;

    const locationData: Omit<ObservationLocation, 'id'> = {
      code: draft.code.trim().toUpperCase(),
      location: draft.location.trim(),
      subLocation: draft.subLocation.trim(),
      unit: draft.unit.trim(),
      stage: draft.stage.trim(),
      leadSupervisor: draft.leadSupervisor.trim(),
      referenceLat: Number(draft.referenceLat),
      referenceLng: Number(draft.referenceLng),
    };

    try {
      await createLiveLocation(currentUser, locationData);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to add location.',
      };
    }
  };

  const handleUpdateLocation = async (
    locationId: string,
    draft: NewLocationDraft
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Administrator access required.' };
    }
    const check = validateLocationDraft(draft);
    if (!check.ok) return check;

    const locationData: Omit<ObservationLocation, 'id'> = {
      code: draft.code.trim().toUpperCase(),
      location: draft.location.trim(),
      subLocation: draft.subLocation.trim(),
      unit: draft.unit.trim(),
      stage: draft.stage.trim(),
      leadSupervisor: draft.leadSupervisor.trim(),
      referenceLat: Number(draft.referenceLat),
      referenceLng: Number(draft.referenceLng),
    };

    try {
      await updateLiveLocation(currentUser, locationId, locationData);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to update location.',
      };
    }
  };

  const handleDeleteLocation = async (
    loc: ObservationLocation
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Administrator access required.' };
    }
    try {
      await deleteLiveLocation(currentUser, loc);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to delete location.',
      };
    }
  };

  const handleCreateTrainingModule = async (
    draft: TrainingModuleDraft
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Administrator access required.' };
    }
    const check = validateTrainingModuleDraft(draft);
    if (!check.ok) return check;

    try {
      await createLiveTrainingModule(currentUser, draft);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to upload safety training module.',
      };
    }
  };

  const handleUpdateTrainingModule = async (
    moduleId: string,
    draft: TrainingModuleDraft
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Administrator access required.' };
    }
    const check = validateTrainingModuleDraft(draft);
    if (!check.ok) return check;

    try {
      await updateLiveTrainingModule(currentUser, moduleId, draft, true);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to update safety training module.',
      };
    }
  };

  const handleDeleteTrainingModule = async (
    mod: TrainingModule
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Administrator access required.' };
    }
    try {
      await deleteLiveTrainingModule(currentUser, mod);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to delete safety training module.',
      };
    }
  };

  const handleUpdateEmployee = async (
    targetUser: UserAccount,
    updates: EmployeeAssignmentUpdates
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Administrator access required.' };
    }

    try {
      await updateLiveEmployeeAssignment(currentUser, targetUser, updates);
      if (targetUser.id === currentUser.id) {
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                fullName: updates.fullName.trim(),
                employeeId: updates.employeeId.trim().toUpperCase(),
                jobTitle: updates.jobTitle.trim(),
                department: updates.department.trim(),
                certificationCode: updates.certificationCode.trim(),
                assignedLocationId: updates.assignedLocationId || 'unassigned',
                assignedLocation: updates.assignedLocation.trim(),
                assignedSubLocation: updates.assignedSubLocation.trim(),
                assignedUnit: updates.assignedUnit.trim(),
                assignedStage: updates.assignedStage.trim(),
                assignedSiteArea: formatLocationHierarchy({
                  location: updates.assignedLocation,
                  subLocation: updates.assignedSubLocation,
                  unit: updates.assignedUnit,
                  stage: updates.assignedStage,
                }),
                shiftWindow: updates.shiftWindow.trim(),
                role: updates.role,
              }
            : null
        );
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to update member.',
      };
    }
  };

  const handleDeleteEmployee = async (
    targetUser: UserAccount
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Administrator access required.' };
    }
    try {
      await deleteLiveEmployee(currentUser, targetUser);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to delete member.',
      };
    }
  };

  const handleUpdateAttendanceRecord = async (
    record: AttendanceRecord,
    updates: {
      locationId: string;
      locationName: string;
      subLocation: string;
      unit: string;
      stage: string;
      status: 'on_duty' | 'shift_completed';
    }
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Administrator access required.' };
    }
    try {
      await updateLiveAttendanceRecord(currentUser, record, updates);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to update attendance record.',
      };
    }
  };

  const handleDeleteAttendanceRecord = async (
    record: AttendanceRecord
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Administrator access required.' };
    }
    try {
      await deleteLiveAttendanceRecord(currentUser, record);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'Unable to delete attendance record.',
      };
    }
  };

  const handleUpdateOwnProfile = async (
    draft: ProfileUpdateDraft
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser) {
      return { ok: false, error: 'Sign in required.' };
    }
    const check = validateProfileUpdateDraft(draft);
    if (!check.ok) return check;

    const clean = {
      fullName: draft.fullName.trim(),
      jobTitle: draft.jobTitle.trim(),
      department: draft.department.trim(),
      shiftWindow: draft.shiftWindow.trim(),
      certificationCode: draft.certificationCode.trim(),
      phone: draft.phone.trim(),
      assignedLocationId: draft.assignedLocationId || 'unassigned',
      assignedLocation: draft.assignedLocation.trim(),
      assignedSubLocation: draft.assignedSubLocation.trim(),
      assignedUnit: draft.assignedUnit.trim(),
      assignedStage: draft.assignedStage.trim(),
    };

    try {
      await updateLiveOwnProfile(currentUser, clean);
      setCurrentUser((prev) =>
        prev
          ? {
              ...prev,
              ...clean,
              assignedSiteArea: formatLocationHierarchy({
                location: clean.assignedLocation,
                subLocation: clean.assignedSubLocation,
                unit: clean.assignedUnit,
                stage: clean.assignedStage,
              }),
              profileCompleted: true,
            }
          : null
      );
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to update profile.',
      };
    }
  };

  if (!authReady) {
    return (
      <LoginScreen
        onGoogleLogin={handleGoogleLogin}
        initializing
      />
    );
  }

  if (!currentUser) {
    return (
      <>
        <LoginScreen
          onGoogleLogin={handleGoogleLogin}
          googleLoading={googleLoading}
          externalError={authError}
        />
        <OfflineIndicator />
      </>
    );
  }

  // New non-admin member onboarding flow: capture job details + allotted observation location
  if (!currentUser.profileCompleted && currentUser.role !== 'admin') {
    return (
      <>
        <MemberOnboardingScreen
          user={currentUser}
          locations={locations}
          onComplete={handleCompleteOnboarding}
          onLogout={handleLogout}
        />
        <OfflineIndicator />
      </>
    );
  }

  const activeUsers = users.length > 0 ? users : [currentUser];
  const assignedLocation =
    locations.find((loc) => loc.id === currentUser.assignedLocationId) ??
    locations[0] ??
    UNASSIGNED_LOCATION;

  const todayRecord = getTodayAttendanceForEmployee(
    attendanceRecords,
    currentUser.employeeId,
    todayDateKey,
    currentUser.id
  );

  const userAttendanceHistory = attendanceRecords.filter(
    (rec) => rec.uid === currentUser.id
  );

  const todayReports = reports.filter((r) => r.dateKey === todayDateKey);

  const adminMetrics = computeAdminMetrics(
    activeUsers,
    locations,
    trainingModules,
    attendanceRecords,
    reports,
    todayDateKey
  );

  // Separate Standalone Admin Panel (completely decoupled from the Field AppShell)
  if (canAccessAdminPanel(currentUser.role) && viewMode === 'admin') {
    return (
      <>
        <AdminPanel
          currentAdmin={currentUser}
          metrics={adminMetrics}
          users={activeUsers}
          locations={locations}
          trainingModules={trainingModules}
          attendanceRecords={attendanceRecords}
          reports={reports}
          auditLog={auditLog}
          todayDateKey={todayDateKey}
          initialSection={adminInitialSection}
          onSwitchToFieldApp={handleSwitchToFieldApp}
          onLogout={handleLogout}
          onCreateLocation={handleCreateLocation}
          onUpdateLocation={handleUpdateLocation}
          onDeleteLocation={handleDeleteLocation}
          onCreateTrainingModule={handleCreateTrainingModule}
          onUpdateTrainingModule={handleUpdateTrainingModule}
          onDeleteTrainingModule={handleDeleteTrainingModule}
          onUpdateEmployee={handleUpdateEmployee}
          onDeleteEmployee={handleDeleteEmployee}
          onUpdateAttendance={handleUpdateAttendanceRecord}
          onDeleteAttendance={handleDeleteAttendanceRecord}
          onReviewReport={handleReviewReport}
          onUpdateReport={handleUpdateReport}
          onDeleteReport={handleDeleteReport}
        />
        <OfflineIndicator />
      </>
    );
  }

  const dynamicHeaderTitle =
    activeScreen === 'attendance'
      ? attendanceMode === 'OUT'
        ? 'Attendance Check-Out'
        : 'Attendance Check-In'
      : activeScreen === 'report'
      ? REPORT_PRESET_TITLES[reportPreset]
      : undefined;

  return (
    <AppShell
      user={currentUser}
      activeScreen={activeScreen}
      headerTitle={dynamicHeaderTitle}
      onNavigate={handleNavigate}
      onOpenAdminPanel={
        canAccessAdminPanel(currentUser.role) ? handleOpenAdminPanel : undefined
      }
      onLogout={handleLogout}
      pendingReportsCount={adminMetrics.pendingSafetyReports}
      recentReports={reports}
    >
      {activeScreen === 'home' && (
        <HomeDashboard
          user={currentUser}
          assignedLocation={assignedLocation}
          hasLocations={locations.length > 0}
          trainingCount={trainingModules.length}
          todayRecord={todayRecord}
          todayReports={todayReports}
          todayDateKey={todayDateKey}
          onNavigate={handleNavigate}
          onOpenReport={handleOpenReportPreset}
          onOpenAdminPanel={handleOpenAdminPanel}
        />
      )}

      {activeScreen === 'attendance' && (
        <AttendanceScreen
          user={currentUser}
          assignedLocation={assignedLocation}
          hasLocations={locations.length > 0}
          todayRecord={todayRecord}
          onRecordAttendance={handleRecordAttendance}
          onOpenAdminPanel={() => handleOpenAdminPanel('locations')}
          onModeChange={setAttendanceMode}
        />
      )}

      {activeScreen === 'report' && (
        <DailySafetyReportScreen
          user={currentUser}
          locations={locations}
          reports={reports}
          preset={reportPreset}
          onSubmitReport={handleSubmitSafetyReport}
          onOpenAdminPanel={() => handleOpenAdminPanel('locations')}
        />
      )}

      {activeScreen === 'dashboard' && (
        <ReportsAnalyticsScreen
          user={currentUser}
          locations={locations}
          reports={reports}
          attendanceRecords={
            currentUser.role === 'admin' ? attendanceRecords : userAttendanceHistory
          }
          onNavigate={handleNavigate}
          onOpenAdminPanel={handleOpenAdminPanel}
        />
      )}

      {activeScreen === 'library' && (
        <SafetyLibraryScreen
          trainingModules={trainingModules}
          isAdmin={canAccessAdminPanel(currentUser.role)}
          onOpenAdminTraining={() => handleOpenAdminPanel('training')}
        />
      )}

      {activeScreen === 'history' && (
        <div className="p-3.5 sm:p-5 lg:p-6">
          <AttendanceHistoryScreen
            currentUser={currentUser}
            allUsers={activeUsers}
            locations={locations}
            records={
              currentUser.role === 'admin' ? attendanceRecords : userAttendanceHistory
            }
            onGoToAttendance={() => handleNavigate('attendance')}
          />
        </div>
      )}

      {activeScreen === 'profile' && (
        <ProfileScreen
          user={currentUser}
          locations={locations}
          auditEntries={auditLog}
          onUpdateProfile={handleUpdateOwnProfile}
          onOpenAdminPanel={handleOpenAdminPanel}
          onLogout={handleLogout}
        />
      )}

      <OfflineIndicator />
    </AppShell>
  );
}
