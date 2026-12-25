export type TimePeriod = 'dawn' | 'afternoon' | 'dusk' | 'night';
export type TimeMode = 'auto' | TimePeriod;
export type WeatherMode = 'sunny' | 'rain' | 'breeze';
export type SlotKind = 'sill' | 'shelf' | 'hanging';
export type PlantCategory = '观叶' | '花卉' | '多肉' | '木本';

export interface PotDef {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  style:
    | 'terracotta'
    | 'blue_white'
    | 'cream_cat'
    | 'polka_glaze'
    | 'matcha_crackle'
    | 'red_clay_square'
    | 'glass_moss_orb'
    | 'rattan_basket'
    | 'sakura_glaze'
    | 'starry_navy'
    | 'wood_crate'
    | 'pumpkin_glaze'
    | 'bamboo_basket'
    | 'hydro_glass'
    | 'amber_urn'
    | 'cloud_porcelain'
    | 'celadon_lotus'
    | 'lemon_ceramic';
  primaryColor: string;
  accentColor: string;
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
  palette: {
    stem: string;
    leaf: string;
    leafLight: string;
    leafDark: string;
    bloom: string;
    bloomAccent: string;
    center: string;
  };
}

export interface SlotDef {
  id: string;
  name: string;
  kind: SlotKind;
  unlockCost: number;
  /** Normalized horizontal position relative to canvas width (0..1) */
  nx: number;
  /** Normalized vertical anchor relative to canvas height (0..1) */
  ny: number;
  /** Relative scale factor for pot & plant */
  scale: number;
  /** Optional cord length (normalized height) for hanging slots */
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
  lastSavedAt: number;
}

export const STAGE_NAMES = ['萌芽', '幼苗', '含苞', '盛放'] as const;

export function getGrowthStage(progress: number): 0 | 1 | 2 | 3 {
  if (progress >= 0.999) return 3;
  if (progress >= 0.62) return 2;
  if (progress >= 0.25) return 1;
  return 0;
}
