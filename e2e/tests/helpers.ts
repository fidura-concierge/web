import { type Page, expect } from "@playwright/test";

// Every test gets a fresh browser context, so there's never saved progress to clear.

/** Clicks a tile or pill by its exact visible label. */
export async function choose(page: Page, ...labels: string[]) {
  for (const label of labels) {
    await page.getByText(label, { exact: true }).click();
  }
}

/** Picks the first open date and arrival window at checkout. */
export async function pickFirstSlot(page: Page) {
  await page.getByLabel("Preferred Date").selectOption({ index: 1 });
  await page.getByLabel("Preferred Arrival Window").selectOption({ index: 1 });
}

/** Fills the checkout address and contact details. */
export async function fillDetails(page: Page) {
  await page.getByLabel("Street address").fill("1234 Example Drive");
  await page.getByLabel("City").fill("San Diego");
  await page.getByLabel("Full Name").fill("Test Customer");
  await page.getByLabel("Email Address").fill("test.customer@example.com");
  await page.getByLabel("Phone Number").fill("(858) 555-0100");
}

/** Ticks both consent checkboxes. */
export async function consent(page: Page) {
  await page.getByRole("checkbox", { name: /Service Terms/ }).check();
  await page.getByRole("checkbox", { name: /authorize Fidura/ }).check();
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
  await pickFirstSlot(page);
  const price = page.getByRole("region", { name: opts.priceLabel });
  await expect(price.getByText(opts.amount)).toBeVisible();
  if (opts.screenshot) await page.screenshot({ path: opts.screenshot, fullPage: true });

  await fillDetails(page);
  if (opts.extra) await opts.extra(page);
  await consent(page);
  await page.getByRole("button", { name: opts.submit }).click();
  await expect(page).toHaveURL(/\/confirmation\/[0-9a-f-]{36}$/);
}

/** The six questionnaires and how to reveal their conditional sections. */
export const questionnaires: Array<{ path: string; title: string; reveal?: (page: Page) => Promise<void> }> = [
  {
    path: "/services/cleaning",
    title: "Book Your Cleaning Service",
    reveal: async (p) => {
      await choose(p, "Standard Cleaning", "Weekly");
      await p.getByRole("button", { name: "What's Included? Learn More" }).click();
    },
  },
  { path: "/services/home-organization", title: "Book Your Home Organization Service" },
  { path: "/services/household-management", title: "Book Your Household Management Service" },
  {
    path: "/services/home-care",
    title: "Book Your Home Care / Senior Support",
    reveal: async (p) => {
      await p.getByRole("button", { name: "View Care Packages" }).click();
      await choose(p, "Ongoing Care");
    },
  },
  {
    path: "/services/home-watch",
    title: "Book Your Home Watch Service",
    reveal: (p) => choose(p, "One-Time"),
  },
  { path: "/services/concierge", title: "Book Your Concierge Service" },
];

/** Complete Cleaning answers (the mockup sample), as the saved draft stores them. */
const cleaningAnswers = {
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

/** Opens checkout directly with a saved Cleaning draft and picks a window. */
export async function openCleaningCheckout(page: Page) {
  await page.addInitScript((answers) => {
    sessionStorage.setItem("fidura-drafts", JSON.stringify({ state: { drafts: { cleaning: { answers } } }, version: 1 }));
  }, cleaningAnswers);
  await page.goto("/services/cleaning/checkout");
  await pickFirstSlot(page);
  await expect(page.getByText("$235.00")).toBeVisible();
}

/** Books Cleaning through the API and returns the confirmation path. */
export async function bookViaApi(page: Page): Promise<string> {
  const avail = await (await page.request.get("/api/availability?service=cleaning&zip=92067&days=31")).json();
  const slot = avail.days.flatMap((d: { slots: Array<{ start: string; available: boolean }> }) => d.slots).find(
    (s: { available: boolean }) => s.available,
  );
  const res = await page.request.post("/api/bookings", {
    headers: { "Idempotency-Key": `qa-${Date.now()}-${Math.random().toString(16).slice(2)}` },
    data: {
      answers: cleaningAnswers,
      slotStart: slot.start,
      expectedAmountCents: 23500,
      address: { street: "1234 Example Drive", city: "San Diego", state: "CA" },
      contact: { fullName: "QA Customer", email: "qa@example.com", phone: "8585550100" },
      consent: { terms: true, paymentAuthorization: true },
    },
  });
  expect(res.status()).toBe(201);
  const booking = await res.json();
  return `/services/cleaning/confirmation/${booking.id}`;
}

/** Horizontal page scroll, or tile/pill/heading/summary text overflowing its box. */
export async function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    // Measure the settled layout: let finite transitions (e.g. a rotating chevron) finish first.
    const running = document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY);
    await Promise.all(running.map((a) => a.finished.catch(() => undefined)));
    const problems: string[] = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > window.innerWidth) {
      problems.push(`page scrolls sideways (${doc.scrollWidth}px content in ${window.innerWidth}px)`);
    }
    for (const el of document.querySelectorAll<HTMLElement>("fieldset label, h1, h2, h3, dd, button, a")) {
      if (el.offsetParent === null || el.clientWidth <= 2) continue; // hidden or sr-only
      if (el.scrollWidth > el.clientWidth + 1) {
        problems.push(`"${el.textContent?.trim().slice(0, 40)}" overflows (${el.scrollWidth} > ${el.clientWidth})`);
      }
    }
    return problems;
  });
}
