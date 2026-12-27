import type { GardenSoundscape } from '../audio/soundscape';
import type { GardenStore } from '../sim/garden';
import { APP_VERSION } from '../sim/storage';
import type { TimeMode, TimePeriod, WeatherMode } from '../types';
import type { DrawerTab, MarketDrawer } from './marketDrawer';
import {
  FULLSCREEN_ENTER_SVG,
  FULLSCREEN_EXIT_SVG,
  isFullscreenActive,
  isFullscreenSupported,
  subscribeFullscreenChange,
  toggleFullscreen,
} from './fullscreen';

export interface HudCallbacks {
  onToggleZen: () => void;
  onOpenSave: () => void;
  onToast: (msg: string) => void;
}

const TIME_META: Record<
  TimePeriod,
  { short: string; label: string; mood: string; badge: string }
> = {
  dawn: {
    short: '晨',
    label: '清晨薄光',
    mood: '淡粉晨光斜照木窗，露珠正悄然凝结。',
    badge: '晨光柔漫',
  },
  afternoon: {
    short: '午',
    label: '午后暖阳',
    mood: '明媚阳光与微尘浮游，小橘猫睡得正香。',
    badge: '暖阳充沛',
  },
  dusk: {
    short: '夕',
    label: '黄昏琥珀',
    mood: '蜜糖晚霞与壁灯渐亮，满窗染上温柔余晖。',
    badge: '壁灯初暖',
  },
  night: {
    short: '夜',
    label: '静谧星夜',
    mood: '窗外星光闪烁、萤火漫游，伴你安心放松。',
    badge: '星火伴眠',
  },
};

const WEATHER_META: Record<
  WeatherMode,
  { short: string; label: string; mood: string; badge: string }
> = {
  sunny: {
    short: '晴',
    label: '晴朗微尘',
    mood: '斜阳洒满橡木窗台，蝴蝶偶来花间小憩。',
    badge: '晴日向暖',
  },
  rain: {
    short: '雨',
    label: '细雨叩窗',
    mood: '窗面细密雨珠滑落，空气沁润花草舒展。',
    badge: '细雨润叶',
  },
  breeze: {
    short: '风',
    label: '微风拂花',
    mood: '轻风摇曳垂蔓枝叶，零星花瓣掠过窗棂。',
    badge: '清风摇曳',
  },
};

