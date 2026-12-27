/**
 * Picture-book themed custom tooltip controller.
 * Lifts any native `title` attribute to `data-tip` so the browser's OS tooltip never appears.
 */
export function initGameTooltips(): void {
  const tipEl = document.createElement('div');
  tipEl.className = 'game-tooltip';
  tipEl.setAttribute('role', 'tooltip');
  tipEl.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tipEl);

  let activeTarget: HTMLElement | null = null;
  let showTimer: number | null = null;

  const clearTimer = () => {
    if (showTimer !== null) {
      window.clearTimeout(showTimer);
      showTimer = null;
    }
  };

  const hide = () => {
    clearTimer();
    activeTarget = null;
    tipEl.classList.remove('visible');
    tipEl.setAttribute('aria-hidden', 'true');
  };

  const liftNativeTitles = (el: HTMLElement) => {
    const title = el.getAttribute('title');
    if (title) {
      el.setAttribute('data-tip', title);
      el.removeAttribute('title');
    }
  };

  const positionTooltip = (target: HTMLElement) => {
    const rect = target.getBoundingClientRect();
    const tipRect = tipEl.getBoundingClientRect();
    const pad = 10;
    const gap = 8;

    let left = rect.left + rect.width * 0.5 - tipRect.width * 0.5;
    left = Math.max(pad, Math.min(window.innerWidth - tipRect.width - pad, left));

    // Prefer below for top-bar elements, above for lower elements
    const placeBelow = rect.top < tipRect.height + gap + 20;
    let top = placeBelow ? rect.bottom + gap : rect.top - tipRect.height - gap;
    top = Math.max(pad, Math.min(window.innerHeight - tipRect.height - pad, top));

    tipEl.style.left = `${Math.round(left)}px`;
    tipEl.style.top = `${Math.round(top)}px`;
  };

  const showFor = (target: HTMLElement, delayMs: number) => {
    liftNativeTitles(target);
    const text = target.getAttribute('data-tip')?.trim();
    if (!text) {
      hide();
      return;
    }
    activeTarget = target;
    clearTimer();

    const reveal = () => {
      if (activeTarget !== target || !target.isConnected) return;
      const lines = text
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      if (lines.length <= 1) {
        tipEl.textContent = text;
      } else {
        tipEl.innerHTML = lines
          .map((line, idx) => {
            const safe = line
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;');
            return idx === 0
              ? `<div class="tip-head">${safe}</div>`
              : `<div class="tip-row">${safe}</div>`;
          })
          .join('');
      }
      tipEl.style.left = '-9999px';
      tipEl.style.top = '-9999px';
      tipEl.classList.add('visible');
      tipEl.setAttribute('aria-hidden', 'false');
      positionTooltip(target);
    };

    if (delayMs <= 0) {
      reveal();
    } else {
      showTimer = window.setTimeout(reveal, delayMs);
    }
  };

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const raw = e.target as HTMLElement | null;
    const target = raw?.closest<HTMLElement>('[data-tip], [title]') ?? null;
    if (!target) {
      if (activeTarget) hide();
      return;
    }
    if (target === activeTarget) return;
    showFor(target, 160);
  });

  document.addEventListener('pointerout', (e) => {
    if (!activeTarget) return;
    const next = e.relatedTarget as HTMLElement | null;
    if (next && activeTarget.contains(next)) return;
    hide();
  });

  document.addEventListener('focusin', (e) => {
    const raw = e.target as HTMLElement | null;
    const target = raw?.closest<HTMLElement>('[data-tip], [title]') ?? null;
    if (target) showFor(target, 120);
  });

  document.addEventListener('focusout', () => hide());
  document.addEventListener('pointerdown', () => hide());
  window.addEventListener('scroll', () => hide(), true);
  window.addEventListener('resize', () => hide());
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
  });
}
