import { type Page, expect, test } from "@playwright/test";

import { choose, completeCheckout, freshStart } from "./helpers";

// Home Care & Senior Support (mobile mockups pp. 23–29, guide Prompt 09).

async function recipient(page: Page) {
  await expect(page.getByRole("heading", { name: "Step 4: Care Recipient Information" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Step 5: Additional Notes/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Step 6: Secure Payment" })).toBeVisible();
  await page.getByLabel("First Name").fill("Mary");
  await page.getByLabel("Last Name").fill("Smith");
  await page.getByLabel("Relationship").selectOption("parent");
  await page.getByLabel(/Notes for our care team/).fill("Prefers afternoon walks.");
}

test("home care ongoing care is a request, never 'booked'", async ({ page }) => {
  await freshStart(page, "/services/home-care");
  await choose(page, "Companionship & Activities", "Meals & Hydration");

  // Explore Care Packages sits right after the needs and before Care Schedule, and is always visible.
  const order = await page.locator("main h2").allTextContents();
  const i = order.indexOf("Explore Care Packages");
  expect(order[i - 1]).toBe("What Kind of Help Is Needed?");
  expect(order[i + 1]).toBe("Care Schedule");
  await expect(
    page.getByText("Looking for ongoing care? Explore our four care packages to find the level of support that best fits your needs."),
  ).toBeVisible();

  // Opening it lists four packages; choosing one is optional.
  await page.getByRole("button", { name: "View Care Packages" }).click();
  await expect(page.getByRole("radio", { name: "No package preference" })).toBeChecked();
  for (const name of ["Care Package A", "Care Package B", "Care Package C", "Care Package D"]) {
    await expect(page.getByRole("radio", { name: new RegExp(name) })).toBeVisible();
  }

  await choose(page, "Ongoing Care");
  await page.getByLabel("Frequency").selectOption("3");
  await page.getByLabel("Hours Per Visit").selectOption("4");
  await page.getByLabel("Service ZIP Code").fill("92037");

  const estimate = page.getByRole("region", { name: "Your Estimate" });
  await expect(estimate.getByText("$160 – $190")).toBeVisible();
  await expect(estimate.getByText("3 days per week")).toBeVisible();
  await page.screenshot({ path: "shots/homecare-1-questionnaire.png", fullPage: true });

  await page.getByRole("button", { name: "Continue to Booking" }).click();
  await completeCheckout(page, {
    priceLabel: "Preliminary estimate",
    amount: "$176.00",
    submit: "Submit Request",
    extra: recipient,
    screenshot: "shots/homecare-2-checkout.png",
  });

  await expect(page.getByRole("heading", { name: "Your Care Request Has Been Received" })).toBeVisible();
  await expect(page.getByText("Your Care Appointment Is Booked!")).toHaveCount(0);
  await expect(page.getByText("Initial Care Assessment", { exact: true })).toBeVisible();
  await expect(page.getByText("Mary Smith (Parent or loved one)")).toBeVisible();
  await expect(page.getByText("Prefers afternoon walks.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Add to Calendar" })).toHaveCount(0);
  await page.screenshot({ path: "shots/homecare-3-confirmation.png", fullPage: true });
});

test("home care 'Not Sure Yet' has no made-up price", async ({ page }) => {
  await freshStart(page, "/services/home-care");
  await choose(page, "Mobility & Transfers", "Not Sure Yet");
  await expect(page.getByLabel("Hours Per Visit")).toHaveCount(0);
  await page.getByLabel("Service ZIP Code").fill("92037");
  await expect(page.getByRole("region", { name: "Your Estimate" }).getByText("After assessment")).toBeVisible();

  await page.getByRole("button", { name: "Continue to Booking" }).click();
  await completeCheckout(page, {
    priceLabel: "Preliminary estimate",
    amount: "After assessment",
    submit: "Submit Request",
    extra: recipient,
  });
  await expect(page.getByRole("heading", { name: "Your Care Request Has Been Received" })).toBeVisible();
  await expect(page.getByText("Home Care — initial assessment")).toBeVisible();
});

test("home care checkout requires the care recipient", async ({ page }) => {
  await freshStart(page, "/services/home-care");
  await choose(page, "Medication Reminders", "One-Time");
  await page.getByLabel("Hours Per Visit").selectOption("2");
  await page.getByLabel("Service ZIP Code").fill("92037");
  await page.getByRole("button", { name: "Continue to Booking" }).click();
  await page.getByRole("button", { name: "Submit Request" }).click();
  await expect(page.getByText("Enter the care recipient's first name.")).toBeVisible();
  await expect(page.getByText("Choose your relationship to the care recipient.")).toBeVisible();
});
