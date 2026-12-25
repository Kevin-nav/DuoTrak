import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { addDays, cleanDays, isPicture, isPlanned, isTime, localNow, markDay, NAME_MAX, nextDay, weekStart } from "../packages/domain/src/plan";
import { checkDay, fail, findUser, modeOf, partnerOf, requireDoer, requireOwnGoal, requireUser } from "./lib/access";
import { goalCard, goalsFor, isActive, isDue, planOf, setReminders } from "./lib/goalView";

const modeValue = v.union(v.literal("solo"), v.literal("cheered"), v.literal("together"));
const stepValue = v.object({ day: v.number(), text: v.string() });
const MAX_GOALS = 50;
const WEEKS_SHOWN = 6;

export const list = query({
  args: { today: v.string() },
  handler: async (ctx, args) => {
    const user = await findUser(ctx);
    if (!user) return null;
    const today = checkDay(args.today);
    const cards = await Promise.all((await goalsFor(ctx, user._id)).map((goal) => goalCard(ctx, goal, user._id, today)));
    return cards.sort((a, b) => a.time.localeCompare(b.time));
  },
});

export const get = query({
  args: { goalId: v.id("goals"), today: v.string() },
  handler: async (ctx, args) => {
    const user = await findUser(ctx);
    if (!user) return null;
    const today = checkDay(args.today);
    const goal = await requireDoer(ctx, user, args.goalId);
    const plan = planOf(goal);
    const mode = modeOf(goal);
    const otherId = mode === "solo" ? null : goal.user_id === user._id ? goal.partner_user_id : goal.user_id;
    const monday = weekStart(today);
    const from = addDays(monday, -7 * (WEEKS_SHOWN - 1));
    const [card, ticks, cheers, missed, systems] = await Promise.all([
      goalCard(ctx, goal, user._id, today),
      ctx.db.query("check_ins").withIndex("by_goal_day", (q) => q.eq("goal_id", goal._id).gte("day", from)).collect(),
      ctx.db.query("cheers").withIndex("by_goal_day", (q) => q.eq("goal_id", goal._id).gte("day", from)).collect(),
      ctx.db.query("missed_days").withIndex("by_goal_day", (q) => q.eq("goal_id", goal._id).gte("day", from)).collect(),
      ctx.db.query("goal_support_systems").withIndex("by_goal_status", (q) => q.eq("goal_id", goal._id).eq("status", "active")).collect(),
    ]);
    const photo = ticks.find((row) => row.user_id === user._id && row.day === today)?.photo_id;
    const theirPhoto = ticks.find((row) => row.user_id === otherId && row.day === today)?.photo_id;
    const weeks = Array.from({ length: WEEKS_SHOWN }, (_, index) => {
      const start = addDays(monday, -7 * index);
      const days = Array.from({ length: 7 }, (_, day) => addDays(start, day));
      const marks = days.map((day) => markDay({
        plan, day, today,
        you: ticks.some((row) => row.day === day && row.user_id === user._id),
        partner: mode === "together"
          ? ticks.some((row) => row.day === day && row.user_id === otherId)
          : cheers.some((row) => row.day === day && row.kind === "cheer" && row.from_user_id === otherId) && ticks.some((row) => row.day === day && row.user_id === user._id),
        moved: missed.some((row) => row.day === day && row.user_id === user._id && row.choice === "moved"),
      }));
      const planned = days.filter((day) => isPlanned(plan, day)).length;
      const done = marks.filter((mark) => mark === "you" || mark === "both").length;
      return { start, marks, planned: Math.max(planned, done), done, together: marks.filter((mark) => mark === "both").length };
    });
    return {
      ...card,
      due: await isDue(ctx, goal, user._id, today),
      next: isActive(goal) ? nextDay(plan, today, false) : null,
      steps: goal.steps ?? [],
      thisWeek: weeks[0],
      earlier: weeks.slice(1).filter((week) => week.planned > 0 && addDays(week.start, 6) >= plan.startDay),
      photoUrl: photo ? await ctx.storage.getUrl(photo) : null,
      partnerPhotoUrl: theirPhoto ? await ctx.storage.getUrl(theirPhoto) : null,
      hasBudget: goal.user_id === user._id && systems.length > 0,
    };
  },
});

