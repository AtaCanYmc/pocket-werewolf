/**
 * The host's changes to the deck, the rules and the table that are on their way to the database.
 * They show at once, so an answer that was asked for before they were saved must not
 * undo them: the next tap would build on the old deck and lose a role for good.
 */
let unsaved = 0;
let savedCount = 0;
let last: Promise<unknown> = Promise.resolve();
const removed = new Set<string>();

export const roomEdits = {
  /** Sends one change after the other, so that an older one never arrives last. */
  save(send: () => Promise<void>): Promise<void> {
    unsaved += 1;
    const saving = last.then(send).finally(() => {
      unsaved -= 1;
      savedCount += 1;
    });
    last = saving.catch(() => {});
    return saving;
  },

  /** Saves that a player leaves the lobby. Older answers would bring them back, and a role with them. */
  async remove(playerId: string, send: () => Promise<void>): Promise<void> {
    removed.add(playerId);
    try {
      await this.save(send);
    } catch (err: unknown) {
      removed.delete(playerId);
      throw err;
    }
  },

  /** The players of an answer that may lack a change, without those who were removed. */
  withoutRemoved<T extends { id: string }>(players: T[]): T[] {
    return players.filter(player => !removed.has(player.id));
  },

  /** Resolves when every change made so far has been saved or refused. */
  settled(): Promise<unknown> {
    return last;
  },

  /** Call before asking for the room. The result says whether the answer may lack a change. */
  watch(): () => boolean {
    const before = savedCount;
    return () => unsaved > 0 || savedCount !== before;
  }
};
