import { hostRoute } from "@/lib/api/host-route";
import { createTopic } from "@/lib/content/topics";

export const POST = hostRoute(async (host, body) => Response.json({ topic: await createTopic(host, body) }, { status: 201 }));
