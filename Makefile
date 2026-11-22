# Everything runs in Docker; these targets are thin wrappers around compose.
# Run `make` (or `make help`) to list them.

# Containers run as your user so files they write stay owned by you.
export UID := $(shell id -u)
export GID := $(shell id -g)

COMPOSE      := docker compose
COMPOSE_PROD := docker compose -f compose.prod.yaml

.DEFAULT_GOAL := help
.PHONY: help up down restart logs ps build sh-backend sh-frontend psql \
        gen gen-go gen-ts test test-backend test-frontend e2e shot prod-up prod-down clean

help: ## List targets
	@grep -E '^[a-zA-Z_-]+:.*## ' $(MAKEFILE_LIST) \
	  | awk 'BEGIN {FS = ":.*## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

# ---- dev stack ---------------------------------------------------------------
up: ## Start db, backend, frontend (http://localhost:5173)
	$(COMPOSE) up --build -d

down: ## Stop the dev stack (keeps the database volume)
	$(COMPOSE) down

restart: ## Restart one service: make restart s=backend
	$(COMPOSE) restart $(s)

logs: ## Follow logs; one service: make logs s=backend
	$(COMPOSE) logs -f $(s)

ps: ## Show container status
	$(COMPOSE) ps

build: ## Rebuild dev images without starting them
	$(COMPOSE) build

sh-backend: ## Shell in the backend container
	$(COMPOSE) exec backend sh

sh-frontend: ## Shell in the frontend container
	$(COMPOSE) exec frontend sh

psql: ## psql into the dev database
	$(COMPOSE) exec db sh -c 'psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"'

# ---- API code generation (from api/openapi.yaml) -----------------------------
gen: gen-go gen-ts ## Regenerate Go + TypeScript API code

gen-go:
	$(COMPOSE) run --rm --no-deps backend go generate ./...

gen-ts:
	$(COMPOSE) run --rm --no-deps frontend bun run gen:api

# ---- checks ------------------------------------------------------------------
test: test-backend test-frontend ## Run all checks (gofmt, vet, tests, typecheck)

test-backend: ## gofmt + go vet + go test in the backend container
	$(COMPOSE) run --rm backend sh -c 'f=$$(gofmt -l .); [ -z "$$f" ] || { echo "gofmt needed: $$f"; exit 1; }; go vet ./... && go test ./...'

test-frontend: ## Typecheck (and unit tests) in the frontend container
	$(COMPOSE) run --rm --no-deps frontend bun run check

# ---- end-to-end ---------------------------------------------------------------
# Installs the e2e dependencies on first use, then runs the given command.
PLAYWRIGHT = $(COMPOSE) --profile tools run --rm
PW_SETUP = [ -d node_modules ] || npm ci --no-audit --no-fund; mkdir -p shots &&

e2e: ## Playwright flows at phone size against the dev stack (screenshots in e2e/shots/)
	$(PLAYWRIGHT) playwright sh -c '$(PW_SETUP) npx playwright test $(args)'

# ---- screenshots -------------------------------------------------------------
shot: ## Phone-size screenshot: make shot p=/services/cleaning o=cleaning [click='button[aria-label=Menu]'] [full=0]
	$(PLAYWRIGHT) -e CLICK="$(click)" -e FULL="$(full)" playwright sh -c '$(PW_SETUP) node shot.mjs "$(or $(p),/)" "shots/$(or $(o),shot).png"'

# ---- production-like stack ---------------------------------------------------
prod-up: ## Build + run production images (http://localhost:8000)
	$(COMPOSE_PROD) up --build -d

prod-down: ## Stop the production-like stack
	$(COMPOSE_PROD) down

# ---- cleanup -----------------------------------------------------------------
clean: ## Stop dev stack AND delete its volumes (wipes the dev database)
	$(COMPOSE) down -v
