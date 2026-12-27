"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Taburi text cu o linie sub cel activ. Linia alunecă de la unul la altul, iar
 * când rândul nu încape se derulează singur până la tabul activ. Copiii au clasa
 * `crm-tab`, cel activ poartă și `aria-current`.
 */
export function TabRow({ children, className = "" }: { children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const scroller = box.current;
    const row = scroller?.firstElementChild;
    if (!scroller || !row) return;
    const place = () => {
      const tab = row.querySelector<HTMLElement>("[aria-current]");
      if (!line.current) return;
      line.current.style.visibility = tab ? "visible" : "hidden";
      if (!tab) return;
      const pad = Number.parseFloat(getComputedStyle(tab).paddingLeft);
      line.current.style.transform = `translateX(${tab.offsetLeft + pad}px) scaleX(${tab.offsetWidth - 2 * pad})`;
      scroller.scrollLeft = tab.offsetLeft - (scroller.clientWidth - tab.offsetWidth) / 2;
    };
    place();
    // Prima așezare nu se vede ca o alunecare: tranziția pornește abia după ea.
    const frame = requestAnimationFrame(() => {
      scroller.dataset.line = "";
    });
    const watch = new ResizeObserver(place);
    watch.observe(row);
    watch.observe(scroller);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, [children]);

  return (
    <div ref={box} className={`crm-tabs ${className}`}>
      <div>
        {children}
        <span ref={line} aria-hidden="true" className="crm-tabline" />
      </div>
    </div>
  );
}

/** Numărul de lângă un tab („Comenzi 2"). */
export function TabCount({ value }: { value: number }) {
  return (
    <span className="grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-[0.25rem] bg-(--c-accent-soft) px-1 text-[11px] font-semibold leading-none tabular-nums text-(--c-accent-strong)">
      {value}
    </span>
  );
}
