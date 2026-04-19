import { formatDurationLabel, getTaskScheduleSummary } from "@/components/goal-detail/utils";

describe("goal detail schedule utilities", () => {
  it("formats duration labels compactly", () => {
    expect(formatDurationLabel(20)).toBe("20m");
    expect(formatDurationLabel(60)).toBe("1h");
    expect(formatDurationLabel(90)).toBe("1h 30m");
  });

  it("builds schedule summaries from enriched task instance fields", () => {
    const summary = getTaskScheduleSummary({
      task_name: "Weekend deep work",
      task_repeat_frequency: "2 hours on weekends",
      task_cadence_days: ["sat", "sun"],
      task_time_window_duration_minutes: 120,
    });

    expect(summary.cadenceLabel).toBe("Weekends");
    expect(summary.durationLabel).toBe("2h");
  });

  it("falls back to parsing task text when cadence fields are missing", () => {
    const summary = getTaskScheduleSummary({
      task_name: "Saturday reflection",
      task_description: "Do a 20 minute reflection every Saturday evening.",
    });

    expect(summary.cadenceLabel).toBe("Sat");
  });
});
