import Link from "next/link";
import { Avatar } from "@/components/avatar/Avatar";
import { findGame, findPlayer } from "@/lib/game/find";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Game - Learnmaxxing" };

// Issue #13 adds joining and #17 the lobby.
export default async function PlayPage({ params }: PageProps<"/play/[code]">) {
  const game = await findGame((await params).code);
  const { data: { user } } = await (await createClient()).auth.getUser();
  const player = game && user ? await findPlayer(game.id, user.id) : null;
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6 pt-16 text-center">
      {game ? (
        <>
          <h1 className="text-xl font-bold">Game code <span className="block text-5xl font-black tracking-widest">{game.code}</span></h1>
          <div className="rounded-2xl bg-white p-6 text-ink">
            {player ? (
              <p className="flex items-center justify-center gap-2 font-bold">
                <Avatar code={player.avatar} label={`${player.nickname}'s character`} size={40} /> You&apos;re in, {player.nickname}.
              </p>
            ) : <p className="font-bold">Joining isn&apos;t ready yet.</p>}
          </div>
        </>
      ) : (
        <>
          <h1 className="text-3xl font-black">Game not found.</h1>
          <Link href="/" className="font-bold underline">Try another code</Link>
        </>
      )}
    </main>
  );
}
