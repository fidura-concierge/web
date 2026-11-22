# Fidura website — notes for Claude

## Spec and scope
- Source material is outside the repo, one level up: `../Fidura_Master_Guide_TEXT.md`
  (rules) and `../Fidura_Mobile_Webpages.docx` (mobile screenshots, 44 pages).
- **Mobile view only** for now. Ignore the desktop screenshots and desktop rules.
- Follow the docs as written: explicit master-guide instructions win, otherwise the
  mobile screenshots. Don't add deviations or "improvements" of your own; raise
  them with the user instead. Decisions are logged in `DECISIONS.md`.
- Screenshot prices, dates, names and confirmation numbers are sample data only —
  never hardcode them as real values.

## Layout and tooling
- `api/openapi.yaml` is the API contract. After editing it run `make gen`; never
  hand-edit generated files (`backend/internal/httpapi/api.gen.go`,
  `frontend/app/api/schema.d.ts`).
- `backend/`: Go 1.27, stdlib `net/http`. Tools are pinned via `tool` in go.mod
  (`go tool oapi-codegen`).
- `frontend/`: React Router 8 (SPA mode, `ssr: false`), Vite 8, Tailwind 4, bun.
  TypeScript stays on 6.x (see DECISIONS.md).
- Everything runs in Docker via `make` targets (`make help`). Run project commands
  inside the containers (`docker compose run --rm backend …`,
  `docker compose run --rm frontend bun …`) rather than with host toolchains.

## Version control (jj, colocated with git)
- Use `jj`, not `git`, for all version control.
- One logical unit of work per jj change, with a real description
  (`area: what changed`, then a short why). Finish a change with
  `jj commit -m …` (or `jj describe` + `jj new`) so new work starts in a fresh change.
- Split mixed work with `jj commit <paths>` / `jj split <paths>`; fix up
  unpushed changes with `jj squash --into <change>` instead of piling on "fix" changes.
- Keep the `main` bookmark on the latest finished change
  (`jj bookmark move main --to @-`). Never push unless asked.
