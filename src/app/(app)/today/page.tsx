"use client";
import Link from "next/link";
import { useState } from "react";
import { addDays, capital, DAY_LONG, timeText, weekday, whenText } from "../../../../packages/domain/src/plan";
import { Face, Hug, Pair } from "@/components/art";
import { TickRow } from "@/components/check-in";
import { InstallCard } from "@/components/reminders";
import { Starters } from "@/components/sentence";
import { ActionButton, GoalRow, Loading, Screen, Title } from "@/components/ui";
import { useOnline } from "@/lib/browser";
import { useCheer, useDecideInvite, useResolveMissed, useTodayPage, type Today } from "@/lib/data";
import { toast } from "@/lib/toast";

const Me = () => <Link href="/you" aria-label="You and your settings"><Face who="u" /></Link>;

export default function TodayPage() {
  const page = useTodayPage();
  const online = useOnline();
  const [open, setOpen] = useState<string | null>(null);
  if (!page) return online ? <Loading /> : <Screen><Offline first /></Screen>;
  const { day, due } = page;
  const left = due.filter((goal) => !goal.you).length;
  const dayName = DAY_LONG[weekday(day)];
  if (!page.hasGoals) return <Screen><Title title="Today" sub={dayName} right={<Me />} />{!online && <Offline />}<Requests page={page} /><FirstDay page={page} /></Screen>;
  const allDone = due.length > 0 && left === 0;
  return (
    <Screen>
      <Title title="Today" sub={`${dayName} · ${left ? `${left} to do` : due.length ? "all done" : "nothing planned"}`} right={<div className="flex items-center gap-3"><div className="w-20"><Pair box="0 26 160 80" mood={allDone ? "happy" : due.length ? "calm" : "resting"} /></div><Me /></div>} />
      {!online && <Offline />}
      <Requests page={page} />
      {page.missed.length > 0 && <Missed goal={page.missed[0]} key={`${page.missed[0].id}${page.missed[0].day}`} today={day} />}
      {/* The celebration waits until the row you tapped is closed, so nothing jumps under your finger. */}
      {allDone && !open && <div className="hero"><div className="mx-auto max-w-60"><Hug /></div><b>That&apos;s everything for today</b><Next page={page} /></div>}
      {!due.length && <div className="hero"><div className="mx-auto max-w-56 pt-2"><Pair mood="resting" /></div><b>Nothing planned today</b><Next page={page} /></div>}
      {due.length > 0 && <section className="stack" aria-label="Due today">{due.map((goal) => <TickRow key={goal.id} goal={goal} day={day} open={open === goal.id} onOpen={(value) => setOpen(value ? goal.id : null)} />)}</section>}
      {page.news.length > 0 && page.partnerName && <News page={page} />}
      {page.recapReady && <Link href="/recap" className="btn btn-gold">{weekday(day) === 6 ? "See your week" : "See last week"}</Link>}
      {due.some((goal) => goal.you) && !open && <InstallCard />}
    </Screen>
  );
}

const Next = ({ page }: { page: Today & { day: string } }) => page.next ? <p>Next up: {page.next.name}, {whenText(page.next.day, page.day)} at {timeText(page.next.time)}.</p> : <p>Nothing else is planned. <Link href="/goals/new" className="font-bold underline">Add a goal</Link></p>;
const Offline = ({ first }: { first?: boolean }) => <div className="note" role="status"><b>No internet right now</b><p className="quiet">{first ? "Your goals will show here as soon as you're back online." : "Keep ticking. We'll send it when you're back."}</p></div>;

function FirstDay({ page }: { page: Today }) {
  return <>
    <div className="hero"><Pair box="-30 14 220 92" /><b>What do you want to do more of?</b><p>Pick one. You can change everything later.</p></div>
    <Starters />
    <Link href="/goals/new" className="btn">Type my own</Link>
    {page.waitingFor && <p className="quiet text-center">{page.waitingFor} still has to confirm it&apos;s you. You can start without waiting.</p>}
  </>;
}

/** Someone said yes to your invite. You check it's really them before anything is shared. */
function Requests({ page }: { page: Today }) {
  const decide = useDecideInvite();
  return <>{page.requests.map((request) => (
    <div key={request.inviteId} className="note stack">
      <div className="flex items-center gap-3"><Face who="o" pose={{ joy: true, mouth: 1 }} /><div className="min-w-0"><b>{request.name} said yes</b><p className="quiet break-words">{request.email}</p></div></div>
      <p>{request.goalName ? <>If this is the right person, they&apos;ll see &ldquo;{request.goalName}&rdquo; {request.as === "together" ? "and do it with you" : "and can cheer you on"}.</> : "Is this the right person?"}</p>
      <ActionButton className="btn btn-main" run={() => decide({ inviteId: request.inviteId, yes: true })} onDone={() => toast(`You and ${request.name} are partners`)}>Yes, that&apos;s {request.name}</ActionButton>
      <ActionButton className="btn btn-plain" run={() => decide({ inviteId: request.inviteId, yes: false })}>I don&apos;t know them</ActionButton>
    </div>
  ))}</>;
}

function Missed({ goal, today }: { goal: Today["missed"][number]; today: string }) {
  const resolve = useResolveMissed();
  const choose = (choice: "move" | "small" | "let_go", said: string) => ({ run: () => resolve({ goalId: goal.id, day: goal.day, choice }), onDone: () => toast(said) });
  return (
    <section className="note stack" aria-label="Missed yesterday">
      <div><b>You missed one {goal.day === addDays(today, -1) ? "yesterday" : "earlier"}</b><p className="quiet">It happens. What should we do with it?</p></div>
      <GoalRow name={goal.name} picture={goal.picture} sub={`Small version: ${goal.small}`} />
      {goal.canMove && <ActionButton className="btn btn-white" {...choose("move", "Moved to today")}>Do it today instead</ActionButton>}
      <ActionButton className="btn btn-white" {...choose("small", `Saved. ${capital(goal.small)} counts`)}>I did the small version</ActionButton>
      <ActionButton className="btn btn-plain" {...choose("let_go", "Gone. Fresh start next time")}>Let it go</ActionButton>
    </section>
  );
}

function News({ page }: { page: Today & { day: string } }) {
  const cheer = useCheer();
  return (
    <section className="stack"><h2>What {page.partnerName} is up to</h2>
      {page.news.map((item) => (
        <div className="card" key={item.goalId}><GoalRow name={item.name} picture={item.picture} sub={`Done ${item.day === page.day ? "today" : "yesterday"}`} tail={<span className="tail pr-3">{item.cheered ? <span className="quiet font-bold">Cheered</span> : <ActionButton className="btn btn-small btn-gold" busy="Cheer" run={() => cheer({ goalId: item.goalId, day: item.day })}>Cheer</ActionButton>}</span>} /></div>
      ))}
    </section>
  );
}
