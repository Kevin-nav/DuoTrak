"use client";
import { useEffect, useState } from "react";
import { install, isApple, isInstalled, keep, recall, useBrowser, useInstall } from "@/lib/browser";
import { usePushKey, useSubscribe } from "@/lib/data";
import { reminderState, startReminders, type ReminderState } from "@/lib/push";
import { toast } from "@/lib/toast";
import { ActionButton } from "./ui";

export function useReminders() {
  const key = usePushKey();
  const subscribe = useSubscribe();
  const [state, setState] = useState<ReminderState | null>(null);
  useEffect(() => { let current = true; void reminderState().then((next) => { if (current) setState(next); }); return () => { current = false; }; }, []);
  return {
    /** Null while we find out. "never" also covers the server having no push keys yet. */
    state: key === undefined ? null : key === null ? ("never" as const) : state,
    turnOn: async () => {
      const next = await startReminders(key ?? "", subscribe);
      setState(next);
      if (next === "on") toast("Reminders are on");
      return next;
    },
    refresh: async () => setState(await reminderState()),
  };
}

/** iPhones only allow reminders from an app on the Home Screen, so show how at the moment it matters. */
export const AppleSteps = () => (
  <ol className="stack list-none">
    {[["1", <>Tap <b>Share</b> <ShareGlyph /> in Safari</>], ["2", <>Choose <b>Add to Home Screen</b></>], ["3", <>Open DuoTrak from there and turn reminders on</>]].map(([number, text]) => (
      <li key={number as string} className="flex items-center gap-3"><span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-gold font-extrabold">{number}</span><span>{text}</span></li>
    ))}
  </ol>
);
const ShareGlyph = () => <svg viewBox="0 0 24 24" className="inline w-5 align-text-bottom" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1" /></svg>;

/** Asked right after someone picks a time, because that's when a reminder makes sense. */
export function ReminderCard({ when }: { when: string }) {
  const { state, turnOn } = useReminders();
  const [steps, setSteps] = useState(false);
  if (state === "off") return <div className="note flex items-center justify-between gap-3"><b>Want a nudge at {when}?</b><ActionButton className="btn btn-small btn-white" run={turnOn}>Remind me</ActionButton></div>;
  if (state === "install") return <div className="note stack"><div className="flex items-center justify-between gap-3"><b>Want a nudge at {when}?</b>{!steps && <button type="button" className="btn btn-small btn-white" onClick={() => setSteps(true)}>Show me how</button>}</div>{steps && <AppleSteps />}</div>;
  return null;
}

/** Offered once, after the first tick of a day. */
export function InstallCard() {
  const prompt = useInstall();
  const [hidden, setHidden] = useState(false);
  const wanted = useBrowser(() => !recall("no-install") && !isInstalled(), false);
  const apple = useBrowser(() => isApple() && /Safari/.test(navigator.userAgent), false);
  if (!wanted || hidden || (!prompt && !apple)) return null;
  const close = () => { keep("no-install", true); setHidden(true); };
  return (
    <div className="note stack"><div><b>Keep DuoTrak on your phone</b><p className="quiet">It opens like any other app.</p></div>
      {prompt ? <button type="button" className="btn btn-white" onClick={() => { void install(); close(); }}>Add it</button> : <AppleSteps />}
      <button type="button" className="btn btn-plain btn-small" onClick={close}>No thanks</button>
    </div>
  );
}
