"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { parseGoal, STARTERS, type Picture } from "../../../../packages/domain/src/plan";
import { GoogleButton } from "@/components/google-button";
import { canSave, Sentence, Starters, type Draft } from "@/components/sentence";
import { Back, Screen } from "@/components/ui";
import { count } from "@/lib/analytics";
import { drop, keep, recall } from "@/lib/browser";
import { useCreateGoal } from "@/lib/data";
import { useSession } from "@/lib/session";
import { toastError } from "@/lib/toast";

type NewDraft = Draft & { picture: Picture };
type Saved = { draft: NewDraft; requestId: string };
const WAITING = "draft-to-start";

/** Works before signing in. Whatever was typed is kept while Google does its part, then saved. */
export function NewGoal() {
  const router = useRouter();
  const picked = useSearchParams().get("pick");
  const { uid, ready } = useSession();
  const create = useCreateGoal();
  const [draft, setDraft] = useState<NewDraft | null>(() => STARTERS.find((starter) => starter.picture === picked) ?? null);
  const [typed, setTyped] = useState("");
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const requestId = useRef("");
  const started = useRef(false);

  const save = useCallback(async ({ draft: wanted, requestId: id }: Saved) => {
    if (started.current) return;
    started.current = true;
    setDraft(wanted);
    setSaving(true);
    try {
      const { name, days, time, small, picture } = wanted;
      const goalId = await create({ name, days, time, small, picture, requestId: id });
      drop(WAITING);
      count("goal_saved");
      router.replace(`/goals/${goalId}/invite?new=1`);
    } catch (error) {
      drop(WAITING);
      started.current = false;
      setSaving(false);
      toastError(error);
    }
  }, [create, router]);

  // Back from Google, or pressed Start a moment before the server was ready.
  useEffect(() => {
    if (!ready) return;
    const waiting = recall<Saved>(WAITING);
    if (!waiting) return;
    const timer = setTimeout(() => void save(waiting), 0);
    return () => clearTimeout(timer);
  }, [ready, save]);

  const hold = () => {
    if (!draft) return;
    requestId.current ||= crypto.randomUUID();
    keep(WAITING, { draft, requestId: requestId.current } satisfies Saved);
  };
  const begin = () => {
    if (!draft) return;
    if (!uid) return setAsking(true);
    hold();
    if (ready) void save({ draft, requestId: requestId.current }); else setSaving(true);
  };
  const reset = () => { setDraft(null); setAsking(false); requestId.current = ""; drop(WAITING); };
  const next = () => { if (typed.trim()) setDraft(parseGoal(typed)); };

  if (draft) return (
    <Screen>
      <button type="button" className="back" onClick={reset} disabled={saving}><Arrow />New goal</button>
      <Sentence draft={draft} onChange={(change) => setDraft({ ...draft, ...change })} first={draft.name ? null : "name"} />
      <div className="push stack">
        {asking ? <><p className="text-center font-bold">Sign in so your goal is saved.</p><GoogleButton before={hold} /></>
          : <button type="button" className="btn btn-main" disabled={saving || !canSave(draft)} onClick={begin}>{saving ? "Saving..." : "Start"}</button>}
        <button type="button" className="btn" disabled={saving} onClick={reset}>Pick something else</button>
      </div>
    </Screen>
  );
  return (
    <Screen>
      <Back href={uid ? "/goals" : "/"}>{uid ? "Goals" : "Back"}</Back>
      <h1>I want to...</h1>
      <Starters onPick={setDraft} />
      <form className="stack" onSubmit={(event) => { event.preventDefault(); next(); }}>
        <label htmlFor="typed" className="quiet">Or type it</label>
        <div className="flex gap-2"><input id="typed" className="field flex-1" placeholder="run mon wed 6am" maxLength={120} enterKeyHint="next" value={typed} onChange={(event) => setTyped(event.target.value)} /><button type="submit" className="btn btn-dark" disabled={!typed.trim()}>Next</button></div>
      </form>
      <div className="note push stack"><div><b>Something bigger, like an exam?</b><p className="quiet">Answer two quick questions and get a first week.</p></div><Link href="/goals/bigger" className="btn btn-white">Help me plan it</Link></div>
    </Screen>
  );
}
const Arrow = () => <svg viewBox="0 0 10 18" fill="none" stroke="#8A7A69" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1.5 2L8 9l-6.5 7" /></svg>;
