"use client";
import { useEffect, useRef, useState } from "react";
import { timeText } from "../../packages/domain/src/plan";
import { count } from "@/lib/analytics";
import { useAddPhoto, useTick, type Goal } from "@/lib/data";
import { tappedAt } from "@/lib/outbox";
import { redraw } from "@/lib/photo";
import { toast, toastError } from "@/lib/toast";
import { Stage } from "./art";
import { Check } from "./icons";
import { GoalRow, withWho } from "./ui";

export function saidAfter(goal: Goal) {
  const name = goal.partnerName;
  if (goal.mode === "solo" || !name) return "Done. That one is yours.";
  if (goal.mode === "together") return goal.partnerDone ? `You and ${name} both did it.` : `You did it. ${name} hasn't yet, and will see that you have.`;
  return goal.partnerDone ? `You did it, and ${name} cheered.` : `You did it. ${name} will see it and can send a cheer.`;
}

/** What appears where you tapped: the animation, then small optional extras. */
export function AfterTick({ goal, day, photoUrl, partnerPhotoUrl }: { goal: Goal; day: string; photoUrl?: string | null; partnerPhotoUrl?: string | null }) {
  const { tick, undo } = useTick();
  const addPhoto = useAddPhoto();
  const input = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false);
  const [added, setAdded] = useState(false);
  const both = goal.partnerDone && goal.mode !== "solo";
  const wasBoth = useRef(both);
  useEffect(() => { if (both && !wasBoth.current) count("both_did_it"); wasBoth.current = both; }, [both]);
  if (!goal.you) return null;
  const small = goal.you.size === "small";
  const pick = async (file?: File) => {
    if (!file) return;
    setSending(true);
    try { await addPhoto(goal.id, await redraw(file)); setAdded(true); } catch (error) { if ((error as Error).message === "unreadable photo") toast("That photo can't be opened. Try another one."); else toastError(error); } finally { setSending(false); }
  };
  return (
    <div className="after">
      <Stage shared={goal.mode !== "solo"} you partner={both} startedAt={tappedAt(goal.id, day)} partnerName={goal.partnerName} />
      <div className="stack p-3.5">
        <b aria-live="polite">{saidAfter(goal)}</b>
        {(photoUrl || partnerPhotoUrl) && <div className="grid grid-cols-2 gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- private, short-lived addresses */}
          {[[photoUrl, "Your photo from today"], [partnerPhotoUrl, `${goal.partnerName}'s photo from today`]].map(([url, alt]) => url && <img key={alt} src={url} alt={alt!} className="aspect-square w-full rounded-2xl object-cover" />)}
        </div>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-small" onClick={() => undo(goal.id)}>Undo</button>
          <button type="button" className="btn btn-small flex-1" aria-pressed={small} onClick={() => tick(goal.id, small ? "full" : "small")}>{small ? "Saved as the small version" : "I did the small version"}</button>
          <button type="button" className="btn btn-small" disabled={sending} onClick={() => input.current?.click()}>{sending ? "Adding..." : added || photoUrl ? "Change photo" : "Add a photo"}</button>
          <input ref={input} type="file" accept="image/*" className="hidden" aria-label="Choose a photo" onChange={(event) => { void pick(event.target.files?.[0]); event.target.value = ""; }} />
        </div>
      </div>
    </div>
  );
}

export function TickRow({ goal, day, open, onOpen }: { goal: Goal; day: string; open: boolean; onOpen: (open: boolean) => void }) {
  const { tick } = useTick();
  const done = Boolean(goal.you);
  const together = done && goal.partnerDone;
  const sub = done
    ? together ? (goal.mode === "together" ? "You both did it" : `Done. ${goal.partnerName} cheered`) : goal.mode === "together" ? `Done. Waiting for ${goal.partnerName}` : "Done"
    : <>{goal.step && <>{goal.step}<br /></>}{timeText(goal.time)} &middot; {withWho(goal)}{goal.mode === "together" && goal.partnerDone && <><br />{goal.partnerName} already did it</>}</>;
  return (
    <div className="card">
      <GoalRow name={goal.name} picture={goal.picture} href={`/goals/${goal.id}`} sub={sub} tail={
        <button type="button" className="tick" aria-pressed={done} aria-label={done ? `Done: ${goal.name}. Show or hide the details` : `Mark done: ${goal.name}`} onClick={() => { if (done) onOpen(!open); else { tick(goal.id); onOpen(true); } }}><i>{done && <Check />}</i></button>
      } />
      {open && done && <AfterTick goal={goal} day={day} />}
    </div>
  );
}
