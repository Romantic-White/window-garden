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
  /** Y offset from pot bottom center (0, 0) up to soil center */
  soilY: number;
  /** Y offset from pot bottom center (0, 0) up to front rim edge */
  frontRimY: number;
  /** Half-width of the pot opening */
  rimHalfW: number;
  /** Visual pot draw width */
  width: number;
  /** Visual pot draw height */
  height: number;
  /** Bottom transparent padding in draw pixels */
  bottomPadPx: number;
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
  const frontRimFromContentBot = Math.max(0, pot.frontRimOffsetFromBottom - TRIM_PAD);

  return {
    soilY: -soilFromContentBot * pxScale,
    frontRimY: -frontRimFromContentBot * pxScale,
    rimHalfW: contentW * pxScale * 0.44,
    width: drawW,
    height: drawH,
    bottomPadPx: TRIM_PAD * pxScale,
  };
}

/**
 * Draws the complete pure empty-pot PNG anchored at (x, y) (bottom center resting point).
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

  if (opts.drawShadow) {
    const shadowRx = metrics.width * 0.43;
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
    ctx.drawImage(
      img,
      -metrics.width * 0.5,
      -metrics.height + metrics.bottomPadPx,
      metrics.width,
      metrics.height,
    );
  }

  ctx.restore();
  return metrics;
}

/**
 * Draws ONLY the front lip of the pot (including sculpted cat ears on `cat_cream`)
 * OVER an upright plant's stem base so every plant sits naturally INSIDE the pot soil!
 */
export function drawPotFrontLip(
  ctx: CanvasRenderingContext2D,
  pot: PotDef,
  x: number,
  y: number,
  scale: number,
): void {
  const img = getPotImage(pot.imagePath);
  if (!isImageReady(img)) return;

  const m = getPotMetrics(pot, scale);
  const left = -m.width * 0.5;
  const top = -m.height + m.bottomPadPx;

  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();

  if (pot.hasCatEars) {
    // M-shaped front face mask: captures BOTH sculpted cat ears & front porcelain lip while
    // leaving the recessed center soil opening behind the forehead clear for the plant stem!
    const earTopY = top + m.height * 0.17;
    const dipY = m.frontRimY - 2 * scale;
    ctx.moveTo(left - 4, earTopY);
    ctx.lineTo(-m.width * 0.27, earTopY);
    ctx.lineTo(-m.width * 0.14, dipY);
    ctx.lineTo(m.width * 0.14, dipY);
    ctx.lineTo(m.width * 0.27, earTopY);
    ctx.lineTo(left + m.width + 4, earTopY);
    ctx.lineTo(left + m.width + 4, 8);
    ctx.lineTo(left - 4, 8);
    ctx.closePath();
  } else {
    // Smooth curved front rim lip following the pot's elliptical opening
    ctx.moveTo(left - 4, m.soilY - 1 * scale);
    ctx.bezierCurveTo(
      -m.width * 0.22,
      m.frontRimY + 3.5 * scale,
      m.width * 0.22,
      m.frontRimY + 3.5 * scale,
      left + m.width + 4,
      m.soilY - 1 * scale,
    );
    ctx.lineTo(left + m.width + 4, 8);
    ctx.lineTo(left - 4, 8);
    ctx.closePath();
  }

  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, left, top, m.width, m.height);
  ctx.restore();
}
