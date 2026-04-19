import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { Id } from "./_generated/dataModel";
import {
  getCurrentUserOrThrow,
  parseBudgetConfig,
  refreshBudgetSummary,
  serializeBudgetConfig,
} from "./lib/budgetSupport";

const budgetSelectionValidator = v.object({
  system_type: v.literal("budget"),
  mode: v.union(
    v.literal("savings_assistant"),
    v.literal("budget_tracker"),
    v.literal("budget_accountability"),
  ),
  partner_visibility: v.optional(v.union(v.literal("none"), v.literal("summary_only"))),
  review_frequency: v.optional(v.union(v.literal("weekly"), v.literal("none"))),
  config: v.object({
    currency_code: v.string(),
    monthly_income_cents: v.number(),
    monthly_savings_target_cents: v.optional(v.number()),
    cadence: v.literal("monthly"),
    categories: v.array(v.object({
      key: v.string(),
      label: v.string(),
      color: v.optional(v.string()),
      spending_limit_cents: v.optional(v.number()),
    })),
    partner_review_enabled: v.optional(v.boolean()),
    review_frequency: v.optional(v.union(v.literal("weekly"), v.literal("none"))),
  }),
  source: v.optional(v.union(v.literal("ai_recommended"), v.literal("manual_attach"))),
  source_reason: v.optional(v.string()),
});

async function ensureGoalOwner(ctx: any, goalId: Id<"goals">) {
  const user = await getCurrentUserOrThrow(ctx);
  const goal = await ctx.db.get(goalId);
  if (!goal || goal.user_id !== user._id) {
    throw new Error("Unauthorized");
  }
  return { user, goal };
}

export async function createSupportSystemsForGoal(ctx: any, args: {
  goalId: Id<"goals">;
  ownerUserId: Id<"users">;
  sourceSelections: Array<{
    system_type: "budget";
    mode: "savings_assistant" | "budget_tracker" | "budget_accountability";
    config: {
      currency_code: string;
      monthly_income_cents: number;
      monthly_savings_target_cents?: number;
      cadence: "monthly";
      categories: Array<{ key: string; label: string; color?: string; spending_limit_cents?: number }>;
      partner_review_enabled?: boolean;
      review_frequency?: "weekly" | "none";
    };
    source?: "ai_recommended" | "manual_attach";
    source_reason?: string;
  }>;
}) {
  const createdIds: Id<"goal_support_systems">[] = [];
  for (const selection of args.sourceSelections) {
    const systemId = await ctx.db.insert("goal_support_systems", {
      goal_id: args.goalId,
      owner_user_id: args.ownerUserId,
      system_type: "budget",
      mode: selection.mode,
      status: "active",
      partner_visibility: selection.mode === "budget_accountability" ? "summary_only" : "none",
      review_frequency: selection.mode === "budget_accountability" ? "weekly" : "none",
      config_json: serializeBudgetConfig({
        ...selection.config,
        partner_review_enabled: selection.mode === "budget_accountability",
        review_frequency: selection.mode === "budget_accountability" ? "weekly" : "none",
      }),
      source: selection.source ?? "manual_attach",
      source_reason: selection.source_reason,
      created_at: Date.now(),
      updated_at: Date.now(),
    });
    await refreshBudgetSummary(ctx, systemId);
    createdIds.push(systemId);
  }
  return createdIds;
}

export const listForGoal = query({
  args: { goal_id: v.id("goals") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const goal = await ctx.db.get(args.goal_id);
    if (!goal) throw new Error("Goal not found");

    const isOwner = goal.user_id === user._id;
    const isPartner = !isOwner && user.current_partner_id === goal.user_id;
    if (!isOwner && !isPartner) throw new Error("Unauthorized");

    const rows = await ctx.db
      .query("goal_support_systems")
      .withIndex("by_goal", (q: any) => q.eq("goal_id", args.goal_id))
      .collect();

    return rows.map((row: any) => {
      const config = parseBudgetConfig(row.config_json);
      const latestSummary = row.latest_summary_json ? JSON.parse(row.latest_summary_json) : null;
      const canViewFull = isOwner;
      return {
        id: String(row._id),
        goal_id: String(row.goal_id),
        owner_user_id: String(row.owner_user_id),
        system_type: row.system_type,
        mode: row.mode,
        status: row.status,
        partner_visibility: row.partner_visibility,
        review_frequency: row.review_frequency,
        config: canViewFull
          ? config
          : {
              currency_code: config.currency_code,
              cadence: config.cadence,
              partner_review_enabled: config.partner_review_enabled,
              review_frequency: config.review_frequency,
              categories: config.categories.map((category: any) => ({
                key: category.key,
                label: category.label,
                color: category.color,
              })),
            },
        latest_summary: latestSummary,
        source: row.source,
        source_reason: row.source_reason ?? null,
        created_at: row._creationTime,
        updated_at: row.updated_at,
        can_view_full: canViewFull,
      };
    });
  },
});

