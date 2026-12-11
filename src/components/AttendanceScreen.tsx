import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  LocateFixed,
  LogOut,
  MapPin,
  RefreshCw,
  Upload,
} from 'lucide-react';
import type {
  AttendancePunch,
  AttendanceRecord,
  GpsFix,
  ObservationLocation,
  UserAccount,
} from '../types/safety';
import {
  evaluateSiteProximity,
  formatCoord,
  validateAttendanceSubmission,
} from '../utils/safetyLogic';
import { SafeImage } from './SafeImage';

const CHECKIN_HERO_IMAGE = `${import.meta.env.BASE_URL}src/assets/images/attendance_checkin_worker_1796642137563.jpg`;
const CHECKOUT_HERO_IMAGE = `${import.meta.env.BASE_URL}src/assets/images/attendance_checkout_worker_1796642139180.jpg`;

interface AttendanceScreenProps {
  user: UserAccount;
  assignedLocation: ObservationLocation;
  hasLocations: boolean;
  todayRecord?: AttendanceRecord;
  onRecordAttendance: (
    action: 'IN' | 'OUT',
    punch: AttendancePunch
  ) => Promise<{ ok: boolean; error?: string }>;
  onOpenAdminPanel: () => void;
  onModeChange?: (mode: 'IN' | 'OUT') => void;
}

function formatMockupDateTime(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const mon = date.toLocaleDateString('en-GB', { month: 'short' });
  const year = date.getFullYear();
  const time = date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  return `${day} ${mon} ${year}, ${time}`;
}

