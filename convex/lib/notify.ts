import { internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { isQuiet, localNow, momentOf } from "../../packages/domain/src/plan";

export const QUIET_START = "21:30";
export const QUIET_END = "07:30";
const DAILY_LIMIT = 3;
const MESSAGE_GAP_MS = 10 * 60_000;
export type NoticeKind = "reminder" | "tick" | "cheer" | "nudge" | "message" | "partner";

/** The only way anything reaches someone's phone. Returns whether it was sent. */
export async function notify(ctx: MutationCtx, notice: { to: Id<"users">; kind: NoticeKind; key: string; title: string; body: string; url: string }) {
  const user = await ctx.db.get(notice.to);
  if (!user || !user.notifications_enabled || user.account_status === "DELETED") return false;
  const now = Date.now();
  const local = localNow(now, user.timezone);
  const settings = await ctx.db.query("notification_preferences").withIndex("by_user", (q) => q.eq("user_id", user._id)).first();
  const quiet = settings?.quiet_hours_enabled !== false && isQuiet(local.time, settings?.quiet_hours_start ?? QUIET_START, settings?.quiet_hours_end ?? QUIET_END);
  // A reminder's time was chosen by the person, so quiet hours don't silence it.
  if (quiet && notice.kind !== "reminder") return false;

  const today = await ctx.db.query("notifications")
    .withIndex("by_user_created", (q) => q.eq("user_id", user._id).gte("created_at", momentOf(local.day, "00:00", user.timezone))).collect();
  const sent = today.filter((row) => row.category === "push");
  if (sent.some((row) => row.related_entity_id === notice.key)) return false;
  if (notice.kind === "message" && sent.some((row) => row.type === "message" && now - row.created_at < MESSAGE_GAP_MS)) return false;
  if (["tick", "cheer", "nudge"].includes(notice.kind) && sent.filter((row) => ["tick", "cheer", "nudge", "reminder"].includes(row.type)).length >= DAILY_LIMIT) return false;

  await ctx.db.insert("notifications", {
    user_id: user._id, type: notice.kind, category: "push", title: notice.title, message: notice.body, priority: "medium",
    actionable: true, related_entity_id: notice.key, created_at: now, updated_at: now,
  });
  await ctx.scheduler.runAfter(0, internal.pushSend.send, { userId: user._id, title: notice.title, body: notice.body, url: notice.url });
  return true;
}
