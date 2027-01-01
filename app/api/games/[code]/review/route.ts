import { userRoute } from "@/lib/api/host-route";
import { loadReview } from "@/lib/game/review";

export const GET = userRoute<RouteContext<"/api/games/[code]/review">>(async (user, _body, { params }) =>
  Response.json({ questions: await loadReview(user, (await params).code) }, { headers: { "Cache-Control": "no-store" } }));
