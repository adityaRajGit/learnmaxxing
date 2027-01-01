"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText } from "@phosphor-icons/react/dist/ssr";
import { RunMessage } from "@/components/import/RunMessage";
import { useRun } from "@/components/import/useRun";
import type { ImportRun } from "@/lib/import/rules";
import { LocalDate } from "./LocalDate";

function Item({ initial }: { initial: ImportRun }) {
  const router = useRouter();
  const [run] = useRun(initial, () => router.refresh()); // for the topics and the number of imports left
  if (!run) return null;
  return (
    <li className="flex items-start gap-3 py-3">
      <FileText weight="fill" size={28} aria-hidden className="shrink-0" />
      <div className="min-w-0 flex-1 text-sm wrap-anywhere">
        <p className="text-base font-bold">{run.filename}</p>
        <p>
          <LocalDate iso={run.createdAt} />
          {run.set && <> · Set: <Link href={`/sets/${run.set.id}${run.status === "done" ? "?show=drafts" : ""}`} className="font-bold underline">{run.set.name}</Link></>}
          {run.status === "done" && !run.set && " · Set deleted"}
        </p>
        <p role="status"><RunMessage run={run} /></p>
      </div>
    </li>
  );
}

export function RecentImports({ runs }: { runs: ImportRun[] }) {
  if (runs.length === 0) return null;
  return (
    <section aria-labelledby="recent-imports" className="rounded-2xl bg-white p-6 text-ink">
      <h2 id="recent-imports" className="text-xl font-black">Recent imports</h2>
      <ul className="mt-2 flex flex-col divide-y-2 divide-ink/10">
        {runs.map((run) => <Item key={`${run.id} ${run.status}`} initial={run} />)}
      </ul>
    </section>
  );
}
