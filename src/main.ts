import './styles.css';
import { GardenSoundscape } from './audio/soundscape';
import { SceneRenderer } from './render/sceneRenderer';
import { GardenStore } from './sim/garden';
import { saveGardenState } from './sim/storage';
import { HudController } from './ui/hud';
import { MarketDrawer } from './ui/marketDrawer';
import { SaveManagerModal } from './ui/saveModal';
import { initGameTooltips } from './ui/tooltip';
import { subscribeFullscreenChange } from './ui/fullscreen';

function showToast(message: string): void {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast-item';
  el.textContent = message;
  root.appendChild(el);
  window.setTimeout(() => {
    el.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    window.setTimeout(() => el.remove(), 360);
  }, 2900);
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} 秒`;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} 分钟`;
  const hrs = (mins / 60).toFixed(1).replace(/\.0$/, '');
  return `${hrs} 小时`;
}

function bootstrap(): void {
  const canvas = document.getElementById('garden-canvas') as HTMLCanvasElement | null;
  const hudRoot = document.getElementById('hud-root');
  const drawerRoot = document.getElementById('drawer-root');
  const saveModalRoot = document.getElementById('save-modal-root');
  if (!canvas || !hudRoot || !drawerRoot || !saveModalRoot) return;

  const store = new GardenStore();
  initGameTooltips();
  if (store.state.soundEnabled) {
    store.state.soundEnabled = false;
  }

  const sound = new GardenSoundscape();
  sound.setWeather(store.state.weather);

  const renderer = new SceneRenderer(canvas, store.getActiveTimePeriod());
  const drawer = new MarketDrawer(drawerRoot, store, sound, showToast);

  let zenMode = false;

  const saveModal = new SaveManagerModal(saveModalRoot, store, {
    onImported: () => {
      store.reloadFromStorage();
      sound.setWeather(store.state.weather);
      sound.setEnabled(store.state.soundEnabled);
      drawer.render();
      hud.render();
      showToast('窗台存档已导入并立即生效');
    },
    onToast: showToast,
  });

  const hud = new HudController(hudRoot, store, sound, drawer, {
    onToggleZen: () => {
      zenMode = !zenMode;
      renderer.zenMode = zenMode;
      document.body.classList.toggle('zen-mode', zenMode);
      if (zenMode) {
        drawer.close();
        saveModal.close();
        hud.render();
      }
    },
    onOpenSave: () => {
      drawer.close();
      saveModal.toggle();
    },
    onToast: showToast,
  });

  store.subscribe(() => {
    hud.render();
    drawer.syncLiveState();
  });

  if (store.offlineSummary) {
    const { elapsedSeconds, dewGained, stagesGrown } = store.offlineSummary;
    const parts: string[] = [`离开的 ${formatDuration(elapsedSeconds)} 里`];
    if (stagesGrown > 0) parts.push(`有花草悄然长高了`);
    if (dewGained > 0) parts.push(`凝结了 ${dewGained} 滴阳光露珠`);
    showToast(parts.join('，'));
  }

  // Canvas pointer hover & click interactions (dew & care visitors ALWAYS have strict top priority!)
  canvas.addEventListener('pointermove', (e) => {
    const hit = renderer.hitTest(e.clientX, e.clientY);
    renderer.hoveredSlotId = hit?.type === 'slot' ? hit.slotId : null;
    renderer.hoveredCat = hit?.type === 'cat';
    canvas.style.cursor = hit ? 'pointer' : 'default';
  });

  canvas.addEventListener('pointerleave', () => {
    renderer.hoveredSlotId = null;
    renderer.hoveredCat = false;
  });

  canvas.addEventListener('click', (e) => {
    const hit = renderer.hitTest(e.clientX, e.clientY);
    if (!hit) return;

    if (hit.type === 'dew') {
      const gained = store.harvestSlot(hit.slotId);
      if (gained > 0) {
        sound.playDewPickup();
        store.addFeedback(hit.x, hit.y - 6, `+${gained} 阳光露珠`, '#fff3bf');
      }
      return;
    }

    if (hit.type === 'care') {
      const { cleared, bonusDew } = store.clearCareEvent(hit.slotId);
      if (cleared) {
        sound.playDewPickup();
        const label =
          cleared === 'ladybug'
            ? `送走小瓢虫 +${bonusDew} 露珠`
            : `拂去微尘 +${bonusDew} 露珠`;
        store.addFeedback(hit.x, hit.y - 10, label, '#fff6d4');
      }
      return;
    }

    if (hit.type === 'cat') {
      const { bonusDew } = store.petCat();
      sound.playCatPurr();
      renderer.triggerCatHeartBurst(hit.x, hit.y, store.state.weather);
      if (bonusDew > 0) {
        store.addFeedback(hit.x + 12, hit.y - 46, `+${bonusDew} 阳光露珠`, '#fff3bf');
      }
      return;
    }

    if (hit.type === 'slot' && !zenMode) {
      drawer.open('arrange', hit.slotId);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (saveModal.opened) {
        saveModal.close();
      } else if (zenMode) {
        zenMode = false;
        renderer.zenMode = false;
        document.body.classList.remove('zen-mode');
      } else {
        drawer.close();
      }
    }
  });

  window.addEventListener('resize', () => renderer.resize());
  window.addEventListener('orientationchange', () => {
    window.setTimeout(() => renderer.resize(), 80);
  });
  subscribeFullscreenChange(() => {
    window.setTimeout(() => renderer.resize(), 60);
  });
  window.addEventListener('beforeunload', () => saveGardenState(store.state));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      saveGardenState(store.state);
    }
  });

  let lastTime = performance.now();
  const loop = (now: number) => {
    const dt = Math.min((now - lastTime) / 1000, 0.12);
    lastTime = now;
    store.tick(dt);
    renderer.render(store, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

bootstrap();
