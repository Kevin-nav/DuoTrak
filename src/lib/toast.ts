"use client";
import { ConvexError } from "convex/values";
import { useSyncExternalStore } from "react";

let current: { id: number; text: string } | null = null;
let timer: ReturnType<typeof setTimeout>;
const watchers = new Set<() => void>();
const set = (value: typeof current) => { current = value; watchers.forEach((tell) => tell()); };
export function toast(text: string) {
  clearTimeout(timer);
  set({ id: Date.now(), text });
  timer = setTimeout(() => set(null), 4500);
}
export const useToast = () => useSyncExternalStore((tell) => { watchers.add(tell); return () => watchers.delete(tell); }, () => current, () => null);

/** Our own messages are written for people. Anything else becomes a plain sentence. */
export const errorText = (error: unknown) => (error instanceof ConvexError && typeof error.data === "string" ? error.data : "That didn't work. Please try again.");
export const toastError = (error: unknown) => toast(errorText(error));
