const loadSchema = async () => (await import('../../supabase/schema.sql?raw')).default;

/**
 * Copies the database schema, which is downloaded only when asked for. Safari
 * allows copying only during the click, so it gets the pending text at once.
 */
export async function copySchema(): Promise<void> {
  if (typeof ClipboardItem === 'undefined') {
    return navigator.clipboard.writeText(await loadSchema());
  }
  const text = loadSchema().then(sql => new Blob([sql], { type: 'text/plain' }));
  await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text })]);
}
