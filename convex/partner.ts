import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { addDays, localNow } from "../packages/domain/src/plan";
import { checkDay, fail, findUser, modeOf, nameOf, partnerOf, requirePartner, requireUser } from "./lib/access";
import { dayRecord, isActive, isDue, pictureOf, planOf } from "./lib/goalView";
import { notify } from "./lib/notify";
import { endPartnership } from "./lib/partners";

const DAY_MS = 86_400_000;
const MESSAGE_MAX = 1000;
const MESSAGES_SHOWN = 60;

export const get = query({
  args: { today: v.string() },
  handler: async (ctx, args) => {
    const user = await findUser(ctx);
    if (!user) return null;
    checkDay(args.today);
    const link = await partnerOf(ctx, user._id);
    if (!link) {
      const invites = await ctx.db.query("partner_invitations").withIndex("by_sender", (q) => q.eq("sender_id", user._id).eq("status", "pending")).collect();
      const open = invites.filter((invite) => !invite.expires_at || invite.expires_at > Date.now());
      const waiting = await ctx.db.query("partner_invitations").withIndex("by_claimed_by", (q) => q.eq("claimed_by", user._id).eq("status", "claimed")).first();
      return { partner: null, waitingFor: waiting ? nameOf(await ctx.db.get(waiting.sender_id)) : null, invites: await Promise.all(open.map(async (invite) => ({ id: invite._id, token: invite.invitation_token, goalName: invite.goal_id ? (await ctx.db.get(invite.goal_id))?.name ?? null : null, sentAt: invite._creationTime }))) };
    }
    const { partner, partnership } = link;
    // Their day, not yours: a partner abroad may already be on tomorrow.
    const theirDay = localNow(Date.now(), partner.timezone).day;
    const [shared, mineShared] = await Promise.all([
      ctx.db.query("goals").withIndex("by_partner", (q) => q.eq("partner_user_id", user._id)).collect(),
      ctx.db.query("goals").withIndex("by_partner", (q) => q.eq("partner_user_id", partner._id)).collect(),
    ]);
    const visible = [
      ...shared.filter((goal) => goal.user_id === partner._id && modeOf(goal) !== "solo"),
      ...mineShared.filter((goal) => goal.user_id === user._id && modeOf(goal) === "together"),
    ].filter(isActive);
    const goals = [];
    for (const goal of visible) {
      const record = await dayRecord(ctx, goal._id, theirDay);
      const tick = record.ticks.find((row) => row.user_id === partner._id);
      if (!tick && !(await isDue(ctx, goal, partner._id, theirDay))) continue;
      goals.push({
        id: goal._id, name: goal.name, picture: pictureOf(goal), time: planOf(goal).time, together: modeOf(goal) === "together", day: theirDay,
        doneAt: tick?.created_at ?? null, photoUrl: tick?.photo_id ? await ctx.storage.getUrl(tick.photo_id) : null,
        cheered: record.cheers.some((row) => row.kind === "cheer" && row.from_user_id === user._id),
        nudged: record.cheers.some((row) => row.kind === "nudge" && row.from_user_id === user._id),
      });
    }
    const latest = await ctx.db.query("check_ins").withIndex("by_user_day", (q) => q.eq("user_id", partner._id)).order("desc").first();
    const seen = Math.max(partner.last_activity_at ?? 0, latest?.created_at ?? 0, partnership.start_date);
    return {
      partner: { name: nameOf(partner), since: partnership.start_date, lastSeen: seen, quietDays: Math.floor((Date.now() - seen) / DAY_MS) },
      goals: goals.sort((a, b) => a.time.localeCompare(b.time)), sharesNothing: visible.length === 0,
    };
  },
});

