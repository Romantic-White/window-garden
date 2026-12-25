import { PLANT_MAP } from '../data/plants';
import { POT_MAP } from '../data/pots';
import { SLOTS } from '../data/slots';
import type { GardenStore } from '../sim/garden';
import type { CareEventKind, TimePeriod, WeatherMode } from '../types';
import {
  getBgSillImage,
  getCatForegroundImage,
  getMacrameCradleImage,
  getMacrameFrontImage,
  getWoodStoolImage,
  isImageReady,
  preloadGardenAssets,
} from './assets';
import { clamp, hexAlpha, lerp, lerpColor, seededRand } from './colorUtils';
import {
  drawComicPopText,
  INK_DARK,
  INK_MID,
  setInkStroke,
  WARM_GROUND_SHADOW,
} from './inkStyle';
import { drawCareVisitorBadge, drawPlant } from './plantRenderer';
import { drawPot, drawPotFrontLip, getPotMetrics } from './potRenderer';

interface AtmosphereGrade {
  multiplyColor: string;
  multiplyAlpha: number;
  sunbeamColor: string;
  sunbeamAlpha: number;
  nightMix: number;
  lampMix: number;
  /** Soft watercolor paper & ambient cohesion tint applied to foreground sprites */
  unitTintColor: string;
  unitTintAlpha: number;
}

const ATMOSPHERES: Record<TimePeriod, AtmosphereGrade> = {
  dawn: {
    multiplyColor: '#f4d9df',
    multiplyAlpha: 0.14,
    sunbeamColor: '#ffe9be',
    sunbeamAlpha: 0.24,
    nightMix: 0.04,
    lampMix: 0.2,
    unitTintColor: '#f5d4ce',
    unitTintAlpha: 0.15,
  },
  afternoon: {
    multiplyColor: '#ffffff',
    multiplyAlpha: 0,
    sunbeamColor: '#fff0c4',
    sunbeamAlpha: 0.14,
    nightMix: 0,
    lampMix: 0.08,
    unitTintColor: '#f2e0c2',
    unitTintAlpha: 0.14,
  },
  dusk: {
    multiplyColor: '#e49f84',
    multiplyAlpha: 0.36,
    sunbeamColor: '#ffc884',
    sunbeamAlpha: 0.24,
    nightMix: 0.25,
    lampMix: 0.65,
    unitTintColor: '#e8a878',
    unitTintAlpha: 0.21,
  },
  night: {
    multiplyColor: '#56648c',
    multiplyAlpha: 0.72,
    sunbeamColor: '#d9e6ff',
    sunbeamAlpha: 0.04,
    nightMix: 0.92,
    lampMix: 1.0,
    unitTintColor: '#586c96',
    unitTintAlpha: 0.22,
  },
};

function lerpAtmosphere(a: AtmosphereGrade, b: AtmosphereGrade, t: number): AtmosphereGrade {
  return {
    multiplyColor: lerpColor(a.multiplyColor, b.multiplyColor, t),
    multiplyAlpha: lerp(a.multiplyAlpha, b.multiplyAlpha, t),
    sunbeamColor: lerpColor(a.sunbeamColor, b.sunbeamColor, t),
    sunbeamAlpha: lerp(a.sunbeamAlpha, b.sunbeamAlpha, t),
    nightMix: lerp(a.nightMix, b.nightMix, t),
    lampMix: lerp(a.lampMix, b.lampMix, t),
    unitTintColor: lerpColor(a.unitTintColor, b.unitTintColor, t),
    unitTintAlpha: lerp(a.unitTintAlpha, b.unitTintAlpha, t),
  };
}

interface DustMote {
  ix: number;
  iy: number;
  r: number;
  speedY: number;
  phase: number;
}

interface RainStreak {
  ix: number;
  iy: number;
  len: number;
  speed: number;
}

interface GlassDrop {
  ix: number;
  iy: number;
  r: number;
  speed: number;
  wobble: number;
}

interface BreezePetal {
  ix: number;
  iy: number;
  r: number;
  speedX: number;
  speedY: number;
  phase: number;
  color: string;
}

interface StarDot {
  ix: number;
  iy: number;
  r: number;
  phase: number;
  fourPoint: boolean;
}

interface FireflyDot {
  ix: number;
  iy: number;
  phase: number;
  driftR: number;
  speed: number;
}

interface ButterflyAgent {
  phase: number;
  baseIx: number;
  baseIy: number;
  rangeX: number;
  rangeY: number;
  wingColor: string;
}

interface HeartParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  kind: 'petal' | 'heart';
}

interface OverlayBadgeAnchor {
  slotId: string;
  dewX: number;
  dewY: number;
  dewAmount: number;
  careKind: CareEventKind | null;
  careX: number;
  careY: number;
  phase: number;
  scale: number;
}

export type SceneHitTarget =
  | { type: 'dew'; slotId: string; x: number; y: number }
  | { type: 'care'; slotId: string; x: number; y: number }
  | { type: 'cat'; x: number; y: number }
  | { type: 'slot'; slotId: string; x: number; y: number };

interface HitRegion {
  target: SceneHitTarget;
  /** Higher priority ALWAYS wins clicks (dew=4 > care=3 > cat=2 > slot=1) */
  priority: number;
  x: number;
  y: number;
  rx: number;
  ry: number;
}

interface BgRect {
  x: number;
  y: number;
  w: number;
  h: number;
  scale: number;
}

const BG_W = 1344;
const BG_H = 756;

/** Exact pixel crop rect of cat-foreground.png on bg-sill.jpg (1344x756) */
const CAT_FG_CROP = { x: 878, y: 444, w: 166, h: 114 } as const;
const STOOL_ASPECT = 310 / 271;
const MACRAME_ASPECT = 631 / 244;

const CAT_QUOTES = [
  '晒得毛茸茸的～',
  '细雨配绿萝最好睡了',
  '新花开得好香呀～',
  '工作累了歇一会儿吧',
  '窗台越来越热闹啦',
  '呼噜噜，阳光真暖',
] as const;

