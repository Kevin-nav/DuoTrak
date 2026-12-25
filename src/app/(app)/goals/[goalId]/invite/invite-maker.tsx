"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { capital, daysText, localNow, lowerFirst, timeText, whenText } from "../../../../../../packages/domain/src/plan";
import { Hug } from "@/components/art";
import { InviteCard } from "@/components/invite-card";
import { ReminderCard } from "@/components/reminders";
import { ShareInvite } from "@/components/share-invite";
import { ActionButton, Back, Loading, Screen } from "@/components/ui";
import { timezone, useBrowser } from "@/lib/browser";
import { count } from "@/lib/analytics";
import { useChangeGoal, useCreateInvite, useGoal, useMe, useUpload, type GoalDetail, type GoalId } from "@/lib/data";
import { redraw } from "@/lib/photo";
import { toast } from "@/lib/toast";

type Ask = "cheered" | "together";
const RATIO = 10 / 7;
const captions = (goal: GoalDetail, ask: Ask) => {
  const what = lowerFirst(goal.name);
  return [
    ["Kind", `I want to ${what}. Will you ${ask === "together" ? "do it with me" : "cheer me on"}?`],
    ["Funny", `I told everyone I'd ${what}. Please don't let me quit.`],
    ["Dare", ask === "together" ? `${capital(what)}, ${daysText(goal.days)}. Bet you can't keep up.` : `Bet I can ${what}, ${daysText(goal.days)}. Watch me.`],
  ] as const;
};

export function InviteMaker({ goalId }: { goalId: GoalId }) {
  const goal = useGoal(goalId);
  const me = useMe();
  const router = useRouter();
  const clock = useBrowser(() => localNow(Date.now(), timezone()).time, "");
  const isNew = useSearchParams().get("new") === "1";
  const shared = goal && goal.mode !== "solo";
  useEffect(() => { if (shared && !isNew) router.replace(`/goals/${goalId}`); }, [shared, isNew, goalId, router]);
  if (!goal || !me) return <Loading />;
  const later = goal.due && !goal.you ? "/today" : isNew ? "/goals" : `/goals/${goalId}`;
  const first = goal.due ? "today" : goal.next ? whenText(goal.next, goal.day) : null;
  const top = isNew
    ? <><header className="text-center"><h1>You&apos;re set</h1>{first && <p className="mt-1">{goal.due && clock > goal.time ? "You can do the first one today." : `First one is ${first} at ${timeText(goal.time)}.`}</p>}</header><ReminderCard when={timeText(goal.time)} /></>
    : <><Back href={`/goals/${goalId}`}>{goal.name}</Back><h1>{me.partnerName ? `Share with ${me.partnerName}` : "Invite someone"}</h1></>;
  return <Screen>{top}{me.partnerName ? <WithPartner goal={goal} partner={me.partnerName} later={later} /> : <Maker goal={goal} later={later} isNew={isNew} />}</Screen>;
}

function WithPartner({ goal, partner, later }: { goal: GoalDetail; partner: string; later: string }) {
  const change = useChangeGoal();
  const router = useRouter();
  const share = (mode: Ask) => ({ run: () => change({ goalId: goal.id, name: goal.name, days: goal.days, time: goal.time, small: goal.small, mode }), onDone: () => { toast(`${partner} can see it now`); router.replace(later); } });
  return <>
    <div className="mx-auto w-52"><Hug /></div><p className="text-center">Do you want {partner} in on this one?</p>
    <div className="push stack"><ActionButton className="btn btn-main" {...share("cheered")}>{partner} cheers me on</ActionButton><ActionButton className="btn btn-white" {...share("together")}>We do it together</ActionButton><Link href={later} className="btn btn-plain">Keep it to myself</Link></div>
  </>;
}

