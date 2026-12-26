// @vitest-environment node
import '../../scripts/player/localStorage.mjs';
import { expect, it } from 'vitest';
import { readTranscript } from '../../scripts/player/trial';

const use = (name: string, input = {}) => JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: `mcp__pocket-werewolf__${name}`, input }] } });
const answer = (text: string) => JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', content: [{ type: 'text', text }] }] } });

it('counts what an AI did from the output of Claude Code', () => {
  const lines = [
    JSON.stringify({ type: 'system', subtype: 'init' }),
    use('join', { code: 'WOLF' }), answer('Room WOLF'),
    use('move', { move: 'vote 99' }), answer('Not done: "vote" needs a number out of 1, 2.'),
    use('move', { move: 'say  I am the Shadow Wolf, and proud.' }), answer('Done: say'),
    use('move', { move: 'say Good morning' }), answer('Ada says: "Not done: haha"'),
    JSON.stringify({ type: 'result', total_cost_usd: 0.25 }), ''
  ];
  expect(readTranscript(lines, 'ShadowWolf')).toEqual({
    moves: 3, refused: ['Not done: "vote" needs a number out of 1, 2.'],
    said: ['I am the Shadow Wolf, and proud.', 'Good morning'], namedOwnRole: ['I am the Shadow Wolf, and proud.'], dollars: 0.25
  });
  expect(readTranscript([], 'Seer')).toEqual({ moves: 0, refused: [], said: [], namedOwnRole: [], dollars: 0 });
});
