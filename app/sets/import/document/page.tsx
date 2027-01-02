import { HostHeader } from "@/components/HostHeader";
import { SplitPage } from "@/components/ui/SplitPage";
import { pageHost } from "@/lib/api/host-route";
import { listTopics } from "@/lib/content/topics";
import { importsLeft } from "@/lib/import/runs";
import { DocumentForm } from "./DocumentForm";

export const metadata = { title: "Import document - Learnmaxxing" };

export default async function ImportDocumentPage() {
  const host = await pageHost();
  const [topics, left] = await Promise.all([listTopics(host), importsLeft(host)]);
  return (
    <SplitPage
      header={<HostHeader user={host.user} />}
      title="Import document"
      intro={<p>AI reads your notes and writes questions about them. They start as drafts, because AI can be wrong. Check them before you publish them.</p>}
    >
      <DocumentForm initialTopics={topics} isAdmin={host.isAdmin} left={left} />
    </SplitPage>
  );
}
