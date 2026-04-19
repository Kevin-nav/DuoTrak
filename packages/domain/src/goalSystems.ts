import type {
  BudgetCategory,
  BudgetSystemConfig,
  BudgetSystemMode,
  GoalSupportSystemSelection,
  PartnerVisibility,
  SupportSystemRecommendation,
  SupportSystemType,
} from "../../contracts/src/supportSystems";

export type {
  BudgetCategory,
  BudgetSystemConfig,
  BudgetSystemMode,
  GoalSupportSystemSelection,
  PartnerVisibility,
  SupportSystemRecommendation,
  SupportSystemType,
};

export const DEFAULT_BUDGET_CATEGORIES: BudgetCategory[] = [
  { key: "housing", label: "Housing", color: "#8C6A5D" },
  { key: "food", label: "Food", color: "#D97757" },
  { key: "transport", label: "Transport", color: "#3D6B7D" },
  { key: "utilities", label: "Utilities", color: "#D4A373" },
  { key: "debt", label: "Debt", color: "#B45309" },
  { key: "savings", label: "Savings", color: "#4D7C0F" },
  { key: "personal", label: "Personal", color: "#7C3AED" },
  { key: "fun", label: "Fun", color: "#DB2777" },
  { key: "misc", label: "Misc", color: "#6B7280" },
];

export type GoalSupportSystemStatus = "active" | "paused" | "archived";
export type SupportReviewStatus = "pending" | "approved" | "flagged";
export type BudgetEntryKind = "income" | "expense" | "savings_transfer";

export type GoalSupportSystemRecord = {
  id: string;
  goal_id: string;
  owner_user_id: string;
  system_type: "budget";
  mode: BudgetSystemMode;
  status: GoalSupportSystemStatus;
  partner_visibility: PartnerVisibility;
  review_frequency: "weekly" | "none";
  config: BudgetSystemConfig;
  latest_summary?: BudgetSummary | null;
  source: "ai_recommended" | "manual_attach";
  source_reason?: string | null;
  created_at: number;
  updated_at: number;
};

export type BudgetEntryRecord = {
  id: string;
  system_id: string;
  entry_kind: BudgetEntryKind;
  amount_cents: number;
  currency_code: string;
  category_key?: string | null;
  merchant?: string | null;
  note?: string | null;
  entry_date: string;
  created_by: string;
  created_at: number;
  updated_at: number;
};

export type BudgetCategorySummary = {
  category_key: string;
  label: string;
  color?: string;
  spent_cents: number;
  remaining_cents: number | null;
  percent_spent: number;
  entry_count: number;
};

export type BudgetDailyTrendPoint = {
  day_key: string;
  expenses_cents: number;
  income_cents: number;
  savings_transfer_cents: number;
};

export type BudgetSummary = {
  system_id: string;
  mode: BudgetSystemMode;
  currency_code: string;
  total_income_cents: number;
  total_expenses_cents: number;
  total_savings_transfers_cents: number;
  remaining_spendable_cents: number;
  left_to_hit_savings_target_cents: number | null;
  monthly_savings_target_cents: number | null;
  category_breakdown: BudgetCategorySummary[];
  daily_spend_trend: BudgetDailyTrendPoint[];
  recent_entries: BudgetEntryRecord[];
  period_label: string;
  review_status?: SupportReviewStatus | null;
  needs_follow_up?: boolean;
  review_comment?: string | null;
};

export type GoalSupportReviewRecord = {
  id: string;
  system_id: string;
  review_period_key: string;
  snapshot: BudgetSummary;
  status: SupportReviewStatus;
  reviewer_user_id?: string | null;
  comment?: string | null;
  created_at: number;
  updated_at: number;
};

export type SupportSystemRegistryEntry = {
  type: SupportSystemType;
  active: boolean;
  label: string;
  description: string;
  supportedGoalArchetypes: string[];
  supportedModes: string[];
  aiPromptHints: string[];
  reviewCapability: "none" | "summary_review";
  uiRendererKey: string;
};

