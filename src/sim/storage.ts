import type { GardenSaveState } from '../types';

export const APP_VERSION = '0.1.0';
const STORAGE_KEY = 'window-garden-save-v0.1.0';

export function createInitialState(): GardenSaveState {
  const now = Date.now();
  return {
    version: APP_VERSION,
    dew: 60,
    totalDewEarned: 60,
    ownedPlantIds: ['pothos', 'sunflower', 'bear_paw', 'sakura_bonsai'],
    ownedPotIds: [
      'terracotta',
      'blue_white',
      'cream_cat',
      'matcha_crackle',
      'rattan_basket',
    ],
    unlockedSlotIds: ['sill-1', 'sill-2', 'sill-3', 'sill-4', 'hang-1'],
    placements: {
      'hang-1': {
        slotId: 'hang-1',
        plantId: 'pothos',
        potId: 'rattan_basket',
        growthProgress: 1.0,
        moisture: 0.88,
        dewStored: 5,
        dewFraction: 0.4,
        careEvent: null,
        careTimer: 70,
        plantedAt: now - 300_000,
      },
      'sill-1': {
        slotId: 'sill-1',
        plantId: 'sakura_bonsai',
        potId: 'blue_white',
        growthProgress: 1.0,
        moisture: 0.84,
        dewStored: 7,
        dewFraction: 0.3,
        careEvent: null,
        careTimer: 95,
        plantedAt: now - 400_000,
      },
      'sill-2': {
        slotId: 'sill-2',
        plantId: 'sunflower',
        potId: 'cream_cat',
        growthProgress: 1.0,
        moisture: 0.72,
        dewStored: 6,
        dewFraction: 0.6,
        careEvent: 'ladybug',
        careTimer: 120,
        plantedAt: now - 350_000,
      },
      'sill-3': {
        slotId: 'sill-3',
        plantId: 'bear_paw',
        potId: 'matcha_crackle',
        growthProgress: 0.48,
        moisture: 0.42,
        dewStored: 3,
        dewFraction: 0.2,
        careEvent: null,
        careTimer: 55,
        plantedAt: now - 90_000,
      },
    },
    timeMode: 'auto',
    weather: 'sunny',
    soundEnabled: false,
    catPets: 0,
    lastSavedAt: now,
  };
}

export function loadGardenState(): GardenSaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<GardenSaveState>;
    const fallback = createInitialState();
    return {
      ...fallback,
      ...parsed,
      version: APP_VERSION,
      ownedPlantIds: Array.isArray(parsed.ownedPlantIds)
        ? parsed.ownedPlantIds
        : fallback.ownedPlantIds,
      ownedPotIds: Array.isArray(parsed.ownedPotIds)
        ? parsed.ownedPotIds
        : fallback.ownedPotIds,
      unlockedSlotIds: Array.isArray(parsed.unlockedSlotIds)
        ? parsed.unlockedSlotIds
        : fallback.unlockedSlotIds,
      placements:
        parsed.placements && typeof parsed.placements === 'object'
          ? parsed.placements
          : fallback.placements,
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
