.DEFAULT_GOAL := help

NPM ?= npm
SUPABASE ?= supabase

.PHONY: help install ci dev build preview test test-watch lint typecheck typecheck-tests verify clean setup supabase-init supabase-start supabase-stop supabase-status supabase-apply-schema supabase-db-reset

help: ## Show available commands
	@printf "Pocket Werewolf development commands:\n\n"
	@grep -E '^[a-zA-Z_-]+:.*## ' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*## "}; {printf "  make %-24s %s\n", $$1, $$2}'

install: ## Install dependencies
	$(NPM) install

ci: ## Install dependencies from the lockfile
	$(NPM) ci

dev: ## Start the Vite development server
	$(NPM) run dev

build: ## Type-check and create the production build
	$(NPM) run build

preview: ## Preview the production build
	$(NPM) run preview

test: ## Run the Vitest suite once
	$(NPM) test

test-watch: ## Run Vitest in watch mode
	$(NPM) run test:watch

lint: ## Run ESLint
	$(NPM) run lint

typecheck: ## Type-check application source without building assets
	$(NPM) exec -- tsc --noEmit

typecheck-tests: ## Type-check test files
	$(NPM) run typecheck:tests

verify: lint test typecheck-tests build ## Run all static checks, tests, and production build

clean: ## Remove generated build output
	rm -rf dist dist-ssr

setup: ## Run the interactive project and local Supabase setup wizard
	NPM="$(NPM)" SUPABASE="$(SUPABASE)" bash scripts/setup.sh

supabase-init: ## Initialize local Supabase CLI configuration
	$(SUPABASE) init
	sed -i.bak 's/^enable_anonymous_sign_ins = false/enable_anonymous_sign_ins = true/' supabase/config.toml
	rm -f supabase/config.toml.bak

supabase-start: ## Start the local Supabase stack (requires Docker)
	$(SUPABASE) start --no-seed
	$(SUPABASE) db execute --local --file supabase/schema.sql

supabase-stop: ## Stop the local Supabase stack
	$(SUPABASE) stop

supabase-status: ## Show local Supabase service status
	$(SUPABASE) status

supabase-apply-schema: ## Apply schema.sql to the local database
	$(SUPABASE) db execute --local --file supabase/schema.sql

supabase-db-reset: ## Reset the local database, then apply schema.sql and seed.sql (destructive)
	$(SUPABASE) db reset --local --no-seed
	$(SUPABASE) db execute --local --file supabase/schema.sql
	$(SUPABASE) db execute --local --file supabase/seed.sql
