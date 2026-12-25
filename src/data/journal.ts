import { PLANTS } from './plants';
import { POTS } from './pots';
import { SLOTS } from './slots';
import type { GardenSaveState } from '../types';

export interface JournalGoalDef {
  id: string;
  title: string;
  description: string;
  rewardDew: number;
  check: (state: GardenSaveState) => { done: boolean; progressText: string };
}

export const JOURNAL_GOALS: JournalGoalDef[] = [
  {
    id: 'first_garden',
    title: '满窗新绿',
    description: '窗台上同时摆放至少 5 盆花草，让书桌前充满生机。',
    rewardDew: 25,
    check: (state) => {
      const count = Object.keys(state.placements).length;
      return { done: count >= 5, progressText: `${Math.min(count, 5)}/5 盆` };
    },
  },
  {
    id: 'pothos_waterfall',
    title: '绿意垂瀑',
    description: '在任意花盆或吊篮里养上一株绿萝垂蔓。',
    rewardDew: 20,
    check: (state) => {
      const has = Object.values(state.placements).some((p) => p.plantId === 'pothos');
      return { done: has, progressText: has ? '已达成' : '未摆放' };
    },
  },
  {
    id: 'cat_sunflower',
    title: '猫与向日葵',
    description: '用奶油猫耳盆种上一朵明媚的向日葵。',
    rewardDew: 20,
    check: (state) => {
      const has = Object.values(state.placements).some(
        (p) => p.plantId === 'sunflower' && p.potId === 'cat_cream',
      );
      return { done: has, progressText: has ? '已达成' : '未搭配' };
    },
  },
  {
    id: 'sky_garden',
    title: '空中花园',
    description: '解锁并同时挂起左右两盏窗框吊篮。',
    rewardDew: 35,
    check: (state) => {
      const count = ['hang-1', 'hang-2'].filter((id) => Boolean(state.placements[id])).length;
      return { done: count >= 2, progressText: `${count}/2 盏` };
    },
  },
  {
    id: 'rain_bamboo',
    title: '雨夜听竹',
    description: '切到「细雨」天气，并在窗台摆上一盆翠竹小丛。',
    rewardDew: 30,
    check: (state) => {
      const hasBamboo = Object.values(state.placements).some((p) => p.plantId === 'bamboo');
      const isRain = state.weather === 'rain';
      if (hasBamboo && isRain) return { done: true, progressText: '已达成' };
      if (hasBamboo) return { done: false, progressText: '差一场细雨' };
      return { done: false, progressText: '未摆翠竹' };
    },
  },
  {
    id: 'full_sill',
    title: '九盆满窗',
    description: '扩建并摆满全部 9 个窗台、木花架与吊篮槽位。',
    rewardDew: 60,
    check: (state) => {
      const count = Object.keys(state.placements).length;
      const total = SLOTS.length;
      return { done: count >= total, progressText: `${count}/${total} 盆` };
    },
  },
  {
    id: 'all_plants',
    title: '百花齐放',
    description: '在花草坊收藏全部 8 种手绘花草。',
    rewardDew: 50,
    check: (state) => {
      const count = state.ownedPlantIds.length;
      return { done: count >= PLANTS.length, progressText: `${count}/${PLANTS.length} 种` };
    },
  },
  {
    id: 'all_pots',
    title: '器物藏家',
    description: '在花盆阁收藏全部 8 款手作花盆。',
    rewardDew: 50,
    check: (state) => {
      const count = state.ownedPotIds.length;
      return { done: count >= POTS.length, progressText: `${count}/${POTS.length} 款` };
    },
  },
];
