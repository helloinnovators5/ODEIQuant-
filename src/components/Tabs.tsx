import { type KeyboardEvent, type ReactNode, useId, useRef } from "react";

export interface TabDefinition {
  id: string;
  label: string;
}

interface TabsProps {
  /** Names the tab list for a screen reader; without it the group is announced as "tab list". */
  label: string;
  tabs: readonly TabDefinition[];
  activeId: string;
  onChange: (id: string) => void;
  /** Panel body per tab id. Keeping them keyed here lets the component own the ARIA wiring. */
  panels: Record<string, ReactNode>;
}

/**
 * A tab set for one page of the console.
 *
 * Every panel stays mounted and inactive ones are `hidden`, so a switch back to a tab finds its
 * content as it was left instead of remounting it, and only the selected tab is in the tab order
 * (roving `tabIndex`). Arrow keys, Home and End follow the WAI-ARIA tabs pattern.
 *
 * The panel ids come from `useId`, so two tab sets on one page cannot collide.
 */
export function Tabs({ label, tabs, activeId, onChange, panels }: TabsProps) {
  const base = useId();
  const stripRef = useRef<HTMLDivElement>(null);

  // Moving the selection also moves focus, which is what makes arrow keys usable without tabbing
  // through every heading in the page in between.
  const select = (id: string) => {
    onChange(id);
    stripRef.current?.querySelector<HTMLButtonElement>(`[data-tab-id="${id}"]`)?.focus();
  };

  const step = (direction: 1 | -1) => {
    const index = tabs.findIndex((tab) => tab.id === activeId);
    const next = tabs[(index + direction + tabs.length) % tabs.length];
    if (next) select(next.id);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const target = event.key === "Home" ? tabs[0] : tabs[tabs.length - 1];
      if (target) select(target.id);
    }
  };

  return (
    <div className="tabs">
      <div className="tab-strip" role="tablist" aria-label={label} ref={stripRef} onKeyDown={handleKeyDown}>
        {tabs.map((tab) => {
          const selected = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`${base}-tab-${tab.id}`}
              data-tab-id={tab.id}
              className="tab"
              aria-selected={selected}
              aria-controls={`${base}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${base}-panel-${tab.id}`}
          aria-labelledby={`${base}-tab-${tab.id}`}
          className="tab-panel"
          hidden={tab.id !== activeId}
        >
          {panels[tab.id]}
        </div>
      ))}
    </div>
  );
}
