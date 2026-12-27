import type { GardenSoundscape } from '../audio/soundscape';
import { JOURNAL_GOALS } from '../data/journal';
import { PLANT_MAP, PLANTS } from '../data/plants';
import { POT_MAP, POTS } from '../data/pots';
import { SLOT_MAP, SLOTS } from '../data/slots';
import { getPlantImage, getPotImage } from '../render/assets';
import { drawPlant } from '../render/plantRenderer';
import { drawPot, drawPotFrontLip } from '../render/potRenderer';
import { getPlantThumbnail, getPotThumbnail } from '../render/thumbnail';
import type { GardenStore } from '../sim/garden';
import {
  getGrowthStage,
  STAGE_NAMES,
  type PlantCategory,
  type PlantDef,
  type PotCategory,
  type PotDef,
} from '../types';

export type DrawerTab = 'plants' | 'pots' | 'slots' | 'arrange' | 'notes';

function getPlantRarity(plant: PlantDef): { label: string; tone: 'leaf' | 'water' | 'honey' | 'terra' } {
  if (plant.price === 0) return { label: '常伴', tone: 'leaf' };
  if (plant.price <= 30) return { label: '清雅', tone: 'water' };
  if (plant.price <= 50) return { label: '珍藏', tone: 'honey' };
  return { label: '名品', tone: 'terra' };
}

function getPlantHabit(plant: PlantDef): string {
  if (plant.trailing) return '垂蔓喜润';
  if (plant.category === '多肉') return '耐旱喜阳';
  if (plant.category === '木本') return '微景盆栽';
  return '向阳花开';
}

function getPotRarity(pot: PotDef): { label: string; tone: 'leaf' | 'water' | 'honey' | 'terra' } {
  if (pot.price === 0) return { label: '常备', tone: 'leaf' };
  if (pot.price <= 30) return { label: '手作', tone: 'water' };
  if (pot.price <= 50) return { label: '雅器', tone: 'honey' };
  return { label: '珍釉', tone: 'terra' };
}

const PLANT_GROUPS: Array<{ cat: PlantCategory; label: string }> = [
  { cat: '花卉', label: '花卉 · 芬芳繁花' },
  { cat: '观叶', label: '观叶 · 垂蔓绿意' },
  { cat: '多肉', label: '多肉 · 萌态肉掌' },
  { cat: '木本', label: '木本 · 微景盆栽' },
];

const POT_GROUPS: Array<{ cat: PotCategory; label: string }> = [
  { cat: '雅致瓷盆', label: '雅致瓷盆' },
  { cat: '陶木器皿', label: '陶木器皿' },
  { cat: '悬吊花篮', label: '悬吊花篮' },
];

export class MarketDrawer {
  private root: HTMLElement;
  private store: GardenStore;
  private sound: GardenSoundscape;
  private onToast: (msg: string) => void;

  private isOpen = false;
  private activeTab: DrawerTab = 'plants';

  private plantFilter: '全部' | PlantCategory = '全部';
  private potFilter: '全部' | PotCategory = '全部';
  private openPlantGroups = new Set<PlantCategory>(['花卉', '观叶', '多肉', '木本']);
  private openPotGroups = new Set<PotCategory>(['雅致瓷盆', '陶木器皿', '悬吊花篮']);

  private selectedSlotId = 'sill-1';
  private draftPlantId = 'sakura';
  private draftPotId = 'blue_white';
  private activePicker: 'none' | 'plant' | 'pot' = 'none';
  private pickerPlantCat: '全部' | PlantCategory = '全部';
  private pickerPotCat: '全部' | PotCategory = '全部';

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
    this.activePicker = 'none';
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
    this.activePicker = 'none';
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

    const claimable = this.store.getClaimableGoalCount();
    const tabs: Array<{ id: DrawerTab; label: string; dot?: number }> = [
      { id: 'plants', label: '花草图鉴' },
      { id: 'pots', label: '花盆阁' },
      { id: 'slots', label: '扩建' },
      { id: 'arrange', label: '摆置' },
      { id: 'notes', label: '手记', dot: claimable },
    ];

