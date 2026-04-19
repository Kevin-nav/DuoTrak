from typing import Any, Dict, List

from app.services.schedule_impact_service import apply_soft_cap_scaling, build_schedule_impact
from app.services.support_system_recommendations import derive_support_system_recommendations


def _normalize_partner_integration(value: Any) -> str:
    if isinstance(value, str):
        return value
    if isinstance(value, dict):
        actions = value.get("accountability_actions")
        if isinstance(actions, list) and actions:
            return ", ".join(str(item) for item in actions)
    return "Partner support integrated into the plan."


def _normalize_task(task: Dict[str, Any]) -> Dict[str, Any]:
    partner_involvement = task.get("partner_involvement", task.get("partnerInvolvement", {}))
    if not isinstance(partner_involvement, dict):
        partner_involvement = {}

    proof_guidance = task.get("proof_guidance", task.get("proofGuidance", {}))
    if not isinstance(proof_guidance, dict):
        proof_guidance = {}

    recommended_time_windows = task.get("recommended_time_windows", task.get("recommendedTimeWindows", []))
    if not isinstance(recommended_time_windows, list):
        recommended_time_windows = []

    return {
        "description": str(task.get("description", "")),
        "success_metric": str(task.get("success_metric", task.get("successMetric", ""))),
        "recommended_cadence": str(task.get("recommended_cadence", task.get("recommendedCadence", "custom"))),
        "recommended_time_windows": [str(item) for item in recommended_time_windows],
        "consistency_rationale": str(task.get("consistency_rationale", task.get("consistencyRationale", "Built for sustainable consistency."))),
        "verification_mode": str(task.get("verification_mode", task.get("verificationMode", "photo"))),
        "verification_mode_reason": str(task.get("verification_mode_reason", task.get("verificationModeReason", "Photo verification offers clear evidence."))),
        "verification_confidence": float(task.get("verification_confidence", task.get("verificationConfidence", 0.85))),
        "time_window_start": task.get("time_window_start", task.get("timeWindowStart")),
        "time_window_end": task.get("time_window_end", task.get("timeWindowEnd")),
        "partner_required": bool(task.get("partner_required", task.get("partnerRequired", True))),
        "auto_approval_policy": str(task.get("auto_approval_policy", task.get("autoApprovalPolicy", "time_window_only"))),
        "auto_approval_timeout_hours": int(task.get("auto_approval_timeout_hours", task.get("autoApprovalTimeoutHours", 24))),
        "auto_approval_min_confidence": float(task.get("auto_approval_min_confidence", task.get("autoApprovalMinConfidence", 0.85))),
        "partner_involvement": {
            "daily_check_in_suggestion": str(partner_involvement.get("daily_check_in_suggestion", partner_involvement.get("dailyCheckInSuggestion", "Share a quick daily update when possible."))),
            "weekly_anchor_review": str(partner_involvement.get("weekly_anchor_review", partner_involvement.get("weeklyAnchorReview", "Set one weekly 10-minute check-in."))),
            "fallback_if_missed": str(partner_involvement.get("fallback_if_missed", partner_involvement.get("fallbackIfMissed", "If you miss a day, resume on the next available slot."))),
        },
        "proof_guidance": {
            "what_counts": [str(item) for item in proof_guidance.get("what_counts", proof_guidance.get("whatCounts", ["A clear photo that shows what was completed."]))],
            "good_examples": [str(item) for item in proof_guidance.get("good_examples", proof_guidance.get("goodExamples", ["Photo of the actual output, setup, or completion screen."]))],
            "avoid_examples": [str(item) for item in proof_guidance.get("avoid_examples", proof_guidance.get("avoidExamples", ["Blurry or unrelated photo without context."]))],
        },
    }


def _normalize_milestone(milestone: Dict[str, Any]) -> Dict[str, Any]:
    tasks: List[Dict[str, Any]] = milestone.get("tasks", [])
    return {
        "title": str(milestone.get("title", "")),
        "description": str(milestone.get("description", "")),
        "tasks": [_normalize_task(task) for task in tasks if isinstance(task, dict)],
    }



def _build_support_system_recommendations(goal_plan: Dict[str, Any], wizard_data: Dict[str, Any]) -> List[Dict[str, Any]]:
    title = str(goal_plan.get("title", "")).lower()
    description = str(goal_plan.get("description", "")).lower()
    goal_type = str(goal_plan.get("goal_type", wizard_data.get("goal_type", "")) or "")
    accountability = str(wizard_data.get("accountability_type", "") or "").lower()
    partner_name = wizard_data.get("partner_name")
    goal_text = " ".join([title, description, str(wizard_data.get("goal_description", ""))]).lower()

    recommendations: List[Dict[str, Any]] = []
    savings_keywords = ("save", "savings", "emergency fund", "$", "budget", "money", "debt")
    stronger_accountability = "time" in accountability or "strict" in accountability

    if any(keyword in goal_text for keyword in savings_keywords):
        recommendations.append({
            "system_type": "budget",
            "recommended_mode": "savings_assistant",
            "reason": "A budgeting system will help you turn leftover money into deliberate savings for this goal.",
            "confidence": 0.9,
            "requires_partner": False,
        })
    elif "budget" in goal_text or "spend" in goal_text or "expense" in goal_text:
        recommendations.append({
            "system_type": "budget",
            "recommended_mode": "budget_tracker",
            "reason": "Tracking income and spending gives this goal a clearer operating system.",
            "confidence": 0.74,
            "requires_partner": False,
        })
    elif partner_name and stronger_accountability:
        recommendations.append({
            "system_type": "budget",
            "recommended_mode": "budget_accountability",
            "reason": "A weekly budget summary can add accountability without exposing every transaction.",
            "confidence": 0.62,
            "requires_partner": True,
        })

    return recommendations