function Maker({ goal, later, isNew }: { goal: GoalDetail; later: string; isNew: boolean }) {
  const createInvite = useCreateInvite();
  const upload = useUpload();
  const [ask, setAsk] = useState<Ask>("cheered");
  const [own, setOwn] = useState<string | null>(null);
  const [style, setStyle] = useState(0);
  const [writing, setWriting] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [spot, setSpot] = useState({ x: 0.5, y: 0.5 });
  const [token, setToken] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number; from: { x: number; y: number } } | null>(null);
  const photoUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);
  const ideas = captions(goal, ask);
  const caption = own ?? ideas[style][1];

  if (token) return <><div className="mx-auto w-[88%]"><InviteCard caption={caption} photoUrl={photoUrl} position={`${spot.x * 100}% ${spot.y * 100}%`} /></div><div className="push stack"><ShareInvite token={token} /><Link href={later} className="btn btn-plain">Done</Link></div></>;

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const box = event.currentTarget.getBoundingClientRect(), hold = (value: number) => Math.max(0, Math.min(1, value));
    setSpot({ x: hold(drag.current.from.x - (event.clientX - drag.current.x) / box.width), y: hold(drag.current.from.y - (event.clientY - drag.current.y) / box.height) });
  };
  const nudge = (x: number, y: number) => setSpot((old) => ({ x: Math.max(0, Math.min(1, old.x + x)), y: Math.max(0, Math.min(1, old.y + y)) }));
  const make = async () => {
    let photoId;
    if (photo) {
      const ready = await redraw(photo, { ratio: RATIO, ...spot }).catch(() => null);
      if (!ready) return toast("That photo can't be opened. Try another one.");
      photoId = await upload(ready);
    }
    setToken(await createInvite({ goalId: goal.id, ask, caption: caption.trim(), photoId }));
    count("invite_made");
  };
  return <>
    {isNew && <p className="-mb-2 text-center font-bold">Want someone with you?</p>}
    <div className="mx-auto w-[88%]" style={photo ? { touchAction: "none", cursor: "grab" } : undefined} tabIndex={photo ? 0 : undefined} role={photo ? "group" : undefined} aria-label={photo ? "Your photo. Drag it, or use the arrow keys, to move it in the frame" : undefined}
      onPointerDown={(event) => { if (!photo) return; event.currentTarget.setPointerCapture(event.pointerId); drag.current = { x: event.clientX, y: event.clientY, from: spot }; }} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
      onKeyDown={(event) => { const step = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }[event.key]; if (photo && step) { event.preventDefault(); nudge(step[0], step[1]); } }}>
      <InviteCard caption={caption} photoUrl={photoUrl} position={`${spot.x * 100}% ${spot.y * 100}%`} />
    </div>
    {photo && <p className="quiet -mt-2 text-center">Drag the photo to move it.</p>}
    <div className="grid grid-cols-2 gap-2"><button type="button" className="btn" onClick={() => (photo ? setPhoto(null) : input.current?.click())}>{photo ? "Remove photo" : "Use my photo"}</button><button type="button" className="btn" aria-expanded={writing} onClick={() => setWriting(!writing)}>Change words</button></div>
    <input ref={input} type="file" accept="image/*" className="hidden" aria-label="Choose a photo" onChange={(event) => { const file = event.target.files?.[0]; if (file) { setPhoto(file); setSpot({ x: 0.5, y: 0.5 }); } event.target.value = ""; }} />
    {writing && <div className="stack"><div className="chips">{ideas.map(([name], index) => <button type="button" key={name} className="chip" aria-pressed={own === null && style === index} onClick={() => { setOwn(null); setStyle(index); }}>{name}</button>)}</div><textarea className="field" rows={3} maxLength={140} aria-label="Your words" value={caption} onChange={(event) => setOwn(event.target.value)} /></div>}
    <div className="stack"><h2>What are you asking them to do?</h2><div className="chips"><button type="button" className="chip" aria-pressed={ask === "cheered"} onClick={() => setAsk("cheered")}>Cheer me on</button><button type="button" className="chip" aria-pressed={ask === "together"} onClick={() => setAsk("together")}>Do it with me</button></div></div>
    <div className="push stack"><ActionButton className="btn btn-main" busy="Making it..." disabled={!caption.trim()} run={make}>Make the invite</ActionButton><Link href={later} className="btn btn-plain">{isNew ? "Later" : "Not now"}</Link></div>
  </>;
}
