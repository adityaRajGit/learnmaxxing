// Validate the parsed URL, not the raw string: the URL parser strips tabs/newlines and treats "\" as "/".
export function safeNextPath(next: string | null, origin: string): string {
  try {
    const u = new URL(next ?? "/dashboard", origin);
    if (u.origin === origin) return u.pathname + u.search + u.hash;
  } catch {}
  return "/dashboard";
}
