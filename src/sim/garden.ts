import { PLANT_MAP } from '../data/plants';
import { POT_MAP } from '../data/pots';
import { SLOT_MAP } from '../data/slots';
import {
  getGrowthStage,
  type GardenSaveState,
  type PlantPlacement,
  type TimeMode,
  type TimePeriod,
  type WeatherMode,
} from '../types';
import { loadGardenState, saveGardenState } from './storage';

export interface OfflineSummary {
  elapsedSeconds: number;
  dewGained: number;
  stagesGrown: number;
}

export interface FloatingFeedback {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export function getRealTimePeriod(date = new Date()): TimePeriod {
  const hour = date.getHours() + date.getMinutes() / 60;
  if (hour >= 5.5 && hour < 9.2) return 'dawn';
  if (hour >= 9.2 && hour < 16.5) return 'afternoon';
  if (hour >= 16.5 && hour < 19.6) return 'dusk';
  return 'night';
}

export class GardenStore {
  state: GardenSaveState;
  offlineSummary: OfflineSummary | null = null;
  private listeners = new Set<() => void>();
  private saveCooldown = 0;
  private catPetCooldown = 0;
  private nextFeedbackId = 1;
  feedbacks: FloatingFeedback[] = [];

  constructor() {
    this.state = loadGardenState();
    this.applyOfflineProgress();
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(): void {
    for (const fn of this.listeners) fn();
  }

  getActiveTimePeriod(): TimePeriod {
    return this.state.timeMode === 'auto'
      ? getRealTimePeriod()
      : this.state.timeMode;
  }

  getTotalHarvestableDew(): number {
    let sum = 0;
    for (const p of Object.values(this.state.placements)) {
      sum += Math.floor(p.dewStored);
    }
    return sum;
  }

  getThirstyCount(): number {
    let count = 0;
    for (const p of Object.values(this.state.placements)) {
      if (p.moisture < 0.45) count++;
    }
    return count;
  }

  addFeedback(x: number, y: number, text: string, color = '#fff7e6'): void {
    this.feedbacks.push({
      id: this.nextFeedbackId++,
      x,
      y,
      text,
      color,
      life: 0,
      maxLife: 1.5,
    });
  }

  private applyOfflineProgress(): void {
    const now = Date.now();
    const rawElapsed = (now - this.state.lastSavedAt) / 1000;
    if (rawElapsed < 15) return;

    const elapsed = Math.min(rawElapsed, 86400 * 3); // cap at 72h
    let dewGained = 0;
    let stagesGrown = 0;

    for (const placement of Object.values(this.state.placements)) {
      const plant = PLANT_MAP[placement.plantId];
      if (!plant) continue;

      const prevStage = getGrowthStage(placement.growthProgress);
      const rainBonus = this.state.weather === 'rain' ? 0.0005 : 0;
      const moistureLoss = Math.max(0, 0.00075 - rainBonus) * elapsed;
      const avgMoisture = Math.max(0.15, placement.moisture - moistureLoss * 0.5);
      placement.moisture = Math.max(0.12, placement.moisture - moistureLoss);

      // Zero-stress idle: dry plants never die, just grow gently slower (48% speed)
      const growthFactor = 0.48 + 0.52 * avgMoisture;
      const deltaGrowth = (elapsed / plant.growthSeconds) * growthFactor;
      placement.growthProgress = Math.min(1, placement.growthProgress + deltaGrowth);

      const newStage = getGrowthStage(placement.growthProgress);
      if (newStage > prevStage) stagesGrown += newStage - prevStage;

      const stageMultiplier = [0.35, 0.6, 0.85, 1.0][newStage];
      const generatedDew =
        (elapsed / 60) * plant.dewRate * stageMultiplier * (0.65 + 0.35 * avgMoisture);
      const maxBubbleCap = Math.round(plant.dewRate * 6);
      const before = Math.floor(placement.dewStored);
      placement.dewStored = Math.min(maxBubbleCap, placement.dewStored + generatedDew);
      dewGained += Math.max(0, Math.floor(placement.dewStored) - before);
    }

    if (elapsed >= 30 && (dewGained > 0 || stagesGrown > 0)) {
      this.offlineSummary = {
        elapsedSeconds: elapsed,
        dewGained,
        stagesGrown,
      };
    }

    this.state.lastSavedAt = now;
    saveGardenState(this.state);
  }

  tick(dt: number): void {
    const safeDt = Math.min(dt, 0.25);
    let uiDirty = false;

    if (this.catPetCooldown > 0) {
      this.catPetCooldown = Math.max(0, this.catPetCooldown - safeDt);
    }

    for (let i = this.feedbacks.length - 1; i >= 0; i--) {
      this.feedbacks[i].life += safeDt;
      if (this.feedbacks[i].life >= this.feedbacks[i].maxLife) {
        this.feedbacks.splice(i, 1);
      }
    }

    const isRaining = this.state.weather === 'rain';
    const isSunny = this.state.weather === 'sunny';
    const period = this.getActiveTimePeriod();
    const sunBonus = isSunny && (period === 'dawn' || period === 'afternoon') ? 1.15 : 1.0;

    for (const p of Object.values(this.state.placements)) {
      const plant = PLANT_MAP[p.plantId];
      if (!plant) continue;

      if (p.waterSparkle && p.waterSparkle > 0) {
        p.waterSparkle = Math.max(0, p.waterSparkle - safeDt);
      }
      if (p.bounceAnim && p.bounceAnim > 0) {
        p.bounceAnim = Math.max(0, p.bounceAnim - safeDt * 2.4);
      }

      // Gentle moisture decay (rain slows evaporation)
      const dryRate = isRaining ? 0.00035 : 0.0011;
      const prevThirsty = p.moisture < 0.45;
      p.moisture = Math.max(0.12, p.moisture - dryRate * safeDt);
      if (prevThirsty !== (p.moisture < 0.45)) uiDirty = true;

      // Growth progression
      const prevStage = getGrowthStage(p.growthProgress);
      if (p.growthProgress < 1) {
        const growthFactor = (0.48 + 0.52 * p.moisture) * sunBonus;
        p.growthProgress = Math.min(
          1,
          p.growthProgress + (safeDt / plant.growthSeconds) * growthFactor,
        );
        if (getGrowthStage(p.growthProgress) !== prevStage) {
          p.bounceAnim = 1.0;
          uiDirty = true;
        }
      }

      // Dew generation
      const stage = getGrowthStage(p.growthProgress);
      const stageMultiplier = [0.35, 0.6, 0.85, 1.0][stage];
      const maxCap = Math.round(plant.dewRate * 6);
      if (p.dewStored < maxCap) {
        const ratePerSec =
          (plant.dewRate / 60) * stageMultiplier * (0.65 + 0.35 * p.moisture) * sunBonus;
        p.dewFraction += ratePerSec * safeDt;
        if (p.dewFraction >= 1) {
          const whole = Math.floor(p.dewFraction);
          p.dewFraction -= whole;
          p.dewStored = Math.min(maxCap, p.dewStored + whole);
          uiDirty = true;
        }
      }

      // Occasional gentle care event (ladybug or dust tuft)
      if (!p.careEvent && stage >= 1) {
        p.careTimer -= safeDt;
        if (p.careTimer <= 0) {
          p.careEvent = Math.random() < 0.55 ? 'ladybug' : 'dust';
          p.careTimer = 85 + Math.random() * 90;
          uiDirty = true;
        }
      }
    }

    this.saveCooldown += safeDt;
    if (this.saveCooldown >= 8) {
      this.saveCooldown = 0;
      saveGardenState(this.state);
    }

    if (uiDirty) this.emit();
  }

  harvestSlot(slotId: string): number {
    const p = this.state.placements[slotId];
    if (!p) return 0;
    const amount = Math.floor(p.dewStored);
    if (amount <= 0) return 0;
    p.dewStored -= amount;
    p.bounceAnim = 0.7;
    this.state.dew += amount;
    this.state.totalDewEarned += amount;
    saveGardenState(this.state);
    this.emit();
    return amount;
  }

  harvestAll(): number {
    let total = 0;
    for (const p of Object.values(this.state.placements)) {
      const amount = Math.floor(p.dewStored);
      if (amount > 0) {
        p.dewStored -= amount;
        p.bounceAnim = 0.6;
        total += amount;
      }
    }
    if (total > 0) {
      this.state.dew += total;
      this.state.totalDewEarned += total;
      saveGardenState(this.state);
      this.emit();
    }
    return total;
  }

  waterSlot(slotId: string): { watered: boolean; bonusDew: number } {
    const p = this.state.placements[slotId];
    if (!p) return { watered: false, bonusDew: 0 };
    const wasThirsty = p.moisture < 0.78;
    p.moisture = 1.0;
    p.waterSparkle = 1.8;
    p.bounceAnim = 0.9;
    if (p.growthProgress < 1) {
      p.growthProgress = Math.min(1, p.growthProgress + 0.045);
    }
    const bonusDew = wasThirsty ? 2 : 0;
    if (bonusDew > 0) {
      this.state.dew += bonusDew;
      this.state.totalDewEarned += bonusDew;
    }
    saveGardenState(this.state);
    this.emit();
    return { watered: true, bonusDew };
  }

  clearCareEvent(slotId: string): { cleared: 'dust' | 'ladybug' | null; bonusDew: number } {
    const p = this.state.placements[slotId];
    if (!p || !p.careEvent) return { cleared: null, bonusDew: 0 };
    const cleared = p.careEvent;
    p.careEvent = null;
    p.careTimer = 95 + Math.random() * 85;
    p.bounceAnim = 0.85;
    const bonusDew = cleared === 'ladybug' ? 8 : 6;
    this.state.dew += bonusDew;
    this.state.totalDewEarned += bonusDew;
    saveGardenState(this.state);
    this.emit();
    return { cleared, bonusDew };
  }

  petCat(): { bonusDew: number; purred: boolean } {
    this.state.catPets += 1;
    let bonusDew = 0;
    if (this.catPetCooldown <= 0) {
      bonusDew = 3;
      this.state.dew += bonusDew;
      this.state.totalDewEarned += bonusDew;
      this.catPetCooldown = 8;
    }
    saveGardenState(this.state);
    this.emit();
    return { bonusDew, purred: true };
  }

  buyPlant(plantId: string): boolean {
    const def = PLANT_MAP[plantId];
    if (!def || this.state.ownedPlantIds.includes(plantId)) return false;
    if (this.state.dew < def.price) return false;
    this.state.dew -= def.price;
    this.state.ownedPlantIds.push(plantId);
    saveGardenState(this.state);
    this.emit();
    return true;
  }

  buyPot(potId: string): boolean {
    const def = POT_MAP[potId];
    if (!def || this.state.ownedPotIds.includes(potId)) return false;
    if (this.state.dew < def.price) return false;
    this.state.dew -= def.price;
    this.state.ownedPotIds.push(potId);
    saveGardenState(this.state);
    this.emit();
    return true;
  }

  unlockSlot(slotId: string): boolean {
    const slot = SLOT_MAP[slotId];
    if (!slot || this.state.unlockedSlotIds.includes(slotId)) return false;
    if (this.state.dew < slot.unlockCost) return false;
    this.state.dew -= slot.unlockCost;
    this.state.unlockedSlotIds.push(slotId);
    saveGardenState(this.state);
    this.emit();
    return true;
  }

  placeOrRepot(slotId: string, plantId: string, potId: string): boolean {
    if (!this.state.unlockedSlotIds.includes(slotId)) return false;
    if (!this.state.ownedPlantIds.includes(plantId)) return false;
    if (!this.state.ownedPotIds.includes(potId)) return false;

    const existing = this.state.placements[slotId];
    const samePlant = existing && existing.plantId === plantId;

    const placement: PlantPlacement = samePlant
      ? {
          ...existing,
          potId,
          bounceAnim: 1.0,
        }
      : {
          slotId,
          plantId,
          potId,
          growthProgress: 0.14,
          moisture: 0.92,
          dewStored: 0,
          dewFraction: 0,
          careEvent: null,
          careTimer: 55 + Math.random() * 55,
          plantedAt: Date.now(),
          bounceAnim: 1.0,
        };

    this.state.placements[slotId] = placement;
    saveGardenState(this.state);
    this.emit();
    return true;
  }

  clearSlot(slotId: string): void {
    if (this.state.placements[slotId]) {
      delete this.state.placements[slotId];
      saveGardenState(this.state);
      this.emit();
    }
  }

  setTimeMode(mode: TimeMode): void {
    this.state.timeMode = mode;
    saveGardenState(this.state);
    this.emit();
  }

  setWeather(weather: WeatherMode): void {
    this.state.weather = weather;
    saveGardenState(this.state);
    this.emit();
  }

  setSoundEnabled(enabled: boolean): void {
    this.state.soundEnabled = enabled;
    saveGardenState(this.state);
    this.emit();
  }
}
