import type { GardenSoundscape } from '../audio/soundscape';
import { PLANT_MAP, PLANTS } from '../data/plants';
import { POT_MAP, POTS } from '../data/pots';
import { SLOT_MAP, SLOTS } from '../data/slots';
import {
  getPlantFoliageThumbnail,
  getPlantThumbnail,
  getPotThumbnail,
} from '../render/thumbnail';
import type { GardenStore } from '../sim/garden';
import { getGrowthStage, STAGE_NAMES, type PlantCategory } from '../types';

export type DrawerTab = 'plants' | 'pots' | 'slots' | 'arrange';

export class MarketDrawer {
  private root: HTMLElement;
  private store: GardenStore;
  private sound: GardenSoundscape;
  private onToast: (msg: string) => void;

  private isOpen = false;
  private activeTab: DrawerTab = 'plants';
  private plantFilter: '全部' | PlantCategory = '全部';
  private selectedSlotId = 'sill-1';
  private draftPlantId = 'sakura';
  private draftPotId = 'blue_white';

  constructor(
    root: HTMLElement,
    store: GardenStore,
    sound: GardenSoundscape,
    onToast: (msg: string) => void,
  ) {
    this.root = root;
    this.store = store;
    this.sound = sound;
    this.onToast = onToast;

    this.root.addEventListener('click', (e) => this.handleClick(e));
    this.render();
  }

  open(tab: DrawerTab = 'plants', focusSlotId?: string): void {
    this.isOpen = true;
    this.activeTab = tab;
    if (focusSlotId && this.store.state.unlockedSlotIds.includes(focusSlotId)) {
      this.selectSlot(focusSlotId);
    } else if (!this.store.state.unlockedSlotIds.includes(this.selectedSlotId)) {
      this.selectSlot(this.store.state.unlockedSlotIds[0] ?? 'sill-1');
    } else if (tab === 'arrange') {
      this.selectSlot(this.selectedSlotId);
    }
    this.render();
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.render();
  }

  toggle(tab: DrawerTab): void {
    if (this.isOpen && this.activeTab === tab) {
      this.close();
    } else {
      this.open(tab);
    }
  }

  private selectSlot(slotId: string): void {
    this.selectedSlotId = slotId;
    const existing = this.store.state.placements[slotId];
    if (existing) {
      this.draftPlantId = existing.plantId;
      this.draftPotId = existing.potId;
    } else {
      this.draftPlantId = this.store.state.ownedPlantIds[0] ?? 'sakura';
      this.draftPotId = this.store.state.ownedPotIds[0] ?? 'blue_white';
    }
  }

  /** Lightweight live update on background dew/growth ticks without resetting scroll or dropping clicks */
  syncLiveState(): void {
    if (!this.isOpen) return;
    const dewEl = this.root.querySelector<HTMLElement>('.drawer-dew-val');
    if (dewEl) {
      dewEl.textContent = `${this.store.state.dew} 露珠`;
    }
  }

  render(): void {
    if (!this.isOpen) {
      this.root.innerHTML = `
        <div class="drawer-backdrop" data-action="close"></div>
        <aside class="market-drawer" aria-hidden="true"></aside>
      `;
      return;
    }

    const tabs: Array<{ id: DrawerTab; label: string }> = [
      { id: 'plants', label: '花草坊' },
      { id: 'pots', label: '花盆阁' },
      { id: 'slots', label: '窗台扩建' },
      { id: 'arrange', label: '换盆整理' },
    ];

    this.root.innerHTML = `
      <div class="drawer-backdrop open" data-action="close"></div>
      <aside class="market-drawer open" role="dialog" aria-label="拾光花市与窗台整理">
        <div class="drawer-header">
          <div class="drawer-title-wrap">
            <h2 class="drawer-title">拾光花市</h2>
            <span class="drawer-dew"><span class="dew-icon"></span><span class="drawer-dew-val">${this.store.state.dew} 露珠</span></span>
          </div>
          <button class="drawer-close" data-action="close" data-tip="关闭花市">×</button>
        </div>
        <div class="drawer-tabs">
          ${tabs
            .map(
              (t) =>
                `<button class="tab-btn ${this.activeTab === t.id ? 'active' : ''}" data-action="tab" data-tab="${t.id}">${t.label}</button>`,
            )
            .join('')}
        </div>
        <div class="drawer-body">
          ${this.renderTabBody()}
        </div>
      </aside>
    `;
  }

  private renderTabBody(): string {
    switch (this.activeTab) {
      case 'plants':
        return this.renderPlantsTab();
      case 'pots':
        return this.renderPotsTab();
      case 'slots':
        return this.renderSlotsTab();
      case 'arrange':
        return this.renderArrangeTab();
    }
  }

