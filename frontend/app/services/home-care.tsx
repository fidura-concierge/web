import { Accessibility, ArrowRight, Car, Clock, Heart, Users, Utensils } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { z } from "zod";

import type { Booking, Catalog, Schemas } from "~/api/client";
import { cx } from "~/lib/cx";
import { hoursLabel, isCount } from "~/lib/forms";
import { type ChoiceOption, ChoicePills, TileGroup } from "~/ui/choices";
import { SelectField, TextAreaField, TextField } from "~/ui/fields";
import { FormCard } from "~/ui/FormCard";
import { Notice } from "~/ui/Notice";

import { TasksCard, ZipCard, labels, zipSchema } from "./shared";
import type { CheckoutExtension, ServiceModule } from "./types";

type Need = Schemas["CareNeed"];
type Schedule = Schemas["CareSchedule"];
type Package = Schemas["CarePackage"];
type Relationship = Schemas["CareRelationship"];

// Six independent, non-medical needs (guide Prompt 09). They never pick a package.
const needOptions: ChoiceOption<Need>[] = [
  { value: "companionship", label: "Companionship & Activities", icon: Users },
  { value: "meals-hydration", label: "Meals & Hydration", icon: Utensils },
  { value: "bathing-dressing", label: "Bathing & Dressing", icon: Heart },
  { value: "mobility-transfers", label: "Mobility & Transfers", icon: Accessibility },
  { value: "medication-reminders", label: "Medication Reminders", icon: Clock },
  { value: "errands-appointments", label: "Errands & Appointments", icon: Car },
];

const scheduleOptions: ChoiceOption<Schedule>[] = [
  { value: "one-time", label: "One-Time" },
  { value: "short-term", label: "Short-Term" },
  { value: "ongoing", label: "Ongoing Care" },
  { value: "not-sure", label: "Not Sure Yet" },
];

const relationshipOptions: { value: Relationship; label: string }[] = [
  { value: "parent", label: "Parent or loved one" },
  { value: "spouse", label: "Spouse or partner" },
  { value: "myself", label: "Myself" },
  { value: "relative", label: "Other relative" },
  { value: "client", label: "Someone I support professionally" },
  { value: "other", label: "Other" },
];

const daysLabel = (n: number) => `${n} ${n === 1 ? "day" : "days"} per week`;
/** Optional selects: "" → undefined (not NaN), so "not applicable" validates. */
const optionalNumber = { setValueAs: (v: unknown) => (v === "" || v == null ? undefined : Number(v)) };

const usesDays = (s: unknown) => s === "short-term" || s === "ongoing";
const usesHours = (s: unknown) => s === "one-time" || s === "short-term" || s === "ongoing";

const schema = z
  .object({
    service: z.literal("home-care"),
    needs: z
      .array(z.enum(needOptions.map((o) => o.value) as [Need, ...Need[]]))
      .min(1, "Choose at least one kind of help."),
    careSchedule: z.enum(scheduleOptions.map((o) => o.value) as [Schedule, ...Schedule[]], {
      error: "Choose a care schedule.",
    }),
    daysPerWeek: z.number().int().min(1).max(7).optional(),
    hoursPerVisit: z.number().int().optional(),
    packageInterest: z.enum(["package-a", "package-b", "package-c", "package-d"]).optional(),
    zip: zipSchema,
  })
  .superRefine((a, ctx) => {
    if (usesDays(a.careSchedule) && a.daysPerWeek === undefined) {
      ctx.addIssue({ code: "custom", path: ["daysPerWeek"], message: "Choose how many days per week." });
    }
    if (usesHours(a.careSchedule) && a.hoursPerVisit === undefined) {
      ctx.addIssue({ code: "custom", path: ["hoursPerVisit"], message: "Choose the hours per visit." });
    }
  });
type Form = z.input<typeof schema>;

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const _sameAsApi: Same<z.output<typeof schema>, Schemas["HomeCareAnswers"]> = true;
void _sameAsApi;

/**
 * "Explore Care Packages" — directly under the needs, before Care Schedule,
 * always visible (guide Prompt 09). Opening it lists the four packages; a
 * package is optional and never chosen automatically.
 */
