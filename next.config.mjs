const NEEDED = ["NEXT_PUBLIC_CONVEX_URL", "NEXT_PUBLIC_FIREBASE_API_KEY", "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", "NEXT_PUBLIC_FIREBASE_PROJECT_ID", "NEXT_PUBLIC_FIREBASE_APP_ID"];
const missing = NEEDED.filter((name) => !process.env[name]);
if (missing.length && process.env.NODE_ENV !== "test") throw new Error(`Missing settings: ${missing.join(", ")}. See .env.example.`);

const HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  // Invite links are secrets, so other sites never learn which page someone came from.
  { key: "Referrer-Policy", value: "strict-origin" },
  { key: "Permissions-Policy", value: "geolocation=(), microphone=()" },
];
/** Addresses from before the rebuild, so old links and bookmarks still land somewhere sensible. */
const MOVED = {
  "/dashboard": "/today", "/signup": "/login", "/forgot-password": "/login", "/password-reset": "/login", "/onboarding/:path*": "/today", "/pending-acceptance": "/partner", "/progress": "/recap",
  "/profile": "/you", "/journal/:path*": "/you/notes", "/notifications": "/today", "/partner/chat": "/partner", "/invite-partner/:path*": "/partner", "/goals/new-ai": "/goals/bigger", "/goals/:goalId/edit": "/goals/:goalId", "/logout": "/you",
};

/** @type {import("next").NextConfig} */
const config = {
  output: "standalone",
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: HEADERS }],
  redirects: async () => [
    { source: "/invite-acceptance", has: [{ type: "query", key: "token", value: "(?<token>[A-Za-z0-9_-]+)" }], destination: "/invite/:token", permanent: false },
    ...Object.entries(MOVED).map(([source, destination]) => ({ source, destination, permanent: false })),
  ],
};
export default config;
