import { Fragment, type ReactNode, type Ref, useId } from "react";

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
          const input = (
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
          );
          const tile = cx(
            "min-h-16 cursor-pointer rounded-control border p-3 transition-colors",
            checked ? "border-olive bg-olive-subtle" : "border-border bg-surface hover:border-control",
            o.disabled && "cursor-not-allowed opacity-50",
            focusRing,
          );
          const description = o.description && (
            <span className="mt-0.5 block font-normal text-muted">{o.description}</span>
          );

          if (columns === 1) {
            return (
              <label key={o.value} className={cx(tile, "flex items-start gap-2")}>
                {input}
                <span className="mt-0.5">
                  <Indicator kind={kind} checked={checked} />
                </span>
                {Icon && <Icon aria-hidden strokeWidth={ICON_STROKE} className="size-6 shrink-0 text-champagne" />}
                <span className="min-w-0 text-help leading-snug font-medium">
                  {o.label}
                  {description}
                </span>
              </label>
            );
          }

          // Narrow two-column tile: the indicator floats left and the icon sits
          // inline, so only the first line is shortened and long words
          // ("Accompaniment") get the tile's full width. 13px as in the mockups.
          return (
            <label key={o.value} className={cx(tile, "block text-[0.8125rem] leading-snug font-medium")}>
              {input}
              {/* Exactly one line tall (leading-snug = 1.375em) so only the first line wraps around it. */}
              <span className="float-left mr-2 h-[1.375em]">
                <Indicator kind={kind} checked={checked} />
              </span>
              <span className="hyphens-auto [overflow-wrap:anywhere]">
                {Icon && (
                  <Icon
                    aria-hidden
                    strokeWidth={ICON_STROKE}
                    className="mr-1.5 inline-block size-5 align-[-0.3em] text-champagne"
                  />
                )}
                {o.label}
              </span>
              {description}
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
  // Four per row from 360px; two per row on the narrowest phones so labels fit.
  const cols = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-2 min-[360px]:grid-cols-4" }[columns];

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
                "flex min-h-11 cursor-pointer items-center justify-center rounded-control border px-1 py-1 text-center leading-tight transition-colors",
                // 13px on phones under 400px so "Short-Term" fits four to a row.
                "text-[0.8125rem] min-[400px]:text-help",
                lastRowSpan(i, options.length, columns),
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
              <PillLabel text={o.label} />
            </label>
          );
        })}
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </fieldset>
  );
}

const spanClass: Record<number, string> = { 1: "col-span-1", 2: "col-span-2", 3: "col-span-3", 4: "col-span-4" };
const wideSpanClass: Record<number, string> = {
  1: "min-[360px]:col-span-1",
  2: "min-[360px]:col-span-2",
  4: "min-[360px]:col-span-4",
};

function span(index: number, count: number, columns: number): number {
  const rest = count % columns;
  if (rest === 0 || index < count - rest || columns % rest !== 0) return 1;
  return columns / rest;
}

/**
 * A short last row stretches to the full width, as in the mockups
 * ("7 hours | 8 hours", "5+ spaces", "Custom"). Four-column pills are two
 * columns under 360px, so both layouts get their own span.
 */
function lastRowSpan(index: number, count: number, columns: number): string | undefined {
  if (columns !== 4) {
    const s = span(index, count, columns);
    return s > 1 ? spanClass[s] : undefined;
  }
  const narrow = span(index, count, 2);
  const wide = span(index, count, 4);
  return [narrow > 1 && spanClass[narrow], (wide > 1 || narrow > 1) && wideSpanClass[wide]].filter(Boolean).join(" ") || undefined;
}

/** Wraps at spaces ("Ongoing / Care") but never inside a hyphenated word ("One-Time"). */
function PillLabel({ text }: { text: string }) {
  return text.split(" ").map((word, i) => (
    // biome-ignore lint: words of a fixed label; index keys are stable.
    <Fragment key={i}>
      {i > 0 && " "}
      {word.includes("-") ? <span className="whitespace-nowrap">{word}</span> : word}
    </Fragment>
  ));
}
