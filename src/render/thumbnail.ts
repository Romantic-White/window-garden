import { PLANT_MAP } from '../data/plants';
import { POT_MAP } from '../data/pots';
import { drawPlant } from './plantRenderer';
import { drawPot } from './potRenderer';

const potThumbCache = new Map<string, string>();
const plantThumbCache = new Map<string, string>();

/**
 * Generates crisp offscreen HiDPI painterly thumbnails directly from potRenderer & plantRenderer
 * so Flower Market cards match the live window garden 1:1.
 */
export function getPotThumbnail(potId: string): string {
  const cached = potThumbCache.get(potId);
  if (cached) return cached;
  const pot = POT_MAP[potId];
  if (!pot) return '';

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = 96;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.scale(dpr, dpr);
  drawPot(ctx, pot, w * 0.5, h * 0.84, {
    scale: 0.78,
    moisture: 0.8,
    drawShadow: true,
  });

  const url = canvas.toDataURL('image/png');
  potThumbCache.set(potId, url);
  return url;
}

export function getPlantThumbnail(plantId: string): string {
  const cached = plantThumbCache.get(plantId);
  if (cached) return cached;
  const plant = PLANT_MAP[plantId];
  if (!plant) return '';

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = 104;
  const h = 112;
  const canvas = document.createElement('canvas');
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.scale(dpr, dpr);
  // Subtle neutral stoneware pedestal pot for plant preview
  const previewPot = POT_MAP['terracotta'];
  const potY = plant.trailing ? h * 0.62 : h * 0.92;
  const scale = plant.trailing ? 0.54 : 0.6;
  const metrics = drawPot(ctx, previewPot, w * 0.5, potY, {
    scale: scale * 0.82,
    moisture: 0.85,
    drawShadow: false,
  });

  drawPlant(ctx, plant, w * 0.5, potY + metrics.soilY, {
    scale,
    growthProgress: 1.0,
    time: 0.8,
    phase: 0.5,
    windStrength: 0.35,
    potRimHalfW: metrics.rimHalfW,
  });

  const url = canvas.toDataURL('image/png');
  plantThumbCache.set(plantId, url);
  return url;
}
