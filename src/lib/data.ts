"use client";
/** Screens use these hooks and never call the backend directly. */
import { useAction, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useMemo } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { count } from "./analytics";
import { keep, recall, useToday } from "./browser";
import { put, useOutbox, withOutbox } from "./outbox";
import { useSession } from "./session";

export type GoalId = Id<"goals">;
export type Today = NonNullable<FunctionReturnType<typeof api.today.get>>;
export type Goal = NonNullable<FunctionReturnType<typeof api.myGoals.list>>[number];
export type GoalDetail = NonNullable<FunctionReturnType<typeof api.myGoals.get>>;
export type PartnerPage = NonNullable<FunctionReturnType<typeof api.partner.get>>;

/** Live data when there is any, otherwise the last copy kept on this phone. */
function useKept<T>(name: string, live: T | null | undefined): T | undefined {
  const { uid } = useSession();
  const key = uid ? `${uid}:${name}` : null;
  const saved = useMemo(() => (key ? recall<T>(key) : null), [key]);
  useEffect(() => { if (key && live) keep(key, live); }, [key, live]);
  return live ?? saved ?? undefined;
}

export function useTodayPage() {
  const day = useToday();
  const waiting = useOutbox();
  const page = useKept(`today:${day}`, useQuery(api.today.get, { today: day }));
  return useMemo(() => page && { ...page, day, due: page.due.map((goal) => withOutbox(goal, waiting, day)) }, [page, waiting, day]);
}
export function useGoals() {
  const day = useToday();
  return useKept("goals", useQuery(api.myGoals.list, { today: day }));
}
export function useGoal(goalId: GoalId) {
  const day = useToday();
  const waiting = useOutbox();
  const page = useKept(`goal:${goalId}:${day}`, useQuery(api.myGoals.get, { goalId, today: day }));
  return useMemo(() => page && { ...withOutbox(page, waiting, day), day }, [page, waiting, day]);
}
export const useRecap = () => { const day = useToday(); return useKept(`recap:${day}`, useQuery(api.today.recap, { today: day })); };
export const usePartner = () => { const day = useToday(); return useKept("partner", useQuery(api.partner.get, { today: day })); };
export const useMessages = () => useKept("messages", useQuery(api.partner.messages, {}));
export const useUnread = () => useQuery(api.partner.unread, {}) ?? 0;
export const useMe = () => useKept("me", useQuery(api.account.me, {}));
export const useNotes = () => useKept("notes", useQuery(api.notes.list, {}));
export const useBudget = (goalId: GoalId) => { const day = useToday(); return useQuery(api.budget.get, { goalId, today: day }) ?? undefined; };
export const useInvite = (token: string) => useQuery(api.invites.preview, { token });
export const usePushKey = () => useQuery(api.push.key, {});

export function useTick() {
  const day = useToday();
  return useMemo(() => ({
    tick: (goalId: GoalId, size: "full" | "small" = "full") => {
      put({ goalId, day, size });
      if (!recall("ticked")) { keep("ticked", true); count("first_tick"); }
    },
    undo: (goalId: GoalId) => put({ goalId, day, size: null }),
  }), [day]);
}
export const useCreateGoal = () => useMutation(api.myGoals.create);
export const useChangeGoal = () => useMutation(api.myGoals.change);
export const useSetGoalState = () => useMutation(api.myGoals.setState);
export const useResolveMissed = () => useMutation(api.checkIns.resolveMissed);
export const useDraftPlan = () => useAction(api.ai.draftPlan);
export const useCheer = () => useMutation(api.partner.cheer);
export const useNudge = () => useMutation(api.partner.nudge);
export const useSay = () => useMutation(api.partner.say);
export const useMarkRead = () => useMutation(api.partner.markRead);
export const useLeavePartner = () => useMutation(api.partner.leave);
export const useCreateInvite = () => useMutation(api.invites.create);
export const useAcceptInvite = () => useMutation(api.invites.accept);
export const useDecideInvite = () => useMutation(api.invites.decide);
export const useCancelInvite = () => useMutation(api.invites.cancel);
export const useSaveNote = () => useMutation(api.notes.save);
export const useRemoveNote = () => useMutation(api.notes.remove);
export const useSaveMe = () => useMutation(api.account.save);
export const useDeleteAccount = () => useMutation(api.account.remove);
export const useAddEntry = () => useMutation(api.budget.add);
export const useRemoveEntry = () => useMutation(api.budget.remove);
export const useSubscribe = () => useMutation(api.push.subscribe);
export const useUnsubscribe = () => {
  const run = useMutation(api.push.unsubscribe);
  return useMemo(() => (endpoint: string) => run({ endpoint }), [run]);
};

async function upload(getUrl: () => Promise<string>, photo: Blob) {
  const answer = await fetch(await getUrl(), { method: "POST", headers: { "Content-Type": photo.type }, body: photo });
  if (!answer.ok) throw new Error("upload failed");
  return ((await answer.json()) as { storageId: Id<"_storage"> }).storageId;
}
export function useUpload() {
  const getUrl = useMutation(api.checkIns.photoUploadUrl);
  return (photo: Blob) => upload(() => getUrl({}), photo);
}
export function useAddPhoto() {
  const send = useUpload();
  const attach = useMutation(api.checkIns.addPhoto);
  return async (goalId: GoalId, photo: Blob) => attach({ goalId, photoId: await send(photo) });
}
