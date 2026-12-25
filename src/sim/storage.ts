import { PLANT_MAP } from '../data/plants';
import { POT_MAP } from '../data/pots';
import { SLOT_MAP } from '../data/slots';
import type { GardenSaveState, PlantPlacement } from '../types';

export const APP_VERSION = '0.1.0';
const STORAGE_KEY = 'window-garden-save-v0.1.0';

const LEGACY_PLANT_REMAP: Record<string, string> = {
  sakura_bonsai: 'sakura',
  white_daisy: 'daisy',
  pink_rose: 'mini_rose',
  ginkgo_bonsai: 'bamboo',
  osmanthus: 'bamboo',
  english_ivy: 'pothos',
  monstera: 'pothos',
  haworthia: 'bear_paw',
  flowering_cactus: 'bear_paw',
  marguerite: 'daisy',
  lily_of_valley: 'daisy',
  hyacinth: 'lavender',
  plumbago: 'lavender',
  red_tulip: 'mini_rose',
  anthurium: 'mini_rose',
  phalaenopsis: 'sakura',
};

const LEGACY_POT_REMAP: Record<string, string> = {
  cream_cat: 'cat_cream',
  matcha_crackle: 'celadon_crackle',
  rattan_basket: 'rattan_hanging',
  bamboo_basket: 'rattan_hanging',
  wood_crate: 'wood_barrel',
  sakura_glaze: 'rose_scallop',
  cloud_porcelain: 'stoneware',
  polka_glaze: 'celadon_crackle',
  celadon_lotus: 'celadon_crackle',
  red_clay_square: 'terracotta',
  pumpkin_glaze: 'terracotta',
  amber_urn: 'wood_barrel',
  lemon_ceramic: 'cat_cream',
  glass_moss_orb: 'stoneware',
  hydro_glass: 'stoneware',
  starry_navy: 'blue_white',
};

function mapPlantId(id: string): string | null {
  const mapped = LEGACY_PLANT_REMAP[id] ?? id;
  return PLANT_MAP[mapped] ? mapped : null;
}

function mapPotId(id: string): string | null {
  const mapped = LEGACY_POT_REMAP[id] ?? id;
  return POT_MAP[mapped] ? mapped : null;
}

export function createInitialState(): GardenSaveState {
  const now = Date.now();
  return {
    version: APP_VERSION,
    dew: 65,
    totalDewEarned: 65,
    ownedPlantIds: ['sakura', 'sunflower', 'bear_paw', 'pothos'],
    ownedPotIds: ['blue_white', 'cat_cream', 'celadon_crackle', 'rattan_hanging'],
    unlockedSlotIds: ['sill-1', 'sill-2', 'sill-3', 'stand-1', 'hang-1'],
    placements: {
      'hang-1': {
        slotId: 'hang-1',
        plantId: 'pothos',
        potId: 'rattan_hanging',
        growthProgress: 1.0,
        moisture: 0.88,
        dewStored: 5,
        dewFraction: 0.4,
        careEvent: null,
        careTimer: 70,
        plantedAt: now - 300_000,
      },
      'stand-1': {
        slotId: 'stand-1',
        plantId: 'sakura',
        potId: 'blue_white',
        growthProgress: 1.0,
        moisture: 0.84,
        dewStored: 7,
        dewFraction: 0.3,
        careEvent: null,
        careTimer: 95,
        plantedAt: now - 400_000,
      },
      'sill-1': {
        slotId: 'sill-1',
        plantId: 'pothos',
        potId: 'celadon_crackle',
        growthProgress: 0.72,
        moisture: 0.41,
        dewStored: 4,
        dewFraction: 0.2,
        careEvent: 'ladybug',
        careTimer: 110,
        plantedAt: now - 220_000,
      },
      'sill-2': {
        slotId: 'sill-2',
        plantId: 'sunflower',
        potId: 'cat_cream',
        growthProgress: 1.0,
        moisture: 0.72,
        dewStored: 6,
        dewFraction: 0.6,
        careEvent: null,
        careTimer: 120,
        plantedAt: now - 350_000,
      },
      'sill-3': {
        slotId: 'sill-3',
        plantId: 'bear_paw',
        potId: 'celadon_crackle',
        growthProgress: 0.88,
        moisture: 0.38,
        dewStored: 3,
        dewFraction: 0.2,
        careEvent: null,
        careTimer: 55,
        plantedAt: now - 160_000,
      },
    },
    timeMode: 'auto',
    weather: 'sunny',
    soundEnabled: false,
    catPets: 0,
    claimedGoalIds: [],
    lastSavedAt: now,
  };
}

export function loadGardenState(): GardenSaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<GardenSaveState>;
    const fallback = createInitialState();

    const ownedPlantIds = Array.isArray(parsed.ownedPlantIds)
      ? Array.from(
          new Set([
            ...fallback.ownedPlantIds,
            ...parsed.ownedPlantIds
              .map(mapPlantId)
              .filter((id): id is string => id !== null),
          ]),
        )
      : fallback.ownedPlantIds;

    const ownedPotIds = Array.isArray(parsed.ownedPotIds)
      ? Array.from(
          new Set([
            ...fallback.ownedPotIds,
            ...parsed.ownedPotIds
              .map(mapPotId)
              .filter((id): id is string => id !== null),
          ]),
        )
      : fallback.ownedPotIds;

    const unlockedSlotIds = Array.isArray(parsed.unlockedSlotIds)
      ? Array.from(
          new Set([
            ...fallback.unlockedSlotIds,
            ...parsed.unlockedSlotIds.filter((sid) => Boolean(SLOT_MAP[sid])),
          ]),
        )
      : fallback.unlockedSlotIds;

    const placements: Record<string, PlantPlacement> = {};
    if (parsed.placements && typeof parsed.placements === 'object') {
      for (const [sid, p] of Object.entries(parsed.placements)) {
        if (!SLOT_MAP[sid] || !p) continue;
        const pid = mapPlantId(p.plantId);
        const potId = mapPotId(p.potId);
        if (!pid || !potId) continue;
        placements[sid] = {
          ...p,
          slotId: sid,
          plantId: pid,
          potId,
        };
      }
    } else {
      Object.assign(placements, fallback.placements);
    }

    const claimedGoalIds = Array.isArray(parsed.claimedGoalIds)
      ? parsed.claimedGoalIds.filter((id): id is string => typeof id === 'string')
      : [];

    return {
      ...fallback,
      ...parsed,
      version: APP_VERSION,
      ownedPlantIds,
      ownedPotIds,
      unlockedSlotIds,
      placements,
      claimedGoalIds,
      lastSavedAt:
        typeof parsed.lastSavedAt === 'number' ? parsed.lastSavedAt : Date.now(),
    };
  } catch {
    return createInitialState();
  }
}

export function saveGardenState(state: GardenSaveState): void {
  try {
    const serializable: GardenSaveState = {
      ...state,
      lastSavedAt: Date.now(),
      placements: Object.fromEntries(
        Object.entries(state.placements).map(([k, p]) => [
          k,
          {
            slotId: p.slotId,
            plantId: p.plantId,
            potId: p.potId,
            growthProgress: p.growthProgress,
            moisture: p.moisture,
            dewStored: p.dewStored,
            dewFraction: p.dewFraction,
            careEvent: p.careEvent,
            careTimer: p.careTimer,
            plantedAt: p.plantedAt,
          },
        ]),
      ),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
