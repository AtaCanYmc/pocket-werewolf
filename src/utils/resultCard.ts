import { Team } from '@/types/game';
import { FACTION_MARKS, HILLS, RAYS, WOLF } from '@/woodcut/cuts';

export interface ResultCard {
  /** The werewolves won: the page is dark and shows their head */
  isDark: boolean;
  title: string;
  subtitle: string;
  highlight: { title: string; text: string } | null;
  /** `note` stands below the name. Without a team there is no mark beside it. */
  players: { name: string; note: string; team?: Team; isAlive: boolean }[];
  appName: string;
  link: string;
}

const WIDTH = 1080;
const HEIGHT = 1350;
const MARGIN = 64;
const INNER = WIDTH - 2 * MARGIN;
const LINE = 8;
const SANS = "'Atkinson Hyperlegible', system-ui, sans-serif";
const TITLE = "'Grenze Gotisch', Georgia, serif";
// The colors of woodcut.css
const DAY = { ink: '#16211f', paper: '#b9c8c0', red: '#a3231f' };
const NIGHT = { ink: '#cbd8d1', paper: '#0f1a1b', red: '#e2574c' };

function fit(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  const letters = [...text];
  while (letters.length > 0 && ctx.measureText(`${letters.join('')}…`).width > width) letters.pop();
  return `${letters.join('').trimEnd()}…`;
}

/** Splits the text into at most `maxLines` lines, in the current font. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const longer = lines.length > 0 ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length > 0 && ctx.measureText(longer).width <= width) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  if (lines.length > maxLines) lines.splice(maxLines - 1, lines.length, lines.slice(maxLines - 1).join(' '));
  return lines.map(line => fit(ctx, line, width));
}

/** The sun over the hills, and in front of it the wolf if it won. The same cuts as in WolfAndSun. */
function drawArt(ctx: CanvasRenderingContext2D, { ink, paper, red }: typeof DAY, hasWolf: boolean, height: number) {
  const scale = height / 372;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, WIDTH, height);
  ctx.clip();
  ctx.translate(WIDTH / 2, 0);
  ctx.scale(scale, scale);
  ctx.translate(-195, -40);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.stroke(new Path2D(RAYS));
  ctx.fillStyle = hasWolf ? red : ink;
  ctx.beginPath();
  ctx.arc(195, 190, 104, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillStyle = paper;
  if (hasWolf) {
    ctx.save();
    ctx.translate(70, 176);
    ctx.scale(1.15, 1.15);
    ctx.lineWidth = 4;
    const wolf = new Path2D(WOLF);
    ctx.fill(wolf);
    ctx.stroke(wolf);
    ctx.restore();
  }
  ctx.fill(new Path2D(`${HILLS}V412H-1700Z`));
  ctx.stroke(new Path2D(HILLS));
  ctx.restore();
}

/** Draws the result of a game, or of a whole evening, as a picture to share. It is made on the phone and uploaded nowhere. */
export async function drawResultCard(card: ResultCard): Promise<Blob> {
  // A canvas does not wait for web fonts
  await Promise.allSettled([
    document.fonts.load(`800 120px ${TITLE}`, card.title + card.appName),
    document.fonts.load(`700 34px ${SANS}`, card.players.map(p => p.name).join('') + (card.highlight?.title ?? '')),
    document.fonts.load(`400 34px ${SANS}`, card.subtitle + card.link + card.players.map(p => p.note).join(''))
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw the result card.');

  const colors = card.isDark ? NIGHT : DAY;
  const { ink, paper, red } = colors;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // A big village needs the room for its names
  const artHeight = card.players.length > 10 ? 250 : 440;
  drawArt(ctx, colors, card.isDark, artHeight);

  ctx.fillStyle = ink;
  let size = 132;
  do ctx.font = `800 ${size}px ${TITLE}`; while (ctx.measureText(card.title).width > INNER && (size -= 4) > 48);
  let y = artHeight + 24 + size * 0.75;
  ctx.fillText(fit(ctx, card.title, INNER), MARGIN, y);
  y += 60;

  ctx.font = `400 34px ${SANS}`;
  for (const line of wrap(ctx, card.subtitle, INNER, 2)) {
    ctx.fillText(line, MARGIN, y);
    y += 44;
  }

  if (card.highlight) {
    y += 24;
    ctx.font = `400 34px ${SANS}`;
    const lines = wrap(ctx, card.highlight.text, INNER - 32, 2);
    // A red bar beside it
    ctx.fillStyle = red;
    ctx.fillRect(MARGIN, y - 32, LINE, 44 + lines.length * 44);
    ctx.fillStyle = ink;
    lines.forEach((line, i) => ctx.fillText(line, MARGIN + 32, y + 44 + i * 44));
    ctx.font = `700 34px ${SANS}`;
    ctx.fillText(fit(ctx, card.highlight.title, INNER - 32), MARGIN + 32, y);
    y += 44 + lines.length * 44;
  }

  // Two ruled columns, as tall as the space allows
  const gap = 40;
  const column = (INNER - gap) / 2;
  const rows = Math.ceil(card.players.length / 2);
  const bottom = HEIGHT - 110;
  const row = Math.min(120, (bottom - y) / rows);
  y = bottom - rows * row;
  card.players.forEach((player, i) => {
    const x = MARGIN + (i % 2) * (column + gap);
    const top = y + Math.floor(i / 2) * row;
    const nameSize = Math.min(38, row * 0.42);
    const mark = player.team ? nameSize * 1.1 : 0;
    ctx.fillStyle = ink;
    ctx.fillRect(x, top, column, LINE / 2);

    if (player.team) {
      ctx.save();
      ctx.translate(x, top + (row - mark) / 2);
      ctx.scale(mark / 24, mark / 24);
      ctx.fill(new Path2D(FACTION_MARKS[player.team]));
      if (!player.isAlive) {
        ctx.strokeStyle = red;
        ctx.lineWidth = 4;
        ctx.stroke(new Path2D('M0 0L24 24M24 0L0 24'));
      }
      ctx.restore();
    }

    const textX = x + (mark && mark + 20);
    const textWidth = x + column - textX;
    const middle = top + row / 2 + 2;
    ctx.font = `700 ${nameSize}px ${SANS}`;
    ctx.fillText(fit(ctx, player.name, textWidth), textX, middle - 2);
    ctx.font = `400 ${nameSize * 0.84}px ${SANS}`;
    ctx.fillText(fit(ctx, player.note, textWidth), textX, middle + nameSize * 0.9);
  });

  ctx.fillRect(MARGIN, bottom, INNER, LINE);
  ctx.font = `800 52px ${TITLE}`;
  ctx.fillText(card.appName, MARGIN, HEIGHT - 42);
  const nameWidth = ctx.measureText(card.appName).width;
  ctx.textAlign = 'right';
  ctx.font = `400 28px ${SANS}`;
  ctx.fillText(fit(ctx, card.link, INNER - nameWidth - 32), WIDTH - MARGIN, HEIGHT - 44);

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The result card is empty.')), 'image/jpeg', 0.9);
  });
}
