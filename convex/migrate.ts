/**
 * Copies goals made before the rebuild into the new shape. Adds only: old tasks and history are never changed.
 * Look first:  npx convex run migrate:goals '{"write": false}'
 * Then copy:   npx convex run migrate:goals '{"write": true}'
 * Safe to run again; goals already copied are skipped.
 */
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalMutation } from "./_generated/server";
import { cleanDays, isTime, localNow } from "../packages/domain/src/plan";
import { setReminders } from "./lib/goalView";

const DAY_NAMES = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DONE = new Set(["completed", "verified", "pending-verification", "pending_verification"]);
const toDays = (names: string[]) => cleanDays(names.map((name) => DAY_NAMES.findIndex((day) => name.toLowerCase().startsWith(day))));

export const goals = internalMutation({
  args: { write: v.boolean(), cursor: v.optional(v.union(v.string(), v.null())) },
  handler: async (ctx, args) => {
    const page = await ctx.db.query("goals").paginate({ cursor: args.cursor ?? null, numItems: 5 });
    const report = { goals: 0, checkIns: 0, skipped: 0, more: !page.isDone };
    for (const goal of page.page) {
      const owner = await ctx.db.get(goal.user_id);
      if (goal.schedule_days || !owner) { report.skipped += 1; continue; }
      const tasks = (await ctx.db.query("tasks").withIndex("by_goal", (q) => q.eq("goal_id", goal._id)).collect()).filter((task) => !task.template_task_id);
      const instances = await ctx.db.query("task_instances").withIndex("by_goal_date", (q) => q.eq("goal_id", goal._id)).collect();
      const perTask = tasks.map((task) => ({ task, days: task.cadence_type === "daily" ? [0, 1, 2, 3, 4, 5, 6] : toDays(task.cadence_days ?? []) }));
      const fromTasks = cleanDays(perTask.flatMap((entry) => entry.days));
      const fromGoal = toDays(goal.availability ?? []);
      const days = fromTasks.length ? fromTasks : fromGoal.length ? fromGoal : [0, 1, 2, 3, 4, 5, 6];
      const steps = tasks.length > 1
        ? days.map((day) => ({ day, text: perTask.filter((entry) => !entry.days.length || entry.days.includes(day)).map((entry) => entry.task.name).join(", ").slice(0, 120) })).filter((step) => step.text)
        : [];
      const clock = tasks.map((task) => task.time_window_start).find((time) => time && isTime(time));
      const ticks = new Map<string, number>();
      for (const row of instances) if (DONE.has(row.status) && row.user_id === goal.user_id) {
        const at = row.completed_at ?? row.verification_submitted_at ?? row.instance_date;
        // Old rows were dated by the server's clock, so the day someone really tapped is the better guide.
        const day = localNow(at, owner.timezone).day;
        if (!ticks.has(day)) ticks.set(day, at);
      }
      report.goals += 1; report.checkIns += ticks.size;
      if (!args.write) continue;
      const existing = new Set((await ctx.db.query("check_ins").withIndex("by_goal_day", (q) => q.eq("goal_id", goal._id)).collect()).map((row) => row.day));
      for (const [day, at] of ticks) if (!existing.has(day)) await ctx.db.insert("check_ins", { goal_id: goal._id, user_id: goal.user_id, day, size: "full", created_at: at });
      await ctx.db.patch(goal._id, {
        schedule_days: days, start_day: localNow(goal._creationTime, owner.timezone).day, reminder_time: clock ?? "19:00",
        minimum_action: tasks.map((task) => task.minimum_viable_action).find(Boolean)?.slice(0, 60), steps: steps.length ? steps : undefined, support_mode: "solo",
      });
      await setReminders(ctx, goal._id);
    }
    console.log(JSON.stringify({ write: args.write, ...report }));
    if (!page.isDone) await ctx.scheduler.runAfter(0, internal.migrate.goals, { write: args.write, cursor: page.continueCursor });
    return report;
  },
});
