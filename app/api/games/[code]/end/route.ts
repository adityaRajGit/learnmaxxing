import { userRoute } from "@/lib/api/host-route";
import { endGame } from "@/lib/game/phases";

export const POST = userRoute<RouteContext<"/api/games/[code]/end">>(async (user, _body, { params }) => {
  await endGame(user, (await params).code);
  return new Response(null, { status: 204 });
});
