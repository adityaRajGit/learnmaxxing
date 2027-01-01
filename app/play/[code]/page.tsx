import Link from "next/link";
import { Avatar } from "@/components/avatar/Avatar";
import { readProfile } from "@/lib/avatar/profile";
import { findGame, findPlayer, isJoinable } from "@/lib/game/find";
import { createClient } from "@/lib/supabase/server";
import GameScreen from "./GameScreen";
import JoinForm from "./JoinForm";

export const metadata = { title: "Game - Learnmaxxing" };

export default async function PlayPage({ params }: PageProps<"/play/[code]">) {
  const game = await findGame((await params).code);
  if (!game) {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-6 p-6 pt-16 text-center">
        <h1 className="text-3xl font-black">Game not found.</h1>
        <Link href="/" className="font-bold underline">Try another code</Link>
      </main>
    );
  }
  const { data: { user } } = await (await createClient()).auth.getUser();
  const player = user ? await findPlayer(game.id, user.id) : null;
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6 text-center">
      <h1 className="text-xl font-bold">Game code <span className="block text-5xl font-black tracking-widest">{game.code}</span></h1>
      <div className="rounded-2xl bg-white p-6 text-ink">
        {player ? (
          <div className="flex flex-col gap-4">
            <p className="flex items-center justify-center gap-2 font-bold">
              <Avatar code={player.avatar} label={`${player.nickname}'s character`} size={40} />
              <span className="min-w-0 wrap-anywhere">You&apos;re in, {player.nickname}.</span>
            </p>
            <GameScreen code={game.code} playerId={player.id} />
          </div>
        ) : isJoinable(game) ? (
          <JoinForm code={game.code} signedIn={!!user} initial={readProfile(user)} />
        ) : (
          <p className="font-bold">This game is finishing. Wait for the next round.</p>
        )}
      </div>
    </main>
  );
}
