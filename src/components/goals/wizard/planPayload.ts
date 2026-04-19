import type { DuotrakGoalPlan } from "@/schemas/goal";

type GoalTaskPayload = {
  name: string;
  description?: string;
  repeat_frequency?: string;
  time_window?: string;
  accountability_type: string;
  verification_mode: string;
  verification_mode_reason: string;
  verification_confidence: number;
  time_window_start?: string;
  time_window_end?: string;
  time_window_duration_minutes?: number;
  requires_partner_review: boolean;
  auto_approval_policy: string;
  auto_approval_timeout_hours: number;
  auto_approval_min_confidence: number;
  is_template_task: true;
  cadence_type?: "daily" | "weekly" | "custom";
  cadence_days?: string[];
  cadence_duration_weeks?: number;
  difficulty_level?: number;
  minimum_viable_action?: string;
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

const DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

function joinTextParts(parts: Array<string | null | undefined>) {
  return parts
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .join(" ")
    .toLowerCase();
}

function normalizeCadenceDays(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const found = new Set<string>();

  for (const item of value) {
    if (typeof item !== "string") continue;
    const text = item.trim().toLowerCase();
    if (!text) continue;

    if (text.includes("weekend")) {
      found.add("sat");
      found.add("sun");
      continue;
    }

    if (text.includes("weekday")) {
      found.add("mon");
      found.add("tue");
      found.add("wed");
      found.add("thu");
      found.add("fri");
      continue;
    }

    for (const [needle, day] of DAY_TOKENS) {
      if (text.includes(needle)) found.add(day);
    }
  }

  return DAY_ORDER.filter((day) => found.has(day));
}

function extractCadenceDays(...parts: Array<string | null | undefined>): string[] {
  const text = joinTextParts(parts);
  if (!text) return [];

  const found = new Set<string>();
  if (text.includes("weekend")) {
    found.add("sat");
    found.add("sun");
  }
  if (text.includes("weekday")) {
    found.add("mon");
    found.add("tue");
    found.add("wed");
    found.add("thu");
    found.add("fri");
  }
  for (const [needle, day] of DAY_TOKENS) {
    if (text.includes(needle)) found.add(day);
  }
  return DAY_ORDER.filter((day) => found.has(day));
}

function inferCadenceType(
  recommendedCadence?: string,
  cadenceDays?: string[],
  explicitType?: unknown,
): "daily" | "weekly" | "custom" | undefined {
  if (explicitType === "daily" || explicitType === "weekly" || explicitType === "custom") {
    return explicitType;
  }

  const text = (recommendedCadence || "").trim().toLowerCase();
  if (text.includes("daily") || text.includes("every day")) return "daily";
  if (
    cadenceDays?.length ||
    text.includes("weekly") ||
    text.includes("weekend") ||
    text.includes("weekday")
  ) {
    return "weekly";
  }
  if (text.includes("x per week") || text.includes("per week")) return "custom";
  return undefined;
}

function computeWindowDuration(start?: string | null, end?: string | null): number | undefined {
  if (!start || !end) return undefined;
  const startMatch = start.match(/^(\d{1,2}):(\d{2})$/);
  const endMatch = end.match(/^(\d{1,2}):(\d{2})$/);
  if (!startMatch || !endMatch) return undefined;

  const startMinutes = Number(startMatch[1]) * 60 + Number(startMatch[2]);
  const endMinutes = Number(endMatch[1]) * 60 + Number(endMatch[2]);
  const duration = endMinutes >= startMinutes ? endMinutes - startMinutes : 24 * 60 - startMinutes + endMinutes;
  return duration > 0 ? duration : undefined;
}

function extractDurationMinutes(...parts: Array<string | null | undefined>): number | undefined {
  const text = joinTextParts(parts);
  if (!text) return undefined;

  const hourMatch = text.match(/(\d+(?:\.\d+)?)\s*(hour|hours|hr|hrs)\b/);
  const minuteMatch = text.match(/(\d+)\s*(minute|minutes|min|mins)\b/);

  let minutes = 0;
  if (hourMatch) {
    minutes += Math.round(Number(hourMatch[1]) * 60);
  }
  if (minuteMatch) {
    minutes += Number(minuteMatch[1]);
  }

  return minutes > 0 ? minutes : undefined;
}

function toIsoDateString(value: Date) {
  return value.toISOString();
}

export function mapPlanTaskToGoalTask(
  task: Record<string, any>,
  options: {
    accountabilityType: string;
    fallbackTimeWindow?: string;
  },
): GoalTaskPayload {
  const explicitCadenceDays = normalizeCadenceDays(task.cadence?.days_of_week ?? task.cadence?.daysOfWeek);
  const cadenceDays =
    explicitCadenceDays.length > 0
      ? explicitCadenceDays
      : extractCadenceDays(
      task.recommended_cadence ?? task.recommendedCadence,
      task.description,
      task.success_metric ?? task.successMetric,
    );
  const safeCadenceDays = cadenceDays.length > 0 ? cadenceDays : undefined;

  const cadenceType = inferCadenceType(
    task.recommended_cadence ?? task.recommendedCadence,
    safeCadenceDays,
    task.cadence?.type,
  );
  const timeWindowStart = task.time_window_start ?? task.timeWindowStart ?? undefined;
  const timeWindowEnd = task.time_window_end ?? task.timeWindowEnd ?? undefined;
  const timeWindowDuration =
    (typeof task.time_window_duration_minutes === "number"
      ? task.time_window_duration_minutes
      : typeof task.timeWindowDurationMinutes === "number"
        ? task.timeWindowDurationMinutes
        : undefined) ??
    computeWindowDuration(timeWindowStart, timeWindowEnd) ??
    extractDurationMinutes(
      task.description,
      task.success_metric ?? task.successMetric,
      task.recommended_cadence ?? task.recommendedCadence,
      ...(task.recommended_time_windows ?? task.recommendedTimeWindows ?? []),
    );

  return {
    name: String(task.description || "Task"),
    description:
      typeof (task.success_metric ?? task.successMetric) === "string"
        ? String(task.success_metric ?? task.successMetric)
        : undefined,
    repeat_frequency:
      task.recommended_cadence ?? task.recommendedCadence ?? (cadenceType === "daily" ? "daily" : "weekly"),
    time_window:
      task.recommended_time_windows?.[0] ??
      task.recommendedTimeWindows?.[0] ??
      options.fallbackTimeWindow,
    accountability_type: options.accountabilityType,
    verification_mode: task.verification_mode ?? task.verificationMode ?? "photo",
    verification_mode_reason:
      task.verification_mode_reason ?? task.verificationModeReason ?? "Photo verification offers clear evidence.",
    verification_confidence:
      typeof (task.verification_confidence ?? task.verificationConfidence) === "number"
        ? Number(task.verification_confidence ?? task.verificationConfidence)
        : 0.85,
    time_window_start: timeWindowStart,
    time_window_end: timeWindowEnd,
    time_window_duration_minutes: timeWindowDuration,
    requires_partner_review:
      typeof (task.partner_required ?? task.partnerRequired) === "boolean"
        ? Boolean(task.partner_required ?? task.partnerRequired)
        : true,
    auto_approval_policy: task.auto_approval_policy ?? task.autoApprovalPolicy ?? "time_window_only",
    auto_approval_timeout_hours:
      typeof (task.auto_approval_timeout_hours ?? task.autoApprovalTimeoutHours) === "number"
        ? Number(task.auto_approval_timeout_hours ?? task.autoApprovalTimeoutHours)
        : 24,
    auto_approval_min_confidence:
      typeof (task.auto_approval_min_confidence ?? task.autoApprovalMinConfidence) === "number"
        ? Number(task.auto_approval_min_confidence ?? task.autoApprovalMinConfidence)
        : 0.85,
    is_template_task: true,
    cadence_type: cadenceType,
    cadence_days: safeCadenceDays,
    cadence_duration_weeks:
      typeof task.cadence?.duration_weeks === "number"
        ? Number(task.cadence.duration_weeks)
        : typeof task.cadence?.durationWeeks === "number"
          ? Number(task.cadence.durationWeeks)
          : undefined,
    difficulty_level:
      typeof task.difficulty_level === "number"
        ? Number(task.difficulty_level)
        : typeof task.difficultyLevel === "number"
          ? Number(task.difficultyLevel)
          : undefined,
    minimum_viable_action:
      typeof (task.minimum_viable_action ?? task.minimumViableAction) === "string"
        ? String(task.minimum_viable_action ?? task.minimumViableAction)
        : undefined,
  };
}

export function buildAiPlanJson(plan: DuotrakGoalPlan | null | undefined): string | undefined {
  if (!plan) return undefined;

  const milestones = (plan.milestones || []).map((milestone, index) => ({
    name: milestone.title,
    description: milestone.description,
    target_week: index + 1,
    progress_weight:
      plan.milestones.length > 0 ? Math.round(100 / plan.milestones.length) : 100,
    task_count: Array.isArray(milestone.tasks) ? milestone.tasks.length : 0,
  }));

  if (milestones.length > 0) {
    const delta = 100 - milestones.reduce((sum, milestone) => sum + milestone.progress_weight, 0);
    milestones[milestones.length - 1]!.progress_weight += delta;
  }

  return JSON.stringify({
    title: plan.title,
    description: plan.description,
    goal_type: plan.goal_type,
    schedule_impact: plan.schedule_impact,
    decision_trace: plan.decision_trace,
    this_week_preview: plan.this_week_preview,
    first_day_actions: plan.first_day_actions,
    milestones,
    generated_at: toIsoDateString(new Date()),
  });
}
