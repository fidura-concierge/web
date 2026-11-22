import { type ReactNode, useId } from "react";

/** Dark champagne circle with a white numeral, used for checkout steps. */
function StepBadge({ n }: { n: number }) {
  return (
    <span
      aria-hidden
      className="grid size-8 shrink-0 place-items-center rounded-full bg-champagne font-serif text-step text-white"
    >
      {n}
    </span>
  );
}

type FormCardProps = {
  title: ReactNode;
  description?: ReactNode;
  /** Checkout step number; renders a StepBadge and "Step n:" for screen readers. */
  step?: number;
  children?: ReactNode;
};

/** White rounded card on the ivory page, with a serif section heading. */
export function FormCard({ title, description, step, children }: FormCardProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="rounded-card border border-border bg-surface p-4">
      <div className="flex items-center gap-3">
        {step !== undefined && <StepBadge n={step} />}
        <h2 id={headingId} className="min-w-0 flex-1 text-h3 font-bold">
          {step !== undefined && (
            <>
              <span className="sr-only">Step {step}:</span>{" "}
            </>
          )}
          {title}
        </h2>
      </div>
      {description && <p className="mt-1 text-help text-muted">{description}</p>}
      {children && <div className="mt-4 space-y-4">{children}</div>}
    </section>
  );
}