function CarePackagesCard({ catalog }: { catalog: Catalog }) {
  const { control } = useFormContext<Form>();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const options: ChoiceOption<Package | "none">[] = [
    { value: "none", label: "No package preference" },
    ...catalog.homeCare.packages.map((p) => ({ value: p.id, label: p.name, description: p.summary })),
  ];
  return (
    <section aria-labelledby={`${panelId}-title`} className="rounded-card border border-champagne/60 bg-surface p-4">
      <h2 id={`${panelId}-title`} className="text-h3 font-bold tracking-wide">
        Explore Care Packages
      </h2>
      <p className="mt-2 text-help text-muted">
        Looking for ongoing care? Explore our four care packages to find the level of support that best fits your needs.
      </p>
      <div className="mt-3 flex justify-end">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className="inline-flex min-h-11 items-center gap-1.5 text-help font-semibold text-olive"
        >
          {open ? "Hide Care Packages" : "View Care Packages"}
          <ArrowRight aria-hidden className={cx("size-4 transition-transform", open && "rotate-90")} />
        </button>
      </div>
      <div id={panelId} hidden={!open} className="mt-2 space-y-3">
        <p className="text-help text-muted">Choosing a package is optional — you can continue without one.</p>
        <Controller
          control={control}
          name="packageInterest"
          render={({ field }) => (
            <TileGroup<Package | "none">
              legend="Care package interest (optional)"
              columns={1}
              options={options}
              value={field.value ?? "none"}
              onChange={(v) => field.onChange(v === "none" ? undefined : v)}
              onBlur={field.onBlur}
            />
          )}
        />
      </div>
    </section>
  );
}

function ScheduleCard({ catalog }: { catalog: Catalog }) {
  const { control, register, setValue, getValues, formState } = useFormContext<Form>();
  const schedule = useWatch({ control, name: "careSchedule" });
  const e = formState.errors;

  // Drop schedule details that don't apply to the chosen arrangement.
  useEffect(() => {
    if (!usesDays(schedule) && getValues("daysPerWeek") !== undefined) setValue("daysPerWeek", undefined);
    if (schedule === "not-sure" && getValues("hoursPerVisit") !== undefined) setValue("hoursPerVisit", undefined);
  }, [schedule, getValues, setValue]);

  return (
    <FormCard title="Care Schedule" description="Select the arrangement that works best for you.">
      <Controller
        control={control}
        name="careSchedule"
        render={({ field, fieldState }) => (
          <ChoicePills
            legend="Care schedule"
            options={scheduleOptions}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            inputRef={field.ref}
            error={fieldState.error?.message}
          />
        )}
      />
      {schedule === "not-sure" ? (
        <Notice>No problem — we'll recommend a schedule after an initial care assessment.</Notice>
      ) : (
        schedule && (
          // Stacked so "3 days per week" isn't clipped at 390px.
          <div className="space-y-4">
            {usesDays(schedule) && (
              <SelectField
                label="Frequency"
                placeholder="Select"
                options={catalog.homeCare.daysPerWeekOptions.map((d) => ({ value: String(d), label: daysLabel(d) }))}
                error={e.daysPerWeek?.message}
                {...register("daysPerWeek", optionalNumber)}
              />
            )}
            <SelectField
              label="Hours Per Visit"
              placeholder="Select"
              options={catalog.homeCare.hourOptions.map((h) => ({ value: String(h), label: hoursLabel(h) }))}
              error={e.hoursPerVisit?.message}
              {...register("hoursPerVisit", optionalNumber)}
            />
          </div>
        )
      )}
      <p className="text-help text-muted">
        Needs, the assessment and caregiver availability can change the final proposal.
      </p>
    </FormCard>
  );
}

function Questionnaire({ catalog }: { catalog: Catalog }) {
  return (
    <>
      <TasksCard name="needs" title="What Kind of Help Is Needed?" options={needOptions} />
      <CarePackagesCard catalog={catalog} />
      <ScheduleCard catalog={catalog} />
      <ZipCard />
    </>
  );
}

// ---- Checkout: care recipient + notes (mobile p. 26) -------------------------

function RecipientSection({ firstStep }: { firstStep: number }) {
  const { register, formState } = useFormContext();
  const e = formState.errors as Record<string, { message?: string } | undefined>;
  return (
    <>
      <FormCard step={firstStep} title="Care Recipient Information" description="Tell us who will receive care.">
        <TextField label="First Name" autoComplete="off" error={e.careFirstName?.message} {...register("careFirstName")} />
        <TextField label="Last Name" autoComplete="off" error={e.careLastName?.message} {...register("careLastName")} />
        <SelectField
          label="Relationship"
          placeholder="Select"
          options={relationshipOptions}
          error={e.careRelationship?.message}
          {...register("careRelationship")}
        />
      </FormCard>
      <FormCard
        step={firstStep + 1}
        title={
          <>
            Additional Notes <span className="font-normal">(Optional)</span>
          </>
        }
        description="Care routines, accessibility, preferred days or special concerns."
      >
        <TextAreaField
          label="Notes for our care team"
          optional
          placeholder="Tell us more…"
          maxLength={1000}
          error={e.notes?.message}
          {...register("notes")}
        />
      </FormCard>
    </>
  );
}

