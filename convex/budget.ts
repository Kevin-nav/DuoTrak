/** For goals that already had a budget before the rebuild. Only the owner can see it. */
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { isDayKey } from "../packages/domain/src/plan";
import { checkDay, fail, findUser, requireOwnGoal, requireUser } from "./lib/access";

type Category = { key: string; label: string; spending_limit_cents?: number };
const DEFAULTS: Category[] = ["Housing", "Food", "Transport", "Utilities", "Debt", "Savings", "Personal", "Fun", "Misc"].map((label) => ({ key: label.toLowerCase(), label }));
const MAX_CENTS = 100_000_000_00;

function readConfig(json: string) {
  let raw: { currency_code?: unknown; monthly_income_cents?: unknown; monthly_savings_target_cents?: unknown; categories?: unknown } = {};
  try { raw = JSON.parse(json) ?? {}; } catch { /* an unreadable budget starts from the defaults */ }
  const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);
  return {
    currency: typeof raw.currency_code === "string" && /^[A-Z]{3}$/.test(raw.currency_code) ? raw.currency_code : "USD",
    income: number(raw.monthly_income_cents),
    savingsTarget: number(raw.monthly_savings_target_cents),
    categories: Array.isArray(raw.categories) && raw.categories.length ? (raw.categories as Category[]) : DEFAULTS,
  };
}
const budgetOf = async (ctx: QueryCtx | MutationCtx, goalId: Id<"goals">) =>
  (await ctx.db.query("goal_support_systems").withIndex("by_goal_status", (q) => q.eq("goal_id", goalId).eq("status", "active")).first());

export const get = query({
  args: { goalId: v.id("goals"), today: v.string() },
  handler: async (ctx, args) => {
    const user = await findUser(ctx);
    if (!user) return null;
    const goal = await requireOwnGoal(ctx, user, args.goalId);
    const month = checkDay(args.today).slice(0, 7);
    const system = await budgetOf(ctx, goal._id);
    if (!system) fail("This goal has no budget.");
    const config = readConfig(system.config_json);
    const entries = await ctx.db.query("budget_entries")
      .withIndex("by_system_date", (q) => q.eq("system_id", system._id).gte("entry_date", `${month}-01`).lte("entry_date", `${month}-31`)).order("desc").collect();
    const sum = (kind: string, category?: string) => entries.filter((row) => row.entry_kind === kind && (category === undefined || row.category_key === category)).reduce((total, row) => total + row.amount_cents, 0);
    const income = config.income + sum("income");
    const spent = sum("expense");
    const saved = sum("savings_transfer");
    return {
      goalName: goal.name, currency: config.currency, month, income, spent, saved, left: income - spent - saved, savingsTarget: config.savingsTarget,
      categories: config.categories.map((category) => ({ key: category.key, label: category.label, limit: category.spending_limit_cents ?? null, spent: sum("expense", category.key) })),
      entries: entries.map((row) => ({ id: row._id, kind: row.entry_kind, cents: row.amount_cents, category: row.category_key ?? null, note: row.note || row.merchant || null, day: row.entry_date })),
    };
  },
});

export const add = mutation({
  args: { goalId: v.id("goals"), kind: v.union(v.literal("income"), v.literal("expense"), v.literal("savings_transfer")), cents: v.number(), category: v.optional(v.string()), note: v.optional(v.string()), day: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const goal = await requireOwnGoal(ctx, user, args.goalId);
    const system = await budgetOf(ctx, goal._id);
    if (!system) fail("This goal has no budget.");
    if (!Number.isInteger(args.cents) || args.cents <= 0 || args.cents > MAX_CENTS) fail("Enter an amount above zero.");
    if (!isDayKey(args.day)) fail("Pick a day.");
    const config = readConfig(system.config_json);
    const now = Date.now();
    await ctx.db.insert("budget_entries", {
      system_id: system._id, entry_kind: args.kind, amount_cents: args.cents, currency_code: config.currency,
      category_key: args.kind === "expense" && config.categories.some((category) => category.key === args.category) ? args.category : undefined,
      note: args.note?.trim().slice(0, 120) || undefined, entry_date: args.day, created_by: user._id, created_at: now, updated_at: now,
    });
  },
});

export const remove = mutation({
  args: { entryId: v.id("budget_entries") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const entry = await ctx.db.get(args.entryId);
    const system = entry && (await ctx.db.get(entry.system_id));
    if (!entry || !system || system.owner_user_id !== user._id) fail("That entry can't be found.");
    await ctx.db.delete(entry._id);
  },
});
