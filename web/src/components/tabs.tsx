"use client";

import { type KeyboardEvent, type ReactNode, useRef } from "react";

interface TabsProps<T extends string> {
  label: string;
  tabs: { id: T; label: string }[];
  current: T;
  onChange: (id: T) => void;
  children: ReactNode;
}

// abas com o comportamento esperado de teclado: setas trocam de aba, Tab entra no painel
export function Tabs<T extends string>({ label, tabs, current, onChange, children }: TabsProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(event: KeyboardEvent, index: number) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = (index + step + tabs.length) % tabs.length;
    onChange(tabs[next].id);
    refs.current[next]?.focus();
  }

  return (
    <div>
      <div role="tablist" aria-label={label} className="mb-5 inline-flex rounded-lg border border-stone-200 bg-stone-100 p-1">
        {tabs.map((tab, index) => {
          const selected = tab.id === current;
          return (
            <button
              key={tab.id}
              ref={(element) => {
                refs.current[index] = element;
              }}
              type="button"
              role="tab"
              id={`aba-${tab.id}`}
              aria-selected={selected}
              aria-controls="painel-aba"
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={`rounded-md px-4 py-1.5 text-sm font-semibold transition-colors ${
                selected ? "bg-white text-ink shadow-xs" : "text-stone-600 hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id="painel-aba" aria-labelledby={`aba-${current}`}>
        {children}
      </div>
    </div>
  );
}
