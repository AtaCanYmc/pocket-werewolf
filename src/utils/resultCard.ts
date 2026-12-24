import { Team } from '@/types/game';

export interface ResultCard {
  image: string | null;
  tag: string;
  title: string;
  subtitle: string;
  highlight: { title: string; text: string } | null;
  players: { name: string; role: string; image: string; team: Team; isAlive: boolean }[];
  appName: string;
  link: string;
}

const WIDTH = 1080;
const HEIGHT = 1350;
const MARGIN = 64;
const INNER = WIDTH - 2 * MARGIN;
const HERO_HEIGHT = 470;
const TEAM_COLORS: Record<Team, string> = { good: '#34d399', evil: '#fb7185', neutral: '#fbbf24' };
const SANS = 'Inter, system-ui, sans-serif';
const GOTHIC = 'Cinzel, Georgia, serif';

const loadImage = (src: string): Promise<HTMLImageElement | null> => new Promise(resolve => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => resolve(null);
  image.src = src;
});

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

/** Draws the result of a game as a picture to share. It is made on the phone and uploaded nowhere. */
export async function drawResultCard(card: ResultCard): Promise<Blob> {
  // A canvas does not wait for web fonts. Offline it uses the fallbacks.
  await Promise.allSettled([
    document.fonts.load(`900 72px ${GOTHIC}`, card.title),
    document.fonts.load(`700 30px ${SANS}`, card.players.map(p => p.name + p.role).join('')),
    document.fonts.load(`400 30px ${SANS}`, card.subtitle)
  ]);
  const [hero, ...portraits] = await Promise.all([
    card.image ? loadImage(card.image) : null,
    ...card.players.map(p => loadImage(p.image))
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw the result card.');

  ctx.fillStyle = '#0b0f19';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  if (hero) {
    // The faces are in the upper part of the square art
    const scale = WIDTH / hero.width;
    ctx.drawImage(hero, 0, hero.height * 0.08, hero.width, HERO_HEIGHT / scale, 0, 0, WIDTH, HERO_HEIGHT);
  }
  const fade = ctx.createLinearGradient(0, HERO_HEIGHT * 0.45, 0, HERO_HEIGHT);
  fade.addColorStop(0, 'rgba(11, 15, 25, 0)');
  fade.addColorStop(1, '#0b0f19');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, WIDTH, HERO_HEIGHT + 1);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `700 26px ${SANS}`;
  ctx.fillText(card.tag, WIDTH / 2, 440);

  ctx.fillStyle = '#ffffff';
  let size = 72;
  do ctx.font = `900 ${size}px ${GOTHIC}`; while (ctx.measureText(card.title).width > INNER && (size -= 2) > 30);
  ctx.fillText(fit(ctx, card.title, INNER), WIDTH / 2, 520);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `400 30px ${SANS}`;
  let y = 575;
  for (const line of wrap(ctx, card.subtitle, INNER, 2)) {
    ctx.fillText(line, WIDTH / 2, y);
    y += 40;
  }
  y += 6;

  ctx.textAlign = 'left';
  if (card.highlight) {
    const font = `700 30px ${SANS}`;
    ctx.font = font;
    const lines = wrap(ctx, card.highlight.text, INNER - 56, 2);
    const height = 70 + lines.length * 38;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.12)';
    ctx.beginPath();
    ctx.roundRect(MARGIN, y, INNER, height, 24);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.font = `700 24px ${SANS}`;
    ctx.fillText(card.highlight.title, MARGIN + 28, y + 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = font;
    lines.forEach((line, i) => ctx.fillText(line, MARGIN + 28, y + 80 + i * 38));
    y += height + 24;
  }

  // Two columns, as tall as the space allows, centered in what is left
  const gap = 16;
  const column = (INNER - gap) / 2;
  const rows = Math.ceil(card.players.length / 2);
  const space = HEIGHT - 100 - y;
  const row = Math.min(140, space / rows);
  y += (space - rows * row) / 2;
  const portrait = row - 20;
  card.players.forEach((player, i) => {
    const x = MARGIN + (i % 2) * (column + gap);
    const top = y + Math.floor(i / 2) * row;
    ctx.fillStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.beginPath();
    ctx.roundRect(x, top, column, row - 8, 14);
    ctx.fill();

    ctx.globalAlpha = player.isAlive ? 1 : 0.55;
    const image = portraits[i];
    if (image) ctx.drawImage(image, x + 6, top + 6, portrait, portrait);
    const textX = x + portrait + 20;
    const textWidth = column - portrait - 20 - (player.isAlive ? 14 : 52);
    const middle = top + (row - 8) / 2;
    const nameSize = Math.min(34, row * 0.36);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${nameSize}px ${SANS}`;
    ctx.fillText(fit(ctx, player.name, textWidth), textX, middle - 3);
    ctx.fillStyle = TEAM_COLORS[player.team];
    ctx.font = `400 ${nameSize * 0.82}px ${SANS}`;
    ctx.fillText(fit(ctx, player.role, textWidth), textX, middle + nameSize * 0.92);
    ctx.globalAlpha = 1;
    if (!player.isAlive) {
      ctx.font = `${nameSize}px ${SANS}`;
      ctx.fillText('💀', x + column - 46, middle + nameSize * 0.35);
    }
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 28px ${SANS}`;
  ctx.fillText(fit(ctx, `${card.appName}  ·  ${card.link}`, INNER), WIDTH / 2, HEIGHT - 42);

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('The result card is empty.')), 'image/jpeg', 0.9);
  });
}
