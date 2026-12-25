/**
 * "u" and "o", drawn as SVG text. Plain functions with no browser code, so the same drawing is used on screen,
 * in invite pictures made on the server, and for the app icons. Every value put in the markup is a number or a fixed colour.
 */
export const COLOURS = { u: "#EF6A42", o: "#5B74E8", ink: "#2E2620", gold: "#F7C548", cream: "#FFFAF2", pink: "#F58F7C", butter: "#FBE3A6" };

const clamp = (t: number, a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const easeInOut = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2);
const easeOut = (p: number) => 1 - (1 - p) ** 3;
const overshoot = (p: number) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2);
const spring = (t: number, decay = 6, speed = 17) => (t < 0 ? 0 : Math.exp(-decay * t) * Math.cos(speed * t));
const hop = (t: number, at: number, length: number, height: number) => {
  const p = (t - at) / length;
  return p > 0 && p < 1 ? height * 4 * p * (1 - p) : 0;
};
const land = (t: number, at: number, squash = 0.25) => (t < at ? 0 : squash * spring(t - at));
const crouch = (t: number, at: number, length: number, depth = 0.22) => (t > at && t < at + length ? depth * Math.sin(((t - at) / length) * Math.PI) : 0);
const n = (value: number) => value.toFixed(2);

export type Pose = {
  x?: number; y?: number; /** size */ k?: number; /** tilt */ r?: number; /** tilt centre */ py?: number; /** squash */ q?: number;
  /** half width of "u"'s arms */ w?: number; lookX?: number; lookY?: number; joy?: boolean; blink?: boolean; asleep?: boolean; /** how open "o"'s mouth is, 0 to 1 */ mouth?: number;
};

function eye(x: number, y: number, pose: Pose, colour: string) {
  const lid = `<circle cx="${n(x)}" cy="${n(y)}" r="10.8" fill="${colour}"/>`;
  const line = (d: string, width: number) => `${lid}<path d="${d}" fill="none" stroke="${COLOURS.cream}" stroke-width="${width}" stroke-linecap="round"/>`;
  if (pose.joy) return line(`M${n(x - 5.2)} ${n(y + 2.5)}q5.2-9 10.4 0`, 3.6);
  if (pose.asleep) return line(`M${n(x - 5.2)} ${n(y - 1.5)}q5.2 7.5 10.4 0`, 3.4);
  if (pose.blink) return line(`M${n(x - 5)} ${n(y + 1)}h10`, 3.2);
  const px = x + (pose.lookX ?? 0) * 3, py = y + (pose.lookY ?? 0) * 3;
  return `${lid}<circle cx="${n(x)}" cy="${n(y)}" r="8" fill="#fff"/><circle cx="${n(px)}" cy="${n(py)}" r="4.5" fill="${COLOURS.ink}"/><circle cx="${n(px + 1.5)}" cy="${n(py - 1.7)}" r="1.5" fill="#fff"/>`;
}
const place = (pose: Pose, inner: string) => {
  const k = pose.k ?? 1, q = pose.q ?? 0;
  return `<g transform="translate(${n(pose.x ?? 0)} ${n(pose.y ?? 0)}) rotate(${n(pose.r ?? 0)} 0 ${n(pose.py ?? -30)}) scale(${n(k * (1 + q * 0.8))} ${n(k * (1 - q))})">${inner}</g>`;
};
export function drawU(pose: Pose = {}) {
  const w = pose.w ?? 22;
  return place(pose, `<path d="M${n(-w)} -52V${n(-8.5 - w)}a${n(w)} ${n(w)} 0 0 0 ${n(2 * w)} 0V-52" fill="none" stroke="${COLOURS.u}" stroke-width="17" stroke-linecap="round"/>${eye(-w, -53, pose, COLOURS.u)}${eye(w, -53, pose, COLOURS.u)}`);
}
export function drawO(pose: Pose = {}) {
  const h = mix(7, 20, pose.mouth ?? 0.6);
  return place(pose, `<circle cx="0" cy="-30.5" r="30.5" fill="${COLOURS.o}"/>${eye(-11, -42, pose, COLOURS.o)}${eye(11, -42, pose, COLOURS.o)}<path d="M-14.5-27Q0-23 14.5-27C15.5 ${n(-27 + h * 1.25)}-15.5 ${n(-27 + h * 1.25)}-14.5-27Z" fill="${COLOURS.ink}" stroke="${COLOURS.ink}" stroke-width="3" stroke-linejoin="round"/><ellipse cx="0" cy="${n(-27 + h * 0.72)}" rx="${n(4 + h * 0.17)}" ry="${n(h * 0.17)}" fill="${COLOURS.pink}"/>`);
}
export function drawStar(x: number, y: number, k: number, r: number) {
  let path = "";
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5, radius = i % 2 ? 11.5 : 21;
    path += `${i ? "L" : "M"}${n(Math.cos(angle) * radius)} ${n(Math.sin(angle) * radius)}`;
  }
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(r)}) scale(${n(k)})"><path d="${path}Z" fill="${COLOURS.gold}" stroke="${COLOURS.gold}" stroke-width="9" stroke-linejoin="round"/></g>`;
}

