"use client";
import { ConvexError } from "convex/values";
import { Pair } from "@/components/art";

/** Loads the page fresh rather than redrawing it, because a refused request would only be refused again. */
export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  const known = error instanceof ConvexError && typeof error.data === "string";
  return <main className="screen"><div className="my-auto stack text-center"><div className="mx-auto w-full max-w-xs"><Pair mood="resting" /></div><h1>{known ? String(error.data) : "Something went wrong"}</h1><p>{known ? "It may have been removed, or it isn't shared with you." : "Your ticks are safe. Try opening this page again."}</p></div>{!known && <button type="button" className="btn btn-main" onClick={() => window.location.reload()}>Try again</button>}<a href="/today" className={known ? "btn btn-main" : "btn"}>Go to Today</a></main>;
}
