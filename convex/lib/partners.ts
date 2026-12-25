import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { activePartnership, fail, modeOf } from "./access";
import { setReminders } from "./goalView";

export async function closeInvites(ctx: MutationCtx, userId: Id<"users">, except?: Id<"partner_invitations">) {
  const now = Date.now();
  for (const status of ["pending", "claimed"]) {
    const sent = await ctx.db.query("partner_invitations").withIndex("by_sender", (q) => q.eq("sender_id", userId).eq("status", status)).collect();
    const claimed = await ctx.db.query("partner_invitations").withIndex("by_claimed_by", (q) => q.eq("claimed_by", userId).eq("status", status)).collect();
    for (const invite of [...sent, ...claimed]) {
      if (invite._id === except) continue;
      if (invite.photo_id) await ctx.storage.delete(invite.photo_id);
      await ctx.db.patch(invite._id, { status: "revoked", photo_id: undefined, updated_at: now });
    }
  }
}

export async function connect(ctx: MutationCtx, a: Doc<"users">, b: Doc<"users">) {
  if (a._id === b._id) fail("You can't be your own partner.");
  if ((await activePartnership(ctx, a._id)) || (await activePartnership(ctx, b._id))) fail("One of you already has a partner.");
  const now = Date.now();
  const id = await ctx.db.insert("partnerships", { user1_id: a._id, user2_id: b._id, status: "active", start_date: now, updated_at: now });
  for (const [user, partner] of [[a, b], [b, a]])
    await ctx.db.patch(user._id, { account_status: "ACTIVE", partnership_status: "active", current_partner_id: partner._id, updated_at: now });
  return id;
}

/** Goals stay with whoever made them; sharing stops straight away. */
export async function endPartnership(ctx: MutationCtx, partnership: Doc<"partnerships">) {
  const now = Date.now();
  await ctx.db.patch(partnership._id, { status: "ended", end_date: now, updated_at: now });
  for (const userId of [partnership.user1_id, partnership.user2_id]) {
    if (await ctx.db.get(userId)) await ctx.db.patch(userId, { partnership_status: "no_partner", current_partner_id: undefined, updated_at: now });
    for (const goal of await ctx.db.query("goals").withIndex("by_partner", (q) => q.eq("partner_user_id", userId)).collect()) {
      if (modeOf(goal) === "solo") continue;
      await ctx.db.patch(goal._id, { support_mode: "solo", partner_user_id: undefined, updated_at: now });
      await setReminders(ctx, goal._id);
    }
  }
}
