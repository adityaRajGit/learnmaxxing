import { JoinCodeForm } from "@/components/JoinCodeForm";
import { Logo } from "@/components/ui/Logo";
import { readProfile } from "@/lib/avatar/profile";
import { findGame, findPlayer, isJoinable } from "@/lib/game/find";
import { createClient } from "@/lib/supabase/server";
import Framed from "./Framed";
import GameScreen from "./GameScreen";
import JoinForm from "./JoinForm";

export const metadata = { title: "Game - Learnmaxxing" };

export default async function PlayPage({ params }: PageProps<"/play/[code]">) {
  const game = await findGame((await params).code);
  if (!game) {
    return (
      <main className="page flex flex-col gap-6 lg:gap-10">
        <Logo />
        <h1 className="title text-5xl lg:text-7xl">Game not found.</h1>
        <p className="text-lg">Check the code with the host and try again.</p>
        <JoinCodeForm />
      </main>
    );
  }
  const { data: { user } } = await (await createClient()).auth.getUser();
  const player = user ? await findPlayer(game.id, user.id) : null;
  return (
    <main className="page flex max-w-[112rem] flex-col gap-4 lg:gap-3.5 lg:py-4">
      {player ? <GameScreen key={player.id} code={game.code} playerId={player.id} /> : (
        <Framed code={game.code}>
          {isJoinable(game)
            ? <JoinForm code={game.code} signedIn={!!user} initial={readProfile(user)} />
            : <p className="font-bold">This game is finishing. Wait for the next round.</p>}
        </Framed>
      )}
    </main>
  );
}
