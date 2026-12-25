import type { PotDef } from '../types';
import { getPotImage, isImageReady } from './assets';
import { WARM_GROUND_SHADOW } from './inkStyle';

export interface PotRenderOptions {
  /** Base scale around 1.0 */
  scale: number;
  /** 0..1 soil moisture */
  moisture?: number;
  /** 0..1 ambient night factor */
  nightMix?: number;
  /** Whether to draw grounded oval contact shadow underneath */
  drawShadow?: boolean;
  /** Optional subtle highlight ring when hovered */
  hovered?: boolean;
}

export interface PotMetrics {
  /** Y offset from pot bottom center (0, 0) up to soil surface center */
  soilY: number;
  /** Half-width of the pot opening */
  rimHalfW: number;
  /** Visual pot width */
  width: number;
  /** Visual pot height */
  height: number;
}

/** All extracted PNGs carry a uniform 4px transparent margin around content */
const TRIM_PAD = 4;

export function getPotMetrics(pot: PotDef, scale: number): PotMetrics {
  const contentW = Math.max(1, pot.naturalWidth - TRIM_PAD * 2);
  const contentH = Math.max(1, pot.naturalHeight - TRIM_PAD * 2);
  const contentHeight = pot.displayHeight * scale;
  const pxScale = contentHeight / contentH;
  const drawW = pot.naturalWidth * pxScale;
  const drawH = pot.naturalHeight * pxScale;
  const soilFromContentBot = Math.max(0, pot.soilOffsetFromBottom - TRIM_PAD);
  return {
    soilY: -soilFromContentBot * pxScale,
    rimHalfW: (contentW * pxScale) * 0.44,
    width: drawW,
    height: drawH,
  };
}

/**
 * Draws the real hand-painted transparent watercolor pot PNG anchored at (x, y)
 * (bottom center resting point on the wooden sill).
 */
export function drawPot(
  ctx: CanvasRenderingContext2D,
  pot: PotDef,
  x: number,
  y: number,
  opts: PotRenderOptions,
): PotMetrics {
  const metrics = getPotMetrics(pot, opts.scale);
  const img = getPotImage(pot.imagePath);

  ctx.save();
  ctx.translate(x, y);

  // Soft warm contact shadow grounding the hand-painted pot onto the oak windowsill
  if (opts.drawShadow) {
    const shadowRx = metrics.width * 0.44;
    const shadowRy = Math.max(6, metrics.width * 0.11);
    const shGrad = ctx.createRadialGradient(
      3 * opts.scale,
      -1 * opts.scale,
      shadowRx * 0.18,
      3 * opts.scale,
      -1 * opts.scale,
      shadowRx,
    );
    shGrad.addColorStop(0, 'rgba(72, 48, 30, 0.34)');
    shGrad.addColorStop(0.65, WARM_GROUND_SHADOW);
    shGrad.addColorStop(1, 'rgba(72, 48, 30, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(3 * opts.scale, -1 * opts.scale, shadowRx, shadowRy, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gentle warm cream hover indicator
  if (opts.hovered) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 248, 222, 0.92)';
    ctx.lineWidth = 2.6 * opts.scale;
    ctx.setLineDash([5 * opts.scale, 4 * opts.scale]);
    ctx.beginPath();
    ctx.ellipse(
      0,
      -metrics.height * 0.5,
      metrics.width * 0.56,
      metrics.height * 0.54,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.restore();
  }

  if (isImageReady(img)) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const bottomPadPx = (TRIM_PAD / Math.max(1, pot.naturalHeight)) * metrics.height;
    ctx.drawImage(
      img,
      -metrics.width * 0.5,
      -metrics.height + bottomPadPx,
      metrics.width,
      metrics.height,
    );
  }

  ctx.restore();
  return metrics;
}
