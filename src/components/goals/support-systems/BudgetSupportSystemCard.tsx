"use client";

import { useMemo } from "react";
import type {
  BudgetCategory,
  BudgetSystemMode,
  GoalSupportSystemSelection,
  SupportSystemRecommendation,
} from "@/schemas/goal";
import {
  DEFAULT_BUDGET_CATEGORIES,
  buildBudgetSelection,
  getDefaultBudgetSystemConfig,
} from "../../../../packages/domain/src/goalSystems";

const MODE_OPTIONS: Array<{ value: BudgetSystemMode; label: string; description: string }> = [
  {
    value: "savings_assistant",
    label: "Savings Goal",
    description: "Track income, expenses, and savings transfers so leftover cash gets routed to your goal.",
  },
  {
    value: "budget_tracker",
    label: "Budgeting Only",
    description: "Keep a personal budget with category tracking and no partner review.",
  },
  {
    value: "budget_accountability",
    label: "Budgeting + Accountability",
    description: "Share a weekly summary review with your partner while keeping daily entries private.",
  },
];

function dollarsToCents(value: string): number {
  const normalized = Number(value);
  if (!Number.isFinite(normalized)) return 0;
  return Math.max(0, Math.round(normalized * 100));
}

function centsToDollars(value?: number | null): string {
  if (typeof value !== "number") return "";
  return (value / 100).toString();
}

