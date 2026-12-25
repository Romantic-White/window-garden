import type { GardenSoundscape } from '../audio/soundscape';
import type { GardenStore } from '../sim/garden';
import { APP_VERSION } from '../sim/storage';
import type { TimeMode, WeatherMode } from '../types';
import type { DrawerTab, MarketDrawer } from './marketDrawer';

export interface HudCallbacks {
  onToggleZen: () => void;
  onOpenSave: () => void;
  onToast: (msg: string) => void;
}

export class HudController {
  private root: HTMLElement;
  private store: GardenStore;
  private sound: GardenSoundscape;
  private drawer: MarketDrawer;
  private callbacks: HudCallbacks;

  constructor(
    root: HTMLElement,
    store: GardenStore,
    sound: GardenSoundscape,
    drawer: MarketDrawer,
    callbacks: HudCallbacks,
  ) {
    this.root = root;
    this.store = store;
    this.sound = sound;
    this.drawer = drawer;
    this.callbacks = callbacks;

    this.root.addEventListener('click', (e) => this.handleClick(e));
    this.render();
  }

  render(): void {
    const harvestable = this.store.getTotalHarvestableDew();
    const thirsty = this.store.getThirstyCount();
    const claimableGoals = this.store.getClaimableGoalCount();
    const timeMode = this.store.state.timeMode;
    const weather = this.store.state.weather;
    const soundOn = this.store.state.soundEnabled;
    const activePeriod = this.store.getActiveTimePeriod();

    document.body.classList.toggle('theme-night', activePeriod === 'night');

    const timeOptions: Array<{ id: TimeMode; label: string }> = [
      { id: 'auto', label: '自动' },
      { id: 'dawn', label: '晨' },
      { id: 'afternoon', label: '午' },
      { id: 'dusk', label: '夕' },
      { id: 'night', label: '夜' },
    ];

    const weatherOptions: Array<{ id: WeatherMode; label: string }> = [
      { id: 'sunny', label: '晴' },
      { id: 'rain', label: '细雨' },
      { id: 'breeze', label: '微风' },
    ];

    const hasEmptyUnlocked = this.store.state.unlockedSlotIds.some(
      (id) => !this.store.state.placements[id],
    );

    this.root.innerHTML = `
      <div class="hud-layer">
        <header class="hud-top">
          <div class="hud-group">
            <div class="glass-pill brand-crest">
              <span class="brand-title">拾光窗台</span>
              <span class="version-badge">v${APP_VERSION}</span>
            </div>
            <div class="glass-pill dew-pill" data-tip="阳光露珠点数">
              <span class="dew-icon"></span>
              <span>${this.store.state.dew}</span>
            </div>
            ${
              harvestable > 0
                ? `<button class="glass-pill harvest-btn" data-action="harvest-all" data-tip="一键收获全部露珠并轻拂小访客">一键收获 +${harvestable}</button>`
                : ''
            }
          </div>

          <div class="hud-group">
            <div class="glass-pill segment-pill" role="group" aria-label="天色时段">
              ${timeOptions
                .map(
                  (t) =>
                    `<button class="seg-btn ${timeMode === t.id ? 'active' : ''}" data-action="time" data-val="${t.id}">${t.label}</button>`,
                )
                .join('')}
            </div>

            <div class="glass-pill segment-pill" role="group" aria-label="窗外天气">
              ${weatherOptions
                .map(
                  (w) =>
                    `<button class="seg-btn ${weather === w.id ? 'active' : ''}" data-action="weather" data-val="${w.id}">${w.label}</button>`,
                )
                .join('')}
            </div>

            <div class="glass-pill segment-pill">
              <button class="icon-btn ${soundOn ? 'active' : ''}" data-action="sound" data-tip="环境白噪音与风铃">
                ${soundOn ? '白噪音 · 开' : '静音'}
              </button>
              <button class="icon-btn" data-action="open-save" data-tip="备份、复制存档码或导入已有窗台">存档</button>
              <button class="icon-btn" data-action="zen" data-tip="隐藏界面，纯粹赏景">纯粹赏景</button>
            </div>
          </div>
        </header>

        <nav class="hud-dock" aria-label="花园工具栏">
          <button class="dock-btn ${thirsty > 0 ? 'water-ready' : 'water-done'}" data-action="water-all" data-tip="一键为所有窗台花草柔和洒水润土">
            <span>${thirsty > 0 ? '一键浇水' : '已润泽'}</span>
            ${thirsty > 0 ? `<span class="dock-badge">${thirsty}</span>` : ''}
          </button>
          <button class="dock-btn" data-action="auto-fill" data-tip="${hasEmptyUnlocked ? '一键用已藏花草与花盆填满所有空位' : '一键随心换一组错落混搭'}">
            <span>${hasEmptyUnlocked ? '一键摆满' : '随心换搭'}</span>
          </button>
          <button class="dock-btn" data-action="open-drawer" data-tab="plants" data-tip="逛一逛花草坊与花盆阁">花市</button>
          <button class="dock-btn" data-action="open-drawer" data-tab="notes" data-tip="查看窗台手记收集目标并领取露珠">
            <span>手记</span>
            ${claimableGoals > 0 ? `<span class="dock-badge gold-badge">${claimableGoals}</span>` : ''}
          </button>
          <button class="dock-btn" data-action="open-drawer" data-tab="arrange" data-tip="即时换盆与调整摆放位置">换盆</button>
        </nav>

        <div class="author-credit" aria-label="作者" style="position:fixed;right:18px;bottom:13px;pointer-events:none;">
          <span class="author-leaf" aria-hidden="true">✿</span>
          <span class="author-by">Illustrated &amp; Crafted by</span>
          <span class="author-name">Romantic-White</span>
        </div>
      </div>

      <button class="zen-restore-btn" data-action="zen" data-tip="退出纯粹赏景模式">退出赏景</button>
    `;
  }

