import { redirect } from "next/navigation";
import { SplitPage } from "@/components/ui/SplitPage";
import { Sticker } from "@/components/ui/Sticker";
import { isHostUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import LoginForm from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (isHostUser(user)) redirect("/dashboard");
  return (
    <SplitPage title="Host sign in" intro={
        <>
          <p>Make question sets and start games. Players don&apos;t need an account.</p>
          <div aria-hidden className="mt-4 flex gap-5 max-lg:hidden">{["0-0-1", "1-2-0", "6-6-5"].map((code, i) => <Sticker key={code} code={code} turn={i} size={110} />)}</div>
        </>
      }>
      <LoginForm initialError={error === "link" ? "That sign-in link expired. Enter your email to get a new one." : undefined} />
    </SplitPage>
  );
}
