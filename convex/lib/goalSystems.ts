import type { Doc, Id } from "../_generated/dataModel";
import { internal } from "../_generated/api";
import {
  type BudgetEntryRecord,
  type BudgetSummary,
  type BudgetSystemConfig,
  buildBudgetReviewPeriodKey,
  computeBudgetSummary,
} from "../../packages/domain/src/goalSystems";

export async function getCurrentUserOrThrow(ctx: any) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Unauthorized");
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

export async function getGoalOwnerOrThrow(ctx: any, goalId: Id<"goals">) {
  const user = await getCurrentUserOrThrow(ctx);
  const goal = await ctx.db.get(goalId);

  if (!goal) {
    throw new Error("Goal not found");
  }

  if (goal.user_id !== user._id) {
    throw new Error("Unauthorized");
  }

  return { user, goal };
}

export function parseJson<T>(value?: string | null, fallback?: T): T {
  if (!value) {
    return fallback as T;
  }
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback as T;
  }
}

export function serializeJson(value: unknown): string {
  return JSON.stringify(value);
}

export function parseBudgetConfig(system: Doc<"goal_support_systems">): BudgetSystemConfig {
  return parseJson<BudgetSystemConfig>(system.config_json, {
    currency_code: "USD",
    monthly_income_cents: 0,
    cadence: "monthly",
    categories: [],
    partner_review_enabled: false,
    review_frequency: "none",
  });
}

export function parseBudgetSummary(system: Doc<"goal_support_systems">): BudgetSummary | null {
  return parseJson<BudgetSummary | null>(system.latest_summary_json, null);
}

export function mapBudgetEntry(entry: Doc<"budget_entries">): BudgetEntryRecord {
  return {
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
    created_at: entry.created_at,
    updated_at: entry.updated_at,
  };
}

async function getLatestReviewForSystem(ctx: any, systemId: Id<"goal_support_systems">) {
  const pending = await ctx.db
    .query("goal_support_reviews")
    .withIndex("by_system_status", (q: any) => q.eq("system_id", systemId).eq("status", "pending"))
    .collect();
  const approved = await ctx.db
    .query("goal_support_reviews")
    .withIndex("by_system_status", (q: any) => q.eq("system_id", systemId).eq("status", "approved"))
    .collect();
  const flagged = await ctx.db
    .query("goal_support_reviews")
    .withIndex("by_system_status", (q: any) => q.eq("system_id", systemId).eq("status", "flagged"))
    .collect();

  return [...pending, ...approved, ...flagged]
    .sort((a, b) => b.updated_at - a.updated_at || b.created_at - a.created_at)[0] ?? null;
}

export async function refreshBudgetSystemSummary(
  ctx: any,
  systemId: Id<"goal_support_systems">,
): Promise<BudgetSummary> {
  const system = await ctx.db.get(systemId);
  if (!system || system.system_type !== "budget") {
    throw new Error("Budget system not found");
  }

  const entries = await ctx.db
    .query("budget_entries")
    .withIndex("by_system_date", (q: any) => q.eq("system_id", systemId))
    .collect();
  const latestReview = await getLatestReviewForSystem(ctx, systemId);
  const summary = computeBudgetSummary({
    systemId: String(systemId),
    mode: system.mode,
    config: parseBudgetConfig(system),
    entries: entries.map(mapBudgetEntry),
    reviewStatus: latestReview?.status ?? null,
    reviewComment: latestReview?.comment ?? null,
    needsFollowUp: latestReview?.status === "flagged",
  });

  await ctx.db.patch(systemId, {
    latest_summary_json: serializeJson(summary),
    updated_at: Date.now(),
  });

  return summary;
}

export async function ensureWeeklyBudgetReview(
  ctx: any,
  systemId: Id<"goal_support_systems">,
): Promise<Doc<"goal_support_reviews"> | null> {
  const system = await ctx.db.get(systemId);
  if (!system || system.system_type !== "budget") {
    return null;
  }
  if (system.mode !== "budget_accountability" || system.review_frequency !== "weekly") {
    return null;
  }

  const owner = await ctx.db.get(system.owner_user_id);
  const reviewerId = owner?.current_partner_id;
  if (!reviewerId) {
    return null;
  }

  const reviewPeriodKey = buildBudgetReviewPeriodKey(new Date());
  const existing = await ctx.db
    .query("goal_support_reviews")
    .withIndex("by_system_period", (q: any) =>
      q.eq("system_id", systemId).eq("review_period_key", reviewPeriodKey),
    )
    .unique();

  const summary = await refreshBudgetSystemSummary(ctx, systemId);

  if (existing) {
    await ctx.db.patch(existing._id, {
      snapshot_json: serializeJson(summary),
      reviewer_user_id: reviewerId,
      updated_at: Date.now(),
    });
    return await ctx.db.get(existing._id);
  }

  const reviewId = await ctx.db.insert("goal_support_reviews", {
    system_id: systemId,
    review_period_key: reviewPeriodKey,
    snapshot_json: serializeJson(summary),
    status: "pending",
    reviewer_user_id: reviewerId,
    comment: undefined,
    created_at: Date.now(),
    updated_at: Date.now(),
  });

  await ctx.scheduler.runAfter(0, (internal as any).notifications.dispatchEvent, {
    eventType: "budget_review_requested",
    recipientUserId: reviewerId,
    actorUserId: system.owner_user_id,
    context: JSON.stringify({
      systemId: String(systemId),
      goalId: String(system.goal_id),
      reviewId: String(reviewId),
      reviewPeriodKey,
    }),
  });

  return await ctx.db.get(reviewId);
}
