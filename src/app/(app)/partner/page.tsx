"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { timeText } from "../../../../packages/domain/src/plan";
import { Art, Face } from "@/components/art";
import { ShareInvite } from "@/components/share-invite";
import { ActionButton, GoalRow, Loading, Screen, Title } from "@/components/ui";
import { drawU } from "@/lib/characters";
import { useCancelInvite, useCheer, useGoals, useMarkRead, useMessages, useNudge, usePartner, useSay, useUnread, type PartnerPage } from "@/lib/data";
import { toast, toastError } from "@/lib/toast";

const QUIET_DAYS = 3;
const clock = (at: number) => new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(at);
const month = (at: number) => new Intl.DateTimeFormat("en-GB", { month: "long", ...(Date.now() - at > 300 * 86_400_000 ? { year: "numeric" } : {}) }).format(at);

export default function PartnerScreen() {
  const page = usePartner();
  if (!page) return <Loading />;
  return page.partner ? <WithPartner page={page} partner={page.partner} /> : <Alone page={page} />;
}

const EmptySeat = () => <Art box="30 60 300 130" markup={`<path d="M218 176a30 30 0 1 1 .1 0z" fill="none" stroke="#CDA64A" stroke-width="5" stroke-dasharray="3 12" stroke-linecap="round"/>${drawU({ x: 136, y: 180, k: 1.25, lookX: 0.9, r: 4 })}`} />;
function Alone({ page }: { page: PartnerPage }) {
  const goals = useGoals();
  const cancel = useCancelInvite();
  const [sharing, setSharing] = useState<string | null>(null);
  const goal = goals?.find((item) => item.mine && !item.finished && !item.paused);
  const invites = page.partner ? [] : page.invites ?? [];
  return (
    <Screen><Title title="Partner" />
      <div className="hero"><EmptySeat /><b>{page.waitingFor ? `Waiting for ${page.waitingFor}` : invites.length ? "Your invite is on its way" : "There's room for one more"}</b><p>{page.waitingFor ? `You said yes. ${page.waitingFor} just has to confirm it's you.` : invites.length ? "They'll show up here once they say yes. Keep going in the meantime." : "Invite someone to see your ticks and cheer you on."}</p></div>
      {invites.map((invite) => (
        <div key={invite.id} className="note stack"><div><b>{invite.goalName ? `Invite for "${invite.goalName}"` : "Your invite"}</b><p className="quiet">Not answered yet. Made on {new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" }).format(invite.sentAt)}.</p></div>
          {sharing === invite.id ? <ShareInvite token={invite.token} /> : <div className="grid grid-cols-2 gap-2"><button type="button" className="btn btn-white" onClick={() => setSharing(invite.id)}>Send it again</button><ActionButton className="btn btn-white" run={() => cancel({ inviteId: invite.id })} onDone={() => toast("Invite cancelled. The link no longer works")}>Cancel it</ActionButton></div>}
        </div>
      ))}
      {!invites.length && !page.waitingFor && <Link href={goal ? `/goals/${goal.id}/invite` : "/goals/new"} className="btn btn-main">{goal ? "Invite someone" : "Make a goal to invite someone to"}</Link>}
      <p className="quiet text-center">You can keep going alone. Nothing is locked.</p>
    </Screen>
  );
}

function WithPartner({ page, partner }: { page: PartnerPage; partner: NonNullable<PartnerPage["partner"]> }) {
  const cheer = useCheer();
  const nudge = useNudge();
  const quiet = partner.quietDays >= QUIET_DAYS;
  const goals = page.partner ? page.goals ?? [] : [];
  const lastSeen = new Intl.DateTimeFormat("en-GB", partner.quietDays < 7 ? { weekday: "long" } : { day: "numeric", month: "long" }).format(partner.lastSeen);
  const box = useRef<HTMLInputElement>(null);
  return (
    <Screen>
      <header className="flex items-center gap-3"><Face who="o" size={56} ground={quiet ? "#D9D3EC" : undefined} pose={quiet ? { asleep: true, mouth: 0 } : {}} /><div><h1 className="text-[24px]">{partner.name}</h1><p className="quiet">{quiet ? `Last here on ${lastSeen}` : `Your partner since ${month(partner.since)}`}</p></div></header>
      {quiet && <div className="note stack"><div><b>{partner.name} has been quiet for {partner.quietDays} days</b><p className="quiet">Your own ticks still count in full.</p></div><button type="button" className="btn btn-white" onClick={() => box.current?.focus()}>Say hello</button></div>}
      <section className="stack"><h2>{partner.name}&apos;s goals today</h2>
        {goals.map((goal) => (
          <div className="card" key={goal.id}>
            <GoalRow name={goal.name} picture={goal.picture} href={goal.together ? `/goals/${goal.id}` : undefined} sub={goal.doneAt ? `Done at ${clock(goal.doneAt)}${goal.together ? " · with you" : ""}` : `${timeText(goal.time)}${goal.together ? " · with you" : ""}`} tail={<span className="tail pr-3">
              {goal.doneAt ? goal.cheered ? <span className="quiet font-bold">Cheered</span> : <ActionButton className="btn btn-small btn-gold" busy="Cheer" run={() => cheer({ goalId: goal.id, day: goal.day })}>Cheer</ActionButton>
                : goal.nudged ? <span className="quiet font-bold">Nudged</span> : <ActionButton className="btn btn-small" busy="Nudge" run={() => nudge({ goalId: goal.id, day: goal.day })}>Nudge</ActionButton>}</span>} />
            {/* eslint-disable-next-line @next/next/no-img-element -- a private, short-lived address */}
            {goal.photoUrl && <img src={goal.photoUrl} alt={`${partner.name}'s photo for ${goal.name}`} className="block max-h-96 w-full object-cover" />}
          </div>
        ))}
        {!goals.length && <p className="note quiet">{page.partner && page.sharesNothing ? `${partner.name} hasn't shared a goal with you yet.` : `Nothing planned for ${partner.name} today.`}</p>}
      </section>
      <Messages name={partner.name} box={box} />
    </Screen>
  );
}

function Messages({ name, box }: { name: string; box: React.RefObject<HTMLInputElement | null> }) {
  const messages = useMessages();
  const unread = useUnread();
  const markRead = useMarkRead();
  const say = useSay();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const said = useRef(false);
  useEffect(() => {
    const read = () => { if (unread > 0 && document.visibilityState === "visible") void markRead({}).catch(() => {}); };
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [unread, markRead]);
  // Only follow your own new message. Opening the page starts at the top, on their day.
  useEffect(() => { if (said.current) { said.current = false; end.current?.scrollIntoView({ block: "end" }); } }, [messages?.length]);
  const send = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    said.current = true;
    try { await say({ text }); setText(""); } catch (error) { said.current = false; toastError(error); } finally { setSending(false); box.current?.focus(); }
  };
  return (
    <section className="push stack"><h2>Messages</h2>
      <div className="stack gap-2" role="log" aria-label={`Messages with ${name}`}>
        {messages?.map((message) => (
          <div key={message.id} className={`bubble ${message.mine ? "mine" : ""}`}><span className="sr-only">{message.mine ? "You: " : `${name}: `}</span>{message.text}
            {message.files.map((file) => file.type === "image"
              // eslint-disable-next-line @next/next/no-img-element -- photos sent before the rebuild
              ? <img key={file.url} src={file.url} alt={file.name} className="mt-2 max-h-72 rounded-xl" /> : <a key={file.url} href={file.url} target="_blank" rel="noreferrer" className="mt-1 block font-bold underline">{file.name}</a>)}
          </div>
        ))}
        {messages?.length === 0 && <p className="quiet">Nothing yet. A quick hello goes a long way.</p>}
      </div>
      <div ref={end} className="scroll-mb-28" />
      <form className="flex gap-2" onSubmit={send}><input ref={box} className="field flex-1 text-base" aria-label={`Message ${name}`} placeholder={`Message ${name}`} maxLength={1000} enterKeyHint="send" value={text} onChange={(event) => setText(event.target.value)} /><button type="submit" className="btn btn-dark" disabled={!text.trim() || sending}>Send</button></form>
    </section>
  );
}
