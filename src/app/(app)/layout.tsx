"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Loading, Screen } from "@/components/ui";
import { Tabs } from "@/components/tabs";
import { useSession } from "@/lib/session";

/** Pages where one decision is being made, so the tabs step aside. */
const FOCUSED = [/^\/goals\/bigger$/, /^\/goals\/[^/]+\/invite$/, /^\/recap$/, /^\/you/];

export default function AppLayout({ children }: { children: ReactNode }) {
  const { uid, loading, problem, retry } = useSession();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => { if (!loading && !uid) router.replace(`/login?next=${encodeURIComponent(path)}`); }, [loading, uid, path, router]);
  if (problem) return <Screen><div className="m-auto stack text-center"><h1>We couldn&apos;t sign you in</h1><p>{problem}</p><button type="button" className="btn btn-main" onClick={retry}>Try again</button></div></Screen>;
  if (loading || !uid) return <Loading />;
  if (FOCUSED.some((rule) => rule.test(path))) return children;
  return <div className="with-tabs">{children}<Tabs /></div>;
}
