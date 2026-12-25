/// <reference types="vite/client" />
import { PLANTS } from '../data/plants';
import { POTS } from '../data/pots';

const imageCache = new Map<string, HTMLImageElement>();

export function resolveAssetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.replace(/\/$/, '')}/${relativePath.replace(/^\//, '')}`;
}

function loadImage(relativePath: string): HTMLImageElement {
  const cached = imageCache.get(relativePath);
  if (cached) return cached;
  const img = new Image();
  img.decoding = 'async';
  img.src = resolveAssetUrl(relativePath);
  imageCache.set(relativePath, img);
  return img;
}

export function isImageReady(img: HTMLImageElement | undefined): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

/** Eagerly preloads bg-sill + 8 standalone empty pots + 8 standalone plants */
export function preloadGardenAssets(): void {
  loadImage('assets/bg-sill.jpg');
  for (const pot of POTS) {
    loadImage(pot.imagePath);
  }
  for (const plant of PLANTS) {
    loadImage(plant.plantImagePath);
  }
}

export function getBgSillImage(): HTMLImageElement {
  return loadImage('assets/bg-sill.jpg');
}

export function getPotImage(relativePath: string): HTMLImageElement {
  return loadImage(relativePath);
}

export function getPlantImage(relativePath: string): HTMLImageElement {
  return loadImage(relativePath);
}
