"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { Pair } from "@/components/art";
import { GoogleButton } from "@/components/google-button";
import { Loading, Screen } from "@/components/ui";
import { safePath } from "@/lib/paths";
import { useSession } from "@/lib/session";

export function Login() {
  const { uid, loading } = useSession();
  const router = useRouter();
  const next = safePath(useSearchParams().get("next"));
  useEffect(() => { if (uid) router.replace(next); }, [uid, next, router]);
  if (loading || uid) return <Loading />;
  return (
    <Screen>
      <div className="my-auto stack text-center"><div className="mx-auto w-full max-w-sm"><Pair mood="happy" /></div><h1 className="text-[33px]">DuoTrak</h1><p className="text-[17px]">Do the thing. Bring a friend.</p></div>
      <div className="stack"><GoogleButton /><p className="quiet text-center">No password to remember.</p><p className="quiet text-center"><Link href="/privacy" className="inline-flex min-h-11 items-center underline">What we keep, and why</Link></p></div>
    </Screen>
  );
}
