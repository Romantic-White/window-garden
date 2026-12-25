export type TimePeriod = 'dawn' | 'afternoon' | 'dusk' | 'night';
export type TimeMode = 'auto' | TimePeriod;
export type WeatherMode = 'sunny' | 'rain' | 'breeze';
export type SlotKind = 'sill' | 'stand' | 'hanging';
export type PlantCategory = '观叶' | '花卉' | '多肉' | '木本';
export type PotCategory = '雅致瓷盆' | '陶木器皿' | '悬吊花篮';

export interface PotDef {
  id: string;
  name: string;
  subtitle: string;
  category: PotCategory;
  price: number;
  imagePath: string;
  /** Natural pixel dimensions of the extracted transparent empty-pot PNG */
  naturalWidth: number;
  naturalHeight: number;
  /** Pixel distance from bottom of pot PNG up to the center of the soil opening */
  soilOffsetFromBottom: number;
  /** Pixel distance from bottom of pot PNG up to the front rim edge (for front-lip occlusion) */
  frontRimOffsetFromBottom: number;
  /** Visual draw height in scene units at scale = 1.0 */
  displayHeight: number;
  /** True for sculpted cat-ear front rim profile */
  hasCatEars?: boolean;
  hangingFriendly?: boolean;
}

export interface PlantDef {
  id: string;
  name: string;
  englishName: string;
  category: PlantCategory;
  price: number;
  dewRate: number; // dew per minute at full bloom
  growthSeconds: number; // total seconds from stage 0 to full bloom (stage 3)
  description: string;
  trailing?: boolean;
  /** Real transparent standalone foliage PNG path (100% decoupled from pots) */
  plantImagePath: string;
  /** Natural pixel dimensions of the extracted standalone plant PNG */
  naturalWidth: number;
  naturalHeight: number;
  /** Visual draw height in scene units at scale = 1.0 (full bloom reference) */
  displayHeight: number;
  /** Upright plants: downward insertion into soil as ratio of draw height */
  anchorSinkRatio?: number;
  /** Trailing plants: distance from top of PNG to the crown base anchored at pot soil center */
  anchorFromTopRatio?: number;
}

export interface SlotDef {
  id: string;
  name: string;
  kind: SlotKind;
  unlockCost: number;
  /** Normalized horizontal coordinate relative to bg-sill.jpg width (0..1) */
  nx: number;
  /** Normalized vertical anchor relative to bg-sill.jpg height (0..1) */
  ny: number;
  /** Relative scale factor for pot & plant */
  scale: number;
  /** Hanging drop distance in normalized bg-sill.jpg height (hanging slots only) */
  cordLength?: number;
}

export type CareEventKind = 'dust' | 'ladybug';

export interface PlantPlacement {
  slotId: string;
  plantId: string;
  potId: string;
  /** 0.0 to 1.0 */
  growthProgress: number;
  /** 0.0 (dry) to 1.0 (freshly watered) */
  moisture: number;
  /** Accumulated harvestable dew bubbles */
  dewStored: number;
  /** Internal accumulator toward next dew point */
  dewFraction: number;
  careEvent: CareEventKind | null;
  careTimer: number;
  plantedAt: number;
  /** Ephemeral animation timers (not persisted) */
  waterSparkle?: number;
  bounceAnim?: number;
}

export interface GardenSaveState {
  version: string;
  dew: number;
  totalDewEarned: number;
  ownedPlantIds: string[];
  ownedPotIds: string[];
  unlockedSlotIds: string[];
  placements: Record<string, PlantPlacement>;
  timeMode: TimeMode;
  weather: WeatherMode;
  soundEnabled: boolean;
  catPets: number;
  claimedGoalIds: string[];
  lastSavedAt: number;
}

export const STAGE_NAMES = ['萌芽', '幼苗', '含苞', '盛放'] as const;

export function getGrowthStage(progress: number): 0 | 1 | 2 | 3 {
  if (progress >= 0.999) return 3;
  if (progress >= 0.62) return 2;
  if (progress >= 0.25) return 1;
  return 0;
}
