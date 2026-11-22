import { type Page, expect } from "@playwright/test";

/** The six questionnaires and how to reveal their conditional sections. */
export const questionnaires: Array<{ path: string; title: string; reveal?: (page: Page) => Promise<void> }> = [
  {
    path: "/services/cleaning",
    title: "Book Your Cleaning Service",
    reveal: async (p) => {
      await p.getByText("Standard Cleaning", { exact: true }).click();
      await p.getByText("Weekly", { exact: true }).click();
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
      await p.getByText("Ongoing Care", { exact: true }).click();
    },
  },
  {
    path: "/services/home-watch",
    title: "Book Your Home Watch Service",
    reveal: async (p) => {
      await p.getByText("One-Time", { exact: true }).click();
    },
  },
  { path: "/services/concierge", title: "Book Your Concierge Service" },
];

/** Complete Cleaning answers (the mockup sample), as the saved draft stores them. */
export const cleaningAnswers = {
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

/** Opens checkout directly with a saved Cleaning draft. */
export async function openCleaningCheckout(page: Page) {
  await page.goto("/");
  await page.evaluate((answers) => {
    sessionStorage.setItem(
      "fidura-drafts",
      JSON.stringify({ state: { drafts: { cleaning: { answers } } }, version: 1 }),
    );
  }, cleaningAnswers);
  await page.goto("/services/cleaning/checkout");
  await page.getByLabel("Preferred Date").selectOption({ index: 1 });
  await page.getByLabel("Preferred Arrival Window").selectOption({ index: 1 });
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
  return page.evaluate(() => {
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
