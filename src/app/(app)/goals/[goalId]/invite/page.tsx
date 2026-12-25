import { Suspense } from "react";
import { Loading } from "@/components/ui";
import type { GoalId } from "@/lib/data";
import { InviteMaker } from "./invite-maker";

export default async function Page({ params }: { params: Promise<{ goalId: string }> }) {
  return <Suspense fallback={<Loading />}><InviteMaker goalId={(await params).goalId as GoalId} /></Suspense>;
}
