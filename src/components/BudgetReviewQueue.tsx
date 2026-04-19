"use client";

import { Button } from "@/components/ui/button";

function formatCurrency(amountCents: number, currencyCode: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currencyCode || "USD",
  }).format(amountCents / 100);
}

export default function BudgetReviewQueue({
  items,
  onApprove,
  onFlag,
}: {
  items: any[];
  onApprove: (reviewId: string) => void;
  onFlag: (reviewId: string) => void;
}) {
  if (!items.length) {
    return null;
  }

  return (
    <div className="rounded-xl border border-cool-gray bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-6">
      <div className="mb-4">
        <h2 className="text-lg font-bold text-charcoal dark:text-gray-100 sm:text-xl">Budget Accountability Queue</h2>
        <p className="text-sm text-stone-gray dark:text-gray-300">
          Weekly budget summaries from your partner that need a quick review.
        </p>
      </div>
      <div className="space-y-3">
        {items.map((item) => (
          <div key={item.id ?? item._id} className="rounded-lg border border-cool-gray p-4 dark:border-gray-600">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h3 className="font-semibold text-charcoal dark:text-gray-100">{item.goal_name}</h3>
                <p className="text-xs text-stone-gray dark:text-gray-400">Review period {item.review_period_key}</p>
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                  <div className="rounded-lg bg-gray-50 p-2 dark:bg-gray-900/30">
                    <div className="text-stone-gray dark:text-gray-400">Income</div>
                    <div className="font-semibold text-charcoal dark:text-gray-100">
                      {formatCurrency(item.snapshot?.total_income_cents ?? 0, item.snapshot?.currency_code || "USD")}
                    </div>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-2 dark:bg-gray-900/30">
                    <div className="text-stone-gray dark:text-gray-400">Spent</div>
                    <div className="font-semibold text-charcoal dark:text-gray-100">
                      {formatCurrency(item.snapshot?.total_expenses_cents ?? 0, item.snapshot?.currency_code || "USD")}
                    </div>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-2 dark:bg-gray-900/30">
                    <div className="text-stone-gray dark:text-gray-400">Saved</div>
                    <div className="font-semibold text-charcoal dark:text-gray-100">
                      {formatCurrency(item.snapshot?.total_savings_transfers_cents ?? 0, item.snapshot?.currency_code || "USD")}
                    </div>
                  </div>
                  <div className="rounded-lg bg-gray-50 p-2 dark:bg-gray-900/30">
                    <div className="text-stone-gray dark:text-gray-400">Left</div>
                    <div className="font-semibold text-charcoal dark:text-gray-100">
                      {formatCurrency(item.snapshot?.remaining_spendable_cents ?? 0, item.snapshot?.currency_code || "USD")}
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => onFlag(String(item.id ?? item._id))}>
                  Flag
                </Button>
                <Button size="sm" onClick={() => onApprove(String(item.id ?? item._id))}>
                  Approve
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
