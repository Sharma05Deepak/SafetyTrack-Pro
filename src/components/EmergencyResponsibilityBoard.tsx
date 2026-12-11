import { useState } from 'react';
import { PhoneCall } from 'lucide-react';

export type EmergencyRoleId =
  | 'cic'
  | 'wic'
  | 'support_cic'
  | 'technical_advisory'
  | 'security_traffic';

interface EmergencyBoardContact {
  location: string;
  mobile: string;
  intercom: string;
}

interface SecurityMemberRow {
  srNo: number;
  designation: string;
}

interface EmergencyRoleSpec {
  id: EmergencyRoleId;
  shortLabel: string;
  heading: string;
  intro: string;
  subIntro?: string;
  bullets?: Array<{
    text: string;
    subBullets?: string[];
  }>;
  leaderHeading?: string;
  leaderBullets?: string[];
  membersHeading?: string;
  memberTable?: SecurityMemberRow[];
  memberBullets?: string[];
}

const ASSEMBLY_POINTS: string[] = [
  'In front of Administrative Building Stage 2',
  'Near parking of Service Building Stage 2',
  'CHP Area in front of Central Store Stage 2',
];

const BOARD_EMERGENCY_CONTACTS: EmergencyBoardContact[] = [
  { location: 'AMBULANCE', mobile: '9661466825', intercom: '-' },
  { location: 'HOSPITAL/FIRST AID CENTRE', mobile: '9262799394', intercom: '6102' },
  { location: 'FIRE CONTROL ROOM', mobile: '7783035736', intercom: '6101' },
  { location: 'UNIT CONTROL ROOM', mobile: '9262799392', intercom: '6099' },
  { location: 'CISF GATE STAGE 2', mobile: '9264291038', intercom: '6100' },
];

const SUPPORT_TO_CIC_HEADS: string[] = [
  'Head of TS & Project',
  'Head of Operation',
  'Head of HR',
  'Head of EMG',
  'Head of C&M',
  'Head of Safety',
  'Head of F&A',
];

