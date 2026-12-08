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
  createLiveProject,
  deleteLiveAttendanceRecord,
  deleteLiveEmployee,
  deleteLiveProject,
  deleteLiveSafetyReport,
  recordLiveAttendanceInFirestore,
  reviewLiveSafetyReport,
  submitLiveSafetyReport,
  subscribeLiveWorkspace,
  updateLiveAttendanceRecord,
  updateLiveEmployeeAssignment,
  updateLiveOwnProfile,
  updateLiveProject,
  updateLiveSafetyReport,
  type EmployeeAssignmentUpdates,
  type SafetyReportAdminUpdates,
} from './services/firestoreService';
import type {
  AppScreen,
  AttendancePunch,
  AttendanceRecord,
  AuditLogEntry,
  ProjectSite,
  ReportQuickPreset,
  SafetyReport,
  SafetyReportDraft,
  SafetyReportStatus,
  UserAccount,
} from './types/safety';
import {
  canAccessScreen,
  computeAdminMetrics,
  getTodayAttendanceForEmployee,
  validateNewProjectDraft,
  validateProfileUpdateDraft,
  validateSafetyReportDraft,
  type NewProjectDraft,
  type ProfileUpdateDraft,
} from './utils/safetyLogic';
import { AdminDashboardScreen } from './components/AdminDashboardScreen';
import { AppShell } from './components/AppShell';
import { AttendanceHistoryScreen } from './components/AttendanceHistoryScreen';
import { AttendanceScreen } from './components/AttendanceScreen';
import { DailySafetyReportScreen } from './components/DailySafetyReportScreen';
import { HomeDashboard } from './components/HomeDashboard';
import { LoginScreen } from './components/LoginScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileScreen } from './components/ProfileScreen';
import { ReportsAnalyticsScreen } from './components/ReportsAnalyticsScreen';
import { SafetyLibraryScreen } from './components/SafetyLibraryScreen';

