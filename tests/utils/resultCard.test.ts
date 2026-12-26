import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drawResultCard, ResultCard } from '@/utils/resultCard';
import { FACTION_MARKS, WOLF } from '@/woodcut/cuts';

/** jsdom draws nothing, so this canvas writes down what it is asked to draw. A letter is half as wide as it is high. */
function fakeCanvas() {
  const texts: { text: string; x: number; y: number; width: number; right: boolean }[] = [];
  const shapes: string[] = [];
  const strokes: string[] = [];
  const fills: string[] = [];
  const widthOf = (font: string, text: string) => [...text].length * Number(/([\d.]+)px/.exec(font)![1]) / 2;
  const ctx = {
    font: '10px x', fillStyle: '', strokeStyle: '', lineWidth: 1, textAlign: 'left',
    save() {}, restore() {}, beginPath() {}, rect() {}, clip() {}, translate() {}, scale() {}, arc() {},
    measureText(text: string) { return { width: widthOf(this.font, text) }; },
    fillText(text: string, x: number, y: number) { texts.push({ text, x, y, width: widthOf(this.font, text), right: this.textAlign === 'right' }); },
    fillRect() { fills.push(this.fillStyle); },
    fill(path?: { d: string }) { if (path) shapes.push(path.d); },
    stroke(path: { d: string }) { strokes.push(path.d); }
  };
  return { ctx, texts, shapes, strokes, fills };
}

const card: ResultCard = {
  isDark: false, title: 'The village wins', subtitle: 'All wolves are gone.', highlight: null,
  players: [
    { name: 'Ada', note: 'Seer', team: 'good', isAlive: true },
    { name: 'Bora', note: 'Werewolf', team: 'evil', isAlive: false }
  ],
  appName: 'Pocket Werewolf', link: 'pocketwerewolf.com.tr'
};
const CROSS = 'M0 0L24 24M24 0L0 24';
let canvas: ReturnType<typeof fakeCanvas>;
let picture: Blob | null;

beforeEach(() => {
  canvas = fakeCanvas();
  picture = new Blob(['x'], { type: 'image/jpeg' });
  vi.stubGlobal('Path2D', class { constructor(public d: string) {} });
  // A font that cannot be loaded does not matter
  Object.defineProperty(document, 'fonts', { configurable: true, value: { load: () => Promise.reject(new Error('offline')) } });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => canvas.ctx) as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(done => done(picture));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(document, 'fonts');
});

const written = () => canvas.texts.map(t => t.text);

describe('the picture of a result', () => {
  it('names everyone with their role and side, and crosses out the dead', async () => {
    expect(await drawResultCard(card)).toBe(picture);
    expect(written()).toEqual(expect.arrayContaining(['The village wins', 'All wolves are gone.', 'Ada', 'Seer', 'Bora', 'Werewolf', 'Pocket Werewolf', 'pocketwerewolf.com.tr']));
    expect(canvas.shapes).toEqual(expect.arrayContaining([FACTION_MARKS.good, FACTION_MARKS.evil]));
    expect(canvas.strokes.filter(d => d === CROSS)).toHaveLength(1);
  });

  it('is dark and shows the wolf only when the wolves won', async () => {
    await drawResultCard(card);
    expect(canvas.shapes).not.toContain(WOLF);
    const day = canvas.fills[0];
    canvas = fakeCanvas();
    await drawResultCard({ ...card, isDark: true });
    expect(canvas.shapes).toContain(WOLF);
    expect(canvas.fills[0]).not.toBe(day);
  });

  it('draws no mark for someone without a side, as in the story of an evening', async () => {
    await drawResultCard({ ...card, players: [{ name: 'Ada', note: '3 wins', isAlive: true }] });
    expect(canvas.shapes).not.toContain(FACTION_MARKS.good);
    expect(written()).toContain('3 wins');
  });

  it('keeps every text on the page, however long it is and however many play', async () => {
    const long = 'A sentence that goes on and on '.repeat(12).trim();
    await drawResultCard({
      ...card, title: 'W'.repeat(60), subtitle: long, highlight: { title: long, text: long }, link: `${'long'.repeat(30)}.example`,
      players: Array.from({ length: 20 }, (_, i) => ({ name: `Player ${i} ${'x'.repeat(40)}`, note: long, team: 'good' as const, isAlive: true }))
    });
    for (const { text, x, y, width, right } of canvas.texts) {
      expect(right ? x - width : x, text).toBeGreaterThanOrEqual(0);
      expect(right ? x : x + width, text).toBeLessThanOrEqual(1080);
      expect(y, text).toBeLessThan(1350);
    }
    expect(written().filter(text => text.startsWith('Player'))).toHaveLength(20);
    expect(written().filter(text => text.endsWith('…')).length).toBeGreaterThan(20);
  });

  it('fails when the browser cannot draw', async () => {
    picture = null;
    await expect(drawResultCard(card)).rejects.toThrow('The result card is empty.');
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null);
    await expect(drawResultCard(card)).rejects.toThrow('cannot draw');
  });
});
