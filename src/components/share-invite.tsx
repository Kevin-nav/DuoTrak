"use client";
import { useEffect, useState } from "react";
import { toast } from "@/lib/toast";

/** The picture is fetched before the tap, because phones only open the share sheet straight after one. */
export function ShareInvite({ token }: { token: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const link = `${window.location.origin}/invite/${token}`;
  const picture = (shape: "square" | "tall") => `/invite/${token}/card?shape=${shape}`;
  useEffect(() => {
    let current = true;
    fetch(`/invite/${token}/card?shape=square`).then(async (answer) => { if (!answer.ok) throw new Error(); const blob = await answer.blob(); if (current) setFile(new File([blob], "duotrak-invite.png", { type: "image/png" })); }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [token]);
  const copy = async () => { try { await navigator.clipboard.writeText(link); toast("Link copied. Paste it in a chat"); } catch { toast(link); } };
  const share = async () => {
    const withPicture = file && navigator.canShare?.({ files: [file] }) ? { files: [file], text: link } : { url: link };
    try { await navigator.share(withPicture); } catch (error) { if ((error as Error).name !== "AbortError") await copy(); }
  };
  const canShare = typeof navigator.share === "function";
  return (
    <div className="stack">
      {canShare ? <button type="button" className="btn btn-main" disabled={!file && !failed} onClick={share}>{file || failed ? "Share invite" : "Getting your picture ready..."}</button> : <button type="button" className="btn btn-main" onClick={copy}>Copy the link</button>}
      <div className="grid grid-cols-2 gap-2">{canShare ? <button type="button" className="btn" onClick={copy}>Copy the link</button> : <a className="btn" href={picture("square")} download="duotrak-invite.png">Save picture</a>}<a className="btn" href={picture("tall")} download="duotrak-story.png">Save for stories</a></div>
      <p className="quiet text-center">Anyone with the link can see this picture and these words. It works once, for 14 days.</p>
    </div>
  );
}
