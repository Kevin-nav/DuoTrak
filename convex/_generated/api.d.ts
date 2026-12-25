/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as account from "../account.js";
import type * as ai from "../ai.js";
import type * as aiUsage from "../aiUsage.js";
import type * as budget from "../budget.js";
import type * as checkIns from "../checkIns.js";
import type * as crons from "../crons.js";
import type * as invites from "../invites.js";
import type * as lib_access from "../lib/access.js";
import type * as lib_goalView from "../lib/goalView.js";
import type * as lib_notify from "../lib/notify.js";
import type * as lib_partners from "../lib/partners.js";
import type * as migrate from "../migrate.js";
import type * as myGoals from "../myGoals.js";
import type * as notes from "../notes.js";
import type * as partner from "../partner.js";
import type * as push from "../push.js";
import type * as pushSend from "../pushSend.js";
import type * as today from "../today.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  account: typeof account;
  ai: typeof ai;
  aiUsage: typeof aiUsage;
  budget: typeof budget;
  checkIns: typeof checkIns;
  crons: typeof crons;
  invites: typeof invites;
  "lib/access": typeof lib_access;
  "lib/goalView": typeof lib_goalView;
  "lib/notify": typeof lib_notify;
  "lib/partners": typeof lib_partners;
  migrate: typeof migrate;
  myGoals: typeof myGoals;
  notes: typeof notes;
  partner: typeof partner;
  push: typeof push;
  pushSend: typeof pushSend;
  today: typeof today;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
