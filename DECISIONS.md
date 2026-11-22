# Decisions

Project and technical decisions. Open *business* questions (prices, policies,
package content…) are tracked in the master guide's decision register
(D01–D21 in `../Fidura_Master_Guide_TEXT.md`) and resolved by the owner.

| Date       | Decision | Why |
|------------|----------|-----|
| 2026-11-21 | Mobile view only for now (320–430px; designed at 390px). Desktop is out of scope and can be dropped if it adds code. | Current focus. Mobile-first styles keep desktop additive later. |
| 2026-11-21 | Spec = the docs as written: where the master guide gives an explicit instruction it wins; otherwise the mobile screenshots decide. No deviations of our own. This includes the six known mockup inconsistencies (Home Care back bar/note, Step 3 contact fields, Cleaning add-ons, New/Returning toggle, confirmation actions, Home Care confirmation headline). | Owner's instruction. |
| 2026-11-21 | Separate frontend and backend in one repo. | Contract, Go and TS changes land together. |
| 2026-11-21 | Backend in Go; Postgres. | Owner's choice. |
| 2026-11-21 | Contract-first API: `api/openapi.yaml` → oapi-codegen (Go, std `net/http`, strict server) and openapi-typescript (TS types). | Keeps Go and TS types from drifting. |
| 2026-11-21 | Frontend: React Router 8 in SPA mode (`ssr: false`) + Vite + Tailwind 4; bun as package manager/runtime. | Go owns the server side; static build is simple to host. Can pre-render public pages later. |
| 2026-11-21 | TypeScript pinned to 6.x, not 7. | openapi-typescript needs the JS compiler API, which TypeScript 7 doesn't ship. Revisit when it supports 7. |
| 2026-11-21 | Every service runs in its own container (db, backend, frontend) in dev and prod. Dev: bind mounts + hot reload (air, Vite). Prod: distroless Go binary; Caddy serves the SPA and proxies `/api`. | Owner's requirement; identical toolchain for everyone. |
| 2026-11-21 | `make` as the task runner. | Already installed; `just` is not. |
| 2026-11-21 | Version control: jj colocated with git. | Owner's choice. |
| 2026-11-21 | PoC: both compose stacks default to test Postgres passwords (`fidura` dev, `fidura-poc` prod). | Proof of concept; no secrets management yet. Must be replaced before any real deployment. |
| 2026-11-21 | Design tokens: brand colors as given, plus derived shades only where contrast requires them — `champagne-strong` #86602A for small champagne text (#A87735 is 3.9:1 on white), `muted` #5F635C for secondary text, `control` #8E897D for input borders (3:1). Tailwind's default palette is removed. Errors use champagne-strong + icon (guide: no new colors). | WCAG AA without leaving the palette. |
| 2026-11-21 | Type scale follows the handoff table (H1 30, H2 24, H3 20, body/labels/inputs 16, help 14). Card titles use the H3 size so section titles fit on one line as in the mockups. Pill labels and one-column tile labels use 14px; two-column tile labels use 13px (indicator floated, icon inline) so the longest words fit at 390px, as in the mockups. Under 350px tiles fall back to one column. | Handoff numbers + mockup fit. |
| 2026-11-21 | Screenshots and e2e run in the official Playwright image (`make shot`); the `e2e/` package uses npm there because Playwright's runner is Node-only. Vitest runs under bun with the `threads` pool. | Tooling constraints. |
| 2026-11-21 | Header: text wordmark until the official logo SVG is supplied; the Call icon renders only when `contact.phone` is set in the catalog (empty for now). Menu lists Home and the six services — no About/Contact/My Fidura pages, since those don't exist. | Guide: don't invent numbers or pages; no dead controls. |
| 2026-11-21 | Service names and taglines follow the mobile mockups (e.g. "Home Care / Senior Support"); homepage order follows mobile page 1. The site header is a layout used by every page except checkout, which the mockups show without a header. | Mobile mockups are the spec. |
| 2026-11-21 | Checkout address: Street, Apartment/Unit (optional) and a City input; state and ZIP shown as text ("California · ZIP 92067") because the ZIP comes from the questionnaire and the service area is one state. The mockup shows the city as text too, but there's no ZIP-to-city data to fill it in. | Can't derive the city; everything else follows the mockup. |
| 2026-11-21 | Bookings: the price is recalculated on submit; a different amount → 409 `price_changed` with the current quote, and the customer must accept it. `Idempotency-Key` makes retries safe; the frontend uses a new key whenever the submitted details change. Home Care bookings are always `request-received`. Add to Calendar only for confirmed bookings. | Guide: no silent price changes, no duplicate bookings, no false confirmations. |
| 2026-11-21 | PoC: `GET /bookings/{id}` is protected only by the random booking ID in the URL. | Proper access control comes with accounts (D16). |
| 2026-11-21 | Household Management gets a "ZIP Code" card (same as Home Organization's). The mobile mockup shows a ZIP in its estimate summary but no field for it; the guide says to collect it. | Needed for coverage and pricing. |
| 2026-11-21 | Hourly services (Organization, Household Management, Concierge): demo price = hourly rate × hours + visit fee, from the catalog; areas, tasks and household details never change it. Checkout shows "Your estimated price". A Concierge "Other / Special Request" is submitted as a request ("Submit Request" → request-received). | Guide Prompts 07, 08, 11. |
| 2026-11-21 | Home Watch: One-Time / Ongoing Plan toggle (never "Monthly"); Ongoing shows the four plans from the catalog with names and demo monthly prices only (no invented inclusions); Estate is "From $675 / month" and submitted for review, as is an "Other Special Request". Switching plans clears answers that no longer apply. Notes and Special Requests ask customers not to include alarm/gate codes or key locations. The extras card subtitle is reworded for customers ("Available for one-time visits. Ongoing Plans include their applicable benefits.") instead of the mockup's annotation-like text. Property Type and Square Footage are stacked so their values aren't clipped. | Guide Prompt 10 and 17. |

