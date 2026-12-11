import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  LogOut,
  MapPin,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type {
  MemberOnboardingDraft,
  ObservationLocation,
  UserAccount,
} from '../types/safety';
import {
  formatLocationHierarchy,
  validateMemberOnboardingDraft,
} from '../utils/safetyLogic';
import { NtpcLogoBadge } from './NtpcBrandMark';

interface MemberOnboardingScreenProps {
  user: UserAccount;
  locations: ObservationLocation[];
  onComplete: (draft: MemberOnboardingDraft) => Promise<{ ok: boolean; error?: string }>;
  onLogout: () => void;
}

const DEPARTMENT_SUGGESTIONS = [
  'Boiler Operations',
  'Turbine Operations & Maintenance',
  'Coal Handling Plant (CHP)',
  'Ash Handling Plant',
  'Electrical & Switchyard',
  'Safety / HSE Department',
  'Mechanical Maintenance',
  'Control & Instrumentation (C&I)',
  'Civil & Plant Infrastructure',
  'Contractor Safety Supervision',
];

const SHIFT_PRESETS = [
  '06:00 – 14:00 (Shift A)',
  '14:00 – 22:00 (Shift B)',
  '22:00 – 06:00 (Shift C)',
  '06:30 – 18:30 (Day Shift)',
  '08:30 – 17:30 (General Shift)',
];

const UNIT_SUGGESTIONS = ['Unit 6', 'Unit 7', 'Unit 8', 'Unit 9', 'Common'];
const STAGE_SUGGESTIONS = ['Stage I', 'Stage II', 'Common Area'];

