import { HostHeader } from "@/components/HostHeader";
import { pageHost } from "@/lib/api/host-route";
import { listTopics } from "@/lib/content/topics";
import NewSetForm from "./NewSetForm";

export const metadata = { title: "New set - Learnmaxxing" };

export default async function NewSetPage() {
  const host = await pageHost();
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-6">
      <HostHeader user={host.user} />
      <div className="rounded-2xl bg-white p-6 text-ink">
        <h1 className="mb-4 font-display text-2xl font-black">New set</h1>
        <NewSetForm initialTopics={await listTopics(host)} isAdmin={host.isAdmin} />
      </div>
    </main>
  );
}
