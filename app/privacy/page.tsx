import { captchaSiteKey } from "@/lib/auth/captcha";

export const metadata = { title: "Privacy - Learnmaxxing" };

export default function Privacy() {
  return (
    <main className="mx-auto max-w-xl p-6">
      <article className="rounded-2xl bg-white p-6 text-ink">
        <h1 className="font-display text-3xl font-black">Privacy</h1>
        <h2 className="mt-6 text-xl font-extrabold">What we store</h2>
        <ul className="mt-2 list-disc pl-5">
          <li>Your email, if you host.</li>
          <li>A cookie that keeps you signed in, also as a guest.</li>
          <li>Your nickname and character.</li>
          <li>Topics and question sets you create.</li>
          <li>Uploaded documents, only until they&apos;re processed. Then they&apos;re deleted. We keep the file&apos;s name, your settings and how the import went.</li>
          <li>Game results, answers and how fast they were, kept so rankings and reviews stay viewable.</li>
        </ul>
        <p className="mt-2">Everyone in a game sees your nickname, character, score, speed, and which questions you got right. Our database and uploads are at Supabase, and the website runs on Vercel.</p>
        <h2 className="mt-6 text-xl font-extrabold">AI processing</h2>
        <p className="mt-2">Documents you import are sent to Anthropic&apos;s Claude API to draft questions, with the topic&apos;s name and your instructions. Don&apos;t import anything private or secret.</p>
        {captchaSiteKey() && (
          <>
            <h2 className="mt-6 text-xl font-extrabold">Bot check</h2>
            <p className="mt-2">When you sign in or join as a guest, Cloudflare Turnstile checks that you&apos;re not a bot. Cloudflare gets your IP address and details about your browser for that.</p>
          </>
        )}
        <h2 className="mt-6 text-xl font-extrabold">Deletion</h2>
        <p className="mt-2">Ask the site owner to delete your account. Your email, private topics and sets, and import history are deleted. Games you played stay for the other players, with your nickname, character and answers.</p>
      </article>
    </main>
  );
}
