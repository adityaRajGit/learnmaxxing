import { hostRoute } from "@/lib/api/host-route";
import { deleteSet, updateSet } from "@/lib/content/sets";

type Context = RouteContext<"/api/sets/[id]">;

export const PATCH = hostRoute<Context>(async (host, body, { params }) =>
  Response.json({ set: await updateSet(host, (await params).id, body) }));

export const DELETE = hostRoute<Context>(async (host, _body, { params }) => {
  await deleteSet(host, (await params).id);
  return new Response(null, { status: 204 });
});
