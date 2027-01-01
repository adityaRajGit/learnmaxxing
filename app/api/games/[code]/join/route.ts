import { userRoute } from "@/lib/api/host-route";
import { announce } from "@/lib/game/announce";
import { normalizeGameCode } from "@/lib/game/code";
import { joinGame } from "@/lib/game/join";

export const POST = userRoute<RouteContext<"/api/games/[code]/join">>(async (user, body, { params }) => {
  const code = normalizeGameCode((await params).code);
  const { player, isNew } = await joinGame(user, code, body);
  if (isNew) announce(code, "state", {});
  return Response.json({ player }, { status: isNew ? 201 : 200 });
});
