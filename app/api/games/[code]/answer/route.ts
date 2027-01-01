import { userRoute } from "@/lib/api/host-route";
import { submitAnswer } from "@/lib/game/answer";

// Says only that the answer is locked in, never whether it was right.
export const POST = userRoute<RouteContext<"/api/games/[code]/answer">>(async (user, body, { params }) =>
  Response.json({ choice_index: await submitAnswer(user, (await params).code, body) }));
