import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { Login } from "./login";

export const metadata: Metadata = { title: "Sign in" };
export default function Page() { return <Suspense fallback={<Loading />}><Login /></Suspense>; }
