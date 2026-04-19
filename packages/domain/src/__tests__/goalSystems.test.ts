import {
  computeBudgetSummary,
  getDefaultBudgetSystemConfig,
  recommendSupportSystems,
} from "../goalSystems";

test("computeBudgetSummary handles savings assistant totals and target gap", () => {
  const config = {
    ...getDefaultBudgetSystemConfig("savings_assistant"),
    monthly_income_cents: 400000,
    monthly_savings_target_cents: 150000,
  };

  const summary = computeBudgetSummary({
    systemId: "system-1",
    mode: "savings_assistant",
    config,
    now: new Date("2026-03-12T12:00:00Z"),
    entries: [
      {
        id: "entry-1",
        system_id: "system-1",
        entry_kind: "expense",
        amount_cents: 125000,
        currency_code: "USD",
        category_key: "food",
        merchant: "Grocer",
        note: null,
        entry_date: "2026-03-03",
        created_by: "user-1",
        created_at: 1,
        updated_at: 1,
      },
      {
        id: "entry-2",
        system_id: "system-1",
        entry_kind: "savings_transfer",
        amount_cents: 50000,
        currency_code: "USD",
        category_key: "savings",
        merchant: null,
        note: null,
        entry_date: "2026-03-05",
        created_by: "user-1",
        created_at: 2,
        updated_at: 2,
      },
    ],
  });

  expect(summary.total_income_cents).toBe(400000);
  expect(summary.total_expenses_cents).toBe(125000);
  expect(summary.total_savings_transfers_cents).toBe(50000);
  expect(summary.remaining_spendable_cents).toBe(225000);
  expect(summary.left_to_hit_savings_target_cents).toBe(100000);
});

test("recommendSupportSystems suggests budget accountability for partner-driven accountability", () => {
  const recommendations = recommendSupportSystems({
    goalText: "I need to stay disciplined with my spending this quarter",
    accountabilityType: "time_bound_action",
    hasPartner: true,
  });

  expect(recommendations[0]?.system_type).toBe("budget");
  expect(recommendations[0]?.recommended_mode).toBe("budget_accountability");
});
