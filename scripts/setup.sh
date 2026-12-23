#!/usr/bin/env bash

set -euo pipefail

NPM=${NPM:-npm}
SUPABASE=${SUPABASE:-supabase}

ask_yes_no() {
  local prompt=$1
  local answer

  read -r -p "$prompt [Y/n] " answer
  [[ -z "$answer" || "$answer" =~ ^[Yy]([Ee][Ss])?$ ]]
}

fail() {
  printf 'Setup stopped: %s\n' "$1" >&2
  exit 1
}

check_node_version() {
  node -e '
    const [major, minor] = process.versions.node.split(".").map(Number);
    const supported =
      (major === 20 && minor >= 19) ||
      (major === 22 && minor >= 12) ||
      major > 22;
    if (!supported) {
      console.error(`Node.js ${process.versions.node} is unsupported. Use ^20.19.0 or >=22.12.0.`);
      process.exit(1);
    }
    console.log(`Node.js ${process.versions.node} is supported.`);
  '
}

check_npm_version() {
  local npm_version
  npm_version=$("$NPM" --version)

  node -e '
    const [major] = process.argv[1].split(".").map(Number);
    if (major < 10) {
      console.error(`npm ${process.argv[1]} is unsupported. Use npm >=10.0.0.`);
      process.exit(1);
    }
    console.log(`npm ${process.argv[1]} is supported.`);
  ' "$npm_version"
}

printf 'Pocket Werewolf setup wizard\n\n'

command -v node >/dev/null 2>&1 || fail 'Node.js is not installed.'
command -v "$NPM" >/dev/null 2>&1 || fail "npm command not found: $NPM"
check_node_version || fail 'Install a supported Node.js version and rerun make setup.'
check_npm_version || fail 'Install npm 10 or later and rerun make setup.'

if ask_yes_no 'Install project dependencies with npm ci?'; then
  "$NPM" ci
else
  printf 'Skipping dependency installation.\n'
fi

if [[ -e .env ]]; then
  printf 'Keeping existing .env file unchanged.\n'
elif [[ -f .env.example ]]; then
  cp .env.example .env
  printf 'Created .env from .env.example. Add your Supabase URL and anon key before using the hosted project.\n'
else
  printf 'No .env.example found; skipping environment file creation.\n'
fi

if ! command -v "$SUPABASE" >/dev/null 2>&1; then
  if [[ "$(uname -s)" == 'Darwin' ]] && command -v brew >/dev/null 2>&1; then
    if ask_yes_no 'Install the Supabase CLI with Homebrew?'; then
      brew install supabase/tap/supabase
    else
      fail 'Install the Supabase CLI, then rerun make setup.'
    fi
  else
    fail 'Install the Supabase CLI using https://supabase.com/docs/guides/cli/getting-started, then rerun make setup.'
  fi
fi

command -v docker >/dev/null 2>&1 || fail 'Docker is required for local Supabase. Install and start Docker, then rerun make setup.'
docker info >/dev/null 2>&1 || fail 'Docker is not running. Start Docker, then rerun make setup.'

if [[ ! -f supabase/config.toml && ! -f supabase/config.json && ! -f supabase/config.jsonc ]]; then
  "$SUPABASE" init
  # Players sign in anonymously; the CLI turns this off by default
  sed -i.bak 's/^enable_anonymous_sign_ins = false/enable_anonymous_sign_ins = true/' supabase/config.toml
  rm -f supabase/config.toml.bak
else
  printf 'Supabase project configuration already exists; leaving it unchanged.\n'
fi

if ask_yes_no 'Start local Supabase and apply the project schema and TEST seed room?'; then
  "$SUPABASE" start --no-seed
  "$SUPABASE" db execute --local --file supabase/schema.sql
  "$SUPABASE" db execute --local --file supabase/seed.sql
  "$SUPABASE" status
  printf '\nLocal Supabase is ready. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to the local API URL and anon key shown above.\n'
else
  printf 'Skipping local Supabase startup. Run make supabase-start when ready.\n'
fi

printf '\nSetup complete. Start the app with make dev.\n'
