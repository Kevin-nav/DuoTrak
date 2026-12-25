"use client";
import Link from "next/link";
import { useState } from "react";
import { timeText } from "../../../../packages/domain/src/plan";
import { Face } from "@/components/art";
import { AppleSteps, useReminders } from "@/components/reminders";
import { ActionButton, Back, ConfirmButton, Loading, Screen } from "@/components/ui";
import { dropAll } from "@/lib/browser";
import { signOut as leaveGoogle } from "@/lib/auth";
import { useDeleteAccount, useLeavePartner, useMe, useNotes, useSaveMe, useUnsubscribe } from "@/lib/data";
import { signOut } from "@/lib/session";
import { toast, toastError } from "@/lib/toast";

type Open = "name" | "quiet" | "partner" | "delete" | null;
export default function YouPage() {
  const me = useMe();
  const notes = useNotes();
  const save = useSaveMe();
  const leave = useLeavePartner();
  const unsubscribe = useUnsubscribe();
  const removeAccount = useDeleteAccount();
  const [open, setOpen] = useState<Open>(null);
  const [name, setName] = useState("");
  const [word, setWord] = useState("");
  if (!me) return <Loading />;
  const toggle = (part: Open) => setOpen(open === part ? null : part);
  const since = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(me.since);
  const set = (change: Parameters<typeof save>[0]) => save(change).catch(toastError);
  return (
    <Screen><Back href="/today">Today</Back>
      <header className="flex items-center gap-3"><Face who="u" size={64} /><div className="min-w-0"><h1 className="text-[24px]">{me.name}</h1><p className="quiet break-words">{me.ticks} {me.ticks === 1 ? "tick" : "ticks"} since {since}</p></div></header>
      <div>
        <Link href="/you/notes" className="line"><span>Private notes</span><span>{notes ? notes.own.length || "None yet" : ""}</span></Link>
        <Reminders on={me.remindersOn} set={(on) => set({ remindersOn: on })} />
        <button type="button" className="line" aria-expanded={open === "quiet"} onClick={() => toggle("quiet")}><span>Quiet hours</span><span>{me.quietOn ? `${timeText(me.quietStart)} to ${timeText(me.quietEnd)}` : "Off"}</span></button>
        {open === "quiet" && <div className="note stack my-3"><p className="quiet">Nothing from your partner arrives in these hours. Your own reminders still do.</p>
          <div className="flex items-center justify-between"><b id="quiet-label">Quiet hours</b><button type="button" className="switch" role="switch" aria-checked={me.quietOn} aria-labelledby="quiet-label" onClick={() => set({ quietOn: !me.quietOn })} /></div>
          {me.quietOn && <div className="grid grid-cols-2 gap-2"><label className="quiet">From<input type="time" className="field" value={me.quietStart} onChange={(event) => { if (event.target.value) void set({ quietStart: event.target.value }); }} /></label><label className="quiet">Until<input type="time" className="field" value={me.quietEnd} onChange={(event) => { if (event.target.value) void set({ quietEnd: event.target.value }); }} /></label></div>}
        </div>}
        <button type="button" className="line" aria-expanded={open === "name"} onClick={() => { setName(me.name); toggle("name"); }}><span>Your name</span><span>{me.name}</span></button>
        {open === "name" && <form className="note stack my-3" onSubmit={(event) => event.preventDefault()}><p className="quiet">What your partner sees, and what your invites say.</p><input className="field" aria-label="Your name" autoFocus maxLength={40} value={name} onChange={(event) => setName(event.target.value)} /><ActionButton className="btn btn-dark" disabled={!name.trim()} run={() => save({ name })} onDone={() => { setOpen(null); toast("Saved"); }}>Save</ActionButton></form>}
        {me.partnerName ? <button type="button" className="line" aria-expanded={open === "partner"} onClick={() => toggle("partner")}><span>Your partner</span><span>{me.partnerName}</span></button> : <Link href="/partner" className="line"><span>Your partner</span><span>None yet</span></Link>}
        {open === "partner" && me.partnerName && <div className="my-3"><ConfirmButton className="btn btn-white w-full" ask={<><b>Stop being partners with {me.partnerName}?</b><p className="quiet">You each keep your own goals. Sharing and messages stop straight away. {me.partnerName} won&apos;t get a message about it.</p></>} yes="Leave" run={() => leave({})} onDone={() => { setOpen(null); toast("You're on your own again"); }}>Leave {me.partnerName}</ConfirmButton></div>}
        <Link href="/help" className="line"><span>Help and privacy</span></Link>
        <ActionButton className="line" busy="Signing out..." run={() => signOut(unsubscribe)}>Sign out</ActionButton>
      </div>
      <div className="push">
        {open !== "delete" ? <button type="button" className="btn btn-plain quiet w-full" onClick={() => { setWord(""); setOpen("delete"); }}>Delete my account</button>
          : <div className="note stack"><div><b>Delete everything?</b><p className="quiet">Your goals, ticks, photos, notes and messages are removed for good. This can&apos;t be undone.</p></div><label className="stack">Type DELETE to confirm<input className="field" autoFocus autoCapitalize="characters" autoComplete="off" value={word} onChange={(event) => setWord(event.target.value)} /></label>
            <div className="grid grid-cols-2 gap-2"><button type="button" className="btn btn-white" onClick={() => setOpen(null)}>Keep it</button><ActionButton className="btn btn-dark" busy="Deleting..." disabled={word.trim().toUpperCase() !== "DELETE"} run={async () => { await removeAccount({ confirm: "DELETE" }); dropAll(); await leaveGoogle(); window.location.replace("/"); }}>Delete it all</ActionButton></div></div>}
      </div>
    </Screen>
  );
}

function Reminders({ on, set }: { on: boolean; set: (on: boolean) => Promise<unknown> }) {
  const { state, turnOn } = useReminders();
  const [steps, setSteps] = useState(false);
  const active = on && state === "on";
  const words = { on: "On", off: "Off", blocked: "Blocked in your settings", install: "Add to your Home Screen first", never: "Not available in this browser" };
  const press = async () => {
    if (state === "install") return setSteps(!steps);
    if (active) return void (await set(false));
    if (!on) await set(true);
    if (state === "off") { const next = await turnOn().catch(() => "off" as const); if (next !== "on") toast(next === "blocked" ? "Allow notifications for DuoTrak in your phone's settings" : "Reminders didn't turn on. Try again."); }
  };
  if (state === "blocked" || state === "never" || state === null) return <div className="line"><span>Reminders</span><span>{state ? words[state] : ""}</span></div>;
  return <>
    <div className="line"><span id="reminders-label">Reminders{state === "install" && <span className="quiet block font-medium">{words.install}</span>}</span>{state === "install" ? <button type="button" className="btn btn-small" aria-expanded={steps} onClick={press}>Show me how</button> : <button type="button" className="switch" role="switch" aria-checked={active} aria-labelledby="reminders-label" onClick={press} />}</div>
    {steps && <div className="note my-3"><AppleSteps /></div>}
  </>;
}
