import { ANGLES, PETAL_D } from '@/components/ui/sakura-flower';
import { seededRandom, type Ground } from '@/lib/replay-style';

/** Draws the shareable replay picture: logo, posters and figures on the viewer's own colors. */
export interface ReplayCardData {
  year: number;
  time: string;
  episodes: number;
  streak: number;
  genre: string | null;
  persona: string;
  username: string | null;
  top: { title: string; cover: string | null }[];
  ground: Ground;
  /** Places the petals (same viewer, same picture). */
  seed: number;
}

export type CardFormat = 'portrait' | 'landscape';
export const CARD_SIZES: Record<CardFormat, { w: number; h: number }> = {
  portrait: { w: 1080, h: 1920 },
  landscape: { w: 1920, h: 1080 },
};

type Box = { x: number; y: number; w: number; h: number };

/** null when the picture can't be read (offline, refused): the card is drawn without it. */
async function loadPicture(url: string | null): Promise<ImageBitmap | null> {
  if (!url) return null;
  try {
    // `reload`: the copy cached by the page's <img> has no CORS header and would be refused.
    const res = await fetch(url, { mode: 'cors', cache: url.startsWith('/') ? 'default' : 'reload', signal: AbortSignal.timeout(10_000) });
    return res.ok ? await createImageBitmap(await res.blob()) : null;
  } catch {
    return null;
  }
}

/** Cuts a text that doesn't fit. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > width) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

function flower(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, angle: number) {
  const petal = new Path2D(PETAL_D);
  const all = new Path2D();
  // One path: the overlaps of the petals don't show through the transparency.
  for (const a of ANGLES) all.addPath(petal, new DOMMatrix().translateSelf(50, 50).rotateSelf(a).translateSelf(-50, -51));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size / 100, size / 100);
  ctx.translate(-50, -50);
  ctx.fill(all);
  ctx.restore();
}

function poster(ctx: CanvasRenderingContext2D, img: ImageBitmap | null, box: Box, rank: number, c: Ground, display: string) {
  const r = Math.round(box.w * 0.07);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, r);
  ctx.clip();
  ctx.fillStyle = c.accent;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  if (img) {
    const k = Math.max(box.w / img.width, box.h / img.height);
    const sw = box.w / k;
    const sh = box.h / k;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, box.x, box.y, box.w, box.h);
  }
  // Rank, on a corner tab.
  const s = Math.round(Math.max(box.w * 0.2, 56));
  ctx.fillStyle = c.bg;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, s, s, [0, 0, r, 0]);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = c.ink;
  ctx.font = `400 ${Math.round(s * 0.78)}px ${display}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(rank), box.x + s / 2, box.y + s / 2 + s * 0.05);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/** The #1 on the left, two or four others in a grid of the same height (two posters: same size). */
function posterBoxes(n: number, x: number, y: number, h: number, gap: number): Box[] {
  const w = (h * 2) / 3;
  const sh = (h - gap) / 2;
  const sw = (sh * 2) / 3;
  const out: Box[] = [{ x, y, w, h }];
  if (n === 2) return [...out, { x: x + w + gap, y, w, h }];
  if (n < 2) return out;
  const columns = n >= 5 ? 2 : 1;
  for (let i = 0; i < columns * 2; i++) {
    out.push({ x: x + w + gap + (i % columns) * (sw + gap), y: y + Math.floor(i / columns) * (sh + gap), w: sw, h: sh });
  }
  return out;
}