export const goalSupportSystemRegistry: Record<SupportSystemType, SupportSystemRegistryEntry> = {
  budget: {
    type: "budget",
    active: true,
    label: "Budget",
    description: "Track income, spending, savings transfers, and optional partner summary reviews.",
    supportedGoalArchetypes: ["savings", "general"],
    supportedModes: ["savings_assistant", "budget_tracker", "budget_accountability"],
    aiPromptHints: [
      "Recommend for savings and money-target goals.",
      "Recommend accountability mode when partner support is requested.",
      "Recommend tracker mode for standalone budgeting goals.",
    ],
    reviewCapability: "summary_review",
    uiRendererKey: "budget-dashboard",
  },
  study_tracker: {
    type: "study_tracker",
    active: false,
    label: "Study Tracker",
    description: "Future support system for planning study sessions, streaks, and review loops.",
    supportedGoalArchetypes: ["general"],
    supportedModes: ["focus_sessions", "curriculum_review"],
    aiPromptHints: ["Reserved for future study-oriented goals."],
    reviewCapability: "summary_review",
    uiRendererKey: "study-tracker",
  },
};

export const activeGoalSupportSystems = Object.values(goalSupportSystemRegistry).filter(
  (entry) => entry.active,
);

export type SupportSystemRecommendationInput = {
  goalText: string;
  goalArchetype?: string | null;
  accountabilityType?: string | null;
  hasPartner?: boolean;
  selectedTemplateTitle?: string | null;
};

export function getDefaultBudgetSystemConfig(mode: BudgetSystemMode): BudgetSystemConfig {
  const partnerReviewEnabled = mode === "budget_accountability";
  return {
    currency_code: "USD",
    monthly_income_cents: 0,
    monthly_savings_target_cents: mode === "savings_assistant" ? 0 : undefined,
    cadence: "monthly",
    categories: DEFAULT_BUDGET_CATEGORIES,
    partner_review_enabled: partnerReviewEnabled,
    review_frequency: partnerReviewEnabled ? "weekly" : "none",
  };
}

export function buildBudgetSelection(
  mode: BudgetSystemMode,
  overrides?: Partial<BudgetSystemConfig>,
): GoalSupportSystemSelection {
  return {
    system_type: "budget",
    mode,
    partner_visibility: mode === "budget_accountability" ? "summary_only" : "none",
    review_frequency: mode === "budget_accountability" ? "weekly" : "none",
    config: {
      ...getDefaultBudgetSystemConfig(mode),
      ...overrides,
      categories: overrides?.categories ?? DEFAULT_BUDGET_CATEGORIES,
    },
    source: "manual_attach",
  };
}

export function findBudgetRecommendation(
  recommendations?: SupportSystemRecommendation[] | null,
): SupportSystemRecommendation | null {
  return recommendations?.find((item) => item.system_type === "budget") ?? null;
}

function normalizeText(value?: string | null): string {
  return String(value || "").trim().toLowerCase();
}

function includesAny(text: string, patterns: string[]): boolean {
  return patterns.some((pattern) => text.includes(pattern));
}

