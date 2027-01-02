import Link from "next/link";
import { JoinCodeForm } from "@/components/JoinCodeForm";
import { Logo } from "@/components/ui/Logo";
import { Sticker } from "@/components/ui/Sticker";

const CROWD = [
  { code: "0-0-1", width: "w-[26%] lg:w-38" },
  { code: "4-1-2", width: "w-[21%] lg:w-29" },
  { code: "3-4-4", width: "w-[17%] lg:w-24 max-lg:order-last" },
  { code: "1-2-0", width: "w-[24%] lg:w-33" },
  { code: "6-6-5", width: "w-27 max-lg:hidden" },
];

export default function Home() {
  return (
    <main className="page flex flex-col gap-4 max-lg:pb-2 sm:gap-6 lg:gap-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Logo />
        <Link href="/login" className="btn max-sm:btn-sm">Sign in to host</Link>
      </header>
      <div className="flex flex-1 flex-col justify-evenly gap-4 sm:gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-10">
        <h1 className="title text-[clamp(2.75rem,min(16.5vw,8.2svh),7rem)]/[.94] lg:text-[clamp(4.5rem,8.2vw,7.5rem)]/[.94]">
          Study together.<br />Win together.
        </h1>
        <div aria-hidden className="flex items-center justify-between lg:max-w-sm lg:flex-wrap lg:justify-center lg:gap-x-4 lg:gap-y-2">
          {CROWD.map(({ code, width }, i) => <Sticker key={code} code={code} turn={i} className={width} />)}
        </div>
      </div>
      <JoinCodeForm />
    </main>
  );
}
