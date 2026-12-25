/** @jest-environment @edge-runtime/jest-environment */
import { api, internal } from "../../convex/_generated/api";
import { goalFields, join, makeGoal, NOON, person, setClock, start, TODAY, type T } from "./setup";

const HOUR = 3_600_000;
const { picture: _picture, ...edit } = goalFields;
let t: T;
beforeEach(() => { setClock(NOON); t = start(); });
afterEach(async () => {
  // Scheduled work starts on the next tick of the clock, and deleting an account schedules more of it.
  for (let pass = 0; pass < 5; pass += 1) { await new Promise((done) => setTimeout(done, 5)); await t.finishInProgressScheduledFunctions(); }
  jest.useRealTimers();
});

describe("who can do what", () => {
  test("signed out: reads are empty and changes are refused", async () => {
    const ama = await person(t, "Ama");
    const goalId = await makeGoal(ama);
    expect(await t.query(api.today.get, { today: TODAY })).toBeNull();
    expect(await t.query(api.today.recap, { today: TODAY })).toBeNull();
    expect(await t.query(api.myGoals.list, { today: TODAY })).toBeNull();
    expect(await t.query(api.myGoals.get, { goalId, today: TODAY })).toBeNull();
    expect(await t.query(api.partner.get, { today: TODAY })).toBeNull();
    expect(await t.query(api.partner.messages, {})).toEqual([]);
    expect(await t.query(api.partner.unread, {})).toBe(0);
    expect(await t.query(api.notes.list, {})).toBeNull();
    expect(await t.query(api.account.me, {})).toBeNull();
    expect(await t.query(api.budget.get, { goalId, today: TODAY })).toBeNull();
    for (const attempt of [
      () => t.mutation(api.account.signIn, {}), () => t.mutation(api.account.save, { name: "X" }), () => t.mutation(api.account.remove, { confirm: "DELETE" }),
      () => t.mutation(api.myGoals.create, goalFields), () => t.mutation(api.myGoals.change, { goalId, ...edit, mode: "solo" }), () => t.mutation(api.myGoals.setState, { goalId, state: "break" }),
      () => t.mutation(api.checkIns.tick, { goalId }), () => t.mutation(api.checkIns.undo, { goalId, day: TODAY }), () => t.mutation(api.checkIns.photoUploadUrl, {}),
      () => t.mutation(api.checkIns.resolveMissed, { goalId, day: TODAY, choice: "small" }), () => t.mutation(api.partner.cheer, { goalId, day: TODAY }),
      () => t.mutation(api.partner.nudge, { goalId, day: TODAY }), () => t.mutation(api.partner.leave, {}), () => t.mutation(api.partner.say, { text: "hi" }), () => t.mutation(api.partner.markRead, {}),
      () => t.mutation(api.invites.create, { goalId, ask: "cheered", caption: "hi" }), () => t.mutation(api.invites.accept, { token: "x", as: "cheered" }),
      () => t.mutation(api.notes.save, { text: "hi" }), () => t.mutation(api.push.subscribe, { endpoint: "https://push.example/1", p256dh: "a", auth: "b" }),
      () => t.mutation(api.budget.add, { goalId, kind: "expense", cents: 100, day: TODAY }),
    ]) await expect(attempt()).rejects.toThrow("Please sign in again.");
  });

  test("a stranger can't see or change someone's goal", async () => {
    const ama = await person(t, "Ama"), eve = await person(t, "Eve");
    const goalId = await makeGoal(ama);
    const token = await ama.as.mutation(api.invites.create, { goalId, ask: "cheered", caption: "Help me?" });
    const invites = await ama.as.query(api.partner.get, { today: TODAY });
    const inviteId = invites!.invites![0].id;
    for (const attempt of [
      () => eve.as.query(api.myGoals.get, { goalId, today: TODAY }), () => eve.as.mutation(api.myGoals.change, { goalId, ...edit, mode: "solo" }),
      () => eve.as.mutation(api.myGoals.setState, { goalId, state: "finished" }), () => eve.as.mutation(api.checkIns.tick, { goalId }), () => eve.as.mutation(api.checkIns.undo, { goalId, day: TODAY }),
      () => eve.as.mutation(api.checkIns.resolveMissed, { goalId, day: "2027-01-05", choice: "small" }), () => eve.as.mutation(api.invites.create, { goalId, ask: "cheered", caption: "x" }),
      () => eve.as.mutation(api.invites.cancel, { inviteId }), () => eve.as.mutation(api.invites.decide, { inviteId, yes: true }), () => eve.as.query(api.budget.get, { goalId, today: TODAY }),
    ]) await expect(attempt()).rejects.toThrow("can't be found");
    await expect(eve.as.mutation(api.partner.cheer, { goalId, day: TODAY })).rejects.toThrow("You don't have a partner yet.");
    expect(await eve.as.query(api.myGoals.list, { today: TODAY })).toEqual([]);
    // What an invite link shows to anyone holds no email or surname.
    expect(JSON.stringify(await t.query(api.invites.preview, { token }))).not.toMatch(/example\.com|Test/);
  });

  test("a partner never sees a solo goal, and can only cheer a shared one", async () => {
    const ama = await person(t, "Ama"), kojo = await person(t, "Kojo");
    const shared = await makeGoal(ama);
    const secret = await makeGoal(ama, { name: "my private thing" });
    await join(ama, kojo, shared);
    for (const goalId of [shared, secret]) {
      await ama.as.mutation(api.checkIns.tick, { goalId });
      await expect(kojo.as.mutation(api.checkIns.tick, { goalId })).rejects.toThrow("can't be found");
      await expect(kojo.as.mutation(api.myGoals.change, { goalId, ...edit, mode: "solo" })).rejects.toThrow("can't be found");
    }
    const seen = [await kojo.as.query(api.partner.get, { today: TODAY }), await kojo.as.query(api.today.get, { today: TODAY }), await kojo.as.query(api.today.recap, { today: TODAY })];
    expect(JSON.stringify(seen)).toContain("Read for 15 minutes");
    expect(JSON.stringify(seen)).not.toMatch(/private thing/i);
    await expect(kojo.as.mutation(api.partner.cheer, { goalId: secret, day: TODAY })).rejects.toThrow("can't be found");
    await kojo.as.mutation(api.partner.cheer, { goalId: shared, day: TODAY });
    expect((await ama.as.query(api.myGoals.get, { goalId: shared, today: TODAY }))!.thisWeek.marks[2]).toBe("both");
  });
});

