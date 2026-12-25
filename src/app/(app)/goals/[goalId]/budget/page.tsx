"use client";
import { use, useState, type FormEvent } from "react";
import { ActionButton, Back, Loading, Screen } from "@/components/ui";
import { useToday } from "@/lib/browser";
import { useAddEntry, useBudget, useRemoveEntry, type GoalId } from "@/lib/data";
import { toast, toastError } from "@/lib/toast";

const KINDS = [["expense", "Spent"], ["savings_transfer", "Saved"], ["income", "Got paid"]] as const;
export default function BudgetPage({ params }: { params: Promise<{ goalId: string }> }) {
  const goalId = use(params).goalId as GoalId;
  const budget = useBudget(goalId);
  const today = useToday();
  const add = useAddEntry();
  const remove = useRemoveEntry();
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  if (!budget) return <Loading />;
  const money = (cents: number) => new Intl.NumberFormat(undefined, { style: "currency", currency: budget.currency }).format(cents / 100);
  const names = new Map(budget.categories.map((item) => [item.key, item.label]));
  const cents = Math.round(Number(amount.replace(",", ".")) * 100);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try { await add({ goalId, kind, cents, category: kind === "expense" ? category || undefined : undefined, note, day: today }); setAmount(""); setNote(""); toast("Added"); } catch (error) { toastError(error); } finally { setSaving(false); }
  };
  return (
    <Screen><Back href={`/goals/${goalId}`}>{budget.goalName}</Back>
      <header><p className="quiet">Left to spend this month</p><h1 className="text-[34px]">{money(budget.left)}</h1><p className="quiet mt-1">{money(budget.income)} in, {money(budget.spent)} spent, {money(budget.saved)} saved{budget.savingsTarget > 0 && ` of ${money(budget.savingsTarget)}`}</p></header>
      <form className="note stack" onSubmit={save}>
        <div className="chips">{KINDS.map(([value, name]) => <button type="button" key={value} className={`chip ${kind === value ? "" : "bg-white"}`} aria-pressed={kind === value} onClick={() => setKind(value)}>{name}</button>)}</div>
        <input className="field" inputMode="decimal" aria-label={`Amount in ${budget.currency}`} placeholder="0.00" value={amount} onChange={(event) => setAmount(event.target.value)} />
        {kind === "expense" && <select className="field" aria-label="What it was for" value={category} onChange={(event) => setCategory(event.target.value)}><option value="">What was it for?</option>{budget.categories.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}</select>}
        <input className="field" aria-label="Note" placeholder="Note (optional)" maxLength={120} value={note} onChange={(event) => setNote(event.target.value)} />
        <button type="submit" className="btn btn-main" disabled={saving || !(cents > 0)}>{saving ? "Saving..." : "Add it"}</button>
      </form>
      <section><h2>Where it went</h2>{budget.categories.filter((item) => item.spent > 0 || item.limit !== null).map((item) => <div key={item.key} className="line"><span>{item.label}</span><span>{money(item.spent)}{item.limit !== null && ` of ${money(item.limit)}`}</span></div>)}{!budget.spent && <p className="quiet">Nothing spent yet this month.</p>}</section>
      {budget.entries.length > 0 && <section><h2>This month</h2>{budget.entries.map((entry) => <div key={entry.id} className="line"><span className="min-w-0"><span className="block truncate">{entry.note ?? (entry.category && names.get(entry.category)) ?? KINDS.find(([value]) => value === entry.kind)![1]}</span><span className="quiet font-medium">{entry.day.slice(8)}/{entry.day.slice(5, 7)}, {entry.kind === "expense" ? "-" : ""}{money(entry.cents)}</span></span><ActionButton className="btn btn-small" busy="Removing..." run={() => remove({ entryId: entry.id })}>Remove</ActionButton></div>)}</section>}
    </Screen>
  );
}
