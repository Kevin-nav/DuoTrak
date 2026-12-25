"use client";
import { useEffect } from "react";

/** Lets the app open with no internet and receive reminders. Left out in development, where it would show old pages. */
export function Worker() {
  useEffect(() => { if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => {}); }, []);
  return null;
}