  private handleClick(e: MouseEvent): void {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    switch (action) {
      case 'harvest-all': {
        const { dewTotal, careCount } = this.store.harvestAll();
        if (dewTotal > 0) {
          this.sound.playDewPickup();
          const extra = careCount > 0 ? `，顺手送走了 ${careCount} 位小访客` : '';
          this.callbacks.onToast(`收获了 ${dewTotal} 滴阳光露珠${extra}`);
        }
        break;
      }
      case 'water-all': {
        const { count, bonusDew } = this.store.waterAll();
        if (count > 0) {
          this.sound.playWater();
          const bonusTxt = bonusDew > 0 ? ` · +${bonusDew} 露珠` : '';
          this.callbacks.onToast(`为 ${count} 盆花草细细洒了水${bonusTxt}`);
        } else {
          this.callbacks.onToast('所有花盆的土壤都很湿润啦～');
        }
        break;
      }
      case 'auto-fill': {
        const res = this.store.autoFillOrShuffle();
        if (res.affected > 0) {
          this.sound.playPlacePot();
          this.callbacks.onToast(
            res.mode === 'filled'
              ? `已为你摆满 ${res.affected} 处空位，窗台焕然一新`
              : `已随心换好一组新的满窗搭配`,
          );
        }
        break;
      }
      case 'time': {
        const val = btn.dataset.val as TimeMode | undefined;
        if (val) this.store.setTimeMode(val);
        break;
      }
      case 'weather': {
        const val = btn.dataset.val as WeatherMode | undefined;
        if (val) {
          this.store.setWeather(val);
          this.sound.setWeather(val);
        }
        break;
      }
      case 'sound': {
        const next = !this.store.state.soundEnabled;
        this.store.setSoundEnabled(next);
        this.sound.setWeather(this.store.state.weather);
        this.sound.setEnabled(next);
        this.callbacks.onToast(next ? '已开启窗边柔和环境音' : '已切换为静音');
        break;
      }
      case 'open-save':
        this.callbacks.onOpenSave();
        break;
      case 'zen':
        this.callbacks.onToggleZen();
        break;
      case 'open-drawer': {
        const tab = (btn.dataset.tab as DrawerTab | undefined) ?? 'plants';
        this.drawer.toggle(tab);
        break;
      }
    }
  }
}
