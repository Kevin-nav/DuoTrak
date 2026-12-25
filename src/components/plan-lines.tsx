"use client";
import { DAY_LONG, type Step } from "../../packages/domain/src/plan";

/** One line per day, each one editable. */
export const PlanLines = ({ steps, onChange }: { steps: Step[]; onChange: (steps: Step[]) => void }) => <>
  {steps.map((step, index) => (
    <label key={step.day} className="stack gap-1"><span className="quiet font-bold">{DAY_LONG[step.day]}</span>
      <input className="field text-base" maxLength={120} value={step.text} onChange={(event) => onChange(steps.map((old, at) => (at === index ? { ...old, text: event.target.value } : old)))} />
    </label>
  ))}
</>;
