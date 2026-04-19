"use client";

import { startTransition } from "react";
import { Plus, PiggyBank, ShieldCheck, Wallet, X } from "lucide-react";
import type {
  BudgetSystemMode,
  GoalSupportSystemSelection,
  SupportSystemRecommendation,
} from "../../../../packages/contracts/src/supportSystems";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { buildBudgetSelectionFromRecommendation, getDefaultBudgetSystemConfig } from "../../../../packages/domain/src/goalSystems";

const MODE_LABELS: Record<BudgetSystemMode, { title: string; description: string; icon: typeof PiggyBank }> = {
  savings_assistant: {
    title: "Savings Goal",
    description: "Track leftover-to-save with income, spending, and transfer logging.",
    icon: PiggyBank,
  },
  budget_tracker: {
    title: "Budgeting Only",
    description: "Manage categories and spending without partner review.",
    icon: Wallet,
  },
  budget_accountability: {
    title: "Budgeting + Accountability",
    description: "Send weekly summary snapshots to your partner for review.",
    icon: ShieldCheck,
  },
};

function centsToInput(value?: number | null) {
  if (typeof value !== "number") return "";
  return (value / 100).toFixed(2);
}

function inputToCents(value: string) {
  const numeric = Number(value.replace(/[^0-9.-]/g, ""));
  if (!Number.isFinite(numeric)) return 0;
  return Math.max(0, Math.round(numeric * 100));
}

type Props = {
  recommendation: SupportSystemRecommendation | null;
  selectedSystem: GoalSupportSystemSelection | null;
  hasPartner?: boolean;
  title?: string;
  description?: string;
  onChange: (next: GoalSupportSystemSelection | null) => void;
};

