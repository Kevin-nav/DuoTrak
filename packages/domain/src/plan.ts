/** DuoTrak's rules: days, schedules, weeks and reading a typed goal. No framework imports. */

export const PICTURES = ["read", "move", "study", "save", "sleep", "pray", "mine"] as const;
export type Picture = (typeof PICTURES)[number];
export const isPicture = (value: unknown): value is Picture => PICTURES.includes(value as Picture);

export type Mode = "solo" | "cheered" | "together";
export type Size = "full" | "small";
/** One thing to do on one weekday. Weekdays run Monday (0) to Sunday (6). */
export type Step = { day: number; text: string };
export type ScheduleChange = { from: string; days: number[] };

export const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const DAY_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const NAME_MAX = 60;
const DAY_MS = 86_400_000;

export type Starter = { picture: Picture; label: string; name: string; days: number[]; time: string; small: string };
export const STARTERS: Starter[] = [
  { picture: "read", label: "Read", name: "read for 15 minutes", days: [0, 2, 4], time: "20:30", small: "two pages" },
  { picture: "move", label: "Move", name: "walk for 20 minutes", days: [1, 3, 5], time: "06:30", small: "once round the block" },
  { picture: "study", label: "Study", name: "study for 45 minutes", days: [0, 1, 2, 3, 4], time: "19:00", small: "one page" },
  { picture: "save", label: "Save", name: "put some money aside", days: [4], time: "18:00", small: "putting aside a little" },
  { picture: "sleep", label: "Sleep", name: "be in bed by 10:30", days: [0, 1, 2, 3, 6], time: "22:00", small: "phone away by 11" },
  { picture: "pray", label: "Pray", name: "pray for 10 minutes", days: [0, 1, 2, 3, 4, 5, 6], time: "06:00", small: "one quiet minute" },
];

// ── Days ────────────────────────────────────────────────────────────────
export const isDayKey = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
export const isTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
export const safeTimezone = (timezone?: string | null) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone || "UTC" });
    return timezone || "UTC";
  } catch {
    return "UTC";
  }
};
/** The calendar day and clock time in someone's own timezone. */
export function localNow(at: number, timezone?: string | null) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: safeTimezone(timezone), year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date(at)).map((part) => [part.type, part.value]),
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}
export const addDays = (day: string, count: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY_MS).toISOString().slice(0, 10);
export const weekday = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
export const weekStart = (day: string) => addDays(day, -weekday(day));
export const cleanDays = (days: number[]) =>
  [...new Set(days.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6))].sort((a, b) => a - b);
export const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
export const isQuiet = (time: string, start: string, end: string) =>
  start === end ? false : start < end ? time >= start && time < end : time >= start || time < end;

// ── Schedules ───────────────────────────────────────────────────────────
export type Plan = { days: number[]; startDay: string; changes?: ScheduleChange[]; endDay?: string | null };
/** Changing a goal's days never rewrites the past: each change applies from its own day. */
export function isPlanned(plan: Plan, day: string) {
  if (day < plan.startDay || (plan.endDay && day >= plan.endDay)) return false;
  const change = [...(plan.changes ?? [])].filter((entry) => entry.from <= day).sort((a, b) => (a.from < b.from ? 1 : -1))[0];
  return (change?.days ?? plan.days).includes(weekday(day));
}
export function nextDay(plan: Plan, today: string, includeToday = true) {
  for (let offset = includeToday ? 0 : 1; offset <= 14; offset += 1) {
    const day = addDays(today, offset);
    if (isPlanned(plan, day)) return day;
  }
  return null;
}
export type DayMark = "both" | "you" | "partner" | "planned" | "missed" | "off";
export function markDay(input: { plan: Plan; day: string; today: string; you: boolean; partner: boolean; moved?: boolean }): DayMark {
  if (input.you && input.partner) return "both";
  if (input.you) return "you";
  if (input.partner) return "partner";
  if (input.moved || !isPlanned(input.plan, input.day)) return "off";
  if (input.day >= input.today) return "planned";
  return input.day === input.plan.startDay ? "off" : "missed";
}

