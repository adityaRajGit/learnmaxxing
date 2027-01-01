import { HostHeader } from "@/components/HostHeader";
import { pageHost } from "@/lib/api/host-route";
import { listTopics } from "@/lib/content/topics";
import { importsLeft } from "@/lib/import/runs";
import { DocumentForm } from "./DocumentForm";

export const metadata = { title: "Import document - Learnmaxxing" };

export default async function ImportDocumentPage() {
  const host = await pageHost();
  const [topics, left] = await Promise.all([listTopics(host), importsLeft(host)]);
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-6">
      <HostHeader user={host.user} />
      <div className="flex flex-col gap-4 rounded-2xl bg-white p-6 text-ink">
        <h1 className="font-display text-2xl font-black">Import document</h1>
        <p>AI reads your notes and writes questions about them. They start as drafts, because AI can be wrong. Check them before you publish them.</p>
        <DocumentForm initialTopics={topics} isAdmin={host.isAdmin} left={left} />
      </div>
    </main>
  );
}
