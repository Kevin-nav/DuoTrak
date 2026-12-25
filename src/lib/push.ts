"use client";
import { isApple, isInstalled } from "./browser";

export type ReminderState = "on" | "off" | "blocked" | "install" | "never";
const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
/** The app's helper may still be starting on a first visit, and never starts in development, so don't wait for ever. */
const worker = () => Promise.race([navigator.serviceWorker.ready, new Promise<null>((done) => setTimeout(() => done(null), 4000))]);

export async function reminderState(): Promise<ReminderState> {
  if (!supported()) return isApple() && !isInstalled() ? "install" : "never";
  if (Notification.permission === "denied") return "blocked";
  if (Notification.permission !== "granted") return "off";
  const ready = await worker();
  return ready && (await ready.pushManager.getSubscription()) ? "on" : "off";
}
const toBytes = (text: string) => {
  const raw = atob(text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (text.length % 4)) % 4));
  return Uint8Array.from(raw, (letter) => letter.charCodeAt(0));
};
export async function startReminders(key: string, subscribe: (device: { endpoint: string; p256dh: string; auth: string }) => Promise<unknown>): Promise<ReminderState> {
  if (!supported()) return reminderState();
  const answer = await Notification.requestPermission();
  if (answer !== "granted") return answer === "denied" ? "blocked" : "off";
  const ready = await worker();
  if (!ready) return "off";
  const device = (await ready.pushManager.getSubscription()) ?? (await ready.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) }));
  const { keys } = device.toJSON();
  await subscribe({ endpoint: device.endpoint, p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" });
  return "on";
}
export async function stopReminders(unsubscribe: (endpoint: string) => Promise<unknown>) {
  try {
    const device = supported() ? await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() : null;
    if (!device) return;
    // Don't let a weak connection hold up signing out: once the phone itself unsubscribes, nothing can arrive.
    await Promise.race([unsubscribe(device.endpoint).catch(() => {}), new Promise((done) => setTimeout(done, 2500))]);
    await device.unsubscribe();
  } catch { /* nothing to turn off */ }
}
