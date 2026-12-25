import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
crons.interval("goal reminders", { minutes: 5 }, internal.push.remind, {});
export default crons;
