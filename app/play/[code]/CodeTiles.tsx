const COLOURS = ["bg-answer-a", "bg-answer-b", "bg-answer-c", "bg-answer-d", "bg-accent", "bg-sky"];

/** The game code as a heading, one tile per character. `big` fills the page, to be read from the back of a room. */
export default function CodeTiles({ code, big = false }: { code: string; big?: boolean }) {
  return (
    <h1>
      <span className={big ? "sr-only" : "mb-2 block text-lg font-semibold"}>Game code</span> <span className="sr-only">{code}</span>
      <span aria-hidden className={`grid grid-cols-6 ${big ? "gap-[clamp(6px,1.4vw,18px)]" : "max-w-md gap-2"}`}>
        {[...code].map((c, i) => (
          <span key={i} className={`card title text-center ${big ? "text-[min(11vw,19vh,9rem)]/[1.2] sm:[--lift:7px]" : "text-4xl/[1.4] [--lift:4px] sm:text-5xl/[1.4]"} ${COLOURS[i % COLOURS.length]}`}>{c}</span>
        ))}
      </span>
    </h1>
  );
}