export const attachBudgetSystem = mutation({
  args: {
    goal_id: v.id("goals"),
    selection: budgetSelectionValidator,
  },
  handler: async (ctx, args) => {
    const { user } = await ensureGoalOwner(ctx, args.goal_id);
    const existing = await ctx.db
      .query("goal_support_systems")
      .withIndex("by_goal", (q: any) => q.eq("goal_id", args.goal_id))
      .collect();

    const duplicate = existing.find((row: any) => row.system_type === "budget" && row.status === "active");
    if (duplicate) {
      throw new Error("This goal already has an active budget system.");
    }

    const systemId = await ctx.db.insert("goal_support_systems", {
      goal_id: args.goal_id,
      owner_user_id: user._id,
      system_type: "budget",
      mode: args.selection.mode,
      status: "active",
      partner_visibility:
        args.selection.mode === "budget_accountability"
          ? args.selection.partner_visibility ?? "summary_only"
          : "none",
      review_frequency:
        args.selection.mode === "budget_accountability"
          ? args.selection.review_frequency ?? "weekly"
          : "none",
      config_json: serializeBudgetConfig({
        ...args.selection.config,
        partner_review_enabled: args.selection.mode === "budget_accountability",
        review_frequency:
          args.selection.mode === "budget_accountability"
            ? args.selection.review_frequency ?? "weekly"
            : "none",
      }),
      source: args.selection.source ?? "manual_attach",
      source_reason: args.selection.source_reason,
      created_at: Date.now(),
      updated_at: Date.now(),
    });

    await refreshBudgetSummary(ctx, systemId);
    return systemId;
  },
});

export const updateBudgetConfig = mutation({
  args: {
    system_id: v.id("goal_support_systems"),
    monthly_income_cents: v.optional(v.number()),
    monthly_savings_target_cents: v.optional(v.number()),
    categories: v.optional(v.array(v.object({
      key: v.string(),
      label: v.string(),
      color: v.optional(v.string()),
      spending_limit_cents: v.optional(v.number()),
    }))),
    partner_review_enabled: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { system, isOwner } = await (async () => {
      const user = await getCurrentUserOrThrow(ctx);
      const row = await ctx.db.get(args.system_id);
      if (!row || row.owner_user_id !== user._id) throw new Error("Unauthorized");
      return { system: row, isOwner: true };
    })();
    if (!isOwner) throw new Error("Unauthorized");

    const config = parseBudgetConfig(system.config_json);
    const nextConfig = {
      ...config,
      monthly_income_cents: args.monthly_income_cents ?? config.monthly_income_cents,
      monthly_savings_target_cents:
        args.monthly_savings_target_cents === undefined
          ? config.monthly_savings_target_cents
          : args.monthly_savings_target_cents,
      categories: args.categories ?? config.categories,
      partner_review_enabled:
        args.partner_review_enabled === undefined ? config.partner_review_enabled : args.partner_review_enabled,
      review_frequency:
        args.partner_review_enabled === true || system.mode === "budget_accountability"
          ? "weekly"
          : "none",
    } satisfies Parameters<typeof serializeBudgetConfig>[0];

    await ctx.db.patch(args.system_id, {
      config_json: serializeBudgetConfig(nextConfig),
      partner_visibility:
        nextConfig.partner_review_enabled || system.mode === "budget_accountability" ? "summary_only" : "none",
      review_frequency:
        nextConfig.partner_review_enabled || system.mode === "budget_accountability" ? "weekly" : "none",
      updated_at: Date.now(),
    });

    return await refreshBudgetSummary(ctx, args.system_id);
  },
});

export const archiveSystem = mutation({
  args: { system_id: v.id("goal_support_systems") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const row = await ctx.db.get(args.system_id);
    if (!row || row.owner_user_id !== user._id) throw new Error("Unauthorized");
    await ctx.db.patch(args.system_id, {
      status: "archived",
      updated_at: Date.now(),
    });
    return { ok: true };
  },
});

export const listPartnerBudgetCards = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUserOrThrow(ctx);
    if (!user.current_partner_id) return [];
    const rows = await ctx.db
      .query("goal_support_systems")
      .withIndex("by_owner_type", (q: any) => q.eq("owner_user_id", user.current_partner_id).eq("system_type", "budget"))
      .collect();

    const visibleRows = rows.filter((row: any) => row.status === "active" && row.partner_visibility === "summary_only");
    return await Promise.all(
      visibleRows.map(async (row: any) => {
        const goal = await ctx.db.get(row.goal_id as Id<"goals">);
        const latestSummary = row.latest_summary_json ? JSON.parse(row.latest_summary_json) : null;
        return {
          system_id: String(row._id),
          goal_id: String(row.goal_id),
          goal_name: goal?.name || "Goal",
          mode: row.mode,
          review_frequency: row.review_frequency,
          latest_summary: latestSummary,
        };
      }),
    );
  },
});


export const getPartnerVisibleBudgetSystems = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUserOrThrow(ctx);
    if (!user.current_partner_id) return [];

    const rows = await ctx.db
      .query("goal_support_systems")
      .withIndex("by_owner_status", (q: any) => q.eq("owner_user_id", user.current_partner_id).eq("status", "active"))
      .collect();

    return rows
      .filter((row: any) => row.partner_visibility === "summary_only")
      .map((row: any) => ({
        _id: String(row._id),
        goal_id: String(row.goal_id),
        mode: row.mode,
        latest_summary: row.latest_summary_json ? JSON.parse(row.latest_summary_json) : null,
      }));
  },
});