describe("ticking", () => {
  test("ticking twice counts once, and undo takes it back", async () => {
    const ama = await person(t, "Ama");
    const goalId = await makeGoal(ama);
    await ama.as.mutation(api.checkIns.tick, { goalId });
    await ama.as.mutation(api.checkIns.tick, { goalId, size: "small" });
    let me = await ama.as.query(api.account.me, {});
    expect(me!.ticks).toBe(1);
    const goal = await ama.as.query(api.myGoals.get, { goalId, today: TODAY });
    expect(goal!.you!.size).toBe("small");
    expect(goal!.thisWeek).toMatchObject({ done: 1, marks: ["off", "off", "you", "off", "planned", "off", "off"] });
    await ama.as.mutation(api.checkIns.undo, { goalId, day: TODAY });
    await ama.as.mutation(api.checkIns.undo, { goalId, day: TODAY });
    me = await ama.as.query(api.account.me, {});
    expect(me!.ticks).toBe(0);
  });

  test("a goal that isn't planned today can't be ticked", async () => {
    const ama = await person(t, "Ama");
    const goalId = await makeGoal(ama, { days: [5] });
    await expect(ama.as.mutation(api.checkIns.tick, { goalId })).rejects.toThrow("isn't planned");
  });

  test("a double tap on Start makes one goal", async () => {
    const ama = await person(t, "Ama");
    const first = await ama.as.mutation(api.myGoals.create, { ...goalFields, requestId: "r1" });
    expect(await ama.as.mutation(api.myGoals.create, { ...goalFields, requestId: "r1" })).toBe(first);
    expect(await ama.as.query(api.myGoals.list, { today: TODAY })).toHaveLength(1);
  });

  test("doing it together needs both ticks", async () => {
    const ama = await person(t, "Ama"), kojo = await person(t, "Kojo");
    const goalId = await makeGoal(ama);
    await join(ama, kojo, goalId, "together");
    await kojo.as.mutation(api.checkIns.tick, { goalId });
    expect((await ama.as.query(api.today.get, { today: TODAY }))!.due[0]).toMatchObject({ you: null, partnerDone: true, partnerName: "Kojo" });
    await ama.as.mutation(api.checkIns.tick, { goalId });
    expect((await kojo.as.query(api.myGoals.get, { goalId, today: TODAY }))!.thisWeek).toMatchObject({ done: 1, together: 1 });
  });

  test("each person's day follows their own clock", async () => {
    setClock(Date.parse("2027-01-06T23:30:00Z"));
    const ama = await person(t, "Ama", "Africa/Lagos"); // already Thursday there
    const goalId = await makeGoal(ama, { days: [3] });
    await ama.as.mutation(api.checkIns.tick, { goalId });
    expect((await ama.as.query(api.myGoals.get, { goalId, today: "2027-01-07" }))!.you).not.toBeNull();
  });
});

