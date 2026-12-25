"use client";
/** Five counts and nothing else: no names, emails, goal text or links. Off unless a PostHog key is set. */
import { keep, recall } from "./browser";

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
export function count(event: "goal_saved" | "first_tick" | "invite_made" | "invite_accepted" | "both_did_it") {
  if (!KEY) return;
  const id = recall<string>("visitor") ?? crypto.randomUUID();
  keep("visitor", id);
  void fetch(`${HOST}/capture/`, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ api_key: KEY, event, distinct_id: id, properties: { $ip: null, $process_person_profile: false } }) }).catch(() => {});
}