type Fields = { name: string; days: number[]; time: string; small: string; steps?: { day: number; text: string }[] };
function clean(fields: Fields) {
  const name = fields.name.trim().replace(/\s+/g, " ");
  const days = cleanDays(fields.days);
  const small = fields.small.trim().replace(/\s+/g, " ") || "just five minutes of it";
  if (!name) fail("What do you want to do?");
  if (name.length > NAME_MAX) fail(`Keep it under ${NAME_MAX} letters.`);
  if (!days.length) fail("Pick at least one day.");
  if (!isTime(fields.time)) fail("Pick a time.");
  if (small.length > NAME_MAX) fail(`Keep the small version under ${NAME_MAX} letters.`);
  const steps = (fields.steps ?? []).filter((step) => days.includes(step.day) && step.text.trim()).slice(0, 7).map((step) => ({ day: step.day, text: step.text.trim().slice(0, 120) }));
  return { name, days, time: fields.time, small, steps: steps.length ? steps : undefined };
}
async function sharing(ctx: MutationCtx, user: Doc<"users">, mode: "solo" | "cheered" | "together") {
  if (mode === "solo") return { support_mode: mode, partner_user_id: undefined };
  const link = await partnerOf(ctx, user._id);
  if (!link) fail("Invite someone first, then you can share this goal.");
  return { support_mode: mode, partner_user_id: link.partner._id };
}

export const create = mutation({
  args: { name: v.string(), days: v.array(v.number()), time: v.string(), small: v.string(), picture: v.string(), mode: v.optional(modeValue), steps: v.optional(v.array(stepValue)), requestId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const fields = clean(args);
    const existing = await ctx.db.query("goals").withIndex("by_user", (q) => q.eq("user_id", user._id)).collect();
    // A double tap or a retry after a weak connection must not make two goals.
    const repeat = args.requestId && existing.find((goal) => goal.template_source_id === `request:${args.requestId}`);
    if (repeat) return repeat._id;
    if (existing.filter((goal) => !goal.finished_at && !goal.is_archived).length >= MAX_GOALS) fail("That's a lot of goals. Finish one first.");
    const today = localNow(Date.now(), user.timezone).day;
    const id = await ctx.db.insert("goals", {
      name: fields.name[0].toUpperCase() + fields.name.slice(1), icon: isPicture(args.picture) ? args.picture : "mine", is_habit: true, is_archived: false,
      user_id: user._id, schedule_days: fields.days, start_day: today, reminder_time: fields.time, minimum_action: fields.small, steps: fields.steps,
      planning_mode: fields.steps ? "ai" : "manual", template_source_id: args.requestId ? `request:${args.requestId.slice(0, 64)}` : undefined,
      ...(await sharing(ctx, user, args.mode ?? "solo")), updated_at: Date.now(),
    });
    await setReminders(ctx, id);
    return id;
  },
});

export const change = mutation({
  args: { goalId: v.id("goals"), name: v.string(), days: v.array(v.number()), time: v.string(), small: v.string(), mode: modeValue, steps: v.optional(v.array(stepValue)) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const goal = await requireOwnGoal(ctx, user, args.goalId);
    const fields = clean({ ...args, steps: args.steps ?? goal.steps });
    const plan = planOf(goal);
    const today = localNow(Date.now(), user.timezone).day;
    let changes = goal.schedule_changes;
    if (cleanDays(plan.days).join() !== fields.days.join()) {
      const history = changes?.length ? changes : [{ from: plan.startDay, days: plan.days }];
      changes = [...history.filter((entry) => entry.from !== today), { from: today, days: fields.days }];
    }
    await ctx.db.patch(goal._id, {
      name: fields.name[0].toUpperCase() + fields.name.slice(1), schedule_days: fields.days, schedule_changes: changes, start_day: plan.startDay,
      reminder_time: fields.time, minimum_action: fields.small, steps: fields.steps, ...(await sharing(ctx, user, args.mode)), updated_at: Date.now(),
    });
    await setReminders(ctx, goal._id);
  },
});

export const setState = mutation({
  args: { goalId: v.id("goals"), state: v.union(v.literal("going"), v.literal("break"), v.literal("finished")) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const goal = await requireOwnGoal(ctx, user, args.goalId);
    const now = Date.now();
    await ctx.db.patch(goal._id, {
      paused_at: args.state === "break" ? goal.paused_at ?? now : undefined,
      finished_at: args.state === "finished" ? goal.finished_at ?? now : undefined,
      is_archived: args.state === "finished", updated_at: now,
    });
    await setReminders(ctx, goal._id);
  },
});
