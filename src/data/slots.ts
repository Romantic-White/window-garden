import type { SlotDef } from '../types';

/**
 * 9 curated multi-tier placement spots across the hand-painted bg-sill.jpg (1344x756):
 * - 5 front-row oak windowsill slots (`sill-1`..`sill-5`), evenly staggered across the sunny ledge
 *   leaving the far-right straw cushion completely clear for the painted sleeping kitten.
 * - 2 raised hand-painted oak plant stands (`stand-1`, `stand-2`) nestled cleanly BETWEEN front slots
 *   for lush greenhouse depth without occluding front plants.
 * - 2 upper window-frame hanging macramé hooks (`hang-1`, `hang-2`) framing the left & right glass panes.
 */
export const SLOTS: SlotDef[] = [
  // Front-row oak windowsill (5 slots)
  {
    id: 'sill-1',
    name: '前排窗台 · 左角',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.148,
    ny: 0.88,
    scale: 0.86,
  },
  {
    id: 'sill-2',
    name: '前排窗台 · 暖阳左',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.268,
    ny: 0.885,
    scale: 0.88,
  },
  {
    id: 'sill-3',
    name: '前排窗台 · 中央',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.388,
    ny: 0.882,
    scale: 0.88,
  },
  {
    id: 'sill-4',
    name: '前排窗台 · 暖阳右',
    kind: 'sill',
    unlockCost: 28,
    nx: 0.506,
    ny: 0.885,
    scale: 0.88,
  },
  {
    id: 'sill-5',
    name: '前排窗台 · 伴猫角',
    kind: 'sill',
    unlockCost: 36,
    nx: 0.616,
    ny: 0.88,
    scale: 0.86,
  },
  // Back-row raised oak plant stands (2 slots — staggered cleanly between front pots!)
  {
    id: 'stand-1',
    name: '木质小花架 · 左高托',
    kind: 'stand',
    unlockCost: 0,
    nx: 0.208,
    ny: 0.774,
    scale: 0.82,
  },
  {
    id: 'stand-2',
    name: '木质小花凳 · 中高托',
    kind: 'stand',
    unlockCost: 30,
    nx: 0.448,
    ny: 0.778,
    scale: 0.82,
  },
  // Upper window-frame macramé hanging hooks (2 slots)
  {
    id: 'hang-1',
    name: '窗框吊篮 · 左窗',
    kind: 'hanging',
    unlockCost: 0,
    nx: 0.358,
    ny: 0.044,
    scale: 0.86,
    cordLength: 0.365,
  },
  {
    id: 'hang-2',
    name: '窗框吊篮 · 右窗',
    kind: 'hanging',
    unlockCost: 42,
    nx: 0.632,
    ny: 0.044,
    scale: 0.86,
    cordLength: 0.36,
  },
];

export const SLOT_MAP: Record<string, SlotDef> = Object.fromEntries(
  SLOTS.map((s) => [s.id, s]),
);
