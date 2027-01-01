import { hostRoute } from "@/lib/api/host-route";
import { deleteQuestion, updateQuestion } from "@/lib/content/questions";

type Context = RouteContext<"/api/questions/[id]">;

export const PATCH = hostRoute<Context>(async (host, body, { params }) =>
  Response.json({ question: await updateQuestion(host, (await params).id, body) }));

export const DELETE = hostRoute<Context>(async (host, _body, { params }) => {
  await deleteQuestion(host, (await params).id);
  return new Response(null, { status: 204 });
});