export class SceneRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  /** Reusable HiDPI offscreen buffer for per-unit watercolor paper & ambient light harmonization */
  private unitCanvas: HTMLCanvasElement;
  private unitCtx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 800;
  private dpr = 1;
  private time = 0;

  private fromPeriod: TimePeriod = 'afternoon';
  private toPeriod: TimePeriod = 'afternoon';
  private periodBlend = 1;
  private rainBlend = 0;

  private dust: DustMote[] = [];
  private rainStreaks: RainStreak[] = [];
  private glassDrops: GlassDrop[] = [];
  private petals: BreezePetal[] = [];
  private stars: StarDot[] = [];
  private fireflies: FireflyDot[] = [];
  private butterflies: ButterflyAgent[] = [];
  private hearts: HeartParticle[] = [];

  private hitRegions: HitRegion[] = [];
  private overlayAnchors: OverlayBadgeAnchor[] = [];
  hoveredSlotId: string | null = null;
  hoveredCat = false;
  zenMode = false;
  catHappyTimer = 0;
  catQuote = '';
  private catQuoteIdx = 0;

  constructor(canvas: HTMLCanvasElement, initialPeriod: TimePeriod) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize Canvas2D context');
    this.ctx = ctx;
    this.unitCanvas = document.createElement('canvas');
    const uCtx = this.unitCanvas.getContext('2d');
    if (!uCtx) throw new Error('Could not initialize offscreen Canvas2D context');
    this.unitCtx = uCtx;
    this.fromPeriod = initialPeriod;
    this.toPeriod = initialPeriod;
    preloadGardenAssets();
    this.initAtmosphereParticles();
    this.resize();
  }

  private initAtmosphereParticles(): void {
    const rand = seededRand(202604);

    for (let i = 0; i < 36; i++) {
      this.dust.push({
        ix: 0.2 + rand() * 0.56,
        iy: 0.08 + rand() * 0.72,
        r: 1.4 + rand() * 2.1,
        speedY: 0.006 + rand() * 0.011,
        phase: rand() * Math.PI * 2,
      });
    }

    for (let i = 0; i < 90; i++) {
      this.rainStreaks.push({
        ix: 0.22 + rand() * 0.56,
        iy: 0.04 + rand() * 0.68,
        len: 15 + rand() * 22,
        speed: 0.45 + rand() * 0.4,
      });
    }

    for (let i = 0; i < 34; i++) {
      this.glassDrops.push({
        ix: 0.24 + rand() * 0.52,
        iy: 0.06 + rand() * 0.62,
        r: 1.8 + rand() * 2.7,
        speed: 0.012 + rand() * 0.032,
        wobble: rand() * Math.PI * 2,
      });
    }

    const petalColors = ['#f5cfd6', '#fbf5e4', '#f8dce2', '#f3e5b3'];
    for (let i = 0; i < 16; i++) {
      this.petals.push({
        ix: 0.22 + rand() * 0.56,
        iy: 0.06 + rand() * 0.64,
        r: 2.8 + rand() * 2.6,
        speedX: 0.032 + rand() * 0.038,
        speedY: 0.013 + rand() * 0.018,
        phase: rand() * Math.PI * 2,
        color: petalColors[i % petalColors.length],
      });
    }

    for (let i = 0; i < 42; i++) {
      this.stars.push({
        ix: 0.245 + rand() * 0.51,
        iy: 0.065 + rand() * 0.36,
        r: 1.0 + rand() * 1.5,
        phase: rand() * Math.PI * 2,
        fourPoint: i % 4 === 0,
      });
    }

    // Gentle night fireflies glowing softly near garden foliage & windowpane
    for (let i = 0; i < 14; i++) {
      this.fireflies.push({
        ix: 0.16 + rand() * 0.58,
        iy: 0.38 + rand() * 0.46,
        phase: rand() * Math.PI * 2,
        driftR: 12 + rand() * 22,
        speed: 0.55 + rand() * 0.65,
      });
    }

    // Gentle pastel golden butterflies fluttering among blooming window flowers
    this.butterflies = [
      { phase: 0.3, baseIx: 0.34, baseIy: 0.62, rangeX: 0.14, rangeY: 0.09, wingColor: '#f7df8b' },
      { phase: 3.1, baseIx: 0.52, baseIy: 0.56, rangeX: 0.11, rangeY: 0.08, wingColor: '#fae8b0' },
    ];
  }

  resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  triggerCatHeartBurst(x: number, y: number, weather?: WeatherMode): void {
    this.catHappyTimer = 3.4;
    if (weather === 'rain' && this.catQuoteIdx % 2 === 0) {
      this.catQuote = '细雨配绿萝最好睡了';
    } else {
      this.catQuote = CAT_QUOTES[this.catQuoteIdx % CAT_QUOTES.length];
    }
    this.catQuoteIdx += 1;

    for (let i = 0; i < 7; i++) {
      this.hearts.push({
        x: x + (Math.random() - 0.5) * 54,
        y: y - 14 - Math.random() * 18,
        vx: (Math.random() - 0.5) * 30,
        vy: -32 - Math.random() * 26,
        life: 0,
        maxLife: 1.55 + Math.random() * 0.45,
        size: 6.5 + Math.random() * 4.2,
        kind: i % 2 === 0 ? 'petal' : 'heart',
      });
    }
  }

  /**
   * Strict priority hit test:
   * Always checks Dew Bubbles (4) & Care Visitors (3) FIRST so pots NEVER steal clicks
   * from ladybugs or dew resting on trailing pothos or compact plants!
   */
  hitTest(clientX: number, clientY: number): SceneHitTarget | null {
    let best: HitRegion | null = null;
    for (let i = this.hitRegions.length - 1; i >= 0; i--) {
      const h = this.hitRegions[i];
      const dx = (clientX - h.x) / h.rx;
      const dy = (clientY - h.y) / h.ry;
      if (dx * dx + dy * dy <= 1.0) {
        if (!best || h.priority > best.priority) {
          best = h;
        }
      }
    }
    return best ? best.target : null;
  }

  private getBgRect(): BgRect {
    const scale = Math.max(this.width / BG_W, this.height / BG_H);
    const w = BG_W * scale;
    const h = BG_H * scale;
    const x = (this.width - w) * 0.42;
    const y = (this.height - h) * 0.72;
    return { x, y, w, h, scale };
  }

  private bgToScreen(bg: BgRect, ix: number, iy: number): { x: number; y: number } {
    return {
      x: bg.x + ix * bg.w,
      y: bg.y + iy * bg.h,
    };
  }

  private traceWindowGlassPanes(ctx: CanvasRenderingContext2D, bg: BgRect): void {
    ctx.beginPath();
    ctx.moveTo(bg.x + 0.254 * bg.w, bg.y + 0.044 * bg.h);
    ctx.lineTo(bg.x + 0.486 * bg.w, bg.y + 0.044 * bg.h);
    ctx.lineTo(bg.x + 0.486 * bg.w, bg.y + 0.706 * bg.h);
    ctx.lineTo(bg.x + 0.233 * bg.w, bg.y + 0.706 * bg.h);
    ctx.lineTo(bg.x + 0.233 * bg.w, bg.y + 0.305 * bg.h);
    ctx.closePath();

    ctx.moveTo(bg.x + 0.514 * bg.w, bg.y + 0.044 * bg.h);
    ctx.lineTo(bg.x + 0.746 * bg.w, bg.y + 0.044 * bg.h);
    ctx.lineTo(bg.x + 0.766 * bg.w, bg.y + 0.305 * bg.h);
    ctx.lineTo(bg.x + 0.766 * bg.w, bg.y + 0.706 * bg.h);
    ctx.lineTo(bg.x + 0.514 * bg.w, bg.y + 0.706 * bg.h);
    ctx.closePath();
  }

  render(store: GardenStore, dt: number): void {
    const safeDt = Math.min(dt, 0.1);
    this.time += safeDt;

    const targetPeriod = store.getActiveTimePeriod();
    if (targetPeriod !== this.toPeriod) {
      this.fromPeriod = this.toPeriod;
      this.toPeriod = targetPeriod;
      this.periodBlend = 0;
    }
    if (this.periodBlend < 1) {
      this.periodBlend = Math.min(1, this.periodBlend + safeDt * 1.2);
    }

    const weather = store.state.weather;
    const targetRain = weather === 'rain' ? 1 : 0;
    this.rainBlend += (targetRain - this.rainBlend) * Math.min(1, safeDt * 2.5);

    if (this.catHappyTimer > 0) {
      this.catHappyTimer = Math.max(0, this.catHappyTimer - safeDt);
    }
    for (let i = this.hearts.length - 1; i >= 0; i--) {
      const hp = this.hearts[i];
      hp.life += safeDt;
      hp.x += hp.vx * safeDt;
      hp.y += hp.vy * safeDt;
      if (hp.life >= hp.maxLife) this.hearts.splice(i, 1);
    }

    const grade = lerpAtmosphere(
      ATMOSPHERES[this.fromPeriod],
      ATMOSPHERES[this.toPeriod],
      this.periodBlend,
    );

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    this.hitRegions = [];
    this.overlayAnchors = [];
    const bg = this.getBgRect();
    const windStrength = weather === 'breeze' ? 1.85 : weather === 'rain' ? 1.3 : 1.0;
    const unitScale = clamp(bg.scale * 0.96, 0.74, 1.32);

    // 1. Real Hand-Painted Watercolor Window Sill Background
    const bgImg = getBgSillImage();
    if (isImageReady(bgImg)) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bgImg, bg.x, bg.y, bg.w, bg.h);
    } else {
      ctx.fillStyle = '#f5eedc';
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // 2. Window-Pane Atmosphere (Night sky stars, Rain & glass drops, Breeze petals)
    this.drawWindowPaneAtmosphere(ctx, bg, grade, weather, safeDt);

    // 2b. Pixel-exact Sleeping Kitten Foreground Mask (keeps ears & forehead 100% clear of glass rain/night tint!)
    this.drawCatForegroundMask(ctx, bg);

    // 3. Soft Diagonal Sunbeams & Drifting Golden Dust Motes
    this.drawSunbeamsAndDust(ctx, bg, grade, weather, safeDt);

    // 4. Interactive Real Hand-Painted Potted Plants, Oak Tripod Stools & Macramé Cradles
    //    (Hanging -> Raised Oak Stools -> Front Sill, all harmonized into the room's watercolor lighting!)
    this.drawGardenSlots(ctx, store, bg, grade, unitScale, windStrength);

    // 5. Living Cozy Ecology: Drifting Golden Butterflies & Night Fireflies
    this.drawButterfliesAndFireflies(ctx, store, bg, grade, weather, unitScale);

    // 6. Real Hand-Painted Sleeping Kitten Hitbox & Healing Speech Bubble
    this.drawKittenInteractionLayer(ctx, bg, unitScale);

    // 7. Cohesive Time-of-Day Watercolor Grade & Warm Wall-Sconce Lamp Glow
    this.drawTimeAndLampLighting(ctx, bg, grade);

    // 8. Crisp High-Priority Care Visitors, Dew Pearls, Petals/Hearts & Pop-Text Feedback
    this.drawCareAndDewOverlays(ctx, unitScale);
    this.drawHeartsAndFeedback(ctx, store);

    ctx.restore();
  }

  /**
   * Composites one foreground watercolor unit (prop + pot + plant) into an isolated HiDPI offscreen buffer,
   * applies cohesive warm watercolor paper & room ambient lighting via `source-atop` (never touching bg-sill),
   * and blits it cleanly onto the main canvas.
   */
  private drawHarmonizedUnit(
    ctx: CanvasRenderingContext2D,
    destX: number,
    destY: number,
    destW: number,
    destH: number,
    grade: AtmosphereGrade,
    renderFn: (uCtx: CanvasRenderingContext2D) => void,
  ): void {
    const pad = 4;
    const bx = Math.floor(destX - pad);
    const by = Math.floor(destY - pad);
    const bw = Math.max(16, Math.ceil(destW + pad * 2));
    const bh = Math.max(16, Math.ceil(destH + pad * 2));
    const needW = Math.ceil(bw * this.dpr);
    const needH = Math.ceil(bh * this.dpr);

    if (this.unitCanvas.width < needW) this.unitCanvas.width = Math.max(needW, 512);
    if (this.unitCanvas.height < needH) this.unitCanvas.height = Math.max(needH, 640);

    const uCtx = this.unitCtx;
    uCtx.save();
    uCtx.setTransform(1, 0, 0, 1, 0, 0);
    uCtx.clearRect(0, 0, needW, needH);
    uCtx.scale(this.dpr, this.dpr);
    uCtx.translate(-bx, -by);

    renderFn(uCtx);

    // Harmonize cool ceramic whites & contrast with warm storybook watercolor paper & room ambient light
    uCtx.globalCompositeOperation = 'source-atop';

    if (grade.unitTintAlpha > 0.005) {
      uCtx.fillStyle = hexAlpha(grade.unitTintColor, grade.unitTintAlpha);
      uCtx.fillRect(bx, by, bw, bh);
    }

    if (this.rainBlend > 0.02) {
      uCtx.fillStyle = `rgba(176, 192, 202, ${this.rainBlend * 0.1})`;
      uCtx.fillRect(bx, by, bw, bh);
    }

    // Subtle directional room lighting (warm upper-left window / sconce rim -> gentle warm-brown underside)
    const dirGrad = uCtx.createLinearGradient(bx, by, bx + bw, by + bh);
    dirGrad.addColorStop(0, `rgba(255, 245, 218, ${0.07 + grade.lampMix * 0.1})`);
    dirGrad.addColorStop(0.5, 'rgba(255, 240, 210, 0)');
    dirGrad.addColorStop(1, `rgba(82, 58, 40, ${0.09 + grade.nightMix * 0.06})`);
    uCtx.fillStyle = dirGrad;
    uCtx.fillRect(bx, by, bw, bh);

    uCtx.restore();

    ctx.drawImage(
      this.unitCanvas,
      0,
      0,
      needW,
      needH,
      bx,
      by,
      bw,
      bh,
    );
  }

  /**
   * Restores the pixel-exact sleeping kitten head & ears OVER the window-pane glass layer
   * so rain streaks, overcast glass tint, and night sky NEVER clip across the kitten's forehead.
   */
  private drawCatForegroundMask(ctx: CanvasRenderingContext2D, bg: BgRect): void {
    const catFg = getCatForegroundImage();
    if (!isImageReady(catFg)) return;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      catFg,
      bg.x + CAT_FG_CROP.x * bg.scale,
      bg.y + CAT_FG_CROP.y * bg.scale,
      CAT_FG_CROP.w * bg.scale,
      CAT_FG_CROP.h * bg.scale,
    );
    ctx.restore();
  }

  private drawWindowPaneAtmosphere(
    ctx: CanvasRenderingContext2D,
    bg: BgRect,
    grade: AtmosphereGrade,
    weather: WeatherMode,
    dt: number,
  ): void {
    ctx.save();
    this.traceWindowGlassPanes(ctx, bg);
    ctx.clip();

    if (this.rainBlend > 0.02) {
      ctx.fillStyle = `rgba(92, 118, 140, ${this.rainBlend * 0.24})`;
      ctx.fillRect(bg.x, bg.y, bg.w, bg.h);
    }

    if (grade.nightMix > 0.08) {
      const skyGrad = ctx.createLinearGradient(0, bg.y + 0.04 * bg.h, 0, bg.y + 0.72 * bg.h);
      skyGrad.addColorStop(0, `rgba(28, 40, 74, ${grade.nightMix * 0.62})`);
      skyGrad.addColorStop(0.55, `rgba(42, 58, 94, ${grade.nightMix * 0.44})`);
      skyGrad.addColorStop(1, `rgba(46, 62, 86, ${grade.nightMix * 0.28})`);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(bg.x, bg.y, bg.w, bg.h);

      const moonVis = clamp((grade.nightMix - 0.3) / 0.6, 0, 1) * (1 - this.rainBlend * 0.55);
      if (moonVis > 0.02) {
        const mp = this.bgToScreen(bg, 0.64, 0.2);
        const mr = 18 * bg.scale;
        const halo = ctx.createRadialGradient(mp.x, mp.y, mr * 0.4, mp.x, mp.y, mr * 3.2);
        halo.addColorStop(0, `rgba(255, 246, 206, ${0.42 * moonVis})`);
        halo.addColorStop(1, 'rgba(255, 246, 206, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(mp.x, mp.y, mr * 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(mp.x, mp.y);
        ctx.rotate(-0.32);
        ctx.fillStyle = `rgba(255, 248, 214, ${0.95 * moonVis})`;
        ctx.beginPath();
        ctx.arc(0, 0, mr, Math.PI * 0.28, Math.PI * 1.72, false);
        ctx.bezierCurveTo(
          -mr * 0.18,
          -mr * 0.55,
          -mr * 0.18,
          mr * 0.55,
          Math.cos(Math.PI * 0.28) * mr,
          Math.sin(Math.PI * 0.28) * mr,
        );
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      const starVis = clamp((grade.nightMix - 0.22) / 0.65, 0, 1) * (1 - this.rainBlend * 0.5);
      for (const st of this.stars) {
        const p = this.bgToScreen(bg, st.ix, st.iy);
        const twinkle = 0.45 + 0.55 * Math.sin(this.time * 2.1 + st.phase);
        ctx.fillStyle = `rgba(255, 249, 222, ${starVis * twinkle * 0.92})`;
        if (st.fourPoint) {
          const r = st.r * 2.1 * bg.scale;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - r);
          ctx.lineTo(p.x + r * 0.26, p.y - r * 0.26);
          ctx.lineTo(p.x + r, p.y);
          ctx.lineTo(p.x + r * 0.26, p.y + r * 0.26);
          ctx.lineTo(p.x, p.y + r);
          ctx.lineTo(p.x - r * 0.26, p.y + r * 0.26);
          ctx.lineTo(p.x - r, p.y);
          ctx.lineTo(p.x - r * 0.26, p.y - r * 0.26);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, st.r * bg.scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    if (weather === 'breeze') {
      for (const p of this.petals) {
        p.ix += p.speedX * dt;
        p.iy += p.speedY * dt;
        if (p.ix > 0.78) {
          p.ix = 0.22;
          p.iy = 0.06 + Math.random() * 0.52;
        }
        if (p.iy > 0.72) p.iy = 0.06;
        const pt = this.bgToScreen(bg, p.ix, p.iy);
        const py = pt.y + Math.sin(this.time * 2.3 + p.phase) * 9 * bg.scale;
        ctx.save();
        ctx.translate(pt.x, py);
        ctx.rotate(this.time * 1.7 + p.phase);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.45 * bg.scale, p.r * 0.8 * bg.scale, 0, 0, Math.PI * 2);
        ctx.fill();
        setInkStroke(ctx, 1.0, hexAlpha(INK_MID, 0.65));
        ctx.stroke();
        ctx.restore();
      }
    }

    if (this.rainBlend > 0.03) {
      setInkStroke(ctx, 1.35 * bg.scale, `rgba(232, 244, 250, ${this.rainBlend * 0.58})`);
      ctx.beginPath();
      for (const r of this.rainStreaks) {
        r.iy += r.speed * dt;
        r.ix -= r.speed * 0.14 * dt;
        if (r.iy > 0.72) {
          r.iy = 0.02;
          r.ix = 0.22 + Math.random() * 0.58;
        }
        const pt = this.bgToScreen(bg, r.ix, r.iy);
        const len = r.len * bg.scale;
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - len * 0.18, pt.y + len);
      }
      ctx.stroke();

      for (const drop of this.glassDrops) {
        drop.iy += drop.speed * dt;
        if (drop.iy > 0.71) {
          drop.iy = 0.05;
          drop.ix = 0.24 + Math.random() * 0.52;
        }
        const pt = this.bgToScreen(bg, drop.ix, drop.iy);
        const dx = pt.x + Math.sin(drop.iy * 22 + drop.wobble) * 2.4 * bg.scale;
        const dy = pt.y;
        const dr = drop.r * bg.scale;
        const a = this.rainBlend;

        setInkStroke(ctx, dr * 0.42, `rgba(240, 248, 252, ${a * 0.36})`);
        ctx.beginPath();
        ctx.moveTo(dx, dy - dr * 6.5);
        ctx.quadraticCurveTo(dx - 1.2, dy - dr * 3.2, dx, dy);
        ctx.stroke();

        ctx.fillStyle = `rgba(222, 240, 248, ${a * 0.52})`;
        ctx.beginPath();
        ctx.ellipse(dx, dy, dr * 0.85, dr * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
        setInkStroke(ctx, 0.95, `rgba(92, 114, 132, ${a * 0.45})`);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawSunbeamsAndDust(
    ctx: CanvasRenderingContext2D,
    bg: BgRect,
    grade: AtmosphereGrade,
    weather: WeatherMode,
    dt: number,
  ): void {
    const beamVis =
      grade.sunbeamAlpha *
      (1 - this.rainBlend * 0.92) *
      (weather === 'sunny' ? 1.0 : 0.6);

    if (beamVis > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const beams = [
        { x1: 0.28, w1: 0.14, x2: 0.18, w2: 0.24, mult: 1.0 },
        { x1: 0.54, w1: 0.14, x2: 0.42, w2: 0.22, mult: 0.75 },
      ];
      for (const b of beams) {
        const g = ctx.createLinearGradient(
          bg.x + b.x1 * bg.w,
          bg.y + 0.05 * bg.h,
          bg.x + b.x2 * bg.w,
          bg.y + 0.9 * bg.h,
        );
        g.addColorStop(0, hexAlpha(grade.sunbeamColor, beamVis * b.mult));
        g.addColorStop(0.75, hexAlpha(grade.sunbeamColor, beamVis * 0.42 * b.mult));
        g.addColorStop(1, hexAlpha(grade.sunbeamColor, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(bg.x + b.x1 * bg.w, bg.y + 0.04 * bg.h);
        ctx.lineTo(bg.x + (b.x1 + b.w1) * bg.w, bg.y + 0.04 * bg.h);
        ctx.lineTo(bg.x + (b.x2 + b.w2) * bg.w, bg.y + 0.92 * bg.h);
        ctx.lineTo(bg.x + b.x2 * bg.w, bg.y + 0.92 * bg.h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    const moteAlpha = Math.max(0.18, (1 - this.rainBlend) * (1 - grade.nightMix * 0.65));
    for (const d of this.dust) {
      d.iy -= d.speedY * dt;
      if (d.iy < 0.06) {
        d.iy = 0.82;
        d.ix = 0.2 + Math.random() * 0.56;
      }
      const pt = this.bgToScreen(bg, d.ix, d.iy);
      const dx = pt.x + Math.sin(this.time * 0.8 + d.phase) * 14 * bg.scale;
      const pulse = 0.45 + 0.55 * Math.sin(this.time * 1.85 + d.phase);
      ctx.fillStyle = hexAlpha('#fff7d4', moteAlpha * pulse * 0.65);
      ctx.beginPath();
      ctx.arc(dx, pt.y, d.r * bg.scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawGardenSlots(
    ctx: CanvasRenderingContext2D,
    store: GardenStore,
    bg: BgRect,
    grade: AtmosphereGrade,
    unitScale: number,
    windStrength: number,
  ): void {
    // True painter's depth order: hanging -> raised round oak stools -> front wooden sill!
    const order = ['hanging', 'stand', 'sill'] as const;
    const stoolImg = getWoodStoolImage();
    const macrameImg = getMacrameCradleImage();
    const macrameFrontImg = getMacrameFrontImage();

    for (const kind of order) {
      for (let idx = 0; idx < SLOTS.length; idx++) {
        const slot = SLOTS[idx];
        if (slot.kind !== kind) continue;
        const unlocked = store.state.unlockedSlotIds.includes(slot.id);
        if (!unlocked) continue;

        const placement = store.state.placements[slot.id];
        const baseScale = slot.scale * unitScale;
        const anchor = this.bgToScreen(bg, slot.nx, slot.ny);
        const isHovered = this.hoveredSlotId === slot.id;

        if (slot.kind === 'hanging') {
          const swing = Math.sin(this.time * 1.05 + idx * 1.7) * 0.025 * windStrength;
          const macW = 132 * baseScale;
          const macH = macW * MACRAME_ASPECT;
          const macTopY = 7 * unitScale;
          const potBottomY = macTopY + macH * 0.785;

          const toWorld = (lx: number, ly: number) => ({
            x: anchor.x + lx * Math.cos(swing) - ly * Math.sin(swing),
            y: anchor.y + lx * Math.sin(swing) + ly * Math.cos(swing),
          });

          if (placement) {
            const pot = POT_MAP[placement.potId];
            const plant = PLANT_MAP[placement.plantId];
            if (pot && plant) {
              const metrics = getPotMetrics(pot, baseScale);
              const rimY = potBottomY + metrics.soilY;
              let bounds = {
                topY: -100 * baseScale,
                crownCenterY: -50 * baseScale,
                canopyHalfW: 50 * baseScale,
                careLocalX: 20 * baseScale,
                careLocalY: -50 * baseScale,
              };

              const halfW = Math.max(macW * 0.85, 136 * baseScale);
              const boxTop = anchor.y - 16 * unitScale;
              const boxH = macTopY + macH + 92 * baseScale;

              this.drawHarmonizedUnit(
                ctx,
                anchor.x - halfW,
                boxTop,
                halfW * 2,
                boxH,
                grade,
                (uCtx) => {
                  uCtx.save();
                  uCtx.translate(anchor.x, anchor.y);

                  // Riveted warm-wood bracket & antique brass hook anchored directly onto top window beam
                  uCtx.fillStyle = '#9d6c44';
                  uCtx.beginPath();
                  uCtx.roundRect(-9 * unitScale, -5 * unitScale, 18 * unitScale, 6.5 * unitScale, 2.5 * unitScale);
                  uCtx.fill();
                  setInkStroke(uCtx, 1.45 * unitScale, INK_DARK);
                  uCtx.stroke();

                  uCtx.fillStyle = '#d8b062';
                  uCtx.beginPath();
                  uCtx.arc(0, 3.5 * unitScale, 4.6 * unitScale, 0, Math.PI * 2);
                  uCtx.fill();
                  setInkStroke(uCtx, 1.5 * unitScale, INK_DARK);
                  uCtx.stroke();

                  // Short matching warm-hemp tie loop connecting brass hook into top wooden ring
                  uCtx.rotate(swing);
                  setInkStroke(uCtx, 3.6 * unitScale, INK_DARK);
                  uCtx.beginPath();
                  uCtx.moveTo(0, 4 * unitScale);
                  uCtx.lineTo(0, macTopY + macH * 0.045);
                  uCtx.stroke();
                  setInkStroke(uCtx, 1.9 * unitScale, '#dfd0b4');
                  uCtx.beginPath();
                  uCtx.moveTo(0, 4 * unitScale);
                  uCtx.lineTo(0, macTopY + macH * 0.045);
                  uCtx.stroke();

                  // 1. Back macramé cradle layer (top wooden ring, braided ropes, beads, back lattice, base pad, tassel)
                  if (isImageReady(macrameImg)) {
                    uCtx.imageSmoothingEnabled = true;
                    uCtx.imageSmoothingQuality = 'high';
                    uCtx.drawImage(macrameImg, -macW * 0.5, macTopY, macW, macH);
                  }

                  // 2. Soft seated contact shadow inside woven base pad
                  uCtx.fillStyle = 'rgba(66, 44, 28, 0.24)';
                  uCtx.beginPath();
                  uCtx.ellipse(0, potBottomY - 2 * baseScale, metrics.width * 0.38, 7 * baseScale, 0, 0, Math.PI * 2);
                  uCtx.fill();

                  // 3. Complete empty pot nestled inside the macramé basket
                  drawPot(uCtx, pot, 0, potBottomY, {
                    scale: baseScale,
                    moisture: placement.moisture,
                    nightMix: grade.nightMix,
                    drawShadow: false,
                    hovered: isHovered,
                  });

                  // 4. Plant + front lip + front macramé diamond lattice layering
                  if (plant.trailing) {
                    if (isImageReady(macrameFrontImg)) {
                      uCtx.drawImage(macrameFrontImg, -macW * 0.5, macTopY, macW, macH);
                    }
                    bounds = drawPlant(uCtx, plant, 0, rimY, {
                      scale: baseScale,
                      growthProgress: placement.growthProgress,
                      time: this.time,
                      phase: idx * 1.9,
                      windStrength,
                      nightMix: grade.nightMix,
                      potRimHalfW: metrics.rimHalfW,
                      waterSparkle: placement.waterSparkle,
                      bounce: placement.bounceAnim,
                    });
                  } else {
                    bounds = drawPlant(uCtx, plant, 0, rimY, {
                      scale: baseScale,
                      growthProgress: placement.growthProgress,
                      time: this.time,
                      phase: idx * 1.9,
                      windStrength,
                      nightMix: grade.nightMix,
                      potRimHalfW: metrics.rimHalfW,
                      waterSparkle: placement.waterSparkle,
                      bounce: placement.bounceAnim,
                    });
                    drawPotFrontLip(uCtx, pot, 0, potBottomY, baseScale);
                    if (isImageReady(macrameFrontImg)) {
                      uCtx.drawImage(macrameFrontImg, -macW * 0.5, macTopY, macW, macH);
                    }
                  }

                  uCtx.restore();
                },
              );

              const potCenterW = toWorld(0, potBottomY - 46 * baseScale);
              const dewAnchorW = toWorld(
                bounds.canopyHalfW * 0.76 + 14 * baseScale,
                rimY + bounds.crownCenterY - 8 * baseScale,
              );
              const careAnchorW = toWorld(-bounds.canopyHalfW * 0.45, rimY + bounds.careLocalY);

              this.hitRegions.push({
                target: { type: 'slot', slotId: slot.id, x: potCenterW.x, y: potCenterW.y },
                priority: 1,
                x: potCenterW.x,
                y: potCenterW.y,
                rx: 58 * baseScale,
                ry: 82 * baseScale,
              });

              this.overlayAnchors.push({
                slotId: slot.id,
                dewX: clamp(dewAnchorW.x, 36, this.width - 36),
                dewY: clamp(dewAnchorW.y, 78, this.height - 96),
                dewAmount: Math.floor(placement.dewStored),
                careKind: placement.careEvent,
                careX: clamp(careAnchorW.x, 36, this.width - 36),
                careY: clamp(careAnchorW.y, 78, this.height - 96),
                phase: idx * 1.9,
                scale: baseScale,
              });
            }
          } else if (!this.zenMode) {
            // Empty hanging slot shows the charming real watercolor macramé cradle waiting for a pot!
            const halfW = macW * 0.72;
            const boxTop = anchor.y - 14 * unitScale;
            const boxH = macTopY + macH + 24 * baseScale;
            this.drawHarmonizedUnit(ctx, anchor.x - halfW, boxTop, halfW * 2, boxH, grade, (uCtx) => {
              uCtx.save();
              uCtx.translate(anchor.x, anchor.y);

              uCtx.fillStyle = '#9d6c44';
              uCtx.beginPath();
              uCtx.roundRect(-9 * unitScale, -5 * unitScale, 18 * unitScale, 6.5 * unitScale, 2.5 * unitScale);
              uCtx.fill();
              setInkStroke(uCtx, 1.45 * unitScale, INK_DARK);
              uCtx.stroke();

              uCtx.fillStyle = '#d8b062';
              uCtx.beginPath();
              uCtx.arc(0, 3.5 * unitScale, 4.6 * unitScale, 0, Math.PI * 2);
              uCtx.fill();
              setInkStroke(uCtx, 1.5 * unitScale, INK_DARK);
              uCtx.stroke();

              uCtx.rotate(swing);
              uCtx.globalAlpha = isHovered ? 0.96 : 0.76;
              if (isImageReady(macrameImg)) {
                uCtx.imageSmoothingEnabled = true;
                uCtx.imageSmoothingQuality = 'high';
                uCtx.drawImage(macrameImg, -macW * 0.5, macTopY, macW, macH);
              }
              uCtx.restore();
            });

            const emptyBadgeW = toWorld(0, potBottomY - 34 * baseScale);
            ctx.save();
            ctx.translate(emptyBadgeW.x, emptyBadgeW.y);
            ctx.fillStyle = isHovered ? '#fbf2dc' : 'rgba(246, 239, 224, 0.84)';
            ctx.beginPath();
            ctx.arc(0, 0, 15 * unitScale, 0, Math.PI * 2);
            ctx.fill();
            setInkStroke(ctx, 1.7 * unitScale, INK_DARK);
            ctx.stroke();
            setInkStroke(ctx, 2.0 * unitScale, INK_DARK);
            ctx.beginPath();
            ctx.moveTo(-5.5 * unitScale, 0);
            ctx.lineTo(5.5 * unitScale, 0);
            ctx.moveTo(0, -5.5 * unitScale);
            ctx.lineTo(0, 5.5 * unitScale);
            ctx.stroke();
            ctx.restore();

            this.hitRegions.push({
              target: { type: 'slot', slotId: slot.id, x: emptyBadgeW.x, y: emptyBadgeW.y },
              priority: 1,
              x: emptyBadgeW.x,
              y: emptyBadgeW.y,
              rx: 42 * unitScale,
              ry: 52 * unitScale,
            });
          }
          continue;
        }

        // Raised watercolor round oak tripod stools (`stand`) & front wooden windowsill (`sill`)
        const isStand = slot.kind === 'stand';
        const stoolW = isStand ? 136 * baseScale : 0;
        const stoolH = isStand ? stoolW * STOOL_ASPECT : 0;
        // Circular oak tabletop center sits cleanly at 15.6% from top of wood-stool.png
        const stoolTopY = anchor.y - stoolH * 0.156;
        const stoolFootY = stoolTopY + stoolH * 0.975;

        // Grounded warm cast shadow directly on the painted oak windowsill BEFORE harmonized blit!
        if (isStand) {
          ctx.save();
          const shRx = stoolW * 0.52;
          const shRy = 9.5 * baseScale;
          const shGrad = ctx.createRadialGradient(
            anchor.x + 3 * baseScale,
            stoolFootY,
            shRx * 0.15,
            anchor.x + 3 * baseScale,
            stoolFootY,
            shRx,
          );
          shGrad.addColorStop(0, 'rgba(68, 45, 28, 0.32)');
          shGrad.addColorStop(0.65, WARM_GROUND_SHADOW);
          shGrad.addColorStop(1, 'rgba(68, 45, 28, 0)');
          ctx.fillStyle = shGrad;
          ctx.beginPath();
          ctx.ellipse(anchor.x + 3 * baseScale, stoolFootY, shRx, shRy, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (placement) {
          const pot = POT_MAP[placement.potId];
          if (pot) {
            const metrics = getPotMetrics(pot, baseScale);
            ctx.save();
            const shadowRx = metrics.width * 0.44;
            const shadowRy = Math.max(7, metrics.width * 0.115);
            const shGrad = ctx.createRadialGradient(
              anchor.x + 3.5 * baseScale,
              anchor.y - 1 * baseScale,
              shadowRx * 0.16,
              anchor.x + 3.5 * baseScale,
              anchor.y - 1 * baseScale,
              shadowRx,
            );
            shGrad.addColorStop(0, 'rgba(68, 45, 28, 0.34)');
            shGrad.addColorStop(0.66, WARM_GROUND_SHADOW);
            shGrad.addColorStop(1, 'rgba(68, 45, 28, 0)');
            ctx.fillStyle = shGrad;
            ctx.beginPath();
            ctx.ellipse(anchor.x + 3.5 * baseScale, anchor.y - 1 * baseScale, shadowRx, shadowRy, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        if (placement) {
          const pot = POT_MAP[placement.potId];
          const plant = PLANT_MAP[placement.plantId];
          if (!pot || !plant) continue;

          const metrics = getPotMetrics(pot, baseScale);
          const soilScreenY = anchor.y + metrics.soilY;
          let bounds = {
            topY: -100 * baseScale,
            crownCenterY: -50 * baseScale,
            canopyHalfW: 50 * baseScale,
            careLocalX: 20 * baseScale,
            careLocalY: -50 * baseScale,
          };

          const halfW = 136 * baseScale;
          const topPad = 318 * baseScale;
          const botPad = isStand ? Math.max(stoolH * 0.88, 96 * baseScale) : 92 * baseScale;

          this.drawHarmonizedUnit(
            ctx,
            anchor.x - halfW,
            anchor.y - topPad,
            halfW * 2,
            topPad + botPad,
            grade,
            (uCtx) => {
              // 1. Round oak tripod stool underneath elevated stand slots
              if (isStand && isImageReady(stoolImg)) {
                uCtx.imageSmoothingEnabled = true;
                uCtx.imageSmoothingQuality = 'high';
                uCtx.drawImage(stoolImg, anchor.x - stoolW * 0.5, stoolTopY, stoolW, stoolH);

                // Soft seated pot contact shadow right on the circular oak tabletop!
                const tRx = metrics.width * 0.41;
                const tRy = Math.max(6, metrics.width * 0.11);
                uCtx.fillStyle = 'rgba(72, 46, 26, 0.28)';
                uCtx.beginPath();
                uCtx.ellipse(anchor.x + 2 * baseScale, anchor.y - 1 * baseScale, tRx, tRy, 0, 0, Math.PI * 2);
                uCtx.fill();
              }

              // 2. Empty pot seated squarely on oak tabletop or windowsill
              drawPot(uCtx, pot, anchor.x, anchor.y, {
                scale: baseScale,
                moisture: placement.moisture,
                nightMix: grade.nightMix,
                drawShadow: false,
                hovered: isHovered,
              });

              // 3. Standalone plant anchored in pot soil
              bounds = drawPlant(uCtx, plant, anchor.x, soilScreenY, {
                scale: baseScale,
                growthProgress: placement.growthProgress,
                time: this.time,
                phase: idx * 1.43,
                windStrength,
                nightMix: grade.nightMix,
                potRimHalfW: metrics.rimHalfW,
                waterSparkle: placement.waterSparkle,
                bounce: placement.bounceAnim,
              });

              // 4. Natural front-lip occlusion for upright plants
              if (!plant.trailing) {
                drawPotFrontLip(uCtx, pot, anchor.x, anchor.y, baseScale);
              }
            },
          );

          // Cute thirsty water droplet cue beside pot when moisture < 72%
          if (!this.zenMode && placement.moisture < 0.72) {
            const bob = Math.sin(this.time * 3.2 + idx) * 2.5 * baseScale;
            ctx.save();
            ctx.translate(anchor.x + metrics.width * 0.44, anchor.y - 22 * baseScale + bob);
            ctx.fillStyle = '#9ecde2';
            ctx.beginPath();
            ctx.moveTo(0, -8.5 * baseScale);
            ctx.bezierCurveTo(6 * baseScale, 0, 6 * baseScale, 6 * baseScale, 0, 7 * baseScale);
            ctx.bezierCurveTo(-6 * baseScale, 6 * baseScale, -6 * baseScale, 0, 0, -8.5 * baseScale);
            ctx.closePath();
            ctx.fill();
            setInkStroke(ctx, 1.45 * baseScale, INK_DARK);
            ctx.stroke();
            ctx.restore();
          }

          this.hitRegions.push({
            target: { type: 'slot', slotId: slot.id, x: anchor.x, y: anchor.y - 62 * baseScale },
            priority: 1,
            x: anchor.x,
            y: anchor.y - 66 * baseScale,
            rx: 54 * baseScale,
            ry: 88 * baseScale,
          });

          const rawDewX = anchor.x + Math.min(bounds.canopyHalfW * 0.62, 36 * baseScale);
          const rawDewY = soilScreenY + bounds.topY - 6 * baseScale;
          const rawCareX = anchor.x + bounds.careLocalX;
          const rawCareY = soilScreenY + bounds.careLocalY;

          this.overlayAnchors.push({
            slotId: slot.id,
            dewX: clamp(rawDewX, 36, this.width - 36),
            dewY: clamp(rawDewY, 78, this.height - 96),
            dewAmount: Math.floor(placement.dewStored),
            careKind: placement.careEvent,
            careX: clamp(rawCareX, 36, this.width - 36),
            careY: clamp(rawCareY, 78, this.height - 96),
            phase: idx * 1.43,
            scale: baseScale,
          });
        } else if (!this.zenMode) {
          // Empty stand still renders the real watercolor round oak stool waiting for a pot!
          if (isStand && isImageReady(stoolImg)) {
            this.drawHarmonizedUnit(
              ctx,
              anchor.x - stoolW * 0.6,
              stoolTopY - 8,
              stoolW * 1.2,
              stoolH + 16,
              grade,
              (uCtx) => {
                uCtx.imageSmoothingEnabled = true;
                uCtx.imageSmoothingQuality = 'high';
                uCtx.drawImage(stoolImg, anchor.x - stoolW * 0.5, stoolTopY, stoolW, stoolH);
              },
            );
          }

          ctx.save();
          ctx.translate(anchor.x, anchor.y - 4 * baseScale);
          ctx.fillStyle = isHovered ? 'rgba(248, 238, 212, 0.88)' : 'rgba(244, 232, 206, 0.64)';
          ctx.beginPath();
          ctx.ellipse(0, 0, 34 * baseScale, 10 * baseScale, 0, 0, Math.PI * 2);
          ctx.fill();
          setInkStroke(ctx, 1.65 * baseScale, isHovered ? INK_DARK : hexAlpha(INK_MID, 0.68));
          ctx.setLineDash([4.5 * baseScale, 3.2 * baseScale]);
          ctx.stroke();
          ctx.setLineDash([]);

          if (isHovered) {
            setInkStroke(ctx, 2.2 * baseScale, INK_DARK);
            ctx.beginPath();
            ctx.moveTo(-6 * baseScale, -16 * baseScale);
            ctx.lineTo(6 * baseScale, -16 * baseScale);
            ctx.moveTo(0, -22 * baseScale);
            ctx.lineTo(0, -10 * baseScale);
            ctx.stroke();
          }
          ctx.restore();

          this.hitRegions.push({
            target: { type: 'slot', slotId: slot.id, x: anchor.x, y: anchor.y - 10 * baseScale },
            priority: 1,
            x: anchor.x,
            y: anchor.y - 10 * baseScale,
            rx: 42 * baseScale,
            ry: 26 * baseScale,
          });
        }
      }
    }
  }

  /** Cozy living ecology: pastel golden butterflies on sunny blooming sills & warm night fireflies! */
  private drawButterfliesAndFireflies(
    ctx: CanvasRenderingContext2D,
    store: GardenStore,
    bg: BgRect,
    grade: AtmosphereGrade,
    weather: WeatherMode,
    scale: number,
  ): void {
    // 1. Hand-inked pastel butterflies lazily fluttering among blooms in sunny / breezy daytime
    if (store.getFullBloomCount() >= 2 && weather !== 'rain' && grade.nightMix < 0.45) {
      const vis = (1 - grade.nightMix * 2) * (1 - this.rainBlend);
      if (vis > 0.05) {
        for (const bf of this.butterflies) {
          const t = this.time * 0.48 + bf.phase;
          const ix = bf.baseIx + Math.sin(t) * bf.rangeX + Math.cos(t * 0.6) * 0.04;
          const iy = bf.baseIy + Math.sin(t * 1.7) * bf.rangeY;
          const pos = this.bgToScreen(bg, ix, iy);
          const dir = Math.cos(t) >= 0 ? 1 : -1;
          const flap = 0.28 + 0.72 * Math.abs(Math.sin(this.time * 9.5 + bf.phase));

          ctx.save();
          ctx.globalAlpha = clamp(vis, 0, 0.94);
          ctx.translate(pos.x, pos.y);
          ctx.scale(dir * scale, scale);
          ctx.rotate(Math.sin(t * 1.4) * 0.2);

          // Upper & lower hand-inked wings
          ctx.fillStyle = bf.wingColor;
          setInkStroke(ctx, 1.2, INK_DARK);
          ctx.beginPath();
          ctx.ellipse(-4 * flap, -3.5, 6.2 * flap, 4.4, -0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.ellipse(4 * flap, -3.5, 6.2 * flap, 4.4, 0.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.ellipse(-3 * flap, 3, 4.2 * flap, 3.0, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.ellipse(3 * flap, 3, 4.2 * flap, 3.0, -0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Tiny sepia body
          ctx.fillStyle = INK_DARK;
          ctx.beginPath();
          ctx.ellipse(0, 0, 1.2, 4.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    // 2. Soft breathing night fireflies drifting around window garden after dusk
    if (grade.nightMix > 0.35) {
      const fVis = clamp((grade.nightMix - 0.35) / 0.55, 0, 1);
      ctx.save();
      for (const ff of this.fireflies) {
        const base = this.bgToScreen(bg, ff.ix, ff.iy);
        const fx = base.x + Math.sin(this.time * ff.speed + ff.phase) * ff.driftR * scale;
        const fy = base.y + Math.cos(this.time * ff.speed * 0.8 + ff.phase * 1.3) * ff.driftR * 0.65 * scale;
        const glowPulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(this.time * 2.4 + ff.phase));
        const a = fVis * glowPulse;

        const g = ctx.createRadialGradient(fx, fy, 1, fx, fy, 11 * scale);
        g.addColorStop(0, `rgba(255, 246, 172, ${a * 0.88})`);
        g.addColorStop(0.45, `rgba(232, 238, 146, ${a * 0.32})`);
        g.addColorStop(1, 'rgba(232, 238, 146, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fx, fy, 11 * scale, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 253, 224, ${a})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.0 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawKittenInteractionLayer(
    ctx: CanvasRenderingContext2D,
    bg: BgRect,
    scale: number,
  ): void {
    const catCenter = this.bgToScreen(bg, 0.785, 0.755);
    const catHead = this.bgToScreen(bg, 0.74, 0.64);

    if (this.hoveredCat) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 248, 222, 0.85)';
      ctx.lineWidth = 2.4 * scale;
      ctx.setLineDash([6 * scale, 5 * scale]);
      ctx.beginPath();
      ctx.ellipse(catCenter.x, catCenter.y + 4 * scale, 118 * bg.scale, 66 * bg.scale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.catHappyTimer > 0 && this.catQuote) {
      const popAlpha = Math.min(1, this.catHappyTimer / 0.65);
      const lift = Math.sin((3.4 - this.catHappyTimer) * 2.2) * 3 * scale;
      const bx = clamp(catHead.x + 12 * scale, 110, this.width - 115);
      const by = catHead.y - 34 * scale + lift;

      // Cozy cream hand-inked speech bubble for kitten quotes!
      ctx.save();
      ctx.globalAlpha = popAlpha;
      ctx.font = `600 ${Math.round(13 * scale)}px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`;
      const textW = ctx.measureText(this.catQuote).width;
      const padX = 12 * scale;
      const bw = textW + padX * 2;
      const bh = 28 * scale;

      ctx.fillStyle = '#fbf6ea';
      ctx.beginPath();
      ctx.roundRect(bx - bw * 0.5, by - bh * 0.5, bw, bh, 12 * scale);
      ctx.fill();
      setInkStroke(ctx, 1.8 * scale, INK_DARK);
      ctx.stroke();

      // Tiny tail pointer toward kitten head
      ctx.fillStyle = '#fbf6ea';
      ctx.beginPath();
      ctx.moveTo(bx - 10 * scale, by + bh * 0.5 - 1);
      ctx.lineTo(bx - 16 * scale, by + bh * 0.5 + 8 * scale);
      ctx.lineTo(bx - 1 * scale, by + bh * 0.5 - 1);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bx - 10 * scale, by + bh * 0.5);
      ctx.lineTo(bx - 16 * scale, by + bh * 0.5 + 8 * scale);
      ctx.lineTo(bx - 1 * scale, by + bh * 0.5);
      ctx.stroke();

      ctx.fillStyle = INK_DARK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.catQuote, bx, by + 0.5);
      ctx.restore();
    } else {
      const zCycle = (this.time * 0.36) % 1;
      const zx = catHead.x - (16 + zCycle * 14) * scale;
      const zy = catHead.y - (8 + zCycle * 24) * scale;
      const zAlpha = Math.sin(zCycle * Math.PI) * 0.82;
      drawComicPopText(ctx, 'z', zx, zy, 13 * scale, zAlpha, '#fffaf0', INK_MID);
    }

    this.hitRegions.push({
      target: { type: 'cat', x: catCenter.x, y: catCenter.y - 20 * scale },
      priority: 2,
      x: catCenter.x,
      y: catCenter.y,
      rx: 130 * bg.scale,
      ry: 84 * bg.scale,
    });
  }

  private drawTimeAndLampLighting(
    ctx: CanvasRenderingContext2D,
    bg: BgRect,
    grade: AtmosphereGrade,
  ): void {
    if (grade.multiplyAlpha > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = hexAlpha(grade.multiplyColor, grade.multiplyAlpha);
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }

    if (grade.lampMix > 0.04) {
      const bulb = this.bgToScreen(bg, 0.072, 0.305);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const wideR = 460 * bg.scale;
      const wideGlow = ctx.createRadialGradient(
        bulb.x,
        bulb.y + 18 * bg.scale,
        10,
        bulb.x + 48 * bg.scale,
        bulb.y + 70 * bg.scale,
        wideR,
      );
      wideGlow.addColorStop(0, `rgba(255, 224, 146, ${grade.lampMix * 0.56})`);
      wideGlow.addColorStop(0.32, `rgba(255, 198, 112, ${grade.lampMix * 0.28})`);
      wideGlow.addColorStop(0.68, `rgba(244, 174, 92, ${grade.lampMix * 0.1})`);
      wideGlow.addColorStop(1, 'rgba(240, 165, 86, 0)');
      ctx.fillStyle = wideGlow;
      ctx.fillRect(0, 0, this.width, this.height);

      const innerR = 72 * bg.scale;
      const innerGlow = ctx.createRadialGradient(bulb.x, bulb.y, 4, bulb.x, bulb.y + 6 * bg.scale, innerR);
      innerGlow.addColorStop(0, `rgba(255, 248, 206, ${grade.lampMix * 0.82})`);
      innerGlow.addColorStop(0.48, `rgba(255, 218, 134, ${grade.lampMix * 0.36})`);
      innerGlow.addColorStop(1, 'rgba(255, 204, 116, 0)');
      ctx.fillStyle = innerGlow;
      ctx.beginPath();
      ctx.arc(bulb.x, bulb.y + 6 * bg.scale, innerR, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  /**
   * Renders Care Visitors (ladybug/dust) and Dew Pearls at exact canopy-clamped coordinates,
   * registering high-priority hit regions (dew=4, care=3) with generous 28px+ click targets!
   */
  private drawCareAndDewOverlays(
    ctx: CanvasRenderingContext2D,
    unitScale: number,
  ): void {
    if (this.zenMode) return;

    for (const anchor of this.overlayAnchors) {
      // 1. Care visitor (ladybug / dust puff)
      if (anchor.careKind) {
        drawCareVisitorBadge(
          ctx,
          anchor.careKind,
          anchor.careX,
          anchor.careY,
          anchor.scale,
          this.time,
          anchor.phase,
        );
        const careHitR = Math.max(28, 28 * anchor.scale);
        this.hitRegions.push({
          target: { type: 'care', slotId: anchor.slotId, x: anchor.careX, y: anchor.careY },
          priority: 3,
          x: anchor.careX,
          y: anchor.careY,
          rx: careHitR,
          ry: careHitR,
        });
      }

      // 2. Floating golden dew pearl
      if (anchor.dewAmount > 0) {
        const bob = Math.sin(this.time * 2.3 + anchor.phase) * 4.0 * unitScale;
        const bx = anchor.dewX + Math.sin(this.time * 1.1 + anchor.phase) * 2.4 * unitScale;
        const by = clamp(anchor.dewY + bob, 76, this.height - 96);
        const r = 15.0 * unitScale;

        ctx.save();
        ctx.translate(bx, by);

        ctx.fillStyle = 'rgba(255, 246, 204, 0.5)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.26, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f8e497';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.clip();
        ctx.fillStyle = 'rgba(218, 166, 68, 0.34)';
        ctx.beginPath();
        ctx.arc(r * 0.35, r * 0.32, r * 0.96, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        setInkStroke(ctx, 1.8 * unitScale, INK_DARK);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#fffdf4';
        ctx.beginPath();
        ctx.arc(-r * 0.36, -r * 0.36, r * 0.17, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = INK_DARK;
        ctx.font = `700 ${Math.round(11.5 * unitScale)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`+${anchor.dewAmount}`, 0, 1);
        ctx.restore();

        const dewHitR = Math.max(26, r * 1.65);
        this.hitRegions.push({
          target: { type: 'dew', slotId: anchor.slotId, x: bx, y: by },
          priority: 4,
          x: bx,
          y: by,
          rx: dewHitR,
          ry: dewHitR,
        });
      }
    }
  }

  private drawHeartsAndFeedback(
    ctx: CanvasRenderingContext2D,
    store: GardenStore,
  ): void {
    for (const hp of this.hearts) {
      const alpha = Math.max(0, 1 - hp.life / hp.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(hp.x, hp.y);
      const s = hp.size * (0.85 + 0.28 * (hp.life / hp.maxLife));
      if (hp.kind === 'petal') {
        ctx.rotate(hp.life * 2.4);
        ctx.fillStyle = '#f6c8d3';
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 0.82, s * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        setInkStroke(ctx, 1.25, INK_DARK);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ee9ca8';
        ctx.beginPath();
        ctx.moveTo(0, s * 0.3);
        ctx.bezierCurveTo(-s * 0.9, -s * 0.4, -s * 0.5, -s * 1.1, 0, -s * 0.45);
        ctx.bezierCurveTo(s * 0.5, -s * 1.1, s * 0.9, -s * 0.4, 0, s * 0.3);
        ctx.closePath();
        ctx.fill();
        setInkStroke(ctx, 1.3, INK_DARK);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const fb of store.feedbacks) {
      const progress = fb.life / fb.maxLife;
      const alpha = progress < 0.18 ? progress / 0.18 : Math.max(0, 1 - (progress - 0.18) / 0.82);
      const y = fb.y - progress * 38;
      drawComicPopText(ctx, fb.text, fb.x, y, 14.5, alpha, fb.color, INK_DARK);
    }
  }
}
