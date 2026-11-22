import {
  Briefcase,
  CalendarDays,
  Camera,
  Droplet,
  House,
  Mail,
  Plus,
  ShieldCheck,
  Sprout,
  Wrench,
} from "lucide-react";
import { useEffect } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { z } from "zod";

import type { Booking, Catalog, Schemas } from "~/api/client";
import { formatCentsShort } from "~/lib/money";
import { type ChoiceOption, ChoicePills, TileGroup } from "~/ui/choices";
import { SelectField, TextAreaField } from "~/ui/fields";
import { FormCard } from "~/ui/FormCard";

import { NotesCard, ZipField, labels, notesSchema, zipSchema } from "./shared";
import type { ServiceModule } from "./types";

type VisitType = Schemas["HomeWatchVisitType"];
type PlanKind = Schemas["HomeWatchPlanKind"];
type Plan = Schemas["HomeWatchPlan"];
type PropertyType = Schemas["PropertyType"];
type Footage = Schemas["SquareFootageRange"];
type Request = Schemas["HomeWatchRequest"];

const visitOptions: ChoiceOption<VisitType>[] = [
  { value: "routine", label: "Routine Property Check", icon: House },
  { value: "pre-arrival", label: "Pre-Arrival Check", icon: CalendarDays },
  { value: "post-departure", label: "Post-Departure Check", icon: Briefcase },
  { value: "post-storm", label: "Post-Storm Check", icon: ShieldCheck },
];

// The toggle says "Ongoing Plan" — never "Monthly" (guide Prompt 10).
const planKindOptions: ChoiceOption<PlanKind>[] = [
  { value: "one-time", label: "One-Time" },
  { value: "ongoing", label: "Ongoing Plan" },
];

const planNames: Record<Plan, string> = {
  essential: "Essential",
  complete: "Complete",
  signature: "Signature",
  estate: "Estate",
};

const propertyOptions: { value: PropertyType; label: string }[] = [
  { value: "single-family", label: "Single Family Home" },
  { value: "townhouse", label: "Townhouse" },
  { value: "condo", label: "Condo" },
  { value: "estate-property", label: "Estate / Large Property" },
];

const footageOptions: { value: Footage; label: string }[] = [
  { value: "under-1500", label: "Under 1,500 sq. ft." },
  { value: "1500-2500", label: "1,500 – 2,500 sq. ft." },
  { value: "2500-3000", label: "2,500 – 3,000 sq. ft." },
  { value: "3000-4000", label: "3,000 – 4,000 sq. ft." },
  { value: "4000-6000", label: "4,000 – 6,000 sq. ft." },
  { value: "over-6000", label: "Over 6,000 sq. ft." },
];

const requestOptions: ChoiceOption<Request>[] = [
  { value: "mail-packages", label: "Mail & Package Collection", icon: Mail },
  { value: "vendor-access", label: "Vendor / Contractor Access", icon: Wrench },
  { value: "photo-documentation", label: "Photo Documentation", icon: Camera },
  { value: "plant-check", label: "Plant Check", icon: Sprout },
  { value: "pool-spa-check", label: "Pool / Spa Visual Check", icon: Droplet },
  { value: "other-special-request", label: "Other Special Request", icon: Plus },
];

// Keys, gate codes and alarm codes are arranged separately and securely (guide Prompt 10).
const NO_CODES = "Please don't include alarm codes, gate codes or key locations — we'll arrange access securely.";

const schema = z
  .object({
    service: z.literal("home-watch"),
    visitType: z.enum(visitOptions.map((o) => o.value) as [VisitType, ...VisitType[]], {
      error: "Choose a visit type.",
    }),
    plan: z.enum(["one-time", "ongoing"], { error: "Choose One-Time or Ongoing Plan." }),
    ongoingPlan: z.enum(["essential", "complete", "signature", "estate"]).optional(),
    propertyType: z.enum(propertyOptions.map((o) => o.value) as [PropertyType, ...PropertyType[]], {
      error: "Choose a property type.",
    }),
    squareFootage: z.enum(footageOptions.map((o) => o.value) as [Footage, ...Footage[]], {
      error: "Choose the approximate square footage.",
    }),
    zip: zipSchema,
    additionalRequests: z.array(z.enum(requestOptions.map((o) => o.value) as [Request, ...Request[]])),
    specialRequests: notesSchema,
    notes: notesSchema,
  })
  .refine((a) => a.plan !== "ongoing" || a.ongoingPlan !== undefined, {
    path: ["ongoingPlan"],
    message: "Choose a Home Watch plan.",
  });