export default function BudgetSystemSetupCard({
  recommendation,
  selectedSystem,
  hasPartner,
  title = "Support Systems",
  description = "Attach an optional budgeting helper to this goal.",
  onChange,
}: Props) {
  const attachRecommended = () => {
    if (recommendation) {
      onChange(buildBudgetSelectionFromRecommendation(recommendation));
      return;
    }
    onChange({
      system_type: "budget",
      mode: "budget_tracker",
      partner_visibility: "none",
      review_frequency: "none",
      config: getDefaultBudgetSystemConfig("budget_tracker"),
      source: "manual_attach",
    });
  };

  const updateSystem = (next: GoalSupportSystemSelection) => {
    startTransition(() => onChange(next));
  };

  const selectedMode = selectedSystem?.mode ?? recommendation?.recommended_mode ?? "budget_tracker";

  const setMode = (mode: BudgetSystemMode) => {
    const base = selectedSystem ?? {
      system_type: "budget",
      mode,
      partner_visibility: mode === "budget_accountability" ? "summary_only" : "none",
      review_frequency: mode === "budget_accountability" ? "weekly" : "none",
      config: getDefaultBudgetSystemConfig(mode),
      source: recommendation ? "ai_recommended" : "manual_attach",
      source_reason: recommendation?.reason,
    };
    updateSystem({
      ...base,
      mode,
      partner_visibility: mode === "budget_accountability" ? "summary_only" : "none",
      review_frequency: mode === "budget_accountability" ? "weekly" : "none",
      config: {
        ...base.config,
        ...getDefaultBudgetSystemConfig(mode),
        categories: base.config.categories?.length ? base.config.categories : getDefaultBudgetSystemConfig(mode).categories,
        monthly_income_cents: base.config.monthly_income_cents ?? 0,
        monthly_savings_target_cents:
          mode === "savings_assistant"
            ? base.config.monthly_savings_target_cents ?? 0
            : base.config.monthly_savings_target_cents,
        partner_review_enabled: mode === "budget_accountability" ? base.config.partner_review_enabled ?? true : false,
        review_frequency: mode === "budget_accountability" ? "weekly" : "none",
      },
    });
  };

  const updateCategories = (
    updater: (categories: GoalSupportSystemSelection["config"]["categories"]) => GoalSupportSystemSelection["config"]["categories"],
  ) => {
    if (!selectedSystem) return;
    updateSystem({
      ...selectedSystem,
      config: {
        ...selectedSystem.config,
        categories: updater(selectedSystem.config.categories),
      },
    });
  };

  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="space-y-1">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-taupe">{title}</p>
        <h3 className="text-lg font-bold text-foreground">Goal-attached budgeting</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>

      {recommendation ? (
        <div className="rounded-2xl border border-sand bg-sand/40 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-foreground">AI recommendation</p>
              <p className="mt-1 text-sm text-muted-foreground">{recommendation.reason}</p>
            </div>
            <span className="rounded-full bg-card px-2.5 py-1 text-xs font-semibold text-foreground">
              {Math.round(recommendation.confidence * 100)}% fit
            </span>
          </div>
        </div>
      ) : null}

      {!selectedSystem ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={attachRecommended} className="gap-2">
            <PiggyBank className="h-4 w-4" />
            {recommendation ? "Attach recommended budget system" : "Attach budget system"}
          </Button>
          <Button type="button" variant="ghost" onClick={() => onChange(null)}>
            Skip for now
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-background/60 p-3">
            <div>
              <p className="text-sm font-semibold text-foreground">Budget system attached</p>
              <p className="text-xs text-muted-foreground">
                You can adjust the setup now and edit it later in the Systems tab.
              </p>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)} className="gap-1.5">
              <X className="h-3.5 w-3.5" />
              Remove
            </Button>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            {(Object.keys(MODE_LABELS) as BudgetSystemMode[]).map((mode) => {
              const meta = MODE_LABELS[mode];
              const Icon = meta.icon;
              const disabled = mode === "budget_accountability" && hasPartner === false;
              const isActive = selectedMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  disabled={disabled}
                  onClick={() => setMode(mode)}
                  className={[
                    "rounded-2xl border p-3 text-left transition",
                    isActive ? "border-espresso bg-sand/60" : "border-border bg-background",
                    disabled ? "cursor-not-allowed opacity-50" : "hover:border-espresso/40",
                  ].join(" ")}
                >
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-espresso" />
                    <p className="text-sm font-semibold text-foreground">{meta.title}</p>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{meta.description}</p>
                  {disabled ? (
                    <p className="mt-2 text-[11px] font-medium text-muted-foreground">
                      Requires a connected partner.
                    </p>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Monthly income</span>
              <Input
                inputMode="decimal"
                value={centsToInput(selectedSystem.config.monthly_income_cents)}
                onChange={(event) =>
                  updateSystem({
                    ...selectedSystem,
                    config: {
                      ...selectedSystem.config,
                      monthly_income_cents: inputToCents(event.target.value),
                    },
                  })
                }
                placeholder="0.00"
              />
            </label>

            {selectedSystem.mode === "savings_assistant" ? (
              <label className="space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Monthly savings target</span>
                <Input
                  inputMode="decimal"
                  value={centsToInput(selectedSystem.config.monthly_savings_target_cents)}
                  onChange={(event) =>
                    updateSystem({
                      ...selectedSystem,
                      config: {
                        ...selectedSystem.config,
                        monthly_savings_target_cents: inputToCents(event.target.value),
                      },
                    })
                  }
                  placeholder="0.00"
                />
              </label>
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-background/40 p-3 text-sm text-muted-foreground">
                {selectedSystem.mode === "budget_accountability"
                  ? "Weekly summary reviews stay private by default except for the generated snapshot."
                  : "Add category limits below to guide monthly spending."}
              </div>
            )}
          </div>

          {selectedSystem.mode === "budget_accountability" ? (
            <div className="flex items-center justify-between rounded-2xl border border-border bg-background/60 p-3">
              <div>
                <p className="text-sm font-semibold text-foreground">Partner weekly summary review</p>
                <p className="text-xs text-muted-foreground">
                  Your partner can approve or flag the weekly summary, not individual entries.
                </p>
              </div>
              <Switch
                checked={selectedSystem.config.partner_review_enabled ?? true}
                onCheckedChange={(checked) =>
                  updateSystem({
                    ...selectedSystem,
                    partner_visibility: checked ? "summary_only" : "none",
                    review_frequency: checked ? "weekly" : "none",
                    config: {
                      ...selectedSystem.config,
                      partner_review_enabled: checked,
                      review_frequency: checked ? "weekly" : "none",
                    },
                  })
                }
              />
            </div>
          ) : null}

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-foreground">Spending categories</p>
                <p className="text-xs text-muted-foreground">Rename, remove, or add categories now. Limits are optional.</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() =>
                  updateCategories((categories) => [
                    ...categories,
                    {
                      key: `custom_${categories.length + 1}`,
                      label: "New Category",
                      color: "#6B7280",
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" />
                Add category
              </Button>
            </div>

            <div className="space-y-2">
              {selectedSystem.config.categories.map((category, index) => (
                <div key={category.key} className="grid gap-2 rounded-2xl border border-border bg-background/40 p-3 sm:grid-cols-[minmax(0,1fr)_130px_auto]">
                  <Input
                    value={category.label}
                    onChange={(event) =>
                      updateCategories((categories) =>
                        categories.map((item, itemIndex) =>
                          itemIndex === index
                            ? {
                                ...item,
                                label: event.target.value,
                                key:
                                  event.target.value
                                    .trim()
                                    .toLowerCase()
                                    .replace(/[^a-z0-9]+/g, "_") || item.key,
                              }
                            : item,
                        ),
                      )
                    }
                    placeholder="Category name"
                  />
                  <Input
                    inputMode="decimal"
                    value={centsToInput(category.spending_limit_cents)}
                    onChange={(event) =>
                      updateCategories((categories) =>
                        categories.map((item, itemIndex) =>
                          itemIndex === index
                            ? { ...item, spending_limit_cents: inputToCents(event.target.value) }
                            : item,
                        ),
                      )
                    }
                    placeholder="Limit"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={selectedSystem.config.categories.length === 1}
                    onClick={() =>
                      updateCategories((categories) => categories.filter((_, itemIndex) => itemIndex !== index))
                    }
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
