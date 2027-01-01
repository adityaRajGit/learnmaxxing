"use client";

import { useRef, useState } from "react";

/** Tabs with the usual keys: arrows switch, Tab moves into the panel. A panel stays loaded once opened. */
export default function Tabs({ label, tabs }: { label: string; tabs: { id: string; title: string; content: React.ReactNode }[] }) {
  const [current, setCurrent] = useState(0);
  const [opened, setOpened] = useState([0]);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  function open(i: number) {
    setCurrent(i);
    setOpened((list) => (list.includes(i) ? list : [...list, i]));
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const last = tabs.length - 1;
    const to = { ArrowRight: current === last ? 0 : current + 1, ArrowLeft: current === 0 ? last : current - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    open(to);
    buttons.current[to]?.focus();
  }

  return (
    <>
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl bg-white/10 p-1">
        {tabs.map((tab, i) => (
          <button
            key={tab.id}
            ref={(el) => { buttons.current[i] = el; }}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={i === current}
            aria-controls={`panel-${tab.id}`}
            tabIndex={i === current ? 0 : -1}
            onClick={() => open(i)}
            className={`min-h-11 rounded-xl font-black ${i === current ? "bg-white text-ink" : ""}`}
          >
            {tab.title}
          </button>
        ))}
      </div>
      {tabs.map((tab, i) => (
        <div key={tab.id} role="tabpanel" id={`panel-${tab.id}`} aria-labelledby={`tab-${tab.id}`} tabIndex={0} hidden={i !== current}>
          {opened.includes(i) && tab.content}
        </div>
      ))}
    </>
  );
}
