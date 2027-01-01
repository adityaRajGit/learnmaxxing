import { userRoute } from "@/lib/api/host-route";
import { updatePlayer } from "@/lib/game/lobby";

export const PATCH = userRoute<RouteContext<"/api/games/[code]/players/me">>(async (user, body, { params }) => {
  await updatePlayer(user, (await params).code, body);
  return new Response(null, { status: 204 });
});
