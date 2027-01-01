import { userRoute } from "@/lib/api/host-route";
import { updateSettings } from "@/lib/game/lobby";

export const PATCH = userRoute<RouteContext<"/api/games/[code]">>(async (user, body, { params }) => {
  await updateSettings(user, (await params).code, body);
  return new Response(null, { status: 204 });
});
