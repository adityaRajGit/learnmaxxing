import { hostRoute } from "@/lib/api/host-route";
import { deleteTopic, updateTopic } from "@/lib/content/topics";

type Context = RouteContext<"/api/topics/[id]">;

export const PATCH = hostRoute<Context>(async (host, body, { params }) =>
  Response.json({ topic: await updateTopic(host, (await params).id, body) }));

export const DELETE = hostRoute<Context>(async (host, _body, { params }) => {
  await deleteTopic(host, (await params).id);
  return new Response(null, { status: 204 });
});
