import { PLANT_MAP } from '../data/plants';
import { POT_MAP } from '../data/pots';
import { SLOT_MAP } from '../data/slots';
import type { GardenSaveState, PlantPlacement } from '../types';

export const APP_VERSION = '0.1.1';
export const STORAGE_KEY = 'window-garden-save-v0.1.0';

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

export function normalizeGardenState(
  parsed: Partial<GardenSaveState>,
): GardenSaveState {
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
      if (!SLOT_MAP[sid] || !p || typeof p !== 'object') continue;
      const pid = mapPlantId(p.plantId);
      const potId = mapPotId(p.potId);
      if (!pid || !potId) continue;
      placements[sid] = {
        slotId: sid,
        plantId: pid,
        potId,
        growthProgress:
          typeof p.growthProgress === 'number' && Number.isFinite(p.growthProgress)
            ? Math.max(0, Math.min(1, p.growthProgress))
            : 0.2,
        moisture:
          typeof p.moisture === 'number' && Number.isFinite(p.moisture)
            ? Math.max(0, Math.min(1, p.moisture))
            : 0.8,
        dewStored:
          typeof p.dewStored === 'number' && Number.isFinite(p.dewStored)
            ? Math.max(0, p.dewStored)
            : 0,
        dewFraction:
          typeof p.dewFraction === 'number' && Number.isFinite(p.dewFraction)
            ? Math.max(0, p.dewFraction)
            : 0,
        careEvent: p.careEvent === 'ladybug' || p.careEvent === 'dust' ? p.careEvent : null,
        careTimer:
          typeof p.careTimer === 'number' && Number.isFinite(p.careTimer)
            ? Math.max(5, p.careTimer)
            : 75,
        plantedAt:
          typeof p.plantedAt === 'number' && Number.isFinite(p.plantedAt)
            ? p.plantedAt
            : Date.now(),
      };
    }
  } else {
    Object.assign(placements, fallback.placements);
  }

  const claimedGoalIds = Array.isArray(parsed.claimedGoalIds)
    ? parsed.claimedGoalIds.filter((id): id is string => typeof id === 'string')
    : [];

  const validTimeModes = new Set(['auto', 'dawn', 'afternoon', 'dusk', 'night']);
  const validWeathers = new Set(['sunny', 'rain', 'breeze']);

  return {
    ...fallback,
    ...parsed,
    version: APP_VERSION,
    dew:
      typeof parsed.dew === 'number' && Number.isFinite(parsed.dew)
        ? Math.max(0, Math.floor(parsed.dew))
        : fallback.dew,
    totalDewEarned:
      typeof parsed.totalDewEarned === 'number' && Number.isFinite(parsed.totalDewEarned)
        ? Math.max(0, Math.floor(parsed.totalDewEarned))
        : fallback.totalDewEarned,
    catPets:
      typeof parsed.catPets === 'number' && Number.isFinite(parsed.catPets)
        ? Math.max(0, Math.floor(parsed.catPets))
        : 0,
    timeMode:
      typeof parsed.timeMode === 'string' && validTimeModes.has(parsed.timeMode)
        ? parsed.timeMode
        : fallback.timeMode,
    weather:
      typeof parsed.weather === 'string' && validWeathers.has(parsed.weather)
        ? parsed.weather
        : fallback.weather,
    soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : false,
    ownedPlantIds,
    ownedPotIds,
    unlockedSlotIds,
    placements,
    claimedGoalIds,
    lastSavedAt:
      typeof parsed.lastSavedAt === 'number' && Number.isFinite(parsed.lastSavedAt)
        ? parsed.lastSavedAt
        : Date.now(),
  };
}

export function loadGardenState(): GardenSaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<GardenSaveState>;
    return normalizeGardenState(parsed);
  } catch {
    return createInitialState();
  }
}

export function serializeGardenState(
  state: GardenSaveState,
  timestamp = Date.now(),
): GardenSaveState {
  return {
    version: APP_VERSION,
    dew: Math.max(0, Math.floor(state.dew)),
    totalDewEarned: Math.max(0, Math.floor(state.totalDewEarned)),
    ownedPlantIds: [...state.ownedPlantIds],
    ownedPotIds: [...state.ownedPotIds],
    unlockedSlotIds: [...state.unlockedSlotIds],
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
    timeMode: state.timeMode,
    weather: state.weather,
    soundEnabled: state.soundEnabled,
    catPets: state.catPets,
    claimedGoalIds: [...state.claimedGoalIds],
    lastSavedAt: timestamp,
  };
}

export function saveGardenState(state: GardenSaveState): void {
  try {
    const serializable = serializeGardenState(state);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
