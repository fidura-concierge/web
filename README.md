# Fidura website

Booking website for Fidura Concierge & Care Group: a homepage plus six service
booking flows (questionnaire → checkout → confirmation) — Cleaning, Home
Organization, Household Management, Home Care & Senior Support, Home Watch and
Concierge. Mobile view first. Prices and availability are demo data.

```
api/        OpenAPI contract — source of truth for the API
backend/    Go server (generated handlers from api/openapi.yaml)
frontend/   React Router (SPA mode) + Vite + Tailwind, managed with bun
```

## Run it

Needs Docker with the compose plugin. Nothing else has to be installed on the
host — Go, bun and Postgres all run in containers.

```sh
make up        # db + backend + frontend, hot reload
make logs      # follow logs (make logs s=backend for one service)
make down      # stop
make           # list all targets
```

| Service  | Dev URL                          |
|----------|----------------------------------|
| Frontend | http://localhost:5173            |
| Backend  | http://localhost:8080/healthz    |
| Postgres | localhost:5432 (`make psql`)     |

To try it on a phone, join the same Wi-Fi and open `http://<LAN IP>:5173`
(`ip -4 -br addr` shows the IP). The dev frontend listens on all interfaces;
the backend and Postgres stay local-only.

The frontend proxies `/api/*` to the backend, in dev (Vite) and in production
(Caddy), so the browser only ever talks to one origin.

`make prod-up` builds and runs the production images locally on
http://localhost:8000. While this is a PoC both stacks use test database
passwords; override `POSTGRES_PASSWORD` in `.env` for anything real.

## Tests

```sh
make test   # backend (incl. Postgres) + frontend unit tests and typecheck
make e2e    # Playwright: every flow, layouts at 320–430px, accessibility
make shot p=/services/cleaning o=cleaning   # one phone-size screenshot
```

Results and coverage: [`docs/qa.md`](docs/qa.md). Plan: [`docs/plan.md`](docs/plan.md).

## Changing the API

1. Edit `api/openapi.yaml`.
2. `make gen` regenerates the Go server code and the TypeScript types.
3. Fix what the compilers flag on both sides.

## Reference material

The design handoff lives one directory up, outside this repo: the master guide
(`../Fidura_Master_Guide_TEXT.md`) and the mobile screenshots
(`../Fidura_Mobile_Webpages.docx`). Project decisions are in `DECISIONS.md`.