  private renderPlantsTab(): string {
    const categories: Array<'全部' | PlantCategory> = ['全部', '花卉', '观叶', '多肉', '木本'];
    const filtered =
      this.plantFilter === '全部'
        ? PLANTS
        : PLANTS.filter((p) => p.category === this.plantFilter);

    return `
      <div class="filter-row">
        ${categories
          .map(
            (cat) =>
              `<button class="chip-btn ${this.plantFilter === cat ? 'active' : ''}" data-action="filter-plant" data-cat="${cat}">${cat}</button>`,
          )
          .join('')}
      </div>
      <div class="catalog-grid">
        ${filtered
          .map((plant) => {
            const owned = this.store.state.ownedPlantIds.includes(plant.id);
            const canAfford = this.store.state.dew >= plant.price;
            const thumb = getPlantThumbnail(plant.id);
            return `
              <div class="item-card">
                <div class="thumb-stage">
                  <img class="thumb-img" src="${thumb}" alt="${plant.name}" />
                </div>
                <div class="item-head">
                  <span class="item-name">${plant.name}</span>
                  <span class="item-tag">${plant.category}${plant.trailing ? ' · 垂蔓' : ''}</span>
                </div>
                <p class="item-desc">${plant.description}</p>
                <div class="item-meta">盛放产露 ${plant.dewRate}/分 · 成长约 ${Math.round(plant.growthSeconds / 60)} 分钟</div>
                ${
                  owned
                    ? `<button class="action-btn owned" disabled>已收藏 · 可自由种植</button>`
                    : `<button class="action-btn" data-action="buy-plant" data-id="${plant.id}" ${canAfford ? '' : 'disabled'}>领养 · ${plant.price} 露珠</button>`
                }
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  private renderPotsTab(): string {
    return `
      <div class="catalog-grid">
        ${POTS.map((pot) => {
          const owned = this.store.state.ownedPotIds.includes(pot.id);
          const canAfford = this.store.state.dew >= pot.price;
          const thumb = getPotThumbnail(pot.id);
          return `
            <div class="item-card">
              <div class="thumb-stage">
                <img class="thumb-img" src="${thumb}" alt="${pot.name}" />
              </div>
              <div class="item-head">
                <span class="item-name">${pot.name}</span>
                ${pot.hangingFriendly ? '<span class="item-tag">宜悬吊</span>' : ''}
              </div>
              <p class="item-desc">${pot.subtitle}</p>
              ${
                owned
                  ? `<button class="action-btn owned" disabled>已收藏 · 可自由换盆</button>`
                  : `<button class="action-btn" data-action="buy-pot" data-id="${pot.id}" ${canAfford ? '' : 'disabled'}>购入 · ${pot.price} 露珠</button>`
              }
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  private renderSlotsTab(): string {
    return `
      <div class="slot-list">
        ${SLOTS.map((slot) => {
          const unlocked = this.store.state.unlockedSlotIds.includes(slot.id);
          const placement = this.store.state.placements[slot.id];
          const plantName = placement ? PLANT_MAP[placement.plantId]?.name : null;
          const potName = placement ? POT_MAP[placement.potId]?.name : null;
          const canAfford = this.store.state.dew >= slot.unlockCost;
          return `
            <div class="slot-row">
              <div>
                <div class="slot-row-title">${slot.name}</div>
                <div class="slot-row-sub">
                  ${
                    unlocked
                      ? plantName
                        ? `当前摆放：${plantName} · ${potName}`
                        : '已解锁 · 空置中，可随时摆放花草'
                      : '解锁后可摆放任意已收藏的花草与花盆组合'
                  }
                </div>
              </div>
              ${
                unlocked
                  ? `<button class="chip-btn active" data-action="goto-slot" data-slot="${slot.id}">整理</button>`
                  : `<button class="action-btn" style="width:auto;padding:7px 14px;" data-action="unlock-slot" data-slot="${slot.id}" ${canAfford ? '' : 'disabled'}>扩建 · ${slot.unlockCost} 露珠</button>`
              }
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  private renderArrangeTab(): string {
    const unlockedSlots = SLOTS.filter((s) =>
      this.store.state.unlockedSlotIds.includes(s.id),
    );
    const currentSlot = SLOT_MAP[this.selectedSlotId] ?? unlockedSlots[0];
    const placement = currentSlot
      ? this.store.state.placements[currentSlot.id]
      : undefined;
    const stageIdx = placement ? getGrowthStage(placement.growthProgress) : 0;

    return `
      <div class="section-label">选择窗台位置（点击主画面花盆也可直达）</div>
      <div class="slot-selector-grid">
        ${unlockedSlots
          .map(
            (slot) =>
              `<button class="slot-pill-btn ${slot.id === this.selectedSlotId ? 'active' : ''}" data-action="select-slot" data-slot="${slot.id}">${slot.name}</button>`,
          )
          .join('')}
      </div>

      ${
        placement
          ? `
        <div class="repot-status-card">
          <div class="item-head">
            <span class="item-name">${PLANT_MAP[placement.plantId]?.name ?? ''} · ${POT_MAP[placement.potId]?.name ?? ''}</span>
            <span class="item-tag">${STAGE_NAMES[stageIdx]}</span>
          </div>
          <div class="progress-row">
            <span>生长进度</span>
            <span>${Math.round(placement.growthProgress * 100)}%</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${Math.round(placement.growthProgress * 100)}%"></div></div>
          <div class="progress-row">
            <span>土壤湿润度</span>
            <span>${Math.round(placement.moisture * 100)}%</span>
          </div>
          <div class="bar-track"><div class="bar-fill water" style="width:${Math.round(placement.moisture * 100)}%"></div></div>
          <div class="repot-actions">
            <button class="action-btn" data-action="water-current">立刻浇水润土</button>
            <button class="chip-btn" data-action="clear-slot">收起清空</button>
          </div>
        </div>
      `
          : `<div class="repot-status-card"><div class="slot-row-sub">此位置暂未摆放植物，在下方自由挑选花草与花盆组合吧。</div></div>`
      }

      <div class="section-label">1. 选择花草（已收藏 ${this.store.state.ownedPlantIds.length}/${PLANTS.length}）</div>
      <div class="mini-pick-grid">
        ${this.store.state.ownedPlantIds
          .map((pid) => {
            const p = PLANT_MAP[pid];
            if (!p) return '';
            return `
              <button class="mini-pick ${this.draftPlantId === pid ? 'selected' : ''}" data-action="pick-plant" data-id="${pid}">
                <img src="${getPlantFoliageThumbnail(pid)}" alt="${p.name}" />
                <span>${p.name}</span>
              </button>
            `;
          })
          .join('')}
      </div>

      <div class="section-label">2. 选择花盆（已收藏 ${this.store.state.ownedPotIds.length}/${POTS.length} · 仅换盆保留成长进度）</div>
      <div class="mini-pick-grid">
        ${this.store.state.ownedPotIds
          .map((potId) => {
            const pot = POT_MAP[potId];
            if (!pot) return '';
            return `
              <button class="mini-pick ${this.draftPotId === potId ? 'selected' : ''}" data-action="pick-pot" data-id="${potId}">
                <img src="${getPotThumbnail(potId)}" alt="${pot.name}" />
                <span>${pot.name}</span>
              </button>
            `;
          })
          .join('')}
      </div>

      <div class="repot-actions">
        <button class="action-btn" data-action="apply-pair">摆上「${currentSlot?.name ?? ''}」</button>
      </div>
    `;
  }

  private handleClick(e: MouseEvent): void {
    const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-action]');
    if (!target) return;
    const action = target.dataset.action;

    switch (action) {
      case 'close':
        this.close();
        break;
      case 'tab': {
        const tab = target.dataset.tab as DrawerTab | undefined;
        if (tab) {
          this.activeTab = tab;
          if (tab === 'arrange') this.selectSlot(this.selectedSlotId);
          this.render();
        }
        break;
      }
      case 'filter-plant': {
        this.plantFilter = (target.dataset.cat as '全部' | PlantCategory) ?? '全部';
        this.render();
        break;
      }
      case 'buy-plant': {
        const id = target.dataset.id;
        if (id && this.store.buyPlant(id)) {
          this.sound.playDewPickup();
          this.onToast(`已将「${PLANT_MAP[id]?.name}」收入花草簿`);
          this.render();
        }
        break;
      }
      case 'buy-pot': {
        const id = target.dataset.id;
        if (id && this.store.buyPot(id)) {
          this.sound.playPlacePot();
          this.onToast(`已收藏「${POT_MAP[id]?.name}」，可随时换盆`);
          this.render();
        }
        break;
      }
      case 'unlock-slot': {
        const slotId = target.dataset.slot;
        if (slotId && this.store.unlockSlot(slotId)) {
          this.sound.playPlacePot();
          this.onToast(`已扩建「${SLOT_MAP[slotId]?.name}」`);
          this.render();
        }
        break;
      }
      case 'goto-slot': {
        const slotId = target.dataset.slot;
        if (slotId) {
          this.selectSlot(slotId);
          this.activeTab = 'arrange';
          this.render();
        }
        break;
      }
      case 'select-slot': {
        const slotId = target.dataset.slot;
        if (slotId) {
          this.selectSlot(slotId);
          this.render();
        }
        break;
      }
      case 'pick-plant': {
        const id = target.dataset.id;
        if (id) {
          this.draftPlantId = id;
          this.render();
        }
        break;
      }
      case 'pick-pot': {
        const id = target.dataset.id;
        if (id) {
          this.draftPotId = id;
          this.render();
        }
        break;
      }
      case 'apply-pair': {
        if (this.store.placeOrRepot(this.selectedSlotId, this.draftPlantId, this.draftPotId)) {
          this.sound.playPlacePot();
          this.onToast(
            `已换好「${PLANT_MAP[this.draftPlantId]?.name} × ${POT_MAP[this.draftPotId]?.name}」`,
          );
          this.render();
        }
        break;
      }
      case 'water-current': {
        const res = this.store.waterSlot(this.selectedSlotId);
        if (res.watered) {
          this.sound.playWater();
          this.onToast(res.bonusDew > 0 ? `浇水润土完成 · +${res.bonusDew} 露珠` : '土壤已重新湿润');
          this.render();
        }
        break;
      }
      case 'clear-slot': {
        this.store.clearSlot(this.selectedSlotId);
        this.onToast('已收起此位置的花盆');
        this.render();
        break;
      }
    }
  }
}
