import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { ApiError } from "@/lib/api/errors";
import { isAdminUser, isHostUser, requireHost } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

/** Who is calling. `db` is the caller's own session, so Row Level Security applies to it. */
export type HostContext = { user: User; isAdmin: boolean; db: SupabaseClient };
export type JsonBody = Record<string, unknown>;

/** The same context for a host page. Guests and visitors are sent to /login. */
export async function pageHost(): Promise<HostContext> {
  const user = await requireHost();
  return { user, isAdmin: isAdminUser(user), db: await createClient() };
}

async function readBody(request: Request): Promise<JsonBody> {
  if (request.method === "GET" || request.method === "DELETE") return {};
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new ApiError(400, "Send a JSON object.");
  return body as JsonBody;
}

/** Wraps a host API route: 401 for guests and visitors, ApiError to JSON, anything else to 500. */
export function hostRoute<C = unknown>(handler: (host: HostContext, body: JsonBody, context: C) => Promise<Response>) {
  return async (request: Request, context: C): Promise<Response> => {
    try {
      const db = await createClient();
      const { data: { user } } = await db.auth.getUser();
      if (!user || !isHostUser(user)) throw new ApiError(401, "Sign in to do that.");
      return await handler({ user, isAdmin: isAdminUser(user), db }, await readBody(request), context);
    } catch (e) {
      if (e instanceof ApiError) return Response.json({ error: e.message, field: e.field, details: e.details }, { status: e.status });
      console.error(e);
      return Response.json({ error: "Something went wrong. Try again." }, { status: 500 });
    }
  };
}
