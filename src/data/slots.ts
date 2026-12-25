import type { SlotDef } from '../types';

/**
 * 6 curated placement spots mapped directly onto the hand-painted bg-sill.jpg (1344x756):
 * - 4 evenly-spaced tabletop sill spots aligned on a unified oak perspective baseline (scale = 1.0)
 *   leaving the far-right cushion clean for the painted sleeping kitten.
 * - 2 spacious upper hanging hook spots near the top wooden window frame.
 */
export const SLOTS: SlotDef[] = [
  {
    id: 'sill-1',
    name: '主窗台 · 靠左',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.198,
    ny: 0.87,
    scale: 1.0,
  },
  {
    id: 'sill-2',
    name: '主窗台 · 暖阳位',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.332,
    ny: 0.874,
    scale: 1.0,
  },
  {
    id: 'sill-3',
    name: '主窗台 · 中央',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.466,
    ny: 0.871,
    scale: 1.0,
  },
  {
    id: 'sill-4',
    name: '主窗台 · 伴猫角',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.598,
    ny: 0.873,
    scale: 1.0,
  },
  {
    id: 'hang-1',
    name: '窗框吊钩 · 左',
    kind: 'hanging',
    unlockCost: 0,
    nx: 0.362,
    ny: 0.044,
    scale: 0.94,
    cordLength: 0.385,
  },
  {
    id: 'hang-2',
    name: '窗框吊钩 · 右',
    kind: 'hanging',
    unlockCost: 45,
    nx: 0.628,
    ny: 0.044,
    scale: 0.94,
    cordLength: 0.375,
  },
];

export const SLOT_MAP: Record<string, SlotDef> = Object.fromEntries(
  SLOTS.map((s) => [s.id, s]),
);
