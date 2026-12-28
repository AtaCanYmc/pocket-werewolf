import type { PlayerView, Player } from '@/types/game';
import { describe as render } from '../../packages/sdk/src/describe';
import { movesOf } from './moves';

export { secondsLeft, describeEntry } from '../../packages/sdk/src/describe';
export function describe(view: PlayerView, me: Player, seconds: number | null) {
  return render(view, me, seconds, movesOf(view, me));
}
