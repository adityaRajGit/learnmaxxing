/** The game code in large type above a white card: for joining, the lobby and messages. */
export default function Framed({ code, children }: { code: string; children: React.ReactNode }) {
  return (
    <>
      <h1 className="text-xl font-bold">Game code <span className="block text-5xl font-black tracking-widest">{code}</span></h1>
      <div className="rounded-2xl bg-white p-6 text-ink">{children}</div>
    </>
  );
}
