export type ApiResult<T> = { data: T; error?: undefined } | { data?: undefined; error: string; field?: string; details?: string[] };

const OFFLINE = "Could not reach the server. Check your connection and try again.";

/** Calls one of our JSON routes. Never throws: failures come back as a message to show. */
export async function callApi<T>(method: "GET" | "POST" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const json = res.status === 204 ? null : await res.json();
    return res.ok ? { data: json as T } : { error: json.error ?? OFFLINE, field: json.field, details: json.details };
  } catch {
    return { error: OFFLINE };
  }
}
