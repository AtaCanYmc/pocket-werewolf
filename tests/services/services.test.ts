import { beforeEach, describe, expect, it, vi } from 'vitest';
import { callRpc, getSupabase } from '@/lib/supabase';
import { checkAdminPasswordRequired } from '@/services/adminService';
import { createRoom, joinRoom } from '@/services/roomService';

vi.mock('@/lib/supabase', () => ({ callRpc: vi.fn(), getSupabase: vi.fn() }));
const rpc = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(getSupabase).mockReturnValue({ rpc } as unknown as ReturnType<typeof getSupabase>);
});

describe('the password for opening rooms', () => {
  it('is asked for only when the server says so', async () => {
    rpc.mockResolvedValueOnce({ data: true, error: null });
    expect(await checkAdminPasswordRequired()).toBe(true);
    rpc.mockResolvedValueOnce({ data: false, error: null });
    expect(await checkAdminPasswordRequired()).toBe(false);
  });

  it('is not asked for when nobody can tell, because the database checks it anyway', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'no such function' } });
    expect(await checkAdminPasswordRequired()).toBe(false);
    rpc.mockRejectedValueOnce(new Error('Failed to fetch'));
    expect(await checkAdminPasswordRequired()).toBe(false);
    vi.mocked(getSupabase).mockReturnValue(null);
    expect(await checkAdminPasswordRequired()).toBe(false);
  });
});

it('opens a room with the usual rules where the host chose none, even if cleaning up fails', async () => {
  rpc.mockRejectedValue(new Error('Failed to fetch'));
  vi.mocked(callRpc).mockResolvedValue('room');
  expect(await createRoom('Ada', '🐺', [], { allowSelfProtect: false })).toBe('room');
  expect(callRpc).toHaveBeenCalledExactlyOnceWith('create_room', expect.objectContaining({
    p_settings: expect.objectContaining({ revealRoleOnDeath: true, allowSelfProtect: false }), p_admin_password: null
  }));
});

describe('joining a room', () => {
  beforeEach(() => { rpc.mockResolvedValue({ error: null }); });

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
