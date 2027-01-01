import { HostHeader } from "@/components/HostHeader";
import { requireHost } from "@/lib/auth/roles";

export default async function Dashboard() {
  const user = await requireHost();
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-6">
      <HostHeader user={user} current="dashboard" />
      <section className="rounded-2xl bg-white p-6 text-ink">
        <p className="font-bold">No topics yet.</p>
      </section>
    </main>
  );
}
