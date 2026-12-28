import { OLD_ADDRESS_MARK } from '@/utils/arrival';
import { phoneSeats, roomToResume } from '@/utils/phoneSeats';
import { playerStats } from '@/utils/playerStats';
import { savedDecks } from '@/utils/savedDecks';
import { tvScreen } from '@/utils/tvScreen';

const OLD_HOST = 'pocketwerewolf.atacanymc.com.tr';
const NEW_ADDRESS = 'https://pocketwerewolf.com.tr/';

/**
 * Where a page that was opened at the first address of the game should go instead, with what
 * src/utils/arrival.ts unpacks there. Null for a page that stays: at any other address, in a room,
 * because the player in it is known only to this address, and on a server of one's own, which a
 * link may not hand over.
 */
export function newAddress({ host, search }: Pick<Location, 'host' | 'search'>): string | null {
  if (host !== OLD_HOST || !navigator.onLine) return null;
  const read = (key: string) => {
    try { return localStorage.getItem(key); } catch { return null; }
  };
  if (roomToResume() || phoneSeats.get().room || tvScreen.get().roomId || read('PW_SUPABASE_URL')) return null;

  const { played } = playerStats.get();
  const { decks } = savedDecks.get();
  const luggage = {
    language: read('PW_LANGUAGE') ?? undefined,
    name: read('PW_PLAYER_NAME') ?? undefined,
    avatar: read('PW_PLAYER_AVATAR') ?? undefined,
    stats: played > 0 ? playerStats.get() : undefined,
    decks: decks.length > 0 ? decks : undefined
  };
  const mark = Object.values(luggage).some(Boolean) ? OLD_ADDRESS_MARK + encodeURIComponent(JSON.stringify(luggage)) : '';
  return NEW_ADDRESS + search + mark;
}
