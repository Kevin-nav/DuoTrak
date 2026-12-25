"use client";
import { useEffect, useRef } from "react";
import { catchScene, drawDay, drawFace, drawHug, drawPair, drawWordmark, SCENE_BOX, SETTLED, soloScene, type PairMood, type Pose } from "@/lib/characters";
import { useStill } from "@/lib/browser";

/** `markup` only ever comes from lib/characters, which builds it from numbers and fixed colours. */
export function Art({ box, markup, label, className }: { box: string; markup: string; label?: string; className?: string }) {
  return <svg viewBox={box} className={className ?? "block h-auto w-full"} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} dangerouslySetInnerHTML={{ __html: markup }} />;
}
export const Pair = ({ mood, className, box = "0 14 160 96" }: { mood?: PairMood; className?: string; box?: string }) => <Art box={box} markup={drawPair(mood)} className={className} />;
export const Hug = ({ className }: { className?: string }) => <Art box="50 36 260 176" markup={`<circle cx="180" cy="124" r="80" fill="#F7C548"/>${drawHug(180, 178, 1.2)}`} className={className} />;
export const Wordmark = ({ className }: { className?: string }) => <Art box="0 -8 482 112" markup={drawWordmark()} label="DuoTrak" className={className} />;
export const Face = ({ who, pose, ground = "#FBE3A6", size = 46 }: { who: "u" | "o"; pose?: Pose; ground?: string; size?: number }) => (
  <span className="face" style={{ width: size, height: size }}><Art box="0 0 80 80" markup={`<rect width="80" height="80" fill="${ground}"/>${drawFace(who, pose)}`} /></span>
);
export const Day = ({ mark }: { mark: Parameters<typeof drawDay>[0] }) => <Art box="0 0 80 80" markup={drawDay(mark)} />;

const LIVELY_SECONDS = 14;
/**
 * The check-in animation. Plays once from `startedAt`, and again for the other half when `partner` turns true.
 * Tap to skip. With reduced motion it simply shows how it ends.
 */
export function Stage({ shared, you, partner, startedAt, partnerName }: { shared: boolean; you: boolean; partner: boolean; startedAt: number | null; partnerName?: string | null }) {
  const canvas = useRef<SVGSVGElement>(null);
  const still = useStill();
  const times = useRef<{ you: number | null; partner: number | null }>({ you: null, partner: null });
  const wake = useRef(0);
  const seen = useRef(false);

  useEffect(() => {
    const now = performance.now(), t = times.current, long = -SETTLED * 1000;
    const fresh = startedAt !== null && now - startedAt < 3000;
    if (!you) t.you = null;
    else if (t.you === null) t.you = fresh ? startedAt : now + long;
    // If they were first, "o" waits for you to open your arms before it jumps.
    if (!partner || !you) t.partner = null;
    else if (t.partner === null) t.partner = seen.current ? Math.max(now, t.you! + 950) : fresh ? startedAt! + 950 : now + long;
    seen.current = true;
    wake.current = now;
  }, [you, partner, startedAt]);

  useEffect(() => {
    let frame = 0, last = 0;
    const draw = (now: number) => {
      frame = 0;
      const since = (at: number | null) => (at === null ? -1 : still ? SETTLED : (now - at) / 1000);
      const idle = now - wake.current > 3200;
      // Smooth while something is happening, gentler while they're only breathing, and then at rest to save the battery.
      if (canvas.current && (still || !idle || now - last > 40)) {
        last = now;
        const clock = still ? 1 : now / 1000;
        canvas.current.innerHTML = shared ? catchScene(since(times.current.you), since(times.current.partner), clock) : soloScene(since(times.current.you), clock);
      }
      if (!still && now - wake.current < LIVELY_SECONDS * 1000) frame = requestAnimationFrame(draw);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(frame);
  }, [shared, still, you, partner]);

  const skip = () => {
    const end = performance.now() - SETTLED * 1000, t = times.current;
    if (t.you !== null) t.you = Math.min(t.you, end);
    if (t.partner !== null) t.partner = Math.min(t.partner, end);
  };
  const label = !shared ? "The orange u catches a star" : partner ? "The blue o jumps into the orange u's arms" : `The orange u holds its arms open, waiting for ${partnerName ?? "your partner"}`;
  return <svg ref={canvas} viewBox={SCENE_BOX} className="stage" role="img" aria-label={label} onClick={skip} />;
}