export function deriveSupportSystemRecommendations(
  input: SupportSystemRecommendationInput,
): SupportSystemRecommendation[] {
  const goalText = normalizeText(
    [input.goalText, input.selectedTemplateTitle, input.goalArchetype].filter(Boolean).join(" "),
  );
  const accountabilityType = normalizeText(input.accountabilityType);
  const hasPartner = !!input.hasPartner;

  const savingsGoal = includesAny(goalText, [
    "save",
    "saving",
    "savings",
    "emergency fund",
    "down payment",
    "pay off",
    "debt",
    "budget",
    "money",
    "finance",
    "financial",
    "vacation fund",
  ]) || input.goalArchetype === "savings";

  const budgetingGoal = includesAny(goalText, [
    "budget",
    "spend less",
    "expenses",
    "cash flow",
    "money management",
    "cut spending",
  ]);

  const wantsStrongerAccountability =
    accountabilityType === "time_bound_action" ||
    includesAny(goalText, ["accountability", "stay on track", "keep me honest"]);

  if (savingsGoal && hasPartner && wantsStrongerAccountability) {
    return [{
      system_type: "budget",
      recommended_mode: "budget_accountability",
      reason: "A weekly budget summary gives your partner visibility without exposing every transaction.",
      confidence: 0.9,
      requires_partner: true,
    }];
  }

  if (savingsGoal) {
    return [{
      system_type: "budget",
      recommended_mode: "savings_assistant",
      reason: "This goal depends on protecting leftover cash flow and tracking transfers into savings.",
      confidence: 0.94,
      requires_partner: false,
    }];
  }

  if (budgetingGoal) {
    return [{
      system_type: "budget",
      recommended_mode: hasPartner && wantsStrongerAccountability ? "budget_accountability" : "budget_tracker",
      reason: hasPartner && wantsStrongerAccountability
        ? "A shared summary review adds accountability while keeping day-to-day finance details private."
        : "A budget tracker gives this goal a dedicated place for income, categories, and spending trends.",
      confidence: hasPartner && wantsStrongerAccountability ? 0.84 : 0.81,
      requires_partner: hasPartner && wantsStrongerAccountability,
    }];
  }

  return [];
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function endOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
}

function monthDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Number(value.toFixed(1))));
}

