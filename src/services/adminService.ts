import { callWithoutUser } from '@/lib/supabase';
import { logger } from '@/utils/logger';

/**
 * Checks if the server requires an admin password to create a room.
 */
export async function checkAdminPasswordRequired(): Promise<boolean> {
  try {
    return Boolean(await callWithoutUser<boolean>('is_admin_password_required'));
  } catch (err) {
    logger.warn('Failed to check if admin password is required:', err);
    return false;
  }
}
