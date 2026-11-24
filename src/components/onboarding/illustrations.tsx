// Slide illustrations: flat shape compositions in theme colours (CSS variables), no images.
// All decorative (aria-hidden). viewBox 240x180.

const C = {
  ink: "var(--c-ink)",
  line: "var(--c-line)",
  surface: "var(--c-surface)",
  s2: "var(--c-surface-2)",
  primary: "var(--c-primary)",
  note: "var(--c-note)",
  emp: "var(--c-empathy)",
  def: "var(--c-define)",
  div: "var(--c-diverge)",
  con: "var(--c-converge)",
  pro: "var(--c-prototype)",
  test: "var(--c-test)",
};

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

const Person = ({ x, y, color }: { x: number; y: number; color: string }) => (
  <g transform={`translate(${x} ${y})`}>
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

/** 1. The companion: one big bubble, the team around it. */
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

/** 2. Asks more than it answers: many question bubbles, one small answer. */
function Questions() {
  return (
    <Frame>
      {[
        [62, 50, 1.3, C.primary],
        [150, 38, 1.0, C.test],
        [110, 112, 1.6, C.primary],
        [192, 104, 0.9, C.pro],
      ].map(([x, y, s, color], i) => (
        <g key={i}>
          <circle cx={x as number} cy={y as number} r={24 * (s as number)} fill={color as string} />
          <Q x={x as number} y={(y as number) - 2} s={(s as number) * 1.1} />
        </g>
      ))}
      <rect
        x="28"
        y="128"
        width="44"
        height="26"
        rx="13"
        fill={C.s2}
        stroke={C.line}
        strokeWidth="2"
      />
      <rect x="40" y="139" width="20" height="4" rx="2" fill={C.ink} opacity="0.5" />
    </Frame>
  );
}

/** 3. You think first: your note with your scribbles, the companion replies after. */
function ThinkFirst() {
  return (
    <Frame>
      <Note x={96} y={88} r={-4} color={C.note} w={104} />
      {[60, 78, 96, 114].map((y, i) => (
        <path
          key={y}
          d={`M62 ${y + 2}q14 -6 28 0t28 0${i < 3 ? "t24 0" : ""}`}
          fill="none"
          stroke="var(--c-on-note)"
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

/** 4. Empathy + Define: a person and the problem framed in your words. */
function Understand() {
  return (
    <Frame>
      <circle cx="74" cy="90" r="58" fill={C.emp} opacity="0.18" />
      <Person x={74} y={104} color={C.emp} />
      <path d="M96 52c0-6 8-8 10-2 2-6 10-4 10 2 0 7-10 12-10 12s-10-5-10-12Z" fill={C.emp} />
      <rect
        x="138"
        y="58"
        width="82"
        height="64"
        rx="6"
        fill={C.surface}
        stroke={C.def}
        strokeWidth="4"
      />
      <rect x="150" y="74" width="58" height="6" rx="3" fill={C.def} />
      <rect x="150" y="88" width="46" height="6" rx="3" fill={C.def} opacity="0.6" />
      <rect x="150" y="102" width="52" height="6" rx="3" fill={C.def} opacity="0.6" />
    </Frame>
  );
}

/** 5. Diverge then converge: notes fan out, then narrow to one. */
function DivergeConverge() {
  return (
    <Frame mirror>
      <path d="M24 90 L104 30 L104 150 Z" fill={C.div} opacity="0.18" />
      <path d="M136 30 L216 90 L136 150 Z" fill={C.con} opacity="0.18" />
      <Note x={104} y={42} r={-8} color={C.div} w={26} />
      <Note x={100} y={72} r={6} color={C.div} w={26} />
      <Note x={106} y={104} r={-3} color={C.div} w={26} />
      <Note x={102} y={136} r={9} color={C.div} w={26} />
      <circle cx="24" cy="90" r="8" fill={C.ink} />
      <Note x={206} y={90} r={0} color={C.con} w={34} />
      <circle cx="206" cy="90" r="6" fill="var(--c-surface)" />
    </Frame>
  );
}

/** 6. Prototype + Test: a rough screen, and a real person reacting. */
function BuildTest() {
  return (
    <Frame>
      <rect
        x="28"
        y="26"
        width="92"
        height="132"
        rx="12"
        fill={C.surface}
        stroke={C.pro}
        strokeWidth="4"
      />
      <rect x="42" y="44" width="64" height="30" rx="4" fill={C.pro} opacity="0.3" />
      <rect x="42" y="84" width="52" height="6" rx="3" fill={C.pro} />
      <rect x="42" y="98" width="40" height="6" rx="3" fill={C.pro} opacity="0.6" />
      <rect x="42" y="124" width="64" height="18" rx="9" fill={C.pro} />
      <Person x={188} y={128} color={C.test} />
      <path
        d="M150 40h66a10 10 0 0 1 10 10v22a10 10 0 0 1-10 10h-44l-14 12V82h-8a10 10 0 0 1-10-10V50a10 10 0 0 1 10-10Z"
        fill={C.test}
      />
      <circle cx="168" cy="61" r="4" fill={C.surface} />
      <circle cx="183" cy="61" r="4" fill={C.surface} />
      <circle cx="198" cy="61" r="4" fill={C.surface} />
    </Frame>
  );
}

export const slideIllustrations = [
  Companion,
  Questions,
  ThinkFirst,
  Understand,
  DivergeConverge,
  BuildTest,
];

/** Background tint per slide (matches the illustration's main colour). */
export const slideTints = [
  "bg-primary-soft",
  "bg-stage-test-soft",
  "bg-stage-diverge-soft",
  "bg-stage-empathy-soft",
  "bg-stage-converge-soft",
  "bg-stage-prototype-soft",
];
