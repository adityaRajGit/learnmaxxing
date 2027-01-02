"use client";

import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";

export type Tab = { id: string; title: string; icon?: React.ReactNode; /** Background class. */ colour: string; content: React.ReactNode };

/**
 * Notebook tabs with the usual keys: arrows switch, Tab moves into the panel. A panel stays loaded once opened.
 * With `param`, the open tab is in the address, so Back returns to it.
 */
export function Tabs({ label, tabs, initial, param }: { label: string; tabs: Tab[]; initial?: string; param?: string }) {
  // Read here and not on the server: after Back, the browser shows the page as it was before the address changed.
  const address = useSearchParams();
  const [chosen, setChosen] = useState(param ? address.get(param) : null);
  const current = [chosen, initial].find((id) => tabs.some((t) => t.id === id)) ?? tabs[0].id;
  const [opened, setOpened] = useState([current]);
  const buttons = useRef(new Map<string, HTMLButtonElement | null>());

  function open(id: string) {
    setChosen(id);
    setOpened((list) => (list.includes(id) ? list : [...list, id]));
    if (param) window.history.replaceState(null, "", `?${param}=${id}`);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const i = tabs.findIndex((t) => t.id === current);
    const last = tabs.length - 1;
    const to = { ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    open(tabs[to].id);
    buttons.current.get(tabs[to].id)?.focus();
  }

  return (
    <div className="min-w-0">
      {/* Overlaps the panel by its border, so the open tab looks like one piece with it. */}
      <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="relative z-1 -mb-[3px] flex items-end gap-x-2 overflow-x-auto sm:flex-wrap">
        {tabs.map(({ id, title, icon, colour }) => (
          <button
            key={id}
            ref={(el) => { buttons.current.set(id, el); }}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={id === current}
            aria-controls={`panel-${id}`}
            tabIndex={id === current ? 0 : -1}
            title={title}
            onClick={() => open(id)}
            className={`flex max-w-56 sm:max-w-80 shrink-0 cursor-pointer items-center gap-2 rounded-t-box border-3 border-b-0 border-ink px-4 font-bold transition-[min-height,padding] -outline-offset-7 focus-visible:outline-3 focus-visible:outline-ink sm:px-5 sm:text-lg ${colour} ${
              id === current ? "min-h-14 pb-1" : "mb-[3px] min-h-11 hover:min-h-13"}`}
          >
            {icon}
            <span className="truncate">{title}</span>
          </button>
        ))}
      </div>
      {tabs.map(({ id, content }) => (
        <div key={id} role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} tabIndex={0} hidden={id !== current} className="rounded-box">
          {(opened.includes(id) || id === current) && content}
        </div>
      ))}
    </div>
  );
}
