"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import type { DuotrakGoalPlan } from "@/schemas/goal";
import type {
  GoalSupportSystemSelection,
  SupportSystemRecommendation,
} from "../../../../packages/contracts/src/supportSystems";
import BudgetSystemSetupCard from "@/components/goals/support/BudgetSystemSetupCard";

const LOADING_MESSAGES = [
  "Tuning your goal structure and pacing.",
  "Balancing accountability, schedule fit, and consistency.",
  "Building the final day-one plan and support recommendations.",
];

type ReviewStepProps = {
  finalGoalPlan: DuotrakGoalPlan | null;
  getPlanPending: boolean;
  planGenerationStage: number;
  recommendationReasons: string[];
  showRecommendationReasons: boolean;
  setShowRecommendationReasons: (value: boolean) => void;
  budgetRecommendation?: SupportSystemRecommendation | null;
  selectedSupportSystem?: GoalSupportSystemSelection | null;
  onSupportSystemChange?: (value: GoalSupportSystemSelection | null) => void;
  hasPartner?: boolean;
};

const formatVerificationMode = (mode?: string) => {
  if (!mode) return "Photo";
  if (mode === "time-window") return "Time-window";
  return mode.charAt(0).toUpperCase() + mode.slice(1);
};

export default function ReviewStep({
  finalGoalPlan,
  getPlanPending,
  planGenerationStage,
  recommendationReasons,
  showRecommendationReasons,
  setShowRecommendationReasons,
  budgetRecommendation = null,
  selectedSupportSystem = null,
  onSupportSystemChange,
  hasPartner,
}: ReviewStepProps) {
  return (
    <AnimatePresence mode="wait">
      {getPlanPending || !finalGoalPlan ? (
        <motion.div key="loading" className="text-center">
          <Sparkles className="mx-auto h-16 w-16 animate-spin text-primary-blue" />
          <h3 className="mb-2 text-lg font-semibold text-charcoal dark:text-gray-100">
            Generating your hyper-personalized plan...
          </h3>
          <p className="text-stone-gray dark:text-gray-400">{LOADING_MESSAGES[planGenerationStage]}</p>
        </motion.div>
      ) : (
        <motion.div key="plan" className="space-y-6">
          <h3 className="text-xl font-bold text-charcoal dark:text-gray-100">{finalGoalPlan.title}</h3>
          <p className="break-words text-stone-gray dark:text-gray-300">{finalGoalPlan.description}</p>

          {finalGoalPlan.schedule_impact ? (
            <div className="rounded-lg border border-cool-gray bg-white p-3 text-sm dark:border-gray-600 dark:bg-gray-800">
              <p className="font-semibold text-charcoal dark:text-gray-100">Schedule impact</p>
              <p className="text-stone-gray dark:text-gray-300">
                Weekly load: {finalGoalPlan.schedule_impact.projected_load_minutes} /{" "}
                {finalGoalPlan.schedule_impact.capacity_minutes} mins
              </p>
              <p className="text-stone-gray dark:text-gray-300">
                Fit: {finalGoalPlan.schedule_impact.fit_band}
                {typeof finalGoalPlan.schedule_impact.overload_percent === "number"
                  ? ` | Overload ${finalGoalPlan.schedule_impact.overload_percent}%`
                  : ""}
              </p>
            </div>
          ) : null}

          {recommendationReasons.length > 0 ? (
            <div className="rounded-lg border border-primary-blue/30 bg-accent-light-blue p-3 dark:bg-primary-blue/10">
              <button
                type="button"
                onClick={() => setShowRecommendationReasons(!showRecommendationReasons)}
                className="w-full text-left text-sm font-semibold text-primary-blue"
              >
                Why this recommendation {showRecommendationReasons ? "▲" : "▼"}
              </button>
              {showRecommendationReasons ? (
                <ul className="mt-2 space-y-1 text-sm text-stone-gray dark:text-gray-300">
                  {recommendationReasons.map((reason, reasonIndex) => (
                    <li key={`reason-${reasonIndex}`} className="break-words">- {reason}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {onSupportSystemChange ? (
            <BudgetSystemSetupCard
              recommendation={budgetRecommendation}
              selectedSystem={selectedSupportSystem}
              hasPartner={hasPartner}
              title="Support Systems"
              description="The AI can suggest a budgeting system when it will strengthen the goal."
              onChange={onSupportSystemChange}
            />
          ) : null}

          <div className="space-y-4">
            {(finalGoalPlan.milestones || []).map((milestone: any, index: number) => (
              <div key={index} className="rounded-lg border bg-pearl-gray p-4 dark:bg-gray-700/50">
                <h4 className="font-semibold text-charcoal dark:text-gray-100">{milestone.title}</h4>
                <p className="mb-2 text-sm text-stone-gray dark:text-gray-400">{milestone.description}</p>
                <ul className="space-y-3">
                  {(milestone.tasks || []).map((task: any, taskIndex: number) => (
                    <li
                      key={taskIndex}
                      className="rounded-md border border-cool-gray bg-white p-3 text-sm text-charcoal dark:border-gray-600 dark:bg-gray-800 dark:text-gray-300"
                    >
                      <p>
                        <strong>{task.description}</strong>
                      </p>
                      <p className="mt-1 break-words text-stone-gray dark:text-gray-400">
                        {task.success_metric ?? task.successMetric}
                      </p>
                      <p className="mt-2">
                        <strong>Cadence:</strong> {task.recommended_cadence ?? task.recommendedCadence}
                      </p>
                      <p>
                        <strong>Best windows:</strong>{" "}
                        {(task.recommended_time_windows ?? task.recommendedTimeWindows)?.join(", ") ||
                          "Flexible based on your schedule"}
                      </p>
                      <p>
                        <strong>Why this works:</strong> {task.consistency_rationale ?? task.consistencyRationale}
                      </p>
                      <p>
                        <strong>Verification mode:</strong>{" "}
                        {formatVerificationMode(task.verification_mode ?? task.verificationMode)}
                        {typeof task.verification_confidence === "number"
                          ? ` (${Math.round(task.verification_confidence * 100)}% confidence)`
                          : ""}
                      </p>
                      <p>
                        <strong>Why this mode:</strong>{" "}
                        {(task.verification_mode_reason ?? task.verificationModeReason) ||
                          "Selected for reliable partner review."}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
