import { HostHeader } from "@/components/HostHeader";
import { pageHost } from "@/lib/api/host-route";
import { listTopics } from "@/lib/content/topics";
import ImportForm from "./ImportForm";

export const metadata = { title: "Import CSV - Learnmaxxing" };

export default async function ImportPage() {
  const host = await pageHost();
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-6">
      <HostHeader user={host.user} />
      <div className="flex flex-col gap-4 rounded-2xl bg-white p-6 text-ink">
        <h1 className="font-display text-2xl font-black">Import CSV</h1>
        <p>
          One question per row, up to 500.{" "}
          <a href="/questions-template.csv" download className="font-bold underline">Download the template</a>,
          fill it in with any spreadsheet app, and save it as CSV (UTF-8).
        </p>
        <ImportForm initialTopics={await listTopics(host)} isAdmin={host.isAdmin} />
      </div>
    </main>
  );
}
