import { hostRoute } from "@/lib/api/host-route";
import { setQuestionsStatus } from "@/lib/content/questions";

export const POST = hostRoute<RouteContext<"/api/sets/[id]/questions/status">>(async (host, body, { params }) =>
  Response.json({ updated: await setQuestionsStatus(host, (await params).id, body) }));
