"use client";
import Link from "next/link";
import { use, useState } from "react";
import { addDays, capital, DAY_LONG, daysText, timeText, weekday, whenText } from "../../../../../packages/domain/src/plan";
import { Day } from "@/components/art";
import { AfterTick } from "@/components/check-in";
import { Picture } from "@/components/icons";
import { PlanLines } from "@/components/plan-lines";
import { Sentence, canSave } from "@/components/sentence";
import { ActionButton, Back, ConfirmButton, Loading, Screen, withWho } from "@/components/ui";
import { useChangeGoal, useDraftPlan, useGoal, useMe, useSetGoalState, useTick, type GoalDetail, type GoalId } from "@/lib/data";
import { toast } from "@/lib/toast";

type Page = GoalDetail & { day: string };
export default function GoalPage({ params }: { params: Promise<{ goalId: string }> }) {
  const goal = useGoal(use(params).goalId as GoalId);
  const [editing, setEditing] = useState<"goal" | "week" | null>(null);
  if (!goal) return <Loading />;
  if (editing === "goal") return <Change goal={goal} close={() => setEditing(null)} />;
  if (editing === "week") return <NextWeek goal={goal} close={() => setEditing(null)} />;
  return <Screen><Back href="/goals">Goals</Back><Head goal={goal} /><Now goal={goal} /><Weeks goal={goal} />{goal.steps.length > 0 && !goal.finished && <Steps goal={goal} edit={() => setEditing("week")} />}<Controls goal={goal} edit={() => setEditing("goal")} /></Screen>;
}

const Head = ({ goal }: { goal: Page }) => (
  <header className="flex items-center gap-3"><Picture name={goal.picture} /><div className="min-w-0"><h1 className="break-words text-[23px]">{goal.name}</h1><p className="quiet mt-0.5">{capital(daysText(goal.days))} at {timeText(goal.time)} &middot; {withWho(goal)}</p></div></header>
);

function Now({ goal }: { goal: Page }) {
  const { tick } = useTick();
  if (goal.finished) return <div className="note"><b>Finished</b><p className="quiet">Everything you did is still here.</p></div>;
  if (goal.paused) return <div className="note"><b>Taking a break</b><p className="quiet">Nothing is planned and nothing is missed until you start again.</p></div>;
  if (goal.you) return <div className="card [&_.after]:border-0"><AfterTick goal={goal} day={goal.day} photoUrl={goal.photoUrl} partnerPhotoUrl={goal.partnerPhotoUrl} /></div>;
  if (!goal.due) return <div className="note"><b>Not today</b><p className="quiet">{goal.next ? `Next one is ${whenText(goal.next, goal.day)} at ${timeText(goal.time)}.` : "Nothing is planned."}</p></div>;
  return (
    <div className="stack">{goal.step && <p className="note"><span className="quiet block">Today</span><b>{goal.step}</b></p>}
      {goal.mode === "together" && goal.partnerDone && <p className="text-center font-bold">{goal.partnerName} already did it. Your turn.</p>}
      <button type="button" className="btn btn-main" onClick={() => tick(goal.id)}>I did it today</button>
      <button type="button" className="btn" onClick={() => tick(goal.id, "small")}>I did the small version: {goal.small}</button>
    </div>
  );
}

const weekName = (index: number) => (index === 0 ? "Last week" : index === 1 ? "Two weeks ago" : `${["Three", "Four", "Five"][index - 2]} weeks ago`);
const MARK_WORDS = { both: "both of you", you: "done", partner: "your partner only", planned: "to come", missed: "missed", off: "not planned" };
function Grid({ week, today }: { week: Page["thisWeek"]; today: string }) {
  return (
    <ol className="week">{week.marks.map((mark, index) => {
      const day = addDays(week.start, index);
      return <li key={day} className={day === today ? "now" : undefined}><Day mark={mark} /><span aria-hidden="true">{day === today ? "Today" : DAY_LONG[index].slice(0, 3)}</span><span className="sr-only">{DAY_LONG[index]}: {MARK_WORDS[mark]}</span></li>;
    })}</ol>
  );
}
function Weeks({ goal }: { goal: Page }) {
  const shared = goal.mode !== "solo";
  // The tick just tapped shows here straight away, before the server has answered.
  const index = weekday(goal.day), saved = goal.thisWeek.marks[index];
  const now = goal.you ? (goal.partnerDone && shared ? "both" as const : "you" as const) : saved === "you" ? "planned" as const : saved === "both" ? (goal.mode === "together" ? "partner" as const : "planned" as const) : saved;
  const marks = goal.thisWeek.marks.map((mark, at) => (at === index ? now : mark));
  const done = marks.filter((mark) => mark === "you" || mark === "both").length;
  const planned = Math.max(goal.thisWeek.planned, done);
  return (
    <section className="stack" aria-label="Your weeks">
      <div className="card p-3.5"><div className="mb-2.5 flex items-center justify-between"><h2>This week</h2><b className="quiet">{done} of {planned} done</b></div>
        <Grid week={{ ...goal.thisWeek, marks }} today={goal.day} />
        <div className="key">{shared && <span><Day mark="both" />Both of you</span>}<span><Day mark="you" />You</span>{marks.includes("partner") && <span><Day mark="partner" />{goal.partnerName}</span>}<span><Day mark="planned" />To come</span>{marks.includes("missed") && <span><Day mark="missed" />Missed</span>}</div>
      </div>
      {goal.earlier.length > 0 && <div>{goal.earlier.map((week, at) => <details key={week.start}><summary className="line"><span>{weekName(at)}</span><span>{week.done} of {week.planned} done</span></summary><div className="py-3"><Grid week={week} today={goal.day} /></div></details>)}</div>}
    </section>
  );
}

