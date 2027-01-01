import { userRoute } from "@/lib/api/host-route";
import { joinGame } from "@/lib/game/join";

export const POST = userRoute<RouteContext<"/api/games/[code]/join">>(async (user, body, { params }) => {
  const { player, isNew } = await joinGame(user, (await params).code, body);
  return Response.json({ player }, { status: isNew ? 201 : 200 });
});
