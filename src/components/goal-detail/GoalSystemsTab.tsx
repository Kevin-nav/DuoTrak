"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { DollarSign, LineChart as LineChartIcon, PieChart as PieChartIcon, PlusCircle, Save, Trash2 } from "lucide-react";
import { Bar, BarChart, Cell, CartesianGrid, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../../../convex/_generated/api";
import type { DomainGoal } from "../../../packages/domain/src/goals";
import type { GoalSupportSystemSelection } from "../../../packages/contracts/src/supportSystems";
import { buildBudgetSelectionFromRecommendation, recommendSupportSystems } from "../../../packages/domain/src/goalSystems";
import BudgetSystemSetupCard from "@/components/goals/support/BudgetSystemSetupCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const DEFAULT_ENTRY = {
  entry_kind: "expense" as "income" | "expense" | "savings_transfer",
  amount: "",
  category_key: "",
  merchant: "",
  note: "",
  entry_date: new Date().toISOString().slice(0, 10),
};

const formatCurrency = (cents: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(cents / 100);

function inputToCents(value: string) {
  const numeric = Number(value.replace(/[^0-9.-]/g, ""));
  return Number.isFinite(numeric) ? Math.max(0, Math.round(numeric * 100)) : 0;
}

type Props = {
  goal: DomainGoal;
};

export default function GoalSystemsTab({ goal }: Props) {
  const systems = useQuery((api as any).goalSystems.listForGoal, { goal_id: goal.id as any }) as any[] | undefined;
  const attachBudgetSystem = useMutation((api as any).goalSystems.attachBudgetSystem);
  const updateBudgetConfig = useMutation((api as any).goalSystems.updateBudgetConfig);
  const addEntry = useMutation((api as any).budgeting.addEntry);
  const updateEntry = useMutation((api as any).budgeting.updateEntry);
  const removeEntry = useMutation((api as any).budgeting.removeEntry);
  const budgetSystem = useMemo(() => systems?.find((item) => item.system_type === "budget") ?? null, [systems]);
  const dashboard = useQuery(
    (api as any).budgeting.getDashboard,
    budgetSystem ? { system_id: budgetSystem.id as any } : "skip",
  ) as any;
  const [draftSelection, setDraftSelection] = useState<GoalSupportSystemSelection | null>(null);
  const [entryDraft, setEntryDraft] = useState(DEFAULT_ENTRY);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [configDraft, setConfigDraft] = useState<GoalSupportSystemSelection | null>(null);

  const budgetRecommendation = useMemo(
    () =>
      recommendSupportSystems({
        goalText: `${goal.name} ${goal.description || ""}`,
        goalArchetype: goal.goalArchetype,
        accountabilityType: goal.accountabilityType,
      }).find((item) => item.system_type === "budget") ?? null,
    [goal.accountabilityType, goal.description, goal.goalArchetype, goal.name],
  );

  useEffect(() => {
    if (!budgetSystem) return;
    setConfigDraft({
      system_type: "budget",
      mode: budgetSystem.mode,
      partner_visibility: budgetSystem.partner_visibility,
      review_frequency: budgetSystem.review_frequency,
      config: budgetSystem.config,
      source: budgetSystem.source,
      source_reason: budgetSystem.source_reason ?? undefined,
    });
  }, [budgetSystem]);

  const summary = dashboard?.summary ?? budgetSystem?.latest_summary ?? null;
  const entries = dashboard?.entries ?? [];

  const categoryOptions = configDraft?.config.categories ?? budgetSystem?.config?.categories ?? [];

  const submitEntry = async () => {
    if (!budgetSystem) return;
    const payload = {
      amount_cents: inputToCents(entryDraft.amount),
      currency_code: summary?.currency_code || budgetSystem.config.currency_code || "USD",
      category_key: entryDraft.entry_kind === "expense" ? entryDraft.category_key || undefined : undefined,
      merchant: entryDraft.merchant || undefined,
      note: entryDraft.note || undefined,
      entry_date: entryDraft.entry_date,
    };

    if (editingEntryId) {
      await updateEntry({
        entry_id: editingEntryId as any,
        ...payload,
      });
    } else {
      await addEntry({
        system_id: budgetSystem.id as any,
        entry_kind: entryDraft.entry_kind,
        ...payload,
      });
    }

    setEntryDraft(DEFAULT_ENTRY);
    setEditingEntryId(null);
  };

  const beginEdit = (entry: any) => {
    setEditingEntryId(entry.id);
    setEntryDraft({
      entry_kind: entry.entry_kind,
      amount: (entry.amount_cents / 100).toFixed(2),
      category_key: entry.category_key ?? "",
      merchant: entry.merchant ?? "",
      note: entry.note ?? "",
      entry_date: entry.entry_date,
    });
  };

  const saveConfig = async () => {
    if (!budgetSystem || !configDraft) return;
    await updateBudgetConfig({
      system_id: budgetSystem.id as any,
      monthly_income_cents: configDraft.config.monthly_income_cents,
      monthly_savings_target_cents: configDraft.config.monthly_savings_target_cents,
      categories: configDraft.config.categories,
      partner_review_enabled: configDraft.config.partner_review_enabled,
    });
  };

  if (systems === undefined) {
    return <div className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">Loading systems...</div>;
  }

  if (!budgetSystem) {
    return (
      <div className="space-y-4">
        <BudgetSystemSetupCard
          recommendation={budgetRecommendation}
          selectedSystem={draftSelection}
          title="Support Systems"
          description="Attach a budgeting system to this goal now. Only personal goals can use goal-attached systems in V1."
          onChange={setDraftSelection}
        />
        <div className="flex justify-end">
          <Button
            type="button"
            disabled={!draftSelection}
            onClick={async () => {
              if (!draftSelection) return;
              await attachBudgetSystem({
                goal_id: goal.id as any,
                selection: draftSelection,
              });
              setDraftSelection(null);
            }}
          >
            Attach budget system
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {summary ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Remaining spendable</p>
            <p className="mt-2 text-2xl font-bold text-foreground">
              {formatCurrency(summary.remaining_spendable_cents, summary.currency_code)}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Income {formatCurrency(summary.total_income_cents, summary.currency_code)} · Spent {formatCurrency(summary.total_expenses_cents, summary.currency_code)}
            </p>
          </article>
          <article className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Savings transfers</p>
            <p className="mt-2 text-2xl font-bold text-foreground">
              {formatCurrency(summary.total_savings_transfers_cents, summary.currency_code)}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {summary.left_to_hit_savings_target_cents !== null
                ? `${formatCurrency(summary.left_to_hit_savings_target_cents, summary.currency_code)} left to target`
                : "No savings target set"}
            </p>
          </article>
          <article className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Review status</p>
            <p className="mt-2 text-2xl font-bold text-foreground">{summary.review_status || "private"}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {summary.needs_follow_up ? summary.review_comment || "Partner follow-up requested." : "Daily entries stay private unless included in the summary."}
            </p>
          </article>
          <article className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Categories tracked</p>
            <p className="mt-2 text-2xl font-bold text-foreground">{summary.category_breakdown.length}</p>
            <p className="mt-1 text-sm text-muted-foreground">{summary.period_label}</p>
          </article>
        </div>
      ) : null}

      {summary ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-2xl border border-border bg-card p-4">
            <div className="mb-3 flex items-center gap-2">
              <LineChartIcon className="h-4 w-4 text-espresso" />
              <h3 className="font-semibold text-foreground">Income vs spent vs left</h3>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[
                  { label: "Income", value: summary.total_income_cents / 100 },
                  { label: "Spent", value: summary.total_expenses_cents / 100 },
                  { label: "Left", value: summary.remaining_spendable_cents / 100 },
                ]}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" radius={[10, 10, 0, 0]}>
                    <Cell fill="#4D7C0F" />
                    <Cell fill="#D97757" />
                    <Cell fill="#3D6B7D" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </article>

          <article className="rounded-2xl border border-border bg-card p-4">
            <div className="mb-3 flex items-center gap-2">
              <PieChartIcon className="h-4 w-4 text-espresso" />
              <h3 className="font-semibold text-foreground">Category breakdown</h3>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={summary.category_breakdown}
                    dataKey="spent_cents"
                    nameKey="label"
                    innerRadius={48}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {summary.category_breakdown.map((item: any) => (
                      <Cell key={item.category_key} fill={item.color || "#8C6A5D"} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => formatCurrency(Number(value), summary.currency_code)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </article>

          <article className="rounded-2xl border border-border bg-card p-4 lg:col-span-2">
            <div className="mb-3 flex items-center gap-2">
              <LineChartIcon className="h-4 w-4 text-espresso" />
              <h3 className="font-semibold text-foreground">Daily spend trend</h3>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={summary.daily_spend_trend.map((point: any) => ({
                  ...point,
                  expenses: point.expenses_cents / 100,
                }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="day_key" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="expenses" stroke="#D97757" strokeWidth={3} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </article>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <article className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center gap-2">
            <PlusCircle className="h-4 w-4 text-espresso" />
            <h3 className="font-semibold text-foreground">
              {editingEntryId ? "Edit ledger entry" : "Add income, expense, or savings transfer"}
            </h3>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Type</span>
              <select
                value={entryDraft.entry_kind}
                onChange={(event) => setEntryDraft((current) => ({ ...current, entry_kind: event.target.value as any }))}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="income">Add income</option>
                <option value="expense">Add expense</option>
                <option value="savings_transfer">Transfer to savings</option>
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Amount</span>
              <Input
                inputMode="decimal"
                value={entryDraft.amount}
                onChange={(event) => setEntryDraft((current) => ({ ...current, amount: event.target.value }))}
                placeholder="0.00"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Date</span>
              <Input
                type="date"
                value={entryDraft.entry_date}
                onChange={(event) => setEntryDraft((current) => ({ ...current, entry_date: event.target.value }))}
              />
            </label>
            {entryDraft.entry_kind === "expense" ? (
              <label className="space-y-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Category</span>
                <select
                  value={entryDraft.category_key}
                  onChange={(event) => setEntryDraft((current) => ({ ...current, category_key: event.target.value }))}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Choose category</option>
                  {categoryOptions.map((category: any) => (
                    <option key={category.key} value={category.key}>{category.label}</option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Merchant</span>
              <Input
                value={entryDraft.merchant}
                onChange={(event) => setEntryDraft((current) => ({ ...current, merchant: event.target.value }))}
                placeholder="Optional"
              />
            </label>
            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Note</span>
              <Input
                value={entryDraft.note}
                onChange={(event) => setEntryDraft((current) => ({ ...current, note: event.target.value }))}
                placeholder="Optional context"
              />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" onClick={submitEntry}>
              {editingEntryId ? "Save changes" : "Add entry"}
            </Button>
            {editingEntryId ? (
              <Button type="button" variant="ghost" onClick={() => { setEditingEntryId(null); setEntryDraft(DEFAULT_ENTRY); }}>
                Cancel edit
              </Button>
            ) : null}
          </div>
        </article>

        <article className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-espresso" />
            <h3 className="font-semibold text-foreground">Categories and setup</h3>
          </div>
          {configDraft ? (
            <div className="space-y-4">
              <BudgetSystemSetupCard
                recommendation={null}
                selectedSystem={configDraft}
                title="Budget setup"
                description="Edit categories, income, and review settings without detaching the system."
                onChange={(next) => next && setConfigDraft(next)}
              />
              <div className="flex justify-end">
                <Button type="button" className="gap-2" onClick={saveConfig}>
                  <Save className="h-4 w-4" />
                  Save configuration
                </Button>
              </div>
            </div>
          ) : null}
        </article>
      </div>

      <article className="rounded-2xl border border-border bg-card p-4">
        <h3 className="font-semibold text-foreground">Recent ledger</h3>
        <div className="mt-3 space-y-2">
          {entries.length === 0 ? (
            <p className="text-sm text-muted-foreground">No entries yet. Add income, expenses, or savings transfers to start tracking.</p>
          ) : (
            entries.map((entry: any) => (
              <div key={entry.id} className="flex flex-col gap-2 rounded-2xl border border-border bg-background/50 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {entry.entry_kind.replace("_", " ")} · {formatCurrency(entry.amount_cents, entry.currency_code)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {entry.entry_date}
                    {entry.category_key ? ` · ${entry.category_key}` : ""}
                    {entry.merchant ? ` · ${entry.merchant}` : ""}
                  </p>
                  {entry.note ? <p className="mt-1 text-sm text-muted-foreground">{entry.note}</p> : null}
                </div>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => beginEdit(entry)}>
                    Edit
                  </Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => removeEntry({ entry_id: entry.id as any })}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </article>
    </div>
  );
}