const CONFETTI = [COLOURS.u, COLOURS.o, COLOURS.cream, COLOURS.ink];
function confetti(t: number, x: number, y: number) {
  if (t < 0 || t > 1.7) return "";
  let pieces = "";
  for (let i = 0; i < 26; i += 1) {
    const angle = i * 2.399, speed = 95 + ((i * 37) % 80), out = easeOut(clamp(t, 0, 1.1));
    const px = x + Math.cos(angle) * (38 + speed * out * 1.1), py = y + Math.sin(angle) * (34 + speed * out * 0.75) - 20 * t + 95 * t * t;
    pieces += `<g transform="translate(${n(px)} ${n(py)}) rotate(${n(i * 40 + t * 330)})" opacity="${n(1 - clamp(t, 1.1, 1.7))}" fill="${CONFETTI[i % 4]}">${i % 3 ? '<rect x="-3.5" y="-6" width="7" height="12" rx="2.5"/>' : '<circle r="4.5"/>'}</g>`;
  }
  return pieces;
}
const FLOOR = 192;
const shadow = (x: number, height: number, width = 34) =>
  `<ellipse cx="${n(x)}" cy="193" rx="${n(width * (1 - Math.min(height, 120) / 220))}" ry="4.5" fill="${COLOURS.ink}" opacity="${n(0.16 * (1 - Math.min(height, 120) / 170))}"/>`;
const backdrop = (glowX: number, glow: number) =>
  `<rect width="360" height="230" fill="${COLOURS.butter}"/><circle cx="${n(glowX)}" cy="130" r="${n(96 * glow)}" fill="${COLOURS.gold}"/><rect y="${FLOOR}" width="360" height="38" fill="#F0CF85"/>`;
const blinks = (clock: number) => clock % 3.4 < 0.13;
const breath = (clock: number, offset = 0) => 0.018 * Math.sin(clock * 3 + offset);

/** Long enough that every scene has settled into its final pose. */
export const SETTLED = 9;
export const SCENE_BOX = "0 40 360 184";

/**
 * The catch. `you` and `partner` are seconds since each did their part, or below zero if they haven't.
 * "u" opens its arms when you tick; "o" jumps in when your partner does.
 */
