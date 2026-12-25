import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { NewGoal } from "./new-goal";

export const metadata: Metadata = { title: "New goal" };
export default function Page() { return <Suspense fallback={<Loading />}><NewGoal /></Suspense>; }