export function AttendanceScreen({
  user,
  assignedLocation,
  hasLocations,
  todayRecord,
  onRecordAttendance,
  onOpenAdminPanel,
  onModeChange,
}: AttendanceScreenProps) {
  const [mode, setMode] = useState<'IN' | 'OUT'>(() =>
    todayRecord?.checkIn && !todayRecord?.checkOut ? 'OUT' : 'IN'
  );
  const [now, setNow] = useState(() => new Date());
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [photoSourceLabel, setPhotoSourceLabel] = useState<string>('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);

  const [lastGps, setLastGps] = useState<GpsFix | null>(
    todayRecord?.checkOut?.gps ?? todayRecord?.checkIn?.gps ?? null
  );
  const [submittingAction, setSubmittingAction] = useState<'IN' | 'OUT' | null>(null);
  const [validationStep, setValidationStep] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<'IN' | 'OUT' | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    onModeChange?.(mode);
  }, [mode, onModeChange]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setLastGps(todayRecord?.checkOut?.gps ?? todayRecord?.checkIn?.gps ?? null);
  }, [todayRecord]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startLiveCamera = async () => {
    setCameraNotice(null);
    setFeedbackError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraNotice(
        'Live camera preview is unavailable in this browser. Use Upload Photo to attach your verification image.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraNotice(
        'Camera permission denied or no camera detected. Use Upload Photo to attach your verification image.'
      );
    }
  };

  const snapFromLiveVideo = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
      setCapturedPhoto(dataUrl);
      setPhotoSourceLabel('Live Camera Snapshot');
      stopCamera();
      setFeedbackError(null);
    }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCapturedPhoto(reader.result);
        setPhotoSourceLabel(`Device Photo (${file.name})`);
        stopCamera();
        setCameraNotice(null);
        setFeedbackError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const acquireForegroundGpsOnSubmit = (): Promise<GpsFix> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(
          new Error(
            'Geolocation is not supported on this browser. Enable device GPS to submit attendance.'
          )
        );
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            latitude: Number(pos.coords.latitude.toFixed(5)),
            longitude: Number(pos.coords.longitude.toFixed(5)),
            accuracyMeters: Number((pos.coords.accuracy || 10).toFixed(1)),
            capturedAtIso: new Date().toISOString(),
            source: 'device_foreground',
          });
        },
        (geoErr) => {
          if (geoErr.code === geoErr.PERMISSION_DENIED) {
            reject(
              new Error(
                'Location permission was denied. Allow foreground location access and retry.'
              )
            );
          } else if (geoErr.code === geoErr.TIMEOUT) {
            reject(
              new Error(
                'GPS lock timed out. Move to an open area with clear sky view and retry.'
              )
            );
          } else {
            reject(
              new Error(
                'Unable to acquire foreground GPS coordinates. Check device location services.'
              )
            );
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 0,
        }
      );
    });
  };

  const handleAttendanceSubmit = async (action: 'IN' | 'OUT') => {
    setFeedbackError(null);
    setFeedbackSuccess(null);

    if (!hasLocations) {
      setFeedbackError(
        'No active observation location exists yet. Add a Location in the Admin Panel before recording attendance.'
      );
      return;
    }

    if (action === 'IN' && todayRecord?.checkIn) {
      setFeedbackError(
        'Duplicate Attendance IN blocked: you have already checked IN for today.'
      );
      return;
    }
    if (action === 'OUT' && !todayRecord?.checkIn) {
      setFeedbackError(
        'Invalid Attendance OUT blocked: please complete Attendance Check-In first.'
      );
      return;
    }
    if (action === 'OUT' && todayRecord?.checkOut) {
      setFeedbackError(
        'Duplicate Attendance OUT blocked: your shift has already been closed today.'
      );
      return;
    }
    if (!capturedPhoto) {
      setFeedbackError(
        `Capture or upload a verification photo before submitting Attendance ${action}.`
      );
      return;
    }

    setSubmittingAction(action);
    setValidationStep('Capturing one-time foreground GPS coordinates...');

    let gpsFix: GpsFix;
    try {
      gpsFix = await acquireForegroundGpsOnSubmit();
    } catch (err) {
      setSubmittingAction(null);
      setValidationStep(null);
      setFeedbackError(
        err instanceof Error ? err.message : 'Unable to capture foreground GPS.'
      );
      return;
    }

    setLastGps(gpsFix);
    setValidationStep('Verifying with Cloud Firestore security rules...');

    const check = validateAttendanceSubmission(
      action,
      todayRecord,
      capturedPhoto,
      gpsFix
    );
    if (!check.ok) {
      setSubmittingAction(null);
      setValidationStep(null);
      setFeedbackError(check.error ?? 'Attendance validation failed.');
      return;
    }

    const punch: AttendancePunch = {
      timestampIso: new Date().toISOString(),
      photoUrl: capturedPhoto,
      photoSourceLabel: photoSourceLabel || 'Captured Photo',
      gps: gpsFix,
      validationStatus: 'server_verified',
    };

    const result = await onRecordAttendance(action, punch);
    setSubmittingAction(null);
    setValidationStep(null);

    if (!result.ok) {
      setFeedbackError(result.error ?? 'Could not record attendance.');
      return;
    }

    setCapturedPhoto(null);
    setPhotoSourceLabel('');
    setFeedbackSuccess(action);
  };

  if (!hasLocations) {
    return (
      <div className="p-4 sm:p-6">
        <section className="rounded-3xl bg-white border border-[#DDE5F0] p-8 text-center space-y-4 max-w-xl mx-auto shadow-xs">
          <Building2 className="w-10 h-10 text-[#0B4DA2] mx-auto" aria-hidden="true" />
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-bold text-[#182230]">
              No Active Observation Location Configured
            </h2>
            <p className="text-sm text-[#526071] leading-relaxed">
              {user.role === 'admin'
                ? 'Add your first plant Location, Sub location, Unit, and Stage in the Admin Panel before recording shift attendance.'
                : 'An HSE Administrator must configure an active observation location before attendance can be submitted.'}
            </p>
          </div>
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={onOpenAdminPanel}
              className="inline-flex items-center justify-center min-h-[46px] px-6 py-2.5 rounded-full bg-[#0B4DA2] hover:bg-[#083A7E] text-white text-sm font-bold transition-colors"
            >
              Open Admin Panel
            </button>
          )}
        </section>
      </div>
    );
  }

  const isCheckIn = mode === 'IN';
  const activePunch = isCheckIn ? todayRecord?.checkIn : todayRecord?.checkOut;
  const displayDate = activePunch ? new Date(activePunch.timestampIso) : now;
  const showSuccessBanner = Boolean(activePunch) || feedbackSuccess === mode;
  const displayLocation =
    user.assignedLocation && user.assignedLocation !== 'Unassigned'
      ? user.assignedLocation
      : assignedLocation.location || 'NTPC Barauni Plant';
  const displaySubParts = [
    user.assignedSubLocation || assignedLocation.subLocation,
    user.assignedUnit || assignedLocation.unit,
    user.assignedStage || assignedLocation.stage,
  ]
    .filter((v) => v && v !== 'Unassigned')
    .join(' · ');

  return (
    <div className="bg-white min-h-[calc(100vh-3.5rem)] lg:min-h-0 lg:my-5 lg:mx-6 lg:rounded-3xl lg:border lg:border-[#DDE5F0] lg:overflow-hidden lg:shadow-sm">
      {/* Top Curved Hero Photo / Live Camera Feed matching Mockup Screens 3 & 4 */}
      <div className="relative w-full h-64 sm:h-80 bg-[#CBE3F9] overflow-hidden">
        {cameraActive ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
        ) : capturedPhoto ? (
          <SafeImage
            src={capturedPhoto}
            alt="Captured attendance verification photo"
            className="w-full h-full object-cover"
            fallbackLabel="Captured Photo"
          />
        ) : (
          <SafeImage
            src={isCheckIn ? CHECKIN_HERO_IMAGE : CHECKOUT_HERO_IMAGE}
            alt={
              isCheckIn
                ? 'NTPC engineer face verification frame at thermal power plant'
                : 'NTPC worker walking toward plant exit doorway'
            }
            className="w-full h-full object-cover object-center"
            fallbackLabel={isCheckIn ? 'NTPC Check-In' : 'NTPC Check-Out'}
          />
        )}

        {/* Face-Scan Corner Brackets Overlay on Check-In matching Mockup Screen 3 */}
        {(isCheckIn || cameraActive) && !capturedPhoto && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center pb-5"
          >
            <div className="relative w-44 h-44 sm:w-52 sm:h-52">
              <span className="absolute top-0 left-0 w-9 h-9 border-t-[3.5px] border-l-[3.5px] border-[#0B4DA2] rounded-tl-xl" />
              <span className="absolute top-0 right-0 w-9 h-9 border-t-[3.5px] border-r-[3.5px] border-[#0B4DA2] rounded-tr-xl" />
              <span className="absolute bottom-0 left-0 w-9 h-9 border-b-[3.5px] border-l-[3.5px] border-[#0B4DA2] rounded-bl-xl" />
              <span className="absolute bottom-0 right-0 w-9 h-9 border-b-[3.5px] border-r-[3.5px] border-[#0B4DA2] rounded-br-xl" />
            </div>
          </div>
        )}

        {/* Mode Switcher Pill (Check-In / Check-Out) */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
          <div
            role="tablist"
            aria-label="Attendance mode"
            className="inline-flex rounded-full bg-white/92 backdrop-blur-xs p-1 shadow-sm border border-[#DDE5F0]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isCheckIn}
              onClick={() => {
                setMode('IN');
                setFeedbackError(null);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                isCheckIn
                  ? 'bg-[#0FA339] text-white shadow-2xs'
                  : 'text-[#182230] hover:bg-[#F4F7FB]'
              }`}
            >
              Check-In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isCheckIn}
              onClick={() => {
                setMode('OUT');
                setFeedbackError(null);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors ${
                !isCheckIn
                  ? 'bg-[#F5820D] text-white shadow-2xs'
                  : 'text-[#182230] hover:bg-[#F4F7FB]'
              }`}
            >
              Check-Out
            </button>
          </div>

          {capturedPhoto && (
            <button
              type="button"
              onClick={() => {
                setCapturedPhoto(null);
                setPhotoSourceLabel('');
              }}
              className="px-3 py-1.5 rounded-full bg-[#182230]/80 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#182230]"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retake</span>
            </button>
          )}
        </div>

        {/* Curved White Bottom Arch matching Mockup Screens 3 & 4 */}
        <svg
          viewBox="0 0 400 34"
          preserveAspectRatio="none"
          className="absolute bottom-0 inset-x-0 w-full h-8 block pointer-events-none"
          aria-hidden="true"
        >
          <path d="M0,30 Q200,-6 400,30 L400,34 L0,34 Z" fill="#FFFFFF" />
        </svg>
      </div>

      {/* Main White Body matching Mockup Screens 3 & 4 */}
      <div className="px-5 sm:px-8 pt-1 pb-8 max-w-md mx-auto flex flex-col items-center text-center space-y-5">
        {/* Primary Pill CTA Button (Green Check In / Orange Check Out) */}
        <div className="w-full max-w-[270px] -mt-2 relative z-10">
          <button
            type="button"
            onClick={() => handleAttendanceSubmit(mode)}
            disabled={submittingAction !== null}
            className={`w-full min-h-[56px] px-7 py-3.5 rounded-full font-display text-xl font-extrabold text-white inline-flex items-center justify-center gap-3 shadow-lg transition-all active:scale-[0.98] disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 ${
              isCheckIn
                ? 'bg-[#0FA339] hover:bg-[#0D8F32] shadow-[#0FA339]/30 focus-visible:outline-[#0FA339]'
                : 'bg-[#F5820D] hover:bg-[#DD7207] shadow-[#F5820D]/30 focus-visible:outline-[#F5820D]'
            }`}
          >
            {isCheckIn ? (
              <span className="w-7 h-7 rounded-full bg-white text-[#0FA339] flex items-center justify-center shrink-0">
                <Check className="w-4 h-4" strokeWidth={3.2} aria-hidden="true" />
              </span>
            ) : (
              <LogOut className="w-6 h-6 text-white shrink-0" strokeWidth={2.6} aria-hidden="true" />
            )}
            <span>
              {submittingAction === 'IN'
                ? 'Checking In...'
                : submittingAction === 'OUT'
                ? 'Checking Out...'
                : isCheckIn
                ? 'Check In'
                : 'Check Out'}
            </span>
          </button>
        </div>

        {/* Live Photo Verification Controls (Camera / Upload) */}
        <div className="w-full flex items-center justify-center gap-2.5">
          {cameraActive ? (
            <>
              <button
                type="button"
                onClick={snapFromLiveVideo}
                className="flex-1 min-h-[42px] px-4 py-2 rounded-full bg-[#0B4DA2] hover:bg-[#083A7E] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>Capture Face Photo</span>
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="min-h-[42px] px-4 py-2 rounded-full border border-[#DDE5F0] bg-white text-[#182230] text-xs font-bold hover:bg-[#F4F7FB]"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={startLiveCamera}
                className="flex-1 min-h-[40px] px-3.5 py-2 rounded-full bg-[#EBF3FF] hover:bg-[#DCEBFF] border border-[#C9DFFE] text-[#0B4DA2] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{capturedPhoto ? 'New Camera Photo' : 'Live Camera'}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 min-h-[40px] px-3.5 py-2 rounded-full bg-[#F4F7FB] hover:bg-[#E7EEF7] border border-[#DDE5F0] text-[#182230] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-[#0B4DA2] shrink-0" aria-hidden="true" />
                <span>{capturedPhoto ? 'Change Photo' : 'Upload Photo'}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="user"
                onChange={handleFileUpload}
                className="hidden"
                aria-label="Upload attendance verification photo"
              />
            </>
          )}
        </div>

        {cameraNotice && (
          <p className="w-full text-xs text-[#526071] bg-[#F4F7FB] rounded-xl border border-[#DDE5F0] px-3.5 py-2.5 text-left">
            {cameraNotice}
          </p>
        )}

        {/* Today's Check-In / Check-Out Time Block matching Mockup Screens 3 & 4 */}
        <div className="space-y-1 pt-1">
          <p className="text-sm font-medium text-[#182230]">
            {isCheckIn ? "Today's Check-In Time" : "Today's Check-Out Time"}
          </p>
          <p
            data-testid="live-clock"
            className={`font-display text-xl sm:text-2xl font-extrabold tabular-nums tracking-tight ${
              isCheckIn ? 'text-[#0FA339]' : 'text-[#0B4DA2]'
            }`}
          >
            {formatMockupDateTime(displayDate)}
          </p>
        </div>

        <hr className="w-full border-[#DDE5F0]" />

        {/* Observation Location Block (Location · Sub location · Unit · Stage) */}
        <div className="flex items-center justify-center gap-3 text-left">
          <MapPin
            className="w-7 h-7 text-[#0B4DA2] shrink-0"
            strokeWidth={2.2}
            aria-hidden="true"
          />
          <div>
            <p className="text-xs font-medium text-[#526071]">Allotted Observation Location</p>
            <p className="text-sm sm:text-base font-bold text-[#182230]">
              {displayLocation}
            </p>
            {displaySubParts && (
              <p className="text-xs font-semibold text-[#0B4DA2] mt-0.5">
                {displaySubParts}
              </p>
            )}
          </div>
        </div>

        {/* Live Foreground GPS Readout (Shown when GPS fix is captured) */}
        {lastGps && (
          <div className="w-full rounded-2xl bg-[#F4F7FB] border border-[#DDE5F0] px-4 py-3 text-left space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#0B4DA2]">
              <span className="inline-flex items-center gap-1.5">
                <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                Foreground GPS Verified
              </span>
              <span className="font-mono tabular-nums text-[#0FA339]">
                ±{lastGps.accuracyMeters.toFixed(1)} m
              </span>
            </div>
            <p className="font-mono text-xs text-[#182230] tabular-nums">
              {formatCoord(lastGps.latitude, 'lat')} · {formatCoord(lastGps.longitude, 'lng')}
            </p>
            {(() => {
              const prox = evaluateSiteProximity(lastGps, assignedLocation);
              return prox ? (
                <p className="text-[11px] text-[#526071]">{prox.summary}</p>
              ) : null;
            })()}
          </div>
        )}

        {validationStep && (
          <div
            role="status"
            className="w-full rounded-2xl bg-[#EBF3FF] border border-[#C9DFFE] px-4 py-3 text-xs font-semibold text-[#0B4DA2]"
          >
            {validationStep}
          </div>
        )}

        {feedbackError && (
          <div
            role="alert"
            className="w-full rounded-2xl bg-[#FDEEEE] border border-[#F8D0D0] px-4 py-3 text-xs font-semibold text-[#B42318] flex items-start gap-2.5 text-left"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{feedbackError}</span>
          </div>
        )}

        {/* Bottom Soft-Green Status Banner matching Mockup Screens 3 & 4 */}
        {showSuccessBanner ? (
          <div
            role="status"
            data-testid="attendance-screen-status"
            className="w-full rounded-2xl bg-[#E5F7E6] border border-[#C2EBC5] px-4 py-3.5 flex items-center gap-3.5 text-left"
          >
            <div className="w-10 h-10 rounded-full bg-[#0FA339] text-white flex items-center justify-center shrink-0">
              <Check className="w-5 h-5" strokeWidth={3} aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-sm sm:text-base font-extrabold text-[#11693B]">
                {isCheckIn ? 'Check-In Successful!' : 'Check-Out Successful!'}
              </p>
              <p className="text-xs font-semibold text-[#1E3A2F]">
                {isCheckIn ? 'Stay Safe at Work' : 'Have a Safe Journey'}
              </p>
            </div>
          </div>
        ) : (
          <div
            data-testid="attendance-screen-status"
            className="w-full rounded-2xl bg-[#EBF3FF] border border-[#C9DFFE] px-4 py-3.5 flex items-center gap-3 text-left"
          >
            <CheckCircle2
              className="w-6 h-6 text-[#0B4DA2] shrink-0"
              aria-hidden="true"
            />
            <div className="text-xs text-[#182230]">
              <p className="font-bold text-[#0B3C7D]">
                {capturedPhoto
                  ? `Photo ready (${photoSourceLabel}) — tap ${
                      isCheckIn ? 'Check In' : 'Check Out'
                    }`
                  : `Capture live photo then tap ${isCheckIn ? 'Check In' : 'Check Out'}`}
              </p>
              <p className="text-[#526071] mt-0.5">
                Foreground GPS is captured once on submit and verified by Firestore.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
