import { PLANT_MAP } from '../data/plants';
import { POT_MAP } from '../data/pots';
import { resolveAssetUrl } from './assets';

/**
 * Pure decoupled asset URLs:
 * - Flower Market "花盆阁" displays ONLY pure empty pot PNGs
 * - Flower Market "花草坊" displays ONLY pure standalone plant PNGs
 */
export function getPotThumbnail(potId: string): string {
  const pot = POT_MAP[potId];
  return pot ? resolveAssetUrl(pot.imagePath) : '';
}

export function getPlantThumbnail(plantId: string): string {
  const plant = PLANT_MAP[plantId];
  return plant ? resolveAssetUrl(plant.plantImagePath) : '';
}
