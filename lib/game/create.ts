import "server-only";
import { ApiError, requireId } from "@/lib/api/errors";
import type { HostContext, JsonBody } from "@/lib/api/host-route";
import { readProfile } from "@/lib/avatar/profile";
import { createAdminClient } from "@/lib/supabase/admin";
import { withFreshCode } from "./new-code";

/** Creates a lobby for a topic with the host as its first player. Returns the code to share. */
export async function createGame({ user }: HostContext, body: JsonBody): Promise<string> {
  const topicId = requireId(body.topicId, "Topic");
  const { avatar, nickname } = readProfile(user);
  const db = createAdminClient();
  try {
    return await withFreshCode((code) => db.rpc("create_game", {
      p_code: code, p_host_id: user.id, p_topic_id: topicId, p_nickname: nickname || "Host", p_avatar: avatar,
    }));
  } catch (e) {
    const reason = (e as { message?: string }).message;
    if (reason === "topic_not_found") throw new ApiError(404, "Topic not found.");
    if (reason === "no_playable_questions") throw new ApiError(409, "No playable questions in this topic.");
    throw e;
  }
}
