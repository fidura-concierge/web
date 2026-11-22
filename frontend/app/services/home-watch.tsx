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
import { useFormContext, useWatch } from "react-hook-form";
import { z } from "zod";

import type { Booking, Catalog, Schemas } from "~/api/client";
import { formatCentsShort } from "~/lib/money";
import type { ChoiceOption } from "~/ui/choices";
import { SelectField, TextAreaField } from "~/ui/fields";
import { FormCard } from "~/ui/FormCard";

import {
  NotesCard,
  PillsField,
  TilesField,
  ZipField,
  dash,
  enumOf,
  labelOf,
  labels,
  notesSchema,
  zipSchema,
} from "./shared";
import type { Same, ServiceModule } from "./types";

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
    visitType: enumOf(visitOptions, "Choose a visit type."),
    plan: enumOf(planKindOptions, "Choose One-Time or Ongoing Plan."),
    ongoingPlan: z.enum(["essential", "complete", "signature", "estate"]).optional(),
    propertyType: enumOf(propertyOptions, "Choose a property type."),
    squareFootage: enumOf(footageOptions, "Choose the approximate square footage."),
    zip: zipSchema,
    additionalRequests: z.array(enumOf(requestOptions)),
    specialRequests: notesSchema,
    notes: notesSchema,
  })
  .refine((a) => a.plan !== "ongoing" || a.ongoingPlan !== undefined, {
    path: ["ongoingPlan"],
    message: "Choose a Home Watch plan.",
  });
type Form = z.input<typeof schema>;

true satisfies Same<z.output<typeof schema>, Schemas["HomeWatchAnswers"]>;

function planPrice(p: Schemas["HomeWatchPlanInfo"]) {
  return `${p.startingAt ? "From " : ""}${formatCentsShort(p.monthlyPriceCents)} / month`;
}

function PlanCard({ catalog }: { catalog: Catalog }) {
  const plan = useWatch<Form, "plan">({ name: "plan" });
  const planOptions: ChoiceOption<Plan>[] = catalog.homeWatch.plans.map((p) => ({
    value: p.id,
    label: `${p.name} Plan`,
    description: p.requiresReview ? `${planPrice(p)} · custom plan, confirmed by our team` : planPrice(p),
  }));
  return (
    <FormCard title="Select Your Service Plan">
      <PillsField name="plan" legend="Service plan" options={planKindOptions} />
      {plan === "ongoing" && <TilesField name="ongoingPlan" legend="Home Watch plan" columns={1} options={planOptions} />}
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
  const { register, formState } = useFormContext<Form>();
  return (
    <FormCard
      title="Additional Requests (One-Time Only)"
      description="Available for one-time visits. Ongoing Plans include their applicable benefits."
    >
      <TilesField multiple name="additionalRequests" legend="Additional requests" options={requestOptions} />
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
        <TilesField name="visitType" legend="Visit type" options={visitOptions} />
      </FormCard>
      <PlanCard catalog={catalog} />
      <PropertyCard />
      {plan === "one-time" && <RequestsCard />}
      <NotesCard label="Any specific instructions for our team?" help={NO_CODES} />
    </>
  );
}

const planInfo = (catalog: Catalog, id: Plan | undefined) => catalog.homeWatch.plans.find((p) => p.id === id);

function planLine(a: Partial<Form>, catalog: Catalog) {
  if (a.plan === "one-time") return "One-Time";
  if (a.plan === "ongoing") {
    const plan = planInfo(catalog, a.ongoingPlan);
    return plan ? `Ongoing · ${plan.name} Plan` : "Ongoing Plan";
  }
  return dash;
}

export const homeWatch: ServiceModule<typeof schema> = {
  slug: "home-watch",
  schema,
  defaults: { service: "home-watch", additionalRequests: [], specialRequests: "", notes: "" },
  Questionnaire,
  incompleteMessage: "Answer the questions above to see your estimate.",
  estimateRows: (v, catalog) => {
    const rows = [
      { label: "Service", value: "Home Watch" },
      { label: "Selected Tasks", value: labelOf(visitOptions, v.visitType) ?? dash },
      { label: "Frequency", value: planLine(v, catalog) },
      { label: "Property", value: labelOf(propertyOptions, v.propertyType) ?? dash },
      { label: "ZIP Code", value: v.zip || dash },
    ];
    if (v.plan === "one-time" && v.additionalRequests?.length) {
      rows.push({ label: "Additional Requests", value: labels(requestOptions, v.additionalRequests) });
    }
    return rows;
  },
  detailRows: (a, _booking, catalog) => {
    const rows = [
      { label: "Selected Services", value: labelOf(visitOptions, a.visitType) ?? a.visitType },
      { label: "Service Plan", value: planLine(a, catalog) },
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
  priceSummaryLabel: (a, catalog) => {
    const plan = a.plan === "ongoing" ? planInfo(catalog, a.ongoingPlan) : undefined;
    return plan ? `Home Watch — ${plan.name} Plan (monthly)` : "Home Watch — One-time visit";
  },
  // Same rule as the server: a plan the catalog marks for review (Estate), or a special request.
  needsReview: (a, catalog) =>
    a.plan === "ongoing"
      ? (planInfo(catalog, a.ongoingPlan)?.requiresReview ?? false)
      : a.additionalRequests.includes("other-special-request"),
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
