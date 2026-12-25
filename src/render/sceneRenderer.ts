import { PLANT_MAP } from '../data/plants';
import { POT_MAP } from '../data/pots';
import { SLOTS } from '../data/slots';
import type { GardenStore } from '../sim/garden';
import type { TimePeriod, WeatherMode } from '../types';
import { clamp, hexAlpha, lerp, lerpColor, seededRand } from './colorUtils';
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
  wallTop: string;
  wallBot: string;
  woodLit: string;
  woodMid: string;
  woodDark: string;
  curtain: string;
  sunbeam: string;
  sunColor: string;
  sunAlpha: number;
  nightMix: number;
  lampMix: number;
}

const PALETTES: Record<TimePeriod, SkyPalette> = {
  dawn: {
    skyTop: '#6b82b5',
    skyMid: '#b59fc6',
    skyLow: '#f2b8a8',
    skyHorizon: '#ffe4ba',
    cloudLit: '#fff1df',
    cloudShade: '#c9a6be',
    hillFar: '#8e88ad',
    hillMid: '#6f7c8c',
    hillNear: '#4d6562',
    wallTop: '#f1e5d8',
    wallBot: '#e3d0be',
    woodLit: '#c99364',
    woodMid: '#a56f46',
    woodDark: '#6e4529',
    curtain: '#fff6ea',
    sunbeam: '#ffdba8',
    sunColor: '#ffe7b3',
    sunAlpha: 0.9,
    nightMix: 0.08,
    lampMix: 0.12,
  },
  afternoon: {
    skyTop: '#6da9db',
    skyMid: '#9bcceb',
    skyLow: '#cde6ec',
    skyHorizon: '#f8f2d8',
    cloudLit: '#fffdf7',
    cloudShade: '#b8cfe0',
    hillFar: '#86aec1',
    hillMid: '#6c9c8c',
    hillNear: '#4f8262',
    wallTop: '#f5ede0',
    wallBot: '#e7d8c3',
    woodLit: '#d39d69',
    woodMid: '#af7849',
    woodDark: '#744929',
    curtain: '#fffaf1',
    sunbeam: '#ffebb8',
    sunColor: '#fff5cb',
    sunAlpha: 0.95,
    nightMix: 0,
    lampMix: 0,
  },
  dusk: {
    skyTop: '#3e4778',
    skyMid: '#8a5d84',
    skyLow: '#e5886c',
    skyHorizon: '#ffc985',
    cloudLit: '#ffd4a0',
    cloudShade: '#7a5275',
    hillFar: '#624b73',
    hillMid: '#4c3e5e',
    hillNear: '#332d42',
    wallTop: '#e3cdb9',
    wallBot: '#c6a58d',
    woodLit: '#b67a4f',
    woodMid: '#8e5935',
    woodDark: '#5b351e',
    curtain: '#f8dfc7',
    sunbeam: '#ffaf6b',
    sunColor: '#ffbe6e',
    sunAlpha: 0.92,
    nightMix: 0.34,
    lampMix: 0.58,
  },
  night: {
    skyTop: '#111b35',
    skyMid: '#1c2d52',
    skyLow: '#284068',
    skyHorizon: '#3c597a',
    cloudLit: '#546e94',
    cloudShade: '#203152',
    hillFar: '#243554',
    hillMid: '#1a2842',
    hillNear: '#121d30',
    wallTop: '#3d3948',
    wallBot: '#2e2937',
    woodLit: '#7d5940',
    woodMid: '#5b3d2b',
    woodDark: '#362218',
    curtain: '#959ab0',
    sunbeam: '#ffd394',
    sunColor: '#fff4d4',
    sunAlpha: 0.95,
    nightMix: 0.88,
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
    wallTop: lerpColor(a.wallTop, b.wallTop, t),
    wallBot: lerpColor(a.wallBot, b.wallBot, t),
    woodLit: lerpColor(a.woodLit, b.woodLit, t),
    woodMid: lerpColor(a.woodMid, b.woodMid, t),
    woodDark: lerpColor(a.woodDark, b.woodDark, t),
    curtain: lerpColor(a.curtain, b.curtain, t),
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
}

interface HeartParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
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

    // Painterly cumulus clouds
    for (let i = 0; i < 6; i++) {
      const puffs = [];
      const count = 4 + Math.floor(rand() * 3);
      for (let p = 0; p < count; p++) {
        puffs.push({
          dx: (p - count / 2) * 26 + (rand() - 0.5) * 14,
          dy: (rand() - 0.5) * 14 - (p === Math.floor(count / 2) ? 8 : 0),
          r: 22 + rand() * 20,
        });
      }
      this.clouds.push({
        nx: rand() * 1.15 - 0.08,
        ny: 0.14 + rand() * 0.28,
        scale: 0.72 + rand() * 0.62,
        speed: 0.0045 + rand() * 0.0055,
        puffs,
      });
    }

    // Floating sunlit dust motes
    for (let i = 0; i < 42; i++) {
      this.dust.push({
        nx: 0.14 + rand() * 0.74,
        ny: 0.12 + rand() * 0.68,
        r: 1.1 + rand() * 2.2,
        speedY: 0.006 + rand() * 0.011,
        phase: rand() * Math.PI * 2,
      });
    }

    // Outside rain streaks
    for (let i = 0; i < 85; i++) {
      this.rainStreaks.push({
        nx: rand(),
        ny: rand(),
        len: 16 + rand() * 24,
        speed: 0.55 + rand() * 0.45,
      });
    }

    // Windowpane raindrops & slow trails
    for (let i = 0; i < 36; i++) {
      this.glassDrops.push({
        nx: 0.12 + rand() * 0.76,
        ny: 0.08 + rand() * 0.62,
        r: 1.8 + rand() * 3.1,
        speed: 0.012 + rand() * 0.036,
        wobble: rand() * Math.PI * 2,
      });
    }

    // Drifting breeze sakura petals / dandelion fluff
    const petalColors = ['#fbd3dc', '#fff6e8', '#fde3e9', '#f7eec4'];
    for (let i = 0; i < 18; i++) {
      this.petals.push({
        nx: rand(),
        ny: 0.08 + rand() * 0.66,
        r: 2.5 + rand() * 3.0,
        speedX: 0.035 + rand() * 0.045,
        speedY: 0.014 + rand() * 0.02,
        phase: rand() * Math.PI * 2,
        color: petalColors[i % petalColors.length],
      });
    }

    // Twinkling night starfield
    for (let i = 0; i < 64; i++) {
      this.stars.push({
        nx: 0.11 + rand() * 0.78,
        ny: 0.08 + rand() * 0.36,
        r: 0.8 + rand() * 1.6,
        phase: rand() * Math.PI * 2,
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
    this.catHappyTimer = 2.6;
    for (let i = 0; i < 5; i++) {
      this.hearts.push({
        x: x + (Math.random() - 0.5) * 34,
        y: y - 16 - Math.random() * 12,
        vx: (Math.random() - 0.5) * 26,
        vy: -32 - Math.random() * 24,
        life: 0,
        maxLife: 1.45 + Math.random() * 0.45,
        size: 6.5 + Math.random() * 4.5,
      });
    }
  }

  hitTest(clientX: number, clientY: number): SceneHitTarget | null {
    // Check in reverse order so top-most bubbles & events win cleanly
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
    const top = Math.max(h * 0.085, 58);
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

    // Smooth period transition
    const targetPeriod = store.getActiveTimePeriod();
    if (targetPeriod !== this.toPeriod) {
      this.fromPeriod = this.toPeriod;
      this.toPeriod = targetPeriod;
      this.periodBlend = 0;
    }
    if (this.periodBlend < 1) {
      this.periodBlend = Math.min(1, this.periodBlend + safeDt * 1.15);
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

    // 1. Outside Window World (clipped to window glass opening)
    this.drawOutsideWorld(ctx, win, pal, weather, safeDt, windStrength);

    // 2. Window Glass Reflections, Raindrops & Interior Wall Frame
    this.drawWindowGlass(ctx, win, pal, safeDt);
    this.drawInteriorWallAndFrame(ctx, win, pal);

    // 3. Soft Flowing Semi-Sheer Linen Curtains
    this.drawCurtains(ctx, win, pal, windStrength);

    // 4. Warm Cozy Night Wall Sconce (Left interior wall)
    this.drawNightLamp(ctx, win, pal, unitScale);

    // 5. Upper Wooden Wall Shelves (left & right brackets)
    this.drawWallShelves(ctx, store, pal, unitScale);

    // 6. Main Wooden Window Sill
    this.drawWoodenSill(ctx, win, pal);

    // 7. Diagonal Tyndall Sunbeams & Golden Dust Motes (across glass & sill)
    this.drawSunbeamsAndDust(ctx, win, pal, weather, safeDt);

    // 8. Hanging Macramé Pots, Wall Shelf Pots, and Sill Pots + Plants
    this.drawGardenSlots(ctx, store, win, pal, unitScale, windStrength);

    // 9. Cozy Sleeping Sill Cat (bottom-right sill corner)
    this.drawSleepingCat(ctx, win, pal, unitScale);

    // 10. Warm Cozy Night Lamp Ambient Glow Pool over Sill & Cat
    if (pal.lampMix > 0.04) {
      this.drawLampWarmSpill(ctx, win, pal.lampMix);
    }

    // 11. Floating Dew Bubbles, Hearts & Feedback Toasts on Canvas
    this.drawDewBubbles(ctx, store, win, unitScale);
    this.drawHeartsAndFeedback(ctx, store);

    ctx.restore();
  }

  private drawOutsideWorld(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number },
    pal: SkyPalette,
    weather: WeatherMode,
    dt: number,
    windStrength: number,
  ): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(win.x - 4, win.y - 4, win.w + 8, win.h + 12);
    ctx.clip();

    // Layered watercolor sky gradient
    const skyGrad = ctx.createLinearGradient(0, win.y, 0, win.y + win.h);
    skyGrad.addColorStop(0, pal.skyTop);
    skyGrad.addColorStop(0.42, pal.skyMid);
    skyGrad.addColorStop(0.76, pal.skyLow);
    skyGrad.addColorStop(1, pal.skyHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(win.x - 4, win.y - 4, win.w + 8, win.h + 12);

    // Slight cool misty overcast wash when raining
    if (this.rainBlend > 0.02) {
      ctx.fillStyle = `rgba(92, 114, 134, ${this.rainBlend * 0.28})`;
      ctx.fillRect(win.x - 4, win.y - 4, win.w + 8, win.h + 12);
    }

    // Twinkling stars at twilight/night
    if (pal.nightMix > 0.2) {
      const starVis = clamp((pal.nightMix - 0.2) / 0.65, 0, 1) * (1 - this.rainBlend * 0.65);
      for (const st of this.stars) {
        const twinkle = 0.45 + 0.55 * Math.sin(this.time * 2.1 + st.phase);
        ctx.fillStyle = `rgba(255, 250, 230, ${starVis * twinkle * 0.9})`;
        ctx.beginPath();
        ctx.arc(st.nx * this.width, st.ny * this.height, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sun or Crescent Moon
    this.drawCelestialBody(ctx, win, pal);

    // Fluffy gouache drifting clouds
    const cloudSpeedMult = weather === 'breeze' ? 2.1 : weather === 'rain' ? 1.4 : 1.0;
    for (const c of this.clouds) {
      c.nx += c.speed * cloudSpeedMult * dt;
      if (c.nx > 1.08) c.nx = -0.14;
      const cx = win.x + c.nx * win.w;
      const cy = win.y + c.ny * win.h;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(c.scale, c.scale * 0.72);
      // Unified seamless shadow base (single fill path avoids overlapping alpha rings!)
      ctx.fillStyle = hexAlpha(pal.cloudShade, 0.56 + this.rainBlend * 0.16);
      ctx.beginPath();
      for (const p of c.puffs) {
        ctx.moveTo(p.dx + p.r, p.dy + 6);
        ctx.arc(p.dx, p.dy + 6, p.r, 0, Math.PI * 2);
      }
      ctx.fill();
      // Unified seamless lit top cloud silhouette
      ctx.fillStyle = hexAlpha(pal.cloudLit, 0.88 - this.rainBlend * 0.24);
      ctx.beginPath();
      for (const p of c.puffs) {
        const r = p.r * 0.94;
        ctx.moveTo(p.dx - 2 + r, p.dy - 1);
        ctx.arc(p.dx - 2, p.dy - 1, r, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }

    // Subtle gliding birds during dawn / afternoon / dusk (when not raining)
    if (pal.nightMix < 0.45 && this.rainBlend < 0.4) {
      const birdAlpha = (1 - pal.nightMix * 1.8) * (1 - this.rainBlend * 2);
      ctx.strokeStyle = hexAlpha(pal.hillNear, clamp(birdAlpha * 0.55, 0, 0.55));
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const bx = win.x + (((this.time * 0.022 + i * 0.11 + 0.18) % 1.15) - 0.08) * win.w;
        const by = win.y + (0.24 + i * 0.045 + Math.sin(this.time * 1.7 + i) * 0.012) * win.h;
        const flap = Math.sin(this.time * 5.2 + i * 1.9) * 3.5;
        ctx.beginPath();
        ctx.moveTo(bx - 7, by + flap);
        ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
        ctx.quadraticCurveTo(bx + 3, by - 3, bx + 7, by + flap);
        ctx.stroke();
      }
    }

    // Layered atmospheric distant hills
    this.drawHillsAndTrees(ctx, win, pal, windStrength);

    // Distant breeze petals floating past window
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
        const py = win.y + p.ny * win.h + Math.sin(this.time * 2.5 + p.phase) * 9;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(this.time * 1.8 + p.phase);
        ctx.fillStyle = hexAlpha(p.color, 0.8);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.4, p.r * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Outside slanted rainfall
    if (this.rainBlend > 0.03) {
      ctx.strokeStyle = `rgba(218, 234, 248, ${this.rainBlend * 0.36})`;
      ctx.lineWidth = 1.15;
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
    const cx = win.x + win.w * (pal.nightMix > 0.5 ? 0.65 : 0.28);
    const cy =
      win.y +
      win.h *
        (pal.nightMix > 0.5
          ? 0.35
          : this.toPeriod === 'dusk'
            ? 0.56
            : this.toPeriod === 'dawn'
              ? 0.44
              : 0.33);
    const vis = pal.sunAlpha * (1 - this.rainBlend * 0.65);
    if (vis <= 0.02) return;

    // Soft atmospheric halo
    const haloR = pal.nightMix > 0.5 ? 95 : 145;
    const halo = ctx.createRadialGradient(cx, cy, 8, cx, cy, haloR);
    halo.addColorStop(0, hexAlpha(pal.sunColor, 0.58 * vis));
    halo.addColorStop(0.45, hexAlpha(pal.sunColor, 0.18 * vis));
    halo.addColorStop(1, hexAlpha(pal.sunColor, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
    ctx.fill();

    if (pal.nightMix > 0.5) {
      // True seamless luminous crescent moon (zero dark cutout circle!)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.35);
      ctx.fillStyle = hexAlpha('#fff7dd', vis);
      ctx.beginPath();
      ctx.arc(0, 0, 21, Math.PI * 0.28, Math.PI * 1.72, false);
      ctx.bezierCurveTo(-4, -12, -4, 12, Math.cos(Math.PI * 0.28) * 21, Math.sin(Math.PI * 0.28) * 21);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      // Warm painterly sun disc
      ctx.fillStyle = hexAlpha(pal.sunColor, 0.92 * vis);
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawHillsAndTrees(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number },
    pal: SkyPalette,
    windStrength: number,
  ): void {
    const baseY = win.y + win.h;

    // Far misty ridge
    ctx.fillStyle = pal.hillFar;
    ctx.beginPath();
    ctx.moveTo(win.x - 10, baseY);
    ctx.lineTo(win.x - 10, baseY - win.h * 0.29);
    ctx.bezierCurveTo(
      win.x + win.w * 0.24,
      baseY - win.h * 0.42,
      win.x + win.w * 0.52,
      baseY - win.h * 0.22,
      win.x + win.w * 0.76,
      baseY - win.h * 0.35,
    );
    ctx.quadraticCurveTo(win.x + win.w * 0.92, baseY - win.h * 0.41, win.x + win.w + 10, baseY - win.h * 0.28);
    ctx.lineTo(win.x + win.w + 10, baseY);
    ctx.closePath();
    ctx.fill();

    // Mid hill ridge
    ctx.fillStyle = pal.hillMid;
    ctx.beginPath();
    ctx.moveTo(win.x - 10, baseY);
    ctx.lineTo(win.x - 10, baseY - win.h * 0.2);
    ctx.bezierCurveTo(
      win.x + win.w * 0.28,
      baseY - win.h * 0.14,
      win.x + win.w * 0.46,
      baseY - win.h * 0.31,
      win.x + win.w * 0.72,
      baseY - win.h * 0.22,
    );
    ctx.quadraticCurveTo(win.x + win.w * 0.88, baseY - win.h * 0.16, win.x + win.w + 10, baseY - win.h * 0.24);
    ctx.lineTo(win.x + win.w + 10, baseY);
    ctx.closePath();
    ctx.fill();

    // Cozy glowing distant hillside town lights at Dusk/Night!
    if (pal.nightMix > 0.25) {
      const lightAlpha = clamp((pal.nightMix - 0.25) / 0.55, 0, 1);
      const townWindows = [
        [0.18, 0.15],
        [0.2, 0.14],
        [0.44, 0.2],
        [0.47, 0.18],
        [0.51, 0.21],
        [0.55, 0.19],
        [0.74, 0.17],
        [0.78, 0.16],
        [0.82, 0.18],
      ];
      for (const [tx, ty] of townWindows) {
        const lx = win.x + win.w * tx;
        const ly = baseY - win.h * ty;
        ctx.fillStyle = `rgba(255, 220, 146, ${lightAlpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(lx, ly, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Near garden hillside + swaying tree canopies
    ctx.fillStyle = pal.hillNear;
    ctx.beginPath();
    ctx.moveTo(win.x - 10, baseY);
    ctx.lineTo(win.x - 10, baseY - win.h * 0.12);
    ctx.quadraticCurveTo(win.x + win.w * 0.3, baseY - win.h * 0.18, win.x + win.w * 0.58, baseY - win.h * 0.1);
    ctx.quadraticCurveTo(win.x + win.w * 0.82, baseY - win.h * 0.04, win.x + win.w + 10, baseY - win.h * 0.14);
    ctx.lineTo(win.x + win.w + 10, baseY);
    ctx.closePath();
    ctx.fill();

    // Soft swaying tree crowns peeking near window corners
    const trees = [
      { nx: 0.07, h: 0.2, r: 42 },
      { nx: 0.14, h: 0.14, r: 30 },
      { nx: 0.88, h: 0.19, r: 44 },
      { nx: 0.94, h: 0.13, r: 32 },
    ];
    for (const tr of trees) {
      const sway = Math.sin(this.time * 1.15 + tr.nx * 12) * 5 * windStrength;
      const tx = win.x + win.w * tr.nx + sway;
      const ty = baseY - win.h * tr.h;
      ctx.fillStyle = pal.hillNear;
      ctx.beginPath();
      ctx.arc(tx, ty, tr.r, 0, Math.PI * 2);
      ctx.arc(tx - tr.r * 0.55, ty + tr.r * 0.35, tr.r * 0.72, 0, Math.PI * 2);
      ctx.arc(tx + tr.r * 0.55, ty + tr.r * 0.38, tr.r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dreamy horizon mist band
    const mist = ctx.createLinearGradient(0, baseY - win.h * 0.18, 0, baseY);
    mist.addColorStop(0, hexAlpha(pal.skyHorizon, 0));
    mist.addColorStop(1, hexAlpha(pal.skyHorizon, 0.28 * (1 - pal.nightMix * 0.7)));
    ctx.fillStyle = mist;
    ctx.fillRect(win.x, baseY - win.h * 0.18, win.w, win.h * 0.18);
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

    // Subtle soft diagonal glass sheen
    const sheen = ctx.createLinearGradient(win.x, win.y, win.x + win.w * 0.65, win.y + win.h);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.02)');
    sheen.addColorStop(0.52, 'rgba(255, 255, 255, 0.09)');
    sheen.addColorStop(0.62, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(win.x, win.y, win.w, win.h);

    // Rain mode: beaded raindrops & gentle condensation trails on the glass!
    if (this.rainBlend > 0.03) {
      // Soft fogged glass edge vignette
      const fog = ctx.createRadialGradient(
        win.x + win.w * 0.5,
        win.y + win.h * 0.5,
        win.w * 0.25,
        win.x + win.w * 0.5,
        win.y + win.h * 0.5,
        win.w * 0.65,
      );
      fog.addColorStop(0, 'rgba(220, 236, 246, 0)');
      fog.addColorStop(1, `rgba(210, 228, 240, ${this.rainBlend * 0.18})`);
      ctx.fillStyle = fog;
      ctx.fillRect(win.x, win.y, win.w, win.h);

      for (const drop of this.glassDrops) {
        drop.ny += drop.speed * dt;
        if (drop.ny > 0.72) {
          drop.ny = 0.09;
          drop.nx = 0.12 + Math.random() * 0.76;
        }
        const dx = drop.nx * this.width + Math.sin(drop.ny * 18 + drop.wobble) * 2.5;
        const dy = drop.ny * this.height;
        const a = this.rainBlend;

        // Condensation streak trail above drop
        ctx.strokeStyle = `rgba(235, 247, 255, ${a * 0.22})`;
        ctx.lineWidth = drop.r * 0.52;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(dx, dy - drop.r * 7);
        ctx.quadraticCurveTo(dx - 1.5, dy - drop.r * 3.5, dx, dy);
        ctx.stroke();

        // Droplet body + tiny bright specular dot
        ctx.fillStyle = `rgba(220, 240, 252, ${a * 0.42})`;
        ctx.beginPath();
        ctx.ellipse(dx, dy, drop.r * 0.85, drop.r * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 255, 255, ${a * (0.78 - pal.nightMix * 0.25)})`;
        ctx.beginPath();
        ctx.arc(dx - drop.r * 0.28, dy - drop.r * 0.35, drop.r * 0.32, 0, Math.PI * 2);
        ctx.fill();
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

    // Warm painted plaster wall surrounding the window opening
    const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
    wallGrad.addColorStop(0, pal.wallTop);
    wallGrad.addColorStop(0.72, pal.wallBot);
    wallGrad.addColorStop(1, lerpColor(pal.wallBot, pal.woodDark, 0.14));
    ctx.fillStyle = wallGrad;

    // Top, left, right, and lower wall segments around window cutout
    ctx.fillRect(0, 0, w, win.y);
    ctx.fillRect(0, win.y, win.x, win.h + 12);
    ctx.fillRect(win.x + win.w, win.y, w - (win.x + win.w), win.h + 12);
    ctx.fillRect(0, win.sillY, w, h - win.sillY);

    // Subtle soft plaster lighting vignette on interior walls (kept light & airy during day)
    const innerGlow = ctx.createRadialGradient(
      win.x + win.w * 0.5,
      win.y + win.h * 0.45,
      win.w * 0.36,
      win.x + win.w * 0.5,
      win.y + win.h * 0.5,
      w * 0.78,
    );
    innerGlow.addColorStop(0, 'rgba(255, 245, 224, 0)');
    innerGlow.addColorStop(1, `rgba(68, 48, 34, ${0.07 + pal.nightMix * 0.24})`);
    ctx.fillStyle = innerGlow;
    ctx.fillRect(0, 0, w, h);

    // Crafted wooden window frame + mullions
    const frameThick = 16;
    const drawWoodBar = (x: number, y: number, bw: number, bh: number) => {
      const g = ctx.createLinearGradient(x, y, x + bw, y + bh);
      g.addColorStop(0, pal.woodLit);
      g.addColorStop(0.55, pal.woodMid);
      g.addColorStop(1, pal.woodDark);
      ctx.fillStyle = g;
      ctx.fillRect(x, y, bw, bh);
      ctx.strokeStyle = 'rgba(58, 32, 16, 0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, bw, bh);
    };

    // Outer casing shadow
    ctx.save();
    ctx.shadowColor = 'rgba(42, 24, 14, 0.26)';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = pal.woodDark;
    ctx.lineWidth = frameThick;
    ctx.strokeRect(
      win.x - frameThick * 0.5,
      win.y - frameThick * 0.5,
      win.w + frameThick,
      win.h + frameThick,
    );
    ctx.restore();

    // Outer wooden trim boards
    drawWoodBar(win.x - frameThick, win.y - frameThick, win.w + frameThick * 2, frameThick);
    drawWoodBar(win.x - frameThick, win.y, frameThick, win.h);
    drawWoodBar(win.x + win.w, win.y, frameThick, win.h);

    // Graceful upper transom bar & center vertical mullion
    const transomY = win.y + win.h * 0.23;
    const midX = win.x + win.w * 0.5;
    drawWoodBar(win.x, transomY - 5, win.w, 10);
    drawWoodBar(midX - 6, win.y, 12, win.h);

    // Side sash divider mullions (left & right French casement lines)
    drawWoodBar(win.x + win.w * 0.25 - 3, transomY, 6, win.y + win.h - transomY);
    drawWoodBar(win.x + win.w * 0.75 - 3, transomY, 6, win.y + win.h - transomY);

    // Delicate antique brass casement latch at center mullion
    ctx.fillStyle = '#e1bd73';
    ctx.beginPath();
    ctx.roundRect(midX - 3.5, win.y + win.h * 0.55, 7, 22, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(92, 62, 20, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Subtle decorative wainscoting panel lines below the sill
    ctx.strokeStyle = hexAlpha(pal.woodDark, 0.14);
    ctx.lineWidth = 1.5;
    const panelTop = win.sillY + 52;
    if (h - panelTop > 40) {
      for (let i = 0; i < 4; i++) {
        const px = w * 0.08 + i * (w * 0.215);
        ctx.strokeRect(px, panelTop, w * 0.19, h - panelTop - 22);
      }
    }
  }

  private drawCurtains(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number },
    pal: SkyPalette,
    windStrength: number,
  ): void {
    // Slender warm brass curtain rod across top of window
    const rodY = win.y - 22;
    const rodGrad = ctx.createLinearGradient(0, rodY - 4, 0, rodY + 4);
    rodGrad.addColorStop(0, '#f0d592');
    rodGrad.addColorStop(0.5, '#b88f4c');
    rodGrad.addColorStop(1, '#7a5926');
    ctx.fillStyle = rodGrad;
    ctx.beginPath();
    ctx.roundRect(win.x - 42, rodY - 3, win.w + 84, 6, 3);
    ctx.fill();

    // Finials
    for (const fx of [win.x - 44, win.x + win.w + 44]) {
      ctx.beginPath();
      ctx.arc(fx, rodY, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const drawSideCurtain = (side: -1 | 1) => {
      const anchorX = side < 0 ? win.x - 26 : win.x + win.w + 26;
      const innerEdge = side < 0 ? win.x + win.w * 0.12 : win.x + win.w * 0.88;
      const bottomY = win.y + win.h + 12;
      const billow =
        Math.sin(this.time * 1.15 + (side < 0 ? 0 : 1.6)) * 12 * windStrength +
        Math.sin(this.time * 2.1 + side) * 4.5 * windStrength;

      // Soft translucent multi-fold linen drape
      for (let fold = 0; fold < 3; fold++) {
        const foldOffset = fold * 14 * -side;
        const grad = ctx.createLinearGradient(anchorX, rodY, innerEdge, bottomY);
        grad.addColorStop(0, hexAlpha(pal.curtain, 0.72 - fold * 0.12));
        grad.addColorStop(0.55, hexAlpha(pal.curtain, 0.56 - fold * 0.1));
        grad.addColorStop(1, hexAlpha(pal.curtain, 0.32 - fold * 0.05));
        ctx.fillStyle = grad;

        ctx.beginPath();
        ctx.moveTo(anchorX, rodY + 3);
        ctx.lineTo(innerEdge + foldOffset, rodY + 3);
        ctx.bezierCurveTo(
          innerEdge + foldOffset + billow * 0.55 * -side,
          win.y + win.h * 0.35,
          innerEdge + foldOffset - 18 * side + billow * -side,
          win.y + win.h * 0.72,
          innerEdge + foldOffset - 12 * side + billow * 1.15 * -side,
          bottomY,
        );
        ctx.lineTo(anchorX, bottomY);
        ctx.closePath();
        ctx.fill();
      }
    };

    drawSideCurtain(-1);
    drawSideCurtain(1);
  }

  private drawNightLamp(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number },
    pal: SkyPalette,
    scale: number,
  ): void {
    const lx = Math.max(36, win.x * 0.48);
    const ly = win.y + win.h * 0.24;

    ctx.save();
    ctx.translate(lx, ly);

    // Soft halo behind lampshade at dusk/night
    if (pal.lampMix > 0.04) {
      const glow = ctx.createRadialGradient(0, 14 * scale, 6, 0, 14 * scale, 130 * scale);
      glow.addColorStop(0, `rgba(255, 224, 152, ${pal.lampMix * 0.62})`);
      glow.addColorStop(0.45, `rgba(255, 196, 114, ${pal.lampMix * 0.24})`);
      glow.addColorStop(1, 'rgba(255, 184, 96, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 14 * scale, 130 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Brass wall sconce mount & curved arm
    ctx.strokeStyle = '#b98f4d';
    ctx.lineWidth = 3.2 * scale;
    ctx.beginPath();
    ctx.moveTo(-22 * scale, -10 * scale);
    ctx.quadraticCurveTo(-4 * scale, -24 * scale, 0, -6 * scale);
    ctx.stroke();

    // Pleated warm linen lampshade
    const shadeGrad = ctx.createLinearGradient(0, -10 * scale, 0, 26 * scale);
    if (pal.lampMix > 0.25) {
      shadeGrad.addColorStop(0, '#fff3cf');
      shadeGrad.addColorStop(1, '#f4c57a');
    } else {
      shadeGrad.addColorStop(0, '#f4ead8');
      shadeGrad.addColorStop(1, '#d8c5a8');
    }
    ctx.fillStyle = shadeGrad;
    ctx.beginPath();
    ctx.moveTo(-13 * scale, -6 * scale);
    ctx.lineTo(13 * scale, -6 * scale);
    ctx.lineTo(22 * scale, 22 * scale);
    ctx.lineTo(-22 * scale, 22 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(138, 104, 62, 0.35)';
    ctx.lineWidth = 1.2 * scale;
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
      const shelfW = 92 * scale;

      ctx.save();
      // Subtle cast shadow on wall
      ctx.fillStyle = `rgba(48, 28, 16, ${0.18 + pal.nightMix * 0.14})`;
      ctx.beginPath();
      ctx.roundRect(sx - shelfW * 0.5 + 3, sy + 5, shelfW, 13 * scale, 4);
      ctx.fill();

      // Brass L-brackets
      ctx.strokeStyle = '#b98f4d';
      ctx.lineWidth = 3 * scale;
      for (const bx of [-shelfW * 0.3, shelfW * 0.3]) {
        ctx.beginPath();
        ctx.moveTo(sx + bx, sy + 7 * scale);
        ctx.lineTo(sx + bx, sy + 26 * scale);
        ctx.stroke();
      }

      // Warm oak shelf board
      const g = ctx.createLinearGradient(sx - shelfW * 0.5, sy - 4, sx + shelfW * 0.5, sy + 10);
      g.addColorStop(0, pal.woodLit);
      g.addColorStop(0.6, pal.woodMid);
      g.addColorStop(1, pal.woodDark);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(sx - shelfW * 0.5, sy - 4 * scale, shelfW, 12 * scale, 3);
      ctx.fill();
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
    const topH = 38;
    const lipH = 22;

    // Deep warm underside shadow cast onto lower wall
    const underShadow = ctx.createLinearGradient(0, win.sillY + topH + lipH, 0, win.sillY + topH + lipH + 46);
    underShadow.addColorStop(0, `rgba(42, 22, 12, ${0.34 + pal.nightMix * 0.18})`);
    underShadow.addColorStop(1, 'rgba(42, 22, 12, 0)');
    ctx.fillStyle = underShadow;
    ctx.fillRect(sillX + 12, win.sillY + topH + lipH - 2, sillW - 24, 48);

    // Top sunlit perspective surface of sill
    const topGrad = ctx.createLinearGradient(0, win.sillY, 0, win.sillY + topH);
    topGrad.addColorStop(0, lerpColor(pal.woodMid, pal.woodLit, 0.55));
    topGrad.addColorStop(0.6, pal.woodLit);
    topGrad.addColorStop(1, lerpColor(pal.woodLit, '#fff2d8', 0.24 * (1 - pal.nightMix)));
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.moveTo(win.x - 16, win.sillY);
    ctx.lineTo(win.x + win.w + 16, win.sillY);
    ctx.lineTo(sillX + sillW, win.sillY + topH);
    ctx.lineTo(sillX, win.sillY + topH);
    ctx.closePath();
    ctx.fill();

    // Subtle horizontal wood grain curves on sill top
    ctx.strokeStyle = hexAlpha(pal.woodDark, 0.16);
    ctx.lineWidth = 1.2;
    for (let i = 1; i <= 3; i++) {
      const gy = win.sillY + (topH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(sillX + 16, gy);
      ctx.bezierCurveTo(
        sillX + sillW * 0.35,
        gy - 2,
        sillX + sillW * 0.65,
        gy + 2.5,
        sillX + sillW - 16,
        gy,
      );
      ctx.stroke();
    }

    // Thick bevelled front wooden sill edge
    const frontGrad = ctx.createLinearGradient(0, win.sillY + topH, 0, win.sillY + topH + lipH);
    frontGrad.addColorStop(0, pal.woodMid);
    frontGrad.addColorStop(0.55, pal.woodDark);
    frontGrad.addColorStop(1, lerpColor(pal.woodDark, '#2a160c', 0.45));
    ctx.fillStyle = frontGrad;
    ctx.beginPath();
    ctx.roundRect(sillX, win.sillY + topH - 1, sillW, lipH, [0, 0, 7, 7]);
    ctx.fill();

    // Crisp sunlit top-edge bevel highlight
    ctx.strokeStyle = hexAlpha('#fff4dc', 0.36 * (1 - pal.nightMix * 0.65));
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sillX + 4, win.sillY + topH);
    ctx.lineTo(sillX + sillW - 4, win.sillY + topH);
    ctx.stroke();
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
      (1 - pal.nightMix * 0.85) *
      (weather === 'sunny' ? 1.0 : 0.65);

    if (beamStrength > 0.04) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const beams = [
        { x1: 0.08, w1: 0.22, x2: 0.24, w2: 0.34, alpha: 0.16 },
        { x1: 0.38, w1: 0.19, x2: 0.56, w2: 0.3, alpha: 0.13 },
        { x1: 0.66, w1: 0.16, x2: 0.82, w2: 0.25, alpha: 0.09 },
      ];

      for (const b of beams) {
        const g = ctx.createLinearGradient(
          win.x + win.w * b.x1,
          win.y,
          win.x + win.w * b.x2,
          win.sillY + 60,
        );
        g.addColorStop(0, hexAlpha(pal.sunbeam, b.alpha * beamStrength));
        g.addColorStop(0.7, hexAlpha(pal.sunbeam, b.alpha * 0.55 * beamStrength));
        g.addColorStop(1, hexAlpha(pal.sunbeam, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(win.x + win.w * b.x1, win.y);
        ctx.lineTo(win.x + win.w * (b.x1 + b.w1), win.y);
        ctx.lineTo(win.x + win.w * (b.x2 + b.w2), win.sillY + 55);
        ctx.lineTo(win.x + win.w * b.x2, win.sillY + 55);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Gentle floating golden dust motes
    const moteAlpha = Math.max(0.18, beamStrength);
    for (const d of this.dust) {
      d.ny -= d.speedY * dt;
      if (d.ny < 0.08) {
        d.ny = 0.78;
        d.nx = 0.14 + Math.random() * 0.74;
      }
      const dx = d.nx * this.width + Math.sin(this.time * 0.8 + d.phase) * 14;
      const dy = d.ny * this.height;
      const pulse = 0.45 + 0.55 * Math.sin(this.time * 1.9 + d.phase);
      ctx.fillStyle = hexAlpha(pal.sunbeam, moteAlpha * pulse * 0.68);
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
    // Draw in gentle visual depth order: hanging -> shelf -> sill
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
          const swing =
            Math.sin(this.time * 1.05 + idx * 1.7) * 0.032 * windStrength;
          const hookY = win.y + 4;
          const cordLen = sy - hookY;

          ctx.save();
          ctx.translate(sx, hookY);
          ctx.rotate(swing);

          // Brass hook
          ctx.fillStyle = '#d8b268';
          ctx.beginPath();
          ctx.arc(0, 2, 4.5 * unitScale, 0, Math.PI * 2);
          ctx.fill();

          if (placement) {
            const pot = POT_MAP[placement.potId];
            const plant = PLANT_MAP[placement.plantId];
            if (pot && plant) {
              const potScale = baseScale;
              const metrics = getPotMetrics(pot, potScale);
              const potBottomY = cordLen;
              const rimY = potBottomY + metrics.soilY;

              // Woven ivory macramé cords cradling the hanging pot
              ctx.strokeStyle = hexAlpha('#f2e6d0', 0.85 - pal.nightMix * 0.25);
              ctx.lineWidth = 2.0 * unitScale;
              ctx.beginPath();
              ctx.moveTo(0, 4);
              ctx.lineTo(-metrics.rimHalfW * 0.92, rimY + 8 * potScale);
              ctx.moveTo(0, 4);
              ctx.lineTo(metrics.rimHalfW * 0.92, rimY + 8 * potScale);
              ctx.moveTo(0, 4);
              ctx.lineTo(0, rimY);
              ctx.stroke();

              // Little macramé decorative knot
              ctx.fillStyle = '#e7d5b7';
              ctx.beginPath();
              ctx.arc(0, cordLen * 0.32, 3.6 * unitScale, 0, Math.PI * 2);
              ctx.fill();

              // Plant & pot (draw plant BEFORE front macramé cradle or AFTER pot soil)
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
            // Empty unlocked hanging hook gently invites placement
            ctx.strokeStyle = hexAlpha('#f2e6d0', isHovered ? 0.9 : 0.5);
            ctx.setLineDash([4, 4]);
            ctx.lineWidth = 1.6 * unitScale;
            ctx.beginPath();
            ctx.moveTo(0, 6);
            ctx.lineTo(0, cordLen - 22 * unitScale);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = isHovered ? 'rgba(255, 244, 212, 0.35)' : 'rgba(255, 248, 232, 0.16)';
            ctx.beginPath();
            ctx.arc(0, cordLen - 16 * unitScale, 15 * unitScale, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 246, 224, 0.65)';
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

          // Subtle thirsty hint ring when moisture < 45% (hidden in Zen mode)
          if (!this.zenMode && placement.moisture < 0.45) {
            const pulse = 0.65 + 0.35 * Math.sin(this.time * 3.4 + idx);
            ctx.save();
            ctx.translate(sx + 34 * baseScale, sy - 20 * baseScale);
            ctx.fillStyle = `rgba(128, 198, 238, ${0.88 * pulse})`;
            ctx.beginPath();
            ctx.moveTo(0, -8 * baseScale);
            ctx.bezierCurveTo(6 * baseScale, 0, 6 * baseScale, 6 * baseScale, 0, 7 * baseScale);
            ctx.bezierCurveTo(-6 * baseScale, 6 * baseScale, -6 * baseScale, 0, 0, -8 * baseScale);
            ctx.fill();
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
          // Delicate woven straw coaster on empty unlocked sill/shelf slot
          ctx.save();
          ctx.translate(sx, sy);
          ctx.fillStyle = isHovered
            ? 'rgba(255, 242, 206, 0.44)'
            : 'rgba(246, 228, 194, 0.24)';
          ctx.strokeStyle = isHovered
            ? 'rgba(255, 246, 218, 0.85)'
            : 'rgba(235, 212, 175, 0.5)';
          ctx.lineWidth = 1.6 * baseScale;
          ctx.setLineDash([4 * baseScale, 3 * baseScale]);
          ctx.beginPath();
          ctx.ellipse(0, 0, 32 * baseScale, 9.5 * baseScale, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);

          // Tiny delicate '+' hint on hover
          if (isHovered) {
            ctx.strokeStyle = 'rgba(255, 250, 236, 0.9)';
            ctx.lineWidth = 2 * baseScale;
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

  /** Cozy illustrated calico/ginger sleeping cat curled on the sunny right sill corner */
  private drawSleepingCat(
    ctx: CanvasRenderingContext2D,
    win: { x: number; y: number; w: number; h: number; sillY: number },
    pal: SkyPalette,
    scale: number,
  ): void {
    const cx = win.x + win.w * 0.855;
    const cy = win.sillY + 28 * scale;
    const breath = Math.sin(this.time * 1.6) * 2.2 * scale;
    const happyBoost = this.catHappyTimer > 0 ? Math.sin(this.time * 9) * 1.5 * scale : 0;
    const earTwitch =
      Math.sin(this.time * 0.55) > 0.94 ? Math.sin(this.time * 24) * 0.14 : 0;
    const tailWag = Math.sin(this.time * 1.35) * 4.5 * scale;

    ctx.save();
    ctx.translate(cx, cy);

    // Knitted sage-linen round cushion mat under the cat
    ctx.fillStyle = 'rgba(48, 28, 16, 0.28)';
    ctx.beginPath();
    ctx.ellipse(2 * scale, 5 * scale, 56 * scale, 14 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    const matGrad = ctx.createRadialGradient(-8 * scale, 0, 6 * scale, 0, 2 * scale, 54 * scale);
    matGrad.addColorStop(0, '#ebe2cf');
    matGrad.addColorStop(0.72, '#d5c7ad');
    matGrad.addColorStop(1, '#b6a58a');
    ctx.fillStyle = matGrad;
    ctx.beginPath();
    ctx.ellipse(0, 2 * scale, 52 * scale, 13.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(138, 118, 88, 0.35)';
    ctx.lineWidth = 1.4 * scale;
    ctx.setLineDash([4 * scale, 3 * scale]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Hover warm halo around cat
    if (this.hoveredCat) {
      ctx.save();
      ctx.shadowColor = 'rgba(255, 224, 165, 0.72)';
      ctx.shadowBlur = 18 * scale;
      ctx.fillStyle = 'rgba(255, 240, 204, 0.14)';
      ctx.beginPath();
      ctx.ellipse(0, -14 * scale, 48 * scale, 26 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Curled ginger-striped tail draping gently over the front of the mat
    ctx.strokeStyle = '#d98e52';
    ctx.lineWidth = 10.5 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(28 * scale, -4 * scale);
    ctx.bezierCurveTo(
      48 * scale,
      -2 * scale,
      46 * scale,
      12 * scale + tailWag * 0.4,
      14 * scale + tailWag,
      10 * scale,
    );
    ctx.stroke();

    // Tail tip cream dip
    ctx.strokeStyle = '#f8efe2';
    ctx.lineWidth = 9.5 * scale;
    ctx.beginPath();
    ctx.moveTo(20 * scale + tailWag * 0.8, 10.5 * scale);
    ctx.lineTo(13 * scale + tailWag, 10 * scale);
    ctx.stroke();

    // Curled plump breathing body (cream white base + warm ginger & espresso calico patches)
    const bodyGrad = ctx.createRadialGradient(-10 * scale, -24 * scale, 6 * scale, 4 * scale, -14 * scale, 44 * scale);
    bodyGrad.addColorStop(0, '#fffaf0');
    bodyGrad.addColorStop(0.65, '#f4e6d2');
    bodyGrad.addColorStop(1, '#dcc7ad');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(6 * scale, -14 * scale - breath * 0.5, 38 * scale, 22 * scale + breath * 0.6, -0.06, 0, Math.PI * 2);
    ctx.fill();

    // Painterly ginger & dark calico coat patches clipped to body
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(6 * scale, -14 * scale - breath * 0.5, 38 * scale, 22 * scale + breath * 0.6, -0.06, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#df9555';
    ctx.beginPath();
    ctx.ellipse(16 * scale, -24 * scale - breath * 0.6, 22 * scale, 16 * scale, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a4336';
    ctx.beginPath();
    ctx.ellipse(32 * scale, -14 * scale, 14 * scale, 13 * scale, -0.2, 0, Math.PI * 2);
    ctx.fill();
    // Subtle ginger tabby stripes
    ctx.strokeStyle = 'rgba(176, 98, 42, 0.42)';
    ctx.lineWidth = 2.6 * scale;
    for (const sx of [8, 16, 24]) {
      ctx.beginPath();
      ctx.moveTo(sx * scale, -34 * scale);
      ctx.quadraticCurveTo((sx + 2) * scale, -22 * scale, (sx - 2) * scale, -14 * scale);
      ctx.stroke();
    }
    ctx.restore();

    // Tucked sleeping head resting near front paws
    ctx.save();
    ctx.translate(-22 * scale, -12 * scale - happyBoost * 0.4);

    // Little ears
    const drawCatEar = (ex: number, ey: number, rot: number, color: string) => {
      ctx.save();
      ctx.translate(ex * scale, ey * scale);
      ctx.rotate(rot);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-7 * scale, 2 * scale);
      ctx.quadraticCurveTo(0, -14 * scale, 7 * scale, 2 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#efb8b4';
      ctx.beginPath();
      ctx.moveTo(-4 * scale, 1 * scale);
      ctx.quadraticCurveTo(0, -8 * scale, 4 * scale, 1 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawCatEar(-9, -14, -0.32 + earTwitch, '#df9555');
    drawCatEar(8, -14, 0.34, '#f7ece0');

    // Plump round face
    const headGrad = ctx.createRadialGradient(-4 * scale, -6 * scale, 3 * scale, 0, -2 * scale, 21 * scale);
    headGrad.addColorStop(0, '#fffcf5');
    headGrad.addColorStop(0.7, '#f3e5d2');
    headGrad.addColorStop(1, '#dcc6ac');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(0, -2 * scale, 18.5 * scale, 15.5 * scale, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Ginger forehead calico patch
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -2 * scale, 18.5 * scale, 15.5 * scale, 0.08, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#df9555';
    ctx.beginPath();
    ctx.ellipse(-10 * scale, -10 * scale, 13 * scale, 10 * scale, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Peaceful closed sleeping eyes (^ ^ when petted, curved U U while napping)
    ctx.strokeStyle = '#5c4334';
    ctx.lineWidth = 1.65 * scale;
    ctx.lineCap = 'round';
    if (this.catHappyTimer > 0) {
      ctx.beginPath();
      ctx.arc(-6.5 * scale, -1 * scale, 3.6 * scale, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6.5 * scale, -1 * scale, 3.6 * scale, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(-6.5 * scale, -2.5 * scale, 3.6 * scale, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(6.5 * scale, -2.5 * scale, 3.6 * scale, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }

    // Tiny pink nose + rosy blush
    ctx.fillStyle = '#e59690';
    ctx.beginPath();
    ctx.arc(0, 2.2 * scale, 2.0 * scale, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(238, 154, 148, 0.36)';
    ctx.beginPath();
    ctx.ellipse(-11 * scale, 2.5 * scale, 3.8 * scale, 2.2 * scale, 0, 0, Math.PI * 2);
    ctx.ellipse(11 * scale, 2.5 * scale, 3.8 * scale, 2.2 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tiny front tucked paws
    ctx.fillStyle = '#fff9ef';
    ctx.beginPath();
    ctx.ellipse(-8 * scale, 11 * scale, 6.2 * scale, 3.8 * scale, 0.1, 0, Math.PI * 2);
    ctx.ellipse(6 * scale, 11 * scale, 6.2 * scale, 3.8 * scale, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Soft ambient night shadow wash on cat
    if (pal.nightMix > 0.08) {
      ctx.fillStyle = `rgba(38, 42, 74, ${pal.nightMix * 0.2})`;
      ctx.beginPath();
      ctx.ellipse(0, -10 * scale, 48 * scale, 24 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gentle drifting Zzz when peacefully napping
    if (this.catHappyTimer <= 0) {
      const zCycle = (this.time * 0.36) % 1;
      const zx = (-34 - zCycle * 12) * scale;
      const zy = (-34 - zCycle * 22) * scale;
      const zAlpha = Math.sin(zCycle * Math.PI) * 0.65;
      ctx.fillStyle = hexAlpha(pal.nightMix > 0.4 ? '#ffe9be' : '#7b5c48', zAlpha);
      ctx.font = `italic ${Math.round(13 * scale)}px Georgia, serif`;
      ctx.fillText('z', zx, zy);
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
    const lx = Math.max(36, win.x * 0.48);
    const ly = win.y + win.h * 0.28;
    const spill = ctx.createRadialGradient(lx, ly, 20, lx + win.w * 0.22, win.sillY, win.w * 0.85);
    spill.addColorStop(0, `rgba(255, 206, 126, ${lampMix * 0.22})`);
    spill.addColorStop(0.55, `rgba(255, 184, 102, ${lampMix * 0.1})`);
    spill.addColorStop(1, 'rgba(255, 168, 86, 0)');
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

      const bob = Math.sin(this.time * 2.4 + idx * 1.3) * 5.0 * unitScale;
      const bx = sx + 22 * baseScale + Math.sin(this.time * 1.1 + idx) * 3.5 * unitScale;
      const by = sy - (slot.kind === 'hanging' ? 116 : 186) * baseScale + bob;
      const r = 15.5 * unitScale;

      ctx.save();
      ctx.translate(bx, by);

      // Soft warm golden-aqua dew glow
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.75);
      glow.addColorStop(0, 'rgba(255, 245, 188, 0.55)');
      glow.addColorStop(1, 'rgba(255, 245, 188, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2);
      ctx.fill();

      // Translucent pearl dew bubble
      const bGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
      bGrad.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
      bGrad.addColorStop(0.55, 'rgba(255, 242, 188, 0.78)');
      bGrad.addColorStop(1, 'rgba(222, 182, 92, 0.75)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 252, 240, 0.92)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Specular crescent highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.36, -r * 0.36, r * 0.25, r * 0.14, -0.6, 0, Math.PI * 2);
      ctx.fill();

      // Amount text
      ctx.fillStyle = '#5c411d';
      ctx.font = `600 ${Math.round(12 * unitScale)}px "PingFang SC", "Microsoft YaHei", sans-serif`;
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
    // Floating rosy hearts from petting the cat
    for (const hp of this.hearts) {
      const alpha = Math.max(0, 1 - hp.life / hp.maxLife);
      ctx.save();
      ctx.translate(hp.x, hp.y);
      ctx.fillStyle = `rgba(242, 138, 152, ${alpha * 0.92})`;
      const s = hp.size * (0.85 + 0.3 * (hp.life / hp.maxLife));
      ctx.beginPath();
      ctx.moveTo(0, s * 0.3);
      ctx.bezierCurveTo(-s * 0.9, -s * 0.4, -s * 0.5, -s * 1.1, 0, -s * 0.45);
      ctx.bezierCurveTo(s * 0.5, -s * 1.1, s * 0.9, -s * 0.4, 0, s * 0.3);
      ctx.fill();
      ctx.restore();
    }

    // Crisp warm floating feedback labels (+dew, watered, etc.)
    for (const fb of store.feedbacks) {
      const progress = fb.life / fb.maxLife;
      const alpha = progress < 0.2 ? progress / 0.2 : Math.max(0, 1 - (progress - 0.2) / 0.8);
      const y = fb.y - progress * 38;
      ctx.save();
      ctx.font = '600 14px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(62, 42, 24, ${alpha * 0.55})`;
      ctx.fillText(fb.text, fb.x + 1, y + 1);
      ctx.fillStyle = hexAlpha(fb.color, alpha);
      ctx.fillText(fb.text, fb.x, y);
      ctx.restore();
    }
  }
}