    this.root.innerHTML = `
      <div class="drawer-backdrop open" data-action="close"></div>
      <aside class="market-drawer open" role="dialog" aria-label="拾光花市与窗台手记">
        <div class="drawer-header">
          <div class="drawer-title-wrap">
            <h2 class="drawer-title">拾光花谱</h2>
            <span class="drawer-dew"><span class="dew-icon"></span><span class="drawer-dew-val tnum">${this.store.state.dew} 露珠</span></span>
          </div>
          <button type="button" class="drawer-close" data-action="close" data-tip="关闭花谱">×</button>
        </div>
        <div class="drawer-tabs drawer-tabs-5">
          ${tabs
            .map(
              (t) =>
                `<button class="tab-btn ${this.activeTab === t.id ? 'active' : ''}" data-action="tab" data-tab="${t.id}">
                  <span>${t.label}</span>
                  ${t.dot && t.dot > 0 ? `<span class="tab-dot">${t.dot}</span>` : ''}
                </button>`,
            )
            .join('')}
        </div>
        <div class="drawer-body">
          ${this.renderTabBody()}
        </div>
      </aside>
    `;

    if (this.activeTab === 'arrange') {
      this.paintLivePairPreview();
    }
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
      case 'notes':
        return this.renderNotesTab();
    }
  }

  private renderPlantsTab(): string {
    const categories: Array<'全部' | PlantCategory> = ['全部', '花卉', '观叶', '多肉', '木本'];
    const visibleGroups =
      this.plantFilter === '全部'
        ? PLANT_GROUPS
        : PLANT_GROUPS.filter((g) => g.cat === this.plantFilter);

    return `
      <div class="filter-bar">
        <div class="filter-row">
          ${categories
            .map(
              (cat) =>
                `<button class="chip-btn ${this.plantFilter === cat ? 'active' : ''}" data-action="filter-plant" data-cat="${cat}">${cat}</button>`,
            )
            .join('')}
        </div>
        <button class="collapse-toggle-btn" data-action="toggle-all-plant-groups">
          ${this.openPlantGroups.size > 0 ? '全部折叠' : '全部展开'}
        </button>
      </div>
      <div class="accordion-stack">
        ${visibleGroups
          .map((group) => {
            const items = PLANTS.filter((p) => p.category === group.cat);
            if (items.length === 0) return '';
            const ownedCount = items.filter((p) =>
              this.store.state.ownedPlantIds.includes(p.id),
            ).length;
            const expanded =
              this.plantFilter !== '全部' || this.openPlantGroups.has(group.cat);

            return `
              <section class="cat-accordion ${expanded ? 'open' : ''}">
                <button class="cat-accordion-header" data-action="toggle-plant-group" data-cat="${group.cat}">
                  <span class="cat-accordion-title">${group.label}</span>
                  <span class="cat-accordion-right">
                    <span class="cat-count-pill tnum">已藏 ${ownedCount}/${items.length}</span>
                    <span class="cat-chevron">${expanded ? '▾' : '▸'}</span>
                  </span>
                </button>
                ${
                  expanded
                    ? `
                  <div class="cat-accordion-body">
                    <div class="catalog-grid">
                      ${items
                        .map((plant) => {
                          const owned = this.store.state.ownedPlantIds.includes(plant.id);
                          const canAfford = this.store.state.dew >= plant.price;
                          const thumb = getPlantThumbnail(plant.id);
                          const rarity = getPlantRarity(plant);
                          const habit = getPlantHabit(plant);
                          const mins = Math.round(plant.growthSeconds / 60);
                          return `
                            <article class="item-card">
                              <div class="thumb-stage">
                                <img class="thumb-img" src="${thumb}" alt="${plant.name}" />
                              </div>
                              <div class="item-head">
                                <span class="item-name">${plant.name}</span>
                              </div>
                              <div class="card-tag-row">
                                <span class="rarity-pill is-${rarity.tone}">${rarity.label}</span>
                                <span class="habit-pill">${habit}</span>
                              </div>
                              <div class="card-stats-row">
                                <span class="card-stat-chip">产露 <strong class="tnum">+${plant.dewRate}/分</strong></span>
                                <span class="card-stat-chip">成长 <strong class="tnum">${mins}分</strong></span>
                              </div>
                              <div class="card-quote">${plant.description}</div>
                              ${
                                owned
                                  ? `<button type="button" class="action-btn owned" disabled>已收藏 · 可自由摆置</button>`
                                  : `<button type="button" class="action-btn tnum" data-action="buy-plant" data-id="${plant.id}" ${canAfford ? '' : 'disabled'}>领养 · ${plant.price} 露珠</button>`
                              }
                            </article>
                          `;
                        })
                        .join('')}
                    </div>
                  </div>
                `
                    : ''
                }
              </section>
            `;
          })
          .join('')}
      </div>
    `;
  }

  private renderPotsTab(): string {
    const categories: Array<'全部' | PotCategory> = ['全部', '雅致瓷盆', '陶木器皿', '悬吊花篮'];
    const visibleGroups =
      this.potFilter === '全部'
        ? POT_GROUPS
        : POT_GROUPS.filter((g) => g.cat === this.potFilter);

    return `
      <div class="filter-bar">
        <div class="filter-row">
          ${categories
            .map(
              (cat) =>
                `<button class="chip-btn ${this.potFilter === cat ? 'active' : ''}" data-action="filter-pot" data-cat="${cat}">${cat}</button>`,
            )
            .join('')}
        </div>
        <button class="collapse-toggle-btn" data-action="toggle-all-pot-groups">
          ${this.openPotGroups.size > 0 ? '全部折叠' : '全部展开'}
        </button>
      </div>
      <div class="accordion-stack">
        ${visibleGroups
          .map((group) => {
            const items = POTS.filter((p) => p.category === group.cat);
            if (items.length === 0) return '';
            const ownedCount = items.filter((p) =>
              this.store.state.ownedPotIds.includes(p.id),
            ).length;
            const expanded =
              this.potFilter !== '全部' || this.openPotGroups.has(group.cat);

            return `
              <section class="cat-accordion ${expanded ? 'open' : ''}">
                <button class="cat-accordion-header" data-action="toggle-pot-group" data-cat="${group.cat}">
                  <span class="cat-accordion-title">${group.label}</span>
                  <span class="cat-accordion-right">
                    <span class="cat-count-pill tnum">已藏 ${ownedCount}/${items.length}</span>
                    <span class="cat-chevron">${expanded ? '▾' : '▸'}</span>
                  </span>
                </button>
                ${
                  expanded
                    ? `
                  <div class="cat-accordion-body">
                    <div class="catalog-grid">
                      ${items
                        .map((pot) => {
                          const owned = this.store.state.ownedPotIds.includes(pot.id);
                          const canAfford = this.store.state.dew >= pot.price;
                          const thumb = getPotThumbnail(pot.id);
                          const rarity = getPotRarity(pot);
                          return `
                            <article class="item-card">
                              <div class="thumb-stage">
                                <img class="thumb-img" src="${thumb}" alt="${pot.name}" />
                              </div>
                              <div class="item-head">
                                <span class="item-name">${pot.name}</span>
                              </div>
                              <div class="card-tag-row">
                                <span class="rarity-pill is-${rarity.tone}">${rarity.label}</span>
                                <span class="habit-pill">${pot.hangingFriendly ? '台摆/悬吊' : pot.hasCatEars ? '猫耳萌款' : pot.category}</span>
                              </div>
                              <div class="card-quote">${pot.subtitle}</div>
                              ${
                                owned
                                  ? `<button type="button" class="action-btn owned" disabled>已收藏 · 可自由换盆</button>`
                                  : `<button type="button" class="action-btn tnum" data-action="buy-pot" data-id="${pot.id}" ${canAfford ? '' : 'disabled'}>购入 · ${pot.price} 露珠</button>`
                              }
                            </article>
                          `;
                        })
                        .join('')}
                    </div>
                  </div>
                `
                    : ''
                }
              </section>
            `;
          })
          .join('')}
      </div>
    `;
  }

  private renderSlotsTab(): string {
    const unlockedCount = this.store.state.unlockedSlotIds.length;
    return `
      <div class="notes-intro">
        <div class="card-tag-row">
          <span class="rarity-pill is-leaf tnum">已解锁 ${unlockedCount}/${SLOTS.length}</span>
          <span class="habit-pill">窗台 · 花架 · 吊篮</span>
        </div>
        <div class="card-quote">解锁更多角落后，可用「一键随心摆满」轻松打造错落满窗花园。</div>
      </div>
      <div class="slot-list">
        ${SLOTS.map((slot) => {
          const unlocked = this.store.state.unlockedSlotIds.includes(slot.id);
          const placement = this.store.state.placements[slot.id];
          const plantName = placement ? PLANT_MAP[placement.plantId]?.name : null;
          const potName = placement ? POT_MAP[placement.potId]?.name : null;
          const canAfford = this.store.state.dew >= slot.unlockCost;
          const statusBadge = unlocked
            ? plantName
              ? `<span class="rarity-pill is-leaf">在养</span>`
              : `<span class="rarity-pill is-water">空位</span>`
            : `<span class="habit-pill">待扩建</span>`;
          return `
            <div class="slot-row">
              <div class="slot-row-main">
                <div class="slot-row-head">
                  <span class="slot-row-title">${slot.name}</span>
                  ${statusBadge}
                </div>
                <div class="slot-row-sub">
                  ${
                    unlocked
                      ? plantName
                        ? `${plantName} × ${potName}`
                        : '点选摆置即可放上喜爱的花草'
                      : '解锁后增添一处错落摆放空间'
                  }
                </div>
              </div>
              ${
                unlocked
                  ? `<button type="button" class="chip-btn active" data-action="goto-slot" data-slot="${slot.id}">摆置</button>`
                  : `<button type="button" class="action-btn tnum" style="width:auto;padding:7px 14px;" data-action="unlock-slot" data-slot="${slot.id}" ${canAfford ? '' : 'disabled'}>扩建 · ${slot.unlockCost} 露珠</button>`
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

    const draftPlant = PLANT_MAP[this.draftPlantId] ?? PLANTS[0];
    const draftPot = POT_MAP[this.draftPotId] ?? POTS[0];

    const ownedPlants = this.store.state.ownedPlantIds
      .map((id) => PLANT_MAP[id])
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    const filteredPlants =
      this.pickerPlantCat === '全部'
        ? ownedPlants
        : ownedPlants.filter((p) => p.category === this.pickerPlantCat);

    const ownedPots = this.store.state.ownedPotIds
      .map((id) => POT_MAP[id])
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    const filteredPots =
      this.pickerPotCat === '全部'
        ? ownedPots
        : ownedPots.filter((p) => p.category === this.pickerPotCat);

    const plantOpen = this.activePicker === 'plant';
    const potOpen = this.activePicker === 'pot';

    return `
      <div class="arrange-top-bar">
        <span class="section-label" style="margin:0;">点选花草或花盆即刻生效，无需额外确认</span>
        <button class="collapse-toggle-btn" data-action="drawer-auto-fill">一键随心摆满</button>
      </div>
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
          ? (() => {
              const pDef = PLANT_MAP[placement.plantId];
              const potDef = POT_MAP[placement.potId];
              const rarity = pDef ? getPlantRarity(pDef) : { label: '常伴', tone: 'leaf' as const };
              const habit = pDef ? getPlantHabit(pDef) : '向阳花开';
              const growthPct = Math.round(placement.growthProgress * 100);
              const moistPct = Math.round(placement.moisture * 100);
              return `
        <div class="repot-status-card">
          <div class="item-head">
            <span class="item-name">${pDef?.name ?? ''} × ${potDef?.name ?? ''}</span>
            <span class="item-tag">${STAGE_NAMES[stageIdx]}</span>
          </div>
          <div class="card-tag-row">
            <span class="rarity-pill is-${rarity.tone}">${rarity.label}</span>
            <span class="habit-pill">${habit}</span>
            ${pDef ? `<span class="card-stat-chip">产露 <strong class="tnum">+${pDef.dewRate}/分</strong></span>` : ''}
          </div>
          <div class="progress-row">
            <span>生长进度</span>
            <span class="tnum">${growthPct}%</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${growthPct}%"></div></div>
          <div class="progress-row">
            <span>土壤湿润度</span>
            <span class="tnum">${moistPct}%</span>
          </div>
          <div class="bar-track"><div class="bar-fill water" style="width:${moistPct}%"></div></div>
          ${pDef ? `<div class="card-quote" style="margin-top:8px;">${pDef.description}</div>` : ''}
          <div class="repot-actions">
            <button type="button" class="action-btn" data-action="water-current">顺手润土</button>
            <button type="button" class="chip-btn" data-action="clear-slot">收起空出</button>
          </div>
        </div>
      `;
            })()
          : `<div class="repot-status-card">
              <div class="card-tag-row">
                <span class="rarity-pill is-water">空置中</span>
                <span class="habit-pill">${currentSlot?.name ?? '窗台位'}</span>
              </div>
              <div class="card-quote">点击下方任意花草或花盆即可立刻摆上窗台。</div>
            </div>`
      }

      <div class="pair-preview-card">
        <div class="pair-preview-stage">
          <canvas class="pair-preview-canvas" width="220" height="220" aria-label="实时搭配预览"></canvas>
        </div>
        <div class="pair-preview-info">
          <div class="card-tag-row">
            <span class="pair-preview-badge">实时预览</span>
            <span class="rarity-pill is-${getPlantRarity(draftPlant).tone}">${getPlantRarity(draftPlant).label}</span>
            <span class="habit-pill">${getPlantHabit(draftPlant)}</span>
          </div>
          <div class="pair-preview-title">${draftPlant.name} × ${draftPot.name}</div>
          <div class="card-stats-row">
            <span class="card-stat-chip">产露 <strong class="tnum">+${draftPlant.dewRate}/分</strong></span>
            <span class="card-stat-chip">成长 <strong class="tnum">${Math.round(draftPlant.growthSeconds / 60)}分</strong></span>
          </div>
          <div class="pair-preview-sub">只换花盆将完整保留原有成长进度。</div>
        </div>
      </div>

      <div class="picker-dropdown ${plantOpen ? 'open' : ''}">
        <button class="picker-trigger" data-action="toggle-picker" data-picker="plant">
          <div class="picker-trigger-left">
            <img class="picker-thumb" src="${getPlantThumbnail(draftPlant.id)}" alt="${draftPlant.name}" />
            <div>
              <div class="picker-label">花草 · 已收藏 ${ownedPlants.length}/${PLANTS.length}</div>
              <div class="picker-value">${draftPlant.name} <span class="item-tag">${draftPlant.trailing ? '垂蔓' : draftPlant.category}</span></div>
            </div>
          </div>
          <span class="picker-arrow">${plantOpen ? '收起 ▴' : '即时更换 ▾'}</span>
        </button>
        ${
          plantOpen
            ? `
          <div class="picker-panel">
            <div class="filter-row">
              ${(['全部', '花卉', '观叶', '多肉', '木本'] as const)
                .map(
                  (c) =>
                    `<button class="chip-btn ${this.pickerPlantCat === c ? 'active' : ''}" data-action="picker-plant-cat" data-cat="${c}">${c}</button>`,
                )
                .join('')}
            </div>
            <div class="mini-pick-grid scrollable-pick-grid">
              ${
                filteredPlants.length > 0
                  ? filteredPlants
                      .map(
                        (p) => `
                    <button class="mini-pick ${this.draftPlantId === p.id ? 'selected' : ''}" data-action="pick-plant" data-id="${p.id}">
                      <img src="${getPlantThumbnail(p.id)}" alt="${p.name}" />
                      <span>${p.name}</span>
                    </button>
                  `,
                      )
                      .join('')
                  : '<div class="empty-picker-note">该分类暂未收藏花草，可先去花草坊领养哦</div>'
              }
            </div>
          </div>
        `
            : ''
        }
      </div>

      <div class="picker-dropdown ${potOpen ? 'open' : ''}">
        <button class="picker-trigger" data-action="toggle-picker" data-picker="pot">
          <div class="picker-trigger-left">
            <img class="picker-thumb" src="${getPotThumbnail(draftPot.id)}" alt="${draftPot.name}" />
            <div>
              <div class="picker-label">花盆 · 已收藏 ${ownedPots.length}/${POTS.length}</div>
              <div class="picker-value">${draftPot.name} <span class="item-tag">${draftPot.category}</span></div>
            </div>
          </div>
          <span class="picker-arrow">${potOpen ? '收起 ▴' : '即时更换 ▾'}</span>
        </button>
        ${
          potOpen
            ? `
          <div class="picker-panel">
            <div class="filter-row">
              ${(['全部', '雅致瓷盆', '陶木器皿', '悬吊花篮'] as const)
                .map(
                  (c) =>
                    `<button class="chip-btn ${this.pickerPotCat === c ? 'active' : ''}" data-action="picker-pot-cat" data-cat="${c}">${c}</button>`,
                )
                .join('')}
            </div>
            <div class="mini-pick-grid scrollable-pick-grid">
              ${
                filteredPots.length > 0
                  ? filteredPots
                      .map(
                        (pot) => `
                    <button class="mini-pick ${this.draftPotId === pot.id ? 'selected' : ''}" data-action="pick-pot" data-id="${pot.id}">
                      <img src="${getPotThumbnail(pot.id)}" alt="${pot.name}" />
                      <span>${pot.name}</span>
                    </button>
                  `,
                      )
                      .join('')
                  : '<div class="empty-picker-note">该分类暂未收藏花盆，可先去花盆阁购入哦</div>'
              }
            </div>
          </div>
        `
            : ''
        }
      </div>
    `;
  }

  private renderNotesTab(): string {
    const claimedCount = this.store.state.claimedGoalIds.length;
    return `
      <div class="notes-intro">
        <div class="card-tag-row">
          <span class="rarity-pill is-honey tnum">已印章 ${claimedCount}/${JOURNAL_GOALS.length}</span>
          <span class="habit-pill">达成领露珠</span>
        </div>
        <div class="card-quote">记录窗台上的温柔小风景，慢慢把 9 处角落填满绿意。</div>
      </div>
      <div class="journal-list">
        ${JOURNAL_GOALS.map((goal) => {
          const claimed = this.store.state.claimedGoalIds.includes(goal.id);
          const status = goal.check(this.store.state);
          const canClaim = !claimed && status.done;
          return `
            <div class="journal-card ${claimed ? 'claimed' : canClaim ? 'ready' : ''}">
              <div class="journal-card-main">
                <div class="item-head">
                  <span class="item-name">${goal.title}</span>
                  <span class="item-tag tnum">${claimed ? '已盖章' : status.progressText}</span>
                </div>
                <p class="journal-desc">${goal.description}</p>
              </div>
              <div class="journal-card-action">
                ${
                  claimed
                    ? `<span class="journal-stamp">已收录</span>`
                    : canClaim
                      ? `<button type="button" class="action-btn tnum" data-action="claim-goal" data-id="${goal.id}">领取 +${goal.rewardDew}</button>`
                      : `<span class="journal-reward tnum">+${goal.rewardDew} 露珠</span>`
                }
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  private paintLivePairPreview(): void {
    const canvas = this.root.querySelector<HTMLCanvasElement>('.pair-preview-canvas');
    if (!canvas) return;
    const pot = POT_MAP[this.draftPotId] ?? POTS[0];
    const plant = PLANT_MAP[this.draftPlantId] ?? PLANTS[0];
    if (!pot || !plant) return;

    const potImg = getPotImage(pot.imagePath);
    const plantImg = getPlantImage(plant.plantImagePath);
    const repaint = () => {
      if (!canvas.isConnected) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssSize = 112;
      canvas.width = cssSize * dpr;
      canvas.height = cssSize * dpr;
      canvas.style.width = `${cssSize}px`;
      canvas.style.height = `${cssSize}px`;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssSize, cssSize);

      const previewScale = plant.trailing ? 0.44 : 0.4;
      const cx = cssSize * 0.5;
      const baseY = plant.trailing ? cssSize * 0.84 : cssSize * 0.91;

      const metrics = drawPot(ctx, pot, cx, baseY, {
        scale: previewScale,
        moisture: 0.85,
        drawShadow: true,
      });

      drawPlant(ctx, plant, cx, baseY + metrics.soilY, {
        scale: previewScale,
        growthProgress: 1.0,
        time: 0,
        phase: 0,
        windStrength: 0,
        potRimHalfW: metrics.rimHalfW,
      });

      if (!plant.trailing) {
        drawPotFrontLip(ctx, pot, cx, baseY, previewScale);
      }
      ctx.restore();
    };

    if (!(potImg.complete && potImg.naturalWidth > 0)) {
      potImg.addEventListener('load', repaint, { once: true });
    }
    if (!(plantImg.complete && plantImg.naturalWidth > 0)) {
      plantImg.addEventListener('load', repaint, { once: true });
    }
    repaint();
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
          this.activePicker = 'none';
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
      case 'filter-pot': {
        this.potFilter = (target.dataset.cat as '全部' | PotCategory) ?? '全部';
        this.render();
        break;
      }
      case 'toggle-plant-group': {
        const cat = target.dataset.cat as PlantCategory | undefined;
        if (cat) {
          if (this.plantFilter !== '全部') {
            this.plantFilter = '全部';
            this.openPlantGroups.clear();
            this.openPlantGroups.add(cat);
          } else if (this.openPlantGroups.has(cat)) {
            this.openPlantGroups.delete(cat);
          } else {
            this.openPlantGroups.add(cat);
          }
          this.render();
        }
        break;
      }
      case 'toggle-all-plant-groups': {
        this.plantFilter = '全部';
        if (this.openPlantGroups.size > 0) {
          this.openPlantGroups.clear();
        } else {
          for (const g of PLANT_GROUPS) this.openPlantGroups.add(g.cat);
        }
        this.render();
        break;
      }
      case 'toggle-pot-group': {
        const cat = target.dataset.cat as PotCategory | undefined;
        if (cat) {
          if (this.potFilter !== '全部') {
            this.potFilter = '全部';
            this.openPotGroups.clear();
            this.openPotGroups.add(cat);
          } else if (this.openPotGroups.has(cat)) {
            this.openPotGroups.delete(cat);
          } else {
            this.openPotGroups.add(cat);
          }
          this.render();
        }
        break;
      }
      case 'toggle-all-pot-groups': {
        this.potFilter = '全部';
        if (this.openPotGroups.size > 0) {
          this.openPotGroups.clear();
        } else {
          for (const g of POT_GROUPS) this.openPotGroups.add(g.cat);
        }
        this.render();
        break;
      }
      case 'toggle-picker': {
        const p = target.dataset.picker as 'plant' | 'pot' | undefined;
        if (p) {
          this.activePicker = this.activePicker === p ? 'none' : p;
          this.render();
        }
        break;
      }
      case 'picker-plant-cat': {
        this.pickerPlantCat = (target.dataset.cat as '全部' | PlantCategory) ?? '全部';
        this.render();
        break;
      }
      case 'picker-pot-cat': {
        this.pickerPotCat = (target.dataset.cat as '全部' | PotCategory) ?? '全部';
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
          this.activePicker = 'none';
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
          if (this.store.placeOrRepot(this.selectedSlotId, this.draftPlantId, this.draftPotId)) {
            this.sound.playPlacePot();
          }
          this.activePicker = 'none';
          this.render();
        }
        break;
      }
      case 'pick-pot': {
        const id = target.dataset.id;
        if (id) {
          this.draftPotId = id;
          if (this.store.placeOrRepot(this.selectedSlotId, this.draftPlantId, this.draftPotId)) {
            this.sound.playPlacePot();
          }
          this.activePicker = 'none';
          this.render();
        }
        break;
      }
      case 'drawer-auto-fill': {
        const res = this.store.autoFillOrShuffle();
        if (res.affected > 0) {
          this.sound.playPlacePot();
          this.selectSlot(this.selectedSlotId);
          this.onToast(
            res.mode === 'filled'
              ? `已为你摆满 ${res.affected} 处空位`
              : `已随心换好一组新的满窗搭配`,
          );
          this.render();
        }
        break;
      }
      case 'claim-goal': {
        const id = target.dataset.id;
        if (id) {
          const reward = this.store.claimJournalGoal(id);
          if (reward > 0) {
            this.sound.playDewPickup();
            this.onToast(`窗台手记已盖章 · 领取 +${reward} 阳光露珠`);
            this.render();
          }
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
