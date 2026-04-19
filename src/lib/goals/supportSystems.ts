import type { SupportSystemRecommendation } from "@/schemas/goal";

type RecommendationInput = {
  goalText: string;
  goalArchetype?: string | null;
  accountabilityType?: string | null;
  hasPartner?: boolean;
};

export function inferSupportSystemRecommendations({
  goalText,
  goalArchetype,
  accountabilityType,
  hasPartner,
}: RecommendationInput): SupportSystemRecommendation[] {
  const haystack = `${goalText} ${goalArchetype || ""}`.toLowerCase();
  const wantsStrongerAccountability =
    (accountabilityType || "").includes("time") || (accountabilityType || "").includes("strict");

  if (
    hasPartner &&
    wantsStrongerAccountability &&
    (haystack.includes("budget") || haystack.includes("money") || haystack.includes("save") || haystack.includes("debt"))
  ) {
    return [
      {
        system_type: "budget",
        recommended_mode: "budget_accountability",
        reason: "A weekly budget summary can add accountability without exposing every individual transaction.",
        confidence: 0.82,
        requires_partner: true,
      },
    ];
  }

  if (haystack.includes("budget") || haystack.includes("expense") || haystack.includes("spend") || haystack.includes("cash flow")) {
    return [
      {
        system_type: "budget",
        recommended_mode: "budget_tracker",
        reason: "Tracking income and category spending will make this goal easier to manage week to week.",
        confidence: 0.76,
        requires_partner: false,
      },
    ];
  }

  if (
    haystack.includes("save") ||
    haystack.includes("saving") ||
    haystack.includes("savings") ||
    haystack.includes("emergency fund") ||
    haystack.includes("debt") ||
    haystack.includes("money") ||
    haystack.includes("down payment")
  ) {
    return [
      {
        system_type: "budget",
        recommended_mode: "savings_assistant",
        reason: "A budgeting system can turn leftover income into deliberate savings progress for this goal.",
        confidence: 0.9,
        requires_partner: false,
      },
    ];
  }

  return [];
}
