import { HostHeader } from "@/components/HostHeader";
import { SplitPage } from "@/components/ui/SplitPage";
import { pageHost } from "@/lib/api/host-route";
import { listTopics } from "@/lib/content/topics";
import NewSetForm from "./NewSetForm";

export const metadata = { title: "New set - Learnmaxxing" };

export default async function NewSetPage() {
  const host = await pageHost();
  return (
    <SplitPage header={<HostHeader user={host.user} />} title="New set" intro={<p>Pick a topic and a name. You add the questions next.</p>}>
      <NewSetForm initialTopics={await listTopics(host)} isAdmin={host.isAdmin} />
    </SplitPage>
  );
}
