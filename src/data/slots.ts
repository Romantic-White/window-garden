import type { SlotDef } from '../types';

/**
 * 6 curated placement spots mapped directly onto the hand-painted bg-sill.jpg (1344x756):
 * - 4 spacious tabletop sill spots across the sunlit left & center oak windowsill
 *   (leaving the far right corner free for the real hand-painted sleeping kitten!)
 * - 2 upper hanging hook spots near the top wooden window frame
 */
export const SLOTS: SlotDef[] = [
  {
    id: 'sill-1',
    name: '主窗台 · 靠左',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.215,
    ny: 0.86,
    scale: 0.96,
  },
  {
    id: 'sill-2',
    name: '主窗台 · 暖阳位',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.345,
    ny: 0.872,
    scale: 1.0,
  },
  {
    id: 'sill-3',
    name: '主窗台 · 中央',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.475,
    ny: 0.862,
    scale: 0.98,
  },
  {
    id: 'sill-4',
    name: '主窗台 · 伴猫角',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.598,
    ny: 0.868,
    scale: 0.94,
  },
  {
    id: 'hang-1',
    name: '窗框吊钩 · 左',
    kind: 'hanging',
    unlockCost: 0,
    nx: 0.365,
    ny: 0.044,
    scale: 0.96,
    cordLength: 0.355,
  },
  {
    id: 'hang-2',
    name: '窗框吊钩 · 右',
    kind: 'hanging',
    unlockCost: 45,
    nx: 0.628,
    ny: 0.044,
    scale: 0.94,
    cordLength: 0.345,
  },
];

export const SLOT_MAP: Record<string, SlotDef> = Object.fromEntries(
  SLOTS.map((s) => [s.id, s]),
);
