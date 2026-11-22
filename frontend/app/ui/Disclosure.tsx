import { ChevronDown } from "lucide-react";
import { type ReactNode, useId, useState } from "react";

import { cx } from "~/lib/cx";

type DisclosureProps = {
  /** Button text while collapsed. */
  summary: ReactNode;
  /** Button text while expanded (defaults to `summary`). */
  expandedSummary?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
};

/** Show/hide extra detail in place. Independent of any selection state. */
export function Disclosure({ summary, expandedSummary, defaultOpen = false, children, className }: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-help font-semibold text-olive underline underline-offset-4"
      >
        <span>{open ? (expandedSummary ?? summary) : summary}</span>
        <ChevronDown
          aria-hidden
          className={cx("size-5 shrink-0 transition-transform", open && "rotate-180")}
        />
      </button>
      <div id={panelId} hidden={!open} className="pt-1 pb-2">
        {children}
      </div>
    </div>
  );
}
