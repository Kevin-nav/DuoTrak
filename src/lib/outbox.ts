"use client";
/**
 * Ticks are written to the phone first and sent after, so a tap always works, even with no internet or if the app is closed.
 * One entry per goal and day; the latest tap wins.
 */
import { ConvexError } from "convex/values";
import { useSyncExternalStore } from "react";
import { drop, keep, recall } from "./browser";

export type Entry = { goalId: string; day: string; /** null means "take it back" */ size: "full" | "small" | null; at: number };
type Send = (entry: Entry) => Promise<unknown>;

let owner = "";
let entries: Entry[] = [];
const watchers = new Set<() => void>();
const sending = new Set<string>();
const EMPTY: Entry[] = [];
const keyOf = (entry: Pick<Entry, "goalId" | "day">) => `${entry.goalId}:${entry.day}`;
function set(next: Entry[]) {
  entries = next;
  if (owner) { if (next.length) keep(`${owner}:outbox`, next); else drop(`${owner}:outbox`); }
  watchers.forEach((tell) => tell());
}
export function openOutbox(uid: string) {
  if (owner === uid) return;
  owner = uid;
  sending.clear();
  entries = uid ? recall<Entry[]>(`${uid}:outbox`) ?? [] : [];
  watchers.forEach((tell) => tell());
}
export const useOutbox = () => useSyncExternalStore((tell) => { watchers.add(tell); return () => watchers.delete(tell); }, () => entries, () => EMPTY);

/** When a tick was tapped in this visit, so its animation plays once and never on a later look. */
const tapped = new Map<string, number>();
export const tappedAt = (goalId: string, day: string) => tapped.get(`${goalId}:${day}`) ?? null;

export function put(entry: Omit<Entry, "at">) {
  const at = Date.now(), key = keyOf(entry);
  if (entry.size === null) tapped.delete(key);
  else if (!tapped.has(key)) { tapped.set(key, performance.now()); navigator.vibrate?.(18); }
  set([...entries.filter((row) => keyOf(row) !== key), { ...entry, at }]);
}
/** Sends what's waiting. Refused entries are removed and explained; anything else stays and is tried again. */
export async function flush(send: Send, refused: (message: string) => void) {
  const from = owner;
  await Promise.all(entries.filter((entry) => !sending.has(keyOf(entry))).map(async (entry) => {
    const key = keyOf(entry);
    sending.add(key);
    let again = false;
    try {
      await send(entry);
      if (owner !== from) return;
      again = entries.some((row) => keyOf(row) === key && row.at !== entry.at);
      set(entries.filter((row) => row !== entry && !(keyOf(row) === key && row.at === entry.at)));
    } catch (error) {
      if (owner === from && error instanceof ConvexError) { tapped.delete(key); set(entries.filter((row) => keyOf(row) !== key)); refused(String(error.data)); }
    } finally {
      sending.delete(key);
    }
    if (again) await flush(send, refused);
  }));
}
/** What the screen should show: the server's answer, with this phone's unsent taps on top. */
export function withOutbox<T extends { id: string; you: { size: "full" | "small"; at: number } | null }>(goal: T, waiting: Entry[], day: string): T {
  const entry = waiting.find((row) => row.goalId === goal.id && row.day === day);
  return entry ? { ...goal, you: entry.size ? { size: entry.size, at: goal.you?.at ?? entry.at } : null } : goal;
}
