import { expect, test } from "@playwright/test";

import { bookViaApi, layoutProblems, openCleaningCheckout, questionnaires } from "./qa-helpers";

// Phone widths from the guide (Prompt 13/16). No page may scroll sideways and
// no tile, pill, heading or summary text may overflow its box.
const widths = [320, 360, 390, 430];

for (const width of widths) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 760 } });

    test("homepage", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("heading", { name: "Our Services" })).toBeVisible();
      expect(await layoutProblems(page)).toEqual([]);
    });

    for (const q of questionnaires) {
      test(q.path, async ({ page }) => {
        await page.goto(q.path);
        await page.evaluate(() => sessionStorage.clear());
        await page.reload();
        await expect(page.getByRole("heading", { level: 1, name: q.title })).toBeVisible();
        await q.reveal?.(page);
        expect(await layoutProblems(page)).toEqual([]);
      });
    }

    test("checkout", async ({ page }) => {
      await openCleaningCheckout(page);
      expect(await layoutProblems(page)).toEqual([]);
    });

    test("confirmation", async ({ page }) => {
      await page.goto(await bookViaApi(page));
      await expect(page.getByRole("heading", { name: "Your Booking Is Confirmed!" })).toBeVisible();
      expect(await layoutProblems(page)).toEqual([]);
    });
  });
}