const Steps = ({ goal, edit }: { goal: Page; edit: () => void }) => (
  <section><div className="flex items-center justify-between"><h2>The plan</h2>{goal.mine && <button type="button" className="btn btn-small" onClick={edit}>Plan next week</button>}</div>
    <ul>{goal.steps.map((step) => <li key={step.day} className="line"><span>{DAY_LONG[step.day]}</span><span>{step.text}</span></li>)}</ul>
  </section>
);

function Controls({ goal, edit }: { goal: Page; edit: () => void }) {
  const setState = useSetGoalState();
  const me = useMe();
  if (!goal.mine) return <p className="quiet text-center">{goal.partnerName} set this goal up, so only they can change it.</p>;
  const go = (state: "going" | "break" | "finished", said: string) => ({ run: () => setState({ goalId: goal.id, state }), onDone: () => toast(said) });
  return (
    <div className="push stack">
      {goal.hasBudget && <Link href={`/goals/${goal.id}/budget`} className="btn btn-white">Open the budget</Link>}
      {goal.mode === "solo" && !goal.finished && <Link href={`/goals/${goal.id}/invite`} className="btn btn-white">{me?.partnerName ? `Share this with ${me.partnerName}` : "Invite someone to this"}</Link>}
      {goal.finished || goal.paused ? <ActionButton className="btn btn-main" {...go("going", "Started again")}>Start again</ActionButton>
        : <div className="grid grid-cols-2 gap-2"><button type="button" className="btn" onClick={edit}>Change goal</button><ActionButton {...go("break", "Taking a break")}>Take a break</ActionButton></div>}
      {!goal.finished && <ConfirmButton ask={<><b>Finish this goal?</b><p className="quiet">It moves to Finished. You can start it again any time.</p></>} yes="Finish it" {...go("finished", "Well done. It's in Finished")}>Finish this goal</ConfirmButton>}
    </div>
  );
}

function Change({ goal, close }: { goal: Page; close: () => void }) {
  const change = useChangeGoal();
  const me = useMe();
  const [draft, setDraft] = useState({ name: goal.name[0].toLowerCase() + goal.name.slice(1), days: goal.days, time: goal.time, small: goal.small });
  const [mode, setMode] = useState(goal.mode);
  const partner = me?.partnerName;
  return (
    <Screen><h1 className="sr-only">Change this goal</h1>
      <Sentence draft={draft} onChange={setDraft} />
      {partner && <section className="stack"><h2>Who with?</h2><div className="chips">{([["solo", "Just me"], ["cheered", `${partner} cheers me on`], ["together", `Together with ${partner}`]] as const).map(([value, name]) => <button type="button" key={value} className="chip" aria-pressed={mode === value} onClick={() => setMode(value)}>{name}</button>)}</div>{mode === "solo" && <p className="quiet">{partner} can&apos;t see goals that are just yours.</p>}</section>}
      <p className="quiet">Changes start today. Days that have passed stay as they were.</p>
      <div className="push stack"><ActionButton className="btn btn-main" busy="Saving..." disabled={!canSave(draft)} run={() => change({ goalId: goal.id, ...draft, mode })} onDone={() => { toast("Saved"); close(); }}>Save</ActionButton><button type="button" className="btn" onClick={close}>Cancel</button></div>
    </Screen>
  );
}

function NextWeek({ goal, close }: { goal: Page; close: () => void }) {
  const draftPlan = useDraftPlan();
  const change = useChangeGoal();
  const [steps, setSteps] = useState(goal.steps);
  const [fresh, setFresh] = useState(false);
  const plan = async (feel: "less" | "same" | "more") => {
    const next = await draftPlan({ text: goal.name, daysPerWeek: goal.days.length, time: goal.time, before: { steps: goal.steps.map((step) => step.text), feel } });
    setSteps(goal.days.map((day, index) => ({ day, text: next.steps[index]?.text ?? "" })));
    setFresh(true);
  };
  return (
    <Screen><h1>{fresh ? "Your next week" : "How did this one feel?"}</h1>
      {!fresh && <div className="stack"><ActionButton className="btn btn-white" busy="Planning..." run={() => plan("less")}>Too much. A bit less</ActionButton><ActionButton className="btn btn-white" busy="Planning..." run={() => plan("same")}>About right. Keep it there</ActionButton><ActionButton className="btn btn-white" busy="Planning..." run={() => plan("more")}>Easy. A bit more</ActionButton></div>}
      <section className="stack"><h2>{fresh ? "Change anything you like" : "Or change the lines yourself"}</h2><PlanLines steps={steps} onChange={setSteps} /></section>
      <div className="push stack"><ActionButton className="btn btn-main" busy="Saving..." run={() => change({ goalId: goal.id, name: goal.name, days: goal.days, time: goal.time, small: goal.small, mode: goal.mode, steps })} onDone={() => { toast("Saved"); close(); }}>Save this week</ActionButton><button type="button" className="btn" onClick={close}>Cancel</button></div>
    </Screen>
  );
}
