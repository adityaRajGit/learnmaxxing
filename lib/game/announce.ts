import "server-only";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { gameChannel, type GameMessages } from "./messages";

/** Tells everyone in a game that something happened. Call it after a successful write. It never fails the request. */
export function announce<E extends keyof GameMessages>(code: string, event: E, payload: GameMessages[E]) {
  after(async () => {
    try {
      await createAdminClient().channel(gameChannel(code)).httpSend(event, payload, { timeout: 3000 });
    } catch (e) {
      console.error(`Could not announce "${event}"`, e);
    }
  });
}