describe("a missed day", () => {
  async function missedOne() {
    setClock(NOON - 5 * 24 * HOUR); // the Friday before
    const ama = await person(t, "Ama");
    const goalId = await makeGoal(ama, { days: [0, 3] });
    setClock(NOON - 24 * HOUR); // Tuesday
    return { ama, goalId, monday: "2027-01-04", tuesday: "2027-01-05" };
  }
  test("moving it makes it due today", async () => {
    const { ama, goalId, monday, tuesday } = await missedOne();
    expect((await ama.as.query(api.today.get, { today: tuesday }))!.missed).toMatchObject([{ day: monday, canMove: true }]);
    await ama.as.mutation(api.checkIns.resolveMissed, { goalId, day: monday, choice: "move" });
    const today = await ama.as.query(api.today.get, { today: tuesday });
    expect(today!.missed).toEqual([]);
    expect(today!.due).toHaveLength(1);
    await ama.as.mutation(api.checkIns.tick, { goalId });
    expect((await ama.as.query(api.myGoals.get, { goalId, today: tuesday }))!.thisWeek).toMatchObject({ done: 1, planned: 2 });
  });
  test("the small version counts, and letting go clears it", async () => {
    const { ama, goalId, monday, tuesday } = await missedOne();
    await ama.as.mutation(api.checkIns.resolveMissed, { goalId, day: monday, choice: "small" });
    expect((await ama.as.query(api.myGoals.get, { goalId, today: tuesday }))!.thisWeek.marks[0]).toBe("you");
    const other = await makeGoal(ama);
    await expect(ama.as.mutation(api.checkIns.resolveMissed, { goalId: other, day: monday, choice: "let_go" })).rejects.toThrow("already been sorted");
  });
  test("starting late in the day is never a miss", async () => {
    setClock(NOON - 24 * HOUR);
    const ama = await person(t, "Ama");
    const goalId = await makeGoal(ama, { days: [0, 1, 2, 3, 4, 5, 6], time: "06:00" });
    setClock(NOON);
    expect((await ama.as.query(api.today.get, { today: TODAY }))!.missed).toEqual([]);
    expect((await ama.as.query(api.myGoals.get, { goalId, today: TODAY }))!.thisWeek.marks[1]).toBe("off");
  });
  test("changing the days never changes last week", async () => {
    const { ama, goalId, tuesday } = await missedOne();
    await ama.as.mutation(api.myGoals.change, { goalId, ...edit, days: [1, 2], mode: "solo" });
    expect((await ama.as.query(api.myGoals.get, { goalId, today: tuesday }))!.thisWeek.marks).toEqual(["missed", "planned", "planned", "off", "off", "off", "off"]);
  });
});

