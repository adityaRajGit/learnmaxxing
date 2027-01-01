import { userRoute } from "@/lib/api/host-route";
import { advanceGame } from "@/lib/game/phases";

export const POST = userRoute<RouteContext<"/api/games/[code]/advance">>(async (user, body, { params }) =>
  Response.json({ advanced: await advanceGame(user, (await params).code, body) }));
