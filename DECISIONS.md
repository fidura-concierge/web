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
