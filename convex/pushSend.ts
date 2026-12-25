"use node";
import { sendNotification } from "web-push";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";

export const send = internalAction({
  args: { userId: v.id("users"), title: v.string(), body: v.string(), url: v.string() },
  handler: async (ctx, args): Promise<number> => {
    const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) return 0;
    const vapidDetails = { subject: VAPID_SUBJECT, publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY };
    let sent = 0;
    for (const device of await ctx.runQuery(internal.push.devices, { userId: args.userId })) {
      try {
        await sendNotification({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } }, JSON.stringify({ title: args.title, body: args.body, url: args.url }), { TTL: 3600, vapidDetails });
        sent += 1;
      } catch (error) {
        const code = (error as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await ctx.runMutation(internal.push.forget, { id: device._id });
        else console.error("Push failed", code ?? "no status");
      }
    }
    return sent;
  },
});
