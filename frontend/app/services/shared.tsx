// Questionnaire sections shared by several services. Each works inside the
// shared form (useFormContext) and binds to a conventional field name.
import type { ReactNode } from "react";
import { Controller, type FieldValues, useFormContext } from "react-hook-form";
import { z } from "zod";

import { ZIP_MESSAGE, hoursLabel } from "~/lib/forms";
import { type ChoiceOption, ChoicePills, TileGroup } from "~/ui/choices";
import { TextAreaField, TextField } from "~/ui/fields";
import { FormCard } from "~/ui/FormCard";
import { Notice } from "~/ui/Notice";

export const zipSchema = z.string({ error: ZIP_MESSAGE }).regex(/^\d{5}$/, ZIP_MESSAGE);
export const notesSchema = z.string().max(1000, "Keep notes under 1000 characters.").optional();

const errorOf = (errors: FieldValues, name: string): string | undefined => errors[name]?.message;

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
  const { control } = useFormContext();
  return (
    <FormCard title={title} description={description ?? undefined}>
      <Controller
        control={control}
        name={name}
        render={({ field, fieldState }) => (
          <TileGroup<V>
            multiple
            legend={title}
            options={options}
            value={field.value ?? []}
            onChange={field.onChange}
            onBlur={field.onBlur}
            inputRef={field.ref}
            error={fieldState.error?.message}
          />
        )}
      />
    </FormCard>
  );
}

/** Single choice as pills; values are numbers or strings in the form, strings in the DOM. */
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
  /** Store the value as a number. */
  numeric?: boolean;
  notice?: ReactNode;
}) {
  const { control } = useFormContext();
  return (
    <FormCard title={title} description={description}>
      <Controller
        control={control}
        name={name}
        render={({ field, fieldState }) => (
          <ChoicePills
            legend={title}
            options={options}
            value={field.value === undefined || field.value === null ? undefined : String(field.value)}
            onChange={(v) => field.onChange(numeric ? Number(v) : v)}
            onBlur={field.onBlur}
            inputRef={field.ref}
            error={fieldState.error?.message}
          />
        )}
      />
      {notice && <Notice>{notice}</Notice>}
    </FormCard>
  );
}

/** Visit-length pills built from the catalog's hour options. */
export function HoursCard(props: {
  title: string;
  description?: string;
  hourOptions: number[];
  notice: ReactNode;
}) {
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

/** "Service ZIP Code" input bound to `zip`. */
export function ZipField({ className }: { className?: string }) {
  const { register, formState } = useFormContext();
  return (
    <TextField
      className={className}
      label="Service ZIP Code"
      inputMode="numeric"
      autoComplete="postal-code"
      maxLength={5}
      placeholder="e.g. 92037"
      error={errorOf(formState.errors, "zip")}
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

/** "Additional Notes (Optional)" bound to `notes`. */
export function NotesCard({ label, help }: { label: string; help?: string }) {
  const { register, formState } = useFormContext();
  return (
    <FormCard
      title={
        <>
          Additional Notes <span className="font-normal">(Optional)</span>
        </>
      }
    >
      <TextAreaField
        label={label}
        help={help}
        placeholder="Tell us about any special requests or priorities…"
        maxLength={1000}
        error={errorOf(formState.errors, "notes")}
        {...register("notes")}
      />
    </FormCard>
  );
}

/** Joins option labels for summaries: ["a","b"] → "A, B". */
export function labels<V extends string>(options: ReadonlyArray<ChoiceOption<V>>, values: readonly unknown[] | undefined) {
  return (values ?? [])
    .map((v) => options.find((o) => o.value === v)?.label)
    .filter(Boolean)
    .join(", ");
}
