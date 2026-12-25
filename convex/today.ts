import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { query } from "./_generated/server";
import { addDays, isPlanned, nextDay, weekday, weekStart, type Mode, type Picture } from "../packages/domain/src/plan";
import { checkDay, findUser, modeOf, nameOf, partnerOf } from "./lib/access";
import { dayRecord, goalCard, goalsFor, isActive, isDue, movedHere, pictureOf, planOf, type GoalCard } from "./lib/goalView";

export const get = query({
  args: { today: v.string() },
  handler: async (ctx, args) => {
    const user = await findUser(ctx);
    if (!user) return null;
    const today = checkDay(args.today);
    const yesterday = addDays(today, -1);
    const all = await goalsFor(ctx, user._id);
    const active = all.filter(isActive);
    const [link, claims, waiting] = await Promise.all([
      partnerOf(ctx, user._id),
      ctx.db.query("partner_invitations").withIndex("by_sender", (q) => q.eq("sender_id", user._id).eq("status", "claimed")).collect(),
      ctx.db.query("partner_invitations").withIndex("by_claimed_by", (q) => q.eq("claimed_by", user._id).eq("status", "claimed")).first(),
    ]);

    const due: GoalCard[] = [];
    // Someone who starts a goal late in the day hasn't missed anything, so the first day never counts against them.
    const missed: { id: Id<"goals">; name: string; picture: Picture; small: string; day: string; canMove: boolean }[] = [];
    for (const goal of active) {
      if (await isDue(ctx, goal, user._id, today)) due.push(await goalCard(ctx, goal, user._id, today));
      if (yesterday > planOf(goal).startDay && (isPlanned(planOf(goal), yesterday) || (await movedHere(ctx, goal._id, user._id, yesterday)))) {
        const record = await dayRecord(ctx, goal._id, yesterday);
        const sorted = record.ticks.some((row) => row.user_id === user._id) || record.missed.some((row) => row.user_id === user._id);
        if (!sorted) missed.push({ id: goal._id, name: goal.name, picture: pictureOf(goal), small: goal.minimum_action ?? "just five minutes of it", day: yesterday, canMove: !isPlanned(planOf(goal), today) });
      }
    }
    const upcoming = active.map((goal) => ({ name: goal.name, time: planOf(goal).time, day: nextDay(planOf(goal), today, false) }))
      .filter((goal): goal is { name: string; time: string; day: string } => Boolean(goal.day))
      .sort((a, b) => `${a.day}${a.time}`.localeCompare(`${b.day}${b.time}`));

    // What the partner chose to share: goals they asked you to cheer.
    const news: { goalId: Id<"goals">; day: string; name: string; picture: Picture; at: number; cheered: boolean }[] = [];
    if (link) {
      const theirs = await ctx.db.query("goals").withIndex("by_partner", (q) => q.eq("partner_user_id", user._id)).collect();
      for (const goal of theirs.filter((row) => modeOf(row) === "cheered" && row.user_id === link.partner._id)) {
        for (const day of [today, yesterday]) {
          const record = await dayRecord(ctx, goal._id, day);
          const tick = record.ticks.find((row) => row.user_id === goal.user_id);
          if (!tick) continue;
          news.push({ goalId: goal._id, day, name: goal.name, picture: pictureOf(goal), at: tick.created_at, cheered: record.cheers.some((row) => row.kind === "cheer" && row.from_user_id === user._id) });
          break;
        }
      }
    }
    return {
      name: nameOf(user),
      partnerName: link ? nameOf(link.partner) : null,
      hasGoals: all.length > 0,
      due: due.sort((a, b) => a.time.localeCompare(b.time)),
      missed,
      next: upcoming[0] ?? null,
      news: news.sort((a, b) => b.at - a.at).slice(0, 3),
      requests: await Promise.all(claims.map(async (invite) => {
        const person = invite.claimed_by ? await ctx.db.get(invite.claimed_by) : null;
        const goal = invite.goal_id ? await ctx.db.get(invite.goal_id) : null;
        return { inviteId: invite._id, name: nameOf(person), email: person?.email ?? "", as: invite.claimed_as ?? "cheered", goalName: goal?.name ?? null };
      })),
      waitingFor: waiting ? nameOf(await ctx.db.get(waiting.sender_id)) : null,
      recapReady: weekday(today) === 6 || weekday(today) === 0,
    };
  },
});

/** Sunday shows the week that is ending. Any other day shows the week before. */
export const recap = query({
  args: { today: v.string() },
  handler: async (ctx, args) => {
    const user = await findUser(ctx);
    if (!user) return null;
    const today = checkDay(args.today);
    const start = weekday(today) === 6 ? weekStart(today) : addDays(weekStart(today), -7);
    const end = addDays(start, 6);
    const link = await partnerOf(ctx, user._id);
    const rows: { id: Id<"goals">; name: string; picture: Picture; mode: Mode; partnerName: string | null; done: number; planned: number; together: number }[] = [];
    for (const goal of await goalsFor(ctx, user._id)) {
      const plan = planOf(goal);
      const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
      const [ticks, cheers] = await Promise.all([
        ctx.db.query("check_ins").withIndex("by_goal_day", (q) => q.eq("goal_id", goal._id).gte("day", start).lte("day", end)).collect(),
        ctx.db.query("cheers").withIndex("by_goal_day", (q) => q.eq("goal_id", goal._id).gte("day", start).lte("day", end)).collect(),
      ]);
      const mine = new Set(ticks.filter((row) => row.user_id === user._id).map((row) => row.day));
      const other = goal.user_id === user._id ? goal.partner_user_id : goal.user_id;
      const mode = modeOf(goal);
      const theirs = new Set(mode === "together" ? ticks.filter((row) => row.user_id === other).map((row) => row.day) : cheers.filter((row) => row.kind === "cheer" && row.from_user_id === other).map((row) => row.day));
      const planned = isActive(goal) ? days.filter((day) => isPlanned(plan, day)).length : mine.size;
      if (!planned && !mine.size) continue;
      rows.push({ id: goal._id, name: goal.name, picture: pictureOf(goal), mode, partnerName: mode === "solo" || !link ? null : nameOf(link.partner), done: mine.size, planned: Math.max(planned, mine.size), together: [...mine].filter((day) => theirs.has(day)).length });
    }
    const sum = (key: "done" | "planned" | "together") => rows.reduce((total, row) => total + row[key], 0);
    return { start, end, rows, done: sum("done"), planned: sum("planned"), together: sum("together"), partnerName: link ? nameOf(link.partner) : null };
  },
});
