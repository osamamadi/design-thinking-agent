import { he } from "@/i18n/he";
import { STAGES } from "@/lib/types";
// Slide illustrations: flat shape compositions in theme colours (CSS variables), no images.
// All decorative (aria-hidden). viewBox 240x180. One per tutorial slide, same order.

const C = {
  ink: "var(--c-ink)",
  line: "var(--c-line)",
  surface: "var(--c-surface)",
  s2: "var(--c-surface-2)",
  primary: "var(--c-primary)",
  note: "var(--c-note)",
  onNote: "var(--c-on-note)",
  emp: "var(--c-empathy)",
  def: "var(--c-define)",
  div: "var(--c-diverge)",
  con: "var(--c-converge)",
  pro: "var(--c-prototype)",
  test: "var(--c-test)",
};

/** Text colours of the stages (AA on the slide tint), same tokens as the stage bar in the chat. */
const STAGE_INK = [
  "var(--c-empathy-ink)",
  "var(--c-define-ink)",
  "var(--c-diverge-ink)",
  "var(--c-converge-ink)",
  "var(--c-prototype-ink)",
  "var(--c-test-ink)",
];

function Frame({ children, mirror }: { children: React.ReactNode; mirror?: boolean }) {
  // mirror: flows that read in a direction (start to end) flip for RTL.
  return (
    <svg
      viewBox="0 0 240 180"
      aria-hidden
      className={`h-auto w-full max-w-[19rem] ${mirror ? "rtl:-scale-x-100" : ""}`}
    >
      {children}
    </svg>
  );
}

const Q = ({
  x,
  y,
  s = 1,
  color = C.note,
}: {
  x: number;
  y: number;
  s?: number;
  color?: string;
}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      d="M-6 -6a6 6 0 1 1 8.5 5.5c-1.6.8-2.5 1.9-2.5 3.6v1"
      fill="none"
      stroke={color}
      strokeWidth="3.6"
      strokeLinecap="round"
    />
    <circle cx="0" cy="10.5" r="2.3" fill={color} />
  </g>
);

