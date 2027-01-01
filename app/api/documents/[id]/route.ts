import { hostRoute } from "@/lib/api/host-route";
import { getRun } from "@/lib/import/runs";

export const GET = hostRoute<RouteContext<"/api/documents/[id]">>(async (host, _body, { params }) =>
  Response.json({ run: await getRun(host, (await params).id) }));
