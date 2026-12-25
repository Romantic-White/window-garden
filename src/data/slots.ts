import type { SlotDef } from '../types';

/**
 * 10 curated placement spots across the cozy window:
 * - 5 Main Wooden Sill slots (left-to-right, leaving right corner for the sleeping cat!)
 * - 2 Upper Wooden Wall Shelf slots (left & right upper interior brackets)
 * - 3 Hanging Macramé Hook slots (top window lintel)
 */
export const SLOTS: SlotDef[] = [
  {
    id: 'sill-1',
    name: '主窗台 · 靠左',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.215,
    ny: 0.742,
    scale: 1.0,
  },
  {
    id: 'sill-2',
    name: '主窗台 · 左中',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.355,
    ny: 0.748,
    scale: 1.04,
  },
  {
    id: 'sill-3',
    name: '主窗台 · 中央',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.505,
    ny: 0.744,
    scale: 1.02,
  },
  {
    id: 'sill-4',
    name: '主窗台 · 右中',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.648,
    ny: 0.748,
    scale: 0.98,
  },
  {
    id: 'sill-5',
    name: '主窗台 · 晨光角',
    kind: 'sill',
    unlockCost: 45,
    nx: 0.125,
    ny: 0.752,
    scale: 0.92,
  },
  {
    id: 'hang-1',
    name: '窗框挂钩 · 左',
    kind: 'hanging',
    unlockCost: 0,
    nx: 0.27,
    ny: 0.34,
    scale: 0.86,
    cordLength: 0.21,
  },
  {
    id: 'hang-2',
    name: '窗框挂钩 · 中',
    kind: 'hanging',
    unlockCost: 55,
    nx: 0.5,
    ny: 0.305,
    scale: 0.82,
    cordLength: 0.175,
  },
  {
    id: 'hang-3',
    name: '窗框挂钩 · 右',
    kind: 'hanging',
    unlockCost: 65,
    nx: 0.725,
    ny: 0.345,
    scale: 0.86,
    cordLength: 0.215,
  },
  {
    id: 'shelf-1',
    name: '墙面木搁板 · 左',
    kind: 'shelf',
    unlockCost: 50,
    nx: 0.068,
    ny: 0.455,
    scale: 0.76,
  },
  {
    id: 'shelf-2',
    name: '墙面木搁板 · 右',
    kind: 'shelf',
    unlockCost: 60,
    nx: 0.932,
    ny: 0.455,
    scale: 0.76,
  },
];

export const SLOT_MAP: Record<string, SlotDef> = Object.fromEntries(
  SLOTS.map((s) => [s.id, s]),
);