describe("invites", () => {
  test("nothing is shared until the sender confirms", async () => {
    const ama = await person(t, "Ama"), kojo = await person(t, "Kojo"), eve = await person(t, "Eve");
    const goalId = await makeGoal(ama);
    const token = await ama.as.mutation(api.invites.create, { goalId, ask: "cheered", caption: "Help me?" });
    await expect(ama.as.mutation(api.invites.accept, { token, as: "cheered" })).rejects.toThrow("your own invite");
    await kojo.as.mutation(api.invites.accept, { token, as: "together" });
    await kojo.as.mutation(api.invites.accept, { token, as: "together" });
    await expect(eve.as.mutation(api.invites.accept, { token, as: "cheered" })).rejects.toThrow("already been used");
    expect((await kojo.as.query(api.partner.get, { today: TODAY }))!.partner).toBeNull();
    expect((await kojo.as.query(api.today.get, { today: TODAY }))!.waitingFor).toBe("Ama");
    const [request] = (await ama.as.query(api.today.get, { today: TODAY }))!.requests;
    expect(request).toMatchObject({ name: "Kojo", email: "kojo@example.com", as: "together" });
    await expect(kojo.as.mutation(api.invites.decide, { inviteId: request.inviteId, yes: true })).rejects.toThrow("can't be found");
    await ama.as.mutation(api.invites.decide, { inviteId: request.inviteId, yes: true });
    expect((await kojo.as.query(api.myGoals.list, { today: TODAY }))).toMatchObject([{ mode: "together", mine: false }]);
  });
  test("refusing, cancelling and running out all close the link", async () => {
    const ama = await person(t, "Ama"), kojo = await person(t, "Kojo");
    const goalId = await makeGoal(ama);
    const make = () => ama.as.mutation(api.invites.create, { goalId, ask: "cheered", caption: "Help me?" });
    const refused = await make();
    await kojo.as.mutation(api.invites.accept, { token: refused, as: "cheered" });
    const [request] = (await ama.as.query(api.today.get, { today: TODAY }))!.requests;
    await ama.as.mutation(api.invites.decide, { inviteId: request.inviteId, yes: false });
    expect((await t.query(api.invites.preview, { token: refused })).state).toBe("gone");
    const cancelled = await make();
    await ama.as.mutation(api.invites.cancel, { inviteId: (await ama.as.query(api.partner.get, { today: TODAY }))!.invites![0].id });
    await expect(kojo.as.mutation(api.invites.accept, { token: cancelled, as: "cheered" })).rejects.toThrow("already been used");
    const old = await make();
    setClock(NOON + 15 * 24 * HOUR);
    expect((await t.query(api.invites.preview, { token: old })).state).toBe("gone");
    await expect(kojo.as.mutation(api.invites.accept, { token: old, as: "cheered" })).rejects.toThrow("run out");
  });
  test("one partner each", async () => {
    const ama = await person(t, "Ama"), kojo = await person(t, "Kojo"), eve = await person(t, "Eve");
    const goalId = await makeGoal(ama);
    await join(ama, kojo, goalId);
    const theirs = await makeGoal(eve);
    const token = await eve.as.mutation(api.invites.create, { goalId: theirs, ask: "cheered", caption: "And me?" });
    await expect(kojo.as.mutation(api.invites.accept, { token, as: "cheered" })).rejects.toThrow("already have a partner");
    await expect(ama.as.mutation(api.invites.create, { goalId, ask: "cheered", caption: "x" })).rejects.toThrow("already have a partner");
  });
});

describe("partners", () => {
  test("messages stay between the two of them, and leaving stops sharing", async () => {
    const ama = await person(t, "Ama"), kojo = await person(t, "Kojo"), eve = await person(t, "Eve");
    const goalId = await makeGoal(ama);
    await join(ama, kojo, goalId, "together");
    await ama.as.mutation(api.partner.say, { text: "Morning!" });
    expect(await kojo.as.query(api.partner.unread, {})).toBe(1);
    expect(await kojo.as.query(api.partner.messages, {})).toMatchObject([{ text: "Morning!", mine: false }]);
    expect(await eve.as.query(api.partner.messages, {})).toEqual([]);
    await kojo.as.mutation(api.partner.markRead, {});
    expect(await kojo.as.query(api.partner.unread, {})).toBe(0);
    await kojo.as.mutation(api.partner.leave, {});
    expect(await kojo.as.query(api.myGoals.list, { today: TODAY })).toEqual([]);
    expect(await kojo.as.query(api.partner.messages, {})).toEqual([]);
    expect(await ama.as.query(api.myGoals.list, { today: TODAY })).toMatchObject([{ mode: "solo", partnerName: null }]);
    await expect(kojo.as.query(api.myGoals.get, { goalId, today: TODAY })).rejects.toThrow("can't be found");
  });
  test("one nudge a day, and none once it's done", async () => {
    const ama = await person(t, "Ama"), kojo = await person(t, "Kojo");
    const goalId = await makeGoal(ama);
    const second = await makeGoal(ama, { name: "walk" });
    await join(ama, kojo, goalId);
    await ama.as.mutation(api.myGoals.change, { goalId: second, ...edit, name: "walk", mode: "cheered" });
    await expect(kojo.as.mutation(api.partner.cheer, { goalId, day: TODAY })).rejects.toThrow("hasn't done this one yet");
    await kojo.as.mutation(api.partner.nudge, { goalId, day: TODAY });
    await expect(kojo.as.mutation(api.partner.nudge, { goalId: second, day: TODAY })).rejects.toThrow("One nudge a day");
    await ama.as.mutation(api.checkIns.tick, { goalId });
    await expect(kojo.as.mutation(api.partner.nudge, { goalId, day: TODAY })).rejects.toThrow("already did it");
  });
});

