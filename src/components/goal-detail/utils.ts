import { DomainTask } from "../../../packages/domain/src/goals";
import { GoalVerificationMode } from "./types";

const DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DAY_LABELS: Record<string, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};
const DAY_TOKENS: Array<[string, string]> = [
  ["monday", "mon"],
  ["mon", "mon"],
  ["tuesday", "tue"],
  ["tue", "tue"],
  ["wednesday", "wed"],
  ["wed", "wed"],
  ["thursday", "thu"],
  ["thu", "thu"],
  ["friday", "fri"],
  ["fri", "fri"],
  ["saturday", "sat"],
  ["sat", "sat"],
  ["sunday", "sun"],
  ["sun", "sun"],
];

export const dayName = (value: Date): string =>
  value.toLocaleDateString("en-US", { weekday: "long" }).toUpperCase();

function extractDaysFromText(value?: string | null): string[] {
  if (!value) return [];
  const text = value.toLowerCase();
  const days = new Set<string>();

  if (text.includes("weekend")) {
    days.add("sat");
    days.add("sun");
  }
  if (text.includes("weekday")) {
    days.add("mon");
    days.add("tue");
    days.add("wed");
    days.add("thu");
    days.add("fri");
  }

  for (const [needle, day] of DAY_TOKENS) {
    if (text.includes(needle)) days.add(day);
  }

  return DAY_ORDER.filter((day) => days.has(day));
}

function normalizeCadenceDays(days?: unknown): string[] {
  if (!Array.isArray(days)) return [];

  const normalized = new Set<string>();
  for (const item of days) {
    if (typeof item !== "string") continue;
    for (const day of extractDaysFromText(item)) {
      normalized.add(day);
    }
  }
  return DAY_ORDER.filter((day) => normalized.has(day));
}

function formatDays(days: string[]): string {
  if (days.length === 0) return "";
  if (days.join(",") === "sat,sun") return "Weekends";
  if (days.join(",") === "mon,tue,wed,thu,fri") return "Weekdays";
  return days.map((day) => DAY_LABELS[day] || day).join(", ");
}

function formatClock(value?: string | null): string | null {
  if (!value) return null;
  const match = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return value;
  const date = new Date();
  date.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function formatDurationLabel(minutes?: number | null): string | null {
  if (typeof minutes !== "number" || minutes <= 0) return null;
  if (minutes % 60 === 0) return `${minutes / 60}h`;
  if (minutes > 60) {
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder > 0 ? `${hours}h ${remainder}m` : `${hours}h`;
  }
  return `${minutes}m`;
}

export function getTaskScheduleSummary(task: Record<string, any>) {
  const cadenceDays = normalizeCadenceDays(task.task_cadence_days ?? task.cadenceDays);
  const repeatFrequency =
    typeof (task.task_repeat_frequency ?? task.repeat_frequency) === "string"
      ? String(task.task_repeat_frequency ?? task.repeat_frequency)
      : null;
  const cadenceType =
    typeof (task.task_cadence_type ?? task.cadenceType) === "string"
      ? String(task.task_cadence_type ?? task.cadenceType)
      : null;
  const timeWindow =
    typeof (task.task_time_window ?? task.time_window) === "string"
      ? String(task.task_time_window ?? task.time_window)
      : null;
  const timeWindowStart =
    typeof (task.task_time_window_start ?? task.timeWindowStart) === "string"
      ? String(task.task_time_window_start ?? task.timeWindowStart)
      : null;
  const timeWindowEnd =
    typeof (task.task_time_window_end ?? task.timeWindowEnd) === "string"
      ? String(task.task_time_window_end ?? task.timeWindowEnd)
      : null;
  const durationMinutes =
    typeof (task.task_time_window_duration_minutes ?? task.timeWindowDurationMinutes) === "number"
      ? Number(task.task_time_window_duration_minutes ?? task.timeWindowDurationMinutes)
      : null;

  const inferredDays =
    cadenceDays.length > 0
      ? cadenceDays
      : [
          ...new Set([
            ...extractDaysFromText(repeatFrequency),
            ...extractDaysFromText(timeWindow),
            ...extractDaysFromText(task.task_name ?? task.name),
            ...extractDaysFromText(task.task_description ?? task.description),
          ]),
        ];

  const cadenceLabel =
    inferredDays.length > 0
      ? formatDays(inferredDays)
      : cadenceType === "daily"
        ? "Daily"
        : repeatFrequency;

  const windowStartLabel = formatClock(timeWindowStart);
  const windowEndLabel = formatClock(timeWindowEnd);
  const windowLabel =
    windowStartLabel && windowEndLabel
      ? `${windowStartLabel}-${windowEndLabel}`
      : windowStartLabel || windowEndLabel || timeWindow;

  return {
    cadenceLabel: cadenceLabel || null,
    windowLabel: windowLabel || null,
    durationLabel: formatDurationLabel(durationMinutes),
  };
}

export function resolveVerificationMode(
  task: DomainTask,
  goalAccountability?: string
): GoalVerificationMode {
  const mode =
    task.verificationMode ||
    task.accountabilityType ||
    goalAccountability ||
    "task_completion";
  if (
    mode === "photo" ||
    mode === "video" ||
    mode === "voice" ||
    mode === "check_in" ||
    mode === "task_completion" ||
    mode === "time-window"
  ) {
    return mode;
  }
  return "task_completion";
}

export function actionLabelForMode(mode: GoalVerificationMode): string {
  if (mode === "voice") return "Record";
  if (mode === "video") return "Upload";
  if (mode === "photo") return "Upload";
  if (
    mode === "check_in" ||
    mode === "time-window" ||
    mode === "task_completion"
  )
    return "Check In";
  return "Complete";
}
