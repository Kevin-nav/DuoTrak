import { ConvexError } from "convex/values";
import { flush, openOutbox, put, withOutbox, type Entry } from "../outbox";
import { safePath } from "../paths";

const DAY = "2026-12-25";
const waiting = (uid = "ama"): Entry[] => JSON.parse(localStorage.getItem(`duotrak:${uid}:outbox`) ?? "[]");
const quiet = () => {};

describe("ticks kept on the phone", () => {
  beforeEach(() => { openOutbox(""); localStorage.clear(); openOutbox("ama"); });

  it("saves a tick before sending it, and clears it once the server has it", async () => {
    put({ goalId: "g1", day: DAY, size: "full" });
    expect(waiting()).toMatchObject([{ goalId: "g1", size: "full" }]);
    const send = jest.fn().mockResolvedValue(null);
    await flush(send, quiet);
    expect(send).toHaveBeenCalledTimes(1);
    expect(waiting()).toEqual([]);
  });
  it("keeps the latest tap only", () => {
    put({ goalId: "g1", day: DAY, size: "full" });
    put({ goalId: "g1", day: DAY, size: null });
    expect(waiting()).toMatchObject([{ goalId: "g1", size: null }]);
  });
  it("keeps a tick when there is no internet", async () => {
    put({ goalId: "g1", day: DAY, size: "full" });
    const refused = jest.fn();
    await flush(() => Promise.reject(new Error("offline")), refused);
    expect(waiting()).toHaveLength(1);
    expect(refused).not.toHaveBeenCalled();
  });
  it("drops a tick the server refuses, and says why", async () => {
    put({ goalId: "g1", day: DAY, size: "full" });
    const refused = jest.fn();
    await flush(() => Promise.reject(new ConvexError("This goal is finished.")), refused);
    expect(waiting()).toEqual([]);
    expect(refused).toHaveBeenCalledWith("This goal is finished.");
  });
  it("sends an undo tapped while the tick was still on its way", async () => {
    put({ goalId: "g1", day: DAY, size: "full" });
    const now = jest.spyOn(Date, "now").mockReturnValue(Date.now() + 1000);
    const sent: Entry["size"][] = [];
    await flush(async (entry) => { sent.push(entry.size); if (sent.length === 1) put({ goalId: "g1", day: DAY, size: null }); }, quiet);
    now.mockRestore();
    expect(sent).toEqual(["full", null]);
    expect(waiting()).toEqual([]);
  });
  it("never sends one person's ticks as another", async () => {
    put({ goalId: "g1", day: DAY, size: "full" });
    openOutbox("kojo");
    const send = jest.fn();
    await flush(send, quiet);
    expect(send).not.toHaveBeenCalled();
    openOutbox("ama");
    expect(waiting()).toHaveLength(1);
  });
  it("shows unsent taps on top of the server's answer, for that day only", () => {
    const goal = { id: "g1", you: null };
    const entry: Entry = { goalId: "g1", day: DAY, size: "small", at: 5 };
    expect(withOutbox(goal, [entry], DAY).you).toEqual({ size: "small", at: 5 });
    expect(withOutbox(goal, [entry], "2026-12-26").you).toBeNull();
    expect(withOutbox({ id: "g1", you: { size: "full" as const, at: 1 } }, [{ ...entry, size: null }], DAY).you).toBeNull();
  });
});

describe("where sign-in sends people next", () => {
  it("allows pages inside DuoTrak", () => {
    expect(safePath("/invite/abc?x=1")).toBe("/invite/abc?x=1");
  });
  it.each(["https://evil.test", "//evil.test", "/\\evil.test", "/\n/evil.test", "/a/..//evil.test", "javascript:alert(1)", "/login", "", null, undefined])("refuses %p", (path) => {
    expect(safePath(path)).toBe("/today");
  });
});
