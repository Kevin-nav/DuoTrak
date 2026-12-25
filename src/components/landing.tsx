"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/lib/session";
import { Stage, Wordmark } from "./art";
import { Check } from "./icons";
import { Starters } from "./sentence";
import { GoalRow } from "./ui";

/** The app itself is the pitch: a real goal you can tick, right on the page. */
export function Landing() {
  const { uid } = useSession();
  const router = useRouter();
  useEffect(() => { if (uid) router.replace("/today"); }, [uid, router]);
  return (
    <div className="mx-auto grid min-h-dvh w-full max-w-5xl content-start gap-10 px-5 pb-12 pt-[calc(18px+env(safe-area-inset-top))]">
      <header className="flex items-center justify-between"><Wordmark className="h-9 w-auto" /><Link href="/login" className="btn btn-small">Sign in</Link></header>
      <main className="grid gap-12">
        <section className="grid items-center gap-8 md:grid-cols-2 md:gap-14 md:py-8">
          <div className="grid gap-4"><h1 className="text-[42px] leading-[1.05] md:text-[58px]">Do the thing. Bring a friend.</h1><p className="max-w-md text-lg">Pick something small, tick it when it&apos;s done, and let someone you like cheer you on.</p><Link href="/goals/new" className="btn btn-main md:w-fit md:px-8">Make my first goal</Link></div>
          <Demo />
        </section>
        <section className="grid gap-4"><h2 className="text-2xl">What do you want to do more of?</h2><Starters /></section>
        <section className="grid gap-3 md:grid-cols-3">{[["Start in two taps", "Pick a goal, press Start. No tour and no long form."], ["A small version always counts", "Had a rough day? Two pages still counts as reading."], ["Better with someone", "Invite a friend with your own photo. Or keep going alone, nothing is locked."]].map(([title, text]) => <div key={title} className="note p-5"><h2 className="mb-1 text-lg">{title}</h2><p>{text}</p></div>)}</section>
      </main>
      <footer className="quiet flex flex-wrap gap-x-6 gap-y-1 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center"><Link href="/help">Help</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></footer>
    </div>
  );
}

function Demo() {
  const [at, setAt] = useState<number | null>(null);
  const [friend, setFriend] = useState(false);
  useEffect(() => {
    if (at === null) return;
    const timer = setTimeout(() => setFriend(true), 2200);
    return () => clearTimeout(timer);
  }, [at]);
  const done = at !== null;
  const press = () => { if (done) { setAt(null); setFriend(false); } else setAt(performance.now()); };
  return (
    <div className="card shadow-[0_16px_40px_rgba(70,45,20,0.12)]">
      <GoalRow name="Walk for 20 minutes" picture="move" sub={!done ? "Go on, tap the circle" : friend ? "You both did it" : "Done. Waiting for Kojo"} tail={<button type="button" className="tick" aria-pressed={done} aria-label={done ? "Done. Start the example again" : "Try it: mark the example goal done"} onClick={press}><i>{done && <Check />}</i></button>} />
      <Stage shared you={done} partner={friend} startedAt={at} partnerName="Kojo" />
    </div>
  );
}
