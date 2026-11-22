# Design and implementation plan

> **Status (2026-11-21):** B1–B7 and F1–F10 done — all six services work end to
> end on mobile; see [qa.md](qa.md). Remaining: B8 (Stripe test mode, needs keys).

Mobile view only (320–430px, designed at 390px). Spec: the master guide and the
mobile screenshots, as recorded in `DECISIONS.md`. PoC: demo prices, test passwords.

## Backend (Go)

**Owns:** the catalog (options, prices, minimums, service area), all price
calculation, time slots, booking validation and storage, and booking status.
The browser never decides a price.

```
backend/
  cmd/server/            wiring: config → db → catalog → HTTP
  internal/
    config/              environment settings (port, database, catalog path)
    httpapi/             generated code + handlers; logging, recovery, request IDs
    catalog/             catalog.yaml (embedded; CATALOG_PATH overrides): demo rates,
                         minimums, hour options, plans, care packages, service ZIPs
    services/            Go types for each service's answers + rules
    pricing/             price calculation, one file per service, pure functions
    availability/        demo time slots (Pacific time, arrival windows, capacity)
    booking/             create/fetch, status decisions, idempotency
    store/               Postgres via pgx; goose migrations run at startup
    calendar/            .ics files
```

### API

| Endpoint | Purpose |
|---|---|
| `GET /api/catalog` | Option lists, hour choices, plans, packages, demo flag |
| `POST /api/quotes` | Answers only → price range (questionnaire). Answers + slot → single amount (checkout) |
| `GET /api/availability?service&zip&from&days` | Days with arrival windows, each available or full |
| `POST /api/bookings` | Submit; `Idempotency-Key` header makes double-taps safe |
| `GET /api/bookings/{id}` | Confirmation data (survives refresh) |
| `GET /api/bookings/{id}/calendar.ics` | Add to Calendar |

### Design choices

- **Stateless quotes.** On submit the server recalculates the price. If it
  differs from what the customer saw, it rejects the booking with the new price
  and the customer must accept it. Prices can't be forged and are never silently
  raised.
- **Quote:** kind (`estimate` / `final` / `preliminary`, drives the price label),
  range or amount in cents, period (per visit / per month / one-time), optional
  first-visit amount, payment timing (after service / in advance), due today,
  notes — or an unavailable reason (e.g. ZIP outside the service area).
- **Status by service:** Cleaning, Organization, Household Management, Concierge
  and standard Home Watch → `confirmed`. Home Care (always), Home Watch Estate and
  special requests → `request-received`.
- **Database:** one `bookings` table (answers and price snapshot as JSON,
  appointment, address, contact, care recipient, reference number such as
  `FCG-000123` from a real sequence, idempotency key). Hand-written pgx queries.
- **Errors:** RFC 9457 problem JSON with per-field messages.
- **Demo prices** in `catalog.yaml`, tuned so the mockups' sample answers produce
  the mockups' numbers. Real rates replace the file later.

## Frontend (React Router SPA)

| URL | Page |
|---|---|
| `/` | Homepage |
| `/services/:slug` | Questionnaire |
| `/services/:slug/checkout` | Checkout |
| `/services/:slug/confirmation/:bookingId` | Confirmation |
| `/dev/ui` | Component gallery (dev only) |

```
app/
  routes/        thin page files
  ui/            building blocks: Header, FormCard, StepHeading, OptionTile, TileGroup,
                 ChoicePills, Select, TextField, Disclosure, EstimateCard, PriceCard,
                 Button, DetailList, StatusHero, DemoBadge, icons
  api/           generated types, typed client, query hooks
  booking/       saved progress, shared checkout sections, confirmation layout
  services/      registry + one folder per service: schema.ts, Questionnaire.tsx,
                 summary.ts, options.ts
  lib/           money and date formatting
```

### Data flow

1. **Questionnaire:** one form validated with Zod; answers saved to session
   storage. Changing an answer clears hidden options it no longer allows (same
   rule in Go). Debounced price requests feed "Your Estimate" (announced to
   screen readers). "Continue to Booking" only when valid.
2. **Checkout:** one scrolling page — Step 1 date + arrival window → price card
   appears automatically → address → contact → Home Care recipient (that service
   only) → payment → terms → one **Confirm Booking**. Price changed: show the new
   price and require acceptance. Slot taken: reload times in Step 1.
3. **Confirmation:** loaded from the server by booking ID — status, details,
   payment timing, price summary, what happens next, Add to Calendar.

Libraries: TanStack Query, openapi-fetch, React Hook Form + Zod, Zustand,
lucide-react (custom SVG where it has no match), self-hosted Inter, Vitest,
Testing Library, Playwright (own container). Payment is a non-input placeholder
until Stripe test mode.

## Steps

Each step is one or more jj changes; done when tests pass and screens match the
mockup pages at 390px.

### Backend

| Step | Scope | Done when |
|---|---|---|
| B1 Foundation | Config, middleware, error format, codegen, `GET /catalog`, demo flag | Catalog works; generated types used on both sides |
| B2 Database | Migrations, pool, `bookings` table, store | Tests pass against the Postgres container |
| B3 Quotes + availability + Cleaning | Contract for quotes, slots, Cleaning answers; Cleaning pricing and rules; ZIP check; slot generator | Mockup numbers reproduced; invalid combinations rejected |
| B4 Bookings | Create (validate → reprice → capacity → save → status), fetch, .ics | One booking per double-submit; price change and full slot rejected |
| B5 Hourly services | Organization, Household Management, Concierge | Tasks/household don't change the rate |
| B6 Home Watch | One-Time / Ongoing Plan, plans, one-time extras, prepaid, Estate → request | Extras rejected on Ongoing; billing timing right |
| B7 Home Care | Needs, schedules, preliminary prices, Not Sure Yet → no price, recipient | Never `confirmed` |
| B8 (later) | Stripe test mode | Needs Stripe test keys |

### Frontend

| Step | Scope | Mockup pages |
|---|---|---|
| F1 Design system | Tokens, fonts, building blocks in all states, icons, `/dev/ui` | 2–3 |
| F2 Homepage + shell | Header + menu, hero, Our Services list | 1 |
| F3 Booking core | API hooks, saved progress, registry, questionnaire frame, checkout, confirmation | — |
| F4 Cleaning (pilot) | Full questionnaire incl. Rotating Deep Cleaning and add-ons; end to end | 4–10 |
| F5 Home Organization | | 11–16 |
| F6 Household Management | | 17–22 |
| F7 Concierge | | 36–41 |
| F8 Home Watch | One-Time / Ongoing Plan, plan picker, extras | 30–35 |
| F9 Home Care | Packages card + panel, schedule, recipient, request received | 23–29 |
| F10 QA | Playwright for all six flows at 320/360/390/430, a11y, screenshot comparison | all |

**Order:** B1 → F1 → F2 → B2 → B3 → B4 → F3 → F4 → B5 + F5–F7 → B6 + F8 → B7 + F9 → F10 → B8

## Content not supplied by the docs

Placeholders until supplied, logged in `DECISIONS.md`: logo SVG (styled text
wordmark meanwhile), phone number (Call icon, Contact Us), care package content,
Home Watch plan details, real rates, Stripe test keys (B8 only).

The confirmation mockups say a confirmation "has been sent"; nothing is sent, and
the guide forbids claiming notifications that didn't happen, so that sentence is
left out.
