import { CalendarDays, Car, ClipboardList, Gift, House, Laptop, Plane, Plus, ShoppingCart } from "lucide-react";
import { useFormContext } from "react-hook-form";
import { z } from "zod";

import type { Booking, Catalog, Schemas } from "~/api/client";
import { hoursLabel, isCount } from "~/lib/forms";
import type { ChoiceOption } from "~/ui/choices";
import { SelectField } from "~/ui/fields";
import { FormCard } from "~/ui/FormCard";

import { HoursCard, NotesCard, PillsCard, TasksCard, ZipField, labels, notesSchema, zipSchema } from "./shared";
import type { ServiceModule } from "./types";

type Task = Schemas["ConciergeTask"];
type Frequency = Schemas["ConciergeFrequency"];
type TimeOfDay = Schemas["TimeOfDay"];

// Wording from the mobile mockups. Transportation & Accompaniment is a normal
// tile, and nothing is shown between the grid and the next section.
const taskOptions: ChoiceOption<Task>[] = [
  { value: "grocery-stocking", label: "Grocery Shopping & Stocking", icon: ShoppingCart },
  { value: "errands-personal", label: "Errands & Personal Assistance", icon: ClipboardList },
  { value: "gift-purchasing", label: "Gift Purchasing & Wrapping", icon: Gift },
  { value: "vendor-scheduling", label: "Vendor Scheduling & Coordination", icon: CalendarDays },
  { value: "travel-planning", label: "Travel Preparations & Planning", icon: Plane },
  { value: "pre-arrival-preparation", label: "Pre-Arrival Home Preparation", icon: House },
  { value: "transportation-accompaniment", label: "Transportation & Accompaniment", icon: Car },
  { value: "technology-assistance", label: "Technology Assistance", icon: Laptop },
  { value: "other-special-request", label: "Other / Special Request", icon: Plus },
];

const frequencyOptions: ChoiceOption<Frequency>[] = [
  { value: "one-time", label: "One-Time" },
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "Biweekly" },
  { value: "custom", label: "Custom" },
];

const timeOptions: { value: TimeOfDay; label: string }[] = [
  { value: "morning", label: "Morning" },
  { value: "afternoon", label: "Afternoon" },
  { value: "evening", label: "Evening" },
  { value: "flexible", label: "Flexible" },
];

const schema = z.object({
  service: z.literal("concierge"),
  tasks: z
    .array(z.enum(taskOptions.map((o) => o.value) as [Task, ...Task[]]))
    .min(1, "Choose at least one thing we can help with."),
  frequency: z.enum(frequencyOptions.map((o) => o.value) as [Frequency, ...Frequency[]], {
    error: "Choose how often you'd like service.",
  }),
  hours: z.number({ error: "Choose how many hours you'd like." }).int(),
  zip: zipSchema,
  timeOfDay: z.enum(timeOptions.map((o) => o.value) as [TimeOfDay, ...TimeOfDay[]], {
    error: "Choose a preferred time of day.",
  }),
  notes: notesSchema,
});
type Form = z.input<typeof schema>;

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const _sameAsApi: Same<z.output<typeof schema>, Schemas["ConciergeAnswers"]> = true;
void _sameAsApi;

function PreferencesCard() {
  const { register, formState } = useFormContext<Form>();
  return (
    <FormCard title="Service Preferences">
      {/* items-end keeps both inputs level when a label wraps. */}
      <div className="grid grid-cols-2 items-end gap-x-3 gap-y-4">
        <ZipField />
        <SelectField
          label="Preferred Time of Day"
          placeholder="Select"
          options={timeOptions}
          error={formState.errors.timeOfDay?.message}
          {...register("timeOfDay")}
        />
      </div>
    </FormCard>
  );
}

function Questionnaire({ catalog }: { catalog: Catalog }) {
  return (
    <>
      <TasksCard name="tasks" title="What Can We Help You With?" options={taskOptions} />
      <PillsCard name="frequency" title="How Often Would You Like Service?" options={frequencyOptions} />
      <HoursCard
        title="How Many Hours Would You Like?"
        hourOptions={catalog.concierge.hourOptions}
        notice="Service duration and minimums depend on the selected request."
      />
      <PreferencesCard />
      <NotesCard label="Any special instructions for our team?" />
    </>
  );
}

const dash = "—";
const frequencyLabel = (f: unknown) => frequencyOptions.find((o) => o.value === f)?.label;

const confirmedSteps = [
  { title: "You will receive a reminder", body: "We'll send a reminder 1–2 days before your appointment." },
  { title: "Our team will arrive", body: "We'll arrive within your selected time window." },
  { title: "Payment after service", body: "Payment follows the agreed service terms. Purchases made for you are authorized separately." },
];
const requestSteps = [
  { title: "We'll review your request", body: "Special requests are checked by our team before anything is scheduled." },
  { title: "We'll confirm with you", body: "We'll contact you to confirm the details, timing and price." },
  { title: "Payment after service", body: "You won't be charged until the service is confirmed and completed." },
];

export const concierge: ServiceModule<typeof schema> = {
  slug: "concierge",
  schema,
  defaults: { service: "concierge", tasks: [], notes: "" },
  Questionnaire,
  incompleteMessage: "Answer the questions above to see your estimate.",
  estimateRows: (v) => [
    { label: "Service", value: "Concierge Services" },
    { label: "Selected Tasks", value: labels(taskOptions, v.tasks) || dash },
    { label: "Frequency", value: frequencyLabel(v.frequency) ?? dash },
    { label: "Visit Length", value: isCount(v.hours) ? hoursLabel(v.hours) : dash },
    { label: "ZIP Code", value: v.zip || dash },
  ],
  detailRows: (a) => [
    { label: "Selected Services", value: labels(taskOptions, a.tasks) },
    { label: "Frequency", value: frequencyLabel(a.frequency) ?? a.frequency },
    { label: "Preferred Time of Day", value: timeOptions.find((t) => t.value === a.timeOfDay)?.label ?? a.timeOfDay },
  ],
  visitLength: (a) => hoursLabel(a.hours),
  specialInstructions: (a) => a.notes || undefined,
  priceSummaryLabel: (a) => `Concierge Services — ${hoursLabel(a.hours)}`,
  // A special request may be outside the standard scope, so it's reviewed first.
  outcome: (a) => (a.tasks.includes("other-special-request") ? "request" : "booking"),
  nextSteps: (b: Booking) => (b.status === "confirmed" ? confirmedSteps : requestSteps),
};
