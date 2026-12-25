import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { fail, requireUser } from "./lib/access";

const DAILY_LIMIT = 10;
const DAY_MS = 86_400_000;

/** Counts the attempt before it is made, so parallel taps can't get past the limit. Returns null once it's reached. */
export const begin = internalMutation({
  args: { empty: v.boolean() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    if (args.empty) fail("Tell us what you're aiming for.");
    const now = Date.now();
    const recent = await ctx.db.query("llm_cost_events").withIndex("by_user_created", (q) => q.eq("user_id", user._id).gt("created_at", now - DAY_MS)).collect();
    if (recent.filter((row) => row.workflow_stage === "plan_started").length >= DAILY_LIMIT) return null;
    await ctx.db.insert("llm_cost_events", { user_id: user._id, provider: "google", model: "", workflow_stage: "plan_started", input_tokens: 0, output_tokens: 0, latency_ms: 0, cost_usd: 0, success: true, source: "convex", created_at: now, updated_at: now });
    return user._id;
  },
});

export const finish = internalMutation({
  args: { userId: v.id("users"), model: v.string(), input: v.number(), output: v.number(), ms: v.number(), ok: v.boolean() },
  handler: async (ctx, args) => {
    const now = Date.now();
    // gemini-helium list price, December 2026.
    const cost = args.model === "gemini-helium" ? (args.input * 1.5 + args.output * 7.5) / 1_000_000 : 0;
    await ctx.db.insert("llm_cost_events", { user_id: args.userId, provider: "google", model: args.model, workflow_stage: "plan", input_tokens: args.input, output_tokens: args.output, latency_ms: args.ms, cost_usd: cost, success: args.ok, source: "convex", created_at: now, updated_at: now });
  },
});
