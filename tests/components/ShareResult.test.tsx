import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ShareResult from '@/components/game/ShareResult';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { drawResultCard } from '@/utils/resultCard';
import { Player } from '@/types/game';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('@/utils/resultCard', () => ({ drawResultCard: vi.fn() }));

const share = vi.fn(async () => {});

function screenWith(names: string[]) {
  vi.mocked(useGame).mockReturnValue({
    players: names.map(name => ({ id: name, name, role: 'Seer', team: 'good', is_alive: true }) as Player),
    nightActions: []
  } as unknown as ReturnType<typeof useGame>);
  return <LanguageProvider><ShareResult image={null} title="VILLAGERS TRIUMPH!" subtitle="Well done." /></LanguageProvider>;
}

describe('sharing the result', () => {
  beforeEach(() => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    vi.clearAllMocks();
    vi.mocked(drawResultCard).mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }));
    URL.createObjectURL = vi.fn(() => 'blob:card');
    URL.revokeObjectURL = vi.fn();
    Object.assign(navigator, { share, canShare: () => true });
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'share');
    Reflect.deleteProperty(navigator, 'canShare');
  });

  it('shares the picture', async () => {
    render(screenWith(['Ada']));
    await userEvent.click(await screen.findByRole('button', { name: 'Share' }));
    expect(share).toHaveBeenCalledWith({
      files: [expect.objectContaining({ name: 'pocket-werewolf.jpg', type: 'image/jpeg' })],
      text: expect.stringContaining('VILLAGERS TRIUMPH! https://')
    });
    expect(vi.mocked(drawResultCard).mock.calls[0][0].players).toEqual([
      expect.objectContaining({ name: 'Ada', role: 'Seer', team: 'good', isAlive: true })
    ]);
  });

  it('draws again only when the content changes', async () => {
    const { rerender } = render(screenWith(['Ada']));
    await screen.findByRole('img');
    rerender(screenWith(['Ada']));
    expect(drawResultCard).toHaveBeenCalledOnce();
    rerender(screenWith(['Ada', 'Bora']));
    await waitFor(() => expect(drawResultCard).toHaveBeenCalledTimes(2));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card');
  });

  it('only offers to save where files cannot be shared', async () => {
    Reflect.deleteProperty(navigator, 'canShare');
    render(screenWith(['Ada']));
    expect(await screen.findByRole('link', { name: 'Save' })).toHaveAttribute('download', 'pocket-werewolf.jpg');
    expect(screen.queryByRole('button', { name: 'Share' })).toBeNull();
  });

  it('shows nothing if the picture cannot be drawn', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(drawResultCard).mockRejectedValue(new Error('no canvas'));
    const { container } = render(screenWith(['Ada']));
    await waitFor(() => expect(drawResultCard).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
