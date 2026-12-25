import { v } from "convex/values";
import { internalAction } from "../../convex/_generated/server";

export const send = internalAction({ args: { userId: v.id("users"), title: v.string(), body: v.string(), url: v.string() }, handler: async () => 0 });
