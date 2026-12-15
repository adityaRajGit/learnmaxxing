import { requireHost } from "@/lib/auth/roles";

export default async function Dashboard() {
  const user = await requireHost();
  return (
    <main className="mx-auto max-w-xl p-6">
      <p>Signed in as {user.email}</p>
      <form action="/auth/signout" method="post" className="mt-4">
        <button type="submit" className="rounded-lg bg-accent px-4 py-2 font-display text-ink">Sign out</button>
      </form>
    </main>
  );
}
