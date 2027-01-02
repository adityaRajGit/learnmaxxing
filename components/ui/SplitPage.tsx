import { Logo } from "./Logo";

/** A page with its title and explanation on the left and a card on the right. One column on a phone. */
export function SplitPage({ header, title, intro, children }: {
  header?: React.ReactNode; title: string; intro?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <main className="page flex flex-col gap-6 lg:gap-10">
      {header ?? <Logo />}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:gap-12">
        <div className="flex flex-col gap-4 lg:text-lg">
          <h1 className="title text-4xl sm:text-5xl lg:text-6xl">{title}</h1>
          {intro}
        </div>
        <div className="card p-4 [--lift:8px] sm:p-7">{children}</div>
      </div>
    </main>
  );
}
