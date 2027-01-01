import { hostRoute } from "@/lib/api/host-route";
import { createQuestion, listQuestions } from "@/lib/content/questions";

type Context = RouteContext<"/api/sets/[id]/questions">;

export const GET = hostRoute<Context>(async (host, _body, { params }) =>
  Response.json({ questions: await listQuestions(host, (await params).id) }));

export const POST = hostRoute<Context>(async (host, body, { params }) =>
  Response.json({ question: await createQuestion(host, (await params).id, body) }, { status: 201 }));
