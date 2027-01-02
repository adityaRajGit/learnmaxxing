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
    <li className="card flex items-start gap-3 px-4 py-3 [--lift:4px]">
      <FileText weight="fill" size={28} aria-hidden className="shrink-0" />
      <div className="min-w-0 flex-1 text-sm wrap-anywhere">
        <p className="text-base font-bold">{run.filename}</p>
        <p>
          <LocalDate iso={run.createdAt} />
          {run.set && <> · Set: <Link href={`/sets/${run.set.id}${run.status === "done" ? "?show=drafts" : ""}`} className="link">{run.set.name}</Link></>}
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
    <section aria-labelledby="recent-imports">
      <h2 id="recent-imports" className="title text-3xl">Recent imports</h2>
      <ul className="mt-4 flex flex-col gap-4">
        {runs.map((run) => <Item key={`${run.id} ${run.status}`} initial={run} />)}
      </ul>
    </section>
  );
}
