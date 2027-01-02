import { Avatar } from "@/components/avatar/Avatar";

const TURNS = [-7, 5, -3, 8, 6, -6, 4, -8];

/** A character as a sticker. Give neighbours a different `turn`. Without `size`, set the width with `className`. */
export function Sticker({ code, label = "", size, turn = 0, className = "" }: {
  code: string; label?: string; size?: number; turn?: number; className?: string;
}) {
  return (
    <span className={`sticker block shrink-0 *:block *:h-auto *:w-full ${className}`} style={{ width: size, rotate: `${TURNS[turn % TURNS.length]}deg` }}>
      <Avatar code={code} label={label} size={size} />
    </span>
  );
}
