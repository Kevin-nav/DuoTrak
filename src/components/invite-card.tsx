"use client";
import { drawInviteArt } from "@/lib/characters";
import { Art } from "./art";

/** The picture and words someone sees. The shared image is drawn on the server to match. */
export const InviteCard = ({ caption, photoUrl, position = "50% 50%", from }: { caption: string; photoUrl?: string | null; position?: string; from?: string }) => (
  <figure className="polaroid">
    {/* eslint-disable-next-line @next/next/no-img-element -- a local preview or a private, short-lived address */}
    {photoUrl ? <img src={photoUrl} alt={from ? `Photo from ${from}` : "Your photo"} draggable={false} className="block w-full select-none object-cover" style={{ aspectRatio: "10 / 7", objectPosition: position }} /> : <Art box="0 0 160 112" markup={drawInviteArt()} />}
    <figcaption><p>&ldquo;{caption}&rdquo;</p></figcaption>
  </figure>
);
