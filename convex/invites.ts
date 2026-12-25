import { v } from "convex/values";
import { internal } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import { checkPhoto } from "./checkIns";
import { activePartnership, fail, findUser, modeOf, nameOf, requireOwnGoal, requireUser } from "./lib/access";
import { pictureOf, planOf, setReminders } from "./lib/goalView";
import { notify } from "./lib/notify";
import { closeInvites, connect } from "./lib/partners";

const DAYS_VALID = 14;
const CAPTION_MAX = 140;
const MAX_OPEN = 10;
const askValue = v.union(v.literal("cheered"), v.literal("together"));

export const create = mutation({
  args: { goalId: v.id("goals"), ask: askValue, caption: v.string(), photoId: v.optional(v.id("_storage")) },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const goal = await requireOwnGoal(ctx, user, args.goalId);
    if (await activePartnership(ctx, user._id)) fail("You already have a partner. Share this goal from its own page.");
    const caption = args.caption.trim();
    if (!caption || caption.length > CAPTION_MAX) fail(`Write between 1 and ${CAPTION_MAX} letters.`);
    if (args.photoId) await checkPhoto(ctx, args.photoId);
    const now = Date.now();
    const open = await ctx.db.query("partner_invitations").withIndex("by_sender", (q) => q.eq("sender_id", user._id).eq("status", "pending")).collect();
    if (open.filter((invite) => (invite.expires_at ?? now + 1) > now).length >= MAX_OPEN) fail("You have ten open invites. Cancel one first.");
    const token = crypto.randomUUID();
    await ctx.db.insert("partner_invitations", {
      sender_id: user._id, invitation_token: token, status: "pending", goal_id: goal._id, ask: args.ask, message: caption, photo_id: args.photoId,
      expires_at: now + DAYS_VALID * 86_400_000, updated_at: now,
    });
    if (args.photoId) await ctx.scheduler.runAfter(DAYS_VALID * 86_400_000, internal.checkIns.expirePhoto, { photoId: args.photoId });
    return token;
  },
});

/** Anyone with the link can read this, so it never includes an email or a full name. */
export const preview = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const invite = await ctx.db.query("partner_invitations").withIndex("by_token", (q) => q.eq("invitation_token", args.token)).first();
    const viewer = await findUser(ctx);
    if (!invite) return { state: "gone" as const };
    const sender = await ctx.db.get(invite.sender_id);
    if (!sender || sender.account_status === "DELETED") return { state: "gone" as const };
    if (viewer && invite.claimed_by === viewer._id) return { state: invite.status === "accepted" ? ("joined" as const) : invite.status === "claimed" ? ("waiting" as const) : ("gone" as const), from: nameOf(sender) };
    if (invite.status !== "pending" || (invite.expires_at && invite.expires_at < Date.now())) return { state: "gone" as const };
    const goal = invite.goal_id ? await ctx.db.get(invite.goal_id) : null;
    const plan = goal ? planOf(goal) : null;
    return {
      state: viewer?._id === sender._id ? ("own" as const) : ("open" as const), from: nameOf(sender), caption: invite.message ?? null, ask: invite.ask ?? "cheered",
      goal: goal && plan ? { name: goal.name, picture: pictureOf(goal), days: plan.days, time: plan.time } : null,
      photoUrl: invite.photo_id ? await ctx.storage.getUrl(invite.photo_id) : null,
      viewerHasPartner: viewer ? Boolean(await activePartnership(ctx, viewer._id)) : false,
    };
  },
});

/** Saying yes holds the invite. Nothing private is shared until the sender confirms who it is. */
export const accept = mutation({
  args: { token: v.string(), as: askValue },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const invite = await ctx.db.query("partner_invitations").withIndex("by_token", (q) => q.eq("invitation_token", args.token)).first();
    if (!invite) fail("This invite can't be found.");
    if (invite.claimed_by === user._id && invite.status === "claimed") return;
    if (invite.status !== "pending" || (invite.expires_at && invite.expires_at < Date.now())) fail("This invite has already been used or has run out.");
    if (invite.sender_id === user._id) fail("This is your own invite. Send it to a friend.");
    if (await activePartnership(ctx, user._id)) fail("You already have a partner.");
    if (await activePartnership(ctx, invite.sender_id)) fail("They already have a partner.");
    const now = Date.now();
    await ctx.db.patch(invite._id, { status: "claimed", claimed_by: user._id, claimed_as: args.as, claimed_at: now, updated_at: now });
    await notify(ctx, { to: invite.sender_id, kind: "partner", key: `claim:${invite._id}`, title: `${nameOf(user)} said yes`, body: "Open DuoTrak to confirm it's them.", url: "/today" });
  },
});

export const decide = mutation({
  args: { inviteId: v.id("partner_invitations"), yes: v.boolean() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const invite = await ctx.db.get(args.inviteId);
    if (!invite || invite.sender_id !== user._id || invite.status !== "claimed" || !invite.claimed_by) fail("That invite can't be found.");
    const person = await ctx.db.get(invite.claimed_by);
    const now = Date.now();
    if (!args.yes || !person || person.account_status === "DELETED") {
      if (invite.photo_id) await ctx.storage.delete(invite.photo_id);
      await ctx.db.patch(invite._id, { status: "declined", photo_id: undefined, updated_at: now });
      return;
    }
    await connect(ctx, user, person);
    await ctx.db.patch(invite._id, { status: "accepted", receiver_id: person._id, accepted_at: now, updated_at: now });
    await closeInvites(ctx, user._id, invite._id);
    await closeInvites(ctx, person._id, invite._id);
    const goal = invite.goal_id ? await ctx.db.get(invite.goal_id) : null;
    if (goal && goal.user_id === user._id && modeOf(goal) === "solo") {
      await ctx.db.patch(goal._id, { support_mode: invite.claimed_as ?? "cheered", partner_user_id: person._id, updated_at: now });
      await setReminders(ctx, goal._id);
    }
    await notify(ctx, { to: person._id, kind: "partner", key: `connected:${invite._id}`, title: `You and ${nameOf(user)} are partners`, body: "See what's planned today.", url: "/partner" });
  },
});

export const cancel = mutation({
  args: { inviteId: v.id("partner_invitations") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const invite = await ctx.db.get(args.inviteId);
    if (!invite || invite.sender_id !== user._id) fail("That invite can't be found.");
    if (invite.status !== "pending") return;
    if (invite.photo_id) await ctx.storage.delete(invite.photo_id);
    await ctx.db.patch(invite._id, { status: "revoked", photo_id: undefined, updated_at: Date.now() });
  },
});
