"use client";

import BudgetSupportSystemCard from "@/components/goals/support-systems/BudgetSupportSystemCard";
import type { GoalSupportSystemSelection, SupportSystemRecommendation } from "@/schemas/goal";

export default function SupportSystemsStep({
  budgetRecommendation,
  budgetSelection,
  setBudgetSelection,
}: {
  budgetRecommendation: SupportSystemRecommendation | null;
  budgetSelection: GoalSupportSystemSelection | null;
  setBudgetSelection: (next: GoalSupportSystemSelection | null) => void;
}) {
  return (
    <div className="space-y-4">
      <BudgetSupportSystemCard
        recommendation={budgetRecommendation}
        selection={budgetSelection}
        onChange={setBudgetSelection}
      />
      {!budgetRecommendation && !budgetSelection ? (
        <div className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          No support system recommendation right now. You can still attach a budget tracker manually if this goal needs a finance layer.
        </div>
      ) : null}
    </div>
  );
}
