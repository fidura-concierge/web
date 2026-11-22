import { Bed, Box, CookingPot, FileText, House, ShoppingCart, Sofa, Users } from "lucide-react";
import { z } from "zod";

import type { Catalog, Schemas } from "~/api/client";
import { hoursLabel, isCount } from "~/lib/forms";
import type { ChoiceOption } from "~/ui/choices";
import { Hanger } from "~/ui/icons";

import { HoursCard, PillsCard, TasksCard, ZipCard, labels, zipSchema } from "./shared";
import type { ServiceModule } from "./types";

type Area = Schemas["OrganizationArea"];
type Extra = Schemas["OrganizationExtra"];

const areaOptions: ChoiceOption<Area>[] = [
  { value: "closets-wardrobes", label: "Closets & Wardrobes", icon: Hanger },
  { value: "kitchen-pantry", label: "Kitchen & Pantry", icon: CookingPot },
  { value: "bedrooms", label: "Bedrooms", icon: Bed },
  { value: "living-spaces", label: "Living Spaces", icon: Sofa },
  { value: "garage-storage", label: "Garage & Storage", icon: Box },
  { value: "home-office", label: "Home Office", icon: FileText },
  { value: "kids-rooms", label: "Kids' Rooms", icon: Users },
  { value: "entire-home", label: "Entire Home", icon: House },
];

const extraOptions: ChoiceOption<Extra>[] = [
  { value: "donation-disposal", label: "Donation or Disposal Assistance", icon: Box },
  { value: "organizing-products", label: "Organizing Products & Supplies", icon: ShoppingCart },
];

const spacesLabel = (n: number) => (n >= 5 ? "5+ spaces" : `${n} ${n === 1 ? "space" : "spaces"}`);
const spaceOptions = [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: spacesLabel(n) }));

const schema = z.object({
  service: z.literal("home-organization"),
  areas: z.array(z.enum(areaOptions.map((o) => o.value) as [Area, ...Area[]])).min(1, "Choose at least one area."),
  spaces: z.number({ error: "Choose how many spaces." }).int().min(1).max(5),
  hours: z.number({ error: "Choose how much time to book." }).int(),
  additionalServices: z.array(z.enum(extraOptions.map((o) => o.value) as [Extra, ...Extra[]])),
  zip: zipSchema,
});
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const _sameAsApi: Same<z.output<typeof schema>, Schemas["HomeOrganizationAnswers"]> = true;
void _sameAsApi;

function Questionnaire({ catalog }: { catalog: Catalog }) {
  const cfg = catalog.homeOrganization;
  return (
    <>
      <TasksCard name="areas" title="What Would You Like Organized?" options={areaOptions} />
      <PillsCard
        name="spaces"
        numeric
        title="How Many Spaces?"
        description="Count each closet, pantry, room, or area."
        options={spaceOptions}
      />
      <HoursCard
        title="How Much Time Would You Like to Book?"
        description="Choose the duration for each visit."
        hourOptions={cfg.hourOptions}
        notice={`A minimum of ${hoursLabel(Math.min(...cfg.hourOptions))} is required. Our team will focus on your priorities.`}
      />
      <TasksCard
        name="additionalServices"
        title="Additional Services (Optional)"
        description={null}
        options={extraOptions}
      />
      <ZipCard />
    </>
  );
}

const dash = "—";

export const homeOrganization: ServiceModule<typeof schema> = {
  slug: "home-organization",
  schema,
  defaults: { service: "home-organization", areas: [], additionalServices: [] },
  Questionnaire,
  incompleteMessage: "Choose areas, spaces, time and your ZIP code to see your estimate.",
  estimateRows: (v) => [
    { label: "Service", value: "Home Organization" },
    { label: "Areas", value: labels(areaOptions, v.areas) || dash },
    { label: "Number of Spaces", value: isCount(v.spaces) ? spacesLabel(v.spaces) : dash },
    { label: "Visit Length", value: isCount(v.hours) ? hoursLabel(v.hours) : dash },
    { label: "ZIP Code", value: v.zip || dash },
  ],
  detailRows: (a) => {
    const rows = [
      { label: "Selected Services", value: labels(areaOptions, a.areas) },
      { label: "Number of Spaces", value: spacesLabel(a.spaces) },
      { label: "Frequency", value: "One-Time" },
    ];
    if (a.additionalServices.length) {
      rows.push({ label: "Additional Services", value: labels(extraOptions, a.additionalServices) });
    }
    return rows;
  },
  visitLength: (a) => hoursLabel(a.hours),
  priceSummaryLabel: (a) => `Home Organization — ${hoursLabel(a.hours)}`,
  outcome: "booking",
  nextSteps: () => [
    { title: "You will receive a reminder", body: "We'll send a reminder 1–2 days before your appointment." },
    { title: "Our team will arrive", body: "Our organizers will arrive within your selected time window and focus on your priorities." },
    { title: "Payment after service", body: "Payment follows the agreed service terms." },
  ],
};