// ── Words ───────────────────────────────────────────────────────────────
export const capital = (text: string) => (text ? text[0].toUpperCase() + text.slice(1) : text);
export const lowerFirst = (text: string) => (/^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text);
export function daysText(days: number[]) {
  const list = cleanDays(days);
  if (list.length === 7) return "every day";
  if (list.length === 5 && !list.includes(5) && !list.includes(6)) return "every weekday";
  if (list.length === 1) return `every ${DAY_LONG[list[0]]}`;
  return `${list.slice(0, -1).map((day) => DAY_SHORT[day]).join(", ")} and ${DAY_SHORT[list[list.length - 1]]}`;
}
export function timeText(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${hour < 12 ? "am" : "pm"}`;
}
export const whenText = (day: string, today: string) =>
  day === today ? "today" : day === addDays(today, 1) ? "tomorrow" : `on ${DAY_LONG[weekday(day)]}`;

export type GoalDraft = { name: string; days: number[]; time: string; small: string; picture: Picture };
const PICTURE_WORDS: [Picture, RegExp][] = [
  ["read", /\b(read|book|bible|quran)\b/], ["move", /\b(run|walk|gym|jog|swim|cycle|workout|exercise|stretch|push-?ups?)\b/],
  ["study", /\b(study|revise|learn|practi[cs]e|homework|exam|code)\b/], ["save", /\b(save|money|budget)\b/],
  ["sleep", /\b(sleep|bed|nap)\b/], ["pray", /\b(pray|meditate|devotion)\b/],
];
const TIME_12 = /\b(1[0-2]|0?[1-9])(?:[:.]([0-5]\d))?\s*(am|pm)\b/i;
const TIME_24 = /\b([01]?\d|2[0-3]):([0-5]\d)\b/;
const DAY_WORDS = /\b(mon(?:day)?|tue(?:s|sday)?|wed(?:s|nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)s?\b/gi;
/** "run mon wed 6am" becomes a goal without any AI. */
export function parseGoal(text: string): GoalDraft {
  let rest = ` ${text.replace(/[,;]/g, " ")} `;
  let time = "19:00";
  const twelve = rest.match(TIME_12);
  const twentyFour = twelve ? null : rest.match(TIME_24);
  if (twelve) {
    const hour = (Number(twelve[1]) % 12) + (twelve[3].toLowerCase() === "pm" ? 12 : 0);
    time = `${String(hour).padStart(2, "0")}:${twelve[2] ?? "00"}`;
    rest = rest.replace(TIME_12, " ");
  } else if (twentyFour) {
    time = `${twentyFour[1].padStart(2, "0")}:${twentyFour[2]}`;
    rest = rest.replace(TIME_24, " ");
  }
  let days: number[] = [];
  if (/\b(every ?day|daily)\b/i.test(rest)) days = [0, 1, 2, 3, 4, 5, 6];
  else if (/\bweekdays?\b/i.test(rest)) days = [0, 1, 2, 3, 4];
  else if (/\bweekends?\b/i.test(rest)) days = [5, 6];
  else days = cleanDays([...rest.matchAll(DAY_WORDS)].map((match) => DAY_SHORT.findIndex((day) => match[1].toLowerCase().startsWith(day.toLowerCase()))));
  const joined = days.length > 0 || Boolean(twelve || twentyFour);
  rest = rest.replace(/\b(every ?day|daily)\b/gi, " ").replace(/\b(every |on |at )?(weekdays?|weekends?)\b/gi, " ").replace(DAY_WORDS, " \u0000 ");
  if (joined) rest = rest.replace(/\b(every|on|at|and)\b(?=\s*(\u0000|$))/gi, " ").replace(/\u0000\s*(and|at)\b/gi, " ").replace(/\b(every|on|at|and)\s*$/gi, " ");
  const name = rest.replace(/\u0000/g, " ").replace(/^\s*i (want|need|would like) to\b/i, " ").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
  const picture = PICTURE_WORDS.find(([, words]) => words.test(name.toLowerCase()))?.[0] ?? "mine";
  return { name, days: days.length ? days : [0, 2, 4], time, small: "just five minutes of it", picture };
}

/** Used when AI is off, out of credit, or answers badly. */
export function templateSteps(goal: string, days: number[]): Step[] {
  const order = ["Do the easiest part for 20 minutes", "Go over what was hard last time", "Do one full go, timed", "Repeat the part you liked least", "Plan what comes next", "Catch up on anything left", "Look back for five minutes"];
  return cleanDays(days).map((day, index) => ({ day, text: order[index % order.length] }));
}
export const spreadDays = (count: number): number[] =>
  ({ 1: [5], 2: [1, 5], 3: [0, 2, 5], 4: [0, 2, 4, 5], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] })[Math.min(7, Math.max(1, Math.round(count)))]!;

/** The exact moment of a local day and time, allowing for clock changes. */
export function momentOf(day: string, time: string, timezone?: string | null) {
  const wanted = Date.parse(`${day}T${time}:00Z`);
  let guess = wanted;
  for (let pass = 0; pass < 2; pass += 1) {
    const local = localNow(guess, timezone);
    guess += wanted - Date.parse(`${local.day}T${local.time}:00Z`);
  }
  return guess;
}
export function nextReminder(plan: Plan, time: string, timezone: string | null | undefined, after: number) {
  let day = nextDay(plan, localNow(after, timezone).day);
  if (day && momentOf(day, time, timezone) <= after) day = nextDay(plan, day, false);
  return day ? momentOf(day, time, timezone) : null;
}
