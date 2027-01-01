import { hostRoute } from "@/lib/api/host-route";
import { createGame } from "@/lib/game/create";

export const POST = hostRoute(async (host, body) => Response.json({ code: await createGame(host, body) }, { status: 201 }));
