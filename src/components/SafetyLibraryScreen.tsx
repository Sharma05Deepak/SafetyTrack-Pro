import { useState } from 'react';
import {
  ChevronRight,
  FileText,
  Flame,
  Folder,
  GraduationCap,
  Info,
  PhoneCall,
  X,
} from 'lucide-react';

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
        heading: 'Primary Assembly Points',
        points: [
          'Zone A: Near Main Administrative Building Lawn',
          'Zone B: Open Ground Adjacent to Cooling Tower #2',
          'Zone C: Coal Handling Plant Gate Assembly Area',
        ],
      },
    ],
  },
  {
    id: 'training',
    title: 'Safety Training',
    subtitle: '(Material)',
    iconBg: 'bg-[#EBF3FF]',
    iconColor: 'text-[#153B6E]',
    icon: GraduationCap,
    summary:
      'Refresher safety induction modules, toolbox talk topics, and mandatory contractor safety certifications.',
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
    iconBg: 'bg-[#0E8A7D]',
    iconColor: 'text-white',
    icon: PhoneCall,
    summary: '24×7 NTPC Barauni Plant Emergency & HSE Support Directory.',
    sections: [
      {
        heading: '24×7 Emergency Control Numbers',
        points: [
          'CISF Fire Station & Rescue Control: Ext. 101 / 2222',
          'NTPC Barauni Occupational Health Centre (Ambulance): Ext. 102 / 2333',
          'Plant HSE & Safety Control Room: Ext. 2400',
          'Main Control Room — Shift Charge Engineer (SCE): Ext. 2100',
          'Security Main Gate Control: Ext. 2500',
        ],
      },
    ],
  },
];

export function SafetyLibraryScreen() {
  const [selected, setSelected] = useState<LibraryResource | null>(null);

  return (
    <div className="p-3.5 sm:p-5 lg:p-6">
      {/* 6 Clean Safety Library Rows matching Mockup Screen 7 */}
      <section
        aria-label="NTPC Barauni Safety Library"
        className="rounded-3xl bg-white border border-[#DDE5F0] shadow-xs divide-y divide-[#EEF2F8] overflow-hidden"
      >
        {SAFETY_LIBRARY_ITEMS.map((item) => {
          const Icon = item.icon;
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
                  <p className="font-display text-base sm:text-lg font-bold text-[#182230] leading-snug">
                    {item.title}
                  </p>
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

      {/* Detail Reader Modal */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="library-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#DDE5F0] max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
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
                onClick={() => setSelected(null)}
                aria-label="Close safety document"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-white/15 shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              <p className="text-sm text-[#334155] leading-relaxed">{selected.summary}</p>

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
