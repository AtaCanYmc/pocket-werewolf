# Pocket Werewolf SDK

Private DX-02 workspace package for Node.js developers. This ESM package exposes
`WerewolfClient`, `PlayerError`, typed gameplay contracts and `sdkVersion`,
running one isolated anonymous seat per client instance against the existing
PostgreSQL rules.

From the repository root run `npm ci` and `npm run test:packages` to build,
pack and exercise the local archive. To keep a tarball, run
`npm pack --workspace @pocket-werewolf/sdk --pack-destination <directory>`.
Install it in another project with `npm install --offline <path-to-tarball>`.

```ts
import { WerewolfClient } from '@pocket-werewolf/sdk'

const client = new WerewolfClient({
  server: process.env.PW_SERVER!,
  publicKey: process.env.PW_PUBLIC_KEY!,
  name: 'Ada'
})

try {
  const page = await client.join('ABCD')
  if (page.moves.some(move => move.name === 'ready')) {
    const result = await client.move({ name: 'ready', revision: page.revision })
    console.log(result.outcome)
  }
} finally {
  await client.close()
}
```

## What the installation check covers

`npm run build:packages` emits TypeScript declarations and bundles the shared
gameplay helpers into a single ESM entry (`dist/index.js`) with Rolldown,
keeping `@supabase/auth-js` and `@supabase/postgrest-js` as external runtime
dependencies. The package builds again before packing. Only the public entry
resolves.

`make test-packages` runs the workspace typecheck and
[tarball check](../../scripts/verifyPackages.mjs). The check compares both
the dry run and real archive with an exact six-file inventory. It installs
the tarball offline in a temporary project with a fresh cache, runs
`npm ci`, compiles a strict TypeScript client (verifying private fields and
raw RPCs do not leak), imports the SDK with filesystem reads limited to that
project, and plays a two-seat local game against the canonical SQL schema
where Node supports TypeScript execution. The check uninstalls the test
packages and removes the temporary directory.

CI schedules Linux checks on the Node 20 and 22 engine floors plus Node 24
and 26, with macOS and Windows checks on the Node 22 floor. Local test
results cover only the machine running the command.

The Node engine range follows the root project. The package has no Vite,
React, browser storage, filesystem credential or install-script dependencies.
The name and prerelease API are provisional. The repository license is included
in `dist/LICENSE`.