const EMERGENCY_ROLE_BOARDS: EmergencyRoleSpec[] = [
  {
    id: 'cic',
    shortLabel: 'Chief Incident Controller (CIC)',
    heading: 'Responsibilities of Chief Incident Controller (CIC): Head of Project',
    intro:
      'The Chief Incident Controller (CIC) has an overall responsibility for directing operations and calling outside help. The head of the Station assumes the role of CIC. Depending on the location of the emergency site and the prevailing wind direction, the CIC will decide and use one of the two Emergency Control Centres, for handling and controlling the emergency. He will then proceed to that Emergency Control Centre and take overall control of the emergency. Specific responsibilities/duties and requirements to be ensured by CIC are as under:',
    bullets: [
      {
        text: 'After assuming the position as CIC, he would get the information from the Works Incident Controller (WIC) and take overall control of the emergency.',
      },
      { text: 'Decide and declare emergency.' },
      {
        text: 'Decide and declare the location of ECC and Assembly point after consulting with WIC.',
      },
      {
        text: 'Continually review and assess existing and possible developments to determine the most probable course of events and effective methods to deal with them.',
      },
      {
        text: 'Direct a safe shut down and evacuation of plants, if required, in consultation with the WIC, his Support Team.',
      },
      {
        text: 'Ensure that casualties are receiving adequate attention. Arrange for hospitalisation of victims and additional help if required.',
      },
      { text: 'Ensure that families / relatives of affected persons are informed.' },
      {
        text: 'If necessary, direct for information and liaison with Fire Services, Police Services, District Emergency Authorities and Officials of Directorate of Factories, State Government.',
      },
      {
        text: 'Ensure accounting of personnel and collate the actual attendance with the master list of persons including contractors and visitors.',
      },
      { text: 'Arrange for the rescue of missing ones.' },
      { text: 'Arrange control of traffic movement within the Plant.' },
      {
        text: 'Arrange for the safe removal of vehicles loaded with flammable or dangerous substances from the incident site.',
      },
      { text: 'Arrange to maintain chronological record of the events.' },
      {
        text: 'Decide whether off-site emergency exists or is likely to take place. If off site emergency exists-',
        subBullets: [
          'Arrange to alert / evacuate the public living in the vicinity of the Plant.',
          'Call out outside emergency services.',
          'Inform district emergency authorities.',
          'Coordinate with district emergency authorities to mitigate the consequences outside the factory.',
          'Coordinate with district emergency authorities for evacuation, shelter, rescue and rehabilitation of general public in the vicinity of affected area.',
        ],
      },
      {
        text: 'Issue authorized statements to the press or the media in consultation with media contact person.',
      },
      { text: 'Inform company senior officials.' },
      {
        text: 'Declare cessation / termination of emergency after having full control on emergency event.',
      },
      { text: 'Control rehabilitation of affected area after the emergency is over.' },
    ],
  },
  {
    id: 'wic',
    shortLabel: 'Works Incident Controller (WIC)',
    heading: 'Responsibilities of Works Incident Controller (WIC): GM (O&M)',
    intro:
      'The WIC operates from the nearest accident site. As per the response level matrix as indicated above assumes the role of WIC. The WIC will be supported by heads of Operation and Heads of Maintenance Departments, who will be available at accident site. The responsibilities of the WIC are as under:',
    bullets: [
      {
        text: 'Take charge of the scene of emergency as WIC and assess the scale of emergency.',
      },
      {
        text: 'Discuss and decide with the Shift In-charge for continuation of plant operations or shutdown.',
      },
      { text: 'In consultation with CIC, activate the on-site emergency plan.' },
      { text: 'Provide advice to the heads of DMP Teams reporting to him.' },
      { text: 'Search for trapped persons or casualties, if any.' },
      {
        text: 'Initiate rescue operations until the rescue team arrives through available staff and evacuate the non-essential persons and direct them to report at the Assembly Point.',
      },
      {
        text: 'Set up communication network with the Emergency Control Centre (ECC-1 or ECC-2, as the case may be), using Intercom / walkie-talkie / Mobile phones.',
      },
      { text: 'Ensure that the outside emergency services have been called in, if required.' },
      {
        text: 'Direct all operations within the affected area with following priorities –',
        subBullets: [
          'Secure safety of personnel, giving priority to saving life and preventing further injury.',
          'Advice and inform as required by the emergency responders, i.e. Fire and Security personnel or emergency services.',
        ],
      },
      { text: 'Keep CIC informed of the developments.' },
      {
        text: 'Preserve evidence, which would be necessary for subsequent investigation to find out the Immediate and underlying causes of the emergency and for concluding preventive measures.',
      },
    ],
  },
  {
    id: 'support_cic',
    shortLabel: 'Support Team to CIC',
    heading: 'Responsibilities of Support Team to Chief Incident Controller (CIC):',
    intro:
      'On knowing the major emergency, they will proceed to Emergency control centre to assist Chief Incident Controller.',
    subIntro: 'They will:-',
    bullets: [
      { text: 'Report to Chief Incident Controller and follow the instructions of CIC.' },
      { text: 'Maintain a log of incidents.' },
      {
        text: 'Arrange for urgently required materials through cash purchase or whatever means.',
      },
      {
        text: 'Arrange funds for various relief measures as well as emergency purchase of materials and sending his representative for emergency purchase.',
      },
      {
        text: 'Identify suitable staff to act as runners or messengers, between CIC and WIC, if the telephone and other system of communication fail due to any reason.',
      },
    ],
  },
  {
    id: 'technical_advisory',
    shortLabel: 'Technical Advisory Team',
    heading: 'RESPONSIBILITIES OF TECHNICAL ADVISORY TEAM: Head of EEMG',
    intro:
      'The team will immediately report to WIC at incident spot. Their responsibilities are;',
    bullets: [
      {
        text: 'To identify source of hazard and try to neutralize/contain it with the co-ordination of Maintenance Team.',
      },
      { text: 'To isolate remaining plant and keep that in safe condition' },
      { text: 'To organize safe shutdown of plant, if necessary.' },
      {
        text: 'To organize all support service like operation of fire pumps, sprinkler system etc.',
      },
      {
        text: 'To measure gas concentrations in case of gas leakage at various places.',
      },
    ],
  },
  {
    id: 'security_traffic',
    shortLabel: 'Security & Traffic Control Team',
    heading: 'RESPONSIBILITIES OF SECURITY & TRAFFIC CONTROL TEAM: Deputy Commandant CISF',
    intro:
      'It is very important that during the emergency, the movement of persons within the factory is controlled effectively, non-essential persons and vehicles are guided to pre-determined locations and only essential persons and vehicles are allowed to tackle the emergency. To prevent access by the public into an area used by the fire service and other services for support activities is another responsibility of this team. Security personnel would be the members of this team. The Leader of the team is In-Charge (Security).',
    leaderHeading: 'Functions of Team Leader',
    leaderBullets: [
      'After getting information, arrange for cordoning of affected area and deploy manpower for this purpose.',
      'Consult WIC / CIC and decide the locations for assembly of persons.',
      'Guide the team members in adopting a particular procedure-like cordon, traffic control, entry of key and other required persons.',
      'Consult WIC/CIC and decide the traffic movement in the plant.',
      'Arrange Police help in consultation with WIC/CIC for control of traffic and public outside.',
      'Allocate the team members to particular locations and brief them how to control the traffic.',
      'Ensure availability of PPE for the team members and self.',
    ],
    membersHeading: 'Functions of Team Members',
    memberTable: [
      { srNo: 1, designation: 'Representative from HR' },
      { srNo: 2, designation: '2nd Representative from HR' },
      { srNo: 3, designation: 'DC-CISF' },
      { srNo: 4, designation: 'AC CISF(FIRE)' },
      { srNo: 5, designation: 'Inspector CISF' },
    ],
    memberBullets: [
      'The security person stationed near the affected area will reach at site and take charge for security.',
      'Stop unauthorized entry at site and inside the plant.',
      'Allow entry of only emergency vehicles- fire brigades, ambulance etc.',
      'Receive the help under mutual aid members and direct such persons to the affected site.',
      'Barricade the incident site and control the traffic movement',
      'Know and understand traffic signs and rules to be followed during an emergency.',
      'Understand and follow procedure for wearing PPE.',
      'Guide the traffic as instructed by the team leader, using proper signs.',
      'Curb the panic among people.',
    ],
  },
];

