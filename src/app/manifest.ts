import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/", name: "DuoTrak", short_name: "DuoTrak", description: "Do the thing. Bring a friend.", start_url: "/today", scope: "/", display: "standalone", background_color: "#FFFAF2", theme_color: "#FFFAF2",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
    shortcuts: [{ name: "New goal", url: "/goals/new" }],
  };
}
