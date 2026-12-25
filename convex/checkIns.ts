import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import { internalMutation, mutation, type MutationCtx } from "./_generated/server";
import { addDays, isPlanned, localNow, lowerFirst } from "../packages/domain/src/plan";
import { fail, modeOf, nameOf, requireDoer, requireUser } from "./lib/access";
import { dayRecord, isActive, isDue, planOf } from "./lib/goalView";
import { notify } from "./lib/notify";

const sizeValue = v.union(v.literal("full"), v.literal("small"));
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const PHOTO_DAYS = 90;

async function add(ctx: MutationCtx, user: Doc<"users">, goalId: Id<"goals">, day: string, size: "full" | "small") {
  const existing = (await dayRecord(ctx, goalId, day)).ticks.find((row) => row.user_id === user._id);
  if (existing) {
    if (existing.size !== size) await ctx.db.patch(existing._id, { size });
    return false;
  }
  const now = Date.now();
  await ctx.db.insert("check_ins", { goal_id: goalId, user_id: user._id, day, size, created_at: now });
  await ctx.db.patch(user._id, { total_tasks_completed: user.total_tasks_completed + 1, last_activity_at: now });
  return true;
}

/** Safe to repeat: ticking twice changes nothing. */
export const tick = mutation({
  args: { goalId: v.id("goals"), size: v.optional(sizeValue), day: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const goal = await requireDoer(ctx, user, args.goalId);
    const today = localNow(Date.now(), user.timezone).day;
    // A tick made just before midnight on a weak connection still lands on its own day.
    const day = args.day === addDays(today, -1) || args.day === addDays(today, 1) ? args.day : today;
    if (args.day && args.day !== day) fail("That day has passed.");
    if (!(await isDue(ctx, goal, user._id, day))) fail("This one isn't planned for today.");
    if (!(await add(ctx, user, goal._id, day, args.size ?? "full"))) return;
    const mode = modeOf(goal);
    if (mode === "solo") return;
    const other = goal.user_id === user._id ? goal.partner_user_id! : goal.user_id;
    const both = mode === "together" && (await dayRecord(ctx, goal._id, day)).ticks.some((row) => row.user_id === other);
    await notify(ctx, {
      to: other, kind: "tick", key: `tick:${goal._id}:${day}:${user._id}`,
      title: both ? "You both did it" : `${nameOf(user)} did it`,
      body: both ? goal.name : mode === "together" ? `${goal.name}. Your turn.` : `${goal.name}. Send a cheer.`,
      url: both || mode === "together" ? "/today" : "/partner",
    });
  },
});

export const undo = mutation({
  args: { goalId: v.id("goals"), day: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const goal = await requireDoer(ctx, user, args.goalId);
    const today = localNow(Date.now(), user.timezone).day;
    if (args.day < addDays(today, -1)) fail("That was too long ago to undo.");
    const record = await dayRecord(ctx, goal._id, args.day);
    const mine = record.ticks.find((row) => row.user_id === user._id);
    if (!mine) return;
    if (mine.photo_id) await ctx.storage.delete(mine.photo_id);
    await ctx.db.delete(mine._id);
    for (const cheer of record.cheers) if (cheer.kind === "cheer" && cheer.to_user_id === user._id) await ctx.db.delete(cheer._id);
    await ctx.db.patch(user._id, { total_tasks_completed: Math.max(0, user.total_tasks_completed - 1) });
  },
});

export const resolveMissed = mutation({
  args: { goalId: v.id("goals"), day: v.string(), choice: v.union(v.literal("move"), v.literal("small"), v.literal("let_go")) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const goal = await requireDoer(ctx, user, args.goalId);
    const today = localNow(Date.now(), user.timezone).day;
    if (args.day !== addDays(today, -1) || args.day === planOf(goal).startDay || !isActive(goal) || !(await isDue(ctx, goal, user._id, args.day))) fail("That day has already been sorted.");
    const record = await dayRecord(ctx, goal._id, args.day);
    if (record.missed.some((row) => row.user_id === user._id) || record.ticks.some((row) => row.user_id === user._id)) return;
    if (args.choice === "small") return void (await add(ctx, user, goal._id, args.day, "small"));
    if (args.choice === "move" && isPlanned(planOf(goal), today)) fail("You're already doing this one today.");
    await ctx.db.insert("missed_days", {
      goal_id: goal._id, user_id: user._id, day: args.day, choice: args.choice === "move" ? "moved" : "let_go",
      moved_to: args.choice === "move" ? today : undefined, created_at: Date.now(),
    });
  },
});

export const photoUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireUser(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

export async function checkPhoto(ctx: MutationCtx, photoId: Id<"_storage">) {
  const file = await ctx.db.system.get(photoId);
  if (!file) fail("That photo didn't upload. Try again.");
  if (!file.contentType?.startsWith("image/") || file.size > MAX_PHOTO_BYTES) {
    fail("Use a photo smaller than 8 MB.");
  }
  // A photo belongs to one place. Otherwise deleting one would break another person's.
  const used = await ctx.db.query("check_ins").withIndex("by_photo", (q) => q.eq("photo_id", photoId)).first()
    ?? await ctx.db.query("partner_invitations").withIndex("by_photo", (q) => q.eq("photo_id", photoId)).first();
  if (used) fail("That photo is already in use.");
}

export const addPhoto = mutation({
  args: { goalId: v.id("goals"), photoId: v.id("_storage") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const goal = await requireDoer(ctx, user, args.goalId);
    const today = localNow(Date.now(), user.timezone).day;
    const mine = (await dayRecord(ctx, goal._id, today)).ticks.find((row) => row.user_id === user._id);
    if (!mine) fail(`Tick "${lowerFirst(goal.name)}" first.`);
    await checkPhoto(ctx, args.photoId);
    if (mine.photo_id) await ctx.storage.delete(mine.photo_id);
    await ctx.db.patch(mine._id, { photo_id: args.photoId });
    await ctx.scheduler.runAfter(PHOTO_DAYS * 86_400_000, internal.checkIns.expirePhoto, { photoId: args.photoId });
  },
});

/** Photos aren't kept for ever: check-in photos go after 90 days, invite photos when the invite runs out. */
export const expirePhoto = internalMutation({
  args: { photoId: v.id("_storage") },
  handler: async (ctx, { photoId }) => {
    const tick = await ctx.db.query("check_ins").withIndex("by_photo", (q) => q.eq("photo_id", photoId)).first();
    if (tick) await ctx.db.patch(tick._id, { photo_id: undefined });
    const invite = await ctx.db.query("partner_invitations").withIndex("by_photo", (q) => q.eq("photo_id", photoId)).first();
    if (invite) await ctx.db.patch(invite._id, { photo_id: undefined });
    if (await ctx.db.system.get(photoId)) await ctx.storage.delete(photoId);
  },
});
