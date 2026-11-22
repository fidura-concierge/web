import { expect, test } from "@playwright/test";

import { choose, consent, fillDetails, pickFirstSlot } from "./helpers";

// The full Cleaning flow from the mobile mockups (pp. 4–10), with
// screenshots saved for side-by-side comparison.
test("cleaning: questionnaire → checkout → confirmation", async ({ page }) => {
  await page.goto("/services/cleaning");

  await expect(page.getByRole("heading", { level: 1, name: "Book Your Cleaning Service" })).toBeVisible();
  await expect(page.getByText("Answer the questions above to see your estimate.")).toBeVisible();
  await page.screenshot({ path: "shots/cleaning-1-empty.png", fullPage: true });

  // Service and frequency.
  await choose(page, "Standard Cleaning", "Biweekly");

  // Rotating Deep Cleaning: visible for Standard + Biweekly; disclosure is independent.
  const rotating = page.getByRole("checkbox", { name: /Add Rotating Deep Cleaning/ });
  await expect(rotating).toBeVisible();
  await page.getByRole("button", { name: "What's Included? Learn More" }).click();
  await expect(page.getByText("This does not mean a full-home deep cleaning at every visit.")).toBeVisible();
  await expect(rotating).not.toBeChecked();

  // Home details.
  await page.getByLabel("Square Footage").fill("2,000");
  await page.getByLabel("Home Type").selectOption("house");
  await page.getByLabel("Bedrooms").selectOption("3");
  await page.getByLabel("Full Bathrooms").selectOption("2");
  await page.getByLabel("Half Bathrooms").selectOption("0");
  await page.getByLabel("Home Levels").selectOption("2");
  await page.getByLabel("Pets").selectOption("none");
  await page.getByLabel("ZIP Code").fill("92067");

  // The mockup's sample answers give the mockup's estimate.
  const estimate = page.getByRole("region", { name: "Your Estimate" });
  await expect(estimate.getByText("$200 – $240")).toBeVisible();
  await page.screenshot({ path: "shots/cleaning-2-estimate.png", fullPage: true });

  // The upgrade changes the price; unchecking restores it.
  await rotating.check();
  await expect(estimate.getByText("$220 – $265")).toBeVisible();
  await rotating.uncheck();
  await expect(estimate.getByText("$200 – $240")).toBeVisible();

  // Monthly hides and clears the upgrade.
  await rotating.check();
  await choose(page, "Monthly");
  await expect(rotating).toBeHidden();
  await expect(estimate.getByText("Not selected")).toBeVisible();
  await choose(page, "Biweekly");
  await expect(rotating).not.toBeChecked();
  await expect(estimate.getByText("$200 – $240")).toBeVisible();

  // Checkout.
  await page.getByRole("button", { name: "Continue to Booking" }).click();
  await expect(page).toHaveURL(/\/services\/cleaning\/checkout$/);
  await expect(page.getByRole("banner")).toHaveCount(0); // no site header or logo in checkout
  await expect(page.getByText("Your estimated price")).toBeVisible();

  await pickFirstSlot(page);
  await expect(page.getByText("Your final price")).toBeVisible();
  await expect(page.getByText("$235.00")).toBeVisible();
  await page.screenshot({ path: "shots/cleaning-3-checkout.png", fullPage: true });

  // Submitting empty contact details shows field errors and books nothing.
  await page.getByRole("button", { name: "Confirm Booking" }).click();
  await expect(page.getByText("Enter your street address.")).toBeVisible();
  await expect(page.getByText("Please agree to the Service Terms and Cancellation Policy.")).toBeVisible();

  await fillDetails(page);
  await consent(page);
  await page.getByRole("button", { name: "Confirm Booking" }).click();

  // Confirmation comes from the server and survives a reload.
  await expect(page).toHaveURL(/\/services\/cleaning\/confirmation\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Your Booking Is Confirmed!" })).toBeVisible();
  await expect(page.getByText(/^FCG-\d{6}$/)).toBeVisible();
  await expect(page.getByText("Standard Cleaning", { exact: true })).toBeVisible();
  await page.screenshot({ path: "shots/cleaning-4-confirmation.png", fullPage: true });

  await page.reload();
  await expect(page.getByRole("heading", { name: "Your Booking Is Confirmed!" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add to Calendar" })).toHaveAttribute("href", /calendar\.ics$/);
});