const recipientCheckout: CheckoutExtension = {
  shape: {
    careFirstName: z.string().trim().min(1, "Enter the care recipient's first name.").max(100),
    careLastName: z.string().trim().min(1, "Enter the care recipient's last name.").max(100),
    careRelationship: z.enum(relationshipOptions.map((o) => o.value) as [Relationship, ...Relationship[]], {
      error: "Choose your relationship to the care recipient.",
    }),
    notes: z.string().trim().max(1000, "Keep notes under 1000 characters."),
  },
  defaults: { careFirstName: "", careLastName: "", careRelationship: "", notes: "" },
  Section: RecipientSection,
  steps: 2,
  toRequest: (v) => ({
    careRecipient: {
      firstName: String(v.careFirstName),
      lastName: String(v.careLastName),
      relationship: v.careRelationship as Relationship,
    },
    ...(v.notes ? { notes: String(v.notes) } : {}),
  }),
  fieldMap: {
    "careRecipient.firstName": "careFirstName",
    "careRecipient.lastName": "careLastName",
    "careRecipient.relationship": "careRelationship",
    notes: "notes",
  },
};

// ---- Module --------------------------------------------------------------------

const dash = "—";
const scheduleLabel = (s: unknown) => scheduleOptions.find((o) => o.value === s)?.label;
/** Name for a package ID (the confirmation has no catalog). */
const packageName = (id: Package) => `Care Package ${id.slice(-1).toUpperCase()}`;

export const homeCare: ServiceModule<typeof schema> = {
  slug: "home-care",
  schema,
  defaults: { service: "home-care", needs: [] },
  Questionnaire,
  incompleteMessage: "Choose the help needed, a care schedule and your ZIP code to see a preliminary estimate.",
  estimateRows: (v) => {
    const rows = [
      { label: "Service", value: "Home Care / Senior Support" },
      { label: "Selected Support", value: labels(needOptions, v.needs) || dash },
      { label: "Care Plan", value: scheduleLabel(v.careSchedule) ?? dash },
    ];
    if (usesDays(v.careSchedule)) rows.push({ label: "Frequency", value: isCount(v.daysPerWeek) ? daysLabel(v.daysPerWeek) : dash });
    if (usesHours(v.careSchedule)) rows.push({ label: "Visit Length", value: isCount(v.hoursPerVisit) ? hoursLabel(v.hoursPerVisit) : dash });
    rows.push({ label: "ZIP Code", value: v.zip || dash });
    return rows;
  },
  detailRows: (a, booking) => {
    const rows = [
      { label: "Selected Services", value: labels(needOptions, a.needs) },
      { label: "Care Plan", value: scheduleLabel(a.careSchedule) ?? a.careSchedule },
    ];
    if (a.daysPerWeek) rows.push({ label: "Frequency", value: daysLabel(a.daysPerWeek) });
    if (a.packageInterest) rows.push({ label: "Package Interest", value: packageName(a.packageInterest) });
    const r = booking?.careRecipient;
    if (r) {
      const rel = relationshipOptions.find((o) => o.value === r.relationship)?.label ?? r.relationship;
      rows.push({ label: "Care Recipient", value: `${r.firstName} ${r.lastName} (${rel})` });
    }
    return rows;
  },
  visitLength: (a) => (a.hoursPerVisit ? hoursLabel(a.hoursPerVisit) : "Initial care assessment"),
  priceSummaryLabel: (a) =>
    a.hoursPerVisit ? `Home Care / Senior Support — ${hoursLabel(a.hoursPerVisit)}` : "Home Care — initial assessment",
  // Always reviewed: an assessment and caregiver match come before any confirmation.
  outcome: "request",
  checkout: recipientCheckout,
  confirmationTitle: () => "Your Care Request Has Been Received",
  confirmationSubtitle: "As part of our process, we will complete an initial care assessment before your first visit.",
  nextSteps: (_b: Booking) => [
    { title: "Initial Care Assessment", body: "We'll review needs with you before the first visit." },
    { title: "Caregiver Confirmation", body: "We'll confirm the caregiver and finalize the details with you." },
    { title: "Your Care Begins", body: "Support begins on the agreed schedule." },
  ],
};
