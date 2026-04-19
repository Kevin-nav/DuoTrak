from typing import Any, Dict, List, Optional


def _normalize_text(value: Optional[str]) -> str:
    return str(value or "").strip().lower()


def _includes_any(text: str, patterns: List[str]) -> bool:
    return any(pattern in text for pattern in patterns)


def derive_support_system_recommendations(
    *,
    goal_text: str,
    goal_archetype: Optional[str] = None,
    accountability_type: Optional[str] = None,
    has_partner: bool = False,
    selected_template_title: Optional[str] = None,
) -> List[Dict[str, Any]]:
    haystack = _normalize_text(" ".join(
        part for part in [goal_text, selected_template_title, goal_archetype] if part
    ))
    normalized_accountability = _normalize_text(accountability_type)

    savings_goal = (
        goal_archetype == "savings"
        or _includes_any(
            haystack,
            [
                "save",
                "saving",
                "savings",
                "emergency fund",
                "down payment",
                "pay off",
                "debt",
                "budget",
                "money",
                "finance",
                "financial",
                "vacation fund",
            ],
        )
    )
    budgeting_goal = _includes_any(
        haystack,
        [
            "budget",
            "spend less",
            "expenses",
            "cash flow",
            "money management",
            "cut spending",
        ],
    )
    wants_stronger_accountability = normalized_accountability == "time_bound_action" or _includes_any(
        haystack,
        ["accountability", "stay on track", "keep me honest"],
    )

    if savings_goal and has_partner and wants_stronger_accountability:
        return [{
            "system_type": "budget",
            "recommended_mode": "budget_accountability",
            "reason": "A weekly budget summary gives your partner visibility without exposing every transaction.",
            "confidence": 0.9,
            "requires_partner": True,
        }]

    if savings_goal:
        return [{
            "system_type": "budget",
            "recommended_mode": "savings_assistant",
            "reason": "This goal depends on protecting leftover cash flow and tracking transfers into savings.",
            "confidence": 0.94,
            "requires_partner": False,
        }]

    if budgeting_goal:
        return [{
            "system_type": "budget",
            "recommended_mode": "budget_accountability" if has_partner and wants_stronger_accountability else "budget_tracker",
            "reason": (
                "A shared summary review adds accountability while keeping day-to-day finance details private."
                if has_partner and wants_stronger_accountability
                else "A budget tracker gives this goal a dedicated place for income, categories, and spending trends."
            ),
            "confidence": 0.84 if has_partner and wants_stronger_accountability else 0.81,
            "requires_partner": bool(has_partner and wants_stronger_accountability),
        }]

    return []
