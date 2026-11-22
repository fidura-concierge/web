import { z } from "zod";

import type { CleaningAnswers } from "~/api/client";

export const cleaningTypes = ["standard", "deep", "move-in-out", "post-construction"] as const;
export const frequencies = ["one-time", "weekly", "biweekly", "monthly"] as const;
export const homeTypes = ["house", "townhouse", "condo", "apartment"] as const;
export const petCounts = ["none", "one", "multiple"] as const;
export const addOns = ["inside-oven", "inside-refrigerator", "interior-windows"] as const;

export type CleaningType = (typeof cleaningTypes)[number];
export type Frequency = (typeof frequencies)[number];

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
    cleaningType: z.enum(cleaningTypes, { error: "Choose a cleaning service." }),
    frequency: z.enum(frequencies, { error: "Choose how often you'd like service." }),
    squareFeet: z
      .number({ error: "Enter your home's square footage." })
      .int("Enter a whole number.")
      .min(300, "Enter at least 300 sq. ft.")
      .max(15000, "Enter at most 15,000 sq. ft."),
    homeType: z.enum(homeTypes, { error: "Choose a home type." }),
    bedrooms: count("Choose the number of bedrooms.", 0, 10),
    fullBathrooms: count("Choose the number of full bathrooms.", 1, 10),
    halfBathrooms: count("Choose the number of half bathrooms.", 0, 5),
    homeLevels: count("Choose the number of levels.", 1, 5),
    pets: z.enum(petCounts, { error: "Tell us about pets in the home." }),
    zip: z.string({ error: "Enter a 5-digit ZIP code." }).regex(/^\d{5}$/, "Enter a 5-digit ZIP code."),
    rotatingDeepCleaning: z.boolean(),
    addOns: z.array(z.enum(addOns)),
  })
  .refine((a) => !a.rotatingDeepCleaning || rotatingDeepEligible(a.cleaningType, a.frequency), {
    path: ["rotatingDeepCleaning"],
    message: "Rotating Deep Cleaning is only available with Standard Cleaning on a Weekly or Biweekly plan.",
  });

export type CleaningForm = z.input<typeof cleaningSchema>;

// Compile-time check: the schema's output is exactly the API's CleaningAnswers.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const _sameAsApi: Same<z.output<typeof cleaningSchema>, CleaningAnswers> = true;
void _sameAsApi;
