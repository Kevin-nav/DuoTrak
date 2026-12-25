// DuoTrak's helper: opens the app without internet, and shows reminders.
// Pages hold no personal data (that lives in the app itself), so keeping a copy of them is safe.
const PAGES = "duotrak-pages-1", FILES = "duotrak-files-1", SHELL = "/today";
const MAIN_PAGES = [SHELL, "/goals", "/partner", "/you"];
const KEPT_FILES = 150;

/** Keeps the main pages and everything they need, so each tab opens offline even if it was never visited. */
async function keepMainPages() {
  const pages = await caches.open(PAGES), files = await caches.open(FILES);
  await Promise.all(MAIN_PAGES.map(async (path) => {
    const answer = await fetch(path);
    if (!answer.ok || answer.redirected) return;
    await pages.put(path, answer.clone());
    const needed = new Set((await answer.text()).match(/\/_next\/static\/[\w./~%()[\]-]+\.(?:js|css|woff2)/g) ?? []);
    await Promise.all([...needed].map(async (file) => { if (!(await files.match(file))) await files.add(file); }));
  }));
}

self.addEventListener("install", (event) => event.waitUntil(keepMainPages().catch(() => {}).then(() => self.skipWaiting())));
self.addEventListener("activate", (event) => event.waitUntil(caches.keys().then((names) => Promise.all(names.filter((name) => name !== PAGES && name !== FILES).map((name) => caches.delete(name)))).then(() => self.clients.claim())));

async function page(request) {
  const cache = await caches.open(PAGES);
  try {
    const answer = await fetch(request, { signal: AbortSignal.timeout(6000) });
    if (answer.ok && !answer.redirected) await cache.put(request, answer.clone());
    return answer;
  } catch {
    const kept = await cache.match(request, { ignoreSearch: true, ignoreVary: true });
    if (kept) return kept;
    // Today always works offline, so a page that was never opened leads there and not to a browser error.
    return new URL(request.url).pathname === SHELL ? Response.error() : Response.redirect(SHELL);
  }
}
async function file(request) {
  const cache = await caches.open(FILES), kept = await cache.match(request);
  if (kept) return kept;
  const answer = await fetch(request);
  if (answer.ok) {
    await cache.put(request, answer.clone());
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - KEPT_FILES)).map((key) => cache.delete(key)));
  }
  return answer;
}
self.addEventListener("fetch", (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // Invite pages change when an invite is used or cancelled, so they always come from the internet.
  if (request.mode === "navigate" && !url.pathname.startsWith("/invite/")) event.respondWith(page(request));
  else if (url.pathname.startsWith("/_next/static/")) event.respondWith(file(request));
});

self.addEventListener("push", (event) => {
  let note = {};
  try { note = event.data?.json() ?? {}; } catch { /* show the plain one */ }
  event.waitUntil(self.registration.showNotification(note.title || "DuoTrak", { body: note.body || "", icon: "/icon-192.png", badge: "/badge.png", data: { url: note.url || SHELL }, tag: note.title }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const wanted = new URL(event.notification.data?.url || SHELL, self.location.origin);
  const target = wanted.origin === self.location.origin ? wanted.href : new URL(SHELL, self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
    const open = windows[0];
    if (!open) return self.clients.openWindow(target);
    await open.focus();
    return open.navigate(target).catch(() => self.clients.openWindow(target));
  }));
});
