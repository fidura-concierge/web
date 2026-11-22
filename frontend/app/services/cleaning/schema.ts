import { z } from "zod";

import type { CleaningAnswers } from "~/api/client";

import { enumOf, petOptions, zipSchema } from "../shared";
import type { Same } from "../types";

import { addOnOptions, cleaningTypeOptions, frequencyOptions, homeTypeOptions } from "./options";

/**
 * Rotating Deep Cleaning is only offered with Standard Cleaning on a Weekly
 * or Biweekly plan (same rule as the Go backend).
 */
export function rotatingDeepEligible(type: string | undefined, frequency: string | undefined): boolean {
  return type === "standard" && (frequency === "weekly" || frequency === "biweekly");
}

const count = (message: string, min: number, max: number) =>
  z.number({ error: message }).int(message).min(min, message).max(max, message);

export const cleaningSchema = z
  .object({
    service: z.literal("cleaning"),
    cleaningType: enumOf(cleaningTypeOptions, "Choose a cleaning service."),
    frequency: enumOf(frequencyOptions, "Choose how often you'd like service."),
    squareFeet: z
      .number({ error: "Enter your home's square footage." })
      .int("Enter a whole number.")
      .min(300, "Enter at least 300 sq. ft.")
      .max(15000, "Enter at most 15,000 sq. ft."),
    homeType: enumOf(homeTypeOptions, "Choose a home type."),
    bedrooms: count("Choose the number of bedrooms.", 0, 10),
    fullBathrooms: count("Choose the number of full bathrooms.", 1, 10),
    halfBathrooms: count("Choose the number of half bathrooms.", 0, 5),
    homeLevels: count("Choose the number of levels.", 1, 5),
    pets: enumOf(petOptions, "Tell us about pets in the home."),
    zip: zipSchema,
    rotatingDeepCleaning: z.boolean(),
    addOns: z.array(enumOf(addOnOptions)),
  })
  .refine((a) => !a.rotatingDeepCleaning || rotatingDeepEligible(a.cleaningType, a.frequency), {
    path: ["rotatingDeepCleaning"],
    message: "Rotating Deep Cleaning is only available with Standard Cleaning on a Weekly or Biweekly plan.",
  });

export type CleaningForm = z.input<typeof cleaningSchema>;

true satisfies Same<z.output<typeof cleaningSchema>, CleaningAnswers>;
