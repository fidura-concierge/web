// Questionnaire pieces shared by several services. Each works inside the
// shared form (useFormContext) and binds to a field by name.
import type { ReactNode } from "react";
import { useController, useFormContext } from "react-hook-form";
import { z } from "zod";

import type { Schemas } from "~/api/client";
import { ZIP_MESSAGE, hoursLabel } from "~/lib/forms";
import { type ChoiceOption, ChoicePills, TileGroup } from "~/ui/choices";
import { TextAreaField, TextField } from "~/ui/fields";
import { FormCard } from "~/ui/FormCard";
import { Notice } from "~/ui/Notice";

export const zipSchema = z.string({ error: ZIP_MESSAGE }).regex(/^\d{5}$/, ZIP_MESSAGE);
export const notesSchema = z.string().max(1000, "Keep notes under 1000 characters.").optional();

/** z.enum over the options' values, so each value list is written once. */
export function enumOf<V extends string>(options: ReadonlyArray<{ value: V }>, error?: string) {
  return z.enum(options.map((o) => o.value) as [V, ...V[]], error ? { error } : undefined);
}

export const petOptions: ChoiceOption<Schemas["PetCount"]>[] = [
  { value: "none", label: "No pets" },
  { value: "one", label: "1 pet" },
  { value: "multiple", label: "2+ pets" },
];

/** Option tiles bound to a form field; `multiple` makes it a multi-select. */
export function TilesField<V extends string>({
  name,
  legend,
  options,
  multiple,
  columns,
}: {
  name: string;
  legend: string;
  options: ReadonlyArray<ChoiceOption<V>>;
  multiple?: boolean;
  columns?: 1 | 2;
}) {
  const { field, fieldState } = useController({ name });
  const common = { legend, options, columns, onBlur: field.onBlur, inputRef: field.ref, error: fieldState.error?.message };
  return multiple ? (
    <TileGroup<V> {...common} multiple value={field.value ?? []} onChange={field.onChange} />
  ) : (
    <TileGroup<V> {...common} value={field.value} onChange={field.onChange} />
  );
}

/** Single-choice pills bound to a form field; `numeric` stores the value as a number. */
export function PillsField({
  name,
  legend,
  options,
  numeric,
}: {
  name: string;
  legend: string;
  options: ReadonlyArray<ChoiceOption<string>>;
  numeric?: boolean;
}) {
  const { field, fieldState } = useController({ name });
  return (
    <ChoicePills
      legend={legend}
      options={options}
      value={field.value == null ? undefined : String(field.value)}
      onChange={(v) => field.onChange(numeric ? Number(v) : v)}
      onBlur={field.onBlur}
      inputRef={field.ref}
      error={fieldState.error?.message}
    />
  );
}

/** Multi-select tiles card ("Select all that apply."). */
export function TasksCard<V extends string>({
  name,
  title,
  options,
  description = "Select all that apply.",
}: {
  name: string;
  title: string;
  options: ChoiceOption<V>[];
  /** Pass null for no description. */
  description?: string | null;
}) {
  return (
    <FormCard title={title} description={description ?? undefined}>
      <TilesField multiple name={name} legend={title} options={options} />
    </FormCard>
  );
}

/** Single choice as pills in its own card. */
export function PillsCard({
  name,
  title,
  description,
  options,
  numeric,
  notice,
}: {
  name: string;
  title: string;
  description?: string;
  options: ChoiceOption<string>[];
  numeric?: boolean;
  notice?: ReactNode;
}) {
  return (
    <FormCard title={title} description={description}>
      <PillsField name={name} legend={title} options={options} numeric={numeric} />
      {notice && <Notice>{notice}</Notice>}
    </FormCard>
  );
}

/** Visit-length pills built from the catalog's hour options. */
export function HoursCard(props: { title: string; description?: string; hourOptions: number[]; notice: ReactNode }) {
  return (
    <PillsCard
      name="hours"
      numeric
      title={props.title}
      description={props.description}
      notice={props.notice}
      options={props.hourOptions.map((h) => ({ value: String(h), label: hoursLabel(h) }))}
    />
  );
}

/** ZIP code input bound to `zip`. */
export function ZipField({ label = "Service ZIP Code", placeholder = "e.g. 92037" }: { label?: string; placeholder?: string }) {
  const { register, formState } = useFormContext();
  return (
    <TextField
      label={label}
      inputMode="numeric"
      autoComplete="postal-code"
      maxLength={5}
      placeholder={placeholder}
      error={formState.errors.zip?.message as string | undefined}
      {...register("zip")}
    />
  );
}

export function ZipCard() {
  return (
    <FormCard title="ZIP Code" description="Enter the ZIP code where service is needed.">
      <ZipField />
    </FormCard>
  );
}

/** "Additional Notes (Optional)" card bound to `notes`. */
export function NotesCard({
  label,
  help,
  description,
  step,
  optional,
  placeholder = "Tell us about any special requests or priorities…",
}: {
  label: string;
  help?: string;
  description?: string;
  step?: number;
  optional?: boolean;
  placeholder?: string;
}) {
  const { register, formState } = useFormContext();
  return (
    <FormCard
      step={step}
      description={description}
      title={
        <>
          Additional Notes <span className="font-normal">(Optional)</span>
        </>
      }
    >
      <TextAreaField
        label={label}
        help={help}
        optional={optional}
        placeholder={placeholder}
        maxLength={1000}
        error={formState.errors.notes?.message as string | undefined}
        {...register("notes")}
      />
    </FormCard>
  );
}

/** Placeholder for an unanswered summary row. */
export const dash = "—";

/** The label of the option with this value. */
export function labelOf<V extends string>(options: ReadonlyArray<{ value: V; label: string }>, value: unknown) {
  return options.find((o) => o.value === value)?.label;
}

/** Joins option labels for summaries: ["a","b"] → "A, B". */
export function labels<V extends string>(options: ReadonlyArray<{ value: V; label: string }>, values: readonly unknown[] | undefined) {
  return (values ?? [])
    .map((v) => labelOf(options, v))
    .filter(Boolean)
    .join(", ");
}
