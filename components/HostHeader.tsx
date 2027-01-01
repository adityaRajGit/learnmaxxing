import Link from "next/link";
import { House, PencilSimple, SignOut } from "@phosphor-icons/react/dist/ssr";
import type { User } from "@supabase/supabase-js";
import { Avatar } from "@/components/avatar/Avatar";
import { isAdminUser } from "@/lib/auth/roles";
import { readProfile } from "@/lib/avatar/profile";

const link = "inline-flex items-center gap-1 rounded-lg bg-white px-4 py-2 font-bold text-ink aria-[current=page]:underline";

/** Header for every host page. `user` comes from requireHost(). */
export function HostHeader({ user, current }: { user: User; current?: "dashboard" | "profile" }) {
  const { avatar, nickname } = readProfile(user);
  return (
    <header className="flex flex-wrap items-center gap-3">
      <Avatar code={avatar} label={`${nickname}'s character`} size={40} />
      <div className="mr-auto min-w-0">
        <p className="font-black">
          {nickname}
          {isAdminUser(user) && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-sm text-ink">Admin</span>}
        </p>
        <p className="text-sm break-words">Signed in as {user.email}</p>
      </div>
      <nav aria-label="Host" className="flex flex-wrap items-center gap-3">
        <Link href="/dashboard" aria-current={current === "dashboard" ? "page" : undefined} className={link}>
          <House weight="fill" aria-hidden /> Dashboard
        </Link>
        <Link href="/profile" aria-current={current === "profile" ? "page" : undefined} className={link}>
          <PencilSimple weight="fill" aria-hidden /> Edit character
        </Link>
        <form action="/auth/signout" method="post">
          <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-accent px-4 py-2 font-black text-ink">
            <SignOut weight="fill" aria-hidden /> Sign out
          </button>
        </form>
      </nav>
    </header>
  );
}