type Form = z.input<typeof schema>;

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const _sameAsApi: Same<z.output<typeof schema>, Schemas["HomeWatchAnswers"]> = true;
void _sameAsApi;

function planPrice(p: Schemas["HomeWatchPlanInfo"]) {
  return `${p.startingAt ? "From " : ""}${formatCentsShort(p.monthlyPriceCents)} / month`;
}

function PlanCard({ catalog }: { catalog: Catalog }) {
  const { control } = useFormContext<Form>();
  const plan = useWatch({ control, name: "plan" });
  const planOptions: ChoiceOption<Plan>[] = catalog.homeWatch.plans.map((p) => ({
    value: p.id,
    label: `${p.name} Plan`,
    description: p.requiresReview ? `${planPrice(p)} · custom plan, confirmed by our team` : planPrice(p),
  }));
  return (
    <FormCard title="Select Your Service Plan">
      <Controller
        control={control}
        name="plan"
        render={({ field, fieldState }) => (
          <ChoicePills
            legend="Service plan"
            columns={2}
            options={planKindOptions}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            inputRef={field.ref}
            error={fieldState.error?.message}
          />
        )}
      />
      {plan === "ongoing" && (
        <Controller
          control={control}
          name="ongoingPlan"
          render={({ field, fieldState }) => (
            <TileGroup<Plan>
              legend="Home Watch plan"
              columns={1}
              options={planOptions}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              inputRef={field.ref}
              error={fieldState.error?.message}
            />
          )}
        />
      )}
    </FormCard>
  );
}

function PropertyCard() {
  const { register, formState } = useFormContext<Form>();
  const e = formState.errors;
  return (
    <FormCard title="Property Information" description="Tell us about the property requiring oversight.">
      {/* Stacked: side by side, values like "2,500 – 3,000 sq. ft." get clipped at 390px. */}
      <div className="space-y-4">
        <SelectField
          label="Property Type"
          placeholder="Select"
          options={propertyOptions}
          error={e.propertyType?.message}
          {...register("propertyType")}
        />
        <SelectField
          label="Approximate Square Footage"
          placeholder="Select"
          options={footageOptions}
          error={e.squareFootage?.message}
          {...register("squareFootage")}
        />
        <ZipField />
      </div>
    </FormCard>
  );
}

function RequestsCard() {
  const { control, register, formState } = useFormContext<Form>();
  return (
    <FormCard
      title="Additional Requests (One-Time Only)"
      description="Available for one-time visits. Ongoing Plans include their applicable benefits."
    >
      <Controller
        control={control}
        name="additionalRequests"
        render={({ field }) => (
          <TileGroup<Request>
            multiple
            legend="Additional requests"
            options={requestOptions}
            value={field.value ?? []}
            onChange={field.onChange}
            onBlur={field.onBlur}
            inputRef={field.ref}
          />
        )}
      />
      <TextAreaField
        label="Special Requests"
        optional
        help={NO_CODES}
        placeholder="Tell us about any special requests or priorities…"
        maxLength={1000}
        error={formState.errors.specialRequests?.message}
        {...register("specialRequests")}
      />
    </FormCard>
  );
}

