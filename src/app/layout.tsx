import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { Toasts } from "@/components/ui";
import { Worker } from "@/components/worker";
import { Session } from "@/lib/session";
import { SITE } from "@/lib/site";
import "./globals.css";

const font = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "DuoTrak", template: "%s | DuoTrak" },
  description: "Do the thing. Bring a friend.",
  applicationName: "DuoTrak",
  appleWebApp: { capable: true, title: "DuoTrak", statusBarStyle: "default" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/favicon-32.png", sizes: "32x32", type: "image/png" }], apple: "/apple-touch-icon.png" },
  openGraph: { siteName: "DuoTrak", title: "DuoTrak", description: "Do the thing. Bring a friend.", images: [{ url: "/share.png", width: 1200, height: 630, alt: "DuoTrak" }] },
};
export const viewport: Viewport = { themeColor: "#FFFAF2", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" className={font.variable}><body className="font-sans"><Session>{children}<Toasts /></Session><Worker /></body></html>;
}
