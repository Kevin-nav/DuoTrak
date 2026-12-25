import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import { isTime, safeTimezone } from "../packages/domain/src/plan";
import { fail, findUser, nameOf, partnerOf, requireUser } from "./lib/access";
import { goalsFor, setReminders } from "./lib/goalView";
import { QUIET_END, QUIET_START } from "./lib/notify";
import { endPartnership } from "./lib/partners";

/** Called after Google sign-in. The email comes from Google's signed token, never from the browser. */
export const signIn = mutation({
  args: { timezone: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) fail("Please sign in again.");
    const timezone = safeTimezone(args.timezone);
    const now = Date.now();
    let user = await ctx.db.query("users").withIndex("by_firebase_uid", (q) => q.eq("firebase_uid", identity.subject)).unique();
    if (user?.account_status === "DELETED") fail("This account is being deleted. Try again in a minute.");
    if (!user && identity.email && identity.emailVerified) {
      // Someone who used a password before comes back with Google and finds their goals.
      const sameEmail = await ctx.db.query("users").withIndex("by_email", (q) => q.eq("email", identity.email!)).collect();
      user = sameEmail.find((row) => row.account_status !== "DELETED") ?? null;
      if (user) await ctx.db.patch(user._id, { firebase_uid: identity.subject });
    }
    if (user) {
      const moved = Boolean(args.timezone) && user.timezone !== timezone;
      await ctx.db.patch(user._id, {
        last_activity_at: now,
        ...(identity.email && identity.emailVerified ? { email: identity.email } : {}),
        ...(moved ? { timezone } : {}),
      });
      if (moved) for (const goal of await goalsFor(ctx, user._id)) await setReminders(ctx, goal._id);
      return user._id;
    }
    return await ctx.db.insert("users", {
      firebase_uid: identity.subject, email: identity.email ?? "", full_name: identity.name, profile_picture_url: identity.pictureUrl,
      account_status: "ACTIVE", partnership_status: "no_partner", timezone, notifications_enabled: true, notification_time: "evening",
      theme: "light", privacy_setting: "partner-only", current_streak: 0, longest_streak: 0, total_tasks_completed: 0, goals_conquered: 0,
      last_activity_at: now, updated_at: now,
    });
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await findUser(ctx);
    if (!user) return null;
    const [link, settings] = await Promise.all([
      partnerOf(ctx, user._id),
      ctx.db.query("notification_preferences").withIndex("by_user", (q) => q.eq("user_id", user._id)).first(),
    ]);
    return {
      id: user._id, name: nameOf(user), fullName: user.full_name ?? "", email: user.email, since: user._creationTime,
      ticks: user.total_tasks_completed, remindersOn: user.notifications_enabled, quietOn: settings?.quiet_hours_enabled ?? true,
      quietStart: settings?.quiet_hours_start ?? QUIET_START, quietEnd: settings?.quiet_hours_end ?? QUIET_END,
      partnerName: link ? nameOf(link.partner) : null,
    };
  },
});

export const save = mutation({
  args: { name: v.optional(v.string()), remindersOn: v.optional(v.boolean()), quietOn: v.optional(v.boolean()), quietStart: v.optional(v.string()), quietEnd: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const now = Date.now();
    if (args.name !== undefined) {
      const name = args.name.trim();
      if (!name || name.length > 40) fail("Use a name between 1 and 40 letters.");
      await ctx.db.patch(user._id, { nickname: name, updated_at: now });
    }
    if (args.remindersOn !== undefined) await ctx.db.patch(user._id, { notifications_enabled: args.remindersOn, updated_at: now });
    if ([args.quietStart, args.quietEnd].some((time) => time !== undefined && !isTime(time))) fail("Pick a time like 21:30.");
    if (args.quietOn === undefined && args.quietStart === undefined && args.quietEnd === undefined) return;
    const old = await ctx.db.query("notification_preferences").withIndex("by_user", (q) => q.eq("user_id", user._id)).first();
    const quiet = {
      quiet_hours_enabled: args.quietOn ?? old?.quiet_hours_enabled ?? true,
      quiet_hours_start: args.quietStart ?? old?.quiet_hours_start ?? QUIET_START,
      quiet_hours_end: args.quietEnd ?? old?.quiet_hours_end ?? QUIET_END,
      updated_at: now,
    };
    if (old) return void (await ctx.db.patch(old._id, quiet));
    await ctx.db.insert("notification_preferences", {
      user_id: user._id, in_app_enabled: true, email_enabled: false, task_notifications: true, partner_notifications: true, chat_notifications: true,
      journal_notifications: true, progress_notifications: true, system_notifications: true, created_at: now, ...quiet,
    });
  },
});

/** Hides the person at once, then clears their data in small batches. */
export const remove = mutation({
  args: { confirm: v.literal("DELETE") },
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const link = await partnerOf(ctx, user._id);
    if (link) await endPartnership(ctx, link.partnership);
    await ctx.db.patch(user._id, {
      account_status: "DELETED", email: "", full_name: undefined, nickname: undefined, bio: undefined, profile_picture_url: undefined,
      profile_picture_variants: undefined, notifications_enabled: false, updated_at: Date.now(),
    });
    await ctx.scheduler.runAfter(0, internal.account.purge, { userId: user._id });
  },
});

