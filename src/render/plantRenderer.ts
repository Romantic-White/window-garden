import { getGrowthStage, type CareEventKind, type PlantDef } from '../types';
import { getPlantImage, isImageReady } from './assets';
import { INK_DARK, INK_MID, setInkStroke } from './inkStyle';

export interface PlantRenderOptions {
  scale: number;
  growthProgress: number;
  /** Elapsed time in seconds for organic pendulum breeze sway */
  time: number;
  /** Unique phase offset per slot so plants never sway in robotic unison */
  phase: number;
  /** Wind strength multiplier (1.0 sunny, 1.85 breeze, 1.3 rain) */
  windStrength: number;
  /** 0..1 night tint factor */
  nightMix?: number;
  /** Rim half-width of the hosting pot (used to adapt trailing crown fit naturally!) */
  potRimHalfW?: number;
  /** Optional water sparkle animation (0..2.1) */
  waterSparkle?: number;
  /** Optional gentle bounce animation (0..1) */
  bounce?: number;
}

export interface PlantDrawBounds {
  /** Local Y of the top edge of the plant canopy relative to soil origin (0, 0) */
  topY: number;
  /** Local Y of the visual center of the leaf crown relative to soil origin (0, 0) */
  crownCenterY: number;
  /** Half-width of the rendered leaf crown */
  canopyHalfW: number;
  /** Recommended local (x, y) for care visitor (ladybug / dust puff) resting cleanly on the crown */
  careLocalX: number;
  careLocalY: number;
}

/**
 * Generous botanical growth stages so even newly planted sprouts (Stage 0) look cute & balanced
 * inside any pot (~68% rim width), progressing up to a lush full-bloom crown at Stage 3.
 */
const STAGE_SCALES = [0.68, 0.82, 0.94, 1.08] as const;
const TRIM_PAD = 4;

/**
 * Draws a pure standalone hand-painted watercolor plant PNG anchored at (x, y) — the pot's soil center.
 * Returns exact visual canopy bounds so dew bubbles and care visitors anchor tightly to the real foliage.
 */
export function drawPlant(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  x: number,
  y: number,
  opts: PlantRenderOptions,
): PlantDrawBounds {
  const stage = getGrowthStage(opts.growthProgress);
  const stageScale = STAGE_SCALES[stage];
  const img = getPlantImage(plant.plantImagePath);

  const sway =
    Math.sin(opts.time * 1.4 + opts.phase) * 0.03 * opts.windStrength +
    Math.sin(opts.time * 2.5 + opts.phase * 1.6) * 0.01 * opts.windStrength;
  const bounceScale = opts.bounce ? 1 + Math.sin(opts.bounce * Math.PI) * 0.065 : 1;

  const contentH = Math.max(1, plant.naturalHeight - TRIM_PAD * 2);
  let effectiveScale = opts.scale * stageScale;

  if (plant.trailing && opts.potRimHalfW) {
    const targetRim = 41 * opts.scale;
    const rimAdapt = Math.max(0.88, Math.min(1.14, opts.potRimHalfW / Math.max(1, targetRim)));
    effectiveScale *= rimAdapt;
  }

  const pxScale = (plant.displayHeight * effectiveScale) / contentH;
  const drawW = plant.naturalWidth * pxScale;
  const drawH = plant.naturalHeight * pxScale;
  const bottomPadPx = TRIM_PAD * pxScale;

  ctx.save();
  ctx.translate(x, y);

  // Subtle warm root-soil contact shadow right where stems meet the earth
  const rootRx = Math.min(opts.potRimHalfW ? opts.potRimHalfW * 0.72 : 28 * opts.scale, drawW * 0.28);
  const rootRy = Math.max(3.5, rootRx * 0.24);
  ctx.fillStyle = 'rgba(62, 40, 24, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 2 * opts.scale, rootRx, rootRy, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(bounceScale, bounceScale > 1 ? 1 / Math.sqrt(bounceScale) : 1);
  ctx.rotate(sway);

  let drawTopY: number;
  if (plant.trailing) {
    const anchorFromTop = plant.anchorFromTopRatio ?? 0.34;
    drawTopY = -drawH * anchorFromTop;
  } else {
    const sinkY = (plant.anchorSinkRatio ?? 0.09) * (plant.displayHeight * effectiveScale) + bottomPadPx;
    drawTopY = -drawH + sinkY;
  }

  if (isImageReady(img)) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -drawW * 0.5, drawTopY, drawW, drawH);
  }

  if (opts.waterSparkle && opts.waterSparkle > 0) {
    drawWaterSparkles(ctx, opts.scale, opts.waterSparkle, opts.time, drawTopY);
  }

  ctx.restore();

  const visibleTopY = drawTopY + TRIM_PAD * pxScale;
  const crownCenterY = plant.trailing ? visibleTopY + drawH * 0.2 : visibleTopY + drawH * 0.38;
  const careLocalX = Math.min(drawW * 0.28, 34 * opts.scale);
  const careLocalY = plant.trailing ? visibleTopY + drawH * 0.16 : visibleTopY + drawH * 0.34;

  return {
    topY: visibleTopY,
    crownCenterY,
    canopyHalfW: drawW * 0.44,
    careLocalX,
    careLocalY,
  };
}

