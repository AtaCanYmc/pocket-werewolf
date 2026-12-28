import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { redactSecrets } from '../../packages/cli/src/config';
import { startLocalServer } from '../../packages/cli/src/server';

describe('Bug-hunt regressions (CLI server & secret redaction)', () => {
  it('redacts raw provider keys (OpenAI, Groq, Gemini, Supabase PAT) and raw JWTs even without explicit secrets list', () => {
    const fakeOpenAi = ['sk', 'proj1234567890abcdef1234'].join('-');
    const fakeGroq = ['gsk', '1234567890abcdef1234'].join('_');
    const fakeGemini = ['AIza', 'SyA1234567890abcdef12345'].join('');
    const fakePat = ['sbp', '1234567890abcdef1234'].join('_');
    const fakeJwt = [
      Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url'),
      Buffer.from('{"sub":"123"}').toString('base64url'),
      'signature123'
    ].join('.');
    const raw = `openai=${fakeOpenAi} groq=${fakeGroq} gemini=${fakeGemini} pat=${fakePat} jwt=${fakeJwt}`;
    const clean = redactSecrets(raw);
    expect(clean).not.toContain(fakeOpenAi);
    expect(clean).not.toContain(fakeGroq);
    expect(clean).not.toContain(fakeGemini);
    expect(clean).not.toContain(fakePat);
    expect(clean).not.toContain(fakeJwt);
    expect(clean).toBe('openai=[REDACTED] groq=[REDACTED] gemini=[REDACTED] pat=[REDACTED] jwt=[REDACTED]');
  });

  it('serves /healthz on IPv6 loopback (::1) without crashing URL parsing and returns 401 on unauthenticated /auth/v1/user', async () => {
    const webDir = mkdtempSync(join(tmpdir(), 'pw-ipv6-'));
    writeFileSync(join(webDir, 'index.html'), '<!doctype html><html><body>ok</body></html>');
    let handle: Awaited<ReturnType<typeof startLocalServer>> | null = null;
    try {
      handle = await startLocalServer({ host: '::1', port: 0, webDir });
      expect(handle.url).toMatch(/^http:\/\/\[::1\]:\d+$/);

      const health = await fetch(`${handle.url}/healthz`);
      expect(health.status).toBe(200);
      expect((await health.json() as { status: string }).status).toBe('ok');

      // Unauthenticated /auth/v1/user must return 401, not 404
      const userRes = await fetch(`${handle.apiUrl}/auth/v1/user`);
      expect(userRes.status).toBe(401);
    } catch (err) {
      // Skip gracefully only if the host OS has IPv6 loopback disabled
      if (err instanceof Error && /EADDRNOTAVAIL|EAFNOSUPPORT/.test(err.message)) return;
      throw err;
    } finally {
      await handle?.close();
      rmSync(webDir, { recursive: true, force: true });
    }
  }, 30_000);
});