function Questionnaire({ catalog }: { catalog: Catalog }) {
  const { control, setValue, getValues } = useFormContext<Form>();
  const plan = useWatch({ control, name: "plan" });

  // Switching plans removes answers that don't apply, so hidden options are
  // never submitted or priced.
  useEffect(() => {
    if (plan === "ongoing") {
      if ((getValues("additionalRequests") ?? []).length) setValue("additionalRequests", [], { shouldDirty: true });
      if (getValues("specialRequests")) setValue("specialRequests", "", { shouldDirty: true });
    } else if (plan === "one-time" && getValues("ongoingPlan")) {
      setValue("ongoingPlan", undefined, { shouldDirty: true });
    }
  }, [plan, getValues, setValue]);

  return (
    <>
      <FormCard title="What Kind of Visit Do You Need?" description="Select a visit type.">
        <Controller
          control={control}
          name="visitType"
          render={({ field, fieldState }) => (
            <TileGroup<VisitType>
              legend="Visit type"
              options={visitOptions}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              inputRef={field.ref}
              error={fieldState.error?.message}
            />
          )}
        />
      </FormCard>
      <PlanCard catalog={catalog} />
      <PropertyCard />
      {plan === "one-time" && <RequestsCard />}
      <NotesCard label="Any specific instructions for our team?" help={NO_CODES} />
    </>
  );
}

const dash = "—";
const labelOf = <V extends string>(opts: ReadonlyArray<{ value: V; label: string }>, v: unknown) =>
  opts.find((o) => o.value === v)?.label;

function planLine(a: Partial<Form>) {
  if (a.plan === "one-time") return "One-Time";
  if (a.plan === "ongoing") return a.ongoingPlan ? `Ongoing · ${planNames[a.ongoingPlan]} Plan` : "Ongoing Plan";
  return dash;
}

const needsReview = (a: z.output<typeof schema>) =>
  a.ongoingPlan === "estate" || a.additionalRequests.includes("other-special-request");

export const homeWatch: ServiceModule<typeof schema> = {
  slug: "home-watch",
  schema,
  defaults: { service: "home-watch", additionalRequests: [], specialRequests: "", notes: "" },
  Questionnaire,
  incompleteMessage: "Answer the questions above to see your estimate.",
  estimateRows: (v) => {
    const rows = [
      { label: "Service", value: "Home Watch" },
      { label: "Selected Tasks", value: labelOf(visitOptions, v.visitType) ?? dash },
      { label: "Frequency", value: planLine(v) },
      { label: "Property", value: labelOf(propertyOptions, v.propertyType) ?? dash },
      { label: "ZIP Code", value: v.zip || dash },
    ];
    if (v.plan === "one-time" && v.additionalRequests?.length) {
      rows.push({ label: "Additional Requests", value: labels(requestOptions, v.additionalRequests) });
    }
    return rows;
  },
  detailRows: (a) => {
    const rows = [
      { label: "Selected Services", value: labelOf(visitOptions, a.visitType) ?? a.visitType },
      { label: "Service Plan", value: planLine(a) },
      {
        label: "Property",
        value: `${labelOf(propertyOptions, a.propertyType)} · ${labelOf(footageOptions, a.squareFootage)}`,
      },
    ];
    if (a.additionalRequests.length) {
      rows.push({ label: "Additional Requests", value: labels(requestOptions, a.additionalRequests) });
    }
    return rows;
  },
  specialInstructions: (a) => [a.specialRequests, a.notes].filter(Boolean).join(" · ") || undefined,
  priceSummaryLabel: (a) =>
    a.plan === "ongoing" && a.ongoingPlan ? `Home Watch — ${planNames[a.ongoingPlan]} Plan (monthly)` : "Home Watch — One-time visit",
  outcome: (a) => (needsReview(a) ? "request" : "booking"),
  nextSteps: (b: Booking) => {
    if (b.status !== "confirmed") {
      return [
        { title: "We'll review your request", body: "Our team checks custom plans and special requests before scheduling." },
        { title: "We'll confirm with you", body: "We'll contact you to confirm the details, timing and price." },
        { title: "Secure access arrangements", body: "We'll arrange keys and access codes with you separately and securely." },
      ];
    }
    const ongoing = b.quote.period === "per-month";
    return [
      { title: "You will receive a reminder", body: "We'll send a reminder 1–2 days before your visit." },
      {
        title: "Our property visit will take place",
        body: "We'll perform your selected property check during the scheduled visit window.",
      },
      ongoing
        ? { title: "Payment per your plan", body: "Your plan is billed monthly in advance, following the agreed terms." }
        : { title: "Payment after your visit", body: "Payment follows the agreed service terms." },
    ];
  },
};
