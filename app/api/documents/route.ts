import { hostRoute } from "@/lib/api/host-route";
import { createRun } from "@/lib/import/runs";

export const POST = hostRoute(async (host, body) => Response.json(await createRun(host, body), { status: 201 }));
