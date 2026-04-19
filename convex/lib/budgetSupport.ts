import { Id } from "../_generated/dataModel";

type BudgetMode = "savings_assistant" | "budget_tracker" | "budget_accountability";
type PartnerVisibility = "none" | "summary_only";
type ReviewStatus = "pending" | "approved" | "flagged";
type ReviewFrequency = "weekly" | "none";

type BudgetCategory = {
  key: string;
  label: string;
  color?: string;
  spending_limit_cents?: number;
};

type BudgetConfig = {
  currency_code: string;
  monthly_income_cents: number;
  monthly_savings_target_cents?: number;
  cadence: "monthly";
  categories: BudgetCategory[];
  partner_review_enabled?: boolean;
  review_frequency?: ReviewFrequency;
};

type GoalSupportSystemDoc = {
  _id: Id<"goal_support_systems">;
  goal_id: Id<"goals">;
  owner_user_id: Id<"users">;
  system_type: "budget";
  mode: BudgetMode;
  status: "active" | "paused" | "archived";
  partner_visibility: PartnerVisibility;
  review_frequency: ReviewFrequency;
  config_json: string;
  latest_summary_json?: string;
  source: "ai_recommended" | "manual_attach";
  source_reason?: string;
  _creationTime: number;
  updated_at: number;
};

type BudgetEntryDoc = {
  _id: Id<"budget_entries">;
  system_id: Id<"goal_support_systems">;
  entry_kind: "income" | "expense" | "savings_transfer";
  amount_cents: number;
  currency_code: string;
  category_key?: string;
  merchant?: string;
  note?: string;
  entry_date: string;
  created_by: Id<"users">;
  _creationTime: number;
  updated_at: number;
};

