import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { Logo } from "@/components/ui/Logo";
import { Sticker } from "@/components/ui/Sticker";
import { isAdminUser } from "@/lib/auth/roles";
import { readProfile } from "@/lib/avatar/profile";

const link = "flex min-h-11 cursor-pointer items-center font-bold decoration-4 underline-offset-6 hover:underline aria-[current=page]:underline";

/** Header for every host page. `user` comes from requireHost(). */
export function HostHeader({ user, current }: { user: User; current?: "dashboard" | "profile" }) {
  const { avatar, nickname } = readProfile(user);
  return (
    <header className="flex flex-wrap items-center gap-x-8 gap-y-2">
      <Logo />
      <nav aria-label="Host" className="flex flex-wrap items-center gap-x-5 max-sm:order-last max-sm:w-full max-sm:justify-between sm:ml-auto sm:gap-x-7">
        <Link href="/dashboard" aria-current={current === "dashboard" ? "page" : undefined} className={link}>Dashboard</Link>
        <Link href="/profile" aria-current={current === "profile" ? "page" : undefined} className={link}>Edit character</Link>
        <form action="/auth/signout" method="post"><button type="submit" className={link}>Sign out</button></form>
      </nav>
      <div className="flex min-w-0 items-center gap-3">
        <Sticker code={avatar} label={`${nickname}'s character`} size={48} turn={1} />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-bold">
            <span className="wrap-anywhere">{nickname}</span>
            {isAdminUser(user) && <span className="tag bg-accent">Admin</span>}
          </p>
          <p className="text-sm wrap-anywhere">Signed in as {user.email}</p>
        </div>
      </div>
    </header>
  );
}
