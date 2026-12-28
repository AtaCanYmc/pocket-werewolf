import * as game from '@/services/gameEngine';
import { playerMoves } from '../../packages/sdk/src/moves';

export type { Move } from '../../packages/sdk/src/moves';
export const { movesOf, makeMove } = playerMoves(game);
