import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import {
  getCurrentUserOrThrow,
  parseJson,
  refreshBudgetSystemSummary,
  serializeJson,
} from "./lib/goalSystems";

export const listPartnerPending = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const rows = await ctx.db
      .query("goal_support_reviews")
      .withIndex("by_reviewer_status", (q: any) => q.eq("reviewer_user_id", user._id).eq("status", "pending"))
      .collect();

    const limit = Math.max(1, Math.min(args.limit ?? 20, 50));
    const enriched = [];
    for (const row of rows.sort((a, b) => b.updated_at - a.updated_at || b.created_at - a.created_at).slice(0, limit)) {
      const system = await ctx.db.get(row.system_id);
      if (!system || system.partner_visibility !== "summary_only") {
        continue;
      }
      const goal = await ctx.db.get(system.goal_id);
      enriched.push({
        id: String(row._id),
        system_id: String(row.system_id),
        review_period_key: row.review_period_key,
        status: row.status,
        comment: row.comment ?? null,
        created_at: row.created_at,
        updated_at: row.updated_at,
        goal_name: goal?.name ?? "Budget accountability",
        owner_user_id: String(system.owner_user_id),
        snapshot: parseJson(row.snapshot_json, null),
      });
    }

    return enriched;
  },
});

export const listForSystem = query({
  args: {
    system_id: v.id("goal_support_systems"),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const system = await ctx.db.get(args.system_id);
    if (!system || system.owner_user_id !== user._id) {
      throw new Error("Unauthorized");
    }

    const pending = await ctx.db
      .query("goal_support_reviews")
      .withIndex("by_system_status", (q: any) => q.eq("system_id", args.system_id).eq("status", "pending"))
      .collect();
    const approved = await ctx.db
      .query("goal_support_reviews")
      .withIndex("by_system_status", (q: any) => q.eq("system_id", args.system_id).eq("status", "approved"))
      .collect();
    const flagged = await ctx.db
      .query("goal_support_reviews")
      .withIndex("by_system_status", (q: any) => q.eq("system_id", args.system_id).eq("status", "flagged"))
      .collect();

    return [...pending, ...approved, ...flagged]
      .sort((a, b) => b.updated_at - a.updated_at || b.created_at - a.created_at)
      .map((row) => ({
        id: String(row._id),
        review_period_key: row.review_period_key,
        status: row.status,
        comment: row.comment ?? null,
        snapshot: parseJson(row.snapshot_json, null),
        created_at: row.created_at,
        updated_at: row.updated_at,
      }));
  },
});

export const reviewBudgetSummary = mutation({
  args: {
    review_id: v.id("goal_support_reviews"),
    decision: v.union(v.literal("approved"), v.literal("flagged")),
    comment: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const reviewer = await getCurrentUserOrThrow(ctx);
    const review = await ctx.db.get(args.review_id);
    if (!review) {
      throw new Error("Review not found");
    }
    if (review.reviewer_user_id !== reviewer._id) {
      throw new Error("Unauthorized");
    }

    await ctx.db.patch(args.review_id, {
      status: args.decision,
      comment: args.comment,
      updated_at: Date.now(),
    });

    const system = await ctx.db.get(review.system_id);
    if (system) {
      const summary = await refreshBudgetSystemSummary(ctx, review.system_id);
      await ctx.db.patch(args.review_id, {
        snapshot_json: serializeJson(summary),
        updated_at: Date.now(),
      });
      await ctx.scheduler.runAfter(0, (internal as any).notifications.dispatchEvent, {
        eventType: args.decision === "approved" ? "budget_review_approved" : "budget_review_flagged",
        recipientUserId: system.owner_user_id,
        actorUserId: reviewer._id,
        context: JSON.stringify({
          reviewId: String(args.review_id),
          goalId: String(system.goal_id),
          systemId: String(system._id),
          comment: args.comment,
        }),
      });
    }

    return { ok: true };
  },
});

