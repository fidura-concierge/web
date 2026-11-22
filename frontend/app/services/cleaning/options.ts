import { Box, CookingPot, House, Refrigerator, Sparkle, Wrench } from "lucide-react";

import type { ChoiceOption } from "~/ui/choices";

import type { CleaningType, Frequency } from "./schema";

/** Labels and icons as written in the mobile mockups. */
export const cleaningTypeOptions: ChoiceOption<CleaningType>[] = [
  { value: "standard", label: "Standard Cleaning", icon: House },
  { value: "deep", label: "Deep Cleaning", icon: Sparkle },
  { value: "move-in-out", label: "Move-In / Move-Out", icon: Box },
  { value: "post-construction", label: "Post-Construction Cleaning", icon: Wrench },
];

export const frequencyOptions: ChoiceOption<Frequency>[] = [
  { value: "one-time", label: "One-Time" },
  { value: "weekly", label: "Weekly" },
  { value: "biweekly", label: "Biweekly" },
  { value: "monthly", label: "Monthly" },
];

export const addOnOptions: ChoiceOption<"inside-oven" | "inside-refrigerator" | "interior-windows">[] = [
  { value: "inside-oven", label: "Inside Oven", icon: CookingPot },
  { value: "inside-refrigerator", label: "Inside Refrigerator", icon: Refrigerator },
  { value: "interior-windows", label: "Interior Windows", icon: House },
];

export const homeTypeOptions = [
  { value: "house", label: "House" },
  { value: "townhouse", label: "Townhouse" },
  { value: "condo", label: "Condo" },
  { value: "apartment", label: "Apartment" },
];

export const petOptions = [
  { value: "none", label: "No pets" },
  { value: "one", label: "1 pet" },
  { value: "multiple", label: "2+ pets" },
];

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ value: String(from + i), label: String(from + i) }));

export const bedroomOptions = range(0, 8);
export const fullBathroomOptions = range(1, 6);
export const halfBathroomOptions = range(0, 4);
export const levelOptions = range(1, 4);

export function labelOf<V extends string>(options: ReadonlyArray<{ value: V; label: string }>, value: unknown) {
  return options.find((o) => o.value === value)?.label;
}
