import type { SlotDef } from '../types';

/**
 * 9 curated multi-tier placement spots calibrated directly to the unified fine-line
 * watercolor bg-sill.jpg (1344x756):
 * - 5 front-row spacious oak windowsill slots (`sill-1`..`sill-5`) along the sunlit oak ledge,
 *   leaving the far-right woven straw cushion completely clear for the sleeping tabby kitten.
 * - 2 rear built-in stepped oak plant shelves (`stand-1`, `stand-2`), centered squarely on
 *   each native painted flat oak riser tabletop (zero separate stool overlay).
 * - 2 upper window-frame hand-woven macramé cradles (`hang-1`, `hang-2`) whose top wooden rings
 *   hook directly onto the two painted brass hooks on the upper wooden window beam.
 */
export const SLOTS: SlotDef[] = [
  // Front-row spacious oak windowsill (5 slots)
  {
    id: 'sill-1',
    name: '前排窗台 · 左角',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.125,
    ny: 0.902,
    scale: 1.03,
  },
  {
    id: 'sill-2',
    name: '前排窗台 · 暖阳左',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.245,
    ny: 0.908,
    scale: 1.06,
  },
  {
    id: 'sill-3',
    name: '前排窗台 · 中央',
    kind: 'sill',
    unlockCost: 0,
    nx: 0.368,
    ny: 0.905,
    scale: 1.06,
  },
  {
    id: 'sill-4',
    name: '前排窗台 · 暖阳右',
    kind: 'sill',
    unlockCost: 28,
    nx: 0.488,
    ny: 0.908,
    scale: 1.05,
  },
  {
    id: 'sill-5',
    name: '前排窗台 · 伴猫角',
    kind: 'sill',
    unlockCost: 36,
    nx: 0.605,
    ny: 0.902,
    scale: 1.03,
  },
  // Rear built-in stepped oak plant shelves (2 slots — dead-center on flat oak riser tabletops!)
  {
    id: 'stand-1',
    name: '木质花台 · 左高台',
    kind: 'stand',
    unlockCost: 0,
    nx: 0.304,
    ny: 0.629,
    scale: 0.98,
  },
  {
    id: 'stand-2',
    name: '木质花台 · 中阶台',
    kind: 'stand',
    unlockCost: 30,
    nx: 0.529,
    ny: 0.665,
    scale: 0.98,
  },
  // Upper window-frame brass hooks (2 slots — anchored straight into the real painted brass hooks!)
  {
    id: 'hang-1',
    name: '手编吊篮 · 左窗',
    kind: 'hanging',
    unlockCost: 0,
    nx: 0.3423,
    ny: 0.1429,
    scale: 0.9,
  },
  {
    id: 'hang-2',
    name: '手编吊篮 · 右窗',
    kind: 'hanging',
    unlockCost: 42,
    nx: 0.6585,
    ny: 0.1429,
    scale: 0.9,
  },
];

export const SLOT_MAP: Record<string, SlotDef> = Object.fromEntries(
  SLOTS.map((s) => [s.id, s]),
);
