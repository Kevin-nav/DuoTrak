"use client";
import { useSyncExternalStore } from "react";
import { localNow } from "../../packages/domain/src/plan";

const nothing = () => () => {};
const read = <T,>(fn: () => T, fallback: T) => { try { return fn(); } catch { return fallback; } };

export const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
/** The person's own day. Moves on by itself at midnight, and when the phone wakes up. */
export const useToday = () =>
  useSyncExternalStore((tell) => {
    const timer = setInterval(tell, 20_000);
    document.addEventListener("visibilitychange", tell);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tell); };
  }, () => localNow(Date.now(), timezone()).day, () => "");
export const useOnline = () =>
  useSyncExternalStore((tell) => {
    window.addEventListener("online", tell); window.addEventListener("offline", tell);
    return () => { window.removeEventListener("online", tell); window.removeEventListener("offline", tell); };
  }, () => navigator.onLine, () => true);
export const useStill = () =>
  useSyncExternalStore((tell) => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    query.addEventListener("change", tell);
    return () => query.removeEventListener("change", tell);
  }, () => matchMedia("(prefers-reduced-motion: reduce)").matches, () => false);

// ── Things kept on this phone ───────────────────────────────────────────
const PREFIX = "duotrak:";
export const keep = (key: string, value: unknown) => read(() => localStorage.setItem(PREFIX + key, JSON.stringify(value)), undefined);
export const recall = <T,>(key: string): T | null => read(() => JSON.parse(localStorage.getItem(PREFIX + key) ?? "null") as T | null, null);
export const drop = (key: string) => read(() => localStorage.removeItem(PREFIX + key), undefined);
/** Signing out leaves nothing personal behind on a shared phone. */
export const dropAll = () => read(() => { for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key); }, undefined);

// ── What this browser is ────────────────────────────────────────────────
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const isInstalled = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
/** Google refuses to sign people in inside other apps' built-in browsers. */
export const isInsideApp = () => /FBAN|FBAV|Instagram|Line\/|MicroMessenger|Snapchat|TikTok|musical_ly|Twitter|; wv\)/i.test(navigator.userAgent);
export const useBrowser = <T,>(fn: () => T, fallback: T) => useSyncExternalStore(nothing, () => read(fn, fallback), () => fallback);

type InstallPrompt = Event & { prompt: () => Promise<void> };
let installPrompt: InstallPrompt | null = null;
const installWatchers = new Set<() => void>();
const setPrompt = (value: InstallPrompt | null) => { installPrompt = value; installWatchers.forEach((tell) => tell()); };
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => { event.preventDefault(); setPrompt(event as InstallPrompt); });
  window.addEventListener("appinstalled", () => setPrompt(null));
}
export const useInstall = () => useSyncExternalStore((tell) => { installWatchers.add(tell); return () => installWatchers.delete(tell); }, () => installPrompt, () => null);
export async function install() { const prompt = installPrompt; setPrompt(null); await prompt?.prompt(); }
