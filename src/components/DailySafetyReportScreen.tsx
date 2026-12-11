import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  HardHat,
  PersonStanding,
  Siren,
  Trash2,
  X,
} from 'lucide-react';
import {
  SAFETY_REPORT_CATEGORIES,
  type ObservationLocation,
  type ReportQuickPreset,
  type SafetyReport,
  type SafetyReportCategory,
  type SafetyReportDraft,
  type UserAccount,
} from '../types/safety';
import {
  formatDateReadable,
  formatLocationHierarchy,
  formatTimeShort,
  validateSafetyReportDraft,
} from '../utils/safetyLogic';
import { SafeImage } from './SafeImage';

interface DailySafetyReportScreenProps {
  user: UserAccount;
  locations: ObservationLocation[];
  reports: SafetyReport[];
  preset?: ReportQuickPreset;
  onSubmitReport: (
    draft: SafetyReportDraft
  ) => Promise<{ ok: boolean; error?: string }>;
  onOpenAdminPanel: () => void;
}

interface PresetConfig {
  title: string;
  category: SafetyReportCategory;
  quoteLine1: string;
  quoteLine2: string;
  remarksPlaceholder: string;
  icon: typeof PersonStanding;
  iconColor: string;
  events: string[];
}

const PRESET_CONFIG: Record<ReportQuickPreset, PresetConfig> = {
  near_miss: {
    title: 'Raise Near Miss',
    category: 'Safety Observation',
    quoteLine1: 'A near miss',
    quoteLine2: 'is a learning opportunity!',
    remarksPlaceholder: 'How it could have been worse?',
    icon: PersonStanding,
    iconColor: 'text-[#0B4DA2]',
    events: [
      'Struck by moving trolley',
      'Slip or trip on wet walkway',
      'Dropped tool from elevated platform',
      'Unsecured scaffolding plank noticed',
      'Near contact with material handling vehicle',
      'Other — specify in remarks',
    ],
  },
  daily_check: {
    title: 'Daily Safety Check',
    category: 'Site Inspection',
    quoteLine1: 'Daily checks keep',
    quoteLine2: 'every shift zero-incident!',
    remarksPlaceholder: 'Summarize inspection observations...',
    icon: ClipboardCheck,
    iconColor: 'text-[#0B4DA2]',
    events: [
      'Boiler & turbine walkway housekeeping check',
      'PPE compliance walkthrough completed',
      'Fire extinguisher & hydrant readiness check',
      'Permit-to-work & LOTO tag verification',
      'Electrical panel & earthing safety check',
      'Other — specify in remarks',
    ],
  },
  hazard: {
    title: 'Report Hazard',
    category: 'Unsafe Condition',
    quoteLine1: 'Spot a hazard early,',
    quoteLine2: 'prevent an accident!',
    remarksPlaceholder: 'Describe the unsafe condition observed...',
    icon: AlertTriangle,
    iconColor: 'text-[#E52E2E]',
    events: [
      'Oil or water spill on walkway',
      'Damaged electrical cable insulation',
      'Missing guardrail or open pit barricade',
      'Low illumination in plant corridor',
      'Steam or compressed air line leak',
      'Other — specify in remarks',
    ],
  },
  unsafe_act: {
    title: 'Report Unsafe Act',
    category: 'Unsafe Act',
    quoteLine1: 'Safe behavior is',
    quoteLine2: "everyone's responsibility!",
    remarksPlaceholder: 'Describe the unsafe practice observed...',
    icon: HardHat,
    iconColor: 'text-[#5A4FCF]',
    events: [
      'Working at height without safety harness',
      'Missing helmet or safety goggles in plant zone',
      'Bypassing machine guard or safety interlock',
      'Improper rigging or load lifting practice',
      'Hot work attempted without valid permit',
      'Other — specify in remarks',
    ],
  },
  emergency: {
    title: 'Emergency Incident',
    category: 'Emergency Drill',
    quoteLine1: 'Act fast, alert control,',
    quoteLine2: 'protect every life!',
    remarksPlaceholder: 'Detail immediate emergency situation & actions...',
    icon: Siren,
    iconColor: 'text-[#139B38]',
    events: [
      'Fire or smoke alarm activation',
      'Medical first-aid emergency',
      'Gas or chemical leak alert',
      'Electrical arc or flash incident',
      'Plant evacuation assembly drill',
      'Other — specify in remarks',
    ],
  },
};