describe("notes and budgets", () => {
  test("notes are private to their writer", async () => {
    const ama = await person(t, "Ama"), kojo = await person(t, "Kojo");
    await join(ama, kojo, await makeGoal(ama));
    const noteId = await ama.as.mutation(api.notes.save, { text: "Just for me" });
    await kojo.as.mutation(api.notes.save, { text: "Mine" });
    expect(JSON.stringify(await kojo.as.query(api.notes.list, {}))).not.toContain("Just for me");
    await expect(kojo.as.mutation(api.notes.save, { noteId, text: "changed" })).rejects.toThrow("can't be found");
    await expect(kojo.as.mutation(api.notes.remove, { noteId })).rejects.toThrow("can't be found");
    await ama.as.mutation(api.notes.remove, { noteId });
    expect((await ama.as.query(api.notes.list, {}))!.own).toEqual([]);
  });
  test("a budget adds up and stays with its owner, even from a partner", async () => {
    const ama = await person(t, "Ama"), kojo = await person(t, "Kojo");
    const goalId = await makeGoal(ama);
    await join(ama, kojo, goalId, "together");
    await t.run((ctx) => ctx.db.insert("goal_support_systems", {
      goal_id: goalId, owner_user_id: ama.id, system_type: "budget", mode: "budget_tracker", status: "active", partner_visibility: "none", review_frequency: "none",
      config_json: JSON.stringify({ currency_code: "GHS", monthly_income_cents: 100_00, categories: [{ key: "food", label: "Food", spending_limit_cents: 50_00 }] }), source: "manual_attach", created_at: NOON, updated_at: NOON,
    }));
    await ama.as.mutation(api.budget.add, { goalId, kind: "expense", cents: 20_00, category: "food", day: TODAY });
    await ama.as.mutation(api.budget.add, { goalId, kind: "savings_transfer", cents: 10_00, day: TODAY });
    const budget = await ama.as.query(api.budget.get, { goalId, today: TODAY });
    expect(budget).toMatchObject({ currency: "GHS", income: 100_00, spent: 20_00, saved: 10_00, left: 70_00, categories: [{ key: "food", spent: 20_00, limit: 50_00 }] });
    await expect(kojo.as.query(api.budget.get, { goalId, today: TODAY })).rejects.toThrow("can't be found");
    await expect(kojo.as.mutation(api.budget.remove, { entryId: budget!.entries[0].id })).rejects.toThrow("can't be found");
    expect((await kojo.as.query(api.myGoals.get, { goalId, today: TODAY }))!.hasBudget).toBe(false);
  });
});

describe("reminders and notices", () => {
  const notices = () => t.run((ctx) => ctx.db.query("notifications").collect());
  test("one reminder at the chosen time, and none after a tick", async () => {
    const ama = await person(t, "Ama");
    const goalId = await makeGoal(ama);
    const done = await makeGoal(ama, { name: "walk" });
    await ama.as.mutation(api.checkIns.tick, { goalId: done });
    await t.mutation(internal.push.remind, {});
    expect(await notices()).toHaveLength(0);
    setClock(Date.parse(`${TODAY}T20:32:00Z`));
    await t.mutation(internal.push.remind, {});
    await t.mutation(internal.push.remind, {});
    expect(await notices()).toMatchObject([{ type: "reminder", related_entity_id: `reminder:${goalId}:${TODAY}` }]);
    expect((await t.run((ctx) => ctx.db.get(goalId)))!.owner_reminder_at).toBe(Date.parse("2027-01-08T20:30:00Z"));
  });
  test("quiet hours, the daily limit and the off switch hold", async () => {
    const ama = await person(t, "Ama"), kojo = await person(t, "Kojo");
    const first = await makeGoal(ama);
    await join(ama, kojo, first, "together");
    const forKojo = async () => (await notices()).filter((row) => row.user_id === kojo.id && row.type === "tick");
    setClock(Date.parse(`${TODAY}T22:00:00Z`));
    await ama.as.mutation(api.checkIns.tick, { goalId: first });
    expect(await forKojo()).toHaveLength(0);
    setClock(NOON);
    for (let index = 0; index < 5; index += 1) {
      const id = await ama.as.mutation(api.myGoals.create, { ...goalFields, name: `thing ${index}`, mode: "cheered" });
      await ama.as.mutation(api.checkIns.tick, { goalId: id });
    }
    expect(await forKojo()).toHaveLength(3);
    await kojo.as.mutation(api.account.save, { remindersOn: false });
    await ama.as.mutation(api.partner.say, { text: "hello" });
    expect((await notices()).some((row) => row.type === "message")).toBe(false);
  });
});

