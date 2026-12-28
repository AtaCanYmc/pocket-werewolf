// @vitest-environment node
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLocalSupabase } from '../../scripts/localSupabase';
import { WerewolfClient } from '../../packages/sdk/src/index';
import { createMcpTable, mcpVersion, parseRoomInput } from '../../packages/mcp/src/index';

const local = createLocalSupabase();
let serverUrl: string;
const httpServer = createServer(async (req, res) => {
  await (await local).handle(req, res);
});

beforeAll(async () => {
  await local;
  httpServer.listen(0, '127.0.0.1');
  await once(httpServer, 'listening');
  serverUrl = 'http://127.0.0.1:' + (httpServer.address() as AddressInfo).port;
}, 30_000);

afterAll(async () => {
  httpServer.close();
  await (await local).close();
});

async function connectMcp(name: string, waitMs = 300) {
  const table = createMcpTable({ server: serverUrl, publicKey: 'local', name, waitMs });
  const server = table.createServer();
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: `test-${name}`, version: '0.0.0' });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return {
    client,
    table,
    close: async () => {
      await table.leave();
      await client.close();
    }
  };
}

const textOf = (res: { content?: unknown }) =>
  ((res.content as { type: string; text?: string }[] | undefined) ?? []).map(c => c.text ?? '').join('\n');

describe('@pocket-werewolf/mcp server', () => {
  it('parses room codes and invite URLs without changing the configured endpoint', () => {
    expect(parseRoomInput(' wolf ')).toEqual({ code: 'wolf' });
    expect(parseRoomInput('https://pocketwerewolf.com.tr/?code=ABCD&pw=secret')).toEqual({ code: 'ABCD', password: 'secret' });
    expect(parseRoomInput('https://evil.example/?join=WXYZ')).toEqual({ code: 'WXYZ', password: undefined });
  });

  it('discovers tools, prompt, and version, and isolates two concurrent MCP seats', async () => {
    const host = new WerewolfClient({ server: serverUrl, publicKey: 'local', name: 'Host' });
    const one = await connectMcp('McpOne');
    const two = await connectMcp('McpTwo');
    try {
      const tools = await one.client.listTools();
      expect(tools.tools.map(t => t.name).sort()).toEqual(['join', 'leave', 'look', 'move', 'wait']);
      expect(one.client.getServerVersion()).toEqual({ name: 'pocket-werewolf', version: mcpVersion });
      const prompts = await one.client.listPrompts();
      expect(prompts.prompts.map(p => p.name)).toContain('play_werewolf');

      const room = await host.create({ people: 3, bots: 1 });
      const j1 = await one.client.callTool({ name: 'join', arguments: { code: `https://pocketwerewolf.com.tr/?code=${room.code}`, ready: true } });
      const j2 = await two.client.callTool({ name: 'join', arguments: { code: room.code } });
      expect(j1.isError).toBeFalsy();
      expect(j2.isError).toBeFalsy();
      expect(j1.structuredContent).toMatchObject({ schemaVersion: 1, ok: true, code: room.code, phase: 'lobby' });
      expect(textOf(j1)).toContain('McpOne');
      expect(textOf(j2)).toContain('McpTwo');

      // Second join while already seated is refused
      const dup = await one.client.callTool({ name: 'join', arguments: { code: room.code } });
      expect(dup.isError).toBe(true);
      expect(dup.structuredContent).toMatchObject({ ok: false, error: { code: 'ALREADY_JOINED' } });

      // Move ready for seat two, verify structured outcome
      const m2 = await two.client.callTool({ name: 'move', arguments: { move: 'ready' } });
      expect(m2.isError).toBeFalsy();
      expect(m2.structuredContent).toMatchObject({ ok: true, outcome: 'accepted' });

      // Leave cleanly
      const left = await two.client.callTool({ name: 'leave', arguments: {} });
      expect(left.isError).toBeFalsy();
      expect(left.structuredContent).toMatchObject({ ok: true, left: true });
      expect((await host.look()).players.some(p => p.name === 'McpTwo')).toBe(false);
    } finally {
      await Promise.all([one.close(), two.close(), host.close()]);
    }
  }, 30_000);

  it('rejects concurrent waits and preserves per-phase chat quota across look', async () => {
    const host = new WerewolfClient({ server: serverUrl, publicKey: 'local', name: 'Host' });
    const mcp = await connectMcp('McpCap', 1500);
    try {
      const room = await host.create({ people: 2, bots: 2 });
      await mcp.client.callTool({ name: 'join', arguments: { code: room.code, ready: true } });

      // Single-waiter policy: second concurrent wait fails immediately with CONCURRENT_WAIT
      const w1 = mcp.client.callTool({ name: 'wait', arguments: {} });
      await new Promise(resolve => setTimeout(resolve, 20));
      const w2 = await mcp.client.callTool({ name: 'wait', arguments: {} });
      expect(w2.isError).toBe(true);
      expect(w2.structuredContent).toMatchObject({ ok: false, error: { code: 'CONCURRENT_WAIT' } });
      await w1;

      // Advance to day (role_reveal -> night -> dawn -> day) so spoken chat is allowed
      const hostView = await host.look();
      await host.move({ name: 'next', revision: hostView.revision }); // -> role_reveal
      await host.move({ name: 'next', revision: (await host.look()).revision }); // -> night
      const nightView = await host.look();
      const nightMove = nightView.moves.find(m => ['kill', 'inspect', 'heal', 'guard', 'save', 'poison', 'link'].includes(m.name));
      if (nightMove) {
        await host.move({ name: nightMove.name as 'kill', targets: nightMove.canPass ? [] : nightMove.targets.slice(0, nightMove.count), revision: nightView.revision });
      }
      // Also complete MCP night move if it has one
      const mcpNight = await mcp.client.callTool({ name: 'look', arguments: {} });
      const mcpMoves = (mcpNight.structuredContent as { moves?: string[] }).moves ?? [];
      const mcpAction = mcpMoves.find(m => ['kill', 'inspect', 'heal', 'guard', 'save', 'poison', 'link'].includes(m));
      if (mcpAction) {
        await mcp.client.callTool({ name: 'move', arguments: { move: `${mcpAction} nobody` } });
      }
      await host.move({ name: 'next', revision: (await host.look()).revision }); // -> dawn
      await host.move({ name: 'next', revision: (await host.look()).revision }); // -> day

      await mcp.client.callTool({ name: 'look', arguments: {} });
      for (let i = 1; i <= 3; i++) {
        const res = await mcp.client.callTool({ name: 'move', arguments: { move: `say Message ${i}` } });
        expect(res.isError).toBeFalsy();
      }
      // look must NOT reset the 3-message per-phase quota
      await mcp.client.callTool({ name: 'look', arguments: {} });
      const fourth = await mcp.client.callTool({ name: 'move', arguments: { move: 'say Message 4' } });
      expect(fourth.isError).toBe(true);
      expect(fourth.structuredContent).toMatchObject({ ok: false, error: { code: 'CHAT_LIMIT' } });
    } finally {
      await Promise.all([mcp.close(), host.close()]);
    }
  }, 30_000);
});
