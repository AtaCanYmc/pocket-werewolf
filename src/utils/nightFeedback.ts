import { sound } from '@/utils/audio';
import { haptics } from '@/utils/haptics';

/**
 * The only feedback for a tap at night. It takes no arguments on purpose: around one
 * table, a sound or vibration that differs by role would tell the others who has one.
 */
export function nightFeedback(): void {
  sound.playClick();
  haptics.selection();
}
