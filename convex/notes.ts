/** Private notes. Earlier journal entries live in the same place, so nothing is lost. */
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { fail, findUser, partnerOf, requireUser } from "./lib/access";

const NOTE_MAX = 5000;
const privateSpace = (ctx: QueryCtx | MutationCtx, userId: Id<"users">) =>
  ctx.db.query("journal_spaces").withIndex("by_owner_type", (q) => q.eq("owner_user_id", userId).eq("type", "private")).first();
const recent = (ctx: QueryCtx, spaceId: Id<"journal_spaces">) =>
  ctx.db.query("journal_entries").withIndex("by_space_date", (q) => q.eq("space_id", spaceId)).order("desc").take(200);

export const list = query({
  args: {},
  handler: async (ctx) => {
    const user = await findUser(ctx);
    if (!user) return null;
    const space = await privateSpace(ctx, user._id);
    const link = await partnerOf(ctx, user._id);
    const sharedSpace = link && (await ctx.db.query("journal_spaces").withIndex("by_partnership_type", (q) => q.eq("partnership_id", link.partnership._id).eq("type", "shared")).first());
    const shape = (row: Awaited<ReturnType<typeof recent>>[number]) => ({ id: row._id, title: row.title, body: row.body, at: row.entry_date, mine: row.created_by === user._id });
    return {
      own: space ? (await recent(ctx, space._id)).filter((row) => !row.is_archived).map(shape) : [],
      shared: sharedSpace ? (await recent(ctx, sharedSpace._id)).filter((row) => !row.is_archived).map(shape) : [],
    };
  },
});

export const save = mutation({
  args: { noteId: v.optional(v.id("journal_entries")), text: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const text = args.text.trim();
    if (!text) fail("Write something first.");
    if (text.length > NOTE_MAX) fail("That note is too long. Split it in two.");
    const now = Date.now();
    const space = await privateSpace(ctx, user._id);
    if (args.noteId) {
      const note = await ctx.db.get(args.noteId);
      if (!note || note.space_id !== space?._id) fail("That note can't be found.");
      await ctx.db.patch(note._id, { body: text, updated_at: now });
      return note._id;
    }
    const spaceId = space?._id ?? (await ctx.db.insert("journal_spaces", { type: "private", name: "Private notes", owner_user_id: user._id, created_by: user._id, created_at: now, updated_at: now }));
    return await ctx.db.insert("journal_entries", { space_id: spaceId, title: "", body: text, entry_date: now, is_archived: false, created_by: user._id, created_at: now, updated_at: now });
  },
});

export const remove = mutation({
  args: { noteId: v.id("journal_entries") },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const note = await ctx.db.get(args.noteId);
    const space = await privateSpace(ctx, user._id);
    if (!note || note.space_id !== space?._id) fail("That note can't be found.");
    await ctx.db.patch(note._id, { is_archived: true, updated_at: Date.now() });
  },
});
