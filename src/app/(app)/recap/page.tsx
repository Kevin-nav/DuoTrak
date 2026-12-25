"use client";
import Link from "next/link";
import { Hug, Pair } from "@/components/art";
import { Back, GoalRow, Loading, Screen } from "@/components/ui";
import { useRecap } from "@/lib/data";

const span = (start: string, end: string) => { const format = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }); return `${format.format(new Date(`${start}T00:00:00Z`))} to ${format.format(new Date(`${end}T00:00:00Z`))}`; };

/** The same goals, with the week's count. A hard week is said kindly and never in red. */
export default function RecapPage() {
  const week = useRecap();
  if (!week) return <Loading />;
  const share = week.planned ? week.done / week.planned : 0;
  const shared = week.rows.filter((row) => row.mode !== "solo");
  const together = week.partnerName && week.together > 0 ? ` ${week.together === week.done ? "All" : week.together} of them with ${week.partnerName}.` : "";
  const mine = `You did ${week.done} of ${week.planned}.`;
  const words = !week.planned ? ["A quiet week", "Nothing was planned. That's fine too."]
    : share === 1 ? ["Every single one", `${mine}${together}`]
      : share >= 0.6 ? ["A good week", `${mine}${together}`]
        : week.done ? ["A hard week", `${mine} Those still count. Want to make next week lighter?`] : ["This one got away", "It happens to everyone. A smaller goal is a good way back."];
  const good = share >= 0.6;
  return (
    <Screen><Back href="/today">Today</Back>
      <div className="hero" style={{ background: good ? "#F7C548" : week.planned ? "#D9D3EC" : undefined }}><div className="mx-auto max-w-52 pt-2">{good && shared.length ? <Hug /> : <Pair mood={good ? "happy" : "resting"} />}</div><h1 className="mt-2 text-[23px]">{words[0]}</h1><p>{words[1]}</p><p className="mt-1 text-sm">{span(week.start, week.end)}</p></div>
      <div className="stack">{week.rows.map((row) => <div className="card" key={row.id}><GoalRow name={row.name} picture={row.picture} href={`/goals/${row.id}`} sub={row.partnerName ? `With ${row.partnerName}` : "Just you"} tail={<span className="tail font-extrabold">{row.done} of {row.planned}</span>} /></div>)}</div>
      <div className="push stack"><Link href={good || !week.planned ? "/today" : "/goals"} className="btn btn-main">{good || !week.planned ? "Keep going" : "Make next week lighter"}</Link>{(good || !week.planned) ? <Link href="/goals" className="btn">Change my goals</Link> : <Link href="/today" className="btn">Keep it as it is</Link>}</div>
    </Screen>
  );
}
