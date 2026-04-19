import { z } from "zod";

export const SupportSystemTypeSchema = z.enum(["budget", "study_tracker"]);
export const ActiveSupportSystemTypeSchema = z.enum(["budget"]);

export const BudgetSystemModeSchema = z.enum([
  "savings_assistant",
  "budget_tracker",
  "budget_accountability",
]);

export const BudgetReviewFrequencySchema = z.enum(["weekly", "none"]);
export const PartnerVisibilitySchema = z.enum(["none", "summary_only"]);
export const GoalSupportSystemStatusSchema = z.enum(["active", "paused", "archived"]);
export const GoalSupportSourceSchema = z.enum(["ai_recommended", "manual_attach"]);

export const BudgetCategorySchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  color: z.string().optional(),
  spending_limit_cents: z.number().int().nonnegative().optional(),
});

export const BudgetSystemConfigSchema = z.object({
  currency_code: z.string().length(3).default("USD"),
  monthly_income_cents: z.number().int().nonnegative(),
  monthly_savings_target_cents: z.number().int().nonnegative().optional(),
  cadence: z.literal("monthly").default("monthly"),
  categories: z.array(BudgetCategorySchema).min(1),
  partner_review_enabled: z.boolean().default(false),
  review_frequency: BudgetReviewFrequencySchema.default("none"),
});

export const GoalSupportSystemSelectionSchema = z.object({
  system_type: ActiveSupportSystemTypeSchema,
  mode: BudgetSystemModeSchema,
  partner_visibility: PartnerVisibilitySchema.optional(),
  review_frequency: BudgetReviewFrequencySchema.optional(),
  config: BudgetSystemConfigSchema,
  source: GoalSupportSourceSchema.default("manual_attach"),
  source_reason: z.string().optional(),
});

export const SupportSystemRecommendationSchema = z.object({
  system_type: ActiveSupportSystemTypeSchema,
  recommended_mode: BudgetSystemModeSchema,
  reason: z.string().min(1),
  confidence: z.number().min(0).max(1),
  requires_partner: z.boolean(),
});

export type SupportSystemType = z.infer<typeof SupportSystemTypeSchema>;
export type ActiveSupportSystemType = z.infer<typeof ActiveSupportSystemTypeSchema>;
export type BudgetSystemMode = z.infer<typeof BudgetSystemModeSchema>;
export type BudgetReviewFrequency = z.infer<typeof BudgetReviewFrequencySchema>;
export type PartnerVisibility = z.infer<typeof PartnerVisibilitySchema>;
export type GoalSupportSystemStatus = z.infer<typeof GoalSupportSystemStatusSchema>;
export type GoalSupportSource = z.infer<typeof GoalSupportSourceSchema>;
export type BudgetCategory = z.infer<typeof BudgetCategorySchema>;
export type BudgetSystemConfig = z.infer<typeof BudgetSystemConfigSchema>;
export type GoalSupportSystemSelection = z.infer<typeof GoalSupportSystemSelectionSchema>;
export type SupportSystemRecommendation = z.infer<typeof SupportSystemRecommendationSchema>;
