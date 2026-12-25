import type { GardenSoundscape } from '../audio/soundscape';
import type { GardenStore } from '../sim/garden';
import { APP_VERSION } from '../sim/storage';
import type { TimeMode, WeatherMode } from '../types';
import type { DrawerTab, MarketDrawer } from './marketDrawer';

export interface HudCallbacks {
  onToggleZen: () => void;
  onToggleWatering: () => void;
  onToast: (msg: string) => void;
}

export class HudController {
  private root: HTMLElement;
  private store: GardenStore;
  private sound: GardenSoundscape;
  private drawer: MarketDrawer;
  private callbacks: HudCallbacks;
  wateringMode = false;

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
    const timeMode = this.store.state.timeMode;
    const weather = this.store.state.weather;
    const soundOn = this.store.state.soundEnabled;
    const activePeriod = this.store.getActiveTimePeriod();

    document.body.classList.toggle('theme-night', activePeriod === 'night');
    document.body.classList.toggle('watering-cursor', this.wateringMode);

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
                ? `<button class="glass-pill harvest-btn" data-action="harvest-all">一键收获 +${harvestable}</button>`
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
              <button class="icon-btn" data-action="zen" data-tip="隐藏界面，纯粹赏景">纯粹赏景</button>
            </div>
          </div>
        </header>

        ${
          this.wateringMode
            ? `<div class="dock-hint">浇水壶已拿起 · 点击任意花盆即可洒水润土（再点一次放下）</div>`
            : ''
        }

        <nav class="hud-dock" aria-label="花园工具栏">
          <button class="dock-btn ${this.wateringMode ? 'active' : ''}" data-action="water-mode" data-tip="拿起浇水壶给窗台花草洒水">
            <span>浇水壶</span>
            ${thirsty > 0 ? `<span class="dock-badge" data-tip="需要润土的植物">${thirsty}</span>` : ''}
          </button>
          <button class="dock-btn" data-action="open-drawer" data-tab="plants" data-tip="逛一逛花草坊与花盆阁">花市</button>
          <button class="dock-btn" data-action="open-drawer" data-tab="arrange" data-tip="自由换盆与调整摆放位置">换盆整理</button>
        </nav>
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
        const gained = this.store.harvestAll();
        if (gained > 0) {
          this.sound.playDewPickup();
          this.callbacks.onToast(`收获了 ${gained} 滴阳光露珠`);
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
      case 'zen':
        this.callbacks.onToggleZen();
        break;
      case 'water-mode':
        this.callbacks.onToggleWatering();
        break;
      case 'open-drawer': {
        const tab = (btn.dataset.tab as DrawerTab | undefined) ?? 'plants';
        this.drawer.toggle(tab);
        break;
      }
    }
  }
}
