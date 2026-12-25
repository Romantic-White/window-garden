import { PLANT_MAP } from '../data/plants';
import { POT_MAP } from '../data/pots';
import { SLOTS } from '../data/slots';
import type { GardenStore } from '../sim/garden';
import type { TimePeriod, WeatherMode } from '../types';
import { clamp, hexAlpha, lerp, lerpColor, seededRand } from './colorUtils';
import {
  CEL_SHADOW,
  drawComicPopText,
  drawInkLine,
  drawPaperGrainOverlay,
  INK_DARK,
  INK_MID,
  INK_SOFT,
  setInkStroke,
  traceInkRect,
  WARM_GROUND_SHADOW,
} from './inkStyle';
import { drawPlant } from './plantRenderer';
import { drawPot, getPotMetrics } from './potRenderer';

interface SkyPalette {
  skyTop: string;
  skyMid: string;
  skyLow: string;
  skyHorizon: string;
  cloudLit: string;
  cloudShade: string;
  hillFar: string;
  hillMid: string;
  hillNear: string;
  pineBack: string;
  pineFront: string;
  wallTop: string;
  wallBot: string;
  woodLit: string;
  woodMid: string;
  woodDark: string;
  curtain: string;
  curtainShade: string;
  sunbeam: string;
  sunColor: string;
  sunAlpha: number;
  nightMix: number;
  lampMix: number;
}

/** Gentle, slightly dusty storybook watercolor palettes inspired by Cats & Soup and Tabikaeru */
const PALETTES: Record<TimePeriod, SkyPalette> = {
  dawn: {
    skyTop: '#b7c2d9',
    skyMid: '#dbc8d4',
    skyLow: '#f0d4c2',
    skyHorizon: '#f8e9cb',
    cloudLit: '#fdf8ec',
    cloudShade: '#e3cfc7',
    hillFar: '#b8c39b',
    hillMid: '#9eb877',
    hillNear: '#85a75f',
    pineBack: '#749454',
    pineFront: '#5f7e43',
    wallTop: '#f5ede0',
    wallBot: '#e8dbc6',
    woodLit: '#d8ab79',
    woodMid: '#c49160',
    woodDark: '#9e6d43',
    curtain: '#faf3e4',
    curtainShade: '#e6d8be',
    sunbeam: '#fde4b4',
    sunColor: '#f8df9c',
    sunAlpha: 0.92,
    nightMix: 0.06,
    lampMix: 0.14,
  },
  afternoon: {
    skyTop: '#bfd9e0',
    skyMid: '#d8e7e6',
    skyLow: '#edf0de',
    skyHorizon: '#f8f2d8',
    cloudLit: '#fcf9ef',
    cloudShade: '#dce2d5',
    hillFar: '#b6cd92',
    hillMid: '#9ec072',
    hillNear: '#8bb05d',
    pineBack: '#769a50',
    pineFront: '#628442',
    wallTop: '#f6efe0',
    wallBot: '#eae0c8',
    woodLit: '#dca974',
    woodMid: '#c8925d',
    woodDark: '#a26f42',
    curtain: '#fbf6e9',
    curtainShade: '#e8dcc3',
    sunbeam: '#fdedbe',
    sunColor: '#fae59e',
    sunAlpha: 0.95,
    nightMix: 0,
    lampMix: 0,
  },
  dusk: {
    skyTop: '#787196',
    skyMid: '#b58994',
    skyLow: '#e3a58c',
    skyHorizon: '#f5cf9c',
    cloudLit: '#fae2c0',
    cloudShade: '#c6928f',
    hillFar: '#93858a',
    hillMid: '#7d876a',
    hillNear: '#657554',
    pineBack: '#55674b',
    pineFront: '#46573f',
    wallTop: '#e8d7c3',
    wallBot: '#d4bca4',
    woodLit: '#c99162',
    woodMid: '#b1794d',
    woodDark: '#875735',
    curtain: '#f4e3cc',
    curtainShade: '#d9c0a5',
    sunbeam: '#f8c38a',
    sunColor: '#f7c57c',
    sunAlpha: 0.92,
    nightMix: 0.3,
    lampMix: 0.62,
  },
  night: {
    skyTop: '#313d5d',
    skyMid: '#405073',
    skyLow: '#53658a',
    skyHorizon: '#6b7c9c',
    cloudLit: '#8192b0',
    cloudShade: '#546484',
    hillFar: '#516278',
    hillMid: '#455966',
    hillNear: '#3b4f52',
    pineBack: '#354848',
    pineFront: '#2b3c3c',
    wallTop: '#5b525f',
    wallBot: '#4a424e',
    woodLit: '#9a7456',
    woodMid: '#7f5b41',
    woodDark: '#5e412e',
    curtain: '#c2bcc4',
    curtainShade: '#9a939f',
    sunbeam: '#f7da9c',
    sunColor: '#fbf0c8',
    sunAlpha: 0.95,
    nightMix: 0.85,
    lampMix: 1.0,
  },
};

function lerpPalette(a: SkyPalette, b: SkyPalette, t: number): SkyPalette {
  return {
    skyTop: lerpColor(a.skyTop, b.skyTop, t),
    skyMid: lerpColor(a.skyMid, b.skyMid, t),
    skyLow: lerpColor(a.skyLow, b.skyLow, t),
    skyHorizon: lerpColor(a.skyHorizon, b.skyHorizon, t),
    cloudLit: lerpColor(a.cloudLit, b.cloudLit, t),
    cloudShade: lerpColor(a.cloudShade, b.cloudShade, t),
    hillFar: lerpColor(a.hillFar, b.hillFar, t),
    hillMid: lerpColor(a.hillMid, b.hillMid, t),
    hillNear: lerpColor(a.hillNear, b.hillNear, t),
    pineBack: lerpColor(a.pineBack, b.pineBack, t),
    pineFront: lerpColor(a.pineFront, b.pineFront, t),
    wallTop: lerpColor(a.wallTop, b.wallTop, t),
    wallBot: lerpColor(a.wallBot, b.wallBot, t),
    woodLit: lerpColor(a.woodLit, b.woodLit, t),
    woodMid: lerpColor(a.woodMid, b.woodMid, t),
    woodDark: lerpColor(a.woodDark, b.woodDark, t),
    curtain: lerpColor(a.curtain, b.curtain, t),
    curtainShade: lerpColor(a.curtainShade, b.curtainShade, t),
    sunbeam: lerpColor(a.sunbeam, b.sunbeam, t),
    sunColor: lerpColor(a.sunColor, b.sunColor, t),
    sunAlpha: lerp(a.sunAlpha, b.sunAlpha, t),
    nightMix: lerp(a.nightMix, b.nightMix, t),
    lampMix: lerp(a.lampMix, b.lampMix, t),
  };
}

interface CloudItem {
  nx: number;
  ny: number;
  scale: number;
  speed: number;
  puffs: Array<{ dx: number; dy: number; r: number }>;
}

interface DustMote {
  nx: number;
  ny: number;
  r: number;
  speedY: number;
  phase: number;
}

interface RainStreak {
  nx: number;
  ny: number;
  len: number;
  speed: number;
}

interface GlassDrop {
  nx: number;
  ny: number;
  r: number;
  speed: number;
  wobble: number;
}

interface BreezePetal {
  nx: number;
  ny: number;
  r: number;
  speedX: number;
  speedY: number;
  phase: number;
  color: string;
}

interface StarDot {
  nx: number;
  ny: number;
  r: number;
  phase: number;
  fourPoint: boolean;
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

export type SceneHitTarget =
  | { type: 'dew'; slotId: string; x: number; y: number }
  | { type: 'care'; slotId: string; x: number; y: number }
  | { type: 'cat'; x: number; y: number }
  | { type: 'slot'; slotId: string; x: number; y: number };

interface HitRegion {
  target: SceneHitTarget;
  x: number;
  y: number;
  rx: number;
  ry: number;
}

export class SceneRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1280;
  private height = 800;
  private dpr = 1;
  private time = 0;

  private fromPeriod: TimePeriod = 'afternoon';
  private toPeriod: TimePeriod = 'afternoon';
  private periodBlend = 1;
  private rainBlend = 0;

  private clouds: CloudItem[] = [];
  private dust: DustMote[] = [];
  private rainStreaks: RainStreak[] = [];
  private glassDrops: GlassDrop[] = [];
  private petals: BreezePetal[] = [];
  private stars: StarDot[] = [];
  private hearts: HeartParticle[] = [];

  private hitRegions: HitRegion[] = [];
  hoveredSlotId: string | null = null;
  hoveredCat = false;
  zenMode = false;
  wateringMode = false;
  catHappyTimer = 0;

