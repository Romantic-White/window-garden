import { hexAlpha, seededRand } from './colorUtils';

/**
 * Core warm-sepia hand-inked watercolor picture-book style primitives.
 * Deterministic wobble ensures zero per-frame line jitter while keeping
 * every contour gently hand-drawn.
 */
export const INK_DARK = '#4e3b2e';
export const INK_MID = '#584334';
export const INK_SOFT = '#6f5847';
export const INK_NIGHT = '#3a2d28';

export const CEL_SHADOW = 'rgba(88, 67, 52, 0.15)';
export const CEL_SHADOW_DEEP = 'rgba(88, 67, 52, 0.23)';
export const WARM_GROUND_SHADOW = 'rgba(88, 67, 52, 0.21)';

/** Deterministic hash in [-1, 1] for stable organic line wobble */
export function wobbleOffset(seed: number, step = 0): number {
  const x = Math.sin(seed * 127.1 + step * 311.7) * 43758.5453123;
  return (x - Math.floor(x)) * 2 - 1;
}

/** Configure warm-sepia hand-drawn ink stroke */
export function setInkStroke(
  ctx: CanvasRenderingContext2D,
  width = 1.9,
  color = INK_DARK,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

/** Draw a slightly organic hand-inked line with deterministic subtle bend */
export function drawInkLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
  wobble = 0.9,
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;

  const nx = -dy / len;
  const ny = dx / len;
  const segs = len > 140 ? 3 : len > 65 ? 2 : 1;

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const tm = (t0 + t1) * 0.5;
    const off = wobbleOffset(seed, i + 1) * wobble;
    const cpx = x1 + dx * tm + nx * off;
    const cpy = y1 + dy * tm + ny * off;
    const ex = x1 + dx * t1 + (i < segs - 1 ? nx * wobbleOffset(seed, i + 11) * wobble * 0.45 : 0);
    const ey = y1 + dy * t1 + (i < segs - 1 ? ny * wobbleOffset(seed, i + 11) * wobble * 0.45 : 0);
    ctx.quadraticCurveTo(cpx, cpy, ex, ey);
  }
  ctx.stroke();
}

/** Trace a hand-inked slightly organic rectangle path (ready to fill & stroke) */
export function traceInkRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  wobble = 0.85,
): void {
  const mx = x + w * 0.5;
  const my = y + h * 0.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(mx, y + wobbleOffset(seed, 1) * wobble, x + w, y);
  ctx.quadraticCurveTo(x + w + wobbleOffset(seed, 2) * wobble, my, x + w, y + h);
  ctx.quadraticCurveTo(mx, y + h + wobbleOffset(seed, 3) * wobble, x, y + h);
  ctx.quadraticCurveTo(x + wobbleOffset(seed, 4) * wobble, my, x, y);
  ctx.closePath();
}

/** Trace a softly organic hand-inked ellipse */
export function traceInkEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
  wobble = 0.75,
): void {
  const steps = 16;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const dr = 1 + (wobbleOffset(seed, i) * wobble) / Math.max(12, (rx + ry) * 0.5);
    pts.push([cx + Math.cos(a) * rx * dr, cy + Math.sin(a) * ry * dr]);
  }
  ctx.beginPath();
  const last = pts[steps - 1];
  const first = pts[0];
  ctx.moveTo((last[0] + first[0]) * 0.5, (last[1] + first[1]) * 0.5);
  for (let i = 0; i < steps; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % steps];
    ctx.quadraticCurveTo(curr[0], curr[1], (curr[0] + next[0]) * 0.5, (curr[1] + next[1]) * 0.5);
  }
  ctx.closePath();
}

/** Delicate parallel hand-drawn pen hatch lines for watercolor shadows */
export function drawInkHatching(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  count: number,
  spacing: number,
  len: number,
  angle = -0.65,
  scale = 1,
  color = hexAlpha(INK_MID, 0.34),
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.85, 1.05 * scale);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const oy = i * spacing;
    const jitter = wobbleOffset(x + y, i) * 1.1 * scale;
    ctx.moveTo(-len * 0.5 + jitter, oy);
    ctx.lineTo(len * 0.5 + jitter * 0.5, oy);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Cats & Soup style cute comic pop-text (e.g. "呼噜~", "喵~", "+6 露珠")
 * with warm cream fill and crisp dark-sepia hand-inked outline.
 */
export function drawComicPopText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fontSize: number,
  alpha = 1,
  fillColor = '#fffaf0',
  strokeColor = INK_DARK,
): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.font = `700 ${Math.round(fontSize)}px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(3.4, fontSize * 0.25);
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fillColor;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/**
 * Cached warm watercolor paper grain pattern (computed once offscreen, zero per-frame work).
 */
let cachedPaperCanvas: HTMLCanvasElement | null = null;
const patternCache = new WeakMap<CanvasRenderingContext2D, CanvasPattern | null>();

function getPaperTile(): HTMLCanvasElement {
  if (cachedPaperCanvas) return cachedPaperCanvas;
  const size = 256;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext('2d');
  if (!tctx) return tile;

  const rand = seededRand(88421);

  // Soft warm parchment tooth base
  tctx.fillStyle = 'rgba(245, 236, 218, 0.04)';
  tctx.fillRect(0, 0, size, size);

  // Subtle organic cold-press watercolor paper dimples
  for (let i = 0; i < 900; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const r = 0.6 + rand() * 1.6;
    const isLight = rand() > 0.56;
    tctx.fillStyle = isLight
      ? `rgba(255, 250, 238, ${0.05 + rand() * 0.08})`
      : `rgba(116, 90, 66, ${0.035 + rand() * 0.055})`;
    tctx.beginPath();
    tctx.ellipse(px, py, r * 1.25, r * 0.85, rand() * Math.PI, 0, Math.PI * 2);
    tctx.fill();
  }

  // Delicate tiny cotton paper fibers
  tctx.lineWidth = 0.65;
  tctx.lineCap = 'round';
  for (let i = 0; i < 65; i++) {
    const fx = rand() * size;
    const fy = rand() * size;
    const len = 3 + rand() * 7;
    const ang = rand() * Math.PI * 2;
    tctx.strokeStyle = `rgba(128, 102, 76, ${0.045 + rand() * 0.04})`;
    tctx.beginPath();
    tctx.moveTo(fx, fy);
    tctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
    tctx.stroke();
  }

  cachedPaperCanvas = tile;
  return tile;
}

export function drawPaperGrainOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  nightMix = 0,
): void {
  let pattern = patternCache.get(ctx);
  if (pattern === undefined) {
    pattern = ctx.createPattern(getPaperTile(), 'repeat');
    patternCache.set(ctx, pattern);
  }
  if (!pattern) return;

  ctx.save();
  ctx.globalAlpha = 0.72 - nightMix * 0.28;
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);

  // Subtle warm storybook paper edge vignette (very gentle, never muddy)
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    Math.min(width, height) * 0.38,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.74,
  );
  vig.addColorStop(0, 'rgba(92, 71, 56, 0)');
  vig.addColorStop(1, `rgba(78, 59, 46, ${0.07 + nightMix * 0.08})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}