export function catchScene(you: number, partner: number, clock: number) {
  const u: Pose & { x: number; y: number; q: number } = { x: 126, y: FLOOR, lookX: 0.8, q: breath(clock), blink: blinks(clock) };
  const o: Pose & { x: number; y: number; q: number } = { x: 238, y: FLOOR, lookX: -0.9, q: breath(clock, 1), blink: blinks(clock + 1.6), mouth: 0.45 };
  if (you >= 0) {
    const jump = hop(you, 0.18, 0.42, 46);
    u.y = FLOOR - jump;
    u.q += crouch(you, 0, 0.18) + land(you, 0.6) - (jump > 0 ? 0.07 : 0);
    u.w = mix(22, 34, overshoot(clamp(you, 0.62, 0.95)));
    u.joy = you < 1.1;
    u.lookY = -0.6;
    if (partner < 0 && you > 1.2) {
      // Waiting, happily: arms open, and "o" bounces on the spot.
      u.r = 5 * Math.sin((you - 1.2) * 4.2);
      o.y = FLOOR - Math.abs(Math.sin((you - 1.2) * 3.1)) * 7;
    }
  }
  let sparks = "";
  if (partner >= 0) {
    const takeOff = 0.24, flight = 0.66, caught = takeOff + flight, p = clamp(partner, takeOff, caught), bounce = caught + 0.42;
    u.r = 0; u.joy = partner > caught; u.lookY = -0.9; u.lookX = mix(0.8, 0, p);
    const together = hop(partner, bounce, 0.5, 58) + hop(partner, bounce + 0.62, 0.36, 20);
    const squash = land(partner, caught, 0.3) + crouch(partner, bounce - 0.16, 0.16, 0.16) + land(partner, bounce + 0.5, 0.2) + land(partner, bounce + 0.98, 0.1);
    u.q = squash; u.y = FLOOR - together;
    o.k = mix(1, 0.76, easeInOut(p)); o.x = mix(238, 126, p);
    o.y = p < 1 ? mix(FLOOR, FLOOR - 17, p) - 4 * 118 * p * (1 - p) : FLOOR - together - 17 * (1 - squash);
    o.r = -360 * easeInOut(p);
    o.q = crouch(partner, 0, takeOff, 0.3) + (p < 1 ? (p > 0 ? -0.08 : 0) : squash * 0.55);
    o.mouth = partner < takeOff ? 0.4 : 1; o.joy = partner > takeOff; o.blink = false;
    if (partner > bounce + 1) { u.r = o.r = 3.5 * Math.sin((partner - bounce - 1) * 4); u.py = o.py = 0; }
    sparks = confetti(partner - caught - 0.02, 126, 112);
  }
  const glow = partner >= 0 ? overshoot(clamp(partner, 0.88, 1.3)) : 0;
  // Once they are together the view glides over so the pair ends up in the middle.
  const pan = partner >= 0 ? 54 * easeInOut(clamp(partner, 0.3, 1.1)) : 0;
  return `${backdrop(126 + pan, glow)}<g transform="translate(${n(pan)} 0)">${shadow(u.x, FLOOR - u.y, you >= 0 ? 44 : 34)}${partner > 0.9 ? "" : shadow(o.x, FLOOR - o.y)}${drawO(o)}${drawU(u)}${sparks}</g>`;
}

/** The same moment for a goal you do alone: "u" jumps and catches a star. It is whole by itself, so nothing looks unfinished. */
export function soloScene(you: number, clock: number) {
  const x = 180, takeOff = 0.18, caught = 0.72;
  const u: Pose & { q: number } = { x, y: FLOOR, lookY: -0.8, q: breath(clock), blink: blinks(clock) };
  if (you < 0) return `${backdrop(x, 0)}${shadow(x, 0)}${drawU(u)}`;
  const jump = hop(you, takeOff, caught - takeOff, 52), cheer = hop(you, caught + 0.34, 0.46, 34) + hop(you, caught + 0.88, 0.32, 12);
  const height = jump + cheer, fall = clamp(you, 0.05, 0.5);
  const squash = crouch(you, 0, takeOff) + land(you, caught, 0.26) + crouch(you, caught + 0.2, 0.14, 0.14) + land(you, caught + 0.8, 0.16);
  u.y = FLOOR - height; u.q = squash + (you > 2 ? breath(clock) : 0);
  u.w = mix(22, 32, overshoot(clamp(you, 0.2, 0.5))); u.joy = you > 0.45; u.blink = false;
  const sway = you > caught + 1.3 ? 3.5 * Math.sin((you - caught - 1.3) * 3) : 0;
  u.r = sway; u.py = 0;
  const rest = FLOOR - height - 42 * (1 - (u.q ?? 0));
  const starY = you < 0.5 ? mix(20, rest, fall * fall) : rest;
  return `${backdrop(x, overshoot(clamp(you, 0.5, 0.95)))}${shadow(x, height, 42)}${drawStar(x + sway * 0.7, starY, 0.86, 200 * (1 - fall) + sway)}${drawU(u)}${confetti(you - 0.5, x, 116)}`;
}

