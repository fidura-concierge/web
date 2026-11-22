import { CalendarDays, House, Shirt, ShoppingCart, Utensils, Wrench } from "lucide-react";
import { useFormContext } from "react-hook-form";
import { z } from "zod";

import type { Catalog, Schemas } from "~/api/client";
import { hoursLabel, isCount, toNumber } from "~/lib/forms";
import type { ChoiceOption } from "~/ui/choices";
import { SelectField } from "~/ui/fields";
import { FormCard } from "~/ui/FormCard";

import { petOptions } from "./cleaning/options";
import { HoursCard, NotesCard, PillsCard, TasksCard, ZipCard, labels, notesSchema, zipSchema } from "./shared";
import type { ServiceModule } from "./types";

type Task = Schemas["HouseholdTask"];
type Frequency = Schemas["HouseholdFrequency"];

const taskOptions: ChoiceOption<Task>[] = [
  { value: "laundry-linen", label: "Laundry & Linen Care", icon: Shirt },
  { value: "grocery-errands", label: "Grocery Shopping & Errands", icon: ShoppingCart },
  { value: "meal-preparation", label: "Meal Preparation Support", icon: Utensils },
  { value: "scheduling-coordination", label: "Household Scheduling & Coordination", icon: CalendarDays },
  { value: "vendor-maintenance", label: "Vendor & Maintenance Coordination", icon: Wrench },
  { value: "general-assistance", label: "General Household Assistance", icon: House },
];

const frequencyOptions: ChoiceOption<Frequency>[] = [
  { value: "one-time", label: "One-Time" },
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "Biweekly" },
  { value: "monthly", label: "Monthly" },
  { value: "custom", label: "Custom" },
];

const plural = (n: number, one: string, many: string, max: number) =>
  n >= max ? `${max}+ ${many}` : `${n} ${n === 1 ? one : many}`;
const adultsLabel = (n: number) => plural(n, "adult", "adults", 6);
const childrenLabel = (n: number) => plural(n, "child", "children", 6);
const adultOptions = [1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: adultsLabel(n) }));
const childOptions = [0, 1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: childrenLabel(n) }));

const schema = z.object({
  service: z.literal("household-management"),
  tasks: z
    .array(z.enum(taskOptions.map((o) => o.value) as [Task, ...Task[]]))
    .min(1, "Choose at least one thing we can help with."),
  frequency: z.enum(frequencyOptions.map((o) => o.value) as [Frequency, ...Frequency[]], {
    error: "Choose how often you'd like service.",
  }),
  hours: z.number({ error: "Choose how many hours to book." }).int(),
  adults: z.number({ error: "Choose the number of adults." }).int().min(1).max(6),
  children: z.number({ error: "Choose the number of children." }).int().min(0).max(6),
  pets: z.enum(["none", "one", "multiple"], { error: "Tell us about pets in the home." }),
  zip: zipSchema,
  notes: notesSchema,
});
type Form = z.input<typeof schema>;

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const _sameAsApi: Same<z.output<typeof schema>, Schemas["HouseholdManagementAnswers"]> = true;
void _sameAsApi;

function HouseholdCard() {
  const { register, formState } = useFormContext<Form>();
  const e = formState.errors;
  const number = { setValueAs: toNumber };
  return (
    <FormCard title="Tell Us About Your Household" description="These details help our team prepare for your visit.">
      <div className="grid grid-cols-2 gap-x-3 gap-y-4">
        <SelectField label="Adults" placeholder="Select" options={adultOptions} error={e.adults?.message} {...register("adults", number)} />
        <SelectField
          label="Children Under 18"
          placeholder="Select"
          options={childOptions}
          error={e.children?.message}
          {...register("children", number)}
        />
        <SelectField
          className="col-span-2"
          label="Pets"
          placeholder="Select"
          options={petOptions}
          error={e.pets?.message}
          {...register("pets")}
        />
      </div>
    </FormCard>
  );
}

function Questionnaire({ catalog }: { catalog: Catalog }) {
  return (
    <>
      <TasksCard name="tasks" title="What Would You Like Help With?" options={taskOptions} />
      <PillsCard name="frequency" title="How Often Would You Like Service?" options={frequencyOptions} />
      <HoursCard
        title="How Many Hours Would You Like to Book?"
        description="Choose a visit duration."
        hourOptions={catalog.householdManagement.hourOptions}
        notice="Your estimate is based on requested hours, not selected tasks."
      />
      <HouseholdCard />
      <ZipCard />
      <NotesCard label="Any special instructions?" />
    </>
  );
}

const dash = "—";
const frequencyLabel = (f: unknown) => frequencyOptions.find((o) => o.value === f)?.label;

export const householdManagement: ServiceModule<typeof schema> = {
  slug: "household-management",
  schema,
  defaults: { service: "household-management", tasks: [], notes: "" },
  Questionnaire,
  incompleteMessage: "Answer the questions above to see your estimate.",
  estimateRows: (v) => [
    { label: "Service", value: "Household Management" },
    { label: "Tasks", value: labels(taskOptions, v.tasks) || dash },
    { label: "Frequency", value: frequencyLabel(v.frequency) ?? dash },
    { label: "Visit Length", value: isCount(v.hours) ? hoursLabel(v.hours) : dash },
    { label: "ZIP Code", value: v.zip || dash },
  ],
  detailRows: (a) => [
    { label: "Selected Services", value: labels(taskOptions, a.tasks) },
    { label: "Frequency", value: frequencyLabel(a.frequency) ?? a.frequency },
    {
      label: "Household",
      value: `${adultsLabel(a.adults)}, ${childrenLabel(a.children)}, ${petOptions.find((p) => p.value === a.pets)?.label}`,
    },
  ],
  visitLength: (a) => hoursLabel(a.hours),
  specialInstructions: (a) => a.notes || undefined,
  priceSummaryLabel: (a) => `Household Management — ${hoursLabel(a.hours)}`,
  outcome: "booking",
  nextSteps: () => [
    { title: "You will receive a reminder", body: "We'll send a reminder 1–2 days before your appointment." },
    { title: "Our team will arrive", body: "We'll arrive within your selected time window and work through your priorities." },
    { title: "Payment after service", body: "Payment follows the agreed service terms." },
  ],
};
