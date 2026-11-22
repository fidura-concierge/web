import { Check, ChevronDown, Info } from "lucide-react";
import {
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useId,
} from "react";

import { cx, ids } from "~/lib/cx";

/** Inline error under a field. Not color-only: icon + text. */
export function FieldError({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-help font-medium text-champagne-strong">
      <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

type FieldShellProps = {
  label: ReactNode;
  help?: ReactNode;
  error?: string;
  optional?: boolean;
  className?: string;
};

function useFieldIds(id: string | undefined, help: unknown, error: unknown) {
  const auto = useId();
  const fieldId = id ?? auto;
  return {
    fieldId,
    helpId: help ? `${fieldId}-help` : undefined,
    errorId: error ? `${fieldId}-error` : undefined,
  };
}

function Label({ htmlFor, children, optional }: { htmlFor: string; children: ReactNode; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="block text-body font-semibold">
      {children}
      {optional && <span className="font-normal text-muted"> (optional)</span>}
    </label>
  );
}

export const controlClass =
  "mt-1.5 block w-full min-h-12 rounded-control border border-control bg-surface px-3 text-body text-charcoal " +
  "placeholder:text-muted disabled:cursor-not-allowed disabled:bg-ivory disabled:opacity-70 " +
  "aria-invalid:border-2 aria-invalid:border-champagne-strong";

type TextFieldProps = FieldShellProps & Omit<InputHTMLAttributes<HTMLInputElement>, "className">;

export function TextField({ label, help, error, optional, className, id, ...input }: TextFieldProps) {
  const { fieldId, helpId, errorId } = useFieldIds(id, help, error);
  return (
    <div className={className}>
      <Label htmlFor={fieldId} optional={optional}>
        {label}
      </Label>
      {help && (
        <p id={helpId} className="mt-0.5 text-help text-muted">
          {help}
        </p>
      )}
      <input
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids(helpId, errorId)}
        className={controlClass}
        {...input}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

type SelectFieldProps = FieldShellProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "className"> & {
    options: ReadonlyArray<{ value: string; label: string }>;
    /** Shown as an empty first option. */
    placeholder?: string;
  };

export function SelectField({
  label,
  help,
  error,
  optional,
  className,
  id,
  options,
  placeholder,
  ...select
}: SelectFieldProps) {
  const { fieldId, helpId, errorId } = useFieldIds(id, help, error);
  return (
    <div className={className}>
      <Label htmlFor={fieldId} optional={optional}>
        {label}
      </Label>
      {help && (
        <p id={helpId} className="mt-0.5 text-help text-muted">
          {help}
        </p>
      )}
      <div className="relative">
        <select
          id={fieldId}
          aria-invalid={error ? true : undefined}
          aria-describedby={ids(helpId, errorId)}
          className={cx(controlClass, "appearance-none pr-10")}
          {...select}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute top-[calc(50%+3px)] right-3 size-5 -translate-y-1/2 text-muted"
        />
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

type TextAreaFieldProps = FieldShellProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className">;

export function TextAreaField({ label, help, error, optional, className, id, rows = 3, ...textarea }: TextAreaFieldProps) {
  const { fieldId, helpId, errorId } = useFieldIds(id, help, error);
  return (
    <div className={className}>
      <Label htmlFor={fieldId} optional={optional}>
        {label}
      </Label>
      {help && (
        <p id={helpId} className="mt-0.5 text-help text-muted">
          {help}
        </p>
      )}
      <textarea
        id={fieldId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={ids(helpId, errorId)}
        className={cx(controlClass, "py-2.5")}
        {...textarea}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

/** Visual checkbox/radio indicator used by tiles and Checkbox. */
export function Indicator({ kind, checked }: { kind: "checkbox" | "radio"; checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cx(
        "grid size-5 shrink-0 place-items-center border transition-colors",
        kind === "radio" ? "rounded-full" : "rounded-[4px]",
        checked ? "border-olive bg-olive text-white" : "border-control bg-surface",
      )}
    >
      {checked && <Check className="size-3.5" strokeWidth={3} />}
    </span>
  );
}

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className" | "children"> & {
  label: ReactNode;
  description?: ReactNode;
  error?: string;
  className?: string;
};

/** Labelled checkbox; the whole row is the tap target. */
export function Checkbox({ label, description, error, className, id, checked, ...input }: CheckboxProps) {
  const { fieldId, helpId, errorId } = useFieldIds(id, description, error);
  return (
    <div className={className}>
      <label htmlFor={fieldId} className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
        <span className="relative mt-0.5 grid size-5 shrink-0 place-items-center">
          <input
            id={fieldId}
            type="checkbox"
            checked={checked}
            aria-invalid={error ? true : undefined}
            aria-describedby={ids(helpId, errorId)}
            className="peer size-5 cursor-pointer appearance-none rounded-[4px] border border-control bg-surface checked:border-olive checked:bg-olive aria-invalid:border-2 aria-invalid:border-champagne-strong"
            {...input}
          />
          <Check
            aria-hidden
            strokeWidth={3}
            className="pointer-events-none absolute size-3.5 text-white opacity-0 peer-checked:opacity-100"
          />
        </span>
        <span className="min-w-0">
          <span className="block">{label}</span>
          {description && (
            <span id={helpId} className="mt-0.5 block text-help text-muted">
              {description}
            </span>
          )}
        </span>
      </label>
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}
