import { hostRoute } from "@/lib/api/host-route";
import { previewCsv } from "@/lib/content/csv-import";

export const POST = hostRoute(async (_host, body) => Response.json(previewCsv(body)));
