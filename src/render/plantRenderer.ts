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
  /** Rim half-width of the pot */
  potRimHalfW?: number;
  /** Optional gentle care event */
  careEvent?: CareEventKind | null;
  /** Optional water sparkle animation (0..1.8) */
  waterSparkle?: number;
  /** Optional gentle bounce animation (0..1) */
  bounce?: number;
}

/**
 * Generous botanical growth stages so even newly planted sprouts (Stage 0) look cute & balanced
 * inside any pot (~65% rim width), progressing up to a lush full-bloom crown at Stage 3!
 */
const STAGE_SCALES = [0.68, 0.82, 0.94, 1.08] as const;
const TRIM_PAD = 4;

/**
 * Draws the real hand-painted transparent watercolor plant foliage PNG emerging from (x, y)
 * (the pot's soil center), smoothly scaled by growth stage with gentle pendulum wind-sway.
 */
export function drawPlant(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  x: number,
  y: number,
  opts: PlantRenderOptions,
): void {
  const stage = getGrowthStage(opts.growthProgress);
  const stageScale = STAGE_SCALES[stage];
  const s = opts.scale * stageScale;
  const img = getPlantImage(plant.plantImagePath);

  const sway =
    Math.sin(opts.time * 1.4 + opts.phase) * 0.036 * opts.windStrength +
    Math.sin(opts.time * 2.5 + opts.phase * 1.6) * 0.012 * opts.windStrength;
  const bounceScale = opts.bounce ? 1 + Math.sin(opts.bounce * Math.PI) * 0.065 : 1;

  const contentH = Math.max(1, plant.naturalHeight - TRIM_PAD * 2);
  const pxScale = (plant.displayHeight * s) / contentH;
  const drawW = plant.naturalWidth * pxScale;
  const drawH = plant.naturalHeight * pxScale;
  const bottomPadPx = TRIM_PAD * pxScale;
  const sinkY = (plant.anchorSinkRatio ?? 0.05) * (plant.displayHeight * s) + bottomPadPx;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(bounceScale, bounceScale > 1 ? 1 / Math.sqrt(bounceScale) : 1);
  ctx.rotate(sway);

  if (isImageReady(img)) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -drawW * 0.5, -drawH + sinkY, drawW, drawH);
  }

  // Optional gentle care visitor (hand-inked ladybug or dust puff)
  if (opts.careEvent && stage >= 1) {
    drawCareEvent(ctx, opts.careEvent, opts.scale, opts.time, opts.phase, -drawH * 0.44);
  }

  // Optional sparkling watering droplets
  if (opts.waterSparkle && opts.waterSparkle > 0) {
    drawWaterSparkles(ctx, opts.scale, opts.waterSparkle, opts.time);
  }

  ctx.restore();
}

/**
 * Draws the seamless unified hand-painted combo PNG (used when hanging pothos sits in its signature rattan basket).
 * Anchored at top center of the rope loop (0, 0) so the entire hanging planter swings organically!
 */
export function drawHangingComboSprite(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  displayHeight: number,
  growthProgress: number,
  opts: {
    scale: number;
    time: number;
    phase: number;
    careEvent?: CareEventKind | null;
    waterSparkle?: number;
    bounce?: number;
    hovered?: boolean;
  },
): { width: number; height: number } {
  const img = getPlantImage(plant.comboImagePath);
  const stage = getGrowthStage(growthProgress);
  const bounceScale = opts.bounce ? 1 + Math.sin(opts.bounce * Math.PI) * 0.05 : 1;
  // Natural combo aspect from 246x339
  const aspect = isImageReady(img) ? img.naturalWidth / img.naturalHeight : 246 / 339;
  const drawH = displayHeight * (0.9 + stage * 0.045);
  const drawW = drawH * aspect;

  ctx.save();
  ctx.scale(bounceScale, 1 / Math.sqrt(bounceScale));

  if (opts.hovered) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 248, 222, 0.92)';
    ctx.lineWidth = 2.6 * opts.scale;
    ctx.setLineDash([5 * opts.scale, 4 * opts.scale]);
    ctx.beginPath();
    ctx.ellipse(0, drawH * 0.58, drawW * 0.48, drawH * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (isImageReady(img)) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -drawW * 0.5, 0, drawW, drawH);
  }

  if (opts.careEvent && stage >= 1) {
    drawCareEvent(ctx, opts.careEvent, opts.scale, opts.time, opts.phase, drawH * 0.45);
  }
  if (opts.waterSparkle && opts.waterSparkle > 0) {
    ctx.save();
    ctx.translate(0, drawH * 0.65);
    drawWaterSparkles(ctx, opts.scale, opts.waterSparkle, opts.time);
    ctx.restore();
  }

  ctx.restore();
  return { width: drawW, height: drawH };
}

/** Gentle interactive care visitor: cute hand-inked seven-spot ladybug or fluffy warm dust puff */
function drawCareEvent(
  ctx: CanvasRenderingContext2D,
  kind: CareEventKind,
  s: number,
  time: number,
  phase: number,
  baseY: number,
): void {
  const bob = Math.sin(time * 2.8 + phase) * 2.6 * s;
  const cx = 22 * s;
  const cy = baseY + bob;
  const lw = Math.max(1.2, 1.5 * s);

  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = 'rgba(255, 248, 220, 0.62)';
  ctx.beginPath();
  ctx.arc(0, 0, 12 * s, 0, Math.PI * 2);
  ctx.fill();

  if (kind === 'ladybug') {
    ctx.rotate(Math.sin(time * 2.2) * 0.16);
    ctx.fillStyle = '#df6f64';
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.4 * s, 7.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    setInkStroke(ctx, lw, INK_DARK);
    ctx.stroke();

    ctx.fillStyle = INK_DARK;
    ctx.beginPath();
    ctx.arc(0, -6.4 * s, 3.1 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -4.5 * s);
    ctx.lineTo(0, 7.0 * s);
    ctx.stroke();

    for (const [dx, dy] of [
      [-2.6, -1],
      [2.6, -1],
      [-2.3, 2.8],
      [2.3, 2.8],
    ]) {
      ctx.beginPath();
      ctx.arc(dx * s, dy * s, 1.2 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#efe5d2';
    setInkStroke(ctx, lw * 0.85, INK_MID);
    for (const [dx, dy, dr] of [
      [-4, 1, 4.6],
      [1, -2, 5.4],
      [5, 2, 4.2],
      [0, 3, 4.5],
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
): void {
  const alpha = Math.min(1, remaining / 0.8);
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const progress = (1.8 - remaining + i * 0.14) % 1.2;
    const dx = Math.sin(i * 1.9 + time) * 28 * s;
    const dy = (-96 + progress * 82) * s;
    const a = Math.max(0, alpha * (1 - progress / 1.25));
    ctx.fillStyle = `rgba(166, 214, 232, ${a})`;
    ctx.strokeStyle = `rgba(78, 59, 46, ${a * 0.65})`;
    ctx.lineWidth = 1.15 * s;
    ctx.beginPath();
    ctx.ellipse(dx, dy, 3.0 * s, 4.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