const BATCH = 60;
export const purge = internalMutation({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const user = await ctx.db.get(userId);
    if (!user || user.account_status !== "DELETED") return;
    let left = BATCH;
    const again = async () => void (await ctx.scheduler.runAfter(0, internal.account.purge, { userId }));

    for (const goal of await ctx.db.query("goals").withIndex("by_user", (q) => q.eq("user_id", userId)).take(5)) {
      for (const row of await ctx.db.query("check_ins").withIndex("by_goal_day", (q) => q.eq("goal_id", goal._id)).take(left)) {
        if (row.photo_id) await ctx.storage.delete(row.photo_id);
        await ctx.db.delete(row._id); left -= 1;
      }
      for (const table of ["cheers", "missed_days"] as const)
        for (const row of await ctx.db.query(table).withIndex("by_goal_day", (q) => q.eq("goal_id", goal._id)).take(Math.max(left, 1))) { await ctx.db.delete(row._id); left -= 1; }
      for (const row of await ctx.db.query("task_instances").withIndex("by_goal_date", (q) => q.eq("goal_id", goal._id)).take(Math.max(left, 1))) { await ctx.db.delete(row._id); left -= 1; }
      for (const row of await ctx.db.query("tasks").withIndex("by_goal", (q) => q.eq("goal_id", goal._id)).take(Math.max(left, 1))) { await ctx.db.delete(row._id); left -= 1; }
      for (const system of await ctx.db.query("goal_support_systems").withIndex("by_goal", (q) => q.eq("goal_id", goal._id)).collect()) {
        const entries = await ctx.db.query("budget_entries").withIndex("by_system_date", (q) => q.eq("system_id", system._id)).take(Math.max(left, 1));
        for (const row of entries) { await ctx.db.delete(row._id); left -= 1; }
        if (left <= 0) return again();
        for (const row of await ctx.db.query("goal_support_reviews").withIndex("by_system_period", (q) => q.eq("system_id", system._id)).collect()) await ctx.db.delete(row._id);
        await ctx.db.delete(system._id);
      }
      if (left <= 0) return again();
      await ctx.db.delete(goal._id); left -= 1;
    }
    for (const row of await ctx.db.query("check_ins").withIndex("by_user_day", (q) => q.eq("user_id", userId)).take(BATCH)) {
      if (row.photo_id) await ctx.storage.delete(row.photo_id);
      await ctx.db.delete(row._id); left -= 1;
    }
    for (const row of await ctx.db.query("messages").withIndex("by_sender", (q) => q.eq("sender_id", userId)).take(BATCH)) { await ctx.db.delete(row._id); left -= 1; }
    for (const row of await ctx.db.query("journal_entries").withIndex("by_creator", (q) => q.eq("created_by", userId)).take(BATCH)) {
      for (const note of await ctx.db.query("journal_interactions").withIndex("by_entry_created", (q) => q.eq("entry_id", row._id)).take(BATCH)) await ctx.db.delete(note._id);
      await ctx.db.delete(row._id); left -= 1;
    }
    for (const row of await ctx.db.query("journal_search_index").withIndex("by_author", (q) => q.eq("author_id", userId)).take(BATCH)) { await ctx.db.delete(row._id); left -= 1; }
    for (const space of await ctx.db.query("journal_spaces").withIndex("by_owner_type", (q) => q.eq("owner_user_id", userId)).take(5)) {
      for (const page of await ctx.db.query("journal_pages").withIndex("by_space", (q) => q.eq("space_id", space._id)).take(10)) {
        for (const block of await ctx.db.query("journal_blocks").withIndex("by_page_position", (q) => q.eq("page_id", page._id)).take(BATCH)) { await ctx.db.delete(block._id); left -= 1; }
        if (left <= 0) return again();
        await ctx.db.delete(page._id); left -= 1;
      }
      for (const task of await ctx.db.query("journal_tasks").withIndex("by_space_due_date", (q) => q.eq("space_id", space._id)).take(BATCH)) { await ctx.db.delete(task._id); left -= 1; }
      if (left <= 0) return again();
      await ctx.db.delete(space._id); left -= 1;
    }
    for (const row of await ctx.db.query("cheers").withIndex("by_from_created", (q) => q.eq("from_user_id", userId)).take(BATCH)) { await ctx.db.delete(row._id); left -= 1; }
    for (const row of await ctx.db.query("notifications").withIndex("by_user_created", (q) => q.eq("user_id", userId)).take(BATCH)) { await ctx.db.delete(row._id); left -= 1; }
    for (const row of await ctx.db.query("notification_deliveries").withIndex("by_user_created", (q) => q.eq("user_id", userId)).take(BATCH)) { await ctx.db.delete(row._id); left -= 1; }
    for (const row of await ctx.db.query("llm_cost_events").withIndex("by_user_created", (q) => q.eq("user_id", userId)).take(BATCH)) { await ctx.db.delete(row._id); left -= 1; }
    for (const row of await ctx.db.query("push_subscriptions").withIndex("by_user", (q) => q.eq("user_id", userId)).collect()) await ctx.db.delete(row._id);
    for (const row of await ctx.db.query("notification_preferences").withIndex("by_user", (q) => q.eq("user_id", userId)).collect()) await ctx.db.delete(row._id);
    for (const row of await ctx.db.query("user_presence").withIndex("by_user", (q) => q.eq("user_id", userId)).collect()) await ctx.db.delete(row._id);
    for (const row of await ctx.db.query("partner_invitations").withIndex("by_sender", (q) => q.eq("sender_id", userId)).take(BATCH)) {
      if (row.photo_id) await ctx.storage.delete(row.photo_id);
      await ctx.db.delete(row._id); left -= 1;
    }
    if (left < BATCH) return again();
    await ctx.db.delete(userId);
  },
});
