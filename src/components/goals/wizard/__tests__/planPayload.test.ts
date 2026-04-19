import { buildAiPlanJson, mapPlanTaskToGoalTask } from "@/components/goals/wizard/planPayload";

describe("planPayload", () => {
  it("maps structured cadence and parsed durations into the goal task payload", () => {
    const mapped = mapPlanTaskToGoalTask(
      {
        description: "Focused study block",
        success_metric: "Finish one lesson and write a short recap.",
        recommended_cadence: "1 hour on Tuesdays and Wednesdays",
        recommended_time_windows: ["After work"],
        cadence: {
          type: "weekly",
          days_of_week: ["Tuesday", "Wednesday"],
        },
        verification_mode: "voice",
      },
      {
        accountabilityType: "visual_proof",
      },
    );

    expect(mapped.cadence_type).toBe("weekly");
    expect(mapped.cadence_days).toEqual(["tue", "wed"]);
    expect(mapped.time_window_duration_minutes).toBe(60);
    expect(mapped.verification_mode).toBe("voice");
  });

  it("falls back to day and duration parsing when cadence is only present in free text", () => {
    const mapped = mapPlanTaskToGoalTask(
      {
        description: "Saturday 20 minute reflection",
        success_metric: "Capture what worked and what to adjust next week.",
        recommended_cadence: "Every Saturday",
        recommended_time_windows: ["Weekend reset"],
        verification_mode: "voice",
      },
      {
        accountabilityType: "visual_proof",
      },
    );

    expect(mapped.cadence_type).toBe("weekly");
    expect(mapped.cadence_days).toEqual(["sat"]);
    expect(mapped.time_window_duration_minutes).toBe(20);
  });

  it("builds milestone metadata for the stored ai plan json", () => {
    const aiPlanJson = buildAiPlanJson({
      title: "Learn guitar",
      description: "A steady practice plan.",
      milestones: [
        {
          title: "Week 1",
          description: "Establish the routine",
          tasks: [{ description: "Practice chords", success_metric: "15 focused minutes", recommended_cadence: "daily", recommended_time_windows: [], consistency_rationale: "", verification_mode: "photo", verification_mode_reason: "", verification_confidence: 0.8, partner_required: true, auto_approval_policy: "none", auto_approval_timeout_hours: 24, auto_approval_min_confidence: 0.8, partner_involvement: { daily_check_in_suggestion: "", weekly_anchor_review: "", fallback_if_missed: "" }, proof_guidance: { what_counts: [], good_examples: [], avoid_examples: [] } }],
        },
        {
          title: "Week 2",
          description: "Add a longer session",
          tasks: [{ description: "Weekend practice", success_metric: "30 focused minutes", recommended_cadence: "weekends", recommended_time_windows: [], consistency_rationale: "", verification_mode: "photo", verification_mode_reason: "", verification_confidence: 0.8, partner_required: true, auto_approval_policy: "none", auto_approval_timeout_hours: 24, auto_approval_min_confidence: 0.8, partner_involvement: { daily_check_in_suggestion: "", weekly_anchor_review: "", fallback_if_missed: "" }, proof_guidance: { what_counts: [], good_examples: [], avoid_examples: [] } }],
        },
      ],
      success_metrics: [],
      adherence_weight: 0.8,
      schedule_soft_cap_percent: 10,
      schedule_impact: {
        capacity_minutes: 240,
        projected_load_minutes: 120,
        overload_percent: 0,
        conflict_flags: [],
        fit_band: "good",
      },
      decision_trace: [],
      partner_accountability: {
        role: "supporter",
        check_in_schedule: "weekly",
        shared_celebrations: "milestones",
      },
    });

    const parsed = JSON.parse(aiPlanJson!);

    expect(parsed.milestones).toHaveLength(2);
    expect(parsed.milestones[0]).toMatchObject({
      name: "Week 1",
      target_week: 1,
      task_count: 1,
    });
    expect(parsed.milestones[1]).toMatchObject({
      name: "Week 2",
      target_week: 2,
      task_count: 1,
    });
  });
});