const UNASSIGNED_PROJECT: ProjectSite = {
  id: 'unassigned',
  code: 'NTPC-BRN',
  name: 'NTPC Barauni Plant',
  location: 'Barauni, Bihar',
  defaultSiteArea: 'Material Handling Area',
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

export default function App() {
  const todayDateKey = useMemo(() => getTodayDateKey(), []);

  // Auth state
  const [authReady, setAuthReady] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [liveSyncError, setLiveSyncError] = useState<Error | null>(null);

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeScreen, setActiveScreen] = useState<AppScreen>('home');
  const [reportPreset, setReportPreset] = useState<ReportQuickPreset>('near_miss');
  const [attendanceMode, setAttendanceMode] = useState<'IN' | 'OUT'>('IN');

  // Live Cloud Firestore state
  const [projects, setProjects] = useState<ProjectSite[]>([]);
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
          setProjects([]);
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
        const { user, projects: loadedProjects } = await bootstrapLiveUser(firebaseUser);
        if (cancelled) return;
        setProjects(loadedProjects);
        setCurrentUser(user);
        setActiveScreen('home');
        setGoogleLoading(false);
        setAuthReady(true);

        activeUnsub = subscribeLiveWorkspace(user, {
          onProjects: (nextProjects) => setProjects(nextProjects),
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
    setActiveScreen('home');
  };

  const handleNavigate = (screen: AppScreen) => {
    if (!currentUser) return;
    if (!canAccessScreen(currentUser.role, screen)) {
      return;
    }
    setActiveScreen(screen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenReportPreset = (preset: ReportQuickPreset) => {
    setReportPreset(preset);
    handleNavigate('report');
  };

  const handleRecordAttendance = async (
    action: 'IN' | 'OUT',
    punch: AttendancePunch
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser) {
      return { ok: false, error: 'Sign in required.' };
    }

    const assignedProject =
      projects.find((p) => p.id === currentUser.assignedProjectId) ?? projects[0];
    if (!assignedProject) {
      return {
        ok: false,
        error:
          'No active industrial project exists yet. Create a project in the Admin Dashboard first.',
      };
    }

    return recordLiveAttendanceInFirestore(
      currentUser,
      assignedProject,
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

    const project = projects.find((p) => p.id === draft.projectId) ?? projects[0];
    if (!project) {
      return {
        ok: false,
        error: 'Create at least one industrial project before submitting safety reports.',
      };
    }

    return submitLiveSafetyReport(currentUser, project, draft, todayDateKey);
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

  const handleCreateProject = async (
    draft: NewProjectDraft
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Administrator access required.' };
    }
    const check = validateNewProjectDraft(draft);
    if (!check.ok) return check;

    const projectData: Omit<ProjectSite, 'id'> = {
      code: draft.code.trim().toUpperCase(),
      name: draft.name.trim(),
      location: draft.location.trim(),
      defaultSiteArea: draft.defaultSiteArea.trim(),
      leadSupervisor: draft.leadSupervisor.trim(),
      referenceLat: Number(draft.referenceLat),
      referenceLng: Number(draft.referenceLng),
    };

    try {
      await createLiveProject(currentUser, projectData);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to create project.',
      };
    }
  };

  const handleUpdateProject = async (
    projectId: string,
    draft: NewProjectDraft
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Administrator access required.' };
    }
    const check = validateNewProjectDraft(draft);
    if (!check.ok) return check;

    const projectData: Omit<ProjectSite, 'id'> = {
      code: draft.code.trim().toUpperCase(),
      name: draft.name.trim(),
      location: draft.location.trim(),
      defaultSiteArea: draft.defaultSiteArea.trim(),
      leadSupervisor: draft.leadSupervisor.trim(),
      referenceLat: Number(draft.referenceLat),
      referenceLng: Number(draft.referenceLng),
    };

    try {
      await updateLiveProject(currentUser, projectId, projectData);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to update project.',
      };
    }
  };

  const handleDeleteProject = async (
    project: ProjectSite
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || currentUser.role !== 'admin') {
      return { ok: false, error: 'Administrator access required.' };
    }
    try {
      await deleteLiveProject(currentUser, project);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to delete project.',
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
    const proj = projects.find((p) => p.id === updates.assignedProjectId);
    const projectName = proj ? proj.name : 'Unassigned';

    try {
      await updateLiveEmployeeAssignment(currentUser, targetUser, updates, projectName);
      if (targetUser.id === currentUser.id) {
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                fullName: updates.fullName.trim(),
                employeeId: updates.employeeId.trim().toUpperCase(),
                jobTitle: updates.jobTitle.trim(),
                certificationCode: updates.certificationCode.trim(),
                assignedProjectId: updates.assignedProjectId || 'unassigned',
                assignedSiteArea: updates.assignedSiteArea.trim(),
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
        error: err instanceof Error ? err.message : 'Unable to update employee.',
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
        error: err instanceof Error ? err.message : 'Unable to delete employee.',
      };
    }
  };

  const handleUpdateAttendanceRecord = async (
    record: AttendanceRecord,
    updates: {
      projectId: string;
      projectName: string;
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
        error: err instanceof Error ? err.message : 'Unable to update attendance record.',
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
        error: err instanceof Error ? err.message : 'Unable to delete attendance record.',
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
      certificationCode: draft.certificationCode.trim(),
      phone: draft.phone.trim(),
    };

    try {
      await updateLiveOwnProfile(currentUser, clean);
      setCurrentUser((prev) => (prev ? { ...prev, ...clean } : null));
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

  const activeUsers = users.length > 0 ? users : [currentUser];
  const assignedProject =
    projects.find((p) => p.id === currentUser.assignedProjectId) ??
    projects[0] ??
    UNASSIGNED_PROJECT;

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
    projects,
    attendanceRecords,
    reports,
    todayDateKey
  );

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
      onLogout={handleLogout}
      pendingReportsCount={adminMetrics.pendingSafetyReports}
      recentReports={reports}
    >
      {activeScreen === 'home' && (
        <HomeDashboard
          user={currentUser}
          assignedProject={assignedProject}
          hasProjects={projects.length > 0}
          todayRecord={todayRecord}
          todayReports={todayReports}
          todayDateKey={todayDateKey}
          onNavigate={handleNavigate}
          onOpenReport={handleOpenReportPreset}
        />
      )}

      {activeScreen === 'attendance' && (
        <AttendanceScreen
          user={currentUser}
          assignedProject={assignedProject}
          hasProjects={projects.length > 0}
          todayRecord={todayRecord}
          onRecordAttendance={handleRecordAttendance}
          onNavigateAdmin={() => handleNavigate('admin')}
          onModeChange={setAttendanceMode}
        />
      )}

      {activeScreen === 'report' && (
        <DailySafetyReportScreen
          user={currentUser}
          projects={projects}
          reports={reports}
          preset={reportPreset}
          onSubmitReport={handleSubmitSafetyReport}
          onNavigateAdmin={() => handleNavigate('admin')}
        />
      )}

      {activeScreen === 'dashboard' && (
        <ReportsAnalyticsScreen
          user={currentUser}
          projects={projects}
          reports={reports}
          attendanceRecords={
            currentUser.role === 'admin' ? attendanceRecords : userAttendanceHistory
          }
          onNavigate={handleNavigate}
        />
      )}

      {activeScreen === 'library' && <SafetyLibraryScreen />}

      {activeScreen === 'history' && (
        <div className="p-3.5 sm:p-5 lg:p-6">
          <AttendanceHistoryScreen
            currentUser={currentUser}
            allUsers={activeUsers}
            projects={projects}
            records={currentUser.role === 'admin' ? attendanceRecords : userAttendanceHistory}
            onGoToAttendance={() => handleNavigate('attendance')}
          />
        </div>
      )}

      {activeScreen === 'profile' && (
        <ProfileScreen
          user={currentUser}
          assignedProject={assignedProject}
          auditEntries={auditLog}
          onUpdateProfile={handleUpdateOwnProfile}
          onNavigate={handleNavigate}
          onLogout={handleLogout}
        />
      )}

      {activeScreen === 'admin' && currentUser.role === 'admin' && (
        <div className="p-3.5 sm:p-5 lg:p-6">
          <AdminDashboardScreen
            currentAdminId={currentUser.id}
            metrics={adminMetrics}
            users={activeUsers}
            projects={projects}
            attendanceRecords={attendanceRecords}
            reports={reports}
            auditLog={auditLog}
            todayDateKey={todayDateKey}
            onReviewReport={handleReviewReport}
            onUpdateReport={handleUpdateReport}
            onDeleteReport={handleDeleteReport}
            onCreateProject={handleCreateProject}
            onUpdateProject={handleUpdateProject}
            onDeleteProject={handleDeleteProject}
            onUpdateEmployee={handleUpdateEmployee}
            onDeleteEmployee={handleDeleteEmployee}
            onUpdateAttendance={handleUpdateAttendanceRecord}
            onDeleteAttendance={handleDeleteAttendanceRecord}
          />
        </div>
      )}
      <OfflineIndicator />
    </AppShell>
  );
}
