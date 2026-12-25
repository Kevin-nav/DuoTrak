import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { cleanDays, isPicture, isPlanned, isTime, localNow, nextReminder, weekday, type Plan } from "../../packages/domain/src/plan";
import { modeOf, nameOf } from "./access";

type Ctx = QueryCtx | MutationCtx;
const NAMES = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/** Goals made before the rebuild have no schedule until they are copied across, so they fall back to what they stored. */
export function planOf(goal: Doc<"goals">): Plan & { time: string } {
  const old = cleanDays((goal.availability ?? []).map((day) => NAMES.findIndex((name) => day.toLowerCase().startsWith(name))));
  return {
    days: goal.schedule_days ?? (old.length ? old : [0, 1, 2, 3, 4, 5, 6]),
    changes: goal.schedule_changes,
    startDay: goal.start_day ?? localNow(goal._creationTime, "UTC").day,
    endDay: goal.end_day,
    time: goal.reminder_time && isTime(goal.reminder_time) ? goal.reminder_time : "19:00",
  };
}
export const isActive = (goal: Doc<"goals">) => !goal.is_archived && !goal.paused_at && !goal.finished_at;
export const pictureOf = (goal: Doc<"goals">) => (isPicture(goal.icon) ? goal.icon : "mine");

export async function dayRecord(ctx: Ctx, goalId: Id<"goals">, day: string) {
  const [ticks, cheers, missed] = await Promise.all([
    ctx.db.query("check_ins").withIndex("by_goal_day", (q) => q.eq("goal_id", goalId).eq("day", day)).collect(),
    ctx.db.query("cheers").withIndex("by_goal_day", (q) => q.eq("goal_id", goalId).eq("day", day)).collect(),
    ctx.db.query("missed_days").withIndex("by_goal_day", (q) => q.eq("goal_id", goalId).eq("day", day)).collect(),
  ]);
  return { ticks, cheers, missed };
}
export async function movedHere(ctx: Ctx, goalId: Id<"goals">, userId: Id<"users">, day: string) {
  const recent = await ctx.db.query("missed_days").withIndex("by_goal_day", (q) => q.eq("goal_id", goalId)).order("desc").take(8);
  return recent.some((row) => row.user_id === userId && row.moved_to === day);
}
export async function isDue(ctx: Ctx, goal: Doc<"goals">, userId: Id<"users">, day: string) {
  return isActive(goal) && (isPlanned(planOf(goal), day) || (await movedHere(ctx, goal._id, userId, day)));
}

/** The one shape every screen uses to show a goal. */
export async function goalCard(ctx: Ctx, goal: Doc<"goals">, viewer: Id<"users">, today: string) {
  const plan = planOf(goal);
  const mode = modeOf(goal);
  const mine = goal.user_id === viewer;
  const otherId = mode === "solo" ? null : mine ? goal.partner_user_id! : goal.user_id;
  const [record, other] = await Promise.all([dayRecord(ctx, goal._id, today), otherId ? ctx.db.get(otherId) : null]);
  const tick = record.ticks.find((row) => row.user_id === viewer);
  const theirs = record.ticks.find((row) => row.user_id === otherId);
  const cheered = record.cheers.some((row) => row.kind === "cheer" && row.from_user_id === otherId);
  return {
    id: goal._id,
    name: goal.name,
    picture: pictureOf(goal),
    days: cleanDays(plan.days),
    time: plan.time,
    small: goal.minimum_action ?? "just five minutes of it",
    step: goal.steps?.find((step) => step.day === weekday(today))?.text ?? null,
    mode,
    mine,
    partnerName: other ? nameOf(other) : null,
    you: tick ? { size: tick.size, at: tick.created_at } : null,
    /** The other half: their own tick when doing it together, or their cheer. */
    partnerDone: mode === "together" ? Boolean(theirs) : mode === "cheered" ? cheered : false,
    paused: Boolean(goal.paused_at),
    finished: Boolean(goal.finished_at || goal.is_archived),
  };
}
export type GoalCard = Awaited<ReturnType<typeof goalCard>>;

export async function goalsFor(ctx: Ctx, userId: Id<"users">) {
  const [own, shared] = await Promise.all([
    ctx.db.query("goals").withIndex("by_user", (q) => q.eq("user_id", userId)).collect(),
    ctx.db.query("goals").withIndex("by_partner", (q) => q.eq("partner_user_id", userId)).collect(),
  ]);
  return [...own, ...shared.filter((goal) => modeOf(goal) === "together")];
}

export async function setReminders(ctx: MutationCtx, goalId: Id<"goals">, after = Date.now()) {
  const goal = await ctx.db.get(goalId);
  if (!goal) return;
  const plan = planOf(goal);
  const owner = await ctx.db.get(goal.user_id);
  const partner = modeOf(goal) === "together" && goal.partner_user_id ? await ctx.db.get(goal.partner_user_id) : null;
  const on = isActive(goal) && Boolean(goal.schedule_days);
  await ctx.db.patch(goalId, {
    owner_reminder_at: (on && owner && nextReminder(plan, plan.time, owner.timezone, after)) || undefined,
    partner_reminder_at: (on && partner && nextReminder(plan, plan.time, partner.timezone, after)) || undefined,
  });
}
