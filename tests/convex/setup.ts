import { convexTest } from "convex-test";
import { api } from "../../convex/_generated/api";
import schema from "../../convex/schema";

export const TODAY = "2027-01-06"; // a Wednesday
export const NOON = Date.parse(`${TODAY}T12:00:00Z`);

const modules: Record<string, () => Promise<unknown>> = {
  "/convex/_generated/api.js": () => import("../../convex/_generated/api.js"),
  "/convex/account.ts": () => import("../../convex/account"),
  "/convex/aiUsage.ts": () => import("../../convex/aiUsage"),
  "/convex/budget.ts": () => import("../../convex/budget"),
  "/convex/checkIns.ts": () => import("../../convex/checkIns"),
  "/convex/invites.ts": () => import("../../convex/invites"),
  "/convex/migrate.ts": () => import("../../convex/migrate"),
  "/convex/myGoals.ts": () => import("../../convex/myGoals"),
  "/convex/notes.ts": () => import("../../convex/notes"),
  "/convex/partner.ts": () => import("../../convex/partner"),
  "/convex/push.ts": () => import("../../convex/push"),
  // The real one talks to push services, so tests use a stand-in that sends nothing.
  "/convex/pushSend.ts": () => import("./pushSendStub"),
  "/convex/today.ts": () => import("../../convex/today"),
};

export const setClock = (at: number) => {
  jest.useFakeTimers({ now: at, doNotFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "setImmediate", "clearImmediate", "nextTick", "queueMicrotask", "performance"] });
};

export const start = () => convexTest(schema, modules);
export type T = ReturnType<typeof start>;

export async function person(t: T, name: string, timezone = "UTC") {
  const as = t.withIdentity({ subject: `uid-${name}`, name: `${name} Test`, email: `${name.toLowerCase()}@example.com`, emailVerified: true });
  const id = await as.mutation(api.account.signIn, { timezone });
  return { as, id, name };
}
export type Person = Awaited<ReturnType<typeof person>>;

export const goalFields = { name: "read for 15 minutes", days: [0, 2, 4], time: "20:30", small: "two pages", picture: "read" };
export const makeGoal = (who: Person, extra: Partial<typeof goalFields> = {}) => who.as.mutation(api.myGoals.create, { ...goalFields, ...extra });

/** Two people joined the way real people are: an invite, a yes, and a confirmation. */
export async function join(sender: Person, receiver: Person, goalId: Awaited<ReturnType<typeof makeGoal>>, as: "cheered" | "together" = "cheered") {
  const token = await sender.as.mutation(api.invites.create, { goalId, ask: as, caption: "Will you cheer me on?" });
  await receiver.as.mutation(api.invites.accept, { token, as });
  const today = await sender.as.query(api.today.get, { today: TODAY });
  await sender.as.mutation(api.invites.decide, { inviteId: today!.requests[0].inviteId, yes: true });
}
