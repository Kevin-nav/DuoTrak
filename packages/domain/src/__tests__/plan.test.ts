import { addDays, daysText, isDayKey, isPlanned, isQuiet, localNow, markDay, momentOf, nextDay, nextReminder, parseGoal, timeText, weekStart, weekday } from "../plan";

describe("typed goals", () => {
  test.each([
    ["run mon wed 6am", "run", [0, 2], "06:00", "move"],
    ["call mum every sunday 5:30pm", "call mum", [6], "17:30", "mine"],
    ["I want to read every day at 21:15", "read", [0, 1, 2, 3, 4, 5, 6], "21:15", "read"],
    ["study on weekdays at 7pm", "study", [0, 1, 2, 3, 4], "19:00", "study"],
    ["Tidy up on Tuesday and Thursday at 6 pm", "Tidy up", [1, 3], "18:00", "mine"],
    ["work on my book", "work on my book", [0, 2, 4], "19:00", "read"],
    ["bread and butter", "bread and butter", [0, 2, 4], "19:00", "mine"],
  ])("%s", (text, name, days, time, picture) => {
    expect(parseGoal(text)).toMatchObject({ name, days, time, picture });
  });
  test("nothing but days leaves the name empty so the screen can ask", () => expect(parseGoal("mon 6am").name).toBe(""));
  test("keeps the rest of a sentence and survives midnight", () => {
    expect(parseGoal("take pills at 12am").time).toBe("00:00");
    expect(parseGoal("lunch walk 12pm").time).toBe("12:00");
  });
});

describe("days", () => {
  test("uses the person's own day", () => {
    const at = Date.parse("2026-12-25T23:30:00Z");
    expect(localNow(at, "Africa/Accra")).toEqual({ day: "2026-12-25", time: "23:30" });
    expect(localNow(at, "Asia/Tokyo")).toEqual({ day: "2026-12-26", time: "08:30" });
    expect(localNow(at, "Not/AZone").day).toBe("2026-12-25");
  });
  test("midnight is 00, never 24", () => expect(localNow(Date.parse("2026-12-25T00:05:00Z"), "UTC").time).toBe("00:05"));
  test("weeks start on Monday, across a year end", () => {
    expect(weekday("2026-12-25")).toBe(4);
    expect(weekStart("2027-01-01")).toBe("2026-12-28");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  test("rejects made-up days", () => { expect(isDayKey("2026-02-30")).toBe(false); expect(isDayKey("2026-02-28")).toBe(true); });
  test("quiet hours can cross midnight", () => {
    expect(isQuiet("23:00", "21:30", "07:30")).toBe(true);
    expect(isQuiet("07:30", "21:30", "07:30")).toBe(false);
    expect(isQuiet("12:00", "21:30", "07:30")).toBe(false);
  });
});

describe("schedules", () => {
  const plan = { days: [1, 3], startDay: "2026-12-14", changes: [{ from: "2026-12-14", days: [0, 2] }, { from: "2026-12-23", days: [1, 3] }] };
  test("a change never rewrites earlier days", () => {
    expect(isPlanned(plan, "2026-12-21")).toBe(true);
    expect(isPlanned(plan, "2026-12-22")).toBe(false);
    expect(isPlanned(plan, "2026-12-24")).toBe(true);
    expect(isPlanned(plan, "2026-12-07")).toBe(false);
  });
  test("next day", () => {
    expect(nextDay({ days: [6], startDay: "2026-12-25" }, "2026-12-25")).toBe("2026-12-27");
    expect(nextDay({ days: [4], startDay: "2026-12-25" }, "2026-12-25", false)).toBe("2027-01-01");
    expect(nextDay({ days: [4], startDay: "2026-12-25", endDay: "2026-12-25" }, "2026-12-25")).toBeNull();
  });
  test("marks", () => {
    const base = { plan: { days: [4], startDay: "2026-12-01" }, today: "2026-12-25", you: false, partner: false };
    expect(markDay({ ...base, day: "2026-12-18" })).toBe("missed");
    expect(markDay({ ...base, day: "2026-12-18", moved: true })).toBe("off");
    expect(markDay({ ...base, day: "2026-12-25" })).toBe("planned");
    expect(markDay({ ...base, day: "2026-12-25", you: true, partner: true })).toBe("both");
    expect(markDay({ ...base, day: "2026-12-24" })).toBe("off");
  });
});

test("words", () => {
  expect(daysText([0, 2, 4])).toBe("Mon, Wed and Fri");
  expect(daysText([0, 1, 2, 3, 4])).toBe("every weekday");
  expect(timeText("20:30")).toBe("8:30 pm");
  expect(timeText("00:00")).toBe("12 am");
});

describe("reminder times", () => {
  test("follow the clock where someone lives, through a clock change", () => {
    expect(momentOf("2027-01-06", "20:30", "Africa/Accra")).toBe(Date.parse("2027-01-06T20:30:00Z"));
    expect(momentOf("2027-01-06", "20:30", "America/New_York")).toBe(Date.parse("2027-01-07T01:30:00Z"));
    expect(momentOf("2027-03-14", "08:00", "America/New_York")).toBe(Date.parse("2027-03-14T12:00:00Z"));
    expect(momentOf("2027-03-13", "08:00", "America/New_York")).toBe(Date.parse("2027-03-13T13:00:00Z"));
  });
  test("skip to the next planned day once today's time has gone", () => {
    const plan = { days: [0, 2], startDay: "2027-01-01" };
    expect(nextReminder(plan, "20:30", "UTC", Date.parse("2027-01-06T12:00:00Z"))).toBe(Date.parse("2027-01-06T20:30:00Z"));
    expect(nextReminder(plan, "20:30", "UTC", Date.parse("2027-01-06T20:30:00Z"))).toBe(Date.parse("2027-01-11T20:30:00Z"));
    expect(nextReminder({ ...plan, endDay: "2027-01-07" }, "20:30", "UTC", Date.parse("2027-01-06T21:00:00Z"))).toBeNull();
  });
});
