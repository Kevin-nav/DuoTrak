import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "./art";

export const TextPage = ({ title, children }: { title: string; children: ReactNode }) => (
  <main className="screen"><Link href="/" aria-label="DuoTrak home" className="inline-flex min-h-11 w-fit items-center"><Wordmark className="h-8 w-auto" /></Link><h1>{title}</h1><div className="prose-plain">{children}</div>
    <footer className="quiet mt-4 flex gap-6 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center"><Link href="/help">Help</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></footer></main>
);
