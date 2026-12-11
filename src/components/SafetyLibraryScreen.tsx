import { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckSquare,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Flame,
  Folder,
  GraduationCap,
  Hand,
  Info,
  MapPin,
  PhoneCall,
  RotateCcw,
  ShieldAlert,
  Square,
  Upload,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import type { TrainingModule } from '../types/safety';
import { EmergencyResponsibilityBoard } from './EmergencyResponsibilityBoard';

interface SafetyLibraryScreenProps {
  trainingModules: TrainingModule[];
  isAdmin?: boolean;
  onOpenAdminTraining?: () => void;
}

interface LibraryResource {
  id: string;
  title: string;
  subtitle?: string;
  iconBg: string;
  iconColor: string;
  icon: typeof FileText;
  summary: string;
  sections: Array<{ heading: string; points: string[] }>;
}

const SAFETY_LIBRARY_ITEMS: LibraryResource[] = [
  {
    id: 'sops',
    title: 'SOPs & Procedures',
    subtitle: '(Safety Procedures)',
    iconBg: 'bg-[#0B66C3]',
    iconColor: 'text-white',
    icon: FileText,
    summary:
      'Standard Operating Procedures mandatory across NTPC Barauni thermal generation units, boiler decks, and maintenance zones.',
    sections: [
      {
        heading: 'Permit-to-Work (PTW) & LOTO',
        points: [
          'Verify positive isolation and apply personal padlock + danger tag before servicing any electrical or pressurized line.',
          'Confirm zero-energy test with shift charge engineer prior to signing permit clearance.',
          'Display active PTW copy visibly at the job location throughout the shift.',
        ],
      },
      {
        heading: 'Work at Height & Confined Space',
        points: [
          'Full-body double-lanyard safety harness mandatory above 1.8 meters with certified anchor point.',
          'Continuous O2 (19.5%–23.5%), LEL (0%), and CO/H2S gas testing mandatory prior to confined space entry.',
        ],
      },
    ],
  },
  {
    id: 'emergency',
    title: 'Emergency Preparedness Plan',
    iconBg: 'bg-[#EA3E1E]',
    iconColor: 'text-white',
    icon: Flame,
    summary:
      'Immediate response protocol for fire, steam leak, chemical release, electrical flash, or medical emergency inside NTPC Barauni Plant.',
    sections: [
      {
        heading: 'Immediate Action Steps',
        points: [
          'Trigger nearest Manual Call Point (MCP) and dial Plant Fire & Safety Control Room immediately.',
          'Evacuate upwind to the designated Assembly Point — never use elevators during alarms.',
          'Conduct headcount via shift supervisor and report missing personnel to Emergency Commander.',
        ],
      },
      {
        heading: 'Location of Assembly Point',
        points: [
          'In front of Administrative Building Stage 2',
          'Near parking of Service Building Stage 2',
          'CHP Area in front of Central Store Stage 2',
        ],
      },
    ],
  },
  {
    id: 'responsibility',
    title: 'Responsibility During Emergency',
    subtitle: '(CIC, WIC, Support, Technical Advisory & Security Teams)',
    iconBg: 'bg-[#1B3B82]',
    iconColor: 'text-[#FFC107]',
    icon: Users,
    summary:
      'Official NTPC Barauni Responsibility During Emergency boards with Core Team organization chart, Assembly Points, Emergency Contact Numbers, and role-wise duties.',
    sections: [],
  },
  {
    id: 'sirens',
    title: 'Essential Sounds – Emergency Siren',
    subtitle: '(Siren Codes & Required Action)',
    iconBg: 'bg-[#D97706]',
    iconColor: 'text-white',
    icon: Volume2,
    summary:
      'While at work, you may hear a siren sound. For your safety, you need to remember what the specific siren sounds mean & what you must do.',
    sections: [],
  },
  {
    id: 'lmra',
    title: 'LMRA Pocket Card',
    subtitle: '(Last Minute Risk Assessment / अंतिम क्षण जोखिम मूल्यांकन)',
    iconBg: 'bg-[#15803D]',
    iconColor: 'text-white',
    icon: ClipboardCheck,
    summary:
      'Perform a Last Minute Risk Assessment (STOP → LOOK → THINK → CONTROL → START) before starting or resuming any task at NTPC Barauni.',
    sections: [],
  },
  {
    id: 'training',
    title: 'Safety Training',
    subtitle: '(Uploaded Modules & Material)',
    iconBg: 'bg-[#EBF3FF]',
    iconColor: 'text-[#153B6E]',
    icon: GraduationCap,
    summary:
      'Plant safety training modules uploaded by the HSE Admin team, refresher inductions, toolbox talk topics, and downloadable training material.',
    sections: [
      {
        heading: 'Core Induction Modules',
        points: [
          'Module 1: Life Saving Safety Rules & Zero-Incident Culture at NTPC Barauni',
          'Module 2: Electrical Arc Flash Protection & Switchyard Safe Clearance',
          'Module 3: Material Handling, Crane Rigging Signals & Forklift Pedestrian Zones',
          'Module 4: Fire Extinguisher Classification (ABC, CO2, Foam) & Live Drill Basics',
        ],
      },
    ],
  },
  {
    id: 'dos_donts',
    title: "Dos & Don'ts",
    iconBg: 'bg-[#0B66C3]',
    iconColor: 'text-white',
    icon: Info,
    summary:
      'Everyday shop-floor safety rules to keep every NTPC Barauni employee and contractor safe on shift.',
    sections: [
      {
        heading: 'Mandatory Dos',
        points: [
          'Always wear IS-certified safety helmet, reflective vest, safety shoes, and task-specific PPE.',
          'Report every near miss, unsafe act, and oil/water spill immediately in SafetyTrack.',
          'Keep fire hydrants, eyewash stations, and emergency exits unobstructed at all times.',
        ],
      },
      {
        heading: "Strict Don'ts",
        points: [
          'Never bypass machine interlocks, safety guards, or electrical earth leakage relays.',
          'Never walk under suspended crane loads or enter barricaded zones without authorization.',
          'Never use mobile phones while walking across plant roadways or operating machinery.',
        ],
      },
    ],
  },
  {
    id: 'references',
    title: 'Reference Documents',
    iconBg: 'bg-[#FFF4E5]',
    iconColor: 'text-[#F59E0B]',
    icon: Folder,
    summary:
      'Applicable statutory HSE codes, Indian Standards, and NTPC Corporate Safety Manuals.',
    sections: [
      {
        heading: 'Key Standards & Manuals',
        points: [
          'NTPC Corporate Safety Policy & Contractor Safety Management Guidelines (Rev. 2026)',
          'CEA (Measures Relating to Safety and Electric Supply) Regulations',
          'IS 2925 (Industrial Safety Helmets) & IS 3521 (Full Body Safety Harnesses)',
          'Factories Act & Bihar Industrial Safety Rules — Boiler & Pressure Vessel Compliance',
        ],
      },
    ],
  },
  {
    id: 'contacts',
    title: 'Useful Contacts',
    subtitle: '(Emergency Calls & Intercom)',
    iconBg: 'bg-[#0E8A7D]',
    iconColor: 'text-white',
    icon: PhoneCall,
    summary: '24×7 NTPC Barauni Plant Emergency & HSE Support Directory.',
    sections: [],
  },
];

interface EmergencyContactEntry {
  id: string;
  label: string;
  intercom: string;
  mobile?: string;
}

const USEFUL_EMERGENCY_CONTACTS: EmergencyContactEntry[] = [
  {
    id: 'cisf_fire',
    label: 'CISF Fire Station',
    intercom: '6101',
    mobile: '7783035736',
  },
  {
    id: 'ambulance',
    label: 'Ambulance',
    intercom: '6102',
    mobile: '9661466825',
  },
  {
    id: 'main_control',
    label: 'Main Control Room',
    intercom: '6099',
    mobile: '9262799392',
  },
  {
    id: 'safety_control',
    label: 'Safety Control Room',
    intercom: '6103',
  },
];

interface EmergencySirenCode {
  id: string;
  sirenPattern: string;
  repeats: string;
  meaning: string;
  action: string;
  accentBorder: string;
  meaningColor: string;
  rowHighlight?: string;
}

const EMERGENCY_SIREN_CODES: EmergencySirenCode[] = [
  {
    id: 'testing',
    sirenPattern: '1 minute - Continuous',
    repeats: 'No repeat',
    meaning: 'Testing',
    action: 'Nothing – continue work',
    accentBorder: 'border-l-[#0B66C3]',
    meaningColor: 'text-[#0B4DA2]',
  },
  {
    id: 'fire',
    sirenPattern: '10 seconds ON & 5 seconds OFF',
    repeats: '3 times',
    meaning: 'Fire',
    action: 'Stay alert for instructions',
    accentBorder: 'border-l-[#EA580C]',
    meaningColor: 'text-[#C2410C]',
  },
  {
    id: 'chemical_other',
    sirenPattern: '20 seconds ON & 15 seconds OFF',
    repeats: '3 times',
    meaning: 'Any other emergency like chemical leak',
    action: 'Stay alert for instructions',
    accentBorder: 'border-l-[#D97706]',
    meaningColor: 'text-[#B45309]',
  },
  {
    id: 'major_emergency',
    sirenPattern: '20 seconds ON & 15 seconds OFF',
    repeats: '5 times',
    meaning: 'Major Emergency',
    action: 'Leave work area & Go to nearest Assembly Point',
    accentBorder: 'border-l-[#DC2626]',
    meaningColor: 'text-[#B91C1C]',
    rowHighlight: 'bg-[#FEF2F2]/70',
  },
  {
    id: 'all_clear',
    sirenPattern: '2 minutes – Continuous',
    repeats: 'No repeat',
    meaning: 'All Clear / All OK',
    action: 'Wait for Supervisor instructions',
    accentBorder: 'border-l-[#16A34A]',
    meaningColor: 'text-[#15803D]',
  },
];

interface LmraStep {
  id: string;
  stepNumber: number;
  titleEn: string;
  titleHi: string;
  headingEn?: string;
  headingHi?: string;
  descEn: string;
  descHi: string;
  badgeBg: string;
  titleColor: string;
}

const LMRA_FIVE_STEPS: LmraStep[] = [
  {
    id: 'lmra_step_1',
    stepNumber: 1,
    titleEn: 'STOP',
    titleHi: 'रुको',
    descEn: 'Take a moment. Do not start automatically.',
    descHi: 'एक क्षण रुको। स्वतः काम शुरू न करें।',
    badgeBg: 'bg-[#991B1B]',
    titleColor: 'text-[#991B1B]',
  },
  {
    id: 'lmra_step_2',
    stepNumber: 2,
    titleEn: 'LOOK',
    titleHi: 'देखो',
    descEn: 'Check six directions – ABOVE, BELOW, LEFT, RIGHT, FRONT, BACK.',
    descHi: 'छह दिशाओं की जाँच करें – ऊपर, नीचे, बायें, दायें, सामने, पीछे।',
    badgeBg: 'bg-[#1E3A8A]',
    titleColor: 'text-[#1E3A8A]',
  },
  {
    id: 'lmra_step_3',
    stepNumber: 3,
    titleEn: 'THINK',
    titleHi: 'सोचो',
    headingEn: 'IDENTIFY',
    headingHi: 'पहचानें',
    descEn: 'What can cause injury or damage?',
    descHi: 'क्या चीज चोट या नुकसान का कारण बन सकती है?',
    badgeBg: 'bg-[#14532D]',
    titleColor: 'text-[#14532D]',
  },
  {
    id: 'lmra_step_4',
    stepNumber: 4,
    titleEn: 'CONTROL',
    titleHi: 'नियंत्रण करो',
    descEn: 'Are the required controls in place?',
    descHi: 'क्या आवश्यक नियंत्रण लागू हैं?',
    badgeBg: 'bg-[#B91C1C]',
    titleColor: 'text-[#B91C1C]',
  },
  {
    id: 'lmra_step_5',
    stepNumber: 5,
    titleEn: 'START',
    titleHi: 'शुरू करो',
    headingEn: 'CONFIRM',
    headingHi: 'पुष्टि करें',
    descEn: 'Is it safe to start the work?',
    descHi: 'क्या काम शुरू करना सुरक्षित है?',
    badgeBg: 'bg-[#182230]',
    titleColor: 'text-[#182230]',
  },
];

interface LmraDirectionCheck {
  id: string;
  directionEn: string;
  directionHi: string;
  questionEn: string;
  questionHi: string;
  accentBg: string;
  accentBorder: string;
  directionIcon: typeof ArrowUp;
}

const LMRA_SIX_DIRECTIONS: LmraDirectionCheck[] = [
  {
    id: 'above',
    directionEn: 'ABOVE',
    directionHi: 'ऊपर',
    questionEn: 'Can anything fall, swing, leak or strike me?',
    questionHi: 'क्या कोई चीज मुझ पर गिर सकती है, झूल सकती है, रिस सकती है या मुझे लग सकती है?',
    accentBg: 'bg-[#7F1D1D]',
    accentBorder: 'border-l-[#7F1D1D]',
    directionIcon: ArrowUp,
  },
  {
    id: 'front',
    directionEn: 'FRONT',
    directionHi: 'सामने',
    questionEn: 'What can hit, crush, cut, burn or otherwise injure me?',
    questionHi:
      'ऐसी कोई चीज जो मुझे मार सकती है, कुचल सकती है, काट सकती है, जला सकती है या किसी अन्य प्रकार से घायल कर सकती है।',
    accentBg: 'bg-[#1E3A8A]',
    accentBorder: 'border-l-[#1E3A8A]',
    directionIcon: ArrowRight,
  },
  {
    id: 'right',
    directionEn: 'RIGHT',
    directionHi: 'दायें',
    questionEn: 'Is there any moving equipment, vehicle, energy or other activity?',
    questionHi: 'क्या दायें ओर कोई चलता उपकरण, वाहन, ऊर्जा या अन्य गतिविधि है?',
    accentBg: 'bg-[#B91C1C]',
    accentBorder: 'border-l-[#B91C1C]',
    directionIcon: ArrowRight,
  },
  {
    id: 'below',
    directionEn: 'BELOW',
    directionHi: 'नीचे',
    questionEn: 'Can I slip, trip, fall or step into an opening?',
    questionHi:
      'क्या मैं फिसल सकता हूँ, ठोकर खा सकता हूँ, गिर सकता हूँ या किसी खुले स्थान में कदम रख सकता हूँ?',
    accentBg: 'bg-[#1F2937]',
    accentBorder: 'border-l-[#1F2937]',
    directionIcon: ArrowDown,
  },
  {
    id: 'back',
    directionEn: 'BACK',
    directionHi: 'पीछे',
    questionEn: 'Is my escape route clear and safe?',
    questionHi: 'क्या मेरे पीछे का निकास मार्ग साफ और सुरक्षित है?',
    accentBg: 'bg-[#334155]',
    accentBorder: 'border-l-[#334155]',
    directionIcon: ArrowLeft,
  },
  {
    id: 'left',
    directionEn: 'LEFT',
    directionHi: 'बायें',
    questionEn: 'Is there any moving equipment, vehicle, energy or other activity?',
    questionHi: 'क्या बायें ओर कोई चलता उपकरण, वाहन, ऊर्जा या अन्य गतिविधि है?',
    accentBg: 'bg-[#14532D]',
    accentBorder: 'border-l-[#14532D]',
    directionIcon: ArrowLeft,
  },
];

interface LmraConfirmItem {
  id: string;
  labelEn: string;
  labelHi: string;
}

const LMRA_BEFORE_START_CHECKS: LmraConfirmItem[] = [
  {
    id: 'ppe',
    labelEn: 'Correct PPE worn?',
    labelHi: 'क्या सही पीपीई पहना है?',
  },
  {
    id: 'work_area',
    labelEn: 'Work area safe and clean?',
    labelHi: 'क्या कार्य स्थल सुरक्षित और स्वच्छ है?',
  },
  {
    id: 'permit',
    labelEn: 'Permit / Authorization available?',
    labelHi: 'क्या परमिट / अनुमति उपलब्ध है?',
  },
  {
    id: 'barricading',
    labelEn: 'Barricading / Signage adequate?',
    labelHi: 'क्या बैरिकेडिंग / संकेत पर्याप्त है?',
  },
  {
    id: 'energy_loto',
    labelEn: 'Energy isolated and locked out?',
    labelHi: 'क्या ऊर्जा अलग (आइसोलेट) और लॉक की गई है?',
  },
  {
    id: 'simops',
    labelEn: 'Simultaneous activities controlled?',
    labelHi: 'क्या साथ-साथ होने वाली गतिविधियाँ नियंत्रित हैं?',
  },
  {
    id: 'tools',
    labelEn: 'Tools & equipment safe?',
    labelHi: 'क्या उपकरण व औजार सुरक्षित हैं?',
  },
  {
    id: 'access_escape',
    labelEn: 'Safe access and escape route available?',
    labelHi: 'क्या सुरक्षित पहुँच और निकास मार्ग उपलब्ध है?',
  },
];

export function SafetyLibraryScreen({
  trainingModules,
  isAdmin,
  onOpenAdminTraining,
}: SafetyLibraryScreenProps) {
  const [selected, setSelected] = useState<LibraryResource | null>(null);
  const [expandedModuleId, setExpandedModuleId] = useState<string | null>(null);
  const [lmraChecked, setLmraChecked] = useState<Record<string, boolean>>({});

  const activeModules = trainingModules.filter((m) => m.isActive !== false);
  const lmraConfirmCount = LMRA_BEFORE_START_CHECKS.filter((item) => lmraChecked[item.id]).length;
  const lmraStepCount = LMRA_FIVE_STEPS.filter((step) => lmraChecked[step.id]).length;

  const toggleLmraCheck = (id: string) => {
    setLmraChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const resetLmraChecklist = () => {
    setLmraChecked({});
  };

  return (
    <div className="p-3.5 sm:p-5 lg:p-6 space-y-4">
      {/* Safety Library Rows */}
      <section
        aria-label="NTPC Barauni Safety Library"
        className="rounded-3xl bg-white border border-[#DDE5F0] shadow-xs divide-y divide-[#EEF2F8] overflow-hidden"
      >
        {SAFETY_LIBRARY_ITEMS.map((item) => {
          const Icon = item.icon;
          const isTrainingRow = item.id === 'training';
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelected(item)}
              className="w-full px-4 sm:px-5 py-4 hover:bg-[#F4F7FB] active:bg-[#EBF3FF] transition-colors flex items-center justify-between gap-4 text-left focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#0B4DA2]"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div
                  className={`w-12 h-12 rounded-2xl ${item.iconBg} ${item.iconColor} flex items-center justify-center shrink-0 shadow-2xs`}
                >
                  <Icon className="w-6 h-6" strokeWidth={2.2} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-base sm:text-lg font-bold text-[#182230] leading-snug">
                      {item.title}
                    </p>
                    {isTrainingRow && (
                      <span className="text-[11px] font-bold text-[#0B4DA2] bg-[#EBF3FF] border border-[#C9DFFE] px-2 py-0.5 rounded-lg tabular-nums">
                        {activeModules.length} Uploaded Module{activeModules.length === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>
                  {item.subtitle && (
                    <p className="text-xs sm:text-sm font-medium text-[#526071] leading-tight mt-0.5">
                      {item.subtitle}
                    </p>
                  )}
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-[#334155] shrink-0" aria-hidden="true" />
            </button>
          );
        })}
      </section>

      {/* Live Uploaded Safety Training Preview Section right below the library list */}
      {activeModules.length > 0 && (
        <section
          aria-label="Latest Uploaded Safety Training Modules"
          className="rounded-3xl bg-white border border-[#DDE5F0] shadow-xs p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#0B3C7D]">
                Uploaded Safety Training Modules
              </h2>
              <p className="text-xs text-[#526071]">
                Tap any module to read guidelines, view diagrams, or download training files.
              </p>
            </div>
            {isAdmin && onOpenAdminTraining && (
              <button
                type="button"
                onClick={onOpenAdminTraining}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B4DA2] hover:bg-[#083A7E] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Upload</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-[#EEF2F8]">
            {activeModules.slice(0, 4).map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => {
                  const trainingResource = SAFETY_LIBRARY_ITEMS.find((i) => i.id === 'training');
                  if (trainingResource) {
                    setSelected(trainingResource);
                    setExpandedModuleId(mod.id);
                  }
                }}
                className="w-full py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-3 text-left hover:bg-[#F4F7FB] rounded-xl px-2 transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#0B4DA2]">
                    <span>{mod.category}</span>
                    <span className="text-[#94A3B8]">·</span>
                    <span className="text-[#526071] font-mono">{mod.durationMinutes} min</span>
                  </div>
                  <p className="text-sm font-bold text-[#182230] truncate">{mod.title}</p>
                  <p className="text-xs text-[#526071] truncate">
                    {mod.targetLocation} · {mod.targetUnit} · {mod.targetStage}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#526071] shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Detail Reader Modal */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="library-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            className={`bg-white w-full ${
              selected.id === 'responsibility' ? 'sm:max-w-5xl' : 'sm:max-w-2xl'
            } rounded-t-3xl sm:rounded-3xl border border-[#DDE5F0] max-h-[90vh] flex flex-col overflow-hidden shadow-2xl`}
          >
            <div className="bg-[#0B4DA2] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="library-modal-title"
                  className="font-display text-base sm:text-lg font-bold truncate"
                >
                  {selected.title}
                </h2>
                {selected.subtitle && (
                  <p className="text-xs text-[#FFC107] font-semibold">{selected.subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  setExpandedModuleId(null);
                }}
                aria-label="Close safety document"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15 shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              <p className="text-sm text-[#334155] leading-relaxed">{selected.summary}</p>

              {/* Live Firestore Uploaded Training Modules when viewing Safety Training */}
              {selected.id === 'training' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-extrabold text-[#0B3C7D]">
                      Live Plant Training Modules ({activeModules.length})
                    </h3>
                    {isAdmin && onOpenAdminTraining && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(null);
                          onOpenAdminTraining();
                        }}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#07254D] hover:bg-[#051C3B] text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#FFC107]" aria-hidden="true" />
                        <span>Upload / Manage in Admin Panel</span>
                      </button>
                    )}
                  </div>

                  {activeModules.length === 0 ? (
                    <div className="rounded-2xl bg-[#F4F7FB] border border-[#DDE5F0] p-4 text-xs text-[#526071]">
                      No custom safety training modules have been uploaded yet.
                      {isAdmin
                        ? ' Open Admin Panel → Safety Training Modules to upload PDFs, posters, or safety handbooks.'
                        : ' Your HSE Administrator can publish plant-specific training modules here.'}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {activeModules.map((mod) => {
                        const isExpanded =
                          expandedModuleId === mod.id || activeModules.length === 1;
                        const isImageAttachment = Boolean(
                          mod.fileDataUrl && mod.fileMimeType?.startsWith('image/')
                        );
                        return (
                          <article
                            key={mod.id}
                            className="rounded-2xl bg-[#F4F7FB] border border-[#C9DFFE] p-4 space-y-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                                  <span className="text-[#0B4DA2]">{mod.category}</span>
                                  <span className="inline-flex items-center gap-1 text-[#526071]">
                                    <Clock className="w-3 h-3" aria-hidden="true" />
                                    {mod.durationMinutes} min
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-[#526071]">
                                    <MapPin className="w-3 h-3" aria-hidden="true" />
                                    {mod.targetLocation} · {mod.targetUnit} · {mod.targetStage}
                                  </span>
                                </div>
                                <h4 className="font-display text-sm sm:text-base font-extrabold text-[#182230]">
                                  {mod.title}
                                </h4>
                                <p className="text-xs text-[#334155] leading-relaxed">
                                  {mod.summary}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedModuleId(isExpanded ? null : mod.id)
                                }
                                className="min-h-[34px] px-3 py-1 rounded-xl bg-white border border-[#CBD5E1] text-xs font-bold text-[#0B4DA2] shrink-0"
                              >
                                {isExpanded ? 'Hide' : 'Read'}
                              </button>
                            </div>

                            {isExpanded && (
                              <div className="pt-3 border-t border-[#DDE5F0] space-y-3">
                                <div className="text-xs sm:text-sm text-[#182230] whitespace-pre-line leading-relaxed bg-white rounded-xl border border-[#DDE5F0] p-3.5">
                                  {mod.content}
                                </div>

                                {isImageAttachment && mod.fileDataUrl && (
                                  <div className="rounded-xl overflow-hidden border border-[#DDE5F0] bg-white">
                                    <img
                                      src={mod.fileDataUrl}
                                      alt={mod.fileName || mod.title}
                                      className="w-full max-h-72 object-contain bg-[#F8FAFC]"
                                    />
                                  </div>
                                )}

                                <div className="flex flex-wrap items-center gap-2">
                                  {mod.fileDataUrl && (
                                    <a
                                      href={mod.fileDataUrl}
                                      download={mod.fileName || `${mod.title}.pdf`}
                                      className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#0B4DA2] hover:bg-[#083A7E] text-white text-xs font-bold inline-flex items-center gap-1.5"
                                    >
                                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>Download {mod.fileName || 'Attachment'}</span>
                                    </a>
                                  )}
                                  {mod.resourceUrl && (
                                    <a
                                      href={mod.resourceUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="min-h-[38px] px-3.5 py-2 rounded-xl bg-white border border-[#0B4DA2] text-[#0B4DA2] hover:bg-[#EBF3FF] text-xs font-bold inline-flex items-center gap-1.5"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>Open Training Link</span>
                                    </a>
                                  )}
                                </div>

                                <p className="text-[11px] text-[#526071]">
                                  Uploaded by {mod.uploadedByName}
                                </p>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {selected.id === 'contacts' && (
                <div className="space-y-3">
                  <h3 className="font-display text-sm font-extrabold text-[#0B3C7D]">
                    24×7 Emergency Control Numbers
                  </h3>
                  <div className="space-y-2.5">
                    {USEFUL_EMERGENCY_CONTACTS.map((contact) => (
                      <div
                        key={contact.id}
                        className="rounded-2xl bg-[#F4F7FB] border border-[#DDE5F0] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <p className="font-display text-sm sm:text-base font-extrabold text-[#182230]">
                            {contact.label}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#334155]">
                            <span>
                              Intercom:{' '}
                              <strong className="font-mono text-[#0B4DA2] tabular-nums">
                                {contact.intercom}
                              </strong>
                            </span>
                            {contact.mobile && (
                              <span>
                                Mobile:{' '}
                                <strong className="font-mono text-[#182230] tabular-nums">
                                  {contact.mobile}
                                </strong>
                              </span>
                            )}
                          </div>
                        </div>

                        {contact.mobile && (
                          <a
                            href={`tel:${contact.mobile}`}
                            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0E8A7D] hover:bg-[#0B7368] text-white text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 transition-colors"
                          >
                            <PhoneCall className="w-4 h-4" aria-hidden="true" />
                            <span>Call Mobile</span>
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(selected.id === 'sirens' || selected.id === 'emergency') && (
                <div className="space-y-3">
                  <div>
                    <h3 className="font-display text-sm font-extrabold text-[#0B3C7D]">
                      Essential Sounds – Emergency Siren
                    </h3>
                    {selected.id === 'emergency' && (
                      <p className="text-xs text-[#526071] mt-0.5 leading-relaxed">
                        While at work, you may hear a siren sound. For your safety, you need to
                        remember what the specific siren sounds mean &amp; what you must do.
                      </p>
                    )}
                  </div>

                  {/* Desktop Table View */}
                  <div className="hidden sm:block rounded-2xl border border-[#DDE5F0] overflow-hidden bg-white">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#EEF4FC] border-b border-[#DDE5F0] text-[11px] font-extrabold uppercase tracking-wide text-[#0B3C7D]">
                          <th className="py-3 px-3.5">You Hear a Siren</th>
                          <th className="py-3 px-3">That Repeats</th>
                          <th className="py-3 px-3">What It Means</th>
                          <th className="py-3 px-3.5">What You Must Do</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF2F8] text-xs sm:text-sm">
                        {EMERGENCY_SIREN_CODES.map((code) => (
                          <tr
                            key={code.id}
                            className={`border-l-4 ${code.accentBorder} ${code.rowHighlight ?? 'bg-white'}`}
                          >
                            <td className="py-3 px-3.5 font-semibold text-[#182230] align-top">
                              {code.sirenPattern}
                            </td>
                            <td className="py-3 px-3 font-medium text-[#334155] whitespace-nowrap align-top">
                              {code.repeats}
                            </td>
                            <td className={`py-3 px-3 font-bold align-top ${code.meaningColor}`}>
                              {code.meaning}
                            </td>
                            <td className="py-3 px-3.5 font-medium text-[#182230] align-top leading-snug">
                              {code.action}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Stacked Cards View */}
                  <div className="sm:hidden space-y-2.5">
                    {EMERGENCY_SIREN_CODES.map((code) => (
                      <div
                        key={code.id}
                        className={`rounded-2xl border border-[#DDE5F0] border-l-4 ${code.accentBorder} ${code.rowHighlight ?? 'bg-[#F8FAFC]'} p-3.5 space-y-2`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className={`font-display text-sm font-extrabold ${code.meaningColor}`}>
                            {code.meaning}
                          </p>
                          <span className="text-[11px] font-bold text-[#334155] bg-white border border-[#DDE5F0] px-2 py-0.5 rounded-lg shrink-0">
                            {code.repeats}
                          </span>
                        </div>
                        <div className="text-xs text-[#334155] space-y-1">
                          <p>
                            <span className="font-semibold text-[#526071]">You Hear a Siren: </span>
                            <span className="font-bold text-[#182230]">{code.sirenPattern}</span>
                          </p>
                          <p>
                            <span className="font-semibold text-[#526071]">What You Must Do: </span>
                            <span className="font-semibold text-[#182230]">{code.action}</span>
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selected.id === 'lmra' && (
                <div className="space-y-5">
                  {/* 5-Step Flow Banner */}
                  <div className="rounded-2xl bg-[#1F2937] text-white px-3.5 py-3 flex flex-wrap items-center justify-between gap-2">
                    {[
                      { en: 'STOP', hi: 'रुको' },
                      { en: 'LOOK', hi: 'देखो' },
                      { en: 'THINK', hi: 'सोचो' },
                      { en: 'CONTROL', hi: 'नियंत्रण करो' },
                      { en: 'START', hi: 'शुरू करो' },
                    ].map((phase, idx, arr) => (
                      <div key={phase.en} className="flex items-center gap-2">
                        <div className="text-center">
                          <p className="text-[11px] sm:text-xs font-extrabold tracking-wide text-white">
                            {phase.en}
                          </p>
                          <p className="text-[10px] font-semibold text-[#FFC107]">{phase.hi}</p>
                        </div>
                        {idx < arr.length - 1 && (
                          <span className="text-white/50 text-xs font-bold" aria-hidden="true">
                            →
                          </span>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Interactive 5-Step LMRA Sequence */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-extrabold text-[#0B3C7D]">
                        5-Step LMRA Check ({lmraStepCount}/5)
                      </h3>
                      {(lmraStepCount > 0 || lmraConfirmCount > 0) && (
                        <button
                          type="button"
                          onClick={resetLmraChecklist}
                          className="min-h-[32px] px-2.5 py-1 rounded-xl bg-[#F4F7FB] hover:bg-[#EBF3FF] border border-[#DDE5F0] text-[11px] font-bold text-[#0B4DA2] inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          <span>Reset Check</span>
                        </button>
                      )}
                    </div>

                    <div className="rounded-2xl border border-[#DDE5F0] divide-y divide-[#EEF2F8] overflow-hidden bg-white">
                      {LMRA_FIVE_STEPS.map((step) => {
                        const checked = Boolean(lmraChecked[step.id]);
                        return (
                          <button
                            key={step.id}
                            type="button"
                            onClick={() => toggleLmraCheck(step.id)}
                            className={`w-full p-3.5 flex items-start gap-3 text-left transition-colors ${
                              checked ? 'bg-[#F0FDF4]' : 'hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <span
                              className={`w-7 h-7 rounded-full ${step.badgeBg} text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums`}
                            >
                              {step.stepNumber}
                            </span>
                            <div className="flex-1 min-w-0 space-y-1">
                              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                                <span
                                  className={`font-display text-sm font-extrabold ${step.titleColor}`}
                                >
                                  {step.titleEn} / {step.titleHi}
                                </span>
                                {step.headingEn && (
                                  <span className="text-[11px] font-extrabold text-[#334155]">
                                    ({step.headingEn} / {step.headingHi})
                                  </span>
                                )}
                              </div>
                              <p className="text-xs sm:text-sm font-semibold text-[#182230] leading-snug">
                                {step.descEn}
                              </p>
                              <p className="text-xs text-[#526071] leading-snug">{step.descHi}</p>
                            </div>
                            <span className="shrink-0 mt-0.5" aria-hidden="true">
                              {checked ? (
                                <CheckSquare className="w-5 h-5 text-[#15803D]" />
                              ) : (
                                <Square className="w-5 h-5 text-[#94A3B8]" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 6-Direction Hazard Check (Front of Pocket Card) */}
                  <div className="space-y-2.5">
                    <div>
                      <h3 className="font-display text-sm font-extrabold text-[#0B3C7D]">
                        6-Direction Hazard Check / छह दिशाओं की जाँच
                      </h3>
                      <p className="text-xs text-[#526071] mt-0.5">
                        Look around in all six directions before beginning work.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {LMRA_SIX_DIRECTIONS.map((dir) => {
                        const DirIcon = dir.directionIcon;
                        return (
                          <div
                            key={dir.id}
                            className={`rounded-2xl bg-[#F8FAFC] border border-[#DDE5F0] border-l-4 ${dir.accentBorder} p-3.5 space-y-1.5`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-6 h-6 rounded-lg ${dir.accentBg} text-white flex items-center justify-center shrink-0`}
                              >
                                <DirIcon className="w-3.5 h-3.5" aria-hidden="true" />
                              </span>
                              <p className="font-display text-xs sm:text-sm font-extrabold text-[#182230]">
                                {dir.directionEn} / {dir.directionHi}
                              </p>
                            </div>
                            <p className="text-xs font-semibold text-[#182230] leading-snug">
                              {dir.questionEn}
                            </p>
                            <p className="text-xs text-[#475569] leading-snug">{dir.questionHi}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* STOP Warning Banner */}
                  <div className="rounded-2xl bg-[#7F1D1D] text-white p-4 flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                      <Hand className="w-5 h-5 text-[#FFC107]" aria-hidden="true" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs sm:text-sm font-extrabold leading-snug">
                        STOP if anything is unsafe. यदि कुछ भी असुरक्षित है तो रुको।
                      </p>
                      <p className="text-xs font-extrabold text-[#FFC107] leading-snug">
                        DO NOT START / DO NOT CONTINUE THE JOB until the hazard is controlled.
                      </p>
                      <p className="text-xs text-white/90 leading-snug">
                        जब तक खतरा नियंत्रित न हो जाए, काम शुरू / जारी न करें।
                      </p>
                    </div>
                  </div>

                  {/* Interactive 8-Point BEFORE YOU START – CONFIRM Checklist */}
                  <div className="space-y-2.5">
                    <div className="rounded-xl bg-[#14532D] text-white px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-xs sm:text-sm font-extrabold">
                        BEFORE YOU START – CONFIRM / शुरू करने से पहले पुष्टि करें
                      </h3>
                      <span className="text-[11px] font-extrabold bg-white/15 px-2.5 py-0.5 rounded-lg tabular-nums">
                        {lmraConfirmCount}/{LMRA_BEFORE_START_CHECKS.length} Confirmed
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {LMRA_BEFORE_START_CHECKS.map((item) => {
                        const checked = Boolean(lmraChecked[item.id]);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => toggleLmraCheck(item.id)}
                            className={`rounded-xl border p-3 flex items-start gap-2.5 text-left transition-colors ${
                              checked
                                ? 'bg-[#F0FDF4] border-[#86EFAC]'
                                : 'bg-white border-[#DDE5F0] hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <span className="shrink-0 mt-0.5" aria-hidden="true">
                              {checked ? (
                                <CheckSquare className="w-4 h-4 text-[#15803D]" />
                              ) : (
                                <Square className="w-4 h-4 text-[#94A3B8]" />
                              )}
                            </span>
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-xs font-bold text-[#182230] leading-snug">
                                {item.labelEn}
                              </p>
                              <p className="text-[11px] text-[#526071] leading-snug">
                                {item.labelHi}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* IF CONDITIONS CHANGE Strip */}
                  <div className="rounded-2xl bg-[#991B1B] text-white p-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-[#FFC107] shrink-0" aria-hidden="true" />
                      <h4 className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide">
                        IF CONDITIONS CHANGE / यदि परिस्थितियाँ बदलें
                      </h4>
                    </div>
                    <p className="text-xs font-extrabold text-[#FFC107] leading-relaxed">
                      STOP → MOVE TO A SAFE PLACE → INFORM → REASSESS → CONTROL → RESUME
                    </p>
                    <p className="text-xs text-white/95 leading-relaxed">
                      रुको → सुरक्षित स्थान पर जाओ → सूचना दें → पुनः मूल्यांकन करें → नियंत्रण करें → कार्य पुनः शुरू करें
                    </p>
                  </div>

                  {/* Pocket Card Responsibility Footer */}
                  <div className="rounded-2xl bg-[#0F172A] text-white px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <p className="font-bold">SAFETY IS MY RESPONSIBILITY | सुरक्षा मेरी जिम्मेदारी</p>
                      <p className="text-[11px] text-white/75">
                        LMRA is your responsibility. Use it every time. / एलएमआरए आपकी जिम्मेदारी है। हर बार उपयोग करें।
                      </p>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <p className="font-extrabold text-[#FFC107]">Zero Harm, Safe Every Day</p>
                      <p className="text-[11px] text-white/80">शून्य दुर्घटना, हर दिन सुरक्षित</p>
                    </div>
                  </div>
                </div>
              )}

              {selected.id === 'responsibility' && <EmergencyResponsibilityBoard />}

              {selected.sections.map((sec) => (
                <div
                  key={sec.heading}
                  className="rounded-2xl bg-[#F4F7FB] border border-[#DDE5F0] p-4 space-y-2.5"
                >
                  <h3 className="font-display text-sm font-extrabold text-[#0B3C7D]">
                    {sec.heading}
                  </h3>
                  <ul className="space-y-2 text-xs sm:text-sm text-[#182230] list-disc pl-4 leading-relaxed">
                    {sec.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
