.DEFAULT_GOAL := help

NPM ?= npm
SUPABASE ?= supabase
LHCI ?= npx --yes @lhci/cli@0.18.0

.PHONY: help install ci dev dev-local player build build-site preview test test-coverage test-watch lint typecheck typecheck-tests test-stack test-e2e lighthouse verify clean setup setup-server doctor supabase-init supabase-start supabase-stop supabase-status supabase-migrate supabase-db-reset

help: ## Show available commands
	@printf "Pocket Werewolf development commands:\n\n"
	@grep -E '^[a-zA-Z0-9_-]+:.*## ' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*## "}; {printf "  make %-24s %s\n", $$1, $$2}'

install: ## Install dependencies
	$(NPM) install

ci: ## Install dependencies from the lockfile
	$(NPM) ci

dev: ## Start the Vite development server
	$(NPM) run dev

dev-local: ## Start the game with a database of its own, without Docker or a Supabase project
	$(NPM) run dev:local

player: ## Join a room of the local game from the terminal: make player CODE=ABCD
	$(NPM) run player -- $(CODE)

build: ## Type-check and create the production build
	$(NPM) run build

build-site: ## Create the production build of the website in site/
	$(NPM) run build:site

preview: ## Preview the production build
	$(NPM) run preview

test: ## Run the Vitest suite once
	$(NPM) test

test-coverage: ## Run the Vitest suite and fail below 85% coverage
	$(NPM) run test:coverage

test-watch: ## Run Vitest in watch mode
	$(NPM) run test:watch

test-stack: ## Test against the running local Supabase
	SUPABASE="$(SUPABASE)" $(NPM) run test:stack

test-e2e: ## Play whole games in Chromium and WebKit against the running local Supabase
	SUPABASE="$(SUPABASE)" $(NPM) run test:e2e

lighthouse: build-site ## Measure the game and the website with Lighthouse (needs Chrome)
	@# Without a server and PostHog, or every measurement would be a visit to the live game
	VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= VITE_POSTHOG_KEY= $(NPM) exec -- vite build --outDir dist-lighthouse
	@# One after the other, as they would slow each other down
	@failed=0; for part in game site; do $(LHCI) autorun --config=lighthouse/$$part.json || failed=1; done; exit $$failed

lint: ## Run ESLint
	$(NPM) run lint

typecheck: ## Type-check application source without building assets
	$(NPM) exec -- tsc --noEmit

typecheck-tests: ## Type-check test files
	$(NPM) run typecheck:tests

.PHONY: test-packages
test-packages: ## Check package types and install the SDK tarball in an isolated project
	$(NPM) run typecheck:packages
	$(NPM) run test:packages

verify: lint typecheck-tests test-packages test-coverage build build-site ## Run the checks, tests and builds of CI

clean: ## Remove generated build output
	rm -rf packages/sdk/dist packages/cli/dist packages/mcp/dist
	rm -rf dist dist-ssr dist-e2e dist-lighthouse dist-site coverage .lighthouseci lighthouse-report

setup: ## Run the interactive project and local Supabase setup wizard
	NPM="$(NPM)" SUPABASE="$(SUPABASE)" bash scripts/setup.sh

setup-server: ## Create a Supabase project of your own for the game
	$(NPM) run setup:server

doctor: ## Say what is wrong with the Supabase project in .env
	$(NPM) run doctor

supabase-init: ## Initialize local Supabase CLI configuration
	$(SUPABASE) init
	@# Players sign in anonymously; the CLI turns this off by default. Older versions
	@# write config.toml, newer ones config.jsonc.
	for config in supabase/config.toml supabase/config.json supabase/config.jsonc; do \
		if [ -f $$config ]; then \
			sed -E -i.bak 's/(enable_anonymous_sign_ins"?( =|:)) false/\1 true/' $$config && rm -f $$config.bak; \
		fi; \
	done
	grep -qE 'enable_anonymous_sign_ins"?( =|:) true' supabase/config.*

supabase-start: ## Start the local Supabase stack (requires Docker)
	$(SUPABASE) start $(SUPABASE_START_FLAGS)
	$(SUPABASE) migration up

supabase-stop: ## Stop the local Supabase stack
	$(SUPABASE) stop

supabase-status: ## Show local Supabase service status
	$(SUPABASE) status

supabase-migrate: ## Apply new migrations to the local database
	$(SUPABASE) migration up

supabase-db-reset: ## Reset the local database, then apply all migrations and seed.sql (destructive)
	$(SUPABASE) db reset
