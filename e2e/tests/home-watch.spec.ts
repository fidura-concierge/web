import { expect, test } from "@playwright/test";

import { choose, completeCheckout, freshStart } from "./helpers";

// Home Watch (mobile mockups pp. 30–35, guide Prompt 10).

type Page = import("@playwright/test").Page;

/** Plan tiles carry a price line, so match the label's start. */
async function choosePlan(page: Page, name: string) {
  await page.locator("label").filter({ hasText: new RegExp(`^${name} Plan`) }).click();
}

async function property(page: Page) {
  await page.getByLabel("Property Type").selectOption("single-family");
  await page.getByLabel("Approximate Square Footage").selectOption("2500-3000");
  await page.getByLabel("Service ZIP Code").fill("92037");
}

test("home watch one-time visit", async ({ page }) => {
  await freshStart(page, "/services/home-watch");
  await expect(page.getByText("Monthly", { exact: true })).toHaveCount(0); // the toggle says "Ongoing Plan"
  await choose(page, "Routine Property Check", "One-Time");
  await property(page);

  // One-time extras appear only for One-Time.
  await expect(page.getByRole("heading", { name: "Additional Requests (One-Time Only)" })).toBeVisible();
  await choose(page, "Mail & Package Collection");

  const estimate = page.getByRole("region", { name: "Your Estimate" });
  await expect(estimate.getByText("$85 – $110")).toBeVisible();
  await expect(estimate.getByText("Mail & Package Collection")).toBeVisible();
  await page.screenshot({ path: "shots/homewatch-1-questionnaire.png", fullPage: true });

  await page.getByRole("button", { name: "Continue to Booking" }).click();
  await completeCheckout(page, { priceLabel: "Your final price", amount: "$100.00", submit: "Confirm Booking" });
  await expect(page.getByRole("heading", { name: "Your Booking Is Confirmed!" })).toBeVisible();
  await expect(page.getByText("Home Watch — One-time visit")).toBeVisible();
  await page.screenshot({ path: "shots/homewatch-3-confirmation.png", fullPage: true });
});

test("home watch ongoing plan hides and clears one-time extras", async ({ page }) => {
  await freshStart(page, "/services/home-watch");
  await choose(page, "Routine Property Check", "One-Time");
  await property(page);
  await choose(page, "Plant Check");
  await page.getByLabel("Special Requests").fill("Water the orchids");

  await choose(page, "Ongoing Plan");
  await expect(page.getByRole("heading", { name: "Additional Requests (One-Time Only)" })).toHaveCount(0);
  await choosePlan(page, "Essential");

  const estimate = page.getByRole("region", { name: "Your Estimate" });
  await expect(estimate.getByText("$139 / month")).toBeVisible();
  await expect(estimate.getByText("Billed monthly in advance")).toBeVisible();
  await expect(estimate.getByText("Plant Check")).toHaveCount(0);

  // Back to One-Time: the cleared extras stay cleared.
  await choose(page, "One-Time");
  await expect(page.getByRole("checkbox", { name: "Plant Check" })).not.toBeChecked();
  await expect(page.getByLabel("Special Requests")).toHaveValue("");

  await choose(page, "Ongoing Plan");
  await choosePlan(page, "Essential");
  await page.getByRole("button", { name: "Continue to Booking" }).click();
  await completeCheckout(page, {
    priceLabel: "Your final price",
    amount: "$139.00 / month",
    submit: "Confirm Booking",
    screenshot: "shots/homewatch-2-checkout-plan.png",
  });
  await expect(page.getByRole("heading", { name: "Your Booking Is Confirmed!" })).toBeVisible();
  await expect(page.getByText("Billed in advance", { exact: true })).toBeVisible();
  await expect(page.getByText("Payment per your plan")).toBeVisible();
});

test("home watch estate plan is a request", async ({ page }) => {
  await freshStart(page, "/services/home-watch");
  await choose(page, "Pre-Arrival Check", "Ongoing Plan");
  await choosePlan(page, "Estate");
  await property(page);
  await expect(page.getByRole("region", { name: "Your Estimate" }).getByText("From $675 / month")).toBeVisible();
  await page.getByRole("button", { name: "Continue to Booking" }).click();
  await completeCheckout(page, { priceLabel: "Your estimated price", amount: "From $675.00 / month", submit: "Submit Request" });
  await expect(page.getByRole("heading", { name: "Your Request Has Been Received" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add to Calendar" })).toHaveCount(0);
});