/**
 * Draws the interactive care visitor (hand-inked seven-spot ladybug or fluffy dust puff)
 * at exact screen coordinates so its visual badge and high-priority hit target match 1:1.
 */
export function drawCareVisitorBadge(
  ctx: CanvasRenderingContext2D,
  kind: CareEventKind,
  x: number,
  y: number,
  s: number,
  time: number,
  phase: number,
): void {
  const bob = Math.sin(time * 2.8 + phase) * 2.6 * s;
  const lw = Math.max(1.25, 1.55 * s);

  ctx.save();
  ctx.translate(x, y + bob);

  // Soft warm parchment invitation ring so it stands out cleanly against foliage & night sky
  ctx.fillStyle = 'rgba(255, 249, 224, 0.82)';
  ctx.beginPath();
  ctx.arc(0, 0, 14.5 * s, 0, Math.PI * 2);
  ctx.fill();
  setInkStroke(ctx, 1.45 * s, 'rgba(92, 71, 56, 0.55)');
  ctx.stroke();

  if (kind === 'ladybug') {
    ctx.rotate(Math.sin(time * 2.2) * 0.16);
    ctx.fillStyle = '#df6f64';
    ctx.beginPath();
    ctx.ellipse(0, 0.8 * s, 6.8 * s, 7.8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    setInkStroke(ctx, lw, INK_DARK);
    ctx.stroke();

    ctx.fillStyle = INK_DARK;
    ctx.beginPath();
    ctx.arc(0, -6.0 * s, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -4.2 * s);
    ctx.lineTo(0, 7.6 * s);
    ctx.stroke();

    for (const [dx, dy] of [
      [-2.8, -0.5],
      [2.8, -0.5],
      [-2.4, 3.2],
      [2.4, 3.2],
    ]) {
      ctx.beginPath();
      ctx.arc(dx * s, dy * s, 1.25 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#f3ebd8';
    setInkStroke(ctx, lw * 0.85, INK_MID);
    for (const [dx, dy, dr] of [
      [-4.2, 1, 4.8],
      [1, -2.2, 5.5],
      [5.2, 2, 4.4],
      [0, 3.2, 4.7],
    ]) {
      ctx.beginPath();
      ctx.arc(dx * s, dy * s, dr * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawWaterSparkles(
  ctx: CanvasRenderingContext2D,
  s: number,
  remaining: number,
  time: number,
  canopyTopY: number,
): void {
  const alpha = Math.min(1, remaining / 0.8);
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const progress = (2.1 - remaining + i * 0.14) % 1.2;
    const dx = Math.sin(i * 1.9 + time * 1.6) * 32 * s;
    const dy = canopyTopY - 12 * s + progress * 92 * s;
    const a = Math.max(0, alpha * (1 - progress / 1.25));
    ctx.fillStyle = `rgba(166, 218, 238, ${a})`;
    ctx.strokeStyle = `rgba(78, 59, 46, ${a * 0.65})`;
    ctx.lineWidth = 1.15 * s;
    ctx.beginPath();
    ctx.ellipse(dx, dy, 3.1 * s, 4.8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