export class HudController {
  private root: HTMLElement;
  private store: GardenStore;
  private sound: GardenSoundscape;
  private drawer: MarketDrawer;
  private callbacks: HudCallbacks;
  private atmosphereOpen = false;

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
    document.addEventListener('pointerdown', (e) => {
      if (!this.atmosphereOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest('.atmosphere-popover') ||
        target?.closest('[data-action="toggle-atmosphere"]')
      ) {
        return;
      }
      this.atmosphereOpen = false;
      this.render();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.atmosphereOpen) {
        this.atmosphereOpen = false;
        this.render();
      }
    });
    subscribeFullscreenChange(() => {
      this.render();
    });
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

    const timeMeta = TIME_META[activePeriod];
    const weatherMeta = WEATHER_META[weather];
    const fsSupported = isFullscreenSupported();
    const fsActive = isFullscreenActive();

    const timeOptions: Array<{ id: TimeMode; label: string; tip: string }> = [
      { id: 'auto', label: '自动', tip: '自动天色\n随本机时间自然流转晨/午/夕/夜' },
      { id: 'dawn', label: '晨', tip: `${TIME_META.dawn.label}\n${TIME_META.dawn.mood}` },
      { id: 'afternoon', label: '午', tip: `${TIME_META.afternoon.label}\n${TIME_META.afternoon.mood}` },
      { id: 'dusk', label: '夕', tip: `${TIME_META.dusk.label}\n${TIME_META.dusk.mood}` },
      { id: 'night', label: '夜', tip: `${TIME_META.night.label}\n${TIME_META.night.mood}` },
    ];

    const weatherOptions: Array<{ id: WeatherMode; label: string; tip: string }> = [
      { id: 'sunny', label: '晴', tip: `${WEATHER_META.sunny.label}\n${WEATHER_META.sunny.mood}` },
      { id: 'rain', label: '细雨', tip: `${WEATHER_META.rain.label}\n${WEATHER_META.rain.mood}` },
      { id: 'breeze', label: '微风', tip: `${WEATHER_META.breeze.label}\n${WEATHER_META.breeze.mood}` },
    ];

    const atmoTip = `${timeMeta.label} · ${weatherMeta.label}\n${weatherMeta.mood}\n点击切换天色、天气与窗台偏好`;

    this.root.innerHTML = `
      <div class="hud-layer">
        <header class="hud-top">
          <div class="hud-group hud-left-group">
            <div class="glass-pill brand-crest">
              <span class="brand-title">拾光窗台</span>
              <span class="version-badge tnum">v${APP_VERSION}</span>
            </div>
            <div class="glass-pill dew-pill" data-tip="阳光露珠点数\n用于领养花草、收藏花盆与扩建窗台位">
              <span class="dew-icon"></span>
              <span class="tnum">${this.store.state.dew}</span>
            </div>
          </div>

          <div class="hud-group hud-right-group">
            <button
              type="button"
              class="glass-pill atmosphere-pill ${this.atmosphereOpen ? 'active' : ''}"
              data-action="toggle-atmosphere"
              data-tip="${atmoTip}"
              aria-expanded="${this.atmosphereOpen}"
            >
              <span>${timeMeta.short} · ${weatherMeta.short}</span>
              <span class="atmo-caret" aria-hidden="true">${this.atmosphereOpen ? '▴' : '▾'}</span>
            </button>

            <div class="glass-pill segment-pill utility-pill">
              <button type="button" class="icon-btn ${soundOn ? 'active' : ''}" data-action="sound" data-tip="环境白噪音与风铃\n点击开启或静音">
                <span class="util-label-full">${soundOn ? '白噪音 · 开' : '静音'}</span>
                <span class="util-label-short">${soundOn ? '♪ 开' : '静音'}</span>
              </button>
              <button type="button" class="icon-btn util-desktop-btn" data-action="open-save" data-tip="窗台存档\n复制存档码或导入导出本地窗台">存档</button>
              <button type="button" class="icon-btn" data-action="zen" data-tip="纯粹赏景模式\n隐藏界面，静赏窗台微光">赏景</button>
              ${
                fsSupported
                  ? `<button type="button" class="icon-btn fs-util-btn ${fsActive ? 'active' : ''}" data-action="fullscreen" aria-pressed="${fsActive}" aria-label="${fsActive ? '退出全屏' : '全屏'}" data-tip="${fsActive ? '退出全屏模式' : '全屏沉浸赏景'}"><span class="fs-icon" aria-hidden="true">${fsActive ? FULLSCREEN_EXIT_SVG : FULLSCREEN_ENTER_SVG}</span><span class="util-label-full">${fsActive ? '退出全屏' : '全屏'}</span></button>`
                  : ''
              }
            </div>
          </div>
        </header>

        ${
          this.atmosphereOpen
            ? `
          <section class="atmosphere-popover" role="dialog" aria-label="天色与天气氛围">
            <div class="atmo-mood-card">
              <div class="atmo-badge-row">
                <span class="mood-tag is-time">${timeMeta.label}</span>
                <span class="mood-tag is-weather">${weatherMeta.label}</span>
                <span class="mood-tag is-aura">${weatherMeta.badge}</span>
              </div>
              <div class="atmo-mood-quote">${timeMeta.mood} ${weatherMeta.mood}</div>
            </div>

            <div class="atmo-section">
              <div class="atmo-section-label">天色时段</div>
              <div class="atmo-seg-row" role="group" aria-label="天色时段">
                ${timeOptions
                  .map(
                    (t) =>
                      `<button type="button" class="seg-btn ${timeMode === t.id ? 'active' : ''}" data-action="time" data-val="${t.id}" data-tip="${t.tip}">${t.label}</button>`,
                  )
                  .join('')}
              </div>
            </div>

            <div class="atmo-section">
              <div class="atmo-section-label">窗外天气</div>
              <div class="atmo-seg-row" role="group" aria-label="窗外天气">
                ${weatherOptions
                  .map(
                    (w) =>
                      `<button type="button" class="seg-btn ${weather === w.id ? 'active' : ''}" data-action="weather" data-val="${w.id}" data-tip="${w.tip}">${w.label}</button>`,
                  )
                  .join('')}
              </div>
            </div>

            <div class="atmo-footer-row ${fsSupported ? 'has-fs' : ''}">
              <button type="button" class="atmo-util-btn ${soundOn ? 'active' : ''}" data-action="sound">
                ${soundOn ? '♪ 白噪音已开' : '✕ 当前静音'}
              </button>
              <button type="button" class="atmo-util-btn" data-action="open-save">存档备份</button>
              <button type="button" class="atmo-util-btn" data-action="zen">纯粹赏景</button>
              ${
                fsSupported
                  ? `<button type="button" class="atmo-util-btn ${fsActive ? 'active' : ''}" data-action="fullscreen">${fsActive ? '退出全屏' : '全屏显示'}</button>`
                  : ''
              }
            </div>
          </section>
        `
            : ''
        }

        <nav class="hud-dock" aria-label="花园快捷栏">
          <button
            type="button"
            class="dock-btn ${thirsty > 0 ? 'water-ready' : 'water-done'}"
            data-action="water-all"
            data-tip="一键浇水\n为所有窗台花草柔和洒水润土"
          >
            <span>${thirsty > 0 ? '一键浇水' : '已润泽'}</span>
            ${thirsty > 0 ? `<span class="dock-badge tnum">${thirsty}</span>` : ''}
          </button>

          <button
            type="button"
            class="dock-btn ${harvestable > 0 ? 'harvest-ready' : 'harvest-idle'}"
            data-action="harvest-all"
            data-tip="一键收获\n收集全部阳光露珠并轻拂小访客"
          >
            <span>一键收获</span>
            ${harvestable > 0 ? `<span class="dock-badge gold-badge tnum">+${harvestable}</span>` : ''}
          </button>

          <button
            type="button"
            class="dock-btn"
            data-action="open-drawer"
            data-tab="arrange"
            data-tip="花谱摆置\n即时换盆、调整摆位或一键随心摆满"
          >
            <span>花谱摆置</span>
          </button>

          <button
            type="button"
            class="dock-btn"
            data-action="open-drawer"
            data-tab="plants"
            data-tip="图鉴与花市\n领养花草、收藏花盆、扩建窗台与窗台手记"
          >
            <span>图鉴</span>
            ${claimableGoals > 0 ? `<span class="dock-badge gold-badge tnum">${claimableGoals}</span>` : ''}
          </button>
        </nav>

        <div class="author-credit" aria-label="作者">
          <span class="author-leaf" aria-hidden="true">✿</span>
          <span class="author-by">by</span>
          <span class="author-name">Romantic-White</span>
        </div>
      </div>

      <button type="button" class="zen-restore-btn" data-action="zen" data-tip="退出纯粹赏景模式">退出赏景</button>
    `;
  }

  private handleClick(e: MouseEvent): void {
    const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;

    switch (action) {
      case 'toggle-atmosphere': {
        this.atmosphereOpen = !this.atmosphereOpen;
        this.render();
        break;
      }
      case 'harvest-all': {
        const { dewTotal, careCount } = this.store.harvestAll();
        if (dewTotal > 0) {
          this.sound.playDewPickup();
          const extra = careCount > 0 ? `，顺手送走了 ${careCount} 位小访客` : '';
          this.callbacks.onToast(`收获了 ${dewTotal} 滴阳光露珠${extra}`);
        } else {
          this.callbacks.onToast('阳光露珠正在慢慢凝结，轻抚小猫也能获露珠～');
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
        this.atmosphereOpen = false;
        this.callbacks.onOpenSave();
        this.render();
        break;
      case 'zen':
        this.atmosphereOpen = false;
        this.callbacks.onToggleZen();
        break;
      case 'fullscreen':
        void toggleFullscreen().then(() => this.render());
        break;
      case 'open-drawer': {
        this.atmosphereOpen = false;
        const tab = (btn.dataset.tab as DrawerTab | undefined) ?? 'plants';
        this.drawer.toggle(tab);
        this.render();
        break;
      }
    }
  }
}
