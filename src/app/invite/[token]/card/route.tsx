import { fetchQuery } from "convex/nextjs";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import QRCode from "qrcode";
import { api } from "../../../../../convex/_generated/api";
import { drawInviteArt, drawWordmark } from "@/lib/characters";
import { SITE } from "@/lib/site";

const SIZES = { wide: [1200, 630], square: [1080, 1080], tall: [1080, 1920] } as const;
const svg = (box: string, inner: string) => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${inner}</svg>`).toString("base64")}`;
const font = readFile(join(process.cwd(), "src/assets/fonts/plus-jakarta-sans-800.woff"));

/** Photos are redrawn as JPEG before upload. If one can't be loaded, the drawing takes its place. */
async function loadPhoto(url: string | null) {
  if (!url) return null;
  try {
    const answer = await fetch(url, { signal: AbortSignal.timeout(8000) });
    return answer.ok ? `data:image/jpeg;base64,${Buffer.from(await answer.arrayBuffer()).toString("base64")}` : null;
  } catch {
    return null;
  }
}

/** The invite as a picture: for link previews, chats and stories. A picture in a story can't be tapped, so that one has a code to scan. */
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const asked = new URL(request.url).searchParams.get("shape");
  const shape = asked === "square" || asked === "tall" ? asked : "wide";
  const invite = await fetchQuery(api.invites.preview, { token }).catch(() => null);
  if (!invite || invite.state !== "open") return new Response("Not found", { status: 404 });
  const [width, height] = SIZES[shape];
  const caption = `“${invite.caption ?? "Will you be my partner on DuoTrak?"}”`;
  const photo = (await loadPhoto(invite.photoUrl)) ?? svg("0 0 160 112", drawInviteArt());
  const wordmark = svg("0 -8 482 112", drawWordmark());
  const code = shape === "tall" ? await QRCode.toDataURL(`${SITE}/invite/${token}`, { margin: 1, width: 300, color: { dark: "#2E2620", light: "#FFFFFF" } }) : null;
  const long = caption.length > 80;
  /* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text -- drawn into a picture, not a web page */
  return new ImageResponse(
    shape === "wide" ? (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#F6EDDF", alignItems: "center", padding: 50, gap: 46 }}>
        <div style={{ display: "flex", background: "#fff", padding: 18, borderRadius: 14 }}><img src={photo} width={600} height={420} style={{ objectFit: "cover" }} /></div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 34 }}><div style={{ display: "flex", fontSize: long ? 36 : 45, lineHeight: 1.25, color: "#2E2620" }}>{caption}</div><img src={wordmark} width={232} height={54} /></div>
      </div>
    ) : (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: shape === "tall" ? "#FBE3A6" : "#F6EDDF", alignItems: "center", justifyContent: "center", padding: 60, gap: 50 }}>
        <div style={{ display: "flex", flexDirection: "column", background: "#fff", padding: 28, borderRadius: 18, width: 900 }}><img src={photo} width={844} height={591} style={{ objectFit: "cover" }} /><div style={{ display: "flex", padding: "32px 10px 14px", fontSize: long ? 41 : 52, lineHeight: 1.25, color: "#2E2620" }}>{caption}</div></div>
        {code && <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 22 }}><img src={code} width={300} height={300} style={{ borderRadius: 24 }} /><div style={{ display: "flex", fontSize: 38, color: "#2E2620" }}>Scan to say yes</div></div>}
        <img src={wordmark} width={shape === "tall" ? 340 : 232} height={shape === "tall" ? 79 : 54} />
      </div>
    ),
    { width, height, fonts: [{ name: "Jakarta", data: await font, weight: 800 }], headers: { "Cache-Control": "public, max-age=300" } },
  );
}
