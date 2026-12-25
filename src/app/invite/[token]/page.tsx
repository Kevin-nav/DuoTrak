import { fetchQuery } from "convex/nextjs";
import type { Metadata } from "next";
import { cache } from "react";
import { api } from "../../../../convex/_generated/api";
import { Invited } from "./invited";

const look = cache(async (token: string) => { try { return await fetchQuery(api.invites.preview, { token }); } catch { return null; } });

/** What WhatsApp and other chats show under the link. */
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const invite = await look(token);
  const open = invite?.state === "open";
  const title = open ? `${invite.from} wants your help` : "DuoTrak";
  const description = (open && invite.caption) || "Do the thing. Bring a friend.";
  return { title: { absolute: title }, description, robots: { index: false }, openGraph: { title, description, images: open ? [{ url: `/invite/${token}/card?shape=wide`, width: 1200, height: 630, alt: description }] : ["/share.png"] }, twitter: { card: "summary_large_image" } };
}
export default async function Page({ params }: { params: Promise<{ token: string }> }) { return <Invited token={(await params).token} />; }
