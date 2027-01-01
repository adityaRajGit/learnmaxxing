import { userRoute } from "@/lib/api/host-route";
import { loadPlayerState } from "@/lib/game/load-state";

export const GET = userRoute<RouteContext<"/api/games/[code]/state">>(async (user, _body, { params }) =>
  Response.json(await loadPlayerState((await params).code, user.id), { headers: { "Cache-Control": "no-store" } }));
