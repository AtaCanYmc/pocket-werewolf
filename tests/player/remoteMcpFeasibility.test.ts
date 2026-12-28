import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Fake-clock simulation backing docs/developers/ADR_REMOTE_MCP.md (DX-08).
 * Mirrors verified constants from supabase/schema.sql (25s away threshold)
 * and packages/sdk/src/seat.ts (10s heartbeat, 3s view poll).
 */
const SQL_AWAY_THRESHOLD_MS = 25_000;
const SDK_HEARTBEAT_MS = 10_000;
const SDK_REFRESH_MS = 3_000;

interface SimulatedSeat {
  id: string;
  tenant: string;
  lastSeenAt: number;
  takenOverByBot: boolean;
}

class SimulatedPresenceServer {
  seats = new Map<string, SimulatedSeat>();
  heartbeatCalls = 0;
  viewReads = 0;

  join(id: string, tenant: string, now: number) {
    this.seats.set(id, { id, tenant, lastSeenAt: now, takenOverByBot: false });
  }

  heartbeat(id: string, tenant: string, now: number) {
    const seat = this.seats.get(id);
    if (!seat || seat.tenant !== tenant) throw new Error('FORBIDDEN_TENANT');
    this.heartbeatCalls++;
    seat.lastSeenAt = now;
  }

  readView(id: string, tenant: string) {
    const seat = this.seats.get(id);
    if (!seat || seat.tenant !== tenant) throw new Error('FORBIDDEN_TENANT');
    this.viewReads++;
    return { id: seat.id, takenOverByBot: seat.takenOverByBot };
  }

  /** Mirrors private.is_away() + private.replace_silent_ai() triggered by another player's heartbeat. */
  sweepSilentAi(now: number) {
    for (const seat of this.seats.values()) {
      if (!seat.takenOverByBot && now - seat.lastSeenAt >= SQL_AWAY_THRESHOLD_MS) {
        seat.takenOverByBot = true;
      }
    }
  }
}

class StatefulLeaseWorker {
  private leases = new Map<string, { tenant: string; timers: ReturnType<typeof setInterval>[] }>();

  constructor(private readonly server: SimulatedPresenceServer) {}

  acquire(seatId: string, tenant: string) {
    this.server.join(seatId, tenant, Date.now());
    const hb = setInterval(() => this.server.heartbeat(seatId, tenant, Date.now()), SDK_HEARTBEAT_MS);
    const poll = setInterval(() => this.server.readView(seatId, tenant), SDK_REFRESH_MS);
    this.leases.set(seatId, { tenant, timers: [hb, poll] });
  }

  revoke(seatId: string) {
    const lease = this.leases.get(seatId);
    if (!lease) return;
    lease.timers.forEach(clearInterval);
    this.leases.delete(seatId);
  }

  assertOwner(seatId: string, tenant: string) {
    const lease = this.leases.get(seatId);
    if (!lease || lease.tenant !== tenant) throw new Error('FORBIDDEN_TENANT');
  }

  closeAll() {
    for (const id of [...this.leases.keys()]) this.revoke(id);
  }
}

describe('DX-08 Remote MCP presence and lease simulation', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('stateless request-only endpoint loses the AI seat after a 25s pause between tool calls', () => {
    vi.useFakeTimers();
    const server = new SimulatedPresenceServer();
    server.join('seat-1', 'tenant-a', Date.now());

    // Client pauses 24s -> still alive
    vi.advanceTimersByTime(24_000);
    server.sweepSilentAi(Date.now());
    expect(server.seats.get('seat-1')?.takenOverByBot).toBe(false);

    // 1s later (25s total without a background heartbeat) -> replaced by DB bot
    vi.advanceTimersByTime(1_000);
    server.sweepSilentAi(Date.now());
    expect(server.seats.get('seat-1')?.takenOverByBot).toBe(true);
  });

  it('stateful 10s lease keeps the AI seat alive across a 90s client pause and matches 26 RPCs/min', () => {
    vi.useFakeTimers();
    const server = new SimulatedPresenceServer();
    const worker = new StatefulLeaseWorker(server);

    try {
      worker.acquire('seat-1', 'tenant-a');

      // Advance 60s in 5s steps while another player sweeps silent AIs
      for (let i = 0; i < 12; i++) {
        vi.advanceTimersByTime(5_000);
        server.sweepSilentAi(Date.now());
        expect(server.seats.get('seat-1')?.takenOverByBot).toBe(false);
      }

      // Verified steady-state load: 6 heartbeats + 20 reads = 26 RPCs/min per seat
      expect(server.heartbeatCalls).toBe(6);
      expect(server.viewReads).toBe(20);
      expect(server.heartbeatCalls + server.viewReads).toBe(26);

      // Advance another 30s (90s total idle) -> still alive
      vi.advanceTimersByTime(30_000);
      server.sweepSilentAi(Date.now());
      expect(server.seats.get('seat-1')?.takenOverByBot).toBe(false);
    } finally {
      worker.closeAll();
    }
  });

  it('revoking a lease stops timers immediately and isolates sibling tenants', () => {
    vi.useFakeTimers();
    const server = new SimulatedPresenceServer();
    const worker = new StatefulLeaseWorker(server);

    try {
      worker.acquire('seat-a', 'tenant-a');
      worker.acquire('seat-b', 'tenant-b');

      // Cross-tenant access must be rejected
      expect(() => worker.assertOwner('seat-a', 'tenant-b')).toThrow('FORBIDDEN_TENANT');
      expect(() => server.readView('seat-a', 'tenant-b')).toThrow('FORBIDDEN_TENANT');

      // Revoke tenant-a -> seat-a stops heartbeating and is swept after 25s; seat-b stays alive
      worker.revoke('seat-a');
      const readsBefore = server.viewReads;
      vi.advanceTimersByTime(30_000);
      server.sweepSilentAi(Date.now());

      expect(server.seats.get('seat-a')?.takenOverByBot).toBe(true);
      expect(server.seats.get('seat-b')?.takenOverByBot).toBe(false);
      // Only seat-b polled during the 30s window (10 reads)
      expect(server.viewReads - readsBefore).toBe(10);
    } finally {
      worker.closeAll();
    }
  });
});
