// Exercise the archives from a consumer that cannot resolve workspace links.
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import { cpSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, isAbsolute, join, relative, sep } from 'node:path';

const root = realpathSync(process.cwd());
const temp = realpathSync(mkdtempSync(join(tmpdir(), 'werewolf SDK köy-')));
const project = join(temp, 'clean project');
const sdk = JSON.parse(readFileSync('packages/sdk/package.json', 'utf8'));
const cli = JSON.parse(readFileSync('packages/cli/package.json', 'utf8'));
const mcp = JSON.parse(readFileSync('packages/mcp/package.json', 'utf8'));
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
  assert.equal(sdk.publishConfig?.access, 'public');
  assert.equal(sdk.license, 'GPL-3.0-only');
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

  assert.equal(cli.publishConfig?.access, 'public');
  assert.equal(cli.license, 'GPL-3.0-only');
  const cliRuntimeDeps = ['@electric-sql/pglite', sdk.name, 'ws'];
  assert.deepEqual(Object.keys(cli.dependencies).sort(), cliRuntimeDeps);
  assert.equal(cli.dependencies[sdk.name], sdk.version);
  assert.equal(cli.engines.node, JSON.parse(readFileSync('package.json', 'utf8')).engines.node);
  const cliPack = ['pack', '--workspace', cli.name, '--pack-destination', temp, '--json'];
  const [cliPreview] = JSON.parse(npm(root, ...cliPack, '--dry-run'));
  const [cliArchive] = JSON.parse(npm(root, ...cliPack));
  for (const result of [cliPreview, cliArchive]) {
    assert.equal(result.id, cli.name + '@' + cli.version);
    const paths = result.files.map(file => file.path);
    for (const required of ['README.md', 'dist/LICENSE', 'dist/ai.d.ts', 'dist/arena.d.ts', 'dist/bin.mjs', 'dist/commands.d.ts', 'dist/config.d.ts', 'dist/index.d.ts', 'dist/index.js', 'dist/schema.sql', 'dist/server.d.ts', 'dist/web/index.html', 'package.json']) {
      assert(paths.includes(required), `Missing ${required} in ${result.id}`);
    }
    assert(!paths.some(p => p.includes('.env') || p.endsWith('sw.js')), `Unexpected file in ${result.id}`);
  }

  assert.equal(mcp.publishConfig?.access, 'public');
  assert.equal(mcp.license, 'GPL-3.0-only');
  assert.deepEqual(Object.keys(mcp.dependencies).sort(), ['@modelcontextprotocol/server', sdk.name, 'zod']);
  assert.equal(mcp.dependencies[sdk.name], sdk.version);
  assert.equal(mcp.engines.node, JSON.parse(readFileSync('package.json', 'utf8')).engines.node);
  const mcpPack = ['pack', '--workspace', mcp.name, '--pack-destination', temp, '--json'];
  const [mcpPreview] = JSON.parse(npm(root, ...mcpPack, '--dry-run'));
  const [mcpArchive] = JSON.parse(npm(root, ...mcpPack));
  for (const result of [mcpPreview, mcpArchive]) {
    assert.equal(result.id, mcp.name + '@' + mcp.version);
    assert.deepEqual(result.files.map(file => file.path).sort(),
      ['README.md', 'dist/LICENSE', 'dist/bin.mjs', 'dist/index.d.ts', 'dist/index.js', 'dist/prompts.d.ts', 'dist/server.d.ts', 'package.json']);
  }
  mkdirSync(project);
  writeFileSync(join(project, 'package.json'), '{"private":true,"type":"module"}');

  // Only registry integrity records from the locked production dependencies.
  // npm ci populates the tarball cache, including when the checkout has no registry credentials.
  const locked = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages;
  const externalDeps = {
    ...sdk.dependencies,
    '@electric-sql/pglite': cli.dependencies['@electric-sql/pglite'],
    ws: cli.dependencies.ws,
    '@modelcontextprotocol/server': mcp.dependencies['@modelcontextprotocol/server'],
    zod: mcp.dependencies.zod
  };
  const packages = { '': { dependencies: externalDeps } };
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
  Object.keys(externalDeps).forEach(collect);
  writeFileSync(join(project, 'package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages }));
  npm(project, 'install', '--ignore-scripts', join(temp, archive.filename), join(temp, cliArchive.filename), join(temp, mcpArchive.filename));
  npm(project, 'ci', '--ignore-scripts');
  const installed = join(project, 'node_modules', sdk.name);
  const installedCli = join(project, 'node_modules', cli.name);
  const installedMcp = join(project, 'node_modules', mcp.name);
  assert.equal(realpathSync(installed), installed);
  assert.equal(realpathSync(installedCli), installedCli);
  assert.equal(realpathSync(installedMcp), installedMcp);
  const rootLicense = readFileSync('LICENSE', 'utf8');
  for (const dir of [installed, installedCli, installedMcp]) {
    const pkgManifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    assert(!pkgManifest.private, `Unexpected private flag in ${pkgManifest.name}`);
    assert.equal(pkgManifest.publishConfig?.access, 'public');
    assert.equal(pkgManifest.license, 'GPL-3.0-only');
    assert.equal(pkgManifest.repository?.url, 'git+https://github.com/AtaCanYmc/pocket-werewolf.git');
    for (const hook of ['preinstall', 'install', 'postinstall', 'prepare']) {
      assert(!Object.hasOwn(pkgManifest.scripts ?? {}, hook), `Unexpected lifecycle script ${hook} in ${pkgManifest.name}`);
    }
    assert.equal(readFileSync(join(dir, 'dist/LICENSE'), 'utf8'), rootLicense);
  }
  const manifest = JSON.parse(readFileSync(join(installed, 'package.json'), 'utf8'));
  assert.deepEqual(Object.keys(manifest.exports), ['.']);

  // DX-09: Dependency isolation, archive size budgets, and content hygiene gates.
  const forbiddenInLight = new Set(['@electric-sql/pglite', 'ws', 'react', 'react-dom', 'vite']);
  const transitiveDeps = (rootDeps) => {
    const seen = new Set();
    const walk = (name) => {
      if (seen.has(name) || name === sdk.name) return;
      seen.add(name);
      Object.keys(locked['node_modules/' + name]?.dependencies ?? {}).forEach(walk);
    };
    Object.keys(rootDeps ?? {}).forEach(walk);
    return seen;
  };
  for (const light of [sdk, mcp]) {
    for (const dep of transitiveDeps(light.dependencies)) {
      assert(!forbiddenInLight.has(dep), `Forbidden dependency ${dep} pulled into ${light.name}`);
    }
  }
  assert(archive.size < 150_000, `SDK archive exceeds 150 KB budget (${archive.size} bytes)`);
  assert(mcpArchive.size < 100_000, `MCP archive exceeds 100 KB budget (${mcpArchive.size} bytes)`);
  assert(cliArchive.size < 2_500_000, `CLI archive exceeds 2.5 MB budget (${cliArchive.size} bytes)`);

  const hygieneRe = /\/Users\/[^/\s"']+|\/home\/runner\/|[A-Z]:\\Users\\[^\\\s"']+|sb_secret_[A-Za-z0-9_-]{16,}|sbp_[A-Za-z0-9]{20,}|phc_[A-Za-z0-9]{20,}|eyJhbGciOi[A-Za-z0-9_-]{20,}\./;
  const scanDir = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) scanDir(full);
      else if (/\.(?:m?js|d\.ts|html|sql|json)$/.test(entry.name)) {
        const text = readFileSync(full, 'utf8');
        const hit = hygieneRe.exec(text);
        assert(!hit, `Leaked host path or secret pattern (${hit?.[0]}) in ${relative(project, full)}`);
      }
    }
  };
  scanDir(join(installed, 'dist'));
  scanDir(join(installedCli, 'dist'));
  scanDir(join(installedMcp, 'dist'));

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
    import { cliVersion } from '${cli.name}'
    assert.equal(sdkVersion, '${sdk.version}')
    assert.equal(cliVersion, '${cli.version}')
    const client = new WerewolfClient({ name: 'Offline', server: 'http://localhost:5174/local-supabase', publicKey: 'local' })
    await assert.rejects(client.look(), { code: 'NOT_JOINED' })
    await client.close()
    assert.equal(client.status, 'closed')
    await assert.rejects(import('${sdk.name}/dist/index.js'), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' })
  `);
  const permission = process.allowedNodeEnvironmentFlags.has('--permission') ? '--permission' : '--experimental-permission';
  run(temp, permission, '--allow-fs-read=' + project, join(project, 'check.mjs'));
  const cliBin = join(installedCli, 'dist/bin.mjs');
  const verOut = JSON.parse(run(temp, cliBin, '--version', '--json'));
  assert.equal(verOut.cliVersion, cli.version);
  assert.equal(verOut.sdkVersion, sdk.version);
  const mcpConfigOut = JSON.parse(run(temp, cliBin, 'mcp', 'config', '--client', 'cursor', '--json'));
  assert.equal(mcpConfigOut.mcpServers['pocket-werewolf'].command, 'npx');

  // Start the installed `pocket-werewolf serve` from an empty directory outside the checkout.
  const emptyDir = join(temp, 'empty cwd');
  mkdirSync(emptyDir);
  const child = spawn(process.execPath, [cliBin, 'serve', '--port', '0', '--json'], { cwd: emptyDir, env, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    const ready = await new Promise((resolveReady, rejectReady) => {
      let buf = '';
      const timer = setTimeout(() => rejectReady(new Error('Installed serve timed out')), 25_000);
      child.stdout.on('data', chunk => {
        buf += chunk.toString();
        const nl = buf.indexOf('\n');
        if (nl >= 0) {
          clearTimeout(timer);
          resolveReady(JSON.parse(buf.slice(0, nl)));
        }
      });
      child.once('exit', code => { clearTimeout(timer); rejectReady(new Error(`Installed serve exited early (${code})`)); });
    });
    assert.equal(ready.event, 'ready');
    assert.equal(ready.backend, 'pglite');
    const health = await fetch(ready.url + '/healthz');
    assert.equal(health.status, 200);
    const html = await (await fetch(ready.url + '/')).text();
    assert(html.includes('LOCAL_SUPABASE_URL'));
  } finally {
    child.kill('SIGTERM');
    await once(child, 'exit');
  }

  // Exercise the installed MCP stdio binary from outside the checkout: stdout must contain JSON-RPC only.
  const mcpBin = join(installedMcp, 'dist/bin.mjs');
  const initFrame = JSON.stringify({
    jsonrpc: '2.0', id: 1, method: 'initialize',
    params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'verify', version: '0.0.0' } }
  }) + '\n';
  const listFrame = JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }) + '\n';
  const mcpOut = execFileSync(process.execPath, [mcpBin, '--name', 'Verify'], {
    cwd: temp, env, input: initFrame + listFrame, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe']
  });
  const frames = mcpOut.trim().split('\n').map(line => JSON.parse(line));
  assert.equal(frames[0].result.serverInfo.version, mcp.version);
  assert.deepEqual(frames[1].result.tools.map(t => t.name).sort(), ['join', 'leave', 'look', 'move', 'wait']);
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
      const localUrl = 'http://127.0.0.1:' + server.address().port;
      const { stdout: doctorRaw } = await promisify(execFile)(
        process.execPath,
        [cliBin, 'doctor', '--server', localUrl, '--key', 'local', '--json'],
        { cwd: temp, env, timeout: 15_000 }
      );
      assert.equal(JSON.parse(doctorRaw).status, 'ok');
      await promisify(execFile)(process.execPath, [
        permission, '--allow-fs-read=' + project,
        ...(process.allowedNodeEnvironmentFlags.has('--allow-net') ? ['--allow-net'] : []),
        game, localUrl
      ], { cwd: temp, env, timeout: 30_000 });
      console.log('Installed CLI doctor and two SDK seats verified against local SQL.');
    } finally {
      server.close();
      await local.close();
    }
  }
  npm(project, 'uninstall', '--ignore-scripts', cli.name, mcp.name, sdk.name);
  assert.throws(() => realpathSync(installed), { code: 'ENOENT' });
  assert.throws(() => realpathSync(installedCli), { code: 'ENOENT' });
  assert.throws(() => realpathSync(installedMcp), { code: 'ENOENT' });
  const reportIdx = process.argv.indexOf('--report');
  if (reportIdx >= 0 && process.argv[reportIdx + 1]) {
    const report = {
      schemaVersion: 1,
      generatedAt: new Date().toISOString(),
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      packages: [archive, mcpArchive, cliArchive].map(a => ({
        id: a.id,
        name: a.name,
        version: a.version,
        size: a.size,
        unpackedSize: a.unpackedSize,
        integrity: a.integrity,
        shasum: a.shasum,
        fileCount: a.files.length
      }))
    };
    writeFileSync(process.argv[reportIdx + 1], JSON.stringify(report, null, 2) + '\n');
  }
  console.log(`${archive.id}, ${cliArchive.id} & ${mcpArchive.id} verified outside the checkout (${archive.size} + ${cliArchive.size} + ${mcpArchive.size} bytes).`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
