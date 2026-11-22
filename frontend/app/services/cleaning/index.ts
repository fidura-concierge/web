import type { ServiceModule } from "../types";

import {
  addOnOptions,
  cleaningTypeOptions,
  frequencyOptions,
  homeTypeOptions,
  labelOf,
} from "./options";
import { CleaningQuestionnaire } from "./Questionnaire";
import { type CleaningForm, cleaningSchema, rotatingDeepEligible } from "./schema";

const dash = "—";
const isCount = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

function homeSize(v: Partial<CleaningForm>) {
  return isCount(v.squareFeet) ? `${v.squareFeet.toLocaleString("en-US")} sq. ft.` : dash;
}

function bedsBaths(v: Partial<CleaningForm>) {
  if (!isCount(v.bedrooms) || !isCount(v.fullBathrooms)) return dash;
  const half = isCount(v.halfBathrooms) ? v.halfBathrooms : 0;
  return `${v.bedrooms} / ${v.fullBathrooms} full, ${half} half`;
}

function addOnList(values: readonly string[] | undefined) {
  return (values ?? []).map((a) => labelOf(addOnOptions, a)).join(", ");
}

export const cleaning: ServiceModule<typeof cleaningSchema> = {
  slug: "cleaning",
  schema: cleaningSchema,
  defaults: { service: "cleaning", rotatingDeepCleaning: false, addOns: [] },
  Questionnaire: CleaningQuestionnaire,
  incompleteMessage: "Answer the questions above to see your estimate.",

  // Mobile mockup rows; add-ons appear once chosen.
  estimateRows: (v) => {
    const rows = [
      { label: "Service", value: labelOf(cleaningTypeOptions, v.cleaningType) ?? dash },
      { label: "Frequency", value: labelOf(frequencyOptions, v.frequency) ?? dash },
      { label: "Home Size", value: homeSize(v) },
      { label: "Bedrooms / Baths", value: bedsBaths(v) },
      { label: "ZIP Code", value: v.zip || dash },
      { label: "Rotating Deep Cleaning", value: v.rotatingDeepCleaning ? "Selected" : "Not selected" },
    ];
    if (v.addOns?.length) rows.push({ label: "Add-ons", value: addOnList(v.addOns) });
    return rows;
  },

  detailRows: (a) => {
    const rows = [
      { label: "Selected Services", value: labelOf(cleaningTypeOptions, a.cleaningType) ?? a.cleaningType },
      { label: "Frequency", value: labelOf(frequencyOptions, a.frequency) ?? a.frequency },
      { label: "Home", value: `${homeSize(a)} · ${labelOf(homeTypeOptions, a.homeType)}` },
      { label: "Bedrooms / Baths", value: bedsBaths(a) },
    ];
    if (rotatingDeepEligible(a.cleaningType, a.frequency)) {
      rows.push({ label: "Rotating Deep Cleaning", value: a.rotatingDeepCleaning ? "Yes" : "No" });
    }
    if (a.addOns.length) rows.push({ label: "Add-ons", value: addOnList(a.addOns) });
    return rows;
  },

  priceSummaryLabel: (a) => `Cleaning — ${labelOf(cleaningTypeOptions, a.cleaningType)}`,

  outcome: "booking",

  nextSteps: () => [
    { title: "You will receive a reminder", body: "We'll send a reminder 1–2 days before your appointment." },
    { title: "Our team will arrive", body: "Your cleaners will arrive within your selected time window." },
    { title: "Payment after service", body: "Payment follows the agreed service terms." },
  ],
};