function EmergencyContactTable() {
  return (
    <div className="space-y-1.5">
      <h4 className="text-xs sm:text-[13px] font-extrabold text-[#B91C1C] flex items-center gap-1.5">
        <span aria-hidden="true">❖</span>
        <span>Emergency Contact Number:</span>
      </h4>
      <div className="overflow-x-auto border border-[#7C8BA1] bg-white">
        <table className="w-full text-left border-collapse text-[11px] sm:text-xs">
          <thead>
            <tr className="bg-[#1B3B82] text-white font-bold uppercase tracking-tight">
              <th className="py-1.5 px-2 border-r border-[#4B68A8]">LOCATION</th>
              <th className="py-1.5 px-2 border-r border-[#4B68A8] text-center whitespace-nowrap">
                MOBILE No.
              </th>
              <th className="py-1.5 px-2 text-center whitespace-nowrap">INTERCOM</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#94A3B8]">
            {BOARD_EMERGENCY_CONTACTS.map((row) => (
              <tr key={row.location} className="bg-[#F4F6FA] even:bg-white">
                <td className="py-1.5 px-2 font-bold text-[#111827] border-r border-[#94A3B8]">
                  {row.location}
                </td>
                <td className="py-1.5 px-2 font-bold text-center border-r border-[#94A3B8] whitespace-nowrap">
                  <a
                    href={`tel:${row.mobile}`}
                    className="inline-flex items-center gap-1 text-[#0B3C7D] hover:underline font-mono tabular-nums"
                  >
                    <PhoneCall className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{row.mobile}</span>
                  </a>
                </td>
                <td className="py-1.5 px-2 font-bold text-center text-[#111827] font-mono tabular-nums">
                  {row.intercom}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function EmergencyResponsibilityBoard() {
  const [activeRoleId, setActiveRoleId] = useState<EmergencyRoleId>('cic');

  const activeBoard =
    EMERGENCY_ROLE_BOARDS.find((item) => item.id === activeRoleId) ?? EMERGENCY_ROLE_BOARDS[0];

  const isLongRightPanel = activeRoleId === 'cic' || activeRoleId === 'security_traffic';

  return (
    <div className="space-y-3.5">
      {/* Role Board Switcher */}
      <div className="space-y-1.5">
        <p className="text-xs font-bold text-[#334155]">
          Select Emergency Role Board (or tap any highlighted role directly on the chart):
        </p>
        <div
          role="tablist"
          aria-label="Emergency responsibility boards"
          className="flex flex-wrap gap-1.5"
        >
          {EMERGENCY_ROLE_BOARDS.map((board) => {
            const selected = board.id === activeRoleId;
            return (
              <button
                key={board.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveRoleId(board.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors border ${
                  selected
                    ? 'bg-[#1B3B82] text-white border-[#1B3B82] shadow-2xs'
                    : 'bg-[#F4F7FB] text-[#1E293B] border-[#CBD5E1] hover:bg-[#EBF3FF]'
                }`}
              >
                {board.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Exact NTPC Barauni "RESPONSIBILITY DURING EMERGENCY" Poster Board Template */}
      <div className="rounded-xl border-[5px] border-[#0B57A4] bg-[#F2ECC0] p-2 sm:p-3 shadow-md">
        {/* Top Poster Header */}
        <div className="flex items-center justify-between gap-2 pb-2 px-1">
          {/* NTPC Logo Box */}
          <div className="flex flex-col items-center shrink-0">
            <div className="rounded-lg border-2 border-[#1B3B82] bg-white px-2.5 py-1 text-center leading-none shadow-2xs">
              <p className="text-[11px] sm:text-xs font-extrabold text-[#1B3B82]">एनटीपीसी</p>
              <p className="text-xs sm:text-sm font-black tracking-wide text-[#1B3B82]">NTPC</p>
            </div>
            <p className="text-[8px] sm:text-[9px] font-bold text-[#111827] mt-0.5 whitespace-nowrap">
              A Maharatna Company
            </p>
          </div>

          {/* Center Title */}
          <div className="text-center leading-tight min-w-0">
            <h3 className="font-display text-base sm:text-2xl font-black tracking-wide text-[#1B3B82] uppercase">
              RESPONSIBILITY
            </h3>
            <p className="font-display text-xs sm:text-lg font-black tracking-wide text-[#C62828] uppercase">
              DURING EMERGENCY
            </p>
          </div>

          {/* Right Barauni Badge */}
          <div className="text-center leading-tight shrink-0 pr-0.5">
            <p className="text-sm sm:text-lg font-extrabold text-[#1B3B82]">बरौनी</p>
            <p className="text-[11px] sm:text-sm font-black tracking-wide text-[#1B3B82] uppercase">
              BARAUNI
            </p>
          </div>
        </div>

        {/* Inner Rounded Gray-Silver Board Body */}
        <div className="rounded-xl border-2 border-[#1B3B82] bg-[#E3E6EC] p-2.5 sm:p-3.5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* LEFT PANEL: Core Team Org Chart + Response/Support Teams + Assembly Points (+ Contacts when right panel is dense) */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-3.5 lg:pr-3.5 lg:border-r-[3px] lg:border-[#1B3B82]">
              <div className="space-y-3">
                {/* Core Team Org Chart */}
                <div className="border border-dashed border-[#64748B] bg-[#DCE1EA]/70 p-2.5 space-y-2">
                  {/* Top Row: Core Team label + CIC Box */}
                  <div className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-5">
                      <p className="font-display text-sm sm:text-base font-extrabold text-[#15803D] leading-tight">
                        Core Team
                      </p>
                    </div>
                    <div className="col-span-7">
                      <button
                        type="button"
                        onClick={() => setActiveRoleId('cic')}
                        className={`w-full border border-[#334155] bg-[#96C7BF] px-2 py-2 text-center transition-all ${
                          activeRoleId === 'cic'
                            ? 'ring-2 ring-[#B91C1C] ring-offset-1 shadow-xs'
                            : 'hover:brightness-95'
                        }`}
                      >
                        <p className="text-[11px] font-extrabold text-[#111827] leading-tight">
                          Chief Incident Controller
                        </p>
                        <p className="text-[10px] font-bold text-[#111827] mt-0.5">
                          [Head of Project]
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Connector Arrows Row */}
                  <div className="grid grid-cols-12 text-[11px] font-black text-[#1B3B82] leading-none">
                    <div className="col-span-6 text-center" aria-hidden="true">
                      ↑
                    </div>
                    <div className="col-span-6 text-center" aria-hidden="true">
                      ↖
                    </div>
                  </div>

                  {/* Mid Row: WIC + Shift I/C on left, Support Team to CIC on right */}
                  <div className="grid grid-cols-12 gap-2 items-start">
                    <div className="col-span-6 space-y-2">
                      <button
                        type="button"
                        onClick={() => setActiveRoleId('wic')}
                        className={`w-full border border-[#7C2D12] bg-[#D97A64] px-2 py-2.5 text-center transition-all ${
                          activeRoleId === 'wic'
                            ? 'ring-2 ring-[#1B3B82] ring-offset-1 shadow-xs'
                            : 'hover:brightness-95'
                        }`}
                      >
                        <p className="text-[11px] font-extrabold text-white leading-tight">
                          Works Incident Controller
                        </p>
                        <p className="text-[10px] font-bold text-white/95 mt-0.5">[GM(O&amp;M)]</p>
                      </button>
                      <div className="flex flex-col items-center">
                        <span className="text-[11px] font-black text-[#1B3B82] leading-none" aria-hidden="true">
                          ↑
                        </span>
                        <div className="mt-1 border border-[#475569] bg-[#B4D4B0] px-3 py-1 text-center">
                          <p className="text-[10px] font-extrabold text-[#111827]">Shift I/C</p>
                        </div>
                      </div>
                    </div>

                    <div className="col-span-6">
                      <button
                        type="button"
                        onClick={() => setActiveRoleId('support_cic')}
                        className={`w-full text-left border border-[#1B3B82] overflow-hidden transition-all ${
                          activeRoleId === 'support_cic'
                            ? 'ring-2 ring-[#B91C1C] ring-offset-1 shadow-xs'
                            : 'hover:brightness-95'
                        }`}
                      >
                        <div className="bg-[#1B3B82] text-white text-[10px] font-extrabold px-2 py-1 text-center">
                          Support Team to
                        </div>
                        <ul className="bg-[#B8CFE9] px-2 py-1.5 space-y-0.5 text-[10px] font-bold text-[#111827] leading-tight">
                          {SUPPORT_TO_CIC_HEADS.map((head) => (
                            <li key={head}>{head}</li>
                          ))}
                        </ul>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Response Teams & Support Teams Side-by-Side Boxes */}
                <div className="grid grid-cols-2 gap-2">
                  {/* Response Teams */}
                  <div className="border border-[#64748B] bg-[#DCE1EA]/60 p-2 space-y-1.5">
                    <p className="text-center text-[11px] font-extrabold text-[#B91C1C] underline underline-offset-2">
                      Response Teams
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveRoleId('technical_advisory')}
                      className={`w-full border border-[#475569] bg-[#B8D0E8] px-1.5 py-1.5 text-[10px] font-bold text-[#111827] text-center leading-tight transition-all ${
                        activeRoleId === 'technical_advisory'
                          ? 'ring-2 ring-[#B91C1C] ring-offset-1 shadow-xs'
                          : 'hover:brightness-95'
                      }`}
                    >
                      Technical Advisory Team
                    </button>
                    <div className="border border-[#475569] bg-[#BBD4C2] px-1.5 py-1.5 text-[10px] font-bold text-[#111827] text-center leading-tight">
                      Fire &amp; Rescue Team
                    </div>
                    <div className="border border-[#475569] bg-[#DFCFD6] px-1.5 py-1.5 text-[10px] font-bold text-[#111827] text-center leading-tight">
                      Medical Response Team
                    </div>
                    <div className="border border-[#475569] bg-[#C2D6C8] px-1.5 py-1.5 text-[10px] font-bold text-[#111827] text-center leading-tight">
                      Maintenance Team
                    </div>
                  </div>

                  {/* Support Teams */}
                  <div className="border border-[#64748B] bg-[#DCE1EA]/60 p-2 space-y-1.5">
                    <p className="text-center text-[11px] font-extrabold text-[#111827] underline underline-offset-2">
                      Support Teams
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveRoleId('security_traffic')}
                      className={`w-full border border-[#475569] bg-[#D6C2D6] px-1.5 py-1.5 text-[10px] font-bold text-[#111827] text-center leading-tight transition-all ${
                        activeRoleId === 'security_traffic'
                          ? 'ring-2 ring-[#B91C1C] ring-offset-1 shadow-xs'
                          : 'hover:brightness-95'
                      }`}
                    >
                      Security &amp; Traffic Control Team
                    </button>
                    <div className="border border-[#475569] bg-[#C2D4C6] px-1.5 py-1.5 text-[10px] font-bold text-[#111827] text-center leading-tight">
                      Safety Team
                    </div>
                    <div className="border border-[#475569] bg-[#DFD0D2] px-1.5 py-1.5 text-[10px] font-bold text-[#111827] text-center leading-tight">
                      Administration Team
                    </div>
                    <div className="border border-[#475569] bg-[#BED6E8] px-1.5 py-1.5 text-[10px] font-bold text-[#111827] text-center leading-tight">
                      Transport Team
                    </div>
                    <div className="border border-[#475569] bg-[#CDD2DC] px-1.5 py-1.5 text-[10px] font-bold text-[#111827] text-center leading-tight">
                      Communication System Team
                    </div>
                  </div>
                </div>

                {/* Location of Assembly Point */}
                <div className="space-y-1 pt-1">
                  <h4 className="text-xs sm:text-[13px] font-extrabold text-[#B91C1C] flex items-center gap-1.5">
                    <span aria-hidden="true">❖</span>
                    <span>Location of Assembly Point:</span>
                  </h4>
                  <ul className="list-disc pl-5 space-y-0.5 text-[11px] sm:text-xs font-medium text-[#111827] leading-snug">
                    {ASSEMBLY_POINTS.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Match exact printed board layout: CIC & Security boards place Contacts on left */}
              {isLongRightPanel && (
                <div className="pt-1">
                  <EmergencyContactTable />
                </div>
              )}
            </div>

            {/* RIGHT PANEL: Active Role Responsibilities (+ Contacts table for shorter boards, matching the printed posters) */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-4 border-t-[3px] border-[#1B3B82] pt-3 lg:border-t-0 lg:pt-0">
              <div className="space-y-2.5">
                <h4 className="text-xs sm:text-sm font-extrabold text-[#B91C1C] flex items-start gap-1.5 leading-snug">
                  <span className="shrink-0" aria-hidden="true">
                    ❖
                  </span>
                  <span>{activeBoard.heading}</span>
                </h4>

                <p className="text-[11px] sm:text-xs text-[#111827] leading-relaxed">
                  {activeBoard.intro}
                </p>

                {activeBoard.subIntro && (
                  <p className="text-[11px] sm:text-xs font-bold text-[#111827]">
                    {activeBoard.subIntro}
                  </p>
                )}

                {activeBoard.bullets && (
                  <ul className="list-disc pl-5 space-y-1.5 text-[11px] sm:text-xs text-[#111827] leading-relaxed">
                    {activeBoard.bullets.map((item) => (
                      <li key={item.text}>
                        <span>{item.text}</span>
                        {item.subBullets && (
                          <ul className="mt-1 space-y-1 pl-3">
                            {item.subBullets.map((sub) => (
                              <li key={sub} className="flex items-start gap-1.5">
                                <span
                                  className="text-[#1B3B82] text-[10px] mt-0.5 shrink-0"
                                  aria-hidden="true"
                                >
                                  ❖
                                </span>
                                <span>{sub}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                {/* Security & Traffic Control Team Leader + Members sections */}
                {activeBoard.leaderHeading && activeBoard.leaderBullets && (
                  <div className="space-y-1.5 pt-1">
                    <h5 className="text-xs font-extrabold text-[#B91C1C] flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 bg-[#B91C1C] inline-block" aria-hidden="true" />
                      <span>{activeBoard.leaderHeading}</span>
                    </h5>
                    <ul className="list-disc pl-5 space-y-1 text-[11px] sm:text-xs text-[#111827] leading-relaxed">
                      {activeBoard.leaderBullets.map((pt) => (
                        <li key={pt}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeBoard.membersHeading && (
                  <div className="space-y-2 pt-1">
                    <h5 className="text-xs font-extrabold text-[#B91C1C] flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 bg-[#B91C1C] inline-block" aria-hidden="true" />
                      <span>{activeBoard.membersHeading}</span>
                    </h5>

                    {activeBoard.memberTable && (
                      <div className="overflow-x-auto border border-[#64748B] bg-white max-w-md">
                        <table className="w-full text-left border-collapse text-[11px] sm:text-xs">
                          <thead>
                            <tr className="bg-[#DCE1EA] border-b border-[#64748B] font-extrabold text-[#111827]">
                              <th className="py-1 px-2.5 border-r border-[#64748B] w-20">Sr. No.</th>
                              <th className="py-1 px-2.5">Designation</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#94A3B8]">
                            {activeBoard.memberTable.map((row) => (
                              <tr key={row.srNo}>
                                <td className="py-1 px-2.5 font-semibold text-[#111827] border-r border-[#64748B] tabular-nums">
                                  {row.srNo}
                                </td>
                                <td className="py-1 px-2.5 font-medium text-[#111827]">
                                  {row.designation}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {activeBoard.memberBullets && (
                      <ul className="list-disc pl-5 space-y-1 text-[11px] sm:text-xs text-[#111827] leading-relaxed">
                        {activeBoard.memberBullets.map((pt) => (
                          <li key={pt}>{pt}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Match exact printed board layout: WIC, Support Team to CIC & Technical Advisory place Contacts on right */}
              {!isLongRightPanel && (
                <div className="pt-2">
                  <EmergencyContactTable />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Hindi Department Footer */}
        <div className="pt-2 pb-0.5 text-center">
          <p className="text-xs sm:text-base font-extrabold text-[#1B3B82] tracking-tight">
            सुरक्षा विभाग, बरौनी थर्मल पावर स्टेशन– बरौनी, बेगूसराय
          </p>
        </div>
      </div>
    </div>
  );
}
