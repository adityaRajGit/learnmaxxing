import { userRoute } from "@/lib/api/host-route";
import { playAgain } from "@/lib/game/play-again";

export const POST = userRoute<RouteContext<"/api/games/[code]/play-again">>(async (user, _body, { params }) =>
  Response.json({ code: await playAgain(user, (await params).code) }, { status: 201 }));
