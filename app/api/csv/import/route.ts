import { hostRoute } from "@/lib/api/host-route";
import { importCsv } from "@/lib/content/csv-import";

export const POST = hostRoute(async (host, body) => Response.json({ setId: await importCsv(host, body) }, { status: 201 }));