export default function BudgetSupportSystemCard({
  recommendation,
  selection,
  onChange,
}: {
  recommendation: SupportSystemRecommendation | null;
  selection: GoalSupportSystemSelection | null;
  onChange: (next: GoalSupportSystemSelection | null) => void;
}) {
  const activeMode = selection?.mode ?? recommendation?.recommended_mode ?? "budget_tracker";
  const categories = selection?.config.categories ?? getDefaultBudgetSystemConfig(activeMode).categories;

  const modeMeta = useMemo(
    () => MODE_OPTIONS.find((option) => option.value === activeMode) ?? MODE_OPTIONS[1],
    [activeMode],
  );

  const attachBudgetSystem = () => {
    const next = buildBudgetSelection(activeMode);
    if (recommendation) {
      next.source = "ai_recommended";
      next.source_reason = recommendation.reason;
    }
    onChange(next);
  };

  const updateConfig = (patch: Partial<GoalSupportSystemSelection["config"]>) => {
    const base = selection ?? buildBudgetSelection(activeMode);
    onChange({
      ...base,
      mode: patch.partner_review_enabled ? "budget_accountability" : base.mode,
      config: {
        ...base.config,
        ...patch,
      },
    });
  };

  const updateMode = (mode: BudgetSystemMode) => {
    const base = selection ?? buildBudgetSelection(mode);
    const defaults = getDefaultBudgetSystemConfig(mode);
    onChange({
      ...base,
      mode,
      source: recommendation ? "ai_recommended" : base.source,
      source_reason: recommendation?.reason ?? base.source_reason,
      config: {
        ...defaults,
        ...base.config,
        monthly_savings_target_cents:
          mode === "savings_assistant"
            ? base.config.monthly_savings_target_cents ?? 0
            : undefined,
        partner_review_enabled: mode === "budget_accountability",
        review_frequency: mode === "budget_accountability" ? "weekly" : "none",
      },
    });
  };

  const updateCategory = (index: number, patch: Partial<BudgetCategory>) => {
    const nextCategories = categories.map((category, categoryIndex) =>
      categoryIndex === index ? { ...category, ...patch } : category,
    );
    updateConfig({ categories: nextCategories });
  };

  const addCategory = () => {
    const nextCategories = [
      ...categories,
      {
        key: `custom_${categories.length + 1}`,
        label: `Custom ${categories.length + 1}`,
      },
    ];
    updateConfig({ categories: nextCategories });
  };

  const removeCategory = (index: number) => {
    const nextCategories = categories.filter((_, categoryIndex) => categoryIndex !== index);
    updateConfig({ categories: nextCategories.length > 0 ? nextCategories : DEFAULT_BUDGET_CATEGORIES });
  };

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Support System
          </p>
          <h3 className="text-lg font-semibold text-foreground">Budget</h3>
          <p className="text-sm text-muted-foreground">
            {recommendation?.reason || "Attach a budgeting system to keep the financial side of this goal in one place."}
          </p>
        </div>
        {selection ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-background"
          >
            Remove
          </button>
        ) : (
          <button
            type="button"
            onClick={attachBudgetSystem}
            className="rounded-lg bg-espresso px-3 py-2 text-sm font-semibold text-white transition hover:bg-espresso/90"
          >
            Attach Budget
          </button>
        )}
      </div>

      {recommendation ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-sm text-emerald-900">
          Recommended mode: <span className="font-semibold">{MODE_OPTIONS.find((option) => option.value === recommendation.recommended_mode)?.label}</span>
          {" · "}
          Confidence {Math.round(recommendation.confidence * 100)}%
        </div>
      ) : null}

      {selection ? (
        <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-3">
            {MODE_OPTIONS.map((option) => {
              const isActive = option.value === selection.mode;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => updateMode(option.value)}
                  className={`rounded-xl border px-3 py-3 text-left transition ${
                    isActive
                      ? "border-espresso bg-sand text-espresso"
                      : "border-border bg-background text-foreground hover:border-espresso/40"
                  }`}
                >
                  <div className="text-sm font-semibold">{option.label}</div>
                  <div className="mt-1 text-xs text-muted-foreground">{option.description}</div>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-border bg-background/70 p-4">
            <div className="mb-3">
              <h4 className="text-sm font-semibold text-foreground">{modeMeta.label}</h4>
              <p className="text-xs text-muted-foreground">{modeMeta.description}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-sm">
                <span className="font-medium text-foreground">Monthly income</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={centsToDollars(selection.config.monthly_income_cents)}
                  onChange={(event) => updateConfig({ monthly_income_cents: dollarsToCents(event.target.value) })}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2"
                />
              </label>

              {selection.mode === "savings_assistant" ? (
                <label className="space-y-1 text-sm">
                  <span className="font-medium text-foreground">Monthly savings target</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={centsToDollars(selection.config.monthly_savings_target_cents)}
                    onChange={(event) =>
                      updateConfig({ monthly_savings_target_cents: dollarsToCents(event.target.value) })
                    }
                    className="w-full rounded-lg border border-border bg-card px-3 py-2"
                  />
                </label>
              ) : null}

              <label className="space-y-1 text-sm">
                <span className="font-medium text-foreground">Currency</span>
                <input
                  type="text"
                  maxLength={3}
                  value={selection.config.currency_code}
                  onChange={(event) =>
                    updateConfig({ currency_code: event.target.value.toUpperCase().slice(0, 3) || "USD" })
                  }
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 uppercase"
                />
              </label>

              {selection.mode === "budget_accountability" ? (
                <label className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selection.config.partner_review_enabled}
                    onChange={(event) =>
                      updateConfig({
                        partner_review_enabled: event.target.checked,
                        review_frequency: event.target.checked ? "weekly" : "none",
                      })
                    }
                  />
                  <span className="font-medium text-foreground">Weekly partner summary review</span>
                </label>
              ) : null}
            </div>

            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between">
                <h5 className="text-sm font-semibold text-foreground">Spending categories</h5>
                <button
                  type="button"
                  onClick={addCategory}
                  className="text-sm font-medium text-espresso hover:underline"
                >
                  Add category
                </button>
              </div>
              <div className="space-y-2">
                {categories.map((category, index) => (
                  <div key={`${category.key}-${index}`} className="grid gap-2 sm:grid-cols-[1fr,1fr,120px,auto]">
                    <input
                      type="text"
                      value={category.label}
                      onChange={(event) =>
                        updateCategory(index, {
                          label: event.target.value,
                          key: event.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "_") || category.key,
                        })
                      }
                      className="rounded-lg border border-border bg-card px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Limit"
                      value={centsToDollars(category.spending_limit_cents)}
                      onChange={(event) =>
                        updateCategory(index, {
                          spending_limit_cents: event.target.value
                            ? dollarsToCents(event.target.value)
                            : undefined,
                        })
                      }
                      className="rounded-lg border border-border bg-card px-3 py-2 text-sm"
                    />
                    <input
                      type="color"
                      value={category.color || "#8C6A5D"}
                      onChange={(event) => updateCategory(index, { color: event.target.value })}
                      className="h-10 w-full rounded-lg border border-border bg-card px-2 py-1"
                    />
                    <button
                      type="button"
                      onClick={() => removeCategory(index)}
                      className="rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground transition hover:bg-background"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
