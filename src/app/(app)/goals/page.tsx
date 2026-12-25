"use client";
import Link from "next/link";
import { Pair } from "@/components/art";
import { Starters } from "@/components/sentence";
import { GoalLine, Loading, Screen, Title } from "@/components/ui";
import { useGoals, type Goal } from "@/lib/data";

export default function GoalsPage() {
  const goals = useGoals();
  if (!goals) return <Loading />;
  const going = goals.filter((goal) => !goal.paused && !goal.finished);
  const resting = goals.filter((goal) => goal.paused && !goal.finished);
  const finished = goals.filter((goal) => goal.finished);
  return (
    <Screen>
      <Title title="Goals" sub={going.length ? `${going.length} going` : undefined} right={<Link href="/goals/new" className="btn btn-dark btn-small">New goal</Link>} />
      {going.length ? <div className="stack">{going.map((goal) => <GoalLine key={goal.id} goal={goal} />)}</div>
        : <><div className="hero"><Pair box="-30 14 220 92" mood={goals.length ? "resting" : "calm"} /><b>{goals.length ? "Nothing going right now" : "No goals yet"}</b><p>Pick something small to start.</p></div><Starters /></>}
      <div><Folded name="Taking a break" goals={resting} /><Folded name="Finished" goals={finished} /></div>
    </Screen>
  );
}
const Folded = ({ name, goals }: { name: string; goals: Goal[] }) => goals.length === 0 ? null : (
  <details><summary className="line"><span>{name}</span><span>{goals.length}</span></summary><div className="stack py-3">{goals.map((goal) => <GoalLine key={goal.id} goal={goal} />)}</div></details>
);
