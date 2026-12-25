/** Every public function finds its user and checks permission here. Nothing trusts a user id sent by the browser. */
import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { addDays, isDayKey, localNow } from "../../packages/domain/src/plan";

type Ctx = QueryCtx | MutationCtx;

/** Plain Error messages are hidden from people in production; ConvexError messages are not. */
export function fail(message: string): never {
  throw new ConvexError(message);
}

export async function findUser(ctx: Ctx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  const user = await ctx.db.query("users").withIndex("by_firebase_uid", (q) => q.eq("firebase_uid", identity.subject)).unique();
  return user && user.account_status !== "DELETED" ? user : null;
}
export async function requireUser(ctx: Ctx) {
  return (await findUser(ctx)) ?? fail("Please sign in again.");
}

export async function activePartnership(ctx: Ctx, userId: Id<"users">) {
  const first = await ctx.db.query("partnerships").withIndex("by_user1", (q) => q.eq("user1_id", userId)).collect();
  const second = await ctx.db.query("partnerships").withIndex("by_user2", (q) => q.eq("user2_id", userId)).collect();
  return [...first, ...second].find((row) => row.status === "active") ?? null;
}
/** The partnership record decides who is a partner, not the copy kept on the user. */
export async function partnerOf(ctx: Ctx, userId: Id<"users">) {
  const partnership = await activePartnership(ctx, userId);
  if (!partnership) return null;
  const partner = await ctx.db.get(partnership.user1_id === userId ? partnership.user2_id : partnership.user1_id);
  return partner && partner.account_status !== "DELETED" ? { partnership, partner } : null;
}
export async function requirePartner(ctx: Ctx, userId: Id<"users">) {
  return (await partnerOf(ctx, userId)) ?? fail("You don't have a partner yet.");
}

export const modeOf = (goal: Doc<"goals">) => (goal.partner_user_id ? goal.support_mode ?? "solo" : "solo");

export async function requireOwnGoal(ctx: Ctx, user: Doc<"users">, goalId: Id<"goals">) {
  const goal = await ctx.db.get(goalId);
  if (!goal || goal.user_id !== user._id) fail("That goal can't be found.");
  return goal;
}
/** Someone who does this goal: its owner, or a partner doing it together. */
export async function requireDoer(ctx: Ctx, user: Doc<"users">, goalId: Id<"goals">) {
  const goal = await ctx.db.get(goalId);
  const allowed = goal && (goal.user_id === user._id || (modeOf(goal) === "together" && goal.partner_user_id === user._id));
  if (!goal || !allowed) fail("That goal can't be found.");
  return goal;
}

export const nameOf = (user: Doc<"users"> | null) => {
  const name = (user?.nickname || user?.full_name || "").trim().split(/\s+/)[0];
  return name || "Your friend";
};
/** Reads take the day from the phone, but only within a day of the server's own clock. */
export function checkDay(day: string) {
  const utc = localNow(Date.now(), "UTC").day;
  if (!isDayKey(day) || day < addDays(utc, -1) || day > addDays(utc, 1)) fail("Your phone's date looks wrong.");
  return day;
}
