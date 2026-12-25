import { PLANT_MAP } from '../data/plants';
import { POT_MAP } from '../data/pots';
import { resolveAssetUrl } from './assets';

/**
 * Returns direct URLs to the real extracted transparent hand-painted watercolor PNGs
 * so Flower Market cards & Repot Studio match the live window garden 1:1.
 */
export function getPotThumbnail(potId: string): string {
  const pot = POT_MAP[potId];
  return pot ? resolveAssetUrl(pot.imagePath) : '';
}

export function getPlantThumbnail(plantId: string): string {
  const plant = PLANT_MAP[plantId];
  return plant ? resolveAssetUrl(plant.comboImagePath) : '';
}

export function getPlantFoliageThumbnail(plantId: string): string {
  const plant = PLANT_MAP[plantId];
  return plant ? resolveAssetUrl(plant.plantImagePath) : '';
}
