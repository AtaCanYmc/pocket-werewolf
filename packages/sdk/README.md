# Pocket Werewolf SDK

Private DX-01 packaging pilot for Node.js developers. This ESM package exposes one
named export, `sdkVersion` of type `string`. Gameplay APIs are planned for DX-02.

From the repository root run `npm ci` and `npm run test:packages` to build,
pack and exercise the local archive. To keep a tarball, run
`npm pack --workspace @pocket-werewolf/sdk --pack-destination <directory>`.
Install it in another project with `npm install --offline <path-to-tarball>`.

```js
import { sdkVersion } from '@pocket-werewolf/sdk'

console.log(sdkVersion)
```

## What the installation check covers

`npm run build:packages` emits JavaScript and declarations with TypeScript
NodeNext. The source has no aliases or browser dependencies, so plain ESM
works here. The package builds again before packing. The runtime reads the
version from its installed manifest. Only the public entry resolves.

`make test-packages` runs the workspace typecheck and
[tarball check](../../scripts/verifyPackages.mjs). The check compares both
the dry run and real archive with an exact five-file inventory. It installs
the tarball offline in a temporary project with a fresh cache, runs
`npm ci`, compiles a strict TypeScript client, then imports the SDK with
filesystem reads limited to that project. A temporary second package depends
on the exact SDK version and reads a tiny SQL file relative to its module.
The check uninstalls both packages and removes the temporary directory.

CI schedules Linux checks on the Node 20 and 22 engine floors plus Node 24
and 26, with macOS and Windows checks on the Node 22 floor. Local test
results cover only the machine running the command.

The Node engine range follows the root project. The pilot uses native ESM and
has no runtime dependencies, network access, credentials or install scripts.
The name and prerelease API are provisional. The repository license is included
in `dist/LICENSE`.
