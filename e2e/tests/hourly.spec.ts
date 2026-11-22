import { expect, test } from "@playwright/test";

import { choose, completeCheckout, freshStart } from "./helpers";

// Hourly services (mobile mockups pp. 11–22 and 36–41). Each uses the
// mockup's sample answers and must show the mockup's prices.

test("home organization", async ({ page }) => {
  await freshStart(page, "/services/home-organization");
  await expect(page.getByRole("heading", { level: 1, name: "Book Your Home Organization Service" })).toBeVisible();

  await choose(page, "Closets & Wardrobes", "Kitchen & Pantry", "3 spaces", "3 hours");
  await expect(page.getByText("A minimum of 3 hours is required. Our team will focus on your priorities.")).toBeVisible();
  await page.getByLabel("Service ZIP Code").fill("92037");

  const estimate = page.getByRole("region", { name: "Your Estimate" });
  await expect(estimate.getByText("$285 – $325")).toBeVisible();
  await expect(estimate.getByText("Closets & Wardrobes, Kitchen & Pantry")).toBeVisible();

  // Optional extras don't change the price.
  await choose(page, "Donation or Disposal Assistance");
  await expect(estimate.getByText("$285 – $325")).toBeVisible();
  await page.screenshot({ path: "shots/organization-1-questionnaire.png", fullPage: true });

  await page.getByRole("button", { name: "Continue to Booking" }).click();
  await completeCheckout(page, {
    priceLabel: "Your estimated price",
    amount: "$310.00",
    submit: "Confirm Booking",
    screenshot: "shots/organization-2-checkout.png",
  });
  await expect(page.getByRole("heading", { name: "Your Booking Is Confirmed!" })).toBeVisible();
  await expect(page.getByText("Home Organization — 3 hours")).toBeVisible();
  await page.screenshot({ path: "shots/organization-3-confirmation.png", fullPage: true });
});

test("home organization requires an area", async ({ page }) => {
  await freshStart(page, "/services/home-organization");
  await choose(page, "2 spaces", "4 hours");
  await page.getByLabel("Service ZIP Code").fill("92037");
  await page.getByRole("button", { name: "Continue to Booking" }).click();
  await expect(page.getByText("Choose at least one area.")).toBeVisible();
  await expect(page).toHaveURL(/\/services\/home-organization$/);
});

test("household management", async ({ page }) => {
  await freshStart(page, "/services/household-management");
  await choose(page, "Laundry & Linen Care", "Household Scheduling & Coordination", "Weekly", "3 hours");
  await expect(page.getByText("Your estimate is based on requested hours, not selected tasks.")).toBeVisible();
  await page.getByLabel("Adults").selectOption("2");
  await page.getByLabel("Children Under 18").selectOption("0");
  await page.getByLabel("Pets").selectOption("none");
  await page.getByLabel("Service ZIP Code").fill("92037");

  const estimate = page.getByRole("region", { name: "Your Estimate" });
  await expect(estimate.getByText("$200 – $230")).toBeVisible();

  // More tasks and a bigger household don't change the hourly price.
  await choose(page, "Meal Preparation Support", "General Household Assistance");
  await page.getByLabel("Children Under 18").selectOption("3");
  await expect(estimate.getByText("$200 – $230")).toBeVisible();
  // More hours do.
  await choose(page, "4 hours");
  await expect(estimate.getByText("$200 – $230")).toHaveCount(0);
  await choose(page, "3 hours");
  await page.getByLabel("Any special instructions?").fill("Please use the side entrance.");
  await page.screenshot({ path: "shots/household-1-questionnaire.png", fullPage: true });

  await page.getByRole("button", { name: "Continue to Booking" }).click();
  await completeCheckout(page, { priceLabel: "Your estimated price", amount: "$220.00", submit: "Confirm Booking" });
  await expect(page.getByRole("heading", { name: "Your Booking Is Confirmed!" })).toBeVisible();
  await expect(page.getByText("Please use the side entrance.")).toBeVisible();
  await page.screenshot({ path: "shots/household-3-confirmation.png", fullPage: true });
});

test("concierge", async ({ page }) => {
  await freshStart(page, "/services/concierge");
  // All nine tasks, Transportation & Accompaniment included, and the next
  // section follows the grid directly.
  for (const t of [
    "Grocery Shopping & Stocking",
    "Errands & Personal Assistance",
    "Gift Purchasing & Wrapping",
    "Vendor Scheduling & Coordination",
    "Travel Preparations & Planning",
    "Pre-Arrival Home Preparation",
    "Transportation & Accompaniment",
    "Technology Assistance",
    "Other / Special Request",
  ]) {
    await expect(page.getByRole("checkbox", { name: t })).toBeEnabled();
  }

  await choose(page, "Errands & Personal Assistance", "Vendor Scheduling & Coordination", "One-Time", "2 hours");
  await page.getByLabel("Service ZIP Code").fill("92037");
  await page.getByLabel("Preferred Time of Day").selectOption("morning");
  const estimate = page.getByRole("region", { name: "Your Estimate" });
  await expect(estimate.getByText("$170 – $190")).toBeVisible();
  await page.screenshot({ path: "shots/concierge-1-questionnaire.png", fullPage: true });

  await page.getByRole("button", { name: "Continue to Booking" }).click();
  await completeCheckout(page, { priceLabel: "Your estimated price", amount: "$185.00", submit: "Confirm Booking" });
  await expect(page.getByRole("heading", { name: "Your Booking Is Confirmed!" })).toBeVisible();
  await expect(page.getByText("Morning")).toBeVisible();
});

test("concierge special request is submitted for review, not confirmed", async ({ page }) => {
  await freshStart(page, "/services/concierge");
  await choose(page, "Other / Special Request", "One-Time", "2 hours");
  await page.getByLabel("Service ZIP Code").fill("92037");
  await page.getByLabel("Preferred Time of Day").selectOption("flexible");
  await page.getByLabel("Any special instructions for our team?").fill("Pick up a framed print from the gallery.");
  await page.getByRole("button", { name: "Continue to Booking" }).click();

  await completeCheckout(page, { priceLabel: "Your estimated price", amount: "$185.00", submit: "Submit Request" });
  await expect(page.getByRole("heading", { name: "Your Request Has Been Received" })).toBeVisible();
  await expect(page.getByText("We'll review your request", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add to Calendar" })).toHaveCount(0);
  await page.screenshot({ path: "shots/concierge-3-request.png", fullPage: true });
});
