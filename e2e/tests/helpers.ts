import { type Page, expect } from "@playwright/test";

/** Opens a questionnaire with no saved progress. */
export async function freshStart(page: Page, path: string) {
  await page.goto(path);
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
}

/** Clicks a tile or pill by its exact visible label. */
export async function choose(page: Page, ...labels: string[]) {
  for (const label of labels) {
    await page.getByText(label, { exact: true }).click();
  }
}

/**
 * Picks the first open date and window, checks the price card, fills the
 * address and contact details, consents and submits.
 */
export async function completeCheckout(
  page: Page,
  opts: {
    priceLabel: string;
    amount: string;
    submit: string;
    screenshot?: string;
    /** Fills service-specific checkout sections before submitting. */
    extra?: (page: Page) => Promise<void>;
  },
) {
  await expect(page.getByRole("banner")).toHaveCount(0);
  await page.getByLabel("Preferred Date").selectOption({ index: 1 });
  await page.getByLabel("Preferred Arrival Window").selectOption({ index: 1 });
  const price = page.getByRole("region", { name: opts.priceLabel });
  await expect(price.getByText(opts.amount)).toBeVisible();
  if (opts.screenshot) await page.screenshot({ path: opts.screenshot, fullPage: true });

  await page.getByLabel("Street address").fill("1234 Example Drive");
  await page.getByLabel("City").fill("San Diego");
  await page.getByLabel("Full Name").fill("Test Customer");
  await page.getByLabel("Email Address").fill("test.customer@example.com");
  await page.getByLabel("Phone Number").fill("858-555-0100");
  if (opts.extra) await opts.extra(page);
  await page.getByRole("checkbox", { name: /Service Terms/ }).check();
  await page.getByRole("checkbox", { name: /authorize Fidura/ }).check();
  await page.getByRole("button", { name: opts.submit }).click();
  await expect(page).toHaveURL(/\/confirmation\/[0-9a-f-]{36}$/);
}