// ── Still pictures ──────────────────────────────────────────────────────
export type PairMood = "calm" | "happy" | "cheering" | "waiting" | "resting";
const MOODS: Record<PairMood, [Pose, Pose]> = {
  calm: [{ lookX: 0.8 }, { lookX: -0.8 }],
  happy: [{ joy: true }, { joy: true, mouth: 1 }],
  cheering: [{ joy: true, r: -5 }, { joy: true, mouth: 1, r: 6 }],
  waiting: [{ lookX: 1, lookY: -0.3, r: 6 }, { lookX: -1, lookY: 0.4, mouth: 0.1 }],
  resting: [{ asleep: true, q: 0.04, r: 5 }, { asleep: true, mouth: 0, q: 0.05, r: -6 }],
};
/** Side by side. Fits a box of "0 14 160 96". */
export const drawPair = (mood: PairMood = "calm") => drawO({ x: 113, y: 100, ...MOODS[mood][1] }) + drawU({ x: 46, y: 100, ...MOODS[mood][0] });
/** The logo: "o" sitting in "u"'s arms. Drawn around (x, y) as the ground point. */
export const drawHug = (x: number, y: number, k = 1) => drawO({ x, y: y - 17 * k, k: 0.76 * k, joy: true, mouth: 1 }) + drawU({ x, y, k, w: 34, joy: true });
export const drawFace = (who: "u" | "o", pose: Pose = {}) => (who === "u" ? drawU({ x: 40, y: 68, k: 0.85, lookX: 0.6, ...pose }) : drawO({ x: 40, y: 69, k: 0.9, lookX: -0.4, ...pose }));
/** Card picture. Fits "0 0 160 112". */
export const drawInviteArt = () => `<rect width="160" height="112" fill="${COLOURS.butter}"/><circle cx="80" cy="74" r="52" fill="${COLOURS.gold}"/>${drawO({ x: 113, y: 100, joy: true, mouth: 1, r: 6 })}${drawU({ x: 46, y: 100, lookX: 0.8, r: -5 })}`;

/** One day in a week. Fits "0 0 80 80". */
export function drawDay(mark: "both" | "you" | "partner" | "planned" | "missed" | "off") {
  if (mark === "off") return '<circle cx="40" cy="40" r="5" fill="#CDB894"/>';
  if (mark === "planned") return '<rect x="3" y="3" width="74" height="74" rx="17" fill="#fff" stroke="#CDB894" stroke-width="5"/>';
  if (mark === "missed") return '<rect x="3" y="3" width="74" height="74" rx="17" fill="none" stroke="#DDCBAF" stroke-width="5" stroke-dasharray="7 9"/>';
  if (mark === "partner") return `<rect width="80" height="80" fill="#DDE3FB"/>${drawO({ x: 40, y: 68, k: 0.82, joy: true, mouth: 1 })}`;
  const both = mark === "both";
  return `<rect width="80" height="80" fill="${both ? COLOURS.gold : "#FBDDD0"}"/>${both ? drawO({ x: 40, y: 62, k: 0.48, joy: true, mouth: 1 }) : ""}${drawU({ x: 40, y: 72, k: 0.6, w: 34, joy: true })}`;
}

const LETTERS = `<g fill="none" stroke="${COLOURS.ink}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"><circle cx="33" cy="66" r="22"/><path d="M55 14V88"/><g transform="translate(10 0)"><path d="M232 22V72q0 16 16 16M218 44h30M276 44V88M276 66q0-22 22-22"/><circle cx="341" cy="66" r="22"/><path d="M363 44V88M398 14V88M434 44L402 68L438 88"/></g></g>`;
/** "DuoTrak" with the characters as its u and o. Fits "0 -8 482 112". */
export const drawWordmark = () => `${LETTERS}${drawU({ x: 108, y: 96.5, lookX: 0.8 })}${drawO({ x: 181, y: 96.5, lookX: -0.8, mouth: 0.75 })}`;
