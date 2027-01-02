import { SplitPage } from "@/components/ui/SplitPage";

// GET must not verify: mail scanners prefetch links and would burn the one-time token.
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; type?: string; next?: string }>;
}) {
  const { token_hash = "", type = "", next = "" } = await searchParams;
  return (
    <SplitPage title="Almost there">
      <form action="/auth/confirm/verify" method="post" className="flex flex-col gap-4">
        <input type="hidden" name="token_hash" value={token_hash} />
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="next" value={next} />
        <p>One more press and you&apos;re in.</p>
        <button type="submit" className="btn bg-accent">Continue signing in</button>
      </form>
    </SplitPage>
  );
}