export function MemberOnboardingScreen({
  user,
  locations,
  onComplete,
  onLogout,
}: MemberOnboardingScreenProps) {
  const initialLocation = useMemo(
    () =>
      locations.find((l) => l.id === user.assignedLocationId) ?? locations[0],
    [locations, user.assignedLocationId]
  );

  const [fullName, setFullName] = useState(
    user.fullName && user.fullName !== 'Field Safety Steward' ? user.fullName : ''
  );
  const [employeeId, setEmployeeId] = useState(user.employeeId || '');
  const [jobTitle, setJobTitle] = useState(
    user.jobTitle && user.jobTitle !== 'Field Safety Steward' ? user.jobTitle : ''
  );
  const [department, setDepartment] = useState(
    user.department && user.department !== 'Plant Operations'
      ? user.department
      : DEPARTMENT_SUGGESTIONS[0]
  );
  const [shiftWindow, setShiftWindow] = useState(
    user.shiftWindow || SHIFT_PRESETS[0]
  );
  const [certificationCode, setCertificationCode] = useState(
    user.certificationCode || 'Plant Safety Induction'
  );
  const [phone, setPhone] = useState(
    user.phone && user.phone !== 'Not provided' ? user.phone : ''
  );

  const [selectedLocationId, setSelectedLocationId] = useState<string>(
    initialLocation?.id ?? 'unassigned'
  );
  const [assignedLocation, setAssignedLocation] = useState<string>(
    initialLocation?.location ??
      (user.assignedLocation !== 'Unassigned' ? user.assignedLocation : '')
  );
  const [assignedSubLocation, setAssignedSubLocation] = useState<string>(
    initialLocation?.subLocation ??
      (user.assignedSubLocation !== 'General Area' ? user.assignedSubLocation : '')
  );
  const [assignedUnit, setAssignedUnit] = useState<string>(
    initialLocation?.unit ?? user.assignedUnit ?? 'Unit 6'
  );
  const [assignedStage, setAssignedStage] = useState<string>(
    initialLocation?.stage ?? user.assignedStage ?? 'Stage II'
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectConfiguredLocation = (locId: string) => {
    setSelectedLocationId(locId);
    const matched = locations.find((l) => l.id === locId);
    if (matched) {
      setAssignedLocation(matched.location);
      setAssignedSubLocation(matched.subLocation);
      setAssignedUnit(matched.unit);
      setAssignedStage(matched.stage);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const draft: MemberOnboardingDraft = {
      fullName: fullName.trim(),
      employeeId: employeeId.trim().toUpperCase(),
      jobTitle: jobTitle.trim(),
      department: department.trim(),
      shiftWindow: shiftWindow.trim(),
      certificationCode: certificationCode.trim(),
      phone: phone.trim(),
      assignedLocationId: selectedLocationId || 'unassigned',
      assignedLocation: assignedLocation.trim(),
      assignedSubLocation: assignedSubLocation.trim(),
      assignedUnit: assignedUnit.trim(),
      assignedStage: assignedStage.trim(),
    };

    const check = validateMemberOnboardingDraft(draft);
    if (!check.ok) {
      setError(check.error ?? 'Please complete all required job and observation location fields.');
      return;
    }

    setSubmitting(true);
    const result = await onComplete(draft);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? 'Could not save your member registration. Please try again.');
    }
  };

  const previewHierarchy = formatLocationHierarchy({
    location: assignedLocation,
    subLocation: assignedSubLocation,
    unit: assignedUnit,
    stage: assignedStage,
  });

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-[#182230] flex flex-col">
      {/* Top NTPC Header */}
      <header className="bg-[#0B4DA2] text-white px-4 sm:px-6 py-4 shadow-sm">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <NtpcLogoBadge compact />
            <div className="min-w-0">
              <p className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                NTPC Barauni SafetyTrack
              </p>
              <p className="text-xs font-semibold text-[#FFC107] truncate">
                New Member Registration &amp; Observation Allotment
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="rounded-3xl bg-white border border-[#DDE5F0] shadow-sm overflow-hidden">
          <div className="bg-[#EBF3FF] border-b border-[#C9DFFE] px-5 sm:px-7 py-5 flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#0B4DA2] text-[#FFC107] flex items-center justify-center shrink-0">
              <UserCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#0B3C7D]">
                Complete Your Safety Member Profile
              </h1>
              <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                Welcome <span className="font-bold text-[#182230]">{user.email}</span>. Enter
                your job details and the plant Location, Sub location, Unit, and Stage you are
                allotted to observe before starting your shift.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-5 sm:p-7 space-y-6" noValidate>
            {/* Section 1: Personal & Job Details */}
            <section aria-labelledby="onboarding-job-heading" className="space-y-4">
              <div className="flex items-center gap-2 border-b border-[#EEF2F8] pb-2.5">
                <Briefcase className="w-4 h-4 text-[#0B4DA2]" aria-hidden="true" />
                <h2
                  id="onboarding-job-heading"
                  className="font-display text-sm sm:text-base font-extrabold text-[#0B3C7D]"
                >
                  1. Member &amp; Job Details
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="ob-fullname" className="block text-xs font-bold text-[#182230]">
                    Full Name <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="ob-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rajesh Kumar Singh"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#182230] focus:border-[#0B4DA2] focus:outline-none focus:ring-2 focus:ring-[#0B4DA2]/20"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ob-empid" className="block text-xs font-bold text-[#182230]">
                    Employee / Gate Pass ID <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="ob-empid"
                    type="text"
                    required
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value.toUpperCase())}
                    placeholder="e.g. NTPC-2041"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] font-mono text-sm uppercase text-[#182230] focus:border-[#0B4DA2] focus:outline-none focus:ring-2 focus:ring-[#0B4DA2]/20"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ob-jobtitle" className="block text-xs font-bold text-[#182230]">
                    Job Title / Designation <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="ob-jobtitle"
                    type="text"
                    required
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="e.g. Field Safety Officer / Junior Engineer"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#182230] focus:border-[#0B4DA2] focus:outline-none focus:ring-2 focus:ring-[#0B4DA2]/20"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ob-dept" className="block text-xs font-bold text-[#182230]">
                    Department <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="ob-dept"
                    type="text"
                    list="ntpc-department-list"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Boiler Operations"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#182230] focus:border-[#0B4DA2] focus:outline-none focus:ring-2 focus:ring-[#0B4DA2]/20"
                  />
                  <datalist id="ntpc-department-list">
                    {DEPARTMENT_SUGGESTIONS.map((d) => (
                      <option key={d} value={d} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ob-shift" className="block text-xs font-bold text-[#182230]">
                    Duty Shift Window <span className="text-[#E52E2E]">*</span>
                  </label>
                  <select
                    id="ob-shift"
                    value={shiftWindow}
                    onChange={(e) => setShiftWindow(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#182230] focus:border-[#0B4DA2] focus:outline-none focus:ring-2 focus:ring-[#0B4DA2]/20"
                  >
                    {SHIFT_PRESETS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ob-phone" className="block text-xs font-bold text-[#182230]">
                    Contact Phone Number <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="ob-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +91 98765 43210"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] font-mono text-sm text-[#182230] focus:border-[#0B4DA2] focus:outline-none focus:ring-2 focus:ring-[#0B4DA2]/20"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="ob-cert" className="block text-xs font-bold text-[#182230]">
                    Safety Certification / Qualification <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="ob-cert"
                    type="text"
                    required
                    value={certificationCode}
                    onChange={(e) => setCertificationCode(e.target.value)}
                    placeholder="e.g. Industrial Safety Diploma / PTW Authorized / OSHA-30"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#182230] focus:border-[#0B4DA2] focus:outline-none focus:ring-2 focus:ring-[#0B4DA2]/20"
                  />
                </div>
              </div>
            </section>

            {/* Section 2: Allotted Observation Location */}
            <section aria-labelledby="onboarding-location-heading" className="space-y-4">
              <div className="flex items-center gap-2 border-b border-[#EEF2F8] pb-2.5">
                <MapPin className="w-4 h-4 text-[#0B4DA2]" aria-hidden="true" />
                <h2
                  id="onboarding-location-heading"
                  className="font-display text-sm sm:text-base font-extrabold text-[#0B3C7D]"
                >
                  2. Allotted Observation Location
                </h2>
              </div>

              {locations.length > 0 && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="ob-configured-location"
                    className="block text-xs font-bold text-[#182230]"
                  >
                    Select Plant Observation Zone (Configured by Admin)
                  </label>
                  <select
                    id="ob-configured-location"
                    value={selectedLocationId}
                    onChange={(e) => handleSelectConfiguredLocation(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#F8FAFC] border border-[#0B4DA2]/35 text-sm font-semibold text-[#0B3C7D] focus:border-[#0B4DA2] focus:outline-none focus:ring-2 focus:ring-[#0B4DA2]/20"
                  >
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.location} · {loc.subLocation} · {loc.unit} · {loc.stage} ({loc.code})
                      </option>
                    ))}
                    <option value="unassigned">Other / Custom Observation Location</option>
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="ob-location" className="block text-xs font-bold text-[#182230]">
                    Location <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="ob-location"
                    type="text"
                    required
                    value={assignedLocation}
                    onChange={(e) => setAssignedLocation(e.target.value)}
                    placeholder="e.g. Boiler Area / Turbine Hall"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#182230] focus:border-[#0B4DA2] focus:outline-none focus:ring-2 focus:ring-[#0B4DA2]/20"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ob-sublocation" className="block text-xs font-bold text-[#182230]">
                    Sub Location <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="ob-sublocation"
                    type="text"
                    required
                    value={assignedSubLocation}
                    onChange={(e) => setAssignedSubLocation(e.target.value)}
                    placeholder="e.g. Coal Mill Bay 2 / TG Floor 12m"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#182230] focus:border-[#0B4DA2] focus:outline-none focus:ring-2 focus:ring-[#0B4DA2]/20"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ob-unit" className="block text-xs font-bold text-[#182230]">
                    Unit <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="ob-unit"
                    type="text"
                    list="ntpc-unit-list"
                    required
                    value={assignedUnit}
                    onChange={(e) => setAssignedUnit(e.target.value)}
                    placeholder="e.g. Unit 6, Unit 7, Common"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#182230] focus:border-[#0B4DA2] focus:outline-none focus:ring-2 focus:ring-[#0B4DA2]/20"
                  />
                  <datalist id="ntpc-unit-list">
                    {UNIT_SUGGESTIONS.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="ob-stage" className="block text-xs font-bold text-[#182230]">
                    Stage <span className="text-[#E52E2E]">*</span>
                  </label>
                  <input
                    id="ob-stage"
                    type="text"
                    list="ntpc-stage-list"
                    required
                    value={assignedStage}
                    onChange={(e) => setAssignedStage(e.target.value)}
                    placeholder="e.g. Stage I, Stage II"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-[#CBD5E1] text-sm text-[#182230] focus:border-[#0B4DA2] focus:outline-none focus:ring-2 focus:ring-[#0B4DA2]/20"
                  />
                  <datalist id="ntpc-stage-list">
                    {STAGE_SUGGESTIONS.map((st) => (
                      <option key={st} value={st} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="rounded-2xl bg-[#F4F7FB] border border-[#DDE5F0] px-4 py-3 flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-[#0FA339] shrink-0" aria-hidden="true" />
                <div className="text-xs min-w-0">
                  <p className="font-bold text-[#0B3C7D]">Allotted Observation Area Summary</p>
                  <p className="text-[#334155] truncate mt-0.5">{previewHierarchy}</p>
                </div>
              </div>
            </section>

            {error && (
              <div
                role="alert"
                className="rounded-2xl bg-[#FDEEEE] border border-[#F8D0D0] px-4 py-3 text-xs font-semibold text-[#B42318] flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[52px] px-6 py-3 rounded-2xl bg-[#0B4DA2] hover:bg-[#083A7E] active:scale-[0.99] text-white font-display text-base font-extrabold shadow-md shadow-[#0B4DA2]/20 inline-flex items-center justify-center gap-2.5 transition-all disabled:opacity-60"
              >
                <CheckCircle2 className="w-5 h-5 text-[#FFC107]" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'Saving Registration...'
                    : 'Save Details & Enter SafetyTrack'}
                </span>
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
