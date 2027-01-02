import { HostHeader } from "@/components/HostHeader";
import { SplitPage } from "@/components/ui/SplitPage";
import { pageHost } from "@/lib/api/host-route";
import { listTopics } from "@/lib/content/topics";
import ImportForm from "./ImportForm";

export const metadata = { title: "Import CSV - Learnmaxxing" };

export default async function ImportPage() {
  const host = await pageHost();
  return (
    <SplitPage
      header={<HostHeader user={host.user} />}
      title="Import CSV"
      intro={
        <p>
          One question per row, up to 500.{" "}
          <a href="/questions-template.csv" download className="link">Download the template</a>,
          fill it in with any spreadsheet app, and save it as CSV (UTF-8).
        </p>
      }
    >
      <ImportForm initialTopics={await listTopics(host)} isAdmin={host.isAdmin} />
    </SplitPage>
  );
}
