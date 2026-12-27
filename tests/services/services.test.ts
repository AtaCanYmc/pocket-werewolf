import { beforeEach, describe, expect, it, vi } from 'vitest';
import { callRpc, callWithoutUser } from '@/lib/supabase';
import { checkAdminPasswordRequired } from '@/services/adminService';
import { createRoom, joinRoom } from '@/services/roomService';

vi.mock('@/lib/supabase', () => ({ callRpc: vi.fn(), callWithoutUser: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(callWithoutUser).mockResolvedValue(null);
});

describe('the password for opening rooms', () => {
  it('is asked for only when the server says so', async () => {
    vi.mocked(callWithoutUser).mockResolvedValueOnce(true);
    expect(await checkAdminPasswordRequired()).toBe(true);
    vi.mocked(callWithoutUser).mockResolvedValueOnce(false);
    expect(await checkAdminPasswordRequired()).toBe(false);
  });

  it('is not asked for when nobody can tell, because the database checks it anyway', async () => {
    vi.mocked(callWithoutUser).mockRejectedValueOnce(new Error('Failed to fetch'));
    expect(await checkAdminPasswordRequired()).toBe(false);
    expect(await checkAdminPasswordRequired()).toBe(false);
  });
});

it('opens a room with the usual rules where the host chose none, even if cleaning up fails', async () => {
  vi.mocked(callWithoutUser).mockRejectedValue(new Error('Failed to fetch'));
  vi.mocked(callRpc).mockResolvedValue('room');
  expect(await createRoom('Ada', '🐺', [], { allowSelfProtect: false })).toBe('room');
  expect(callRpc).toHaveBeenCalledExactlyOnceWith('create_room', expect.objectContaining({
    p_settings: expect.objectContaining({ revealRoleOnDeath: true, allowSelfProtect: false }), p_admin_password: null
  }));
});

describe('joining a room', () => {
  it('is not repeated with a password, or a wrong one would count twice', async () => {
    vi.mocked(callRpc).mockResolvedValue({ room: {} });
    await joinRoom('WOLF', 'Ada', '🐺', 'moon');
    expect(callRpc).toHaveBeenLastCalledWith('join_room', { p_code: 'WOLF', p_name: 'Ada', p_avatar: '🐺', p_room_password: 'moon' }, { isRepeatable: false, slot: undefined });
    await joinRoom('WOLF', 'TV', '🐺', undefined, true);
    expect(callRpc).toHaveBeenLastCalledWith('join_room', expect.objectContaining({ p_watch: true, p_room_password: null }), { isRepeatable: true, slot: undefined });
  });

  it('fails with a wrong password, which the database answers instead of failing', async () => {
    vi.mocked(callRpc).mockResolvedValue({ error: 'Wrong password.' });
    await expect(joinRoom('WOLF', 'Ada', '🐺', 'x')).rejects.toThrow('Wrong password.');
  });
});
