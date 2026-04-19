"use client";

import { motion } from "framer-motion";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  ListChecks,
  Loader2,
  Repeat,
  Target,
  Trophy,
} from "lucide-react";
import type { GoalSupportSystemSelection } from "@/schemas/goal";
import type { GeneratedPlan } from "@/lib/api/goal-chat";
import BudgetSystemSetupCard from "@/components/goals/support/BudgetSystemSetupCard";
import { Button } from "@/components/ui/button";

const ACCOUNTABILITY_LABELS: Record<string, string> = {
  task_completion: "Task completion",
  check_in: "Check-in",
  photo: "Photo proof",
  video: "Video proof",
  voice: "Voice note",
};

const FREQ_LABELS: Record<string, string> = {
  daily: "Daily",
  weekly: "Weekly",
  biweekly: "Every 2 weeks",
  monthly: "Monthly",
};

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

export default function PlanReviewCard({
  plan,
  isLoading,
  onBack,
  onApprove,
  isCreating,
  selectedSupportSystems,
  onSelectedSupportSystemsChange,
  hasPartner,
}: {
  plan: GeneratedPlan | null;
  isLoading: boolean;
  onBack: () => void;
  onApprove: () => void;
  isCreating: boolean;
  selectedSupportSystems: GoalSupportSystemSelection[];
  onSelectedSupportSystemsChange: (next: GoalSupportSystemSelection[]) => void;
  hasPartner?: boolean;
}) {
  if (isLoading || !plan) {
    return (
      <motion.div
        className="rounded-2xl border border-border bg-card p-5 sm:p-8"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="flex flex-col items-center gap-4 py-12">
          <Loader2 className="h-8 w-8 animate-spin text-taupe" />
          <div className="text-center">
            <p className="text-sm font-semibold text-foreground">Generating your plan...</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Our AI is creating milestones, tasks, schedules, and support system suggestions.
            </p>
          </div>
        </div>
      </motion.div>
    );
  }

  const totalWeight = plan.milestones.reduce((sum, milestone) => sum + milestone.progress_weight, 0);
  const budgetRecommendation =
    plan.support_system_recommendations?.find((item) => item.system_type === "budget") ?? null;
  const selectedBudgetSystem = selectedSupportSystems.find((item) => item.system_type === "budget") ?? null;

  return (
    <motion.div
      className="rounded-2xl border border-border bg-card"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="border-b border-border p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sand">
            <ListChecks className="h-4.5 w-4.5 text-espresso" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-foreground">{plan.title}</h2>
            <p className="text-xs text-muted-foreground">{plan.description}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2.5 py-0.5 text-xs font-medium text-espresso">
            <Target className="h-3 w-3" />
            {capitalize(plan.intent.replace("-", " "))}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2.5 py-0.5 text-xs font-medium text-espresso">
            {ACCOUNTABILITY_LABELS[plan.accountability_type] || plan.accountability_type}
          </span>
          {plan.deadline ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2.5 py-0.5 text-xs font-medium text-espresso">
              <Calendar className="h-3 w-3" />
              {plan.deadline}
            </span>
          ) : null}
        </div>
      </div>

      <div className="border-b border-border px-4 py-3 sm:px-5">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span className="font-medium">Progress Preview</span>
          <span>{plan.milestones.length} milestones</span>
        </div>
        <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-sand">
          {plan.milestones.map((milestone, index) => {
            const colors = ["bg-amber-400", "bg-orange-400", "bg-rose-400", "bg-emerald-400", "bg-sky-400"];
            return (
              <div
                key={index}
                className={colors[index % colors.length]}
                style={{ width: `${(milestone.progress_weight / totalWeight) * 100}%` }}
                title={`${milestone.name} (${milestone.progress_weight}%)`}
              />
            );
          })}
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <BudgetSystemSetupCard
          recommendation={budgetRecommendation}
          selectedSystem={selectedBudgetSystem}
          hasPartner={hasPartner}
          title="Support Systems"
          description="The assistant can recommend a budgeting system if it will help this goal stick."
          onChange={(next) => onSelectedSupportSystemsChange(next ? [next] : [])}
        />

        <div className="space-y-0 rounded-2xl border border-border">
          {plan.milestones.map((milestone, milestoneIndex) => (
            <motion.div
              key={milestoneIndex}
              className="border-b border-border last:border-b-0"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: milestoneIndex * 0.08, duration: 0.3 }}
            >
              <div className="flex items-start gap-2.5 px-4 pb-2 pt-4 sm:gap-3 sm:px-5">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sand">
                  <Trophy className="h-3.5 w-3.5 text-espresso" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-foreground">{milestone.name}</h3>
                    <span className="text-xs text-muted-foreground">Week {milestone.target_week}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{milestone.description}</p>
                </div>
              </div>

              <div className="px-4 pb-4 pl-11 sm:px-5 sm:pl-14">
                <div className="space-y-2">
                  {milestone.tasks.map((task, taskIndex) => (
                    <div key={taskIndex} className="rounded-lg border border-border/50 bg-background/50 px-3 py-2.5">
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-taupe" />
                        <div>
                          <p className="text-xs font-semibold text-foreground">{task.name}</p>
                          {task.description ? (
                            <p className="mt-0.5 text-[11px] text-muted-foreground">{task.description}</p>
                          ) : null}
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5 pl-5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-sand/60 px-2 py-0.5 text-[10px] text-espresso">
                          <Repeat className="h-2.5 w-2.5" />
                          {FREQ_LABELS[task.frequency] || task.frequency}
                        </span>
                        {task.days.length > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sand/60 px-2 py-0.5 text-[10px] text-espresso">
                            <Calendar className="h-2.5 w-2.5" />
                            {task.days.map(capitalize).join(", ")}
                          </span>
                        ) : null}
                        <span className="inline-flex items-center gap-1 rounded-full bg-sand/60 px-2 py-0.5 text-[10px] text-espresso">
                          <Clock className="h-2.5 w-2.5" />
                          {task.duration_minutes}min
                        </span>
                        <span className="inline-flex items-center rounded-full bg-sand/60 px-2 py-0.5 text-[10px] text-espresso">
                          {ACCOUNTABILITY_LABELS[task.accountability_type] || task.accountability_type}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-border p-4 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="ghost" size="sm" onClick={onBack} className="w-full gap-1.5 sm:w-auto">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Chat
        </Button>
        <Button
          size="sm"
          onClick={onApprove}
          disabled={isCreating}
          className="w-full gap-1.5 bg-espresso text-white hover:bg-espresso/90 sm:w-auto"
        >
          {isCreating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Creating...
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Create Goal
            </>
          )}
        </Button>
      </div>
    </motion.div>
  );
}