function parseEntryDate(entryDate: string): Date {
  const parsed = new Date(entryDate);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function buildBudgetReviewPeriodKey(now: Date = new Date()): string {
  const utcDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = utcDate.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  utcDate.setUTCDate(utcDate.getUTCDate() + diff);
  return utcDate.toISOString().slice(0, 10);
}

export function computeBudgetSummary({
  systemId,
  mode,
  config,
  entries,
  reviewStatus,
  reviewComment,
  needsFollowUp,
  now = new Date(),
  recentEntryLimit = 8,
}: {
  systemId: string;
  mode: BudgetSystemMode;
  config: BudgetSystemConfig;
  entries: BudgetEntryRecord[];
  reviewStatus?: SupportReviewStatus | null;
  reviewComment?: string | null;
  needsFollowUp?: boolean;
  now?: Date;
  recentEntryLimit?: number;
}): BudgetSummary {
  const monthStart = startOfMonth(now);
  const monthEnd = endOfMonth(now);
  const monthlyEntries = entries
    .filter((entry) => {
      const entryDate = parseEntryDate(entry.entry_date);
      return entryDate >= monthStart && entryDate <= monthEnd;
    })
    .sort((a, b) => b.entry_date.localeCompare(a.entry_date) || b.created_at - a.created_at);

  const total_income_cents = config.monthly_income_cents + monthlyEntries
    .filter((entry) => entry.entry_kind === "income")
    .reduce((sum, entry) => sum + entry.amount_cents, 0);
  const total_expenses_cents = monthlyEntries
    .filter((entry) => entry.entry_kind === "expense")
    .reduce((sum, entry) => sum + entry.amount_cents, 0);
  const total_savings_transfers_cents = monthlyEntries
    .filter((entry) => entry.entry_kind === "savings_transfer")
    .reduce((sum, entry) => sum + entry.amount_cents, 0);

  const categories = config.categories.length > 0 ? config.categories : DEFAULT_BUDGET_CATEGORIES;
  const categoryBreakdown = categories.map((category) => {
    const spent_cents = monthlyEntries
      .filter((entry) => entry.entry_kind === "expense" && entry.category_key === category.key)
      .reduce((sum, entry) => sum + entry.amount_cents, 0);
    const remaining_cents =
      typeof category.spending_limit_cents === "number"
        ? Math.max(category.spending_limit_cents - spent_cents, 0)
        : null;
    return {
      category_key: category.key,
      label: category.label,
      color: category.color,
      spent_cents,
      remaining_cents,
      percent_spent: total_expenses_cents > 0 ? clampPercent((spent_cents / total_expenses_cents) * 100) : 0,
      entry_count: monthlyEntries.filter(
        (entry) => entry.entry_kind === "expense" && entry.category_key === category.key,
      ).length,
    };
  }).sort((a, b) => b.spent_cents - a.spent_cents);

  const dailyBuckets = new Map<string, BudgetDailyTrendPoint>();
  for (const entry of monthlyEntries) {
    const day_key = monthDayKey(parseEntryDate(entry.entry_date));
    const current = dailyBuckets.get(day_key) || {
      day_key,
      expenses_cents: 0,
      income_cents: 0,
      savings_transfer_cents: 0,
    };
    if (entry.entry_kind === "expense") current.expenses_cents += entry.amount_cents;
    if (entry.entry_kind === "income") current.income_cents += entry.amount_cents;
    if (entry.entry_kind === "savings_transfer") current.savings_transfer_cents += entry.amount_cents;
    dailyBuckets.set(day_key, current);
  }

  const remaining_spendable_cents = total_income_cents - total_expenses_cents - total_savings_transfers_cents;
  const monthly_savings_target_cents =
    mode === "savings_assistant" ? config.monthly_savings_target_cents ?? 0 : null;
  const left_to_hit_savings_target_cents =
    monthly_savings_target_cents === null
      ? null
      : Math.max(monthly_savings_target_cents - total_savings_transfers_cents, 0);

  return {
    system_id: systemId,
    mode,
    currency_code: config.currency_code || "USD",
    total_income_cents,
    total_expenses_cents,
    total_savings_transfers_cents,
    remaining_spendable_cents,
    left_to_hit_savings_target_cents,
    monthly_savings_target_cents,
    category_breakdown: categoryBreakdown,
    daily_spend_trend: [...dailyBuckets.values()].sort((a, b) => a.day_key.localeCompare(b.day_key)),
    recent_entries: monthlyEntries.slice(0, recentEntryLimit),
    period_label: now.toLocaleString("en-US", { month: "long", year: "numeric" }),
    review_status: reviewStatus ?? null,
    needs_follow_up: !!needsFollowUp,
    review_comment: reviewComment ?? null,
  };
}


export function recommendSupportSystems(input: {
  goalText: string;
  goalArchetype?: string | null;
  accountabilityType?: string | null;
  hasPartner?: boolean;
  templateTitle?: string | null;
}): SupportSystemRecommendation[] {
  const haystack = `${input.goalText} ${input.goalArchetype ?? ""} ${input.templateTitle ?? ""}`.toLowerCase();
  const mentionsFinance =
    haystack.includes("save") ||
    haystack.includes("savings") ||
    haystack.includes("money") ||
    haystack.includes("budget") ||
    haystack.includes("debt") ||
    haystack.includes("pay off");

  if (!mentionsFinance) {
    return [];
  }

  if (
    input.hasPartner &&
    (haystack.includes("accountability") || String(input.accountabilityType || "").includes("time"))
  ) {
    return [{
      system_type: "budget",
      recommended_mode: "budget_accountability",
      reason: "This goal depends on money decisions, and weekly summary reviews can add accountability without sharing every entry.",
      confidence: 0.9,
      requires_partner: true,
    }];
  }

  if (haystack.includes("budget")) {
    return [{
      system_type: "budget",
      recommended_mode: "budget_tracker",
      reason: "A budgeting workspace will help you organize categories and track spending tied to this goal.",
      confidence: 0.82,
      requires_partner: false,
    }];
  }

  return [{
    system_type: "budget",
    recommended_mode: "savings_assistant",
    reason: "This goal looks savings-focused, so tracking income, expenses, and transfers will keep the leftover-to-save number visible.",
    confidence: 0.88,
    requires_partner: false,
  }];
}

export function buildBudgetSelectionFromRecommendation(
  recommendation: SupportSystemRecommendation,
): GoalSupportSystemSelection {
  return {
    system_type: "budget",
    mode: recommendation.recommended_mode,
    partner_visibility:
      recommendation.recommended_mode === "budget_accountability" ? "summary_only" : "none",
    review_frequency:
      recommendation.recommended_mode === "budget_accountability" ? "weekly" : "none",
    config: getDefaultBudgetSystemConfig(recommendation.recommended_mode),
    source: "ai_recommended",
    source_reason: recommendation.reason,
  };
}
