import { describe, expect, it } from "vitest";

import type { Booking, Catalog, CleaningAnswers } from "~/api/client";

import { cleaning } from ".";
import { cleaningSchema, rotatingDeepEligible } from "./schema";

// Cleaning's summaries don't read the catalog or the booking.
const catalog = {} as Catalog;
const booking = {} as Booking;

const sample: CleaningAnswers = {
  service: "cleaning",
  cleaningType: "standard",
  frequency: "biweekly",
  squareFeet: 2000,
  homeType: "house",
  bedrooms: 3,
  fullBathrooms: 2,
  halfBathrooms: 0,
  homeLevels: 2,
  pets: "none",
  zip: "92067",
  rotatingDeepCleaning: false,
  addOns: [],
};

describe("rotatingDeepEligible (same rule as the Go backend)", () => {
  it.each([
    ["standard", "weekly", true],
    ["standard", "biweekly", true],
    ["standard", "one-time", false],
    ["standard", "monthly", false],
    ["deep", "weekly", false],
    ["move-in-out", "biweekly", false],
    ["post-construction", "weekly", false],
    [undefined, undefined, false],
  ])("%s + %s → %s", (type, freq, want) => {
    expect(rotatingDeepEligible(type, freq)).toBe(want);
  });
});

describe("cleaningSchema", () => {
  it("accepts the mockup's sample answers", () => {
    expect(cleaningSchema.safeParse(sample).success).toBe(true);
  });

  it("rejects Rotating Deep Cleaning on an ineligible plan", () => {
    const r = cleaningSchema.safeParse({ ...sample, frequency: "monthly", rotatingDeepCleaning: true });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["rotatingDeepCleaning"]);
  });

  it("explains missing answers in plain words", () => {
    const r = cleaningSchema.safeParse({ ...sample, squareFeet: Number.NaN, bedrooms: undefined, zip: "9206" });
    const messages = Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path.join("."), i.message]));
    expect(messages).toMatchObject({
      squareFeet: "Enter your home's square footage.",
      bedrooms: "Choose the number of bedrooms.",
      zip: "Enter a 5-digit ZIP code.",
    });
  });
});

describe("cleaning module", () => {
  it("summarizes partial answers with placeholders", () => {
    const rows = Object.fromEntries(cleaning.estimateRows({ cleaningType: "deep" }, catalog).map((r) => [r.label, r.value]));
    expect(rows).toMatchObject({
      Service: "Deep Cleaning",
      Frequency: "—",
      "Home Size": "—",
      "Rotating Deep Cleaning": "Not selected",
    });
  });

  it("summarizes complete answers like the mockup", () => {
    const rows = Object.fromEntries(
      cleaning.estimateRows({ ...sample, addOns: ["inside-oven"] }, catalog).map((r) => [r.label, r.value]),
    );
    expect(rows).toMatchObject({
      Service: "Standard Cleaning",
      Frequency: "Biweekly",
      "Home Size": "2,000 sq. ft.",
      "Bedrooms / Baths": "3 / 2 full, 0 half",
      "ZIP Code": "92067",
      "Add-ons": "Inside Oven",
    });
  });

  it("only lists Rotating Deep Cleaning on confirmations where it was offered", () => {
    const labels = (a: CleaningAnswers) => cleaning.detailRows(a, booking, catalog).map((r) => r.label);
    expect(labels(sample)).toContain("Rotating Deep Cleaning");
    expect(labels({ ...sample, frequency: "monthly" })).not.toContain("Rotating Deep Cleaning");
  });
});
