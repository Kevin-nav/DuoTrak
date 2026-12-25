"use client";
import { useState } from "react";
import { signInWithGoogle } from "@/lib/auth";
import { isInsideApp, useBrowser } from "@/lib/browser";
import { toast } from "@/lib/toast";
import { GoogleIcon } from "./icons";

/** Google won't sign people in inside another app's browser, so say what to do instead of failing. */
export function GoogleButton({ children = "Continue with Google", before }: { children?: string; before?: () => void }) {
  const [problem, setProblem] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const inside = useBrowser(isInsideApp, false);
  if (inside) return (
    <div className="note stack text-center"><b>Open this in your browser</b><p className="quiet">Google sign-in doesn&apos;t work inside this app. Copy the link and open it in Safari or Chrome.</p>
      <button type="button" className="btn btn-main" onClick={async () => { try { await navigator.clipboard.writeText(window.location.href); toast("Link copied"); } catch { toast("Use the menu at the top to open it in your browser"); } }}>Copy the link</button>
    </div>
  );
  return (
    <div className="stack">
      <button type="button" className="btn btn-white min-h-14 text-base" disabled={working} onClick={async () => { setWorking(true); setProblem(null); before?.(); setProblem(await signInWithGoogle()); setWorking(false); }}><GoogleIcon />{working ? "Opening Google..." : children}</button>
      {problem && <p className="error text-center" role="alert">{problem}</p>}
    </div>
  );
}
