import { userRoute } from "@/lib/api/host-route";
import { startGame } from "@/lib/game/phases";

export const POST = userRoute<RouteContext<"/api/games/[code]/start">>(async (user, _body, { params }) => {
  await startGame(user, (await params).code);
  return new Response(null, { status: 204 });
});
