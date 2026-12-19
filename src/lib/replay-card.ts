/** Draws the shareable replay picture (story format). Text only: covers from other sites would lock the canvas. */
export interface ReplayCardData {
  year: number;
  time: string;
  episodes: number;
  streak: number;
  genre: string | null;
  top: string[];
}

const W = 1080;
const H = 1920;

/** Cuts a title that doesn't fit. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > width) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

export async function drawReplayCard(d: ReplayCardData): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  const display = getComputedStyle(document.documentElement).getPropertyValue('--font-impact').trim() || getComputedStyle(document.body).getPropertyValue('--font-impact').trim() || 'sans-serif';
  const text = getComputedStyle(document.body).fontFamily || 'sans-serif';
  await document.fonts.ready;

  const bg = ctx.createLinearGradient(0, 0, W * 0.5, H);
  bg.addColorStop(0, '#FF7AA8');
  bg.addColorStop(0.45, '#8E2A55');
  bg.addColorStop(1, '#16070E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const M = 90;
  const put = (s: string, y: number, font: string, color = '#FFFFFF', x = M, width = W - 2 * M) => {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(fit(ctx, s, width), x, y);
  };
  put('SAKURA', 170, `400 84px ${display}`);
  put(`Mon replay ${d.year}`, 235, `600 44px ${text}`, 'rgba(255,255,255,0.85)');
  put(d.time, 560, `400 280px ${display}`);
  put('devant des animes', 635, `600 48px ${text}`, 'rgba(255,255,255,0.85)');

  put(String(d.episodes), 830, `400 130px ${display}`);
  put(d.episodes > 1 ? 'épisodes' : 'épisode', 885, `500 38px ${text}`, 'rgba(255,255,255,0.8)');
  put(`${d.streak} j`, 830, `400 130px ${display}`, '#FFFFFF', 560, 430);
  put('d’affilée', 885, `500 38px ${text}`, 'rgba(255,255,255,0.8)', 560, 430);

  put('Mes animes de l’année', 1060, `700 46px ${text}`);
  d.top.slice(0, 5).forEach((title, i) => {
    const y = 1160 + i * 100;
    put(String(i + 1), y, `400 72px ${display}`, '#FF9DBF');
    put(title, y - 6, `600 46px ${text}`, '#FFFFFF', M + 80, W - 2 * M - 80);
  });
  if (d.genre) put(`Genre préféré : ${d.genre}`, 1725, `600 42px ${text}`, 'rgba(255,255,255,0.85)');
  put('sakura.thefoxy.me', 1820, `500 38px ${text}`, 'rgba(255,255,255,0.7)');

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas'))), 'image/png'));
}
