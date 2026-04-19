import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import {
  getBudgetSystemForUser,
  getCurrentUserOrThrow,
  listBudgetEntries,
  refreshBudgetSummary,
} from "./lib/budgetSupport";

export const getDashboard = query({
  args: { system_id: v.id("goal_support_systems") },
  handler: async (ctx, args) => {
    const { system, isOwner } = await getBudgetSystemForUser(ctx, args.system_id);
    const entries = await listBudgetEntries(ctx, args.system_id);
    const review = await ctx.db
      .query("goal_support_reviews")
      .withIndex("by_system_status", (q: any) => q.eq("system_id", args.system_id).eq("status", "pending"))
      .first();
    const summary = system.latest_summary_json ? JSON.parse(system.latest_summary_json) : null;
    return {
      system_id: String(system._id),
      mode: system.mode,
      status: system.status,
      partner_visibility: system.partner_visibility,
      review_frequency: system.review_frequency,
      summary,
      entries: isOwner
        ? entries.map((entry: any) => ({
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
          }))
        : [],
      review_status: review ? review.status : null,
    };
  },
});

export const addEntry = mutation({
  args: {
    system_id: v.id("goal_support_systems"),
    entry_kind: v.union(v.literal("income"), v.literal("expense"), v.literal("savings_transfer")),
    amount_cents: v.number(),
    currency_code: v.string(),
    category_key: v.optional(v.string()),
    merchant: v.optional(v.string()),
    note: v.optional(v.string()),
    entry_date: v.string(),
  },
  handler: async (ctx, args) => {
    const { user, isOwner } = await getBudgetSystemForUser(ctx, args.system_id);
    if (!isOwner) throw new Error("Unauthorized");

    const entryId = await ctx.db.insert("budget_entries", {
      system_id: args.system_id,
      entry_kind: args.entry_kind,
      amount_cents: args.amount_cents,
      currency_code: args.currency_code,
      category_key: args.category_key,
      merchant: args.merchant,
      note: args.note,
      entry_date: args.entry_date,
      created_by: user._id,
      created_at: Date.now(),
      updated_at: Date.now(),
    });

    await refreshBudgetSummary(ctx, args.system_id);
    return entryId;
  },
});

export const updateEntry = mutation({
  args: {
    entry_id: v.id("budget_entries"),
    amount_cents: v.optional(v.number()),
    currency_code: v.optional(v.string()),
    category_key: v.optional(v.string()),
    merchant: v.optional(v.string()),
    note: v.optional(v.string()),
    entry_date: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const entry = await ctx.db.get(args.entry_id);
    if (!entry) throw new Error("Entry not found");
    const { isOwner } = await getBudgetSystemForUser(ctx, entry.system_id);
    if (!isOwner) throw new Error("Unauthorized");

    await ctx.db.patch(args.entry_id, {
      amount_cents: args.amount_cents ?? entry.amount_cents,
      currency_code: args.currency_code ?? entry.currency_code,
      category_key: args.category_key ?? entry.category_key,
      merchant: args.merchant ?? entry.merchant,
      note: args.note ?? entry.note,
      entry_date: args.entry_date ?? entry.entry_date,
      updated_at: Date.now(),
    });

    await refreshBudgetSummary(ctx, entry.system_id);
    return { ok: true };
  },
});

export const removeEntry = mutation({
  args: { entry_id: v.id("budget_entries") },
  handler: async (ctx, args) => {
    const entry = await ctx.db.get(args.entry_id);
    if (!entry) throw new Error("Entry not found");
    const { isOwner } = await getBudgetSystemForUser(ctx, entry.system_id);
    if (!isOwner) throw new Error("Unauthorized");
    await ctx.db.delete(args.entry_id);
    await refreshBudgetSummary(ctx, entry.system_id);
    return { ok: true };
  },
});


export const getGoalBudgetDashboard = query({
  args: { goal_id: v.id("goals") },
  handler: async (ctx, args) => {
    const user = await getCurrentUserOrThrow(ctx);
    const goal = await ctx.db.get(args.goal_id);
    if (!goal || goal.user_id !== user._id) {
      throw new Error("Unauthorized");
    }

    const systems = await ctx.db
      .query("goal_support_systems")
      .withIndex("by_goal", (q: any) => q.eq("goal_id", args.goal_id))
      .collect();
    const system = systems.find((row: any) => row.system_type === "budget" && row.status === "active");
    if (!system) return null;

    const entries = await listBudgetEntries(ctx, system._id);
    const summary = await refreshBudgetSummary(ctx, system._id);
    return {
      system: {
        _id: system._id,
        mode: system.mode,
        status: system.status,
        partner_visibility: system.partner_visibility,
        review_frequency: system.review_frequency,
        config: JSON.parse(system.config_json),
      },
      summary,
      entries: entries.map((entry: any) => ({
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
    };
  },
});

export const deleteEntry = removeEntry;
