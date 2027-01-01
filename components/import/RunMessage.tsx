import type { ImportRun } from "@/lib/import/rules";

const QUOTA = { refunded: "Import refunded.", counted: "Counted as an import.", unused: "No import used." };

/** How an import is going, in a sentence or two. */
export function RunMessage({ run: { status, error, requested, saved, quota } }: { run: ImportRun }) {
  if (status === "uploaded") return <>Uploading…</>;
  if (status === "generating") return <>Generating questions… This usually takes 15 to 60 seconds.</>;
  if (status === "failed") return <>{error} {QUOTA[quota]}</>;
  return <>{saved === requested ? `${saved} questions added as drafts.` : `${saved} of ${requested} questions passed checks and were added as drafts.`}</>;
}
