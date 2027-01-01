import { hostRoute } from "@/lib/api/host-route";
import { createSet } from "@/lib/content/sets";

export const POST = hostRoute(async (host, body) => Response.json({ set: await createSet(host, body) }, { status: 201 }));
