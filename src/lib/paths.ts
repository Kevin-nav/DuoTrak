/** Only ever sends people to a page inside DuoTrak, whatever the link says. */
export function safePath(path: string | null | undefined, fallback = "/today") {
  if (!path || !path.startsWith("/") || /[\\\u0000-\u001f]/.test(path)) return fallback;
  const url = new URL(path, "https://duotrak.invalid");
  return url.origin === "https://duotrak.invalid" && !url.pathname.startsWith("//") && url.pathname !== "/login" ? `${url.pathname}${url.search}` : fallback;
}
