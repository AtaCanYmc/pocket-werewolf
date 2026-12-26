import { beforeEach, expect, it, vi } from 'vitest';
import { loadTranslations } from '@/i18n/translations';
import { newAddress } from '@/utils/departure';
import { countVisit } from '@/utils/measure';

const { register } = vi.hoisted(() => ({ register: vi.fn() }));
vi.mock('virtual:pwa-register', () => ({ registerSW: register }));
vi.mock('@/App', () => ({ default: () => 'The app' }));
vi.mock('@/i18n/translations', async original => ({ ...await original<object>(), loadTranslations: vi.fn() }));
vi.mock('@/utils/departure', () => ({ newAddress: vi.fn() }));
vi.mock('@/utils/errorReports', () => ({ watchForErrors: vi.fn(), notePhase: vi.fn(), reportError: vi.fn() }));
vi.mock('@/utils/measure', () => ({ countVisit: vi.fn(), markInternal: vi.fn(), followGame: vi.fn(), countRoom: vi.fn() }));

const start = () => {
  vi.resetModules();
  return import('@/main');
};
const page = () => document.getElementById('root')!;

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.setItem('PW_LANGUAGE', 'de');
  document.body.innerHTML = '<div id="root"></div>';
});

it('loads the texts, counts the visit and draws the app', async () => {
  await start();
  await vi.waitFor(() => expect(page()).toHaveTextContent('The app'));
  expect(loadTranslations).toHaveBeenCalledWith('de');
  expect(countVisit).toHaveBeenCalledExactlyOnceWith('de');
  expect(register).toHaveBeenCalledWith(expect.objectContaining({ immediate: true }));
});

it('says in the language of the player that the texts could not be loaded', async () => {
  vi.mocked(loadTranslations).mockRejectedValue(new Error('offline'));
  await expect(start()).rejects.toThrow('offline');
  expect(page()).toHaveTextContent('Das Spiel konnte nicht geladen werden.');
  expect(page().querySelector('button')).toHaveTextContent('Neu laden');
  expect(countVisit).not.toHaveBeenCalled();
});

it('does nothing else at an old address', async () => {
  vi.mocked(newAddress).mockReturnValue('#moved');
  void start();
  await vi.waitFor(() => expect(window.location.hash).toBe('#moved'));
  expect(loadTranslations).not.toHaveBeenCalled();
  expect(countVisit).not.toHaveBeenCalled();
});
