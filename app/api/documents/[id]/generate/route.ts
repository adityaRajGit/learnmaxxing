import { after } from "next/server";
import { hostRoute } from "@/lib/api/host-route";
import { generate } from "@/lib/import/generate";
import { startRun } from "@/lib/import/runs";

/** Seconds. The work goes on after the response and takes up to 2.5 minutes. */
export const maxDuration = 200;

export const POST = hostRoute<RouteContext<"/api/documents/[id]/generate">>(async (host, _body, { params }) => {
  const run = await startRun(host, (await params).id);
  after(() => generate(run.id, host.isAdmin));
  return Response.json({ run }, { status: 202 });
});
