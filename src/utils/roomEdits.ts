/**
 * The host's changes to the deck and the rules that are on their way to the database.
 * They show at once, so an answer that was asked for before they were saved must not
 * undo them: the next tap would build on the old deck and lose a role for good.
 */
let unsaved = 0;
let savedCount = 0;
let last: Promise<unknown> = Promise.resolve();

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