const DEFAULT_CATEGORIES: BudgetCategory[] = [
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

export function getMonthKey(date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function getWeekKey(timestamp = Date.now()): string {
  const date = new Date(timestamp);
  const utcDate = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((utcDate.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${utcDate.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function parseBudgetConfig(configJson: string): BudgetConfig {
  try {
    const parsed = JSON.parse(configJson);
    const categories = Array.isArray(parsed?.categories) && parsed.categories.length
      ? parsed.categories
      : DEFAULT_CATEGORIES;
    return {
      currency_code: typeof parsed?.currency_code === "string" ? parsed.currency_code : "USD",
      monthly_income_cents: typeof parsed?.monthly_income_cents === "number" ? parsed.monthly_income_cents : 0,
      monthly_savings_target_cents:
        typeof parsed?.monthly_savings_target_cents === "number" ? parsed.monthly_savings_target_cents : undefined,
      cadence: "monthly",
      categories,
      partner_review_enabled: !!parsed?.partner_review_enabled,
      review_frequency: parsed?.review_frequency === "weekly" ? "weekly" : "none",
    };
  } catch {
    return {
      currency_code: "USD",
      monthly_income_cents: 0,
      monthly_savings_target_cents: undefined,
      cadence: "monthly",
      categories: DEFAULT_CATEGORIES,
      partner_review_enabled: false,
      review_frequency: "none",
    };
  }
}

export function serializeBudgetConfig(config: BudgetConfig): string {
  return JSON.stringify({
    ...config,
    categories: Array.isArray(config.categories) && config.categories.length ? config.categories : DEFAULT_CATEGORIES,
    cadence: "monthly",
  });
}

export async function getCurrentUserOrThrow(ctx: any) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Unauthenticated");
  }
  const user = await ctx.db
    .query("users")
    .withIndex("by_firebase_uid", (q: any) => q.eq("firebase_uid", identity.subject))
    .unique();
  if (!user) {
    throw new Error("User not found");
  }
  return user;
}

export async function getBudgetSystemForUser(ctx: any, systemId: Id<"goal_support_systems">) {
  const user = await getCurrentUserOrThrow(ctx);
  const system = await ctx.db.get(systemId);
  if (!system || system.system_type !== "budget") {
    throw new Error("Support system not found");
  }

  const isOwner = system.owner_user_id === user._id;
  const isPartner =
    !isOwner &&
    system.partner_visibility === "summary_only" &&
    !!user.current_partner_id &&
    user.current_partner_id === system.owner_user_id;

  if (!isOwner && !isPartner) {
    throw new Error("Unauthorized");
  }

  return { user, system: system as GoalSupportSystemDoc, isOwner, isPartner };
}

export async function listBudgetEntries(ctx: any, systemId: Id<"goal_support_systems">) {
  return (await ctx.db
    .query("budget_entries")
    .withIndex("by_system_updated", (q: any) => q.eq("system_id", systemId))
    .order("desc")
    .collect()) as BudgetEntryDoc[];
}

function formatCurrencyLabel(cents: number): number {
  return cents;
}

export function computeBudgetSummary(params: {
  system: GoalSupportSystemDoc;
  entries: BudgetEntryDoc[];
  review?: { status: ReviewStatus; comment?: string | null } | null;
}) {
  const { system, entries, review } = params;
  const config = parseBudgetConfig(system.config_json);
  const categoryMap = new Map(
    (config.categories.length ? config.categories : DEFAULT_CATEGORIES).map((category) => [category.key, category]),
  );

  const currentMonthKey = getMonthKey();
  const monthEntries = entries.filter((entry) => String(entry.entry_date || "").startsWith(currentMonthKey));
  const totalIncomeCents =
    monthEntries
      .filter((entry) => entry.entry_kind === "income")
      .reduce((sum, entry) => sum + entry.amount_cents, 0) + (config.monthly_income_cents || 0);
  const totalExpensesCents = monthEntries
    .filter((entry) => entry.entry_kind === "expense")
    .reduce((sum, entry) => sum + entry.amount_cents, 0);
  const totalSavingsTransfersCents = monthEntries
    .filter((entry) => entry.entry_kind === "savings_transfer")
    .reduce((sum, entry) => sum + entry.amount_cents, 0);

  const totalsByCategory = new Map<string, { spent_cents: number; entry_count: number }>();
  for (const entry of monthEntries.filter((item) => item.entry_kind === "expense")) {
    const key = entry.category_key || "uncategorized";
    const existing = totalsByCategory.get(key) || { spent_cents: 0, entry_count: 0 };
    existing.spent_cents += entry.amount_cents;
    existing.entry_count += 1;
    totalsByCategory.set(key, existing);
  }

  const categoryBreakdown = [...new Set([...categoryMap.keys(), ...totalsByCategory.keys()])].map((key) => {
    const category = categoryMap.get(key) || { key, label: key === "uncategorized" ? "Uncategorized" : key };
    const spent = totalsByCategory.get(key)?.spent_cents || 0;
    const budgeted = category.spending_limit_cents;
    return {
      category_key: key,
      label: category.label,
      color: category.color,
      spent_cents: spent,
      remaining_cents: typeof budgeted === "number" ? budgeted - spent : null,
      percent_spent:
        totalExpensesCents > 0 ? Math.round((spent / totalExpensesCents) * 100) : 0,
      entry_count: totalsByCategory.get(key)?.entry_count || 0,
    };
  });

  const dailyTrendMap = new Map<string, { income_cents: number; expenses_cents: number; savings_transfer_cents: number }>();
  for (const entry of monthEntries) {
    const key = entry.entry_date;
    const bucket = dailyTrendMap.get(key) || { income_cents: 0, expenses_cents: 0, savings_transfer_cents: 0 };
    if (entry.entry_kind === "income") bucket.income_cents += entry.amount_cents;
    if (entry.entry_kind === "expense") bucket.expenses_cents += entry.amount_cents;
    if (entry.entry_kind === "savings_transfer") bucket.savings_transfer_cents += entry.amount_cents;
    dailyTrendMap.set(key, bucket);
  }

  const dailySpendTrend = [...dailyTrendMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([day_key, values]) => ({ day_key, ...values }));

  const remainingSpendableCents = totalIncomeCents - totalExpensesCents - totalSavingsTransfersCents;
  const monthlySavingsTargetCents =
    system.mode === "savings_assistant" ? config.monthly_savings_target_cents ?? 0 : null;
  const leftToHitSavingsTargetCents =
    typeof monthlySavingsTargetCents === "number"
      ? Math.max(0, monthlySavingsTargetCents - totalSavingsTransfersCents)
      : null;

  return {
    system_id: String(system._id),
    mode: system.mode,
    currency_code: config.currency_code,
    total_income_cents: formatCurrencyLabel(totalIncomeCents),
    total_expenses_cents: formatCurrencyLabel(totalExpensesCents),
    total_savings_transfers_cents: formatCurrencyLabel(totalSavingsTransfersCents),
    remaining_spendable_cents: formatCurrencyLabel(remainingSpendableCents),
    left_to_hit_savings_target_cents: leftToHitSavingsTargetCents,
    monthly_savings_target_cents: monthlySavingsTargetCents,
    category_breakdown: categoryBreakdown,
    daily_spend_trend: dailySpendTrend,
    recent_entries: entries.slice(0, 12).map((entry) => ({
      id: String(entry._id),
      system_id: String(entry.system_id),
      entry_kind: entry.entry_kind,
      amount_cents: entry.amount_cents,
      currency_code: entry.currency_code,
      category_key: entry.category_key ?? null,
      merchant: entry.merchant ?? null,
      note: entry.note ?? null,
      entry_date: entry.entry_date,
      created_by: String(entry.created_by),
      created_at: entry._creationTime,
      updated_at: entry.updated_at,
    })),
    period_label: currentMonthKey,
    review_status: review?.status ?? null,
    needs_follow_up: review?.status === "flagged",
    review_comment: review?.comment ?? null,
  };
}

export async function refreshBudgetSummary(ctx: any, systemId: Id<"goal_support_systems">) {
  const system = (await ctx.db.get(systemId)) as GoalSupportSystemDoc | null;
  if (!system || system.system_type !== "budget") {
    return null;
  }

  const entries = await listBudgetEntries(ctx, systemId);
  const currentWeekKey = getWeekKey();
  const existingReview = await ctx.db
    .query("goal_support_reviews")
    .withIndex("by_system_period", (q: any) => q.eq("system_id", systemId).eq("review_period_key", currentWeekKey))
    .unique();

  const summary = computeBudgetSummary({
    system,
    entries,
    review: existingReview
      ? { status: existingReview.status, comment: existingReview.comment ?? null }
      : null,
  });

  await ctx.db.patch(systemId, {
    latest_summary_json: JSON.stringify(summary),
    updated_at: Date.now(),
  });

  if (system.mode === "budget_accountability" && system.review_frequency === "weekly") {
    const owner = await ctx.db.get(system.owner_user_id);
    const reviewerId = owner?.current_partner_id;
    if (reviewerId) {
      if (existingReview) {
        await ctx.db.patch(existingReview._id, {
          snapshot_json: JSON.stringify(summary),
          reviewer_user_id: reviewerId,
          updated_at: Date.now(),
        });
      } else {
        await ctx.db.insert("goal_support_reviews", {
          system_id: systemId,
          review_period_key: currentWeekKey,
          snapshot_json: JSON.stringify(summary),
          status: "pending",
          reviewer_user_id: reviewerId,
          created_at: Date.now(),
          updated_at: Date.now(),
        });
        const goal = await ctx.db.get(system.goal_id);
        await ctx.db.insert("notifications", {
          user_id: reviewerId,
          type: "budget_review_requested",
          category: "system",
          title: "Budget review ready",
          message: `${goal?.name || "A goal"} has a weekly budget summary ready for review.`,
          priority: "medium",
          actionable: true,
          related_entity_type: "goal_support_review",
          related_entity_id: String(systemId),
          metadata_json: JSON.stringify({
            system_id: String(systemId),
            goal_id: String(system.goal_id),
            review_period_key: currentWeekKey,
          }),
          created_at: Date.now(),
          updated_at: Date.now(),
        });
      }
    }
  }

  return summary;
}
