import { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import LobbyView from '@/components/lobby/LobbyView';
import DayPhase from '@/components/game/DayPhase';
import DeckSheet from '@/components/lobby/DeckSheet';
import RulesSheet from '@/components/lobby/RulesSheet';
import RoleRevealPhase from '@/components/game/RoleRevealPhase';
import GameFrame from '@/components/game/GameFrame';
import GameOverPhase from '@/components/game/GameOverPhase';
import HunterShotPhase from '@/components/game/HunterShotPhase';
import SpectatorView from '@/components/game/SpectatorView';
import DawnPhase from '@/components/game/DawnPhase';
import NightPhase from '@/components/game/NightPhase';
import VotingPhase from '@/components/game/VotingPhase';
import PwaGuideModal from '@/components/modals/PwaGuideModal';
import RoleGuideModal from '@/components/modals/RoleGuideModal';
import SettingsModal from '@/components/modals/SettingsModal';
import StatsModal from '@/components/modals/StatsModal';
import ShareModal from '@/components/modals/ShareModal';
import Home from '@/components/Home';
import RiddleOfTheDay from '@/components/home/RiddleOfTheDay';
import { OpenInBrowser } from '@/components/home/InAppNotice';
import { DEFAULT_PRESETS } from '@/config/roles';
import { useGame } from '@/context/GameContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { Player, RoleId } from '@/types/game';

vi.mock('@/context/GameContext', () => ({ useGame: vi.fn() }));
vi.mock('@/services/gameEngine', () => ({ checkAdminPasswordRequired: () => Promise.resolve(false) }));

const player = (name: string, role: RoleId | null, is_alive = true) => ({ id: name, name, role, is_alive }) as Player;

function show(ui: ReactElement, myRole: RoleId = 'Werewolf') {
  const players = [player('Me', myRole), player('Ada', null), player('Bora', null), player('Cem', 'Villager', false)];
  vi.mocked(useGame).mockReturnValue({
    room: { id: 'r', code: 'ABCD', round: 1, status: 'day', settings: {}, deck: DEFAULT_PRESETS[0].deck },
    players, me: players[0], isHost: true, profile: { name: 'Me', avatar: '🐺' }, credentials: { isConfigured: true }, soundEnabled: true, onlineUsers: [], spectators: [], blockedPlayers: [], middleCards: [],
    votes: [{ round: 1, voter_id: 'Me', target_id: 'Ada' }], votesCast: 1, nightActions: [],
    logs: [{ id: 'l', type: 'chat', message: 'hello', sender_id: 'Ada', sender_name: 'Ada' }]
  } as unknown as ReturnType<typeof useGame>);
  return render(<LanguageProvider><main><h1>Game</h1>{ui}</main></LanguageProvider>);
}

const close = vi.fn();

describe('accessibility', () => {
  beforeEach(() => {
    localStorage.setItem('PW_LANGUAGE', 'en');
    close.mockClear();
  });

  it.each<[string, ReactElement, RoleId?]>([
    ['menu', <Home onOpenSettings={close} onOpenGuide={close} onOpenPwaGuide={close} />],
    ['riddle of the day', <RiddleOfTheDay onClose={close} />],
    ['lobby', <LobbyView onOpenShare={close} />],
    ['roles of the room', <DeckSheet onClose={close} />],
    ['house rules', <RulesSheet onClose={close} />],
    ['role reveal', <RoleRevealPhase />],
    ['frame of a game', <GameFrame onOpenSettings={close} onOpenGuide={close} onOpenShare={close}><p>page</p></GameFrame>],
    ['night of a Villager', <NightPhase />, 'Villager'],
    ['night of a Werewolf', <NightPhase />],
    ['night of a Seer', <NightPhase />, 'Seer'],
    ['night of a Doctor', <NightPhase />, 'Doctor'],
    ['night of a Witch', <NightPhase />, 'Witch'],
    ['night of Cupid', <NightPhase />, 'Cupid'],
    ['dawn', <DawnPhase />],
    ['day', <DayPhase />],
    ['vote', <VotingPhase />],
    ['last shot', <HunterShotPhase />],
    ['end of a game', <GameOverPhase onOpenShare={close} />],
    ['watching', <SpectatorView />],
    ['settings', <SettingsModal onClose={close} />],
    ['role guide', <RoleGuideModal onClose={close} />],
    ['install guide', <PwaGuideModal onClose={close} />],
    ['way out of an app', <OpenInBrowser app="Instagram" onClose={close} />],
    ['my record', <StatsModal onClose={close} />],
    ['invitation', <ShareModal onClose={close} />]
  ])('has no known violation: %s', async (_name, ui, role) => {
    const { container } = show(ui, role);
    // jsdom has no layout, so colors can only be checked in a browser
    const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.html).join(' ')}`)).toEqual([]);
  });

  it('says which choice is selected', () => {
    show(<VotingPhase />);
    expect(screen.getByRole('button', { name: /Ada/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Bora/ })).toHaveAttribute('aria-pressed', 'false');
  });

  it('opens dialogs as modal dialogs with a name', () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    show(<RoleGuideModal onClose={close} />);
    expect(showModal).toHaveBeenCalledOnce();
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAccessibleName();
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(close).toHaveBeenCalledOnce();
  });
});
