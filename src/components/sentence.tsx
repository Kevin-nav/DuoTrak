"use client";
import Link from "next/link";
import { useState } from "react";
import { capital, cleanDays, DAY_LONG, DAY_SHORT, daysText, NAME_MAX, STARTERS, timeText, type Starter } from "../../packages/domain/src/plan";
import { Picture } from "./icons";

export type Draft = { name: string; days: number[]; time: string; small: string };
export const canSave = (draft: Draft) => Boolean(draft.name.trim() && draft.days.length && draft.time && draft.small.trim());

export const Starters = ({ onPick }: { onPick?: (starter: Starter) => void }) => (
  <div className="starters">{STARTERS.map((starter) => {
    const inside = <><Picture name={starter.picture} />{starter.label}</>;
    return onPick ? <button type="button" key={starter.label} onClick={() => onPick(starter)}>{inside}</button> : <Link key={starter.label} href={`/goals/new?pick=${starter.picture}`}>{inside}</Link>;
  })}</div>
);

type Part = "name" | "days" | "time" | "small";
/** One sentence is the whole form. Tap a part to change it. Making and changing a goal both use this. */
export function Sentence({ draft, onChange, first = null }: { draft: Draft; onChange: (draft: Draft) => void; first?: Part | null }) {
  const [part, setPart] = useState<Part | null>(first);
  const set = (change: Partial<Draft>) => onChange({ ...draft, ...change });
  const toggle = (name: Part) => setPart(part === name ? null : name);
  // A real button is always one solid block, which breaks a sentence apart when the goal has a long name. This one flows with the words.
  const tap = (name: Part, text: string, label: string) => (
    <span role="button" tabIndex={0} aria-expanded={part === name} aria-label={`${text}. Change ${label}`} onClick={() => toggle(name)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggle(name); } }}>{text}</span>
  );
  return (
    <div className="stack gap-4">
      <p className="sentence">I want to {tap("name", draft.name.trim() || "...", "what")}, {tap("days", draft.days.length ? daysText(draft.days) : "pick days", "the days")}, at {tap("time", timeText(draft.time), "the time")}.</p>
      {part === "name" && <input className="field" autoFocus aria-label="What you want to do" placeholder="read for 15 minutes" maxLength={NAME_MAX} value={draft.name} onChange={(event) => set({ name: event.target.value })} onKeyDown={(event) => { if (event.key === "Enter") setPart(null); }} />}
      {part === "days" && <div className="chips">{DAY_SHORT.map((name, day) => <button type="button" key={name} className="chip" aria-label={DAY_LONG[day]} aria-pressed={draft.days.includes(day)} onClick={() => set({ days: draft.days.includes(day) ? draft.days.filter((other) => other !== day) : cleanDays([...draft.days, day]) })}>{name}</button>)}</div>}
      {part === "time" && <input className="field" type="time" aria-label="Time" value={draft.time} onChange={(event) => { if (event.target.value) set({ time: event.target.value }); }} />}
      {!part && <p className="quiet">Tap an orange part to change it.</p>}
      {part === "small"
        ? <label className="note stack"><span className="quiet">On a bad day, this still counts</span><input className="field" autoFocus maxLength={NAME_MAX} value={draft.small} onChange={(event) => set({ small: event.target.value })} onKeyDown={(event) => { if (event.key === "Enter") setPart(null); }} /></label>
        : <button type="button" className="note flex items-center justify-between gap-3" onClick={() => setPart("small")}><span><span className="quiet block">On a bad day, this still counts</span><b>{capital(draft.small) || "Add one"}</b></span><span className="font-bold text-clay">Change</span></button>}
    </div>
  );
}
