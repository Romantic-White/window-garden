import { PLANT_MAP } from '../data/plants';
import { POT_MAP } from '../data/pots';
import { SLOTS } from '../data/slots';
import type { GardenStore } from '../sim/garden';
import type { TimePeriod, WeatherMode } from '../types';
import { getBgSillImage, isImageReady, preloadGardenAssets } from './assets';
import { clamp, hexAlpha, lerp, lerpColor, seededRand } from './colorUtils';
import {
  drawComicPopText,
  INK_DARK,
  INK_MID,
  setInkStroke,
} from './inkStyle';
import { drawHangingComboSprite, drawPlant } from './plantRenderer';
import { drawPot, getPotMetrics } from './potRenderer';

interface AtmosphereGrade {
  /** Subtle full-scene multiply tint (warm amber dusk / serene indigo night / neutral afternoon) */
  multiplyColor: string;
  multiplyAlpha: number;
  /** Soft additive/screen sunlight or moonlight atmospheric wash */
  sunbeamColor: string;
  sunbeamAlpha: number;
  /** 0..1 night intensity (controls twinkling stars & window pane sky deepen) */
  nightMix: number;
  /** 0..1 left ceramic wall sconce warm lamp glow intensity */
  lampMix: number;
}

const ATMOSPHERES: Record<TimePeriod, AtmosphereGrade> = {
  dawn: {
    multiplyColor: '#f4d9df',
    multiplyAlpha: 0.14,
    sunbeamColor: '#ffe9be',
    sunbeamAlpha: 0.24,
    nightMix: 0.04,
    lampMix: 0.2,
  },
  afternoon: {
    multiplyColor: '#ffffff',
    multiplyAlpha: 0,
    sunbeamColor: '#fff0c4',
    sunbeamAlpha: 0.14,
    nightMix: 0,
    lampMix: 0.08,
  },
  dusk: {
    multiplyColor: '#e49f84',
    multiplyAlpha: 0.36,
    sunbeamColor: '#ffc884',
    sunbeamAlpha: 0.24,
    nightMix: 0.25,
    lampMix: 0.65,
  },
  night: {
    multiplyColor: '#56648c',
    multiplyAlpha: 0.72,
    sunbeamColor: '#d9e6ff',
    sunbeamAlpha: 0.04,
    nightMix: 0.92,
    lampMix: 1.0,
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

interface BgRect {
  x: number;
  y: number;
  w: number;
  h: number;
  scale: number;
}

/** Exact aspect dimensions of public/assets/bg-sill.jpg */
const BG_W = 1344;
const BG_H = 756;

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
    preloadGardenAssets();
    this.initAtmosphereParticles();
    this.resize();
  }

  private initAtmosphereParticles(): void {
    const rand = seededRand(202604);

    // Warm sunlit golden dust motes floating through window light
    for (let i = 0; i < 36; i++) {
      this.dust.push({
        ix: 0.2 + rand() * 0.56,
        iy: 0.08 + rand() * 0.72,
        r: 1.4 + rand() * 2.1,
        speedY: 0.006 + rand() * 0.011,
        phase: rand() * Math.PI * 2,
      });
    }

    // Outside rain streaks clipped to window glass panes
    for (let i = 0; i < 90; i++) {
      this.rainStreaks.push({
        ix: 0.22 + rand() * 0.56,
        iy: 0.04 + rand() * 0.68,
        len: 15 + rand() * 22,
        speed: 0.45 + rand() * 0.4,
      });
    }

    // Windowpane raindrops & glistening slow streaks
    for (let i = 0; i < 34; i++) {
      this.glassDrops.push({
        ix: 0.24 + rand() * 0.52,
        iy: 0.06 + rand() * 0.62,
        r: 1.8 + rand() * 2.7,
        speed: 0.012 + rand() * 0.032,
        wobble: rand() * Math.PI * 2,
      });
    }

    // Drifting soft sakura petals in breeze mode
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

    // Twinkling stars inside the upper window sky panes at night
    for (let i = 0; i < 42; i++) {
      this.stars.push({
        ix: 0.245 + rand() * 0.51,
        iy: 0.065 + rand() * 0.36,
        r: 1.0 + rand() * 1.5,
        phase: rand() * Math.PI * 2,
        fourPoint: i % 4 === 0,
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

  hitTest(clientX: number, clientY: number): SceneHitTarget | null {
    for (let i = this.hitRegions.length - 1; i >= 0; i--) {
      const h = this.hitRegions[i];
      const dx = (clientX - h.x) / h.rx;
      const dy = (clientY - h.y) / h.ry;
      if (dx * dx + dy * dy <= 1.0) return h.target;
    }
    return null;
  }

  /**
   * Computes cover-fit rect for bg-sill.jpg biased subtly (anchorX = 0.42, anchorY = 0.72)
   * so the left ceramic wall sconce, wooden windowsill, and far-right sleeping kitten
   * stay framed cleanly across 1280x800, 16:9, and tall desktop viewports.
   */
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

  /** Traces exact left + right window glass pane polygons of bg-sill.jpg for rain, stars & night sky */
  private traceWindowGlassPanes(ctx: CanvasRenderingContext2D, bg: BgRect): void {
    ctx.beginPath();
    // Left glass pane (respecting tied-back left curtain drape)
    ctx.moveTo(bg.x + 0.254 * bg.w, bg.y + 0.044 * bg.h);
    ctx.lineTo(bg.x + 0.486 * bg.w, bg.y + 0.044 * bg.h);
    ctx.lineTo(bg.x + 0.486 * bg.w, bg.y + 0.706 * bg.h);
    ctx.lineTo(bg.x + 0.233 * bg.w, bg.y + 0.706 * bg.h);
    ctx.lineTo(bg.x + 0.233 * bg.w, bg.y + 0.305 * bg.h);
    ctx.closePath();

    // Right glass pane (respecting tied-back right curtain drape)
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
    const bg = this.getBgRect();
    const windStrength = weather === 'breeze' ? 1.85 : weather === 'rain' ? 1.3 : 1.0;
    const unitScale = clamp(bg.scale * 0.96, 0.74, 1.32);

    // 1. Real Hand-Painted Watercolor Window Sill Background (with painted sleeping kitten & wall lamp!)
    const bgImg = getBgSillImage();
    if (isImageReady(bgImg)) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bgImg, bg.x, bg.y, bg.w, bg.h);
    } else {
      ctx.fillStyle = '#f5eedc';
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // 2. Window-Pane Atmospheric Layer (Night sky stars, Rain streaks & glass drops, Breeze petals)
    this.drawWindowPaneAtmosphere(ctx, bg, grade, weather, safeDt);

    // 3. Soft Diagonal Sunbeams & Drifting Golden Dust Motes
    this.drawSunbeamsAndDust(ctx, bg, grade, weather, safeDt);

    // 4. Interactive Real Hand-Painted Potted Plants (Hanging + Wooden Sill)
    this.drawGardenSlots(ctx, store, bg, grade, unitScale, windStrength);

    // 5. Real Hand-Painted Sleeping Kitten Interaction Hitbox & Subtle Living Cues (ZERO code-drawn cat!)
    this.drawKittenInteractionLayer(ctx, bg, unitScale);

    // 6. Cohesive Time-of-Day Color Grading & Warm Wall-Sconce Lamp Glow
    this.drawTimeAndLampLighting(ctx, bg, grade);

    // 7. Crisp Floating Dew Pearls, Sakura Petals/Hearts & Comic Pop-Text Feedback (always crisp above lighting)
    this.drawDewBubbles(ctx, store, bg, unitScale);
    this.drawHeartsAndFeedback(ctx, store);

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

    // Subtle cool overcast sky veil during rain
    if (this.rainBlend > 0.02) {
      ctx.fillStyle = `rgba(92, 118, 140, ${this.rainBlend * 0.24})`;
      ctx.fillRect(bg.x, bg.y, bg.w, bg.h);
    }

    // Deep starry indigo night sky tint inside the window glass panes
    if (grade.nightMix > 0.08) {
      const skyGrad = ctx.createLinearGradient(0, bg.y + 0.04 * bg.h, 0, bg.y + 0.72 * bg.h);
      skyGrad.addColorStop(0, `rgba(28, 40, 74, ${grade.nightMix * 0.62})`);
      skyGrad.addColorStop(0.55, `rgba(42, 58, 94, ${grade.nightMix * 0.44})`);
      skyGrad.addColorStop(1, `rgba(46, 62, 86, ${grade.nightMix * 0.28})`);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(bg.x, bg.y, bg.w, bg.h);

      // Gentle glowing crescent moon tucked cleanly in upper-right pane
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

      // Twinkling warm storybook stars in the night window panes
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

    // Breeze mode floating sakura petals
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

    // Rain mode: diagonal rainfall outside + glistening raindrops sliding down the windowpane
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

        // Delicate water trail
        setInkStroke(ctx, dr * 0.42, `rgba(240, 248, 252, ${a * 0.36})`);
        ctx.beginPath();
        ctx.moveTo(dx, dy - dr * 6.5);
        ctx.quadraticCurveTo(dx - 1.2, dy - dr * 3.2, dx, dy);
        ctx.stroke();

        // Bead body + subtle contour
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

    // Gentle floating warm golden motes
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
    const order = ['hanging', 'sill'] as const;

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
          const swing = Math.sin(this.time * 1.05 + idx * 1.7) * 0.03 * windStrength;
          const cordPx = (slot.cordLength ?? 0.35) * bg.h;

          ctx.save();
          ctx.translate(anchor.x, anchor.y);
          ctx.rotate(swing);

          // Tiny hand-inked brass ring hook anchored to the top wooden window frame
          ctx.fillStyle = '#e5c174';
          ctx.beginPath();
          ctx.arc(0, 2, 4.6 * unitScale, 0, Math.PI * 2);
          ctx.fill();
          setInkStroke(ctx, 1.5 * unitScale, INK_DARK);
          ctx.stroke();

          if (placement) {
            const pot = POT_MAP[placement.potId];
            const plant = PLANT_MAP[placement.plantId];
            if (pot && plant) {
              // Seamless unified hand-painted combo when pothos hangs in its signature rattan basket!
              if (plant.id === 'pothos' && pot.id === 'rattan_hanging') {
                const comboH = 268 * baseScale;
                const dropTop = Math.max(8 * unitScale, cordPx - comboH * 0.78);

                // Short braided linen cord connecting frame ring to basket rope loop
                if (dropTop > 6) {
                  setInkStroke(ctx, 3.6 * unitScale, INK_DARK);
                  ctx.beginPath();
                  ctx.moveTo(0, 4);
                  ctx.lineTo(0, dropTop + 8);
                  ctx.stroke();
                  setInkStroke(ctx, 1.8 * unitScale, '#f3e5cb');
                  ctx.stroke();
                }

                ctx.save();
                ctx.translate(0, dropTop);
                const dims = drawHangingComboSprite(ctx, plant, comboH, placement.growthProgress, {
                  scale: baseScale,
                  time: this.time,
                  phase: idx * 1.9,
                  careEvent: placement.careEvent,
                  waterSparkle: placement.waterSparkle,
                  bounce: placement.bounceAnim,
                  hovered: isHovered,
                });
                ctx.restore();

                const centerDist = dropTop + dims.height * 0.56;
                const worldX = anchor.x - Math.sin(swing) * centerDist;
                const worldY = anchor.y + Math.cos(swing) * centerDist;
                this.hitRegions.push({
                  target: { type: 'slot', slotId: slot.id, x: worldX, y: worldY },
                  x: worldX,
                  y: worldY,
                  rx: 60 * baseScale,
                  ry: 84 * baseScale,
                });
                if (placement.careEvent) {
                  this.hitRegions.push({
                    target: {
                      type: 'care',
                      slotId: slot.id,
                      x: worldX + 20 * baseScale,
                      y: worldY - 22 * baseScale,
                    },
                    x: worldX + 20 * baseScale,
                    y: worldY - 22 * baseScale,
                    rx: 22 * baseScale,
                    ry: 22 * baseScale,
                  });
                }
              } else {
                // Full-scale hanging planter suspended in a cozy hand-inked outer macrame sling
                // (cords curve cleanly OUTSIDE the foliage & pot rim — NEVER piercing leaves or cat ears!)
                const metrics = getPotMetrics(pot, baseScale);
                const potBottomY = cordPx;
                const rimY = potBottomY + metrics.soilY;
                const outerX = metrics.width * 0.54;
                const slingJoinY = Math.max(18 * unitScale, rimY - 120 * baseScale);

                const drawBraidedStroke = (trace: () => void, thick = 3.5) => {
                  setInkStroke(ctx, thick * unitScale, INK_DARK);
                  trace();
                  ctx.stroke();
                  setInkStroke(ctx, thick * 0.52 * unitScale, '#f2e4c8');
                  trace();
                  ctx.stroke();
                };

                if (pot.id !== 'rattan_hanging') {
                  // 1. Top single braided suspension rope from hook ring down to wooden macrame bead
                  drawBraidedStroke(() => {
                    ctx.beginPath();
                    ctx.moveTo(0, 4);
                    ctx.lineTo(0, slingJoinY);
                  }, 4.0);

                  // 2. Back outer sling cords arching wide around foliage canopy to outer rim knots
                  drawBraidedStroke(() => {
                    ctx.beginPath();
                    ctx.moveTo(0, slingJoinY);
                    ctx.quadraticCurveTo(-outerX * 1.18, (slingJoinY + rimY) * 0.48, -outerX, potBottomY - metrics.height * 0.62);
                    ctx.moveTo(0, slingJoinY);
                    ctx.quadraticCurveTo(outerX * 1.18, (slingJoinY + rimY) * 0.48, outerX, potBottomY - metrics.height * 0.62);
                  }, 3.4);

                  // Decorative wooden macrame knot bead at apex
                  ctx.fillStyle = '#d4a36e';
                  ctx.beginPath();
                  ctx.arc(0, slingJoinY, 5.2 * unitScale, 0, Math.PI * 2);
                  ctx.fill();
                  setInkStroke(ctx, 1.5 * unitScale, INK_DARK);
                  ctx.stroke();
                } else {
                  const ropeTopY = potBottomY - metrics.height;
                  if (ropeTopY > 6) {
                    drawBraidedStroke(() => {
                      ctx.beginPath();
                      ctx.moveTo(0, 4);
                      ctx.lineTo(0, ropeTopY + 8);
                    }, 3.6);
                  }
                }

                // 3. Real hand-painted pot + lush plant foliage centered cleanly inside the wide sling
                drawPot(ctx, pot, 0, potBottomY, {
                  scale: baseScale,
                  moisture: placement.moisture,
                  nightMix: grade.nightMix,
                  drawShadow: false,
                  hovered: isHovered,
                });
                drawPlant(ctx, plant, 0, rimY, {
                  scale: baseScale,
                  growthProgress: placement.growthProgress,
                  time: this.time,
                  phase: idx * 1.9,
                  windStrength,
                  nightMix: grade.nightMix,
                  potRimHalfW: metrics.rimHalfW,
                  careEvent: placement.careEvent,
                  waterSparkle: placement.waterSparkle,
                  bounce: placement.bounceAnim,
                });

                // 4. Front macrame cradle wrapping under the pot belly + cozy little bottom tassel!
                if (pot.id !== 'rattan_hanging') {
                  const midY = potBottomY - metrics.height * 0.62;
                  const cradleY = potBottomY - metrics.height * 0.2;
                  const knotY = potBottomY + 8 * baseScale;
                  drawBraidedStroke(() => {
                    ctx.beginPath();
                    // Left & right side hugs curving smoothly down under pot base
                    ctx.moveTo(-outerX, midY);
                    ctx.quadraticCurveTo(-outerX * 0.96, cradleY, -outerX * 0.44, potBottomY - 2 * baseScale);
                    ctx.lineTo(0, knotY);
                    ctx.moveTo(outerX, midY);
                    ctx.quadraticCurveTo(outerX * 0.96, cradleY, outerX * 0.44, potBottomY - 2 * baseScale);
                    ctx.lineTo(0, knotY);
                    // Gentle horizontal macrame weave sling band across lower belly
                    ctx.moveTo(-outerX * 0.84, cradleY + 4 * baseScale);
                    ctx.quadraticCurveTo(0, cradleY + 14 * baseScale, outerX * 0.84, cradleY + 4 * baseScale);
                  }, 3.0);

                  // Tiny woven tassel hanging underneath the bottom macrame knot
                  for (const tx of [-3.5, 0, 3.5]) {
                    drawBraidedStroke(() => {
                      ctx.beginPath();
                      ctx.moveTo(0, knotY);
                      ctx.lineTo(tx * baseScale, knotY + 14 * baseScale);
                    }, 2.3);
                  }
                  ctx.fillStyle = '#d4a36e';
                  ctx.beginPath();
                  ctx.arc(0, knotY, 4.2 * baseScale, 0, Math.PI * 2);
                  ctx.fill();
                  setInkStroke(ctx, 1.4 * unitScale, INK_DARK);
                  ctx.stroke();
                }

                const worldX = anchor.x - Math.sin(swing) * (potBottomY - 46 * baseScale);
                const worldY = anchor.y + Math.cos(swing) * (potBottomY - 46 * baseScale);
                this.hitRegions.push({
                  target: { type: 'slot', slotId: slot.id, x: worldX, y: worldY },
                  x: worldX,
                  y: worldY,
                  rx: 58 * baseScale,
                  ry: 82 * baseScale,
                });
                if (placement.careEvent) {
                  this.hitRegions.push({
                    target: {
                      type: 'care',
                      slotId: slot.id,
                      x: worldX + 20 * baseScale,
                      y: worldY - 42 * baseScale,
                    },
                    x: worldX + 20 * baseScale,
                    y: worldY - 42 * baseScale,
                    rx: 22 * baseScale,
                    ry: 22 * baseScale,
                  });
                }
              }
            }
          } else if (!this.zenMode) {
            setInkStroke(ctx, 1.7 * unitScale, hexAlpha(INK_MID, isHovered ? 0.9 : 0.55));
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(0, 6);
            ctx.lineTo(0, cordPx - 24 * unitScale);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = isHovered ? '#f8edd2' : 'rgba(246, 239, 224, 0.72)';
            ctx.beginPath();
            ctx.arc(0, cordPx - 16 * unitScale, 15 * unitScale, 0, Math.PI * 2);
            ctx.fill();
            setInkStroke(ctx, 1.7 * unitScale, INK_DARK);
            ctx.stroke();

            this.hitRegions.push({
              target: { type: 'slot', slotId: slot.id, x: anchor.x, y: anchor.y + cordPx - 16 * unitScale },
              x: anchor.x,
              y: anchor.y + cordPx - 16 * unitScale,
              rx: 28 * unitScale,
              ry: 28 * unitScale,
            });
          }

          ctx.restore();
          continue;
        }

        // Tabletop wooden windowsill slots
        if (placement) {
          const pot = POT_MAP[placement.potId];
          const plant = PLANT_MAP[placement.plantId];
          if (!pot || !plant) continue;

          const metrics = drawPot(ctx, pot, anchor.x, anchor.y, {
            scale: baseScale,
            moisture: placement.moisture,
            nightMix: grade.nightMix,
            drawShadow: true,
            hovered: isHovered,
          });

          drawPlant(ctx, plant, anchor.x, anchor.y + metrics.soilY, {
            scale: baseScale,
            growthProgress: placement.growthProgress,
            time: this.time,
            phase: idx * 1.43,
            windStrength,
            nightMix: grade.nightMix,
            potRimHalfW: metrics.rimHalfW,
            careEvent: placement.careEvent,
            waterSparkle: placement.waterSparkle,
            bounce: placement.bounceAnim,
          });

          // Cute hand-inked thirsty water droplet hint when moisture < 45%
          if (!this.zenMode && placement.moisture < 0.45) {
            const bob = Math.sin(this.time * 3.2 + idx) * 2.5 * baseScale;
            ctx.save();
            ctx.translate(anchor.x + metrics.width * 0.46, anchor.y - 24 * baseScale + bob);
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
            target: { type: 'slot', slotId: slot.id, x: anchor.x, y: anchor.y - 68 * baseScale },
            x: anchor.x,
            y: anchor.y - 76 * baseScale,
            rx: 56 * baseScale,
            ry: 96 * baseScale,
          });

          if (placement.careEvent) {
            this.hitRegions.push({
              target: {
                type: 'care',
                slotId: slot.id,
                x: anchor.x + 22 * baseScale,
                y: anchor.y + metrics.soilY - 62 * baseScale,
              },
              x: anchor.x + 22 * baseScale,
              y: anchor.y + metrics.soilY - 62 * baseScale,
              rx: 24 * baseScale,
              ry: 24 * baseScale,
            });
          }
        } else if (!this.zenMode) {
          // Subtle woven straw coaster resting flat on empty wooden sill slot
          ctx.save();
          ctx.translate(anchor.x, anchor.y - 4 * baseScale);
          ctx.fillStyle = isHovered ? 'rgba(248, 238, 212, 0.85)' : 'rgba(244, 232, 206, 0.56)';
          ctx.beginPath();
          ctx.ellipse(0, 0, 36 * baseScale, 10.5 * baseScale, 0, 0, Math.PI * 2);
          ctx.fill();
          setInkStroke(ctx, 1.65 * baseScale, isHovered ? INK_DARK : hexAlpha(INK_MID, 0.65));
          ctx.setLineDash([4.5 * baseScale, 3.2 * baseScale]);
          ctx.stroke();
          ctx.setLineDash([]);

          if (isHovered) {
            setInkStroke(ctx, 2.2 * baseScale, INK_DARK);
            ctx.beginPath();
            ctx.moveTo(-6 * baseScale, -18 * baseScale);
            ctx.lineTo(6 * baseScale, -18 * baseScale);
            ctx.moveTo(0, -24 * baseScale);
            ctx.lineTo(0, -12 * baseScale);
            ctx.stroke();
          }
          ctx.restore();

          this.hitRegions.push({
            target: { type: 'slot', slotId: slot.id, x: anchor.x, y: anchor.y - 12 * baseScale },
            x: anchor.x,
            y: anchor.y - 12 * baseScale,
            rx: 42 * baseScale,
            ry: 26 * baseScale,
          });
        }
      }
    }
  }

  /**
   * Maps interactivity directly onto the REAL hand-painted sleeping kitten in bg-sill.jpg
   * (zero code-drawn cat!). Shows gentle floating 'z' while napping and '呼噜~'/'喵~' when petted.
   */
  private drawKittenInteractionLayer(
    ctx: CanvasRenderingContext2D,
    bg: BgRect,
    scale: number,
  ): void {
    const catCenter = this.bgToScreen(bg, 0.785, 0.755);
    const catHead = this.bgToScreen(bg, 0.725, 0.655);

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

    if (this.catHappyTimer > 0) {
      const popAlpha = Math.min(1, this.catHappyTimer / 0.6);
      const popLift = Math.sin((2.8 - this.catHappyTimer) * 2.4) * 3.5 * scale;
      drawComicPopText(
        ctx,
        this.catHappyTimer > 1.4 ? '呼噜~' : '喵~',
        catHead.x - 28 * scale,
        catHead.y - 12 * scale + popLift,
        15 * scale,
        popAlpha,
        '#fff9eb',
        INK_DARK,
      );
    } else {
      const zCycle = (this.time * 0.36) % 1;
      const zx = catHead.x - (16 + zCycle * 14) * scale;
      const zy = catHead.y - (10 + zCycle * 26) * scale;
      const zAlpha = Math.sin(zCycle * Math.PI) * 0.82;
      drawComicPopText(ctx, 'z', zx, zy, 13 * scale, zAlpha, '#fffaf0', INK_MID);
    }

    this.hitRegions.push({
      target: { type: 'cat', x: catCenter.x, y: catCenter.y - 20 * scale },
      x: catCenter.x,
      y: catCenter.y,
      rx: 135 * bg.scale,
      ry: 86 * bg.scale,
    });
  }

  /**
   * Preserves every hand-painted brushstroke while shifting smoothly through Dawn, Afternoon, Dusk & Night,
   * with warm golden radial glow centered right on the real painted ceramic left wall sconce!
   */
  private drawTimeAndLampLighting(
    ctx: CanvasRenderingContext2D,
    bg: BgRect,
    grade: AtmosphereGrade,
  ): void {
    // 1. Watercolor multiply tint (keeps ink lines & paper grain crystal clear!)
    if (grade.multiplyAlpha > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = hexAlpha(grade.multiplyColor, grade.multiplyAlpha);
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }

    // 2. Warm golden ceramic wall sconce glow (centered on real painted bulb at ix=0.072, iy=0.305!)
    if (grade.lampMix > 0.04) {
      const bulb = this.bgToScreen(bg, 0.072, 0.305);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Wide cozy amber room spill warming left wall, curtain & sill plants
      const wideR = 460 * bg.scale;
      const wideGlow = ctx.createRadialGradient(bulb.x, bulb.y + 18 * bg.scale, 10, bulb.x + 48 * bg.scale, bulb.y + 70 * bg.scale, wideR);
      wideGlow.addColorStop(0, `rgba(255, 224, 146, ${grade.lampMix * 0.56})`);
      wideGlow.addColorStop(0.32, `rgba(255, 198, 112, ${grade.lampMix * 0.28})`);
      wideGlow.addColorStop(0.68, `rgba(244, 174, 92, ${grade.lampMix * 0.1})`);
      wideGlow.addColorStop(1, 'rgba(240, 165, 86, 0)');
      ctx.fillStyle = wideGlow;
      ctx.fillRect(0, 0, this.width, this.height);

      // Soft bright warm filament bloom inside the ceramic shade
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

  private drawDewBubbles(
    ctx: CanvasRenderingContext2D,
    store: GardenStore,
    bg: BgRect,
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
      const anchor = this.bgToScreen(bg, slot.nx, slot.ny);
      const bob = Math.sin(this.time * 2.3 + idx * 1.3) * 4.5 * unitScale;

      let bx: number;
      let by: number;
      if (slot.kind === 'hanging') {
        const cordPx = (slot.cordLength ?? 0.38) * bg.h;
        bx = anchor.x + 62 * baseScale + Math.sin(this.time * 1.1 + idx) * 3.0 * unitScale;
        by = anchor.y + cordPx * 0.62 + bob;
      } else {
        bx = anchor.x + 34 * baseScale + Math.sin(this.time * 1.1 + idx) * 3.0 * unitScale;
        by = anchor.y - 236 * baseScale + bob;
      }

      const r = 15.5 * unitScale;

      ctx.save();
      ctx.translate(bx, by);

      ctx.fillStyle = 'rgba(255, 246, 204, 0.5)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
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

      setInkStroke(ctx, 1.85 * unitScale, INK_DARK);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#fffdf4';
      ctx.beginPath();
      ctx.arc(-r * 0.36, -r * 0.36, r * 0.17, 0, Math.PI * 2);
      ctx.fill();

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
