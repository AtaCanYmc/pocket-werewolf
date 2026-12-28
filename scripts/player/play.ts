import { getSupabaseCredentials } from '@/lib/supabase';
import { openSeat, type Seat } from '../../packages/sdk/src/seat';
import { connectPlayer } from '../../packages/sdk/src/transport';

export type { NewTable } from '../../packages/sdk/src/seat';

/** The old slot argument is still accepted. Every seat now gets its own sign-in. */
export async function sitDown(options: Seat & { slot?: number }) {
  const { url, key } = getSupabaseCredentials();
  const connection = await connectPlayer({ server: url, publicKey: key });
  try {
    const { type, leave, finished, state, code } = await openSeat(options, connection.actions);
    void finished.then(connection.dispose);
    return { type, leave, finished, state, code };
  } catch (error) {
    connection.dispose();
    throw error;
  }
}
