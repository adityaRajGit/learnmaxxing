"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { isValidGameCode, normalizeGameCode } from "@/lib/game/code";

export function JoinCodeForm() {
  const router = useRouter();
  const [error, setError] = useState(false);
  return (
    <form
      className="card flex flex-col gap-3.5 p-4 [--lift:8px] sm:p-5 lg:flex-row lg:flex-wrap lg:items-center lg:gap-7 lg:p-7 lg:[--lift:10px]"
      onSubmit={(e) => {
        e.preventDefault();
        const code = normalizeGameCode(String(new FormData(e.currentTarget).get("code") ?? ""));
        if (isValidGameCode(code)) router.push(`/play/${code}`);
        else setError(true);
      }}
    >
      <label htmlFor="game-code" className="title text-3xl lg:text-4xl">Game code</label>
      <input
        id="game-code"
        name="code"
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        maxLength={8}
        placeholder="KQ7M2X"
        aria-invalid={error}
        onChange={() => setError(false)}
        className="field title h-16 bg-cream text-center text-4xl uppercase tracking-[.12em] placeholder:text-ink/60 lg:h-22 lg:w-auto lg:flex-1 lg:text-left lg:text-6xl"
      />
      <button type="submit" className="btn h-15 bg-accent text-2xl lg:h-22 lg:w-52 lg:text-3xl">Join</button>
      {error && <p role="alert" className="alert lg:w-full">That&apos;s not a valid game code.</p>}
    </form>
  );
}