const NTPC_PLANT_LOCATIONS = [
  'Material Handling Area',
  'Boiler Area — Unit 6 & 7',
  'Turbine Hall',
  'Coal Handling Plant (CHP)',
  'Switchyard & Transformer Bay',
  'Ash Handling Plant',
  'Cooling Tower Area',
  'Main Control Room & Admin Block',
];

function getTodayInputs(): { dateValue: string; timeValue: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return { dateValue: `${y}-${m}-${d}`, timeValue: `${hh}:${mm}` };
}

function formatShortDisplayDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  return `${String(dt.getDate()).padStart(2, '0')} ${dt.toLocaleDateString('en-GB', {
    month: 'short',
  })} ${dt.getFullYear()}`;
}

export function DailySafetyReportScreen({
  user,
  locations,
  reports,
  preset = 'near_miss',
  onSubmitReport,
  onOpenAdminPanel,
}: DailySafetyReportScreenProps) {
  const config = PRESET_CONFIG[preset];
  const BannerIcon = config.icon;

  const defaultLocation =
    locations.find((loc) => loc.id === user.assignedLocationId) ?? locations[0];
  const initialDateTime = getTodayInputs();

  const [category, setCategory] = useState<SafetyReportCategory>(config.category);
  const [eventDetail, setEventDetail] = useState<string>(config.events[0]);
  const [locationId, setLocationId] = useState<string>(defaultLocation?.id ?? '');
  const [locationName, setLocationName] = useState<string>(
    defaultLocation?.location ??
      (user.assignedLocation && user.assignedLocation !== 'Unassigned'
        ? user.assignedLocation
        : '')
  );
  const [subLocation, setSubLocation] = useState<string>(
    defaultLocation?.subLocation ??
      (user.assignedSubLocation && user.assignedSubLocation !== 'Unassigned'
        ? user.assignedSubLocation
        : '')
  );
  const [unit, setUnit] = useState<string>(
    defaultLocation?.unit ??
      (user.assignedUnit && user.assignedUnit !== 'Unassigned' ? user.assignedUnit : '')
  );
  const [stage, setStage] = useState<string>(
    defaultLocation?.stage ??
      (user.assignedStage && user.assignedStage !== 'Unassigned' ? user.assignedStage : '')
  );
  const [eventDate, setEventDate] = useState<string>(initialDateTime.dateValue);
  const [eventTime, setEventTime] = useState<string>(initialDateTime.timeValue);
  const [remarks, setRemarks] = useState('');
  const [correctiveAction, setCorrectiveAction] = useState('');
  const [showAdvancedCategory, setShowAdvancedCategory] = useState(false);

  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [previewReport, setPreviewReport] = useState<SafetyReport | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const nextCfg = PRESET_CONFIG[preset];
    setCategory(nextCfg.category);
    setEventDetail(nextCfg.events[0]);
    setError(null);
    setSuccessMsg(null);
  }, [preset]);

  useEffect(() => {
    if (locations.length === 0) {
      setLocationId('');
      return;
    }
    if (!locations.some((loc) => loc.id === locationId)) {
      const next =
        locations.find((loc) => loc.id === user.assignedLocationId) ?? locations[0];
      if (next) {
        setLocationId(next.id);
        setLocationName(next.location);
        setSubLocation(next.subLocation);
        setUnit(next.unit);
        setStage(next.stage);
      }
    }
  }, [locations, locationId, user.assignedLocationId]);

  const handleSelectConfiguredLocation = (nextId: string) => {
    setLocationId(nextId);
    const chosen = locations.find((loc) => loc.id === nextId);
    if (chosen) {
      setLocationName(chosen.location);
      setSubLocation(chosen.subLocation);
      setUnit(chosen.unit);
      setStage(chosen.stage);
    }
  };

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (locations.length === 0) {
      setError('Add at least one observation location in Admin Panel before submitting safety reports.');
      return;
    }

    if (!remarks.trim() || remarks.trim().length < 5) {
      setError('Enter remarks describing the observation or how it could have been worse.');
      return;
    }

    if (!correctiveAction.trim() || correctiveAction.trim().length < 5) {
      setError('Enter the immediate corrective or preventive action taken.');
      return;
    }

    const composedDescription = `${eventDetail} (${formatShortDisplayDate(
      eventDate
    )} ${eventTime}) — ${remarks.trim()}`;

    const draft: SafetyReportDraft = {
      category,
      locationId,
      locationName: locationName.trim(),
      subLocation: subLocation.trim(),
      unit: unit.trim(),
      stage: stage.trim(),
      description: composedDescription,
      correctiveAction: correctiveAction.trim(),
      photoUrl,
    };

    const validation = validateSafetyReportDraft(draft);
    if (!validation.ok) {
      setError(validation.error ?? 'Please complete all required fields.');
      return;
    }

    setSubmitting(true);
    const result = await onSubmitReport(draft);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? 'Unable to submit report.');
      return;
    }

    setSuccessMsg(
      `${config.title} saved to Cloud Firestore (${category}) and queued for HSE review.`
    );
    setRemarks('');
    setCorrectiveAction('');
    setPhotoUrl(undefined);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-3.5 sm:p-5 lg:p-6 items-start">
      {/* Primary Report Form Card matching Mockup Screen 5 */}
      <section className="lg:col-span-7 rounded-3xl bg-white border border-[#DDE5F0] shadow-xs p-5 sm:p-6">
        {/* Motivational Quote Banner matching Mockup Screen 5 */}
        <div className="flex items-center justify-center gap-4 pb-5 mb-5 border-b border-[#EEF2F8]">
          <div className="w-14 h-14 rounded-2xl bg-[#EBF3FF] flex items-center justify-center shrink-0">
            <BannerIcon
              className={`w-9 h-9 ${config.iconColor}`}
              strokeWidth={2.3}
              aria-hidden="true"
            />
          </div>
          <p className="font-display text-base sm:text-lg font-extrabold text-[#0B3C7D] leading-snug text-center">
            {config.quoteLine1}
            <br />
            {config.quoteLine2}
          </p>
        </div>

        {locations.length === 0 ? (
          <div className="rounded-2xl bg-[#F4F7FB] border border-[#DDE5F0] p-6 text-center space-y-3">
            <Building2 className="w-8 h-8 text-[#0B4DA2] mx-auto" aria-hidden="true" />
            <p className="text-sm font-bold text-[#182230]">No Observation Locations Configured Yet</p>
            <p className="text-xs text-[#526071]">
              {user.role === 'admin'
                ? 'Add plant Location, Sub location, Unit, and Stage entries in the Admin Panel before submitting safety reports.'
                : 'Wait for your HSE Administrator to configure active observation locations.'}
            </p>
            {user.role === 'admin' && (
              <button
                type="button"
                onClick={onOpenAdminPanel}
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2 rounded-xl bg-[#0B4DA2] hover:bg-[#083A7E] text-white text-sm font-bold"
              >
                Add Location in Admin Panel
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Event Details * */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="event-details-select"
                  className="block text-sm font-bold text-[#182230]"
                >
                  Event Details <span className="text-[#E52E2E]">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowAdvancedCategory((v) => !v)}
                  className="text-[11px] font-bold text-[#0B4DA2] hover:underline"
                >
                  {showAdvancedCategory ? 'Hide Category' : `Category: ${category}`}
                </button>
              </div>
              <select
                id="event-details-select"
                value={eventDetail}
                onChange={(e) => setEventDetail(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-sm font-medium text-[#182230] focus:outline-none focus:border-[#0B4DA2] focus:ring-2 focus:ring-[#0B4DA2]/20"
              >
                {config.events.map((ev) => (
                  <option key={ev} value={ev}>
                    {ev}
                  </option>
                ))}
              </select>
            </div>

            {/* Optional Full 10-Category Selector */}
            {showAdvancedCategory && (
              <div className="rounded-2xl bg-[#F4F7FB] border border-[#DDE5F0] p-3.5 space-y-3">
                <div className="space-y-1">
                  <label
                    htmlFor="hse-category-select"
                    className="block text-xs font-bold text-[#0B3C7D]"
                  >
                    HSE Report Category
                  </label>
                  <select
                    id="hse-category-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as SafetyReportCategory)}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#CBD5E1] text-xs font-semibold text-[#182230]"
                  >
                    {SAFETY_REPORT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Structured Observation Hierarchy: Location, Sub location, Unit, Stage */}
            <div className="rounded-2xl bg-[#F4F7FB] border border-[#DDE5F0] p-3.5 space-y-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="observation-location-preset"
                  className="block text-sm font-bold text-[#0B3C7D]"
                >
                  Plant Observation Location <span className="text-[#E52E2E]">*</span>
                </label>
                <select
                  id="observation-location-preset"
                  value={locationId}
                  onChange={(e) => handleSelectConfiguredLocation(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#CBD5E1] text-sm font-medium text-[#182230] focus:outline-none focus:border-[#0B4DA2] focus:ring-2 focus:ring-[#0B4DA2]/20"
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.location} · {loc.subLocation} ({loc.unit} / {loc.stage})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor="report-location-name"
                    className="block text-xs font-bold text-[#182230]"
                  >
                    Location <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="report-location-name"
                    type="text"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    placeholder="e.g. Boiler Area"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#182230]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="report-sub-location"
                    className="block text-xs font-bold text-[#182230]"
                  >
                    Sub location <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="report-sub-location"
                    type="text"
                    value={subLocation}
                    onChange={(e) => setSubLocation(e.target.value)}
                    placeholder="e.g. Economizer Hopper Zone"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#182230]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="report-unit"
                    className="block text-xs font-bold text-[#182230]"
                  >
                    Unit <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="report-unit"
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="e.g. Unit 6"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#182230]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="report-stage"
                    className="block text-xs font-bold text-[#182230]"
                  >
                    Stage <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="report-stage"
                    type="text"
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    placeholder="e.g. Stage I"
                    className="w-full min-h-[42px] px-3 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#182230]"
                  />
                </div>
              </div>
            </div>

            {/* Date & Time * matching Mockup Screen 5 */}
            <div className="space-y-1.5">
              <label
                htmlFor="report-date-input"
                className="block text-sm font-bold text-[#182230]"
              >
                Date &amp; Time <span className="text-[#E52E2E]">*</span>
              </label>
              <div className="flex items-center rounded-xl bg-white border border-[#CBD5E1] min-h-[46px] px-3 gap-2 focus-within:border-[#0B4DA2] focus-within:ring-2 focus-within:ring-[#0B4DA2]/20">
                <Calendar className="w-4 h-4 text-[#0B4DA2] shrink-0" aria-hidden="true" />
                <input
                  id="report-date-input"
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="flex-1 bg-transparent text-sm font-medium text-[#182230] focus:outline-none min-w-0"
                />
                <span className="h-5 w-px bg-[#CBD5E1]" aria-hidden="true" />
                <input
                  id="report-time-input"
                  type="time"
                  aria-label="Event time"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  className="w-24 bg-transparent text-sm font-mono font-medium text-[#182230] focus:outline-none tabular-nums"
                />
              </div>
            </div>

            {/* Remarks matching Mockup Screen 5 */}
            <div className="space-y-1.5">
              <label
                htmlFor="report-remarks"
                className="block text-sm font-bold text-[#182230]"
              >
                Remarks <span className="text-[#E52E2E]">*</span>
              </label>
              <textarea
                id="report-remarks"
                rows={2}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder={config.remarksPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#182230] placeholder:text-[#7B8794] focus:outline-none focus:border-[#0B4DA2] focus:ring-2 focus:ring-[#0B4DA2]/20 resize-y"
              />
            </div>

            {/* Corrective Action */}
            <div className="space-y-1.5">
              <label
                htmlFor="report-corrective"
                className="block text-sm font-bold text-[#182230]"
              >
                Immediate Action Taken <span className="text-[#E52E2E]">*</span>
              </label>
              <input
                id="report-corrective"
                type="text"
                value={correctiveAction}
                onChange={(e) => setCorrectiveAction(e.target.value)}
                placeholder="e.g. Area barricaded and supervisor informed"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#182230] placeholder:text-[#7B8794] focus:outline-none focus:border-[#0B4DA2] focus:ring-2 focus:ring-[#0B4DA2]/20"
              />
            </div>

            {/* Photo Preview (if uploaded) */}
            {photoUrl && (
              <div className="relative overflow-hidden rounded-2xl border border-[#DDE5F0] bg-[#F4F7FB]">
                <SafeImage
                  src={photoUrl}
                  alt="Attached site evidence photo"
                  className="w-full aspect-[16/9] object-cover"
                  fallbackLabel="Site Evidence Photo"
                />
                <button
                  type="button"
                  onClick={() => setPhotoUrl(undefined)}
                  aria-label="Remove attached photo"
                  className="absolute top-2.5 right-2.5 min-h-[38px] px-3 rounded-xl bg-[#182230]/85 text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#182230]"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#FDEEEE] border border-[#F8D0D0] px-4 py-3 text-xs font-semibold text-[#B42318] flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="rounded-xl bg-[#E5F7E6] border border-[#C2EBC5] px-4 py-3 text-xs font-semibold text-[#11693B] flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Full-Width Blue Upload Photo + Deep Blue Submit Buttons matching Mockup Screen 5 */}
            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0B66C3] hover:bg-[#0955A5] active:scale-[0.99] text-white font-display text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2.5 shadow-sm transition-all"
              >
                <Camera className="w-5 h-5" aria-hidden="true" />
                <span>{photoUrl ? 'Change Photo' : 'Upload Photo'}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoUpload}
                className="hidden"
                aria-label="Upload safety report evidence photo"
              />

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-[#0B4DA2] hover:bg-[#083A7E] active:scale-[0.99] text-white font-display text-base font-extrabold shadow-md shadow-[#0B4DA2]/20 transition-all disabled:opacity-60"
              >
                {submitting ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Right / Secondary Column: Recently Logged Reports */}
      <section className="lg:col-span-5 rounded-3xl bg-white border border-[#DDE5F0] shadow-xs p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#0B3C7D]">
            Recent Submissions
          </h2>
          <span className="text-xs font-mono font-bold text-[#526071] tabular-nums">
            {reports.length} total
          </span>
        </div>

        {reports.length === 0 ? (
          <p className="text-xs text-[#526071] py-6 text-center">
            No reports submitted yet. Your submitted near misses and safety checks appear
            here immediately.
          </p>
        ) : (
          <div
            data-testid="submitted-reports-list"
            className="divide-y divide-[#EEF2F8]"
          >
            {reports.slice(0, 6).map((report) => (
              <article key={report.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#0B4DA2]">{report.category}</span>
                  <span
                    className={`font-bold ${
                      report.status === 'approved'
                        ? 'text-[#0FA339]'
                        : report.status === 'follow_up'
                        ? 'text-[#E52E2E]'
                        : 'text-[#F5820D]'
                    }`}
                  >
                    {report.status === 'approved'
                      ? 'Approved'
                      : report.status === 'follow_up'
                      ? 'Follow-up'
                      : 'Pending'}
                  </span>
                </div>
                <p className="text-sm font-medium text-[#182230] line-clamp-2">
                  {report.description}
                </p>
                <p className="text-xs text-[#526071] tabular-nums">
                  {formatLocationHierarchy(report)} · {formatDateReadable(report.dateKey)}{' '}
                  {formatTimeShort(report.submittedAtIso)}
                </p>
                {report.photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPreviewReport(report)}
                    className="text-xs font-bold text-[#0B66C3] hover:underline"
                  >
                    View Attached Photo
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Photo Lightbox */}
      {previewReport && previewReport.photoUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-photo-modal-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white w-full max-w-lg rounded-3xl border border-[#DDE5F0] overflow-hidden">
            <div className="p-4 flex items-center justify-between border-b border-[#DDE5F0]">
              <div>
                <h3
                  id="report-photo-modal-title"
                  className="font-display text-base font-bold text-[#0B3C7D]"
                >
                  {previewReport.category} · {formatLocationHierarchy(previewReport)}
                </h3>
                <p className="text-xs text-[#526071]">{previewReport.employeeName}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewReport(null)}
                aria-label="Close photo preview"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-[#F4F7FB]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="aspect-[16/10] bg-[#182230]">
              <SafeImage
                src={previewReport.photoUrl}
                alt={`${previewReport.category} site evidence`}
                className="w-full h-full object-cover"
                fallbackLabel="Evidence Photo"
              />
            </div>
            <div className="p-4 text-xs text-[#526071] space-y-1">
              <p className="text-sm font-medium text-[#182230]">{previewReport.description}</p>
              <p>Action: {previewReport.correctiveAction}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
