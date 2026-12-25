"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { capital, daysText, timeText, type Picture as PictureName } from "../../packages/domain/src/plan";
import type { Goal } from "@/lib/data";
import { useOnline } from "@/lib/browser";
import { toastError, useToast } from "@/lib/toast";
import { Pair } from "./art";
import { Chevron, Picture } from "./icons";

export const Screen = ({ children }: { children: ReactNode }) => <main className="screen">{children}</main>;
export const Back = ({ href, children }: { href: string; children: ReactNode }) => <Link href={href} className="back"><Chevron />{children}</Link>;
export const Title = ({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) => (
  <header className="flex items-center justify-between gap-3"><div><h1>{title}</h1>{sub && <p className="quiet mt-1">{sub}</p>}</div>{right}</header>
);
export function Loading() {
  const online = useOnline();
  return <Screen><div className="m-auto stack text-center" role="status" aria-label={online ? "Loading" : undefined}><div className="mx-auto w-40"><Pair /></div>{!online && <div className="late"><b>No internet right now</b><p className="quiet">This page will open when you&apos;re back online.</p></div>}</div></Screen>;
}

type RowProps = { name: string; picture: PictureName; sub: ReactNode; href?: string; tail?: ReactNode };
/** A goal looks the same on every page: picture, name, when, who with. */
export function GoalRow({ name, picture, sub, href, tail }: RowProps) {
  const inside = <><Picture name={picture} /><span className="min-w-0"><b>{name}</b><span className="quiet">{sub}</span></span></>;
  return <div className="goal">{href ? <Link href={href} className="goal-open">{inside}</Link> : <div className="goal-open">{inside}</div>}{tail}</div>;
}
export const withWho = (goal: Pick<Goal, "mode" | "partnerName">) => (goal.mode === "solo" || !goal.partnerName ? "just you" : goal.mode === "together" ? `with ${goal.partnerName}` : `${goal.partnerName} cheers you on`);
export const GoalLine = ({ goal }: { goal: Goal }) => (
  <div className="card">
    <GoalRow name={goal.name} picture={goal.picture} href={`/goals/${goal.id}`} sub={<>{capital(daysText(goal.days))} at {timeText(goal.time)}<br />{capital(withWho(goal))}</>} tail={<span className="tail"><Chevron /></span>} />
  </div>
);

/** A button that can't be pressed twice while it works, and says so if it fails. */
export function ActionButton({ run, children, className = "btn", busy = "One moment...", onDone, disabled }: { run: () => Promise<unknown>; children: ReactNode; className?: string; busy?: string; onDone?: () => void; disabled?: boolean }) {
  const [working, setWorking] = useState(false);
  return (
    <button type="button" className={className} disabled={working || disabled} aria-busy={working} onClick={async () => {
      setWorking(true);
      try { await run(); onDone?.(); } catch (error) { toastError(error); } finally { setWorking(false); }
    }}>{working ? busy : children}</button>
  );
}
/** Two taps for anything that can't be undone. */
export function ConfirmButton({ ask, yes, run, children, className = "btn btn-plain", onDone }: { ask: ReactNode; yes: string; run: () => Promise<unknown>; children: ReactNode; className?: string; onDone?: () => void }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className={className} onClick={() => setOpen(true)}>{children}</button>;
  return (
    <div className="note stack" role="group"><div>{ask}</div>
      <div className="grid grid-cols-2 gap-2"><button type="button" className="btn btn-white" autoFocus onClick={() => setOpen(false)}>Keep it</button><ActionButton className="btn btn-dark" run={run} onDone={() => { setOpen(false); onDone?.(); }}>{yes}</ActionButton></div>
    </div>
  );
}
export function Toasts() {
  const message = useToast();
  return <div className="pointer-events-none fixed inset-x-0 bottom-28 z-50 mx-auto grid max-w-md justify-items-center px-5" role="status" aria-live="polite">{message && <div key={message.id} className="toast">{message.text}</div>}</div>;
}