def _normalize_goal_plan(goal_plan: Dict[str, Any], partner_integration: Any, wizard_data: Dict[str, Any]) -> Dict[str, Any]:
    partner_accountability = goal_plan.get("partner_accountability") or goal_plan.get("partnerAccountability")
    if not isinstance(partner_accountability, dict):
        partner_accountability = {
            "role": "Supportive accountability partner",
            "check_in_schedule": "weekly",
            "shared_celebrations": "Celebrate each completed milestone",
        }

    milestones = goal_plan.get("milestones", [])
    if not isinstance(milestones, list):
        milestones = []

    success_metrics = goal_plan.get("success_metrics", goal_plan.get("successMetrics", []))
    if not isinstance(success_metrics, list):
        success_metrics = []

    return {
        "title": str(goal_plan.get("title", "Personalized Goal Plan")),
        "description": str(goal_plan.get("description", "")),
        "milestones": [_normalize_milestone(m) for m in milestones if isinstance(m, dict)],
        "success_metrics": [str(metric) for metric in success_metrics],
        "adherence_weight": float(goal_plan.get("adherence_weight", goal_plan.get("adherenceWeight", 0.7))),
        "schedule_soft_cap_percent": float(goal_plan.get("schedule_soft_cap_percent", goal_plan.get("scheduleSoftCapPercent", 10))),
        "schedule_impact": goal_plan.get("schedule_impact", {}),
        "decision_trace": [str(item) for item in goal_plan.get("decision_trace", goal_plan.get("decisionTrace", []))][:3],
        "partner_accountability": {
            "role": str(partner_accountability.get("role", "Supportive accountability partner")),
            "check_in_schedule": str(partner_accountability.get("check_in_schedule", partner_accountability.get("checkInSchedule", "weekly"))),
            "shared_celebrations": str(partner_accountability.get("shared_celebrations", partner_accountability.get("sharedCelebrations", _normalize_partner_integration(partner_integration)))),
        },
        "support_system_recommendations": goal_plan.get(
            "support_system_recommendations",
            goal_plan.get("supportSystemRecommendations", []),
        ),
    }


def adapt_goal_plan_response(session_id: str, raw_result: Dict[str, Any]) -> Dict[str, Any]:
    goal_plan = raw_result.get("goal_plan") or raw_result.get("final_plan") or {}
    partner_integration = raw_result.get("partner_integration", "")
    personalization_score = raw_result.get("personalization_score", raw_result.get("internal_score", 0))
    execution_time_ms = raw_result.get("execution_time_ms")
    wizard_data = raw_result.get("wizard_data", {})

    if execution_time_ms is None:
        execution_metadata = raw_result.get("execution_metadata", {})
        execution_time_ms = execution_metadata.get("plan_generation_time_ms", 0)

    normalized_goal_plan = _normalize_goal_plan(goal_plan if isinstance(goal_plan, dict) else {}, partner_integration, wizard_data if isinstance(wizard_data, dict) else {})
    availability = wizard_data.get("availability", []) if isinstance(wizard_data, dict) else []
    time_commitment = wizard_data.get("time_commitment") if isinstance(wizard_data, dict) else None
    goal_description = wizard_data.get("goal_description") if isinstance(wizard_data, dict) else None
    accountability_type = wizard_data.get("accountability_type") if isinstance(wizard_data, dict) else None
    goal_archetype = wizard_data.get("goal_archetype") if isinstance(wizard_data, dict) else None
    partner_name = wizard_data.get("partner_name") if isinstance(wizard_data, dict) else None
    template_title = wizard_data.get("goal_template_title") if isinstance(wizard_data, dict) else None

    schedule_impact = build_schedule_impact(
        normalized_goal_plan,
        time_commitment=time_commitment,
        availability=availability if isinstance(availability, list) else [],
    )
    normalized_goal_plan["schedule_impact"] = schedule_impact
    if not normalized_goal_plan.get("decision_trace"):
        normalized_goal_plan["decision_trace"] = [
            "Prioritized consistency while keeping your schedule manageable."
        ]

    soft_cap_percent = float(normalized_goal_plan.get("schedule_soft_cap_percent", 10))
    scaled_plan, scaled = apply_soft_cap_scaling(
        normalized_goal_plan,
        capacity_minutes=schedule_impact["capacity_minutes"],
        projected_load_minutes=schedule_impact["projected_load_minutes"],
        soft_cap_percent=soft_cap_percent,
    )
    if scaled:
        normalized_goal_plan = scaled_plan
        normalized_goal_plan["decision_trace"] = [
            "Detected schedule overload and scaled cadence to improve stickiness.",
            "You can still choose the higher-load version if preferred.",
        ]
        normalized_goal_plan["schedule_impact"] = build_schedule_impact(
            normalized_goal_plan,
            time_commitment=time_commitment,
            availability=availability if isinstance(availability, list) else [],
        )

    if not normalized_goal_plan.get("support_system_recommendations"):
        normalized_goal_plan["support_system_recommendations"] = derive_support_system_recommendations(
            goal_text=str(goal_description or normalized_goal_plan.get("title", "")),
            goal_archetype=str(goal_archetype or "") or None,
            accountability_type=str(accountability_type or ""),
            has_partner=bool(partner_name),
            selected_template_title=str(template_title or "") or None,
        )

    return {
        "session_id": session_id,
        "goal_plan": normalized_goal_plan,
        "partner_integration": _normalize_partner_integration(partner_integration),
        "personalization_score": float(personalization_score),
        "execution_metadata": {"plan_generation_time_ms": int(execution_time_ms)},
    }
