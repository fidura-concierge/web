# QA status

Mobile view, all six services. Last full run: 2026-11-21 — everything below passes.

```sh
make test   # Go: gofmt, vet, unit + Postgres tests · frontend: typecheck + Vitest
make e2e    # Playwright in its own container against the running dev stack
```

## What's covered

| Layer | Suite | What it proves |
|---|---|---|
| Backend | `go test ./...` (8 packages) | Catalog validation; every service's rules and conditional fields; pricing reproduces the mockups; availability (time zone, DST, lead time, closed days, capacity); bookings (idempotency, price-change rejection, slot capacity incl. concurrent requests, status per service, care recipient); calendar files |
| Frontend | Vitest (38 tests) | UI building blocks (selection, keyboard, disclosure, labels/errors, live price region); header menu; Cleaning schema and summaries; price-display states; money/date formatting in the service time zone |
| Flows | `cleaning`, `hourly`, `home-watch`, `home-care` specs (12) | Each service end to end at 390px: questionnaire → mockup prices → checkout (no header, one price card, one submit) → confirmation that survives reload; conditional rules below |
| Layout | `layout.spec.ts` (36) | Home, six questionnaires (with conditional sections open), checkout and confirmation at **320 / 360 / 390 / 430px**: no sideways scrolling, no tile/pill/heading/summary text overflowing |
| Accessibility | `a11y.spec.ts` (10) | axe WCAG 2.1 A/AA on every page type, also with all validation errors showing; keyboard-only pass (tab order, arrow keys in radio groups, independent disclosure) |

## Rules checked end to end

| Service | Mockup prices | Rules |
|---|---|---|
| Cleaning | $200–$240 → $235 | Rotating Deep Cleaning only for Standard + Weekly/Biweekly; disclosure independent of the checkbox; switching away clears it and its charge; upgrade adds its catalog price |
| Home Organization | $285–$325 → $310 | At least one area; 3-hour minimum; extras don't change the price |
| Household Management | $200–$230 → $220 | More tasks / bigger household don't change the hourly price; hours do; notes reach the confirmation |
| Concierge | $170–$190 → $185 | All nine tiles (incl. Transportation & Accompaniment) active; nothing between grid and frequency; a special request submits as a request |
| Home Watch | $85–$110 → $100; plans $139…/month | "Ongoing Plan", never "Monthly"; one-time extras hidden and cleared on Ongoing; plans billed monthly in advance; Estate ("From $675 / month") and special requests are requests |
| Home Care | $160–$190 → $176 preliminary | Packages card directly under the needs, optional, never auto-selected; Not Sure Yet → "After assessment"; care recipient required; always "Your Care Request Has Been Received", no calendar link |

## Not covered yet

- **Payments:** Stripe test mode is step B8 (needs test keys). Checkout shows a placeholder and collects no card data.
- **Real integrations:** availability is a demo scheduler; no emails, reminders, accounts, rescheduling or cancellation.
- **Manual reviews:** a screen-reader walkthrough and checks on real iOS/Android devices (e.g. hyphenation, safe areas) haven't been done; automated checks only cover part of WCAG.
- **Desktop layout:** out of scope for now.

## Known differences from the mockups

All deliberate and logged in [`DECISIONS.md`](../DECISIONS.md) — e.g. no Call icon until a phone number exists, a City field at checkout, ZIP fields for Household Management and Home Care, Home Care requests instead of "Booked!", no dead buttons, no "confirmation sent" claim.

## Business inputs still open

From the master guide's decision register: real rates and minimums (D04, D05, D12), cleaning add-ons and first-visit rules (D01–D03), Home Watch one-time price, plan details and access procedures (D09–D11), care package content and assessment flow (D07, D08), cancellation and payment terms (D13), real availability (D14), Stripe (D15), accounts (D16), logo files (D20).
