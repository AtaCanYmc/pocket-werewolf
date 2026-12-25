import { beforeEach, describe, expect, it, vi } from 'vitest';
import { giveUpSeat, phoneSeats, roomToResume, sessionsOnPhone } from '@/utils/phoneSeats';
import { getActiveRoom, saveActiveRoom } from '@/utils/session';

const addedAt = Date.now();
const guest = (slot: number) => ({ slot, name: `Guest ${slot}`, sessionId: `user-${slot}`, addedAt });

const room = { id: 'room', code: 'ABCD', sessionId: 'owner' };

beforeEach(() => {
  phoneSeats.clear();
  saveActiveRoom(room);
});

describe('phoneSeats', () => {
  it('knows everyone on the phone, whoever holds it', () => {
    phoneSeats.add(room, guest(1));
    const everyone = [{ slot: 0, sessionId: 'owner' }, guest(1)];
    expect(sessionsOnPhone('owner')).toEqual(everyone);
    phoneSeats.passTo(1);
    expect(sessionsOnPhone('user-1')).toEqual(everyone);
  });

  it('gives a free slot away again', () => {
    phoneSeats.add(room, guest(1));
    phoneSeats.add(room, guest(2));
    phoneSeats.drop([1]);
    expect(phoneSeats.freeSlot()).toBe(1);
  });

  it('is not shared any more without guests', () => {
    phoneSeats.add(room, guest(1));
    phoneSeats.drop([1]);
    expect(phoneSeats.get().room).toBeNull();
  });

  it('goes back to the owner when the holder loses the seat, and has to be handed over', () => {
    phoneSeats.add(room, guest(1));
    phoneSeats.passTo(1);
    giveUpSeat();
    expect(phoneSeats.get()).toEqual({ room, active: 0, guests: [] });
    expect(getActiveRoom()?.id).toBe('room');
  });

  it('goes on to a guest when the host removes the owner', () => {
    phoneSeats.add(room, guest(1));
    giveUpSeat(true);
    expect(phoneSeats.get()).toMatchObject({ active: 1, guests: [guest(1)] });
    // The room is gone for everyone: first for the guest, then nobody is left
    giveUpSeat(true);
    giveUpSeat(true);
    expect(phoneSeats.get().room).toBeNull();
    expect(getActiveRoom()).toBeNull();
  });

  it('forgets the room and the guests when the owner leaves', () => {
    phoneSeats.add(room, guest(1));
    giveUpSeat();
    expect(phoneSeats.get().guests).toEqual([]);
    expect(getActiveRoom()).toBeNull();
  });

  it('keeps the guests when another tab opens an invite', async () => {
    phoneSeats.add(room, guest(1));
    window.history.replaceState({}, '', '/?code=WXYZ');
    vi.resetModules();
    const { phoneSeats: other } = await import('@/utils/phoneSeats');
    expect(other.get().guests).toHaveLength(1);
    window.history.replaceState({}, '', '/');
  });

  it('stays in the shared room while a second tab is in another one', () => {
    phoneSeats.add(room, guest(1));
    saveActiveRoom({ id: 'other', code: 'WXYZ', sessionId: 'owner' });
    phoneSeats.passTo(1);
    expect(roomToResume()).toMatchObject({ id: 'room', sessionId: 'user-1' });
    phoneSeats.passTo(0);
    expect(roomToResume()).toMatchObject({ id: 'room', sessionId: 'owner' });
  });

  it('keeps the guests when the owner leaves the other room of a second tab', () => {
    phoneSeats.add(room, guest(1));
    saveActiveRoom({ id: 'other', code: 'WXYZ', sessionId: 'owner' });
    giveUpSeat();
    expect(phoneSeats.get().guests).toHaveLength(1);
  });

  it('forgets the guests of an earlier evening', async () => {
    phoneSeats.add(room, { ...guest(1), addedAt: Date.now() - 48 * 60 * 60 * 1000 });
    vi.resetModules();
    const { phoneSeats: reloaded } = await import('@/utils/phoneSeats');
    expect(reloaded.get().guests).toEqual([]);
  });
});