  constructor(canvas: HTMLCanvasElement, initialPeriod: TimePeriod) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize Canvas2D context');
    this.ctx = ctx;
    this.fromPeriod = initialPeriod;
    this.toPeriod = initialPeriod;
    this.initAtmosphereParticles();
    this.resize();
  }

  private initAtmosphereParticles(): void {
    const rand = seededRand(202604);

    for (let i = 0; i < 5; i++) {
      const puffs = [];
      const count = 4 + Math.floor(rand() * 2);
      for (let p = 0; p < count; p++) {
        puffs.push({
          dx: (p - count / 2) * 24 + (rand() - 0.5) * 10,
          dy: (rand() - 0.5) * 10 - (p === Math.floor(count / 2) ? 7 : 0),
          r: 20 + rand() * 16,
        });
      }
      this.clouds.push({
        nx: 0.08 + i * 0.21 + (rand() - 0.5) * 0.06,
        ny: 0.14 + rand() * 0.22,
        scale: 0.72 + rand() * 0.45,
        speed: 0.004 + rand() * 0.0045,
        puffs,
      });
    }

    for (let i = 0; i < 34; i++) {
      this.dust.push({
        nx: 0.14 + rand() * 0.74,
        ny: 0.12 + rand() * 0.66,
        r: 1.4 + rand() * 2.0,
        speedY: 0.0055 + rand() * 0.0095,
        phase: rand() * Math.PI * 2,
      });
    }

    for (let i = 0; i < 78; i++) {
      this.rainStreaks.push({
        nx: rand(),
        ny: rand(),
        len: 14 + rand() * 20,
        speed: 0.52 + rand() * 0.42,
      });
    }

    for (let i = 0; i < 30; i++) {
      this.glassDrops.push({
        nx: 0.12 + rand() * 0.76,
        ny: 0.08 + rand() * 0.6,
        r: 2.0 + rand() * 2.8,
        speed: 0.011 + rand() * 0.03,
        wobble: rand() * Math.PI * 2,
      });
    }

    const petalColors = ['#f5cfd6', '#fbf5e4', '#f8dce2', '#f3e5b3'];
    for (let i = 0; i < 16; i++) {
      this.petals.push({
        nx: rand(),
        ny: 0.08 + rand() * 0.62,
        r: 2.8 + rand() * 2.6,
        speedX: 0.032 + rand() * 0.04,
        speedY: 0.013 + rand() * 0.018,
        phase: rand() * Math.PI * 2,
        color: petalColors[i % petalColors.length],
      });
    }

    for (let i = 0; i < 56; i++) {
      this.stars.push({
        nx: 0.11 + rand() * 0.78,
        ny: 0.09 + rand() * 0.34,
        r: 1.0 + rand() * 1.6,
        phase: rand() * Math.PI * 2,
        fourPoint: i % 5 === 0,
      });
    }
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

  triggerCatHeartBurst(x: number, y: number): void {
    this.catHappyTimer = 2.8;
    for (let i = 0; i < 6; i++) {
      this.hearts.push({
        x: x + (Math.random() - 0.5) * 42,
        y: y - 16 - Math.random() * 14,
        vx: (Math.random() - 0.5) * 28,
        vy: -30 - Math.random() * 24,
        life: 0,
        maxLife: 1.55 + Math.random() * 0.45,
        size: 6.5 + Math.random() * 4.0,
        kind: i % 2 === 0 ? 'petal' : 'heart',
      });
    }
  }

  hitTest(clientX: number, clientY: number): SceneHitTarget | null {
    for (let i = this.hitRegions.length - 1; i >= 0; i--) {
      const h = this.hitRegions[i];
      const dx = (clientX - h.x) / h.rx;
      const dy = (clientY - h.y) / h.ry;
      if (dx * dx + dy * dy <= 1.0) return h.target;
    }
    return null;
  }

  private getWindowRect() {
    const w = this.width;
    const h = this.height;
    const marginX = Math.max(w * 0.11, 88);
    const top = Math.max(h * 0.088, 62);
    const sillY = h * 0.725;
    return {
      x: marginX,
      y: top,
      w: w - marginX * 2,
      h: sillY - top,
      sillY,
    };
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

    const pal = lerpPalette(
      PALETTES[this.fromPeriod],
      PALETTES[this.toPeriod],
      this.periodBlend,
    );

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    this.hitRegions = [];
    const win = this.getWindowRect();
    const windStrength = weather === 'breeze' ? 1.85 : weather === 'rain' ? 1.3 : 1.0;
    const unitScale = clamp(Math.min(this.width / 1280, this.height / 800), 0.72, 1.24);

    // 1. Outside Storybook Garden & Sky (clipped to window glass opening)
    this.drawOutsideWorld(ctx, win, pal, weather, safeDt, windStrength, unitScale);

    // 2. Windowpane Raindrops & Soft Glass Edge
    this.drawWindowGlass(ctx, win, pal, safeDt);

    // 3. Hand-Inked Interior Plaster Wall & Honey-Wood Window Frame
    this.drawInteriorWallAndFrame(ctx, win, pal);

    // 4. Hand-Inked Softly Draped Cream Linen Curtains
    this.drawCurtains(ctx, win, pal, windStrength);

    // 5. Cozy Storybook Wall Lantern Sconce (Left interior wall)
    this.drawNightLamp(ctx, win, pal, unitScale);

    // 6. Unlocked Upper Wooden Wall Shelves
    this.drawWallShelves(ctx, store, pal, unitScale);

    // 7. Hand-Inked Rustic Wooden Window Sill
    this.drawWoodenSill(ctx, win, pal);

    // 8. Soft Pastel Sunbeams & Drifting Motes
    this.drawSunbeamsAndDust(ctx, win, pal, weather, safeDt);

    // 9. Hanging Macramé Pots, Wall Shelf Pots, and Sill Pots + Plants
    this.drawGardenSlots(ctx, store, win, pal, unitScale, windStrength);

    // 10. Adorable Cats & Soup-Style Sleeping Sill Cat on Straw Cushion
    this.drawSleepingCat(ctx, win, pal, unitScale);

    // 11. Warm Cozy Night Lantern Glow Pool
    if (pal.lampMix > 0.04) {
      this.drawLampWarmSpill(ctx, win, pal.lampMix);
    }

    // 12. Hand-Inked Dew Pearls, Petals/Hearts & Comic Pop-Text Feedback
    this.drawDewBubbles(ctx, store, win, unitScale);
    this.drawHeartsAndFeedback(ctx, store);

    // 13. Delicate Cached Warm Watercolor Paper Grain Overlay
    drawPaperGrainOverlay(ctx, this.width, this.height, pal.nightMix);

    ctx.restore();
  }

  private drawOutsideWorld(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number },
    pal: SkyPalette,
    weather: WeatherMode,
    dt: number,
    windStrength: number,
    unitScale: number,
  ): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(win.x - 4, win.y - 4, win.w + 8, win.h + 12);
    ctx.clip();

    // Soft pastel watercolor sky wash
    const skyGrad = ctx.createLinearGradient(0, win.y, 0, win.y + win.h);
    skyGrad.addColorStop(0, pal.skyTop);
    skyGrad.addColorStop(0.42, pal.skyMid);
    skyGrad.addColorStop(0.76, pal.skyLow);
    skyGrad.addColorStop(1, pal.skyHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(win.x - 4, win.y - 4, win.w + 8, win.h + 12);

    // Gentle misty rain wash
    if (this.rainBlend > 0.02) {
      ctx.fillStyle = `rgba(120, 138, 152, ${this.rainBlend * 0.24})`;
      ctx.fillRect(win.x - 4, win.y - 4, win.w + 8, win.h + 12);
    }

    // Twinkling hand-drawn stars at dusk/night
    if (pal.nightMix > 0.2) {
      const starVis = clamp((pal.nightMix - 0.2) / 0.65, 0, 1) * (1 - this.rainBlend * 0.6);
      for (const st of this.stars) {
        const twinkle = 0.5 + 0.5 * Math.sin(this.time * 2.0 + st.phase);
        const sx = st.nx * this.width;
        const sy = st.ny * this.height;
        ctx.fillStyle = `rgba(255, 248, 218, ${starVis * twinkle * 0.92})`;
        if (st.fourPoint) {
          const r = st.r * 2.1;
          ctx.beginPath();
          ctx.moveTo(sx, sy - r);
          ctx.lineTo(sx + r * 0.28, sy - r * 0.28);
          ctx.lineTo(sx + r, sy);
          ctx.lineTo(sx + r * 0.28, sy + r * 0.28);
          ctx.lineTo(sx, sy + r);
          ctx.lineTo(sx - r * 0.28, sy + r * 0.28);
          ctx.lineTo(sx - r, sy);
          ctx.lineTo(sx - r * 0.28, sy - r * 0.28);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Storybook Sun or Crescent Moon
    this.drawCelestialBody(ctx, win, pal);

    // Hand-outlined drifting fluffy watercolor clouds
    const cloudSpeedMult = weather === 'breeze' ? 2.0 : weather === 'rain' ? 1.35 : 1.0;
    for (const c of this.clouds) {
      c.nx += c.speed * cloudSpeedMult * dt;
      if (c.nx > 1.1) c.nx = -0.14;
      const cx = win.x + c.nx * win.w;
      const cy = win.y + c.ny * win.h;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(c.scale, c.scale * 0.72);

      // Soft warm outline behind cloud puffs (unified silhouette!)
      ctx.fillStyle = hexAlpha(INK_SOFT, 0.42 - pal.nightMix * 0.14);
      ctx.beginPath();
      for (const p of c.puffs) {
        const r = p.r + 2.2;
        ctx.moveTo(p.dx + r, p.dy + 1);
        ctx.arc(p.dx, p.dy + 1, r, 0, Math.PI * 2);
      }
      ctx.fill();

      // Pastel cloud cel-shadow base
      ctx.fillStyle = pal.cloudShade;
      ctx.beginPath();
      for (const p of c.puffs) {
        ctx.moveTo(p.dx + p.r, p.dy + 3.5);
        ctx.arc(p.dx, p.dy + 3.5, p.r, 0, Math.PI * 2);
      }
      ctx.fill();

      // Cream-lit top cloud mass
      ctx.fillStyle = pal.cloudLit;
      ctx.beginPath();
      for (const p of c.puffs) {
        const r = p.r * 0.94;
        ctx.moveTo(p.dx - 1.5 + r, p.dy - 1.5);
        ctx.arc(p.dx - 1.5, p.dy - 1.5, r, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }

    // Little hand-inked gliding birds in clear daylight
    if (pal.nightMix < 0.45 && this.rainBlend < 0.4) {
      const birdAlpha = (1 - pal.nightMix * 1.8) * (1 - this.rainBlend * 2);
      setInkStroke(ctx, 1.7, hexAlpha(INK_MID, clamp(birdAlpha * 0.72, 0, 0.72)));
      for (let i = 0; i < 3; i++) {
        const bx = win.x + (((this.time * 0.02 + i * 0.1 + 0.22) % 1.15) - 0.08) * win.w;
        const by = win.y + (0.24 + i * 0.042 + Math.sin(this.time * 1.7 + i) * 0.012) * win.h;
        const flap = Math.sin(this.time * 4.8 + i * 1.9) * 3.2;
        ctx.beginPath();
        ctx.moveTo(bx - 7, by + flap);
        ctx.quadraticCurveTo(bx - 3, by - 3.5, bx, by);
        ctx.quadraticCurveTo(bx + 3, by - 3.5, bx + 7, by + flap);
        ctx.stroke();
      }
    }

    // Layered pastel rolling meadow hills, evergreen pine silhouettes & lush garden foliage!
    this.drawHillsAndFoliage(ctx, win, pal, windStrength, unitScale);

    // Floating hand-inked sakura petals in breeze mode
    if (weather === 'breeze') {
      for (const p of this.petals) {
        p.nx += p.speedX * dt;
        p.ny += p.speedY * dt;
        if (p.nx > 1.05) {
          p.nx = -0.05;
          p.ny = 0.06 + Math.random() * 0.52;
        }
        if (p.ny > 0.78) p.ny = 0.06;
        const px = win.x + p.nx * win.w;
        const py = win.y + p.ny * win.h + Math.sin(this.time * 2.4 + p.phase) * 9;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(this.time * 1.7 + p.phase);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.4, p.r * 0.8, 0, 0, Math.PI * 2);
        ctx.fill();
        setInkStroke(ctx, 1.0, hexAlpha(INK_MID, 0.7));
        ctx.stroke();
        ctx.restore();
      }
    }

    // Outside slanted storybook rain dashes
    if (this.rainBlend > 0.03) {
      setInkStroke(ctx, 1.35, `rgba(228, 240, 246, ${this.rainBlend * 0.52})`);
      ctx.beginPath();
      for (const r of this.rainStreaks) {
        r.ny += r.speed * dt;
        r.nx -= r.speed * 0.16 * dt;
        if (r.ny > 1.04) {
          r.ny = -0.06;
          r.nx = Math.random() * 1.15;
        }
        const rx = win.x + r.nx * win.w;
        const ry = win.y + r.ny * win.h;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - r.len * 0.18, ry + r.len);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawCelestialBody(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number },
    pal: SkyPalette,
  ): void {
    const cx = win.x + win.w * (pal.nightMix > 0.5 ? 0.66 : 0.27);
    const cy =
      win.y +
      win.h *
        (pal.nightMix > 0.5
          ? 0.34
          : this.toPeriod === 'dusk'
            ? 0.52
            : this.toPeriod === 'dawn'
              ? 0.42
              : 0.31);
    const vis = pal.sunAlpha * (1 - this.rainBlend * 0.65);
    if (vis <= 0.02) return;

    // Flat-layered concentric storybook watercolor halo rings
    const ringRadii = pal.nightMix > 0.5 ? [56, 38] : [76, 48];
    const ringAlphas = pal.nightMix > 0.5 ? [0.1, 0.18] : [0.14, 0.24];
    for (let i = 0; i < ringRadii.length; i++) {
      ctx.fillStyle = hexAlpha(pal.sunColor, ringAlphas[i] * vis);
      ctx.beginPath();
      ctx.arc(cx, cy, ringRadii[i], 0, Math.PI * 2);
      ctx.fill();
    }

    if (pal.nightMix > 0.5) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.32);
      ctx.fillStyle = hexAlpha('#fbf1cc', vis);
      ctx.beginPath();
      ctx.arc(0, 0, 21, Math.PI * 0.28, Math.PI * 1.72, false);
      ctx.bezierCurveTo(-4, -12, -4, 12, Math.cos(Math.PI * 0.28) * 21, Math.sin(Math.PI * 0.28) * 21);
      ctx.closePath();
      ctx.fill();
      setInkStroke(ctx, 1.4, hexAlpha(INK_MID, 0.45 * vis));
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.fillStyle = hexAlpha(pal.sunColor, 0.94 * vis);
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fill();
      setInkStroke(ctx, 1.4, hexAlpha('#c89c56', 0.36 * vis));
      ctx.stroke();
    }
  }

  /**
   * Layered storybook meadow hills + Cats & Soup jagged evergreen pine silhouettes
   * + grass tuft 'v' strokes + Tabikaeru broadleaf fronds & ivy framing the window corners!
   */
  private drawHillsAndFoliage(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number },
    pal: SkyPalette,
    windStrength: number,
    unitScale: number,
  ): void {
    const baseY = win.y + win.h;
    const hillInk = hexAlpha(INK_MID, 0.62 - pal.nightMix * 0.14);

    // 1. Far rolling pastel meadow hill
    ctx.fillStyle = pal.hillFar;
    ctx.beginPath();
    ctx.moveTo(win.x - 10, baseY);
    ctx.lineTo(win.x - 10, baseY - win.h * 0.31);
    ctx.bezierCurveTo(
      win.x + win.w * 0.22,
      baseY - win.h * 0.43,
      win.x + win.w * 0.52,
      baseY - win.h * 0.24,
      win.x + win.w * 0.78,
      baseY - win.h * 0.37,
    );
    ctx.quadraticCurveTo(win.x + win.w * 0.92, baseY - win.h * 0.42, win.x + win.w + 10, baseY - win.h * 0.3);
    ctx.lineTo(win.x + win.w + 10, baseY);
    ctx.closePath();
    ctx.fill();
    setInkStroke(ctx, 1.5, hexAlpha(hillInk, 0.65));
    ctx.stroke();

    // Distant Cats & Soup style evergreen pine silhouettes tucked on the far hill
    const farPines = [
      { nx: 0.18, yOff: 0.34, h: 52 * unitScale, col: pal.pineBack },
      { nx: 0.24, yOff: 0.36, h: 64 * unitScale, col: pal.pineBack },
      { nx: 0.29, yOff: 0.34, h: 44 * unitScale, col: pal.pineBack },
      { nx: 0.67, yOff: 0.32, h: 48 * unitScale, col: pal.pineBack },
      { nx: 0.73, yOff: 0.34, h: 62 * unitScale, col: pal.pineBack },
      { nx: 0.79, yOff: 0.35, h: 54 * unitScale, col: pal.pineBack },
    ];
    for (const p of farPines) {
      this.drawStorybookPine(
        ctx,
        win.x + win.w * p.nx,
        baseY - win.h * p.yOff + p.h * 0.22,
        p.h,
        p.col,
        hexAlpha(INK_MID, 0.58),
        1.35,
      );
    }

    // 2. Mid storybook meadow hill
    ctx.fillStyle = pal.hillMid;
    ctx.beginPath();
    ctx.moveTo(win.x - 10, baseY);
    ctx.lineTo(win.x - 10, baseY - win.h * 0.22);
    ctx.bezierCurveTo(
      win.x + win.w * 0.26,
      baseY - win.h * 0.16,
      win.x + win.w * 0.48,
      baseY - win.h * 0.31,
      win.x + win.w * 0.74,
      baseY - win.h * 0.22,
    );
    ctx.quadraticCurveTo(win.x + win.w * 0.89, baseY - win.h * 0.18, win.x + win.w + 10, baseY - win.h * 0.25);
    ctx.lineTo(win.x + win.w + 10, baseY);
    ctx.closePath();
    ctx.fill();
    setInkStroke(ctx, 1.65, hillInk);
    ctx.stroke();

    // Cozy tiny distant hillside cottage lantern lights at dusk/night
    if (pal.nightMix > 0.22) {
      const lightAlpha = clamp((pal.nightMix - 0.22) / 0.55, 0, 1);
      const townLights = [
        [0.19, 0.17],
        [0.45, 0.22],
        [0.49, 0.21],
        [0.54, 0.23],
        [0.75, 0.18],
        [0.8, 0.17],
      ];
      for (const [tx, ty] of townLights) {
        const lx = win.x + win.w * tx;
        const ly = baseY - win.h * ty;
        ctx.fillStyle = `rgba(255, 224, 142, ${lightAlpha * 0.32})`;
        ctx.beginPath();
        ctx.arc(lx, ly, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 236, 174, ${lightAlpha * 0.94})`;
        ctx.beginPath();
        ctx.arc(lx, ly, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Near sunlit garden lawn with Cats & Soup tiny grass tuft 'v' strokes!
    ctx.fillStyle = pal.hillNear;
    ctx.beginPath();
    ctx.moveTo(win.x - 10, baseY);
    ctx.lineTo(win.x - 10, baseY - win.h * 0.13);
    ctx.quadraticCurveTo(win.x + win.w * 0.3, baseY - win.h * 0.19, win.x + win.w * 0.58, baseY - win.h * 0.11);
    ctx.quadraticCurveTo(win.x + win.w * 0.82, baseY - win.h * 0.06, win.x + win.w + 10, baseY - win.h * 0.15);
    ctx.lineTo(win.x + win.w + 10, baseY);
    ctx.closePath();
    ctx.fill();
    setInkStroke(ctx, 1.8, hillInk);
    ctx.stroke();

    // Little hand-drawn grass tufts scattered across mid & near meadow (signature Cats & Soup detail!)
    const tufts: Array<[number, number]> = [
      [0.14, 0.11],
      [0.24, 0.13],
      [0.33, 0.1],
      [0.41, 0.17],
      [0.52, 0.19],
      [0.61, 0.12],
      [0.69, 0.16],
      [0.77, 0.09],
      [0.86, 0.12],
      [0.37, 0.06],
      [0.64, 0.06],
    ];
    setInkStroke(ctx, 1.35, hexAlpha(INK_MID, 0.62));
    for (const [gx, gy] of tufts) {
      const tx = win.x + win.w * gx;
      const ty = baseY - win.h * gy;
      ctx.beginPath();
      ctx.moveTo(tx - 5, ty + 2);
      ctx.lineTo(tx - 2, ty - 4);
      ctx.lineTo(tx, ty + 1);
      ctx.lineTo(tx + 3, ty - 5);
      ctx.lineTo(tx + 6, ty + 2);
      ctx.stroke();
    }

    // Little hand-drawn wildflowers dotted gently across the meadow
    const wildflowers: Array<[number, number, string]> = [
      [0.21, 0.12, '#faf5e4'],
      [0.36, 0.15, '#f6dd84'],
      [0.47, 0.11, '#faf5e4'],
      [0.58, 0.16, '#f6dd84'],
      [0.72, 0.13, '#f7d2d9'],
      [0.81, 0.11, '#faf5e4'],
    ];
    for (const [fx, fy, col] of wildflowers) {
      const wx = win.x + win.w * fx;
      const wy = baseY - win.h * fy;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(wx, wy, 2.8 * unitScale, 0, Math.PI * 2);
      ctx.fill();
      setInkStroke(ctx, 0.9, hexAlpha(INK_MID, 0.52));
      ctx.stroke();
    }

    // 4. Foreground framing Cats & Soup jagged pine trees clearly visible inside the curtains!
    const nearPines = [
      { nx: 0.125, yOff: 0.02, h: 138 * unitScale },
      { nx: 0.185, yOff: 0.03, h: 98 * unitScale },
      { nx: 0.815, yOff: 0.03, h: 102 * unitScale },
      { nx: 0.875, yOff: 0.02, h: 142 * unitScale },
    ];
    for (const np of nearPines) {
      const sway = Math.sin(this.time * 0.95 + np.nx * 10) * 3.5 * windStrength;
      this.drawStorybookPine(
        ctx,
        win.x + win.w * np.nx + sway * 0.4,
        baseY - win.h * np.yOff,
        np.h,
        pal.pineFront,
        INK_DARK,
        1.75,
      );
    }

    // 5. Tabikaeru-inspired lush broadleaf/banana fronds & hanging heart-ivy peeking clearly inside window corners!
    this.drawCornerGardenFoliage(ctx, win, pal, windStrength, unitScale);
  }

  /** Jagged tiered hand-inked evergreen pine tree (Cats & Soup Refs 1-3!) */
  private drawStorybookPine(
    ctx: CanvasRenderingContext2D,
    cx: number,
    baseY: number,
    h: number,
    fillColor: string,
    inkColor: string,
    lw: number,
  ): void {
    const w = h * 0.56;
    ctx.save();
    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.moveTo(cx, baseY - h);
    // Right jagged tiers
    ctx.lineTo(cx + w * 0.28, baseY - h * 0.66);
    ctx.lineTo(cx + w * 0.16, baseY - h * 0.69);
    ctx.lineTo(cx + w * 0.44, baseY - h * 0.36);
    ctx.lineTo(cx + w * 0.27, baseY - h * 0.39);
    ctx.lineTo(cx + w * 0.56, baseY - h * 0.06);
    ctx.quadraticCurveTo(cx, baseY + h * 0.04, cx - w * 0.56, baseY - h * 0.06);
    // Left jagged tiers
    ctx.lineTo(cx - w * 0.27, baseY - h * 0.39);
    ctx.lineTo(cx - w * 0.44, baseY - h * 0.36);
    ctx.lineTo(cx - w * 0.16, baseY - h * 0.69);
    ctx.lineTo(cx - w * 0.28, baseY - h * 0.66);
    ctx.closePath();
    ctx.fill();

    // Right-side soft cel shadow band
    ctx.save();
    ctx.clip();
    ctx.fillStyle = CEL_SHADOW;
    ctx.fillRect(cx + w * 0.04, baseY - h, w * 0.65, h * 1.1);
    ctx.restore();

    setInkStroke(ctx, lw, inkColor);
    ctx.stroke();

    // Tiny signature 'v' pine needle marks inside canopy
    setInkStroke(ctx, lw * 0.72, hexAlpha(inkColor, 0.65));
    const marks: Array<[number, number]> = [
      [-0.1, 0.58],
      [0.12, 0.48],
      [-0.18, 0.28],
      [0.08, 0.22],
    ];
    for (const [mx, my] of marks) {
      const px = cx + mx * w;
      const py = baseY - my * h;
      ctx.beginPath();
      ctx.moveTo(px - 4, py - 3);
      ctx.lineTo(px, py + 2);
      ctx.lineTo(px + 4, py - 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Broadleaf fronds & heart-shaped ivy sprigs peeking gracefully around the upper window edges (Tabikaeru Ref 4!) */
  private drawCornerGardenFoliage(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number },
    pal: SkyPalette,
    windStrength: number,
    scale: number,
  ): void {
    const leafLight = lerpColor('#aed079', pal.pineBack, pal.nightMix * 0.72);
    const leafMid = lerpColor('#8eb562', pal.pineFront, pal.nightMix * 0.72);
    const inkCol = hexAlpha(INK_DARK, 0.85);

    const drawBroadFrond = (ox: number, oy: number, len: number, wid: number, angle: number, col: string) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(angle);

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(len * 0.26, -wid, len * 0.75, -wid * 0.85, len, 0);
      ctx.bezierCurveTo(len * 0.75, wid * 0.85, len * 0.26, wid, 0, 0);
      ctx.closePath();
      ctx.fill();

      // Clean cel shadow along lower half
      ctx.save();
      ctx.clip();
      ctx.fillStyle = CEL_SHADOW;
      ctx.fillRect(0, 0, len * 1.05, wid * 1.2);
      ctx.restore();

      setInkStroke(ctx, 1.65 * scale, inkCol);
      ctx.stroke();

      // Tabikaeru-style parallel botanical frond rib lines!
      setInkStroke(ctx, 1.05 * scale, hexAlpha(INK_MID, 0.65));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len * 0.9, 0);
      for (let t = 0.2; t <= 0.78; t += 0.14) {
        const vx = len * t;
        const vw = wid * Math.sin(t * Math.PI) * 0.78;
        ctx.moveTo(vx, 0);
        ctx.lineTo(vx + len * 0.08, -vw);
        ctx.moveTo(vx, 0);
        ctx.lineTo(vx + len * 0.08, vw);
      }
      ctx.stroke();
      ctx.restore();
    };

    const swayL = Math.sin(this.time * 1.15) * 0.042 * windStrength;
    const swayR = Math.sin(this.time * 1.15 + 1.5) * 0.042 * windStrength;
    const leftEdge = win.x + win.w * 0.075;
    const rightEdge = win.x + win.w * 0.925;

    // Upper-left lush broadleaf/banana fronds peeking cleanly past the left curtain!
    drawBroadFrond(leftEdge - 6, win.y + 18, 138 * scale, 30 * scale, 0.22 + swayL, leafMid);
    drawBroadFrond(leftEdge + 6, win.y - 4, 126 * scale, 27 * scale, 0.56 + swayL * 1.15, leafLight);
    drawBroadFrond(leftEdge + 36, win.y - 10, 102 * scale, 22 * scale, 0.88 + swayL * 0.85, leafMid);

    // Upper-right lush broadleaf/banana fronds peeking cleanly past the right curtain!
    drawBroadFrond(rightEdge + 6, win.y + 20, 144 * scale, 31 * scale, Math.PI - 0.24 + swayR, leafMid);
    drawBroadFrond(rightEdge - 8, win.y - 4, 128 * scale, 27 * scale, Math.PI - 0.58 + swayR * 1.15, leafLight);
    drawBroadFrond(rightEdge - 38, win.y - 10, 100 * scale, 22 * scale, Math.PI - 0.92 + swayR * 0.85, leafMid);

    // Delicate hanging heart-ivy strands near upper-right and upper-left window panes
    const ivyStrands = [
      { x: win.x + win.w * 0.81, len: 92 * scale, leaves: 5, sway: swayR },
      { x: win.x + win.w * 0.86, len: 64 * scale, leaves: 4, sway: swayR * 0.8 },
      { x: win.x + win.w * 0.16, len: 68 * scale, leaves: 4, sway: swayL },
    ];
    for (const strand of ivyStrands) {
      const ivyX = strand.x;
      const ivyY = win.y - 2;
      setInkStroke(ctx, 1.5 * scale, inkCol);
      ctx.beginPath();
      ctx.moveTo(ivyX, ivyY);
      ctx.quadraticCurveTo(
        ivyX - 8 * scale + strand.sway * 58,
        ivyY + strand.len * 0.5,
        ivyX + 5 * scale + strand.sway * 92,
        ivyY + strand.len,
      );
      ctx.stroke();

      for (let k = 1; k <= strand.leaves; k++) {
        const u = k / strand.leaves;
        const lx = ivyX + (-4 + k * 2.2) * scale + strand.sway * 72 * u;
        const ly = ivyY + u * strand.len * 0.96;
        const sz = (10.5 - k * 1.0) * scale;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate((k % 2 === 0 ? 0.5 : -0.55) + strand.sway);
        ctx.fillStyle = k % 2 === 0 ? leafLight : leafMid;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-sz * 0.85, -sz * 0.3, -sz, sz * 0.7, 0, sz * 1.25);
        ctx.bezierCurveTo(sz, sz * 0.7, sz * 0.85, -sz * 0.3, 0, 0);
        ctx.closePath();
        ctx.fill();
        setInkStroke(ctx, 1.3 * scale, inkCol);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawWindowGlass(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number },
    pal: SkyPalette,
    dt: number,
  ): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(win.x, win.y, win.w, win.h);
    ctx.clip();

    // Very soft storybook glass sheen diagonal band
    ctx.fillStyle = `rgba(255, 253, 244, ${0.065 * (1 - pal.nightMix * 0.6)})`;
    ctx.beginPath();
    ctx.moveTo(win.x + win.w * 0.18, win.y);
    ctx.lineTo(win.x + win.w * 0.29, win.y);
    ctx.lineTo(win.x + win.w * 0.14, win.y + win.h);
    ctx.lineTo(win.x + win.w * 0.03, win.y + win.h);
    ctx.closePath();
    ctx.fill();

    // Rain mode: cute hand-outlined raindrops sliding gently down the glass
    if (this.rainBlend > 0.03) {
      for (const drop of this.glassDrops) {
        drop.ny += drop.speed * dt;
        if (drop.ny > 0.72) {
          drop.ny = 0.09;
          drop.nx = 0.12 + Math.random() * 0.76;
        }
        const dx = drop.nx * this.width + Math.sin(drop.ny * 18 + drop.wobble) * 2.4;
        const dy = drop.ny * this.height;
        const a = this.rainBlend;

        // Delicate water trail above droplet
        setInkStroke(ctx, drop.r * 0.45, `rgba(242, 248, 250, ${a * 0.34})`);
        ctx.beginPath();
        ctx.moveTo(dx, dy - drop.r * 6.5);
        ctx.quadraticCurveTo(dx - 1.2, dy - drop.r * 3.2, dx, dy);
        ctx.stroke();

        // Droplet body with subtle warm sepia-blue contour
        ctx.fillStyle = `rgba(218, 238, 244, ${a * 0.54})`;
        ctx.beginPath();
        ctx.ellipse(dx, dy, drop.r * 0.85, drop.r * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
        setInkStroke(ctx, 1.0, `rgba(92, 110, 124, ${a * 0.48})`);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawInteriorWallAndFrame(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number; sillY: number },
    pal: SkyPalette,
  ): void {
    const w = this.width;
    const h = this.height;

    // Warm storybook cream-plaster interior wall
    const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
    wallGrad.addColorStop(0, pal.wallTop);
    wallGrad.addColorStop(1, pal.wallBot);
    ctx.fillStyle = wallGrad;

    ctx.fillRect(0, 0, w, win.y);
    ctx.fillRect(0, win.y, win.x, win.h + 14);
    ctx.fillRect(win.x + win.w, win.y, w - (win.x + win.w), win.h + 14);
    ctx.fillRect(0, win.sillY, w, h - win.sillY);

    // Subtle hand-inked decorative wainscoting panels below sill
    const panelTop = win.sillY + 62;
    if (h - panelTop > 36) {
      setInkStroke(ctx, 1.5, hexAlpha(INK_MID, 0.28));
      for (let i = 0; i < 4; i++) {
        const px = w * 0.08 + i * (w * 0.215);
        traceInkRect(ctx, px, panelTop, w * 0.19, h - panelTop - 22, 300 + i * 7, 0.7);
        ctx.stroke();
      }
    }

    // Crafted hand-inked honey-wood window frame & mullions!
    const frameThick = 17;
    const drawWoodBar = (x: number, y: number, bw: number, bh: number, seed: number, horizontal: boolean) => {
      traceInkRect(ctx, x, y, bw, bh, seed, 0.75);
      ctx.fillStyle = pal.woodLit;
      ctx.fill();

      // Clean 1-side cel-watercolor shadow strip
      ctx.save();
      ctx.clip();
      ctx.fillStyle = CEL_SHADOW;
      if (horizontal) {
        ctx.fillRect(x, y + bh * 0.58, bw, bh * 0.46);
      } else {
        ctx.fillRect(x + bw * 0.58, y, bw * 0.46, bh);
      }

      // Subtle wood-grain pen line
      setInkStroke(ctx, 1.05, hexAlpha(INK_MID, 0.28));
      if (horizontal) {
        drawInkLine(ctx, x + 8, y + bh * 0.36, x + bw - 8, y + bh * 0.36, seed + 19, 1.1);
      } else {
        drawInkLine(ctx, x + bw * 0.36, y + 8, x + bw * 0.36, y + bh - 8, seed + 23, 1.1);
      }
      ctx.restore();

      setInkStroke(ctx, 2.0, INK_DARK);
      traceInkRect(ctx, x, y, bw, bh, seed, 0.75);
      ctx.stroke();
    };

    // Soft cast shadow on wall behind wooden casing
    ctx.fillStyle = WARM_GROUND_SHADOW;
    ctx.fillRect(win.x - frameThick + 5, win.y - frameThick + 5, win.w + frameThick * 2, frameThick);
    ctx.fillRect(win.x + win.w, win.y, frameThick + 5, win.h);

    // Transom & French casement mullions (drawn behind outer trim)
    const transomY = win.y + win.h * 0.24;
    const midX = win.x + win.w * 0.5;
    drawWoodBar(win.x + win.w * 0.25 - 4, transomY, 8, win.y + win.h - transomY, 105, false);
    drawWoodBar(win.x + win.w * 0.75 - 4, transomY, 8, win.y + win.h - transomY, 106, false);
    drawWoodBar(win.x, transomY - 5.5, win.w, 11, 103, true);
    drawWoodBar(midX - 6.5, win.y, 13, win.h, 104, false);

    // Outer wooden casing boards
    drawWoodBar(win.x - frameThick, win.y, frameThick, win.h, 101, false);
    drawWoodBar(win.x + win.w, win.y, frameThick, win.h, 102, false);
    drawWoodBar(win.x - frameThick, win.y - frameThick, win.w + frameThick * 2, frameThick, 100, true);

    // Tiny wooden corner joinery pegs
    ctx.fillStyle = INK_DARK;
    for (const [px, py] of [
      [win.x - frameThick * 0.5, win.y - frameThick * 0.5],
      [win.x + win.w + frameThick * 0.5, win.y - frameThick * 0.5],
    ]) {
      ctx.beginPath();
      ctx.arc(px, py, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hand-inked brass casement latch at center mullion
    ctx.fillStyle = '#e7c572';
    ctx.beginPath();
    ctx.roundRect(midX - 4, win.y + win.h * 0.54, 8, 22, 3.5);
    ctx.fill();
    setInkStroke(ctx, 1.6, INK_DARK);
    ctx.stroke();
  }

  private drawCurtains(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number },
    pal: SkyPalette,
    windStrength: number,
  ): void {
    // Hand-inked warm honey-wood / brass curtain rod across top of window
    const rodY = win.y - 24;
    ctx.fillStyle = '#d4a66a';
    ctx.beginPath();
    ctx.roundRect(win.x - 44, rodY - 4, win.w + 88, 8, 4);
    ctx.fill();
    setInkStroke(ctx, 1.85, INK_DARK);
    ctx.stroke();

    for (const fx of [win.x - 46, win.x + win.w + 46]) {
      ctx.fillStyle = '#e4be7b';
      ctx.beginPath();
      ctx.arc(fx, rodY, 7.2, 0, Math.PI * 2);
      ctx.fill();
      setInkStroke(ctx, 1.85, INK_DARK);
      ctx.stroke();
    }

    const drawSideCurtain = (side: -1 | 1) => {
      const anchorX = side < 0 ? win.x - 28 : win.x + win.w + 28;
      const innerEdge = side < 0 ? win.x + win.w * 0.08 : win.x + win.w * 0.92;
      const bottomY = win.y + win.h + 12;
      const billow =
        Math.sin(this.time * 1.15 + (side < 0 ? 0 : 1.6)) * 10 * windStrength +
        Math.sin(this.time * 2.0 + side) * 3.5 * windStrength;

      // Main softly translucent hand-inked linen drape
      const traceDrape = (offsetX: number) => {
        ctx.beginPath();
        ctx.moveTo(anchorX, rodY + 4);
        ctx.lineTo(innerEdge + offsetX, rodY + 4);
        ctx.bezierCurveTo(
          innerEdge + offsetX + billow * 0.55 * -side,
          win.y + win.h * 0.35,
          innerEdge + offsetX - 18 * side + billow * -side,
          win.y + win.h * 0.72,
          innerEdge + offsetX - 10 * side + billow * 1.1 * -side,
          bottomY,
        );
        ctx.lineTo(anchorX, bottomY);
        ctx.closePath();
      };

      ctx.save();
      ctx.globalAlpha = 0.86;
      traceDrape(0);
      ctx.fillStyle = pal.curtain;
      ctx.fill();

      // Cel-shadow fabric fold strips
      ctx.save();
      ctx.clip();
      ctx.fillStyle = pal.curtainShade;
      traceDrape(22 * side);
      ctx.fill();
      ctx.restore();

      // Warm sepia outline + delicate vertical linen fold lines
      setInkStroke(ctx, 1.85, INK_DARK);
      traceDrape(0);
      ctx.stroke();

      setInkStroke(ctx, 1.25, hexAlpha(INK_MID, 0.55));
      for (const fRatio of [0.35, 0.66]) {
        const fxTop = lerp(anchorX, innerEdge, fRatio);
        const fxBot = lerp(anchorX, innerEdge - 10 * side + billow * 1.1 * -side, fRatio);
        ctx.beginPath();
        ctx.moveTo(fxTop, rodY + 8);
        ctx.quadraticCurveTo(
          (fxTop + fxBot) * 0.5 + billow * 0.35 * -side,
          win.y + win.h * 0.52,
          fxBot,
          bottomY - 6,
        );
        ctx.stroke();
      }

      // Little hand-inked curtain rings along the rod
      for (let r = 0; r < 4; r++) {
        const rx = lerp(anchorX + 6 * -side, innerEdge - 6 * -side, r / 3);
        setInkStroke(ctx, 1.7, INK_DARK);
        ctx.beginPath();
        ctx.arc(rx, rodY + 1, 4.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    };

    drawSideCurtain(-1);
    drawSideCurtain(1);
  }

  /** Cozy Cats & Soup-inspired hanging wall lantern sconce on the left plaster wall */
  private drawNightLamp(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number },
    pal: SkyPalette,
    scale: number,
  ): void {
    const lx = Math.max(38, win.x * 0.46);
    const ly = win.y + win.h * 0.24;

    ctx.save();
    ctx.translate(lx, ly);

    // Warm glowing butter-yellow halo at dusk/night
    if (pal.lampMix > 0.04) {
      const glow = ctx.createRadialGradient(0, 14 * scale, 6, 0, 14 * scale, 138 * scale);
      glow.addColorStop(0, `rgba(255, 229, 148, ${pal.lampMix * 0.68})`);
      glow.addColorStop(0.45, `rgba(255, 206, 122, ${pal.lampMix * 0.28})`);
      glow.addColorStop(1, 'rgba(255, 190, 102, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 14 * scale, 138 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hand-inked wall mount & curved iron/brass bracket
    ctx.fillStyle = '#9e7c58';
    ctx.beginPath();
    ctx.roundRect(-24 * scale, -18 * scale, 8 * scale, 22 * scale, 3 * scale);
    ctx.fill();
    setInkStroke(ctx, 1.7 * scale, INK_DARK);
    ctx.stroke();

    setInkStroke(ctx, 2.8 * scale, INK_DARK);
    ctx.beginPath();
    ctx.moveTo(-16 * scale, -10 * scale);
    ctx.quadraticCurveTo(-2 * scale, -24 * scale, 0, -6 * scale);
    ctx.stroke();

    // Cute hand-inked pleated lantern shade
    ctx.fillStyle = pal.lampMix > 0.25 ? '#fce39c' : '#f3e8d2';
    ctx.beginPath();
    ctx.moveTo(-12 * scale, -6 * scale);
    ctx.lineTo(12 * scale, -6 * scale);
    ctx.lineTo(20 * scale, 21 * scale);
    ctx.lineTo(-20 * scale, 21 * scale);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = pal.lampMix > 0.25 ? 'rgba(232, 168, 72, 0.25)' : CEL_SHADOW;
    ctx.fillRect(4 * scale, -8 * scale, 20 * scale, 32 * scale);
    ctx.restore();

    setInkStroke(ctx, 1.85 * scale, INK_DARK);
    ctx.stroke();

    // Pleat rib lines on lampshade
    setInkStroke(ctx, 1.15 * scale, hexAlpha(INK_MID, 0.55));
    for (const px of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.moveTo(px * scale, -5 * scale);
      ctx.lineTo(px * 1.65 * scale, 20 * scale);
      ctx.stroke();
    }

    // Warm little bulb peeking underneath
    ctx.fillStyle = pal.lampMix > 0.25 ? '#fff8d4' : '#e6d8b8';
    ctx.beginPath();
    ctx.arc(0, 22 * scale, 5.2 * scale, 0, Math.PI);
    ctx.fill();
    setInkStroke(ctx, 1.5 * scale, INK_DARK);
    ctx.stroke();

    ctx.restore();
  }

  private drawWallShelves(
    ctx: CanvasRenderingContext2D,
    store: GardenStore,
    pal: SkyPalette,
    scale: number,
  ): void {
    const shelfSlots = SLOTS.filter((s) => s.kind === 'shelf');
    for (const slot of shelfSlots) {
      const unlocked = store.state.unlockedSlotIds.includes(slot.id);
      if (!unlocked) continue;
      const sx = slot.nx * this.width;
      const sy = slot.ny * this.height;
      const shelfW = 94 * scale;

      ctx.save();
      // Flat cel wall shadow
      ctx.fillStyle = WARM_GROUND_SHADOW;
      ctx.beginPath();
      ctx.roundRect(sx - shelfW * 0.5 + 4, sy + 5, shelfW, 13 * scale, 4);
      ctx.fill();

      // Hand-inked wooden brackets
      for (const bx of [-shelfW * 0.3, shelfW * 0.3]) {
        ctx.fillStyle = pal.woodMid;
        ctx.beginPath();
        ctx.roundRect(sx + bx - 3 * scale, sy + 6 * scale, 6 * scale, 20 * scale, 2 * scale);
        ctx.fill();
        setInkStroke(ctx, 1.6 * scale, INK_DARK);
        ctx.stroke();
      }

      // Hand-inked honey-oak shelf board
      ctx.fillStyle = pal.woodLit;
      ctx.beginPath();
      ctx.roundRect(sx - shelfW * 0.5, sy - 4 * scale, shelfW, 12.5 * scale, 3.5 * scale);
      ctx.fill();
      setInkStroke(ctx, 1.85 * scale, INK_DARK);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawWoodenSill(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number; sillY: number },
    pal: SkyPalette,
  ): void {
    const sillX = win.x - 42;
    const sillW = win.w + 84;
    const topH = 40;
    const lipH = 22;

    // Clean warm watercolor cast shadow underneath wooden sill
    ctx.fillStyle = WARM_GROUND_SHADOW;
    ctx.beginPath();
    ctx.roundRect(sillX + 10, win.sillY + topH + lipH - 2, sillW - 20, 18, [0, 0, 8, 8]);
    ctx.fill();

    // Top sunlit perspective wooden sill plank
    const traceSillTop = () => {
      ctx.beginPath();
      ctx.moveTo(win.x - 16, win.sillY);
      ctx.lineTo(win.x + win.w + 16, win.sillY);
      ctx.lineTo(sillX + sillW, win.sillY + topH);
      ctx.lineTo(sillX, win.sillY + topH);
      ctx.closePath();
    };

    traceSillTop();
    ctx.fillStyle = pal.woodLit;
    ctx.fill();

    // Subtle plank seams & organic hand-drawn wood-grain lines
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 248, 228, 0.22)';
    ctx.fillRect(sillX, win.sillY + topH - 10, sillW, 10);

    setInkStroke(ctx, 1.2, hexAlpha(INK_MID, 0.34));
    for (let i = 1; i <= 3; i++) {
      const gy = win.sillY + (topH * i) / 4;
      drawInkLine(ctx, sillX + 12, gy, sillX + sillW - 12, gy, 510 + i * 11, 1.4);
    }
    // Vertical plank joint seams (hand-drawn timber craft feel)
    setInkStroke(ctx, 1.2, hexAlpha(INK_MID, 0.28));
    drawInkLine(ctx, win.x + win.w * 0.31, win.sillY + 1, win.x + win.w * 0.29, win.sillY + topH - 1, 521, 0.7);
    drawInkLine(ctx, win.x + win.w * 0.71, win.sillY + 1, win.x + win.w * 0.73, win.sillY + topH - 1, 522, 0.7);
    ctx.restore();

    setInkStroke(ctx, 2.05, INK_DARK);
    traceSillTop();
    ctx.stroke();

    // Thick hand-inked front sill apron edge
    ctx.fillStyle = pal.woodMid;
    ctx.beginPath();
    ctx.roundRect(sillX, win.sillY + topH - 1, sillW, lipH, [0, 0, 7, 7]);
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = CEL_SHADOW;
    ctx.fillRect(sillX, win.sillY + topH + lipH * 0.52, sillW, lipH * 0.55);
    setInkStroke(ctx, 1.15, hexAlpha(INK_MID, 0.34));
    drawInkLine(ctx, sillX + 18, win.sillY + topH + lipH * 0.42, sillX + sillW - 18, win.sillY + topH + lipH * 0.42, 540, 1.2);
    ctx.restore();

    setInkStroke(ctx, 2.05, INK_DARK);
    ctx.beginPath();
    ctx.roundRect(sillX, win.sillY + topH - 1, sillW, lipH, [0, 0, 7, 7]);
    ctx.stroke();

    // Cute tiny nail dots near left & right sill ends
    ctx.fillStyle = INK_DARK;
    for (const nx of [sillX + 16, sillX + sillW - 16]) {
      ctx.beginPath();
      ctx.arc(nx, win.sillY + topH + lipH * 0.48, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawSunbeamsAndDust(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number; sillY: number },
    pal: SkyPalette,
    weather: WeatherMode,
    dt: number,
  ): void {
    const beamStrength =
      (1 - this.rainBlend) *
      (1 - pal.nightMix * 0.88) *
      (weather === 'sunny' ? 1.0 : 0.58);

    if (beamStrength > 0.04) {
      ctx.save();
      const beams = [
        { x1: 0.08, w1: 0.21, x2: 0.24, w2: 0.32, alpha: 0.14 },
        { x1: 0.4, w1: 0.18, x2: 0.57, w2: 0.28, alpha: 0.11 },
        { x1: 0.67, w1: 0.14, x2: 0.82, w2: 0.22, alpha: 0.08 },
      ];
      for (const b of beams) {
        const g = ctx.createLinearGradient(
          win.x + win.w * b.x1,
          win.y,
          win.x + win.w * b.x2,
          win.sillY + 55,
        );
        g.addColorStop(0, hexAlpha(pal.sunbeam, b.alpha * beamStrength));
        g.addColorStop(0.75, hexAlpha(pal.sunbeam, b.alpha * 0.45 * beamStrength));
        g.addColorStop(1, hexAlpha(pal.sunbeam, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(win.x + win.w * b.x1, win.y);
        ctx.lineTo(win.x + win.w * (b.x1 + b.w1), win.y);
        ctx.lineTo(win.x + win.w * (b.x2 + b.w2), win.sillY + 50);
        ctx.lineTo(win.x + win.w * b.x2, win.sillY + 50);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Soft warm floating pollen/dust motes
    const moteAlpha = Math.max(0.2, beamStrength);
    for (const d of this.dust) {
      d.ny -= d.speedY * dt;
      if (d.ny < 0.08) {
        d.ny = 0.78;
        d.nx = 0.14 + Math.random() * 0.74;
      }
      const dx = d.nx * this.width + Math.sin(this.time * 0.8 + d.phase) * 14;
      const dy = d.ny * this.height;
      const pulse = 0.45 + 0.55 * Math.sin(this.time * 1.9 + d.phase);
      ctx.fillStyle = hexAlpha('#fff7d6', moteAlpha * pulse * 0.72);
      ctx.beginPath();
      ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawGardenSlots(
    ctx: CanvasRenderingContext2D,
    store: GardenStore,
    win: { x: number; y: number; w: number; h: number; sillY: number },
    pal: SkyPalette,
    unitScale: number,
    windStrength: number,
  ): void {
    const order = ['hanging', 'shelf', 'sill'] as const;

    for (const kind of order) {
      for (let idx = 0; idx < SLOTS.length; idx++) {
        const slot = SLOTS[idx];
        if (slot.kind !== kind) continue;
        const unlocked = store.state.unlockedSlotIds.includes(slot.id);
        if (!unlocked) continue;

        const placement = store.state.placements[slot.id];
        const baseScale = slot.scale * unitScale;
        const sx = slot.nx * this.width;
        const sy =
          slot.kind === 'sill'
            ? win.sillY + (slot.ny - 0.725) * this.height + 10 * unitScale
            : slot.ny * this.height;

        const isHovered = this.hoveredSlotId === slot.id;

        if (slot.kind === 'hanging') {
          const swing = Math.sin(this.time * 1.05 + idx * 1.7) * 0.032 * windStrength;
          const hookY = win.y + 4;
          const cordLen = sy - hookY;

          ctx.save();
          ctx.translate(sx, hookY);
          ctx.rotate(swing);

          // Hand-inked brass ceiling ring
          ctx.fillStyle = '#e5c174';
          ctx.beginPath();
          ctx.arc(0, 2, 4.8 * unitScale, 0, Math.PI * 2);
          ctx.fill();
          setInkStroke(ctx, 1.6 * unitScale, INK_DARK);
          ctx.stroke();

          if (placement) {
            const pot = POT_MAP[placement.potId];
            const plant = PLANT_MAP[placement.plantId];
            if (pot && plant) {
              const potScale = baseScale;
              const metrics = getPotMetrics(pot, potScale);
              const potBottomY = cordLen;
              const rimY = potBottomY + metrics.soilY;

              // Hand-inked woven macramé cords (dark sepia outline + warm cream cord core)
              const traceCords = () => {
                ctx.beginPath();
                ctx.moveTo(0, 5);
                ctx.lineTo(-metrics.rimHalfW * 0.92, rimY + 8 * potScale);
                ctx.moveTo(0, 5);
                ctx.lineTo(metrics.rimHalfW * 0.92, rimY + 8 * potScale);
                ctx.moveTo(0, 5);
                ctx.lineTo(0, rimY);
              };
              setInkStroke(ctx, 3.6 * unitScale, INK_DARK);
              traceCords();
              ctx.stroke();
              setInkStroke(ctx, 1.8 * unitScale, '#f5ebd6');
              traceCords();
              ctx.stroke();

              // Little macramé knot bead
              ctx.fillStyle = '#efe0c2';
              ctx.beginPath();
              ctx.arc(0, cordLen * 0.3, 4.2 * unitScale, 0, Math.PI * 2);
              ctx.fill();
              setInkStroke(ctx, 1.5 * unitScale, INK_DARK);
              ctx.stroke();

              drawPot(ctx, pot, 0, potBottomY, {
                scale: potScale,
                moisture: placement.moisture,
                nightMix: pal.nightMix,
                drawShadow: false,
                hovered: isHovered,
              });
              drawPlant(ctx, plant, 0, rimY, {
                scale: potScale,
                growthProgress: placement.growthProgress,
                time: this.time,
                phase: idx * 1.9,
                windStrength,
                nightMix: pal.nightMix,
                potRimHalfW: metrics.rimHalfW,
                careEvent: placement.careEvent,
                waterSparkle: placement.waterSparkle,
                bounce: placement.bounceAnim,
              });

              const worldX = sx - Math.sin(swing) * cordLen;
              const worldY = hookY + Math.cos(swing) * cordLen;
              this.hitRegions.push({
                target: { type: 'slot', slotId: slot.id, x: worldX, y: worldY - 40 * potScale },
                x: worldX,
                y: worldY - 44 * potScale,
                rx: 46 * potScale,
                ry: 68 * potScale,
              });
              if (placement.careEvent) {
                this.hitRegions.push({
                  target: {
                    type: 'care',
                    slotId: slot.id,
                    x: worldX + 18 * potScale,
                    y: worldY + metrics.soilY - 44 * potScale,
                  },
                  x: worldX + 18 * potScale,
                  y: worldY + metrics.soilY - 44 * potScale,
                  rx: 20 * potScale,
                  ry: 20 * potScale,
                });
              }
            }
          } else if (!this.zenMode) {
            setInkStroke(ctx, 1.7 * unitScale, hexAlpha(INK_MID, isHovered ? 0.85 : 0.45));
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(0, 6);
            ctx.lineTo(0, cordLen - 22 * unitScale);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = isHovered ? '#f8edd2' : 'rgba(246, 239, 224, 0.65)';
            ctx.beginPath();
            ctx.arc(0, cordLen - 16 * unitScale, 14 * unitScale, 0, Math.PI * 2);
            ctx.fill();
            setInkStroke(ctx, 1.7 * unitScale, INK_DARK);
            ctx.stroke();

            this.hitRegions.push({
              target: { type: 'slot', slotId: slot.id, x: sx, y: sy - 16 * unitScale },
              x: sx,
              y: sy - 16 * unitScale,
              rx: 26 * unitScale,
              ry: 26 * unitScale,
            });
          }

          ctx.restore();
          continue;
        }

        // Sill & Wall Shelf slots
        if (placement) {
          const pot = POT_MAP[placement.potId];
          const plant = PLANT_MAP[placement.plantId];
          if (!pot || !plant) continue;

          const metrics = drawPot(ctx, pot, sx, sy, {
            scale: baseScale,
            moisture: placement.moisture,
            nightMix: pal.nightMix,
            drawShadow: true,
            hovered: isHovered,
          });

          drawPlant(ctx, plant, sx, sy + metrics.soilY, {
            scale: baseScale,
            growthProgress: placement.growthProgress,
            time: this.time,
            phase: idx * 1.43,
            windStrength,
            nightMix: pal.nightMix,
            potRimHalfW: metrics.rimHalfW,
            careEvent: placement.careEvent,
            waterSparkle: placement.waterSparkle,
            bounce: placement.bounceAnim,
          });

          // Cute hand-inked thirsty water droplet hint when moisture < 45%
          if (!this.zenMode && placement.moisture < 0.45) {
            const bob = Math.sin(this.time * 3.2 + idx) * 2.5 * baseScale;
            ctx.save();
            ctx.translate(sx + 35 * baseScale, sy - 22 * baseScale + bob);
            ctx.fillStyle = '#9ecde2';
            ctx.beginPath();
            ctx.moveTo(0, -9 * baseScale);
            ctx.bezierCurveTo(6.5 * baseScale, 0, 6.5 * baseScale, 6.5 * baseScale, 0, 7.5 * baseScale);
            ctx.bezierCurveTo(-6.5 * baseScale, 6.5 * baseScale, -6.5 * baseScale, 0, 0, -9 * baseScale);
            ctx.closePath();
            ctx.fill();
            setInkStroke(ctx, 1.5 * baseScale, INK_DARK);
            ctx.stroke();
            ctx.restore();
          }

          this.hitRegions.push({
            target: { type: 'slot', slotId: slot.id, x: sx, y: sy - 48 * baseScale },
            x: sx,
            y: sy - 54 * baseScale,
            rx: 46 * baseScale,
            ry: 78 * baseScale,
          });

          if (placement.careEvent) {
            this.hitRegions.push({
              target: {
                type: 'care',
                slotId: slot.id,
                x: sx + 18 * baseScale,
                y: sy + metrics.soilY - 44 * baseScale,
              },
              x: sx + 18 * baseScale,
              y: sy + metrics.soilY - 44 * baseScale,
              rx: 20 * baseScale,
              ry: 20 * baseScale,
            });
          }
        } else if (!this.zenMode) {
          // Hand-inked woven straw coaster inviting placement on empty sill/shelf slot
          ctx.save();
          ctx.translate(sx, sy);
          ctx.fillStyle = isHovered ? '#f7edd5' : 'rgba(244, 232, 206, 0.72)';
          ctx.beginPath();
          ctx.ellipse(0, 0, 32 * baseScale, 9.5 * baseScale, 0, 0, Math.PI * 2);
          ctx.fill();
          setInkStroke(ctx, 1.65 * baseScale, isHovered ? INK_DARK : hexAlpha(INK_MID, 0.72));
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
            target: { type: 'slot', slotId: slot.id, x: sx, y: sy - 10 * baseScale },
            x: sx,
            y: sy - 12 * baseScale,
            rx: 38 * baseScale,
            ry: 24 * baseScale,
          });
        }
      }
    }
  }

  /**
   * Adorable Cats & Soup-style plump hand-inked sleeping cat curled on a woven straw cushion!
   */
  private drawSleepingCat(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number; sillY: number },
    pal: SkyPalette,
    scale: number,
  ): void {
    const cx = win.x + win.w * 0.855;
    const cy = win.sillY + 28 * scale;
    const lw = Math.max(1.5, 2.05 * scale);
    const breath = Math.sin(this.time * 1.6) * 2.0 * scale;
    const happyBounce = this.catHappyTimer > 0 ? Math.sin(this.time * 9) * 1.6 * scale : 0;
    const earTwitch = Math.sin(this.time * 0.55) > 0.94 ? Math.sin(this.time * 24) * 0.14 : 0;
    const tailWag = Math.sin(this.time * 1.35) * 4.2 * scale;

    ctx.save();
    ctx.translate(cx, cy);

    // Warm grounded shadow under woven straw cushion
    ctx.fillStyle = WARM_GROUND_SHADOW;
    ctx.beginPath();
    ctx.ellipse(3 * scale, 5.5 * scale, 56 * scale, 13.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hand-inked woven straw round cushion
    ctx.fillStyle = '#e7d5a9';
    ctx.beginPath();
    ctx.ellipse(0, 2 * scale, 53 * scale, 13.8 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.fillStyle = CEL_SHADOW;
    ctx.fillRect(-56 * scale, 4 * scale, 112 * scale, 16 * scale);
    // Concentric woven straw stitch ring
    setInkStroke(ctx, 1.2 * scale, hexAlpha(INK_MID, 0.45));
    ctx.setLineDash([4 * scale, 3 * scale]);
    ctx.beginPath();
    ctx.ellipse(0, 1.5 * scale, 42 * scale, 9.5 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    setInkStroke(ctx, lw, INK_DARK);
    ctx.beginPath();
    ctx.ellipse(0, 2 * scale, 53 * scale, 13.8 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Hover dotted storybook aura
    if (this.hoveredCat) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 246, 214, 0.92)';
      ctx.lineWidth = 2.8 * scale;
      ctx.setLineDash([5 * scale, 4 * scale]);
      ctx.beginPath();
      ctx.ellipse(0, -14 * scale, 48 * scale, 26 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Curled hand-inked tail resting in front (sepia outer contour + caramel fill + cream tip)
    const traceTail = () => {
      ctx.beginPath();
      ctx.moveTo(28 * scale, -4 * scale);
      ctx.bezierCurveTo(
        48 * scale,
        -2 * scale,
        46 * scale,
        12 * scale + tailWag * 0.4,
        14 * scale + tailWag,
        10.5 * scale,
      );
    };
    setInkStroke(ctx, 11.2 * scale + lw * 1.8, INK_DARK);
    traceTail();
    ctx.stroke();
    setInkStroke(ctx, 10.2 * scale, '#e0a064');
    traceTail();
    ctx.stroke();
    // Cream tail tip
    setInkStroke(ctx, 9.4 * scale, '#fcf7eb');
    ctx.beginPath();
    ctx.moveTo(20 * scale + tailWag * 0.8, 10.6 * scale);
    ctx.lineTo(13.5 * scale + tailWag, 10.5 * scale);
    ctx.stroke();

    // Plump creamy-white body with caramel-ginger & cocoa patches + sepia outline!
    const traceBody = () => {
      ctx.beginPath();
      ctx.ellipse(6 * scale, -14 * scale - breath * 0.5, 38 * scale, 22 * scale + breath * 0.6, -0.06, 0, Math.PI * 2);
    };
    traceBody();
    ctx.fillStyle = '#fcf7eb';
    ctx.fill();

    ctx.save();
    traceBody();
    ctx.clip();
    // Caramel-ginger back patch
    ctx.fillStyle = '#e3a265';
    ctx.beginPath();
    ctx.ellipse(16 * scale, -24 * scale - breath * 0.6, 22 * scale, 16 * scale, 0.25, 0, Math.PI * 2);
    ctx.fill();
    // Warm cocoa rump patch
    ctx.fillStyle = '#7e5d48';
    ctx.beginPath();
    ctx.ellipse(32 * scale, -14 * scale, 14 * scale, 13 * scale, -0.2, 0, Math.PI * 2);
    ctx.fill();
    // Clean bottom cel shadow
    ctx.fillStyle = CEL_SHADOW;
    ctx.fillRect(-36 * scale, -4 * scale, 84 * scale, 16 * scale);
    // Cute hand-drawn tabby stripe ticks
    setInkStroke(ctx, 2.0 * scale, hexAlpha('#9e5e32', 0.55));
    for (const sx of [9, 17, 25]) {
      ctx.beginPath();
      ctx.moveTo(sx * scale, -34 * scale);
      ctx.quadraticCurveTo((sx + 2) * scale, -24 * scale, (sx - 2) * scale, -17 * scale);
      ctx.stroke();
    }
    ctx.restore();

    setInkStroke(ctx, lw, INK_DARK);
    traceBody();
    ctx.stroke();

    // Adorable plump round head (Cats & Soup proportions!)
    ctx.save();
    ctx.translate(-22 * scale, -12 * scale - happyBounce * 0.4);

    // Cute hand-inked triangular ears
    const drawCatEar = (ex: number, ey: number, rot: number, color: string) => {
      ctx.save();
      ctx.translate(ex * scale, ey * scale);
      ctx.rotate(rot);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-7.5 * scale, 3 * scale);
      ctx.quadraticCurveTo(0, -14.5 * scale, 7.5 * scale, 3 * scale);
      ctx.closePath();
      ctx.fill();
      setInkStroke(ctx, lw * 0.92, INK_DARK);
      ctx.stroke();

      ctx.fillStyle = '#efb8b4';
      ctx.beginPath();
      ctx.moveTo(-4 * scale, 1.5 * scale);
      ctx.quadraticCurveTo(0, -7.8 * scale, 4 * scale, 1.5 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawCatEar(-9.5, -14, -0.3 + earTwitch, '#e3a265');
    drawCatEar(8.5, -14, 0.32, '#fcf7eb');

    // Head base
    const traceHead = () => {
      ctx.beginPath();
      ctx.ellipse(0, -2 * scale, 19.5 * scale, 16 * scale, 0.06, 0, Math.PI * 2);
    };
    traceHead();
    ctx.fillStyle = '#fcf7eb';
    ctx.fill();

    ctx.save();
    traceHead();
    ctx.clip();
    // Caramel forehead patch
    ctx.fillStyle = '#e3a265';
    ctx.beginPath();
    ctx.ellipse(-10 * scale, -10.5 * scale, 13.5 * scale, 10 * scale, -0.25, 0, Math.PI * 2);
    ctx.fill();
    // Subtle chin cel shadow
    ctx.fillStyle = CEL_SHADOW;
    ctx.fillRect(-22 * scale, 7 * scale, 44 * scale, 10 * scale);
    ctx.restore();

    setInkStroke(ctx, lw, INK_DARK);
    traceHead();
    ctx.stroke();

    // Sleepy curved eyes (^ ^ when petted, calm u u while napping)
    setInkStroke(ctx, 1.85 * scale, INK_DARK);
    if (this.catHappyTimer > 0) {
      ctx.beginPath();
      ctx.arc(-6.8 * scale, -1 * scale, 3.6 * scale, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6.8 * scale, -1 * scale, 3.6 * scale, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(-6.8 * scale, -2.5 * scale, 3.6 * scale, Math.PI * 0.14, Math.PI * 0.86);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6.8 * scale, -2.5 * scale, 3.6 * scale, Math.PI * 0.14, Math.PI * 0.86);
      ctx.stroke();
    }

    // Tiny pink nose + cute 'w' mouth
    ctx.fillStyle = '#e6948c';
    ctx.beginPath();
    ctx.arc(0, 1.8 * scale, 2.1 * scale, 0, Math.PI * 2);
    ctx.fill();

    setInkStroke(ctx, 1.35 * scale, INK_DARK);
    ctx.beginPath();
    ctx.moveTo(-3.4 * scale, 4.4 * scale);
    ctx.quadraticCurveTo(-1.7 * scale, 6.2 * scale, 0, 3.6 * scale);
    ctx.quadraticCurveTo(1.7 * scale, 6.2 * scale, 3.4 * scale, 4.4 * scale);
    ctx.stroke();

    // Rosy pastel blush cheeks
    ctx.fillStyle = 'rgba(236, 148, 144, 0.54)';
    ctx.beginPath();
    ctx.ellipse(-11.8 * scale, 2.4 * scale, 4.2 * scale, 2.5 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(11.8 * scale, 2.4 * scale, 4.2 * scale, 2.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tiny tucked front paws with sepia outlines
    ctx.fillStyle = '#fcf7eb';
    setInkStroke(ctx, lw * 0.85, INK_DARK);
    ctx.beginPath();
    ctx.ellipse(-8 * scale, 11.5 * scale, 6.4 * scale, 3.9 * scale, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(6 * scale, 11.5 * scale, 6.4 * scale, 3.9 * scale, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Cozy evening shadow tint
    if (pal.nightMix > 0.08) {
      ctx.fillStyle = `rgba(42, 46, 76, ${pal.nightMix * 0.16})`;
      ctx.beginPath();
      ctx.ellipse(0, -10 * scale, 48 * scale, 24 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gentle comic 'z' floating while napping, or comic pop '呼噜~' / '喵~' cleanly placed left of head!
    if (this.catHappyTimer > 0) {
      const popAlpha = Math.min(1, this.catHappyTimer / 0.6);
      const popLift = Math.sin((2.8 - this.catHappyTimer) * 2.4) * 3 * scale;
      drawComicPopText(
        ctx,
        this.catHappyTimer > 1.4 ? '呼噜~' : '喵~',
        -44 * scale,
        -28 * scale + popLift,
        14 * scale,
        popAlpha,
        '#fff9eb',
        INK_DARK,
      );
    } else {
      const zCycle = (this.time * 0.36) % 1;
      const zx = (-34 - zCycle * 12) * scale;
      const zy = (-34 - zCycle * 22) * scale;
      const zAlpha = Math.sin(zCycle * Math.PI) * 0.78;
      drawComicPopText(ctx, 'z', zx, zy, 12.5 * scale, zAlpha, '#fffaf0', INK_MID);
    }

    ctx.restore();

    this.hitRegions.push({
      target: { type: 'cat', x: cx, y: cy - 16 * scale },
      x: cx,
      y: cy - 14 * scale,
      rx: 56 * scale,
      ry: 32 * scale,
    });
  }

  private drawLampWarmSpill(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number; sillY: number },
    lampMix: number,
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const lx = Math.max(38, win.x * 0.46);
    const ly = win.y + win.h * 0.28;
    const spill = ctx.createRadialGradient(lx, ly, 20, lx + win.w * 0.22, win.sillY, win.w * 0.85);
    spill.addColorStop(0, `rgba(255, 214, 134, ${lampMix * 0.2})`);
    spill.addColorStop(0.55, `rgba(255, 192, 110, ${lampMix * 0.09})`);
    spill.addColorStop(1, 'rgba(255, 176, 94, 0)');
    ctx.fillStyle = spill;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.restore();
  }

  private drawDewBubbles(
    ctx: CanvasRenderingContext2D,
    store: GardenStore,
    win: { x: number; y: number; w: number; h: number; sillY: number },
    unitScale: number,
  ): void {
    if (this.zenMode) return;

    for (let idx = 0; idx < SLOTS.length; idx++) {
      const slot = SLOTS[idx];
      const placement = store.state.placements[slot.id];
      if (!placement) continue;
      const wholeDew = Math.floor(placement.dewStored);
      if (wholeDew <= 0) continue;

      const baseScale = slot.scale * unitScale;
      const sx = slot.nx * this.width;
      const sy =
        slot.kind === 'sill'
          ? win.sillY + (slot.ny - 0.725) * this.height + 10 * unitScale
          : slot.ny * this.height;

      const bob = Math.sin(this.time * 2.3 + idx * 1.3) * 4.5 * unitScale;
      const bx = sx + 22 * baseScale + Math.sin(this.time * 1.1 + idx) * 3.0 * unitScale;
      const by = sy - (slot.kind === 'hanging' ? 116 : 184) * baseScale + bob;
      const r = 15.5 * unitScale;

      ctx.save();
      ctx.translate(bx, by);

      // Soft cream storybook outer glow ring
      ctx.fillStyle = 'rgba(255, 246, 204, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
      ctx.fill();

      // Hand-inked butter-gold dew pearl (flat pastel + clean cel crescent + sepia outline!)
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

      setInkStroke(ctx, 1.85 * unitScale, INK_DARK);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      // Tiny hand-drawn cream highlight dot
      ctx.fillStyle = '#fffdf4';
      ctx.beginPath();
      ctx.arc(-r * 0.36, -r * 0.36, r * 0.17, 0, Math.PI * 2);
      ctx.fill();

      // Crisp warm sepia amount text
      ctx.fillStyle = INK_DARK;
      ctx.font = `700 ${Math.round(12 * unitScale)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+${wholeDew}`, 0, 1);

      ctx.restore();

      this.hitRegions.push({
        target: { type: 'dew', slotId: slot.id, x: bx, y: by },
        x: bx,
        y: by,
        rx: r * 1.35,
        ry: r * 1.35,
      });
    }
  }

  private drawHeartsAndFeedback(
    ctx: CanvasRenderingContext2D,
    store: GardenStore,
  ): void {
    // Floating hand-inked pink sakura petals & hearts from petting the cat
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
        ctx.ellipse(0, 0, s * 0.8, s * 0.46, 0, 0, Math.PI * 2);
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

    // Cats & Soup style comic pop feedback labels
    for (const fb of store.feedbacks) {
      const progress = fb.life / fb.maxLife;
      const alpha = progress < 0.18 ? progress / 0.18 : Math.max(0, 1 - (progress - 0.18) / 0.82);
      const y = fb.y - progress * 38;
      drawComicPopText(ctx, fb.text, fb.x, y, 14, alpha, fb.color, INK_DARK);
    }
  }
}
