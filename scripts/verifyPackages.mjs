// Exercise the archives from a consumer that cannot resolve workspace links.
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, isAbsolute, join, relative, sep } from 'node:path';

const root = realpathSync(process.cwd());
const temp = realpathSync(mkdtempSync(join(tmpdir(), 'werewolf SDK köy-')));
const project = join(temp, 'clean project');
const fixture = join(temp, 'server fixture');
const sdk = JSON.parse(readFileSync('packages/sdk/package.json', 'utf8'));
const env = {
  PATH: process.env.PATH.split(delimiter).filter(dir => !dir.startsWith(root)).join(delimiter),
  ...(process.env.SystemRoot && { SystemRoot: process.env.SystemRoot }),
  ...(process.env.ComSpec && { ComSpec: process.env.ComSpec }),
  ...(process.env.PATHEXT && { PATHEXT: process.env.PATHEXT }),
  HOME: temp, USERPROFILE: temp, TEMP: temp, TMP: temp, TMPDIR: temp,
  npm_config_cache: join(temp, 'cache')
};

function run(cwd, program, ...args) {
  return execFileSync(process.execPath, [program, ...args], { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
}

function npm(cwd, ...args) {
  return run(cwd, process.env.npm_execpath, ...args, '--offline', '--silent', '--no-audit', '--no-fund');
}

try {
  const fromRoot = relative(root, temp);
  assert(isAbsolute(fromRoot) || fromRoot.startsWith('..' + sep), 'Choose a temporary directory outside the checkout');
  assert.equal(sdk.private, true);
  const dependencies = ["@supabase/auth-js","@supabase/postgrest-js"];
  assert.deepEqual(Object.keys(sdk.dependencies), dependencies);
  assert.equal(sdk.engines.node, JSON.parse(readFileSync('package.json', 'utf8')).engines.node);
  const pack = ['pack', '--workspace', sdk.name, '--pack-destination', temp, '--json'];
  const [preview] = JSON.parse(npm(root, ...pack, '--dry-run'));
  const [archive] = JSON.parse(npm(root, ...pack));
  for (const result of [preview, archive]) {
    assert.equal(result.id, sdk.name + '@' + sdk.version);
    assert.deepEqual(result.files.map(file => file.path).sort(),
      ['README.md', 'dist/LICENSE', 'dist/errors.d.ts', 'dist/index.d.ts', 'dist/index.js', 'package.json']);
  }

  // Exercise a real SemVer edge and a module-relative asset without adding either to the SDK.
  mkdirSync(fixture);
  writeFileSync(join(fixture, 'package.json'), JSON.stringify({
    name: 'dx01-asset-probe', version: '0.0.0', private: true, type: 'module',
    exports: './index.js', dependencies: { [sdk.name]: sdk.version }
  }));
  writeFileSync(join(fixture, 'probe.sql'), 'select 1;');
  writeFileSync(join(fixture, 'index.js'), `
    import { readFileSync } from 'node:fs'
    export { sdkVersion } from '${sdk.name}'
    export const sql = readFileSync(new URL('./probe.sql', import.meta.url), 'utf8')
  `);
  const [probe] = JSON.parse(npm(fixture, 'pack', '--pack-destination', temp, '--json', '--ignore-scripts'));

  mkdirSync(project);
  writeFileSync(join(project, 'package.json'), '{"private":true,"type":"module"}');

  // Only registry integrity records from the locked production dependencies.
  // npm ci populates the tarball cache, including when the checkout has no registry credentials.
  const locked = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages;
  const packages = { '': { dependencies: sdk.dependencies } };
  const cache = execFileSync(process.execPath, [process.env.npm_execpath, 'config', 'get', 'cache'], { encoding: 'utf8' }).trim();
  const collect = name => {
    const path = 'node_modules/' + name;
    const entry = locked[path];
    assert(entry?.integrity && !entry.link, 'Missing registry artifact for ' + name);
    if (packages[path]) return;
    packages[path] = entry;
    const [algorithm, value] = entry.integrity.split('-');
    const digest = Buffer.from(value, 'base64').toString('hex');
    const asset = join('_cacache', 'content-v2', algorithm, digest.slice(0, 2), digest.slice(2, 4), digest.slice(4));
    cpSync(join(cache, asset), join(env.npm_config_cache, asset));
    Object.keys(entry.dependencies ?? {}).forEach(collect);
  };
  dependencies.forEach(collect);
  writeFileSync(join(project, 'package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages }));
  npm(project, 'install', '--ignore-scripts', join(temp, archive.filename), join(temp, probe.filename));
  npm(project, 'ci', '--ignore-scripts');
  const installed = join(project, 'node_modules', sdk.name);
  assert.equal(realpathSync(installed), installed);
  const manifest = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'));
  assert.equal(manifest.private, true);
  assert.deepEqual(Object.keys(manifest.exports), ['.']);
  for (const hook of ['preinstall', 'install', 'postinstall', 'prepare']) {
    assert(!Object.hasOwn(manifest.scripts, hook), 'Unexpected lifecycle script ' + hook);
  }
  assert.equal(readFileSync(join(installed, 'dist/LICENSE'), 'utf8'), readFileSync('LICENSE', 'utf8'));

  writeFileSync(join(project, 'consumer.mts'), `
    import { WerewolfClient, type Snapshot, type Action, sdkVersion } from '${sdk.name}'
    const client = new WerewolfClient({ name: 'Test', server: 'http://localhost:5174/local-supabase', publicKey: 'local' })
    const page: Snapshot = await client.join('WOLF')
    const action: Action = { name: 'ready', revision: page.revision }
    const result = await client.move(action)
    // @ts-expect-error Hidden session information never crosses the public boundary.
    page.me.session_id
    // @ts-expect-error Raw RPC operations are private.
    client.rpc('get_player_view')
    // @ts-expect-error A move must identify its view.
    await client.move({ name: 'ready' })
    await client.close()
    const version: string = sdkVersion
    // @ts-expect-error The consumer must receive a string declaration even with no ambient types.
    const invalid: number = sdkVersion
  `);
  writeFileSync(join(project, 'tsconfig.json'), JSON.stringify({
    compilerOptions: { strict: true, module: 'NodeNext', types: [], noEmit: true }
  }));
  // Use only the pinned standalone compiler. No project aliases, workspace modules or global @types.
  const compiler = join(temp, 'compiler');
  cpSync(join(root, 'node_modules/typescript'), compiler, { recursive: true });
  run(project, join(compiler, 'bin/tsc'), '--project', '.');

  writeFileSync(join(project, 'check.mjs'), `
    import assert from 'node:assert/strict'
    import { WerewolfClient, sdkVersion } from '${sdk.name}'
    import { sdkVersion as nestedVersion, sql } from 'dx01-asset-probe'
    assert.equal(sdkVersion, '${sdk.version}')
    assert.equal(nestedVersion, sdkVersion)
    assert.equal(sql, 'select 1;')
    const client = new WerewolfClient({ name: 'Offline', server: 'http://localhost:5174/local-supabase', publicKey: 'local' })
    await assert.rejects(client.look(), { code: 'NOT_JOINED' })
    await client.close()
    assert.equal(client.status, 'closed')
    await assert.rejects(import('${sdk.name}/dist/index.js'), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' })
  `);
  const permission = process.allowedNodeEnvironmentFlags.has('--permission') ? '--permission' : '--experimental-permission';
  run(temp, permission, '--allow-fs-read=' + project, join(project, 'check.mjs'));
  // The local adapter imports TypeScript directly. CI runs this journey on Node 24 and 26.
  if (process.features.typescript) {
    const { createLocalSupabase } = await import('./localSupabase.ts');
    const local = await createLocalSupabase();
    const server = createServer(local.handle);
    try {
      server.listen(0, '127.0.0.1');
      await once(server, 'listening');
      const game = join(project, 'game.mjs');
      writeFileSync(game, `
        import assert from 'node:assert/strict'
        import { WerewolfClient } from '${sdk.name}'
        const options = { server: process.argv[2], publicKey: 'local' }
        const host = new WerewolfClient({ ...options, name: 'Host' })
        const guest = new WerewolfClient({ ...options, name: 'Guest' })
        try {
          const room = await host.create({ people: 2, bots: 2 })
          const page = await guest.join(room.code)
          assert.notEqual(page.me.id, room.me.id)
          assert.equal(page.phase, 'lobby')
          const wait = guest.wait({ after: page.revision, timeoutMs: 3000 })
          const result = await guest.move({ name: 'ready', revision: page.revision })
          assert.equal(result.outcome, 'accepted')
          await wait
          const latest = await host.look()
          assert(latest.players.some(p => p.id === page.me.id && p.ready))
        } finally {
          await Promise.all([host.close(), guest.close()])
        }
      `);
      await promisify(execFile)(process.execPath, [
        permission, '--allow-fs-read=' + project,
        ...(process.allowedNodeEnvironmentFlags.has('--allow-net') ? ['--allow-net'] : []),
        game, 'http://127.0.0.1:' + server.address().port
      ], { cwd: temp, env, timeout: 30_000 });
      console.log('Two installed SDK seats joined and played against local SQL.');
    } finally {
      server.close();
      await local.close();
    }
  }
  npm(project, 'uninstall', '--ignore-scripts', sdk.name, probe.name);
  assert.throws(() => realpathSync(installed), { code: 'ENOENT' });
  console.log(`${archive.id} verified outside the checkout (${archive.entryCount} files, ${archive.size} bytes).`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
