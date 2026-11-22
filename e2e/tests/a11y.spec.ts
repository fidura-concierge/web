import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test } from "@playwright/test";

import { bookViaApi, openCleaningCheckout, questionnaires } from "./qa-helpers";

// Automated WCAG 2.1 A/AA checks with axe on every page type, plus a
// keyboard-only pass. (Automated checks catch a subset of issues; they don't
// replace a screen-reader review.)

async function violations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

test("homepage and menu", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Our Services" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.getByRole("button", { name: "Menu" }).click();
  expect(await violations(page)).toEqual([]);
});

for (const q of questionnaires) {
  test(`questionnaire ${q.path}`, async ({ page }) => {
    await page.goto(q.path);
    await page.evaluate(() => sessionStorage.clear());
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: q.title })).toBeVisible();
    await q.reveal?.(page);
    expect(await violations(page)).toEqual([]);

    // With every validation error showing.
    await page.getByRole("button", { name: "Continue to Booking" }).click();
    expect(await violations(page)).toEqual([]);
  });
}

test("checkout, including validation errors", async ({ page }) => {
  await openCleaningCheckout(page);
  expect(await violations(page)).toEqual([]);
  await page.getByRole("button", { name: "Confirm Booking" }).click();
  await expect(page.getByText("Enter your street address.")).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("confirmation", async ({ page }) => {
  await page.goto(await bookViaApi(page));
  await expect(page.getByRole("heading", { name: "Your Booking Is Confirmed!" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("keyboard only: choose tiles and pills, open the disclosure", async ({ page }) => {
  await page.goto("/services/cleaning");
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();

  // Tab into the first tile group; arrows move between radios, as native radios do.
  const standard = page.getByRole("radio", { name: "Standard Cleaning" });
  for (let i = 0; i < 20 && !(await standard.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
  }
  await expect(standard).toBeFocused();
  await page.keyboard.press("Space");
  await expect(standard).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Deep Cleaning" })).toBeChecked();
  await page.keyboard.press("ArrowLeft");
  await expect(standard).toBeChecked();

  // Next stop is the frequency pills.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "One-Time" })).toBeFocused();
  await page.keyboard.press("ArrowRight"); // Weekly
  await expect(page.getByRole("radio", { name: "Weekly", exact: true })).toBeChecked();

  // Rotating Deep Cleaning checkbox, then the independent disclosure.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("checkbox", { name: /Add Rotating Deep Cleaning/ })).toBeFocused();
  await page.keyboard.press("Tab");
  const disclosure = page.getByRole("button", { name: "What's Included? Learn More" });
  await expect(disclosure).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Hide Details" })).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("checkbox", { name: /Add Rotating Deep Cleaning/ })).not.toBeChecked();
});
