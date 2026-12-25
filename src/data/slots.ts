import type { SlotDef } from '../types';

/**
 * 9 curated multi-tier placement spots across the hand-painted bg-sill.jpg (1344x756):
 * - 5 front-row oak windowsill slots (`sill-1`..`sill-5`), scaled up ~19% to harmonize
 *   with the cozy large sleeping kitten while keeping the far-right straw cushion completely clear.
 * - 2 raised watercolor round oak tripod stools (`stand-1`, `stand-2`) staggered cleanly
 *   between front slots with subtle height/scale variation for lush greenhouse depth.
 * - 2 upper window-frame hand-woven macramé cradles (`hang-1`, `hang-2`) anchored directly
 *   onto the upper wooden window header beam.
 */
export const SLOTS: SlotDef[] = [
  // Front-row oak windowsill (5 slots)
  {
    id: 'sill-1',
    name: '前排窗台 · 左角',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.128,
    ny: 0.892,
    scale: 1.03,
  },
  {
    id: 'sill-2',
    name: '前排窗台 · 暖阳左',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.252,
    ny: 0.898,
    scale: 1.06,
  },
  {
    id: 'sill-3',
    name: '前排窗台 · 中央',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.376,
    ny: 0.895,
    scale: 1.06,
  },
  {
    id: 'sill-4',
    name: '前排窗台 · 暖阳右',
    kind: 'sill',
    unlockCost: 28,
    nx: 0.496,
    ny: 0.898,
    scale: 1.05,
  },
  {
    id: 'sill-5',
    name: '前排窗台 · 伴猫角',
    kind: 'sill',
    unlockCost: 36,
    nx: 0.606,
    ny: 0.892,
    scale: 1.02,
  },
  // Back-row watercolor round oak tripod stools (2 slots — slight height & scale variation!)
  {
    id: 'stand-1',
    name: '圆木花托 · 左高托',
    kind: 'stand',
    unlockCost: 0,
    nx: 0.194,
    ny: 0.706,
    scale: 0.98,
  },
  {
    id: 'stand-2',
    name: '圆木花托 · 中高托',
    kind: 'stand',
    unlockCost: 30,
    nx: 0.442,
    ny: 0.728,
    scale: 0.94,
  },
  // Upper window-frame hand-woven macramé cradles (2 slots — anchored on top wooden frame beam!)
  {
    id: 'hang-1',
    name: '手编吊篮 · 左窗',
    kind: 'hanging',
    unlockCost: 0,
    nx: 0.336,
    ny: 0.042,
    scale: 1.02,
    cordLength: 0.355,
  },
  {
    id: 'hang-2',
    name: '手编吊篮 · 右窗',
    kind: 'hanging',
    unlockCost: 42,
    nx: 0.628,
    ny: 0.042,
    scale: 1.01,
    cordLength: 0.348,
  },
];

export const SLOT_MAP: Record<string, SlotDef> = Object.fromEntries(
  SLOTS.map((s) => [s.id, s]),
);
