import { hostRoute } from "@/lib/api/host-route";
import { reorderQuestions } from "@/lib/content/questions";

export const POST = hostRoute<RouteContext<"/api/sets/[id]/questions/order">>(async (host, body, { params }) => {
  await reorderQuestions(host, (await params).id, body);
  return new Response(null, { status: 204 });
});
