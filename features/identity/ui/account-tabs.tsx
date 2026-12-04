"use client";
import { useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export type AccountMode = "signin" | "join";

/**
 * One place to sign in or create an account. Two tabs (WAI-ARIA tabs pattern: arrow keys move
 * between them); only the active form is mounted, so field ids never clash. The URL keeps
 * ?mode=join in sync so the "create account" view can be linked and survives a reload.
 */
export function AccountTabs({ initial, labels, signin, join }: {
  initial: AccountMode;
  labels: { signin: string; join: string; group: string };
  signin: React.ReactNode;
  join: React.ReactNode;
}) {
  const [mode, setMode] = useState<AccountMode>(initial);
  const id = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const order: AccountMode[] = ["signin", "join"];

  const select = (m: AccountMode, focus = false) => {
    setMode(m);
    const url = new URL(window.location.href);
    if (m === "join") url.searchParams.set("mode", "join"); else url.searchParams.delete("mode");
    window.history.replaceState(null, "", url);
    if (focus) tabs.current[order.indexOf(m)]?.focus();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const next = e.key === "Home" ? "signin" : e.key === "End" ? "join" : mode === "signin" ? "join" : "signin";
    select(next, true);
  };

  return (
    <div>
      <div role="tablist" aria-label={labels.group} onKeyDown={onKey} className="grid grid-cols-2 gap-1 rounded-2xl bg-surface p-1 ring-1 ring-line">
        {order.map((m, i) => (
          <button
            key={m}
            ref={(el) => { tabs.current[i] = el; }}
            type="button"
            role="tab"
            id={`${id}-tab-${m}`}
            aria-selected={mode === m}
            aria-controls={`${id}-panel`}
            tabIndex={mode === m ? 0 : -1}
            onClick={() => select(m)}
            className={cn(
              "h-11 rounded-xl text-sm font-semibold transition-colors",
              mode === m ? "bg-paper text-navy-900 shadow-sm ring-1 ring-line" : "text-muted hover:text-navy-900",
            )}
          >
            {labels[m]}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${mode}`} className="mt-6">
        {mode === "signin" ? signin : join}
      </div>
    </div>
  );
}