async function send(ctx: MutationCtx, user: Doc<"users">, goalId: Doc<"goals">["_id"], day: string, kind: "cheer" | "nudge") {
  const { partner } = await requirePartner(ctx, user._id);
  const goal = await ctx.db.get(goalId);
  const theirs = goal && modeOf(goal) !== "solo" && ((goal.user_id === partner._id && goal.partner_user_id === user._id) || (modeOf(goal) === "together" && goal.user_id === user._id && goal.partner_user_id === partner._id));
  if (!goal || !theirs) fail("That goal can't be found.");
  const theirDay = localNow(Date.now(), partner.timezone).day;
  if (day !== theirDay && day !== addDays(theirDay, -1)) fail("That day has passed.");
  const record = await dayRecord(ctx, goal._id, day);
  const done = record.ticks.some((row) => row.user_id === partner._id);
  if (kind === "cheer" && !done) fail(`${nameOf(partner)} hasn't done this one yet.`);
  if (kind === "nudge" && done) fail(`${nameOf(partner)} already did it.`);
  if (record.cheers.some((row) => row.kind === kind && row.from_user_id === user._id)) return;
  if (kind === "nudge") {
    if (!(await isDue(ctx, goal, partner._id, day))) fail("This one isn't planned for today.");
    const recent = await ctx.db.query("cheers").withIndex("by_from_created", (q) => q.eq("from_user_id", user._id).gte("created_at", Date.now() - DAY_MS)).collect();
    if (recent.some((row) => row.kind === "nudge")) fail("One nudge a day is enough.");
  }
  await ctx.db.insert("cheers", { goal_id: goal._id, from_user_id: user._id, to_user_id: partner._id, day, kind, created_at: Date.now() });
  await notify(ctx, {
    to: partner._id, kind, key: `${kind}:${goal._id}:${day}:${user._id}`,
    title: kind === "cheer" ? `${nameOf(user)} cheered for you` : `${nameOf(user)} is rooting for you`,
    body: kind === "cheer" ? goal.name : `${goal.name}. Even the small version counts.`, url: "/today",
  });
}
export const cheer = mutation({ args: { goalId: v.id("goals"), day: v.string() }, handler: async (ctx, args) => send(ctx, await requireUser(ctx), args.goalId, args.day, "cheer") });
export const nudge = mutation({ args: { goalId: v.id("goals"), day: v.string() }, handler: async (ctx, args) => send(ctx, await requireUser(ctx), args.goalId, args.day, "nudge") });

export const leave = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const { partnership } = await requirePartner(ctx, user._id);
    await endPartnership(ctx, partnership);
  },
});

// ── Messages ────────────────────────────────────────────────────────────
const conversationOf = (ctx: QueryCtx | MutationCtx, partnership: Doc<"partnerships">) =>
  ctx.db.query("conversations").withIndex("by_partnership", (q) => q.eq("partnership_id", partnership._id)).first();

export const messages = query({
  args: {},
  handler: async (ctx) => {
    const user = await findUser(ctx);
    const link = user && (await partnerOf(ctx, user._id));
    const conversation = link && (await conversationOf(ctx, link.partnership));
    if (!user || !conversation) return [];
    const rows = await ctx.db.query("messages").withIndex("by_conversation", (q) => q.eq("conversation_id", conversation._id)).order("desc").take(MESSAGES_SHOWN);
    return rows.filter((row) => !row.is_deleted).reverse().map((row) => ({
      id: row._id, mine: row.sender_id === user._id, text: row.content, at: row.created_at,
      files: (row.attachments ?? []).map((file) => ({ type: file.type, url: file.url, name: file.name ?? "File" })),
    }));
  },
});

export const unread = query({
  args: {},
  handler: async (ctx) => {
    const user = await findUser(ctx);
    const link = user && (await partnerOf(ctx, user._id));
    const conversation = link && (await conversationOf(ctx, link.partnership));
    if (!user || !conversation || !link) return 0;
    return link.partnership.user1_id === user._id ? conversation.user1_unread_count : conversation.user2_unread_count;
  },
});

export const say = mutation({
  args: { text: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const { partner, partnership } = await requirePartner(ctx, user._id);
    const text = args.text.trim();
    if (!text) fail("Write something first.");
    if (text.length > MESSAGE_MAX) fail("That's a bit long. Split it in two.");
    const now = Date.now();
    const first = partnership.user1_id === user._id;
    let conversation = await conversationOf(ctx, partnership);
    if (!conversation) {
      const id = await ctx.db.insert("conversations", { partnership_id: partnership._id, user1_unread_count: 0, user2_unread_count: 0, created_at: now, updated_at: now });
      conversation = (await ctx.db.get(id))!;
    }
    await ctx.db.insert("messages", { conversation_id: conversation._id, sender_id: user._id, content: text, message_type: "text", status: "sent", is_deleted: false, created_at: now, updated_at: now });
    await ctx.db.patch(conversation._id, {
      last_message_text: text.slice(0, 120), last_message_at: now, last_message_sender_id: user._id, updated_at: now,
      user1_unread_count: conversation.user1_unread_count + (first ? 0 : 1), user2_unread_count: conversation.user2_unread_count + (first ? 1 : 0),
    });
    await ctx.db.patch(user._id, { last_activity_at: now });
    await notify(ctx, { to: partner._id, kind: "message", key: `message:${now}:${user._id}`, title: nameOf(user), body: text.slice(0, 120), url: "/partner" });
  },
});

export const markRead = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const link = await partnerOf(ctx, user._id);
    const conversation = link && (await conversationOf(ctx, link.partnership));
    if (!link || !conversation) return;
    const first = link.partnership.user1_id === user._id;
    if ((first ? conversation.user1_unread_count : conversation.user2_unread_count) === 0) return;
    await ctx.db.patch(conversation._id, first ? { user1_unread_count: 0, user1_last_read_at: Date.now() } : { user2_unread_count: 0, user2_last_read_at: Date.now() });
  },
});