const Person = ({ x, y, color, s = 1 }: { x: number; y: number; color: string; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <circle cx="0" cy="-16" r="10" fill={color} />
    <path d="M-17 16a17 17 0 0 1 34 0Z" fill={color} />
  </g>
);

const Note = ({
  x,
  y,
  r = 0,
  color,
  w = 36,
}: {
  x: number;
  y: number;
  r?: number;
  color: string;
  w?: number;
}) => (
  <rect
    x={x - w / 2}
    y={y - w / 2}
    width={w}
    height={w}
    rx="3"
    fill={color}
    transform={`rotate(${r} ${x} ${y})`}
  />
);

const Check = ({ x, y, color = C.con }: { x: number; y: number; color?: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r="9" fill={color} />
    <path
      d="M-4 0l3 3 5-6"
      fill="none"
      stroke={C.surface}
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </g>
);

/** 1. The companion: one big question bubble, the team around it. */
function Companion() {
  return (
    <Frame>
      <path
        d="M70 30h100a16 16 0 0 1 16 16v54a16 16 0 0 1-16 16h-46l-26 22v-22H70a16 16 0 0 1-16-16V46a16 16 0 0 1 16-16Z"
        fill={C.primary}
      />
      <Q x={120} y={70} s={2.2} />
      <Person x={30} y={150} color={C.emp} />
      <Person x={210} y={150} color={C.con} />
      <Person x={180} y={168} color={C.pro} />
    </Frame>
  );
}

/** 2. You think first: your note with your scribbles, the companion asks after. */
function ThinkFirst() {
  return (
    <Frame>
      <Note x={96} y={88} r={-4} color={C.note} w={104} />
      {[60, 78, 96, 114].map((y, i) => (
        <path
          key={y}
          d={`M62 ${y + 2}q14 -6 28 0t28 0${i < 3 ? "t24 0" : ""}`}
          fill="none"
          stroke={C.onNote}
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.7"
        />
      ))}
      <path
        d="M162 108h44a12 12 0 0 1 12 12v18a12 12 0 0 1-12 12h-28l-14 12v-12h-2a12 12 0 0 1-12-12v-18a12 12 0 0 1 12-12Z"
        fill={C.surface}
        stroke={C.primary}
        strokeWidth="3"
      />
      <Q x={184} y={128} s={1} color={C.primary} />
      <path d="M150 52l26-26" stroke={C.ink} strokeWidth="6" strokeLinecap="round" />
      <path d="M150 52l-5 9 9-5Z" fill={C.ink} />
    </Frame>
  );
}

/** The stage bar's label, shortened for the picture: "רעיונות: פתיחה" -> "פתיחה". */
function shortStageLabel(id: (typeof STAGES)[number]): string {
  return he.stages[id].label.split(": ").pop() ?? "";
}

/** 3. Six stages: six notes in the stage colours, climbing from start to end. */
function SixStages() {
  const notes: [number, number, number, string][] = [
    [32, 134, -6, C.emp],
    [67, 116, 4, C.def],
    [102, 98, -3, C.div],
    [137, 80, 5, C.con],
    [172, 62, -4, C.pro],
    [207, 44, 3, C.test],
  ];
  return (
    <Frame mirror>
      <path
        d="M32 134 L67 116 L102 98 L137 80 L172 62 L207 44"
        fill="none"
        stroke={C.line}
        strokeWidth="3"
        strokeDasharray="2 7"
        strokeLinecap="round"
      />
      {notes.map(([x, y, r, color], i) => (
        <g key={x}>
          <Note x={x} y={y} r={r} color={color} w={30} />
          <rect x={x - 8} y={y - 2} width="16" height="3.5" rx="1.75" fill={C.ink} opacity="0.3" />
          {/* The whole picture is mirrored in RTL; flipping the label in place on its own centre
              keeps the text readable and puts it under its (mirrored) square. */}
          <g className="rtl:-scale-x-100" style={{ transformOrigin: `${x}px ${y + 26}px` }}>
            <text
              x={x}
              y={y + 29}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="600"
              fill={STAGE_INK[i]}
            >
              {shortStageLabel(STAGES[i])}
            </text>
          </g>
        </g>
      ))}
    </Frame>
  );
}

/** 4. One team, one room: four people in one room behind one lock, one shared conversation. */
function OneRoom() {
  return (
    <Frame>
      <rect
        x="28"
        y="40"
        width="184"
        height="124"
        rx="14"
        fill={C.surface}
        stroke={C.primary}
        strokeWidth="4"
      />
      <path
        d="M84 64h72a10 10 0 0 1 10 10v16a10 10 0 0 1-10 10h-30l-10 9v-9h-32a10 10 0 0 1-10-10V74a10 10 0 0 1 10-10Z"
        fill={C.note}
      />
      <rect x="90" y="75" width="52" height="4" rx="2" fill={C.onNote} opacity="0.6" />
      <rect x="90" y="85" width="36" height="4" rx="2" fill={C.onNote} opacity="0.6" />
      <Person x={66} y={142} color={C.emp} s={0.85} />
      <Person x={102} y={142} color={C.con} s={0.85} />
      <Person x={138} y={142} color={C.pro} s={0.85} />
      <Person x={174} y={142} color={C.test} s={0.85} />
      <circle cx="120" cy="40" r="17" fill={C.primary} />
      <path
        d="M114 38v-5a6 6 0 0 1 12 0v5"
        fill="none"
        stroke={C.surface}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect x="110" y="37" width="20" height="13" rx="3" fill={C.surface} />
    </Frame>
  );
}

/** 5. Our work: one board, the team's own notes pinned on it. */
function OurWork() {
  return (
    <Frame>
      <rect
        x="30"
        y="24"
        width="180"
        height="136"
        rx="10"
        fill={C.surface}
        stroke={C.line}
        strokeWidth="3"
      />
      <circle cx="56" cy="50" r="12" fill={C.emp} />
      <rect x="76" y="44" width="56" height="5" rx="2.5" fill={C.emp} />
      <rect x="76" y="54" width="38" height="5" rx="2.5" fill={C.emp} opacity="0.55" />
      <rect x="44" y="74" width="152" height="30" rx="6" fill={C.def} opacity="0.22" />
      <rect x="54" y="84" width="104" height="5" rx="2.5" fill={C.def} />
      <rect x="54" y="93" width="70" height="4" rx="2" fill={C.def} opacity="0.6" />
      <Note x={66} y={132} r={-5} color={C.note} w={30} />
      <Note x={104} y={132} r={4} color={C.note} w={30} />
      <Note x={142} y={132} r={-2} color={C.note} w={30} />
      <path d="M196 132l18-30" stroke={C.ink} strokeWidth="6" strokeLinecap="round" />
      <path d="M196 132l-1 9 6-6Z" fill={C.ink} />
    </Frame>
  );
}

/** 6. Moving on: one solid arrow forward (when you agree), a dashed way back that stays open. */
function MoveStage() {
  return (
    <Frame mirror>
      <Note x={62} y={96} r={-4} color={C.div} w={66} />
      <Note x={178} y={96} r={3} color={C.con} w={66} />
      <path
        d="M80 52 Q120 18 160 52"
        fill="none"
        stroke={C.primary}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M160 52l-12-2 8-9Z" fill={C.primary} />
      <path
        d="M160 142 Q120 170 80 142"
        fill="none"
        stroke={C.ink}
        strokeWidth="3"
        strokeDasharray="5 6"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path d="M80 142l11 1-6 9Z" fill={C.ink} opacity="0.55" />
    </Frame>
  );
}

/** 7. The end: the summary sheet with what the team did, a short optional questionnaire beside it. */
function TheEnd() {
  return (
    <Frame>
      {/* Drawn for RTL reading (check marks at the right, the side text starts on). */}
      <rect
        x="28"
        y="58"
        width="62"
        height="86"
        rx="6"
        fill={C.s2}
        stroke={C.line}
        strokeWidth="2.5"
        strokeDasharray="5 5"
        transform="rotate(-6 59 101)"
      />
      <rect
        x="84"
        y="26"
        width="116"
        height="134"
        rx="8"
        fill={C.surface}
        stroke={C.test}
        strokeWidth="4"
      />
      <rect x="122" y="40" width="64" height="7" rx="3.5" fill={C.test} />
      {[70, 98, 126].map((y) => (
        <g key={y}>
          <Check x={176} y={y} />
          <rect x="98" y={y - 3} width="62" height="6" rx="3" fill={C.ink} opacity="0.3" />
        </g>
      ))}
    </Frame>
  );
}

export const slideIllustrations = [
  Companion,
  ThinkFirst,
  SixStages,
  OneRoom,
  OurWork,
  MoveStage,
  TheEnd,
];

/** Background tint per slide (matches the illustration's main colour). */
export const slideTints = [
  "bg-primary-soft",
  "bg-stage-diverge-soft",
  "bg-surface-2",
  "bg-primary-soft",
  "bg-stage-define-soft",
  "bg-stage-converge-soft",
  "bg-stage-test-soft",
];
