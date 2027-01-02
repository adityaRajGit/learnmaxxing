import CodeTiles from "./CodeTiles";

/** The game code above a white card: for joining and for messages. */
export default function Framed({ code, children }: { code: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <CodeTiles code={code} />
      <div className="card p-4 [--lift:8px] sm:p-7">{children}</div>
    </div>
  );
}
