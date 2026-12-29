import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** wave: hello · search: looking for jobs · cheer: jobs found · oops: nothing found or an error */
export type MascotPose = "wave" | "search" | "cheer" | "oops";

const BODY = "M50 42H102A20 20 0 0 1 122 62V104A20 20 0 0 1 102 124H50A20 20 0 0 1 30 104V62A20 20 0 0 1 50 42Z";
const INK = "#0f1e3d";
const DARK = "color-mix(in oklab, var(--brand) 55%, black)";
const HAND = "color-mix(in oklab, var(--brand) 78%, white)";

const Arm = ({ d, x, y }: { d: string; x: number; y: number }) => (
  <>
    <path d={d} fill="none" strokeWidth="9" strokeLinecap="round" style={{ stroke: "color-mix(in oklab, var(--brand) 72%, black)" }} />
    <circle cx={x} cy={y} r="8" style={{ fill: HAND }} />
  </>
);

const leftDown = <Arm d="M32 94Q17 102 17 114" x={17} y={117} />;
const rightUp = (
  <g className="mascot-wave">
    <Arm d="M121 94Q142 88 143 66" x={143} y={61} />
  </g>
);

/** Arms behind the body, then props and arms in front of it. */
const POSES: Record<MascotPose, { back?: ReactNode; front?: ReactNode }> = {
  wave: { back: <>{leftDown}{rightUp}</> },
  search: {
    back: leftDown,
    front: (
      <g className="mascot-look">
        <path d="M121 94Q144 100 139 82" fill="none" strokeWidth="9" strokeLinecap="round" style={{ stroke: "color-mix(in oklab, var(--brand) 72%, black)" }} />
        <path d="M107 80L139 94" className="stroke-amber" strokeWidth="8" strokeLinecap="round" />
        <circle cx="91" cy="70" r="20" fill="white" fillOpacity="0.35" className="stroke-amber" strokeWidth="6" />
        <path d="M80 65A13 13 0 0 1 90 58" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="138" cy="92" r="8" style={{ fill: HAND }} />
      </g>
    ),
  },
  cheer: {
    back: (
      <>
        <Arm d="M32 94Q10 88 9 66" x={9} y={61} />
        {rightUp}
      </>
    ),
    front: (
      <g className="fill-amber">
        <path d="M24 14l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
        <path d="M129 6l2.500 7 7 2.500-7 2.500-2.500 7-2.500-7-7-2.500 7-2.500z" />
        <circle cx="44" cy="10" r="3" />
        <circle cx="149" cy="34" r="3" />
      </g>
    ),
  },
  oops: {
    back: (
      <>
        <Arm d="M32 94Q18 108 10 94" x={10} y={90} />
        <Arm d="M121 94Q138 108 146 94" x={146} y={90} />
      </>
    ),
    front: (
      <g fill="none" className="stroke-amber" strokeWidth="5" strokeLinecap="round">
        <path d="M133 21C133 9 150 10 149 20C148 27 141 27 141 34" />
        <path d="M141 43V43.1" strokeWidth="6" />
      </g>
    ),
  },
};

const MOUTH: Record<MascotPose, string> = {
  wave: "M67 81Q76 91 85 81",
  search: "M60 85Q66 89 72 85",
  cheer: "M65 80H87Q85 92 76 92Q67 92 65 80Z",
  oops: "M69 87Q76 80 83 87",
};

/**
 * Jobby, the JobMate mascot: a briefcase with a face, a sibling of MockMate's Mate. Follows the theme's
 * brand colour. Decorative, so hidden from screen readers; put any message in text beside it.
 */
export function Mascot({ pose = "wave", className }: { pose?: MascotPose; className?: string }) {
  const id = useId();
  const { back, front } = POSES[pose];
  // While searching, the eye behind the lens looks bigger.
  const big = pose === "search" ? 1.45 : 1;
  return (
    <svg viewBox="0 0 160 160" className={cn("size-28 shrink-0 print:hidden", className)} aria-hidden="true" data-mascot={pose}>
      <defs>
        <linearGradient id={`${id}body`} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" style={{ stopColor: "color-mix(in oklab, var(--brand) 68%, white)" }} />
          <stop offset="0.55" style={{ stopColor: "var(--brand)" }} />
          <stop offset="1" style={{ stopColor: "color-mix(in oklab, var(--brand) 88%, black)" }} />
        </linearGradient>
      </defs>
      <ellipse cx="78" cy="150" rx="36" ry="5" fill="black" opacity="0.14" />
      <g className="mascot-float">
        {back}
        {/* Feet and handle */}
        <g style={{ fill: DARK }}>
          <rect x="50" y="122" width="17" height="17" rx="7" />
          <rect x="87" y="122" width="17" height="17" rx="7" />
        </g>
        <path d="M58 44V34A11 11 0 0 1 69 23H83A11 11 0 0 1 94 34V44" fill="none" strokeWidth="8" style={{ stroke: DARK }} />
        {/* Sides: the case repeated down and to the right. */}
        <g style={{ fill: DARK }}>
          {[6, 5, 4, 3, 2, 1].map((d) => (
            <path key={d} d={BODY} transform={`translate(${d * 0.8} ${d})`} />
          ))}
        </g>
        <path d={BODY} fill={`url(#${id}body)`} />
        <path d="M38 64A14 14 0 0 1 52 49H88" fill="none" stroke="white" strokeOpacity="0.5" strokeWidth="3" strokeLinecap="round" />

        {/* Seam and clasp */}
        <path d="M31 107H121" strokeWidth="3" strokeOpacity="0.55" style={{ stroke: DARK }} />
        <rect x="67" y="101" width="18" height="13" rx="4" className="fill-amber" />
        <path d="M76 105.5V109.5" stroke={INK} strokeWidth="3" strokeLinecap="round" />

        {/* Face */}
        <rect x="42" y="53" width="68" height="43" rx="20" fill="white" />
        <g className="mascot-blink" fill={INK}>
          <ellipse cx="62" cy="71" rx="5" ry="6.5" />
          <ellipse cx="90" cy="71" rx={5 * big} ry={6.5 * big} />
          <g fill="white">
            <circle cx="64" cy="68.500" r="1.8" />
            <circle cx="92" cy="68" r={1.8 * big} />
          </g>
        </g>
        <g fill="#ff9fa8" opacity="0.75">
          <ellipse cx="53" cy="82" rx="5" ry="3" />
          {pose !== "search" && <ellipse cx="99" cy="82" rx="5" ry="3" />}
        </g>
        <path d={MOUTH[pose]} fill={pose === "cheer" ? INK : "none"} stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {front}
      </g>
    </svg>
  );
}