export async function drawReplayCard(d: ReplayCardData, format: CardFormat): Promise<Blob> {
  const { w: W, h: H } = CARD_SIZES[format];
  const wide = format === 'landscape';
  const c = d.ground;
  const top = d.top.slice(0, 5);
  const [icon, word, ...covers] = await Promise.all([loadPicture('/icon.png'), loadPicture('/text.png'), ...top.map((t) => loadPicture(t.cover))]);
  await document.fonts.ready;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  const css = getComputedStyle(document.body);
  const display = css.getPropertyValue('--font-impact').trim() || getComputedStyle(document.documentElement).getPropertyValue('--font-impact').trim() || 'sans-serif';
  const sans = css.fontFamily || 'sans-serif';
  const M = wide ? 100 : 80;

  // Background: flat color, the big blossom, a few petals.
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = c.accent;
  ctx.globalAlpha = 0.11;
  if (wide) flower(ctx, W * 0.36, H * 1.02, 1100, 0.3);
  else flower(ctx, W * 0.95, H * 0.2, 1150, 0.3);
  const random = seededRandom(d.seed);
  const petal = new Path2D(PETAL_D);
  ctx.globalAlpha = 0.22;
  for (let i = 0; i < 12; i++) {
    const k = 0.45 + random() * 0.5;
    ctx.save();
    ctx.translate(random() * W, random() * H);
    ctx.rotate(random() * Math.PI * 2);
    ctx.scale(k * 0.8, k);
    ctx.translate(-50, -30);
    ctx.fill(petal);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  const put = (s: string, x: number, y: number, size: number, o: { font?: 'display' | 'sans'; weight?: number; color?: string; width?: number; align?: CanvasTextAlign } = {}) => {
    ctx.font = o.font === 'display' ? `400 ${size}px ${display}` : `${o.weight ?? 600} ${size}px ${sans}`;
    ctx.fillStyle = o.color ?? c.ink;
    ctx.textAlign = o.align ?? 'left';
    ctx.fillText(fit(ctx, s, o.width ?? W - 2 * M), x, y);
    ctx.textAlign = 'left';
  };

  /** The total is never cut: it gets smaller instead (« 1 234 h 56 »). */
  const time = (x: number, y: number, size: number, width: number) => {
    ctx.font = `400 ${size}px ${display}`;
    put(d.time, x, y, Math.floor(size * Math.min(1, width / ctx.measureText(d.time).width)), { font: 'display', color: c.accent, width: width + 2 });
  };

  // Logo: the app icon and the wordmark, in the text color.
  const logoY = wide ? 80 : 84;
  if (icon) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(M, logoY, 104, 104, 26);
    ctx.clip();
    ctx.drawImage(icon, M, logoY, 104, 104);
    ctx.restore();
  }
  if (word) {
    const tint = document.createElement('canvas');
    tint.width = word.width;
    tint.height = word.height;
    const t = tint.getContext('2d')!;
    t.drawImage(word, 0, 0);
    t.globalCompositeOperation = 'source-in';
    t.fillStyle = c.ink;
    t.fillRect(0, 0, tint.width, tint.height);
    ctx.drawImage(tint, M + 112, logoY - 4, 336, 112);
  } else put('SAKURA', M + 128, logoY + 78, 76, { font: 'display' });

  const stats: [string, string][] = [
    [String(d.episodes), d.episodes > 1 ? 'épisodes' : 'épisode'],
    [String(d.streak), d.streak > 1 ? 'jours d’affilée' : 'jour d’affilée'],
  ];
  const footer = `${d.username ? `@${d.username} · ` : ''}sakura.thefoxy.me`;

  if (wide) {
    const right = 911;
    const left = right - M - 50;
    put(`Mon replay ${d.year}`, M, 330, 46);
    time(M - 6, 570, 270, left);
    put('devant des animes', M, 636, 42, { width: left });
    stats.forEach(([v, l], i) => {
      const x = M + i * 340;
      put(v, x, 800, 120, { font: 'display', width: 310 });
      put(l, x, 846, 32, { weight: 500, width: 310 });
    });
    put(d.genre ? `${d.persona} · ${d.genre}` : d.persona, M, 930, 38, { width: left });
    put(footer, M, 1000, 30, { weight: 500, width: left });
    const boxes = posterBoxes(top.length, right, 170, 660, 22);
    boxes.forEach((b, i) => poster(ctx, covers[i], b, i + 1, c, display));
    if (top[0]) {
      put('Mon anime de l’année', boxes[0].x, 900, 32, { weight: 500, width: W - M - right });
      put(top[0].title, boxes[0].x, 956, 46, { weight: 700, width: W - M - boxes[0].x });
    }
  } else {
    put(`Replay ${d.year}`, W - M, logoY + 72, 64, { font: 'display', align: 'right', width: 400 });
    time(M - 8, 530, 310, W - 2 * M);
    put('devant des animes', M, 602, 48);
    const boxes = posterBoxes(top.length, M, 680, 667, 22);
    boxes.forEach((b, i) => poster(ctx, covers[i], b, i + 1, c, display));
    if (top[0]) {
      put('Mon anime de l’année', M, 1400, 34, { weight: 500 });
      put(top[0].title, M, 1458, 52, { weight: 700 });
    }
    stats.forEach(([v, l], i) => {
      const x = M + i * 460;
      put(v, x, 1625, 130, { font: 'display', width: 430 });
      put(l, x, 1674, 36, { weight: 500, width: 430 });
    });
    put(d.genre ? `${d.persona} · ${d.genre}` : d.persona, M, 1772, 42);
    put(footer, M, 1842, 34, { weight: 500 });
  }

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas'))), 'image/png'));
}
