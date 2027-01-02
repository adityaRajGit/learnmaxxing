"use client";

import { DiceFive } from "@phosphor-icons/react";
import { Sticker } from "@/components/ui/Sticker";
import { AVATAR_FACES, AVATAR_HATS, FALLBACK_AVATAR, formatAvatarCode, parseAvatarCode, randomAvatarCode } from "@/lib/avatar/code";
import { Avatar } from "./Avatar";

type Part = "colour" | "face" | "hat";
const GROUPS: { part: Part; title: string; names: readonly string[] }[] = [
  { part: "colour", title: "Colour", names: ["1", "2", "3", "4", "5", "6", "7", "8"] },
  { part: "face", title: "Face", names: AVATAR_FACES },
  { part: "hat", title: "Hat", names: AVATAR_HATS },
];

/** `children` is the rest of the form. With `optionsLast` it comes before the options on a phone, so nobody has to scroll past them. */
export function AvatarPicker({ value, onChange, random, optionsLast = false, children }: {
  value: string; onChange: (code: string) => void; random?: () => number; optionsLast?: boolean; children?: React.ReactNode;
}) {
  const cur = parseAvatarCode(value) ?? parseAvatarCode(FALLBACK_AVATAR)!;
  const set = (part: Part, i: number) => onChange(formatAvatarCode({ ...cur, [part]: i }));

  function onKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, part: Part, i: number) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (i + step + 8) % 8;
    set(part, next);
    (e.currentTarget.parentElement!.children[next] as HTMLElement).focus();
  }

  return (
    <div className="@container">
      <div className="grid items-start gap-5 @xl:grid-cols-[11rem_minmax(0,1fr)] @xl:gap-x-8">
        <div className="flex items-center justify-center gap-5 @xl:flex-col">
          <div className="card flex w-28 items-center justify-center bg-accent p-3 @xl:w-full">
            {/* The key starts the animation again after each change. */}
            <div key={value} className="w-full motion-safe:animate-tick"><Sticker code={formatAvatarCode(cur)} label="Your character" className="w-full" /></div>
          </div>
          <button type="button" onClick={() => onChange(randomAvatarCode(random))} className="btn">
            <DiceFive weight="fill" size={24} aria-hidden /> Random
          </button>
        </div>
        <div className={`flex min-w-0 flex-col gap-4 ${optionsLast ? "@max-xl:order-last" : ""}`}>
          {GROUPS.map(({ part, title, names }) => (
            <div key={part}>
              <p aria-hidden className="mb-1 font-bold">{title}</p>
              <div role="radiogroup" aria-label={title} className="grid grid-cols-4 gap-1.5 @lg:grid-cols-8">
                {names.map((name, i) => (
                  <button
                    key={i}
                    type="button"
                    role="radio"
                    aria-checked={cur[part] === i}
                    aria-label={`${title}: ${name}`}
                    tabIndex={cur[part] === i ? 0 : -1}
                    onClick={() => set(part, i)}
                    onKeyDown={(e) => onKeyDown(e, part, i)}
                    className="flex min-h-13 cursor-pointer items-center justify-center rounded-xl border-3 border-transparent hover:bg-mute aria-checked:border-ink aria-checked:bg-accent"
                  >
                    <Avatar code={formatAvatarCode({ ...cur, [part]: i })} label="" size={44} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        {children && <div className="flex min-w-0 flex-col gap-5 @xl:col-span-2">{children}</div>}
      </div>
    </div>
  );
}
