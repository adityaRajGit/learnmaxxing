import { userRoute } from "@/lib/api/host-route";
import { removePlayer } from "@/lib/game/lobby";

export const DELETE = userRoute<RouteContext<"/api/games/[code]/players/[playerId]">>(async (user, _body, { params }) => {
  const { code, playerId } = await params;
  await removePlayer(user, code, playerId);
  return new Response(null, { status: 204 });
});
