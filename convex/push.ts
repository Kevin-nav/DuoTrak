import { v } from "convex/values";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { localNow } from "../packages/domain/src/plan";
import { fail, requireUser } from "./lib/access";
import { dayRecord, isDue, setReminders } from "./lib/goalView";
import { notify } from "./lib/notify";

const MAX_DEVICES = 10;
const LATE_MS = 60 * 60_000;

/** Public by design: browsers need it to ask for notifications. Null until the keys are set. */
export const key = query({ args: {}, handler: async () => process.env.VAPID_PUBLIC_KEY ?? null });

export const subscribe = mutation({
  args: { endpoint: v.string(), p256dh: v.string(), auth: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    let secure = false;
    try { secure = new URL(args.endpoint).protocol === "https:"; } catch { /* handled below */ }
    if (!secure || args.endpoint.length > 2000 || args.p256dh.length > 200 || args.auth.length > 100) fail("This browser can't get reminders.");
    // One phone belongs to whoever signed in last.
    for (const row of await ctx.db.query("push_subscriptions").withIndex("by_endpoint", (q) => q.eq("endpoint", args.endpoint)).collect()) await ctx.db.delete(row._id);
    const devices = await ctx.db.query("push_subscriptions").withIndex("by_user", (q) => q.eq("user_id", user._id)).collect();
    if (devices.length >= MAX_DEVICES) await ctx.db.delete(devices[0]._id);
    await ctx.db.insert("push_subscriptions", { user_id: user._id, ...args, created_at: Date.now() });
    await ctx.db.patch(user._id, { notifications_enabled: true });
  },
});
export const unsubscribe = mutation({
  args: { endpoint: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    for (const row of await ctx.db.query("push_subscriptions").withIndex("by_endpoint", (q) => q.eq("endpoint", args.endpoint)).collect())
      if (row.user_id === user._id) await ctx.db.delete(row._id);
  },
});

export const devices = internalQuery({ args: { userId: v.id("users") }, handler: (ctx, args) => ctx.db.query("push_subscriptions").withIndex("by_user", (q) => q.eq("user_id", args.userId)).collect() });
export const forget = internalMutation({ args: { id: v.id("push_subscriptions") }, handler: async (ctx, args) => { if (await ctx.db.get(args.id)) await ctx.db.delete(args.id); } });

/** Runs every five minutes and only reads goals whose reminder is due. */
export const remind = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const [owners, partners] = await Promise.all([
      ctx.db.query("goals").withIndex("by_owner_reminder", (q) => q.gt("owner_reminder_at", 0).lte("owner_reminder_at", now)).take(100),
      ctx.db.query("goals").withIndex("by_partner_reminder", (q) => q.gt("partner_reminder_at", 0).lte("partner_reminder_at", now)).take(100),
    ]);
    const jobs = [...owners.map((goal) => ({ goal, userId: goal.user_id, at: goal.owner_reminder_at! })), ...partners.map((goal) => ({ goal, userId: goal.partner_user_id!, at: goal.partner_reminder_at! }))];
    for (const { goal, userId, at } of jobs) {
      const user = userId && (await ctx.db.get(userId));
      if (!user) continue;
      const day = localNow(at, user.timezone).day;
      const done = (await dayRecord(ctx, goal._id, day)).ticks.some((row) => row.user_id === user._id);
      if (!done && now - at < LATE_MS && (await isDue(ctx, goal, user._id, day)))
        await notify(ctx, { to: user._id, kind: "reminder", key: `reminder:${goal._id}:${day}`, title: goal.name, body: `On a hard day, ${goal.minimum_action ?? "five minutes"} still counts.`, url: "/today" });
    }
    for (const id of new Set(jobs.map((job) => job.goal._id))) await setReminders(ctx, id, now);
  },
});
