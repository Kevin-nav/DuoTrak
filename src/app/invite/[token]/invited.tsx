"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { capital, daysText, timeText } from "../../../../packages/domain/src/plan";
import { Hug, Pair } from "@/components/art";
import { GoogleButton } from "@/components/google-button";
import { InviteCard } from "@/components/invite-card";
import { ActionButton, GoalRow, Loading, Screen } from "@/components/ui";
import { count } from "@/lib/analytics";
import { drop, keep, recall } from "@/lib/browser";
import { useAcceptInvite, useInvite } from "@/lib/data";
import { useSession } from "@/lib/session";
import { toastError } from "@/lib/toast";

type As = "cheered" | "together";
/** Everything can be read before signing in, so people know exactly what they're saying yes to. */
export function Invited({ token }: { token: string }) {
  const invite = useInvite(token);
  const { uid, ready } = useSession();
  const accept = useAcceptInvite();
  const [choice, setChoice] = useState<As | null>(null);
  const sent = useRef(false);
  const key = `yes:${token}`;
  const open = invite?.state === "open";

  // They said yes, went to Google, and came back.
  useEffect(() => {
    const said = recall<As>(key);
    if (!ready || !said || sent.current || !open) return;
    sent.current = true;
    drop(key);
    accept({ token, as: said }).then(() => count("invite_accepted"), (error) => { sent.current = false; setChoice(null); toastError(error); });
  }, [ready, open, accept, token, key]);

  if (!invite) return <Loading />;
  if (invite.state === "gone") return <Told mood="resting" title="This invite has finished" text="It may have been used, cancelled or run out. Ask your friend for a new one." href={uid ? "/today" : "/"} link={uid ? "Go to Today" : "See what DuoTrak is"} />;
  if (invite.state === "own") return <Told mood="calm" title="This is your own invite" text="Send the link to a friend. Only they can say yes." href="/partner" link="Send it again" />;
  if (invite.state === "waiting") return <Told mood="waiting" title="You're in" text={`${invite.from} just has to confirm it's you. While you wait, is there something you want to do more of?`} href="/today" link="Pick something" />;
  if (invite.state === "joined") return <Told hug title={`You and ${invite.from} are partners`} text="See what's planned today." href="/partner" link={`See ${invite.from}'s goals`} />;

  const { from, goal } = invite, ask = invite.ask ?? "cheered";
  const yes = async (as: As) => {
    if (!uid) return setChoice(as);
    await accept({ token, as });
    count("invite_accepted");
  };
  return (
    <Screen>
      <h1 className="text-center">{from} wants your help</h1>
      <InviteCard caption={invite.caption ?? "Will you be my partner on DuoTrak?"} photoUrl={invite.photoUrl} from={from} />
      {goal && <div className="card"><GoalRow name={goal.name} picture={goal.picture} sub={`${capital(daysText(goal.days))} at ${timeText(goal.time)}`} /></div>}
      <p className="text-center">You&apos;ll see when {from} does it, and can send a cheer. You can add your own goals too.</p>
      <div className="push stack">
        {invite.viewerHasPartner ? <><p className="note text-center font-bold">You already have a partner. It&apos;s one at a time for now.</p><Link href="/today" className="btn">Go to Today</Link></>
          : choice ? <><p className="text-center font-bold">Sign in so {from} knows it&apos;s you.</p><GoogleButton before={() => keep(key, choice)} /><button type="button" className="btn btn-plain" onClick={() => { drop(key); setChoice(null); }}>Back</button></>
            : <><ActionButton className="btn btn-main" run={() => yes(ask)}>{ask === "together" ? "I'll do it too" : "I'm in"}</ActionButton><ActionButton className="btn btn-white" run={() => yes(ask === "together" ? "cheered" : "together")}>{ask === "together" ? "I'll just cheer" : "I'll do it with you"}</ActionButton><Link href="/" className="btn btn-plain">Not now</Link></>}
      </div>
    </Screen>
  );
}
const Told = ({ mood, hug, title, text, href, link }: { mood?: "calm" | "resting" | "waiting"; hug?: boolean; title: string; text: string; href: string; link: string }) => (
  <Screen><div className="my-auto stack text-center"><div className="mx-auto w-full max-w-xs">{hug ? <Hug /> : <Pair mood={mood} />}</div><h1>{title}</h1><p>{text}</p></div><Link href={href} className="btn btn-main">{link}</Link></Screen>
);
