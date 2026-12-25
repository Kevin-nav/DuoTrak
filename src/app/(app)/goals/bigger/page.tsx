"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { DAY_LONG, NAME_MAX, STARTERS, timeText } from "../../../../../packages/domain/src/plan";
import { PlanLines } from "@/components/plan-lines";
import { ActionButton, Back, Screen } from "@/components/ui";
import { count } from "@/lib/analytics";
import { useCreateGoal, useDraftPlan } from "@/lib/data";

const TIMES = [["Morning", "07:00"], ["Midday", "12:30"], ["Evening", "19:00"]] as const;
type Plan = Awaited<ReturnType<ReturnType<typeof useDraftPlan>>>;

/** The only place with AI. Two taps after saying what it is, then week one, which can all be changed. */
export default function BiggerPage() {
  const router = useRouter();
  const draftPlan = useDraftPlan();
  const create = useCreateGoal();
  const [text, setText] = useState("");
  const [said, setSaid] = useState(false);
  const [perWeek, setPerWeek] = useState<number | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const requestId = useRef("");

  const make = async () => { setPlan(await draftPlan({ text, daysPerWeek: perWeek ?? 3, time: time ?? "19:00" })); requestId.current = crypto.randomUUID(); };
  const start = async () => {
    if (!plan) return;
    const goalId = await create({ name: plan.name, days: plan.days, time: plan.time, small: plan.small, picture: STARTERS[2].picture, steps: plan.steps, requestId: requestId.current });
    count("goal_saved");
    router.replace(`/goals/${goalId}/invite?new=1`);
  };
  return (
    <Screen>
      <Back href="/goals/new">New goal</Back>
      <h1>Something bigger</h1>
      {!said ? (
        <form className="stack flex-1 grid-rows-[auto_1fr]" onSubmit={(event) => { event.preventDefault(); if (text.trim()) setSaid(true); }}>
          <label className="stack">What are you aiming for?<textarea className="field" rows={3} maxLength={400} autoFocus placeholder="Pass my accounting exam in March" value={text} onChange={(event) => setText(event.target.value)} /></label>
          <button type="submit" className="btn btn-main self-end" disabled={!text.trim()}>Next</button>
        </form>
      ) : (
        <>
          <button type="button" className="bubble mine" aria-label={`${text}. Change it`} onClick={() => { setSaid(false); setPlan(null); }}>{text}</button>
          <p className="bubble">How many days a week can you really give it?</p>
          <div className="chips">{[2, 3, 5].map((number) => <button type="button" key={number} className="chip" aria-pressed={perWeek === number} onClick={() => { setPerWeek(number); setPlan(null); }}>{number} days</button>)}</div>
          {perWeek && <><p className="bubble">And when suits you best?</p><div className="chips">{TIMES.map(([name, value]) => <button type="button" key={value} className="chip" aria-pressed={time === value} onClick={() => { setTime(value); setPlan(null); }}>{name}</button>)}</div></>}
          {plan && <>
            <p className="bubble" role="status">{plan.fromAi ? "Here's week one. We'll plan the next one after we see how it goes." : "Here's a simple first week to start from. Change anything you like."}</p>
            <div className="card stack p-3.5">
              <label className="stack gap-1"><span className="quiet">Your goal</span><input className="field" maxLength={NAME_MAX} value={plan.name} onChange={(event) => setPlan({ ...plan, name: event.target.value })} /></label>
              <PlanLines steps={plan.steps} onChange={(steps) => setPlan({ ...plan, steps })} />
              <p className="quiet">At {timeText(plan.time)} on {plan.days.map((day) => DAY_LONG[day]).join(", ")}. On a bad day, {plan.small} still counts.</p>
            </div>
          </>}
          {time && <div className="push stack">{plan ? <ActionButton className="btn btn-main" busy="Saving..." disabled={!plan.name.trim()} run={start}>Start week one</ActionButton> : <ActionButton className="btn btn-main" busy="Planning your week..." run={make}>Plan my first week</ActionButton>}</div>}
        </>
      )}
    </Screen>
  );
}