describe("accounts", () => {
  test("someone who used a password gets their goals back through a verified Google email", async () => {
    const old = await t.run((ctx) => ctx.db.insert("users", {
      firebase_uid: "password-uid", email: "ama@example.com", account_status: "ACTIVE", partnership_status: "no_partner", timezone: "UTC", notifications_enabled: true,
      notification_time: "evening", theme: "light", privacy_setting: "partner-only", current_streak: 0, longest_streak: 0, total_tasks_completed: 7, goals_conquered: 0, updated_at: NOON,
    }));
    const unverified = t.withIdentity({ subject: "impostor", email: "ama@example.com", emailVerified: false });
    expect(await unverified.mutation(api.account.signIn, {})).not.toBe(old);
    expect((await person(t, "Ama")).id).toBe(old);
  });
  test("deleting an account removes the person's data and frees the partner", async () => {
    const ama = await person(t, "Ama"), kojo = await person(t, "Kojo");
    const goalId = await makeGoal(ama);
    await join(ama, kojo, goalId, "together");
    await ama.as.mutation(api.checkIns.tick, { goalId });
    await ama.as.mutation(api.notes.save, { text: "secret" });
    await ama.as.mutation(api.partner.say, { text: "bye" });
    await ama.as.mutation(api.account.remove, { confirm: "DELETE" });
    expect(await ama.as.query(api.today.get, { today: TODAY })).toBeNull();
    for (let pass = 0; pass < 6; pass += 1) await t.mutation(internal.account.purge, { userId: ama.id });
    const left = await t.run(async (ctx) => ({ user: await ctx.db.get(ama.id), goal: await ctx.db.get(goalId), ticks: await ctx.db.query("check_ins").collect(), notes: await ctx.db.query("journal_entries").collect(), messages: await ctx.db.query("messages").collect() }));
    expect(left).toEqual({ user: null, goal: null, ticks: [], notes: [], messages: [] });
    expect((await kojo.as.query(api.partner.get, { today: TODAY }))!.partner).toBeNull();
  });
});

describe("copying old goals across", () => {
  test("looking changes nothing; writing keeps history and is safe to repeat", async () => {
    const ama = await person(t, "Ama");
    const goalId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("goals", { name: "Old goal", is_habit: true, is_archived: false, user_id: ama.id, availability: ["monday", "wednesday"], updated_at: NOON });
      const task = await ctx.db.insert("tasks", { goal_id: id, name: "Read", status: "completed", updated_at: NOON } as never);
      for (const status of ["completed", "missed"]) await ctx.db.insert("task_instances", { goal_id: id, task_id: task, user_id: ama.id, instance_date: NOON - 24 * HOUR, status, completed_at: status === "completed" ? NOON - 24 * HOUR : undefined, created_at: NOON, updated_at: NOON } as never);
      return id;
    });
    expect(await t.mutation(internal.migrate.goals, { write: false })).toMatchObject({ goals: 1, checkIns: 1 });
    expect(await t.run((ctx) => ctx.db.query("check_ins").collect())).toHaveLength(0);
    await t.mutation(internal.migrate.goals, { write: true });
    expect(await t.mutation(internal.migrate.goals, { write: true })).toMatchObject({ goals: 0, skipped: 1 });
    expect(await t.run((ctx) => ctx.db.query("check_ins").collect())).toMatchObject([{ day: "2027-01-05", goal_id: goalId }]);
    expect((await ama.as.query(api.myGoals.list, { today: TODAY }))![0].days).toEqual([0, 2]);
  });
});
