import { type ReactNode, type Ref, useId } from "react";

import { cx, ids } from "~/lib/cx";

import { FieldError, Indicator } from "./fields";
import { ICON_STROKE, type Icon } from "./icons";

export type ChoiceOption<V extends string> = {
  value: V;
  label: string;
  icon?: Icon;
  description?: ReactNode;
  disabled?: boolean;
};

type GroupBase<V extends string> = {
  /** Accessible group name. Visually hidden by default because the card title says it. */
  legend: string;
  showLegend?: boolean;
  description?: ReactNode;
  options: ReadonlyArray<ChoiceOption<V>>;
  error?: string;
  className?: string;
  /** Attached to the first input so form libraries can focus the group on error. */
  inputRef?: Ref<HTMLInputElement>;
  onBlur?: () => void;
};

type Single<V extends string> = { multiple?: false; value: V | undefined; onChange: (value: V) => void };
type Multiple<V extends string> = { multiple: true; value: readonly V[]; onChange: (value: V[]) => void };

const focusRing =
  "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-champagne";

function Legend({ legend, show }: { legend: string; show?: boolean }) {
  return <legend className={show ? "mb-2 text-body font-semibold" : "sr-only"}>{legend}</legend>;
}

/**
 * Grid of option tiles backed by native radios (single) or checkboxes
 * (multiple). The whole tile is the tap target; selection shows a filled
 * indicator with a check, so it isn't conveyed by color alone.
 */
export function TileGroup<V extends string>(props: GroupBase<V> & (Single<V> | Multiple<V>) & { columns?: 1 | 2 }) {
  const { legend, showLegend, description, options, error, className, columns = 2, inputRef, onBlur } = props;
  const name = useId();
  const descId = description ? `${name}-desc` : undefined;
  const errorId = error ? `${name}-error` : undefined;
  const kind = props.multiple ? "checkbox" : "radio";

  const isChecked = (v: V) => (props.multiple ? props.value.includes(v) : props.value === v);
  const toggle = (v: V) => {
    if (props.multiple) {
      props.onChange(props.value.includes(v) ? props.value.filter((x) => x !== v) : [...props.value, v]);
    } else {
      props.onChange(v);
    }
  };

  return (
    <fieldset className={className} aria-describedby={ids(descId, errorId)}>
      <Legend legend={legend} show={showLegend} />
      {description && (
        <p id={descId} className="-mt-1 mb-3 text-help text-muted">
          {description}
        </p>
      )}
      {/* Two columns only where labels fit (guide: fall back to one column on very narrow phones). */}
      <div className={cx("grid gap-3", columns === 2 ? "grid-cols-1 min-[350px]:grid-cols-2" : "grid-cols-1")}>
        {options.map((o, i) => {
          const checked = isChecked(o.value);
          const Icon = o.icon;
          return (
            <label
              key={o.value}
              className={cx(
                "flex min-h-16 cursor-pointer items-start gap-2 rounded-control border p-3 transition-colors",
                checked ? "border-olive bg-olive-subtle" : "border-border bg-surface hover:border-control",
                o.disabled && "cursor-not-allowed opacity-50",
                focusRing,
              )}
            >
              <input
                type={kind}
                name={name}
                value={o.value}
                checked={checked}
                disabled={o.disabled}
                onChange={() => toggle(o.value)}
                onBlur={onBlur}
                ref={i === 0 ? inputRef : undefined}
                aria-invalid={error ? true : undefined}
                className="sr-only"
              />
              <span className="mt-0.5">
                <Indicator kind={kind} checked={checked} />
              </span>
              {Icon && columns === 1 && (
                <Icon aria-hidden strokeWidth={ICON_STROKE} className="size-6 shrink-0 text-champagne" />
              )}
              {/* In narrow two-column tiles the icon sits inline so wrapped lines get the full width. */}
              <span className="min-w-0 text-help leading-snug font-medium hyphens-auto [overflow-wrap:anywhere]">
                {Icon && columns === 2 && (
                  <Icon
                    aria-hidden
                    strokeWidth={ICON_STROKE}
                    className="mr-1.5 inline-block size-5 align-[-0.3em] text-champagne"
                  />
                )}
                {o.label}
                {o.description && <span className="mt-0.5 block font-normal text-muted">{o.description}</span>}
              </span>
            </label>
          );
        })}
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </fieldset>
  );
}

/**
 * Segmented single choice (e.g. One-Time / Weekly / Biweekly / Monthly).
 * Native radios; the selected pill is solid olive.
 */
export function ChoicePills<V extends string>(props: GroupBase<V> & Single<V> & { columns?: 2 | 3 | 4 }) {
  const { legend, showLegend, description, options, error, className, value, onChange, columns = 4, inputRef, onBlur } =
    props;
  const name = useId();
  const descId = description ? `${name}-desc` : undefined;
  const errorId = error ? `${name}-error` : undefined;
  const cols = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" }[columns];

  return (
    <fieldset className={className} aria-describedby={ids(descId, errorId)}>
      <Legend legend={legend} show={showLegend} />
      {description && (
        <p id={descId} className="-mt-1 mb-3 text-help text-muted">
          {description}
        </p>
      )}
      <div className={cx("grid gap-2", cols)}>
        {options.map((o, i) => {
          const checked = value === o.value;
          return (
            <label
              key={o.value}
              className={cx(
                "flex min-h-11 cursor-pointer items-center justify-center rounded-control border px-1 text-center text-help whitespace-nowrap transition-colors",
                checked
                  ? "border-olive bg-olive font-semibold text-white"
                  : "border-border bg-surface text-charcoal hover:border-control",
                o.disabled && "cursor-not-allowed opacity-50",
                focusRing,
              )}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={checked}
                disabled={o.disabled}
                onChange={() => onChange(o.value)}
                onBlur={onBlur}
                ref={i === 0 ? inputRef : undefined}
                aria-invalid={error ? true : undefined}
                className="sr-only"
              />
              {o.label}
            </label>
          );
        })}
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </fieldset>
  );
}
