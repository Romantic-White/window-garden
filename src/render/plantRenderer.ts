import { getGrowthStage, type CareEventKind, type PlantDef } from '../types';
import { hexAlpha } from './colorUtils';
import { CEL_SHADOW, INK_DARK, INK_MID, setInkStroke } from './inkStyle';

export interface PlantRenderOptions {
  scale: number;
  growthProgress: number;
  /** Elapsed time in seconds for organic breeze sway */
  time: number;
  /** Unique phase offset per slot so plants never sway in robotic unison */
  phase: number;
  /** Wind strength multiplier (1.0 sunny, 1.8 breeze, 1.35 rain) */
  windStrength: number;
  /** 0..1 night tint factor */
  nightMix?: number;
  /** Rim half-width of the pot (for trailing vines to drape outside the lip) */
  potRimHalfW?: number;
  /** Optional gentle care event */
  careEvent?: CareEventKind | null;
  /** Optional water sparkle animation (0..1.8) */
  waterSparkle?: number;
  /** Optional gentle bounce animation (0..1) */
  bounce?: number;
}

/**
 * Draws a hand-inked storybook botanical plant emerging from (x, y) — the pot's soil center.
 * All 20 plant species across 4 organic growth stages (0 萌芽 -> 1 幼苗 -> 2 含苞 -> 3 盛放)
 * rendered with warm dark-sepia outlines, flat pastel watercolor fills, and crisp vein ribs.
 */
export function drawPlant(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  x: number,
  y: number,
  opts: PlantRenderOptions,
): void {
  const stage = getGrowthStage(opts.growthProgress);
  const s = opts.scale;
  const lw = Math.max(1.25, 1.75 * s);
  const sway =
    Math.sin(opts.time * 1.45 + opts.phase) * 0.045 * opts.windStrength +
    Math.sin(opts.time * 2.6 + opts.phase * 1.7) * 0.015 * opts.windStrength;
  const bounceScale = opts.bounce ? 1 + Math.sin(opts.bounce * Math.PI) * 0.065 : 1;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(bounceScale, 2 - bounceScale * 0.999 > 0.9 ? 1 / Math.sqrt(bounceScale) : 1);

  if (stage === 0) {
    drawSproutStage(ctx, plant, s, lw, sway);
  } else {
    switch (plant.id) {
      case 'pothos':
        drawPothos(ctx, plant, s, lw, stage, sway, opts.potRimHalfW ?? 34 * s);
        break;
      case 'english_ivy':
        drawEnglishIvy(ctx, plant, s, lw, stage, sway, opts.potRimHalfW ?? 34 * s);
        break;
      case 'sunflower':
        drawSunflower(ctx, plant, s, lw, stage, sway);
        break;
      case 'bear_paw':
        drawBearPaw(ctx, plant, s, lw, stage, sway);
        break;
      case 'sakura_bonsai':
        drawSakuraBonsai(ctx, plant, s, lw, stage, sway, opts.time);
        break;
      case 'ginkgo_bonsai':
        drawGinkgoBonsai(ctx, plant, s, lw, stage, sway, opts.time);
        break;
      case 'lily_of_valley':
        drawLilyOfValley(ctx, plant, s, lw, stage, sway);
        break;
      case 'lavender':
        drawLavender(ctx, plant, s, lw, stage, sway);
        break;
      case 'pink_rose':
        drawPinkRose(ctx, plant, s, lw, stage, sway);
        break;
      case 'monstera':
        drawMonstera(ctx, plant, s, lw, stage, sway);
        break;
      case 'phalaenopsis':
        drawPhalaenopsis(ctx, plant, s, lw, stage, sway);
        break;
      case 'white_daisy':
        drawDaisyBush(ctx, plant, s, lw, stage, sway, false);
        break;
      case 'marguerite':
        drawDaisyBush(ctx, plant, s, lw, stage, sway, true);
        break;
      case 'flowering_cactus':
        drawFloweringCactus(ctx, plant, s, lw, stage, sway);
        break;
      case 'plumbago':
        drawPlumbago(ctx, plant, s, lw, stage, sway);
        break;
      case 'osmanthus':
        drawOsmanthus(ctx, plant, s, lw, stage, sway);
        break;
      case 'red_tulip':
        drawRedTulip(ctx, plant, s, lw, stage, sway);
        break;
      case 'hyacinth':
        drawHyacinth(ctx, plant, s, lw, stage, sway);
        break;
      case 'haworthia':
        drawHaworthia(ctx, plant, s, lw, stage, sway);
        break;
      case 'anthurium':
        drawAnthurium(ctx, plant, s, lw, stage, sway);
        break;
      default:
        drawDaisyBush(ctx, plant, s, lw, stage, sway, false);
        break;
    }
  }

  if (opts.careEvent && stage >= 1) {
    drawCareEvent(ctx, opts.careEvent, s, lw, opts.time, opts.phase);
  }

  if (opts.waterSparkle && opts.waterSparkle > 0) {
    drawWaterSparkles(ctx, s, opts.waterSparkle, opts.time);
  }

  ctx.restore();
}

/** Shared hand-inked stem (warm sepia outer contour + colored inner core for thick stems) */
function drawInkedStem(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  thickness: number,
  stemColor: string,
  lw: number,
): void {
  if (thickness >= 3.0) {
    setInkStroke(ctx, thickness + lw * 1.45, INK_DARK);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();

    setInkStroke(ctx, thickness, stemColor);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  } else {
    setInkStroke(ctx, Math.max(thickness, lw * 1.05), INK_DARK);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();

    setInkStroke(ctx, Math.max(1.0, thickness * 0.72), stemColor);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  }
}

/** Shared hand-inked botanical leaf: flat pastel fill + 1-side cel half-shade + crisp sepia outline & vein ribs */
function drawOrganicLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  wid: number,
  angle: number,
  color: string,
  lightColor: string,
  darkColor: string,
  lw = 1.65,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Flat warm watercolor leaf fill
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.28, -wid, len * 0.78, -wid * 0.76, len, 0);
  ctx.bezierCurveTo(len * 0.78, wid * 0.76, len * 0.28, wid, 0, 0);
  ctx.closePath();
  ctx.fill();

  // Clean 1-side cel shade on lower half of leaf
  ctx.save();
  ctx.clip();
  ctx.fillStyle = hexAlpha(darkColor, 0.28);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -wid * 0.04, len, 0);
  ctx.lineTo(len, wid * 1.2);
  ctx.lineTo(0, wid * 1.2);
  ctx.closePath();
  ctx.fill();

  // Subtle sunlit upper highlight ribbon
  ctx.fillStyle = hexAlpha(lightColor, 0.26);
  ctx.beginPath();
  ctx.ellipse(len * 0.45, -wid * 0.34, len * 0.28, wid * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Hand-inked outer sepia contour
  setInkStroke(ctx, lw, INK_DARK);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.28, -wid, len * 0.78, -wid * 0.76, len, 0);
  ctx.bezierCurveTo(len * 0.78, wid * 0.76, len * 0.28, wid, 0, 0);
  ctx.closePath();
  ctx.stroke();

  // Crisp botanical center midrib + side vein ticks
  setInkStroke(ctx, Math.max(0.9, lw * 0.62), INK_MID);
  ctx.beginPath();
  ctx.moveTo(len * 0.08, 0);
  ctx.quadraticCurveTo(len * 0.5, -wid * 0.05, len * 0.84, 0);
  if (wid > 8) {
    ctx.moveTo(len * 0.36, -wid * 0.02);
    ctx.lineTo(len * 0.52, -wid * 0.36);
    ctx.moveTo(len * 0.36, wid * 0.02);
    ctx.lineTo(len * 0.52, wid * 0.36);
  }
  ctx.stroke();
  ctx.restore();
}

/** Stage 0: Cute hand-inked sprouting cotyledons */
function drawSproutStage(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  sway: number,
): void {
  const { palette, category } = plant;
  ctx.save();
  ctx.rotate(sway * 1.1);

  if (category === '多肉') {
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = i === 0 ? palette.leafLight : palette.leaf;
      ctx.beginPath();
      ctx.ellipse(i * 6.5 * s, (-6 - (1 - Math.abs(i)) * 4) * s, 5.4 * s, 8.6 * s, i * 0.35, 0, Math.PI * 2);
      ctx.fill();
      setInkStroke(ctx, lw * 0.9, INK_DARK);
      ctx.stroke();
    }
  } else {
    drawInkedStem(ctx, 0, 0, -3 * s, -11 * s, 0, -19 * s, (category === '木本' ? 3.2 : 2.3) * s, palette.stem, lw);
    drawOrganicLeaf(ctx, 0, -19 * s, 14 * s, 6.4 * s, -2.55, palette.leaf, palette.leafLight, palette.leafDark, lw * 0.9);
    drawOrganicLeaf(ctx, 0, -19 * s, 14 * s, 6.4 * s, -0.58, palette.leaf, palette.leafLight, palette.leafDark, lw * 0.9);
  }
  ctx.restore();
}

// 1. 绿萝垂蔓 (Trailing heart leaves — Tabikaeru-inspired vine charm!)
function drawPothos(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
  rimHalfW: number,
): void {
  const { palette } = plant;
  const drawHeartLeaf = (lx: number, ly: number, sz: number, rot: number, marbled: boolean) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = marbled ? palette.leafLight : palette.leaf;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-sz * 0.92, -sz * 0.35, -sz * 1.06, sz * 0.72, 0, sz * 1.38);
    ctx.bezierCurveTo(sz * 1.06, sz * 0.72, sz * 0.92, -sz * 0.35, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Clean cel half-shade
    ctx.save();
    ctx.clip();
    ctx.fillStyle = CEL_SHADOW;
    ctx.fillRect(0, -sz * 0.4, sz * 1.2, sz * 1.9);
    ctx.restore();

    setInkStroke(ctx, lw * 0.92, INK_DARK);
    ctx.stroke();

    // Central vein line
    setInkStroke(ctx, lw * 0.58, INK_MID);
    ctx.beginPath();
    ctx.moveTo(0, sz * 0.14);
    ctx.lineTo(0, sz * 1.05);
    ctx.stroke();
    ctx.restore();
  };

  const crownCount = stage === 1 ? 5 : stage === 2 ? 8 : 11;
  for (let i = 0; i < crownCount; i++) {
    const t = (i / Math.max(1, crownCount - 1)) * 2 - 1;
    const h = (26 + (1 - Math.abs(t)) * 24) * s * (stage === 1 ? 0.75 : 1);
    const tx = t * 24 * s + sway * 18 * s;
    drawInkedStem(ctx, t * 6 * s, 0, t * 14 * s, -h * 0.65, tx, -h, 2.0 * s, palette.stem, lw * 0.85);
    drawHeartLeaf(tx, -h, (11 + (i % 3) * 2) * s, t * 0.85 + Math.PI, i % 2 === 0);
  }

  if (stage >= 2) {
    const vines = stage === 3
      ? [
          { startX: -rimHalfW * 0.72, len: 86 * s, dir: -1, leaves: 6 },
          { startX: -rimHalfW * 0.18, len: 68 * s, dir: -0.35, leaves: 5 },
          { startX: rimHalfW * 0.35, len: 92 * s, dir: 0.55, leaves: 6 },
          { startX: rimHalfW * 0.78, len: 74 * s, dir: 1, leaves: 5 },
        ]
      : [
          { startX: -rimHalfW * 0.65, len: 52 * s, dir: -0.85, leaves: 4 },
          { startX: rimHalfW * 0.58, len: 56 * s, dir: 0.75, leaves: 4 },
        ];

    for (const v of vines) {
      const endX = v.startX + v.dir * 16 * s + sway * 52 * s;
      setInkStroke(ctx, 2.2 * s, INK_DARK);
      ctx.beginPath();
      ctx.moveTo(v.startX * 0.65, -4 * s);
      ctx.bezierCurveTo(
        v.startX * 1.12,
        -6 * s,
        v.startX + v.dir * 12 * s + sway * 24 * s,
        v.len * 0.45,
        endX,
        v.len,
      );
      ctx.stroke();

      for (let k = 1; k <= v.leaves; k++) {
        const u = k / v.leaves;
        const lx = v.startX * (1 - u * 0.1) + v.dir * 14 * s * u + sway * 48 * s * u * u;
        const ly = u * v.len;
        const side = k % 2 === 0 ? 1 : -1;
        drawHeartLeaf(lx + side * 4 * s, ly, (12.5 - u * 3.2) * s, side * 0.55 + sway * 0.7, k % 2 === 1);
      }
    }
  }
}

// 2. 常春藤
function drawEnglishIvy(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
  rimHalfW: number,
): void {
  const { palette } = plant;
  const drawIvyLeaf = (lx: number, ly: number, sz: number, rot: number, alt: boolean) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = alt ? palette.leafLight : palette.leaf;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-sz * 0.8, sz * 0.25);
    ctx.lineTo(-sz * 0.55, sz * 0.72);
    ctx.lineTo(0, sz * 1.15);
    ctx.lineTo(sz * 0.55, sz * 0.72);
    ctx.lineTo(sz * 0.8, sz * 0.25);
    ctx.closePath();
    ctx.fill();
    setInkStroke(ctx, lw * 0.88, INK_DARK);
    ctx.stroke();

    setInkStroke(ctx, lw * 0.52, INK_MID);
    ctx.beginPath();
    ctx.moveTo(0, sz * 0.1);
    ctx.lineTo(0, sz * 0.88);
    ctx.moveTo(0, sz * 0.22);
    ctx.lineTo(-sz * 0.48, sz * 0.36);
    ctx.moveTo(0, sz * 0.22);
    ctx.lineTo(sz * 0.48, sz * 0.36);
    ctx.stroke();
    ctx.restore();
  };

  const tufts = stage === 1 ? 6 : 10;
  for (let i = 0; i < tufts; i++) {
    const t = (i / (tufts - 1)) * 2 - 1;
    const tx = t * 24 * s + sway * 14 * s;
    const ty = (-14 - (1 - Math.abs(t)) * 22) * s * (stage === 1 ? 0.75 : 1);
    drawIvyLeaf(tx, ty, 10.5 * s, t * 0.8 + Math.PI, i % 2 === 0);
  }

  if (stage >= 2) {
    const runners = stage === 3 ? [-0.82, -0.32, 0.24, 0.78] : [-0.65, 0.62];
    for (const r of runners) {
      const len = (stage === 3 ? 88 : 54) * s * (0.85 + Math.abs(r) * 0.22);
      const sx = r * rimHalfW;
      setInkStroke(ctx, 2.0 * s, INK_DARK);
      ctx.beginPath();
      ctx.moveTo(sx * 0.6, -4 * s);
      ctx.quadraticCurveTo(sx * 1.05 + sway * 24 * s, len * 0.45, sx + r * 12 * s + sway * 48 * s, len);
      ctx.stroke();
      const count = stage === 3 ? 7 : 4;
      for (let k = 1; k <= count; k++) {
        const u = k / count;
        const lx = sx + r * 10 * s * u + sway * 42 * s * u * u;
        const ly = u * len;
        drawIvyLeaf(lx, ly, (11 - u * 2.8) * s, (k % 2 === 0 ? 0.5 : -0.5) + sway, k % 2 === 0);
      }
    }
  }
}

// 3. 向日葵
function drawSunflower(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 56 : stage === 2 ? 92 : 114) * s;
  const topX = sway * 45 * s;

  drawInkedStem(ctx, 0, 2 * s, topX * 0.35, -h * 0.5, topX, -h, (stage === 1 ? 4.0 : 5.0) * s, palette.stem, lw);

  drawOrganicLeaf(ctx, topX * 0.28, -h * 0.34, 34 * s, 15 * s, -2.55 + sway * 0.6, palette.leaf, palette.leafLight, palette.leafDark, lw);
  drawOrganicLeaf(ctx, topX * 0.38, -h * 0.45, 36 * s, 15 * s, -0.52 + sway * 0.6, palette.leaf, palette.leafLight, palette.leafDark, lw);
  if (stage >= 2) {
    drawOrganicLeaf(ctx, topX * 0.62, -h * 0.68, 28 * s, 12 * s, -2.35 + sway, palette.leaf, palette.leafLight, palette.leafDark, lw * 0.92);
    drawOrganicLeaf(ctx, topX * 0.7, -h * 0.75, 26 * s, 11 * s, -0.75 + sway, palette.leaf, palette.leafLight, palette.leafDark, lw * 0.92);
  }

  if (stage === 3) {
    const bx = -24 * s + sway * 34 * s;
    const by = -h * 0.72;
    drawInkedStem(ctx, topX * 0.4, -h * 0.42, -14 * s, -h * 0.58, bx, by, 3.0 * s, palette.stem, lw * 0.85);
    drawSunflowerHead(ctx, bx, by, 17 * s, lw * 0.85, palette, sway - 0.15);
  }

  if (stage === 2) {
    ctx.save();
    ctx.translate(topX, -h);
    ctx.rotate(sway);
    ctx.fillStyle = palette.bloom;
    ctx.beginPath();
    ctx.ellipse(0, -4 * s, 10 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    setInkStroke(ctx, lw, INK_DARK);
    ctx.stroke();

    ctx.fillStyle = palette.leaf;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(i * 4.2 * s, 1 * s, 4 * s, 9 * s, i * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (stage === 3) {
    drawSunflowerHead(ctx, topX, -h, 29 * s, lw, palette, sway + 0.08);
  }
}

function drawSunflowerHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  lw: number,
  palette: PlantDef['palette'],
  rot: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  const petals = 14;
  // Back warm honey petals
  for (let i = 0; i < petals; i++) {
    const a = (i * Math.PI * 2) / petals + Math.PI / petals;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = palette.bloomAccent;
    ctx.beginPath();
    ctx.ellipse(r * 0.72, 0, r * 0.45, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    setInkStroke(ctx, lw * 0.82, INK_DARK);
    ctx.stroke();
    ctx.restore();
  }
  // Front pastel yellow petals
  for (let i = 0; i < petals; i++) {
    const a = (i * Math.PI * 2) / petals;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = palette.bloom;
    ctx.beginPath();
    ctx.ellipse(r * 0.74, 0, r * 0.46, r * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();
    setInkStroke(ctx, lw * 0.85, INK_DARK);
    ctx.stroke();
    ctx.restore();
  }

  // Warm cocoa seed disc with crisp crosshatch seed pattern
  ctx.fillStyle = palette.center;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
  ctx.fill();
  setInkStroke(ctx, lw * 0.95, INK_DARK);
  ctx.stroke();

  // Warm butter-yellow pollen dots
  ctx.fillStyle = '#f6dc8d';
  for (let i = 0; i < 12; i++) {
    const a = i * 2.39996;
    const rad = Math.sqrt(i / 12) * r * 0.34;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rad, Math.sin(a) * rad, r * 0.052, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// 4. 熊童子多肉
function drawBearPaw(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const drawPaw = (px: number, py: number, sz: number, angle: number, hasClaws: boolean) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);

    ctx.fillStyle = palette.leaf;
    ctx.beginPath();
    ctx.moveTo(-sz * 0.28, 0);
    ctx.bezierCurveTo(-sz * 0.74, -sz * 0.45, -sz * 0.64, -sz * 1.1, -sz * 0.34, -sz * 1.16);
    ctx.quadraticCurveTo(-sz * 0.18, -sz * 1.32, 0, -sz * 1.16);
    ctx.quadraticCurveTo(sz * 0.18, -sz * 1.32, sz * 0.34, -sz * 1.16);
    ctx.bezierCurveTo(sz * 0.64, -sz * 1.1, sz * 0.74, -sz * 0.45, sz * 0.28, 0);
    ctx.closePath();
    ctx.fill();

    // Soft 1-side cel shadow
    ctx.save();
    ctx.clip();
    ctx.fillStyle = CEL_SHADOW;
    ctx.fillRect(sz * 0.06, -sz * 1.35, sz * 0.8, sz * 1.45);
    ctx.restore();

    setInkStroke(ctx, lw * 0.92, INK_DARK);
    ctx.stroke();

    if (hasClaws) {
      ctx.fillStyle = palette.bloom;
      for (const cx of [-0.34, 0, 0.34]) {
        ctx.beginPath();
        ctx.arc(cx * sz, -sz * 1.18, sz * 0.13, 0, Math.PI * 2);
        ctx.fill();
        setInkStroke(ctx, lw * 0.6, INK_DARK);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  ctx.save();
  ctx.rotate(sway * 0.55);
  const stems =
    stage === 1
      ? [
          { x: -9, h: 24 },
          { x: 9, h: 28 },
        ]
      : stage === 2
        ? [
            { x: -13, h: 32 },
            { x: 11, h: 36 },
          ]
        : [
            { x: -18, h: 34 },
            { x: 0, h: 48 },
            { x: 18, h: 36 },
          ];

  for (const st of stems) {
    drawInkedStem(ctx, st.x * 0.4 * s, 2 * s, st.x * 0.8 * s, -st.h * 0.5 * s, st.x * s, -st.h * s, 3.8 * s, palette.stem, lw);
    drawPaw(st.x * s - 4 * s, -st.h * 0.5 * s, 14 * s, -0.75, stage >= 2);
    drawPaw(st.x * s + 4 * s, -st.h * 0.55 * s, 14 * s, 0.72, stage >= 2);
    drawPaw(st.x * s - 2 * s, -st.h * 0.92 * s, 16 * s, -0.32, stage >= 2);
    drawPaw(st.x * s + 3 * s, -st.h * 0.94 * s, 15.5 * s, 0.38, stage >= 2);
  }

  if (stage === 3) {
    drawInkedStem(ctx, 2 * s, -48 * s, 10 * s, -68 * s, 18 * s + sway * 16 * s, -74 * s, 1.8 * s, palette.stem, lw * 0.8);
    ctx.fillStyle = palette.bloomAccent;
    ctx.beginPath();
    ctx.arc(18 * s + sway * 16 * s, -74 * s, 5.8 * s, 0, Math.PI * 2);
    ctx.fill();
    setInkStroke(ctx, lw * 0.8, INK_DARK);
    ctx.stroke();
    ctx.fillStyle = palette.center;
    ctx.beginPath();
    ctx.arc(18 * s + sway * 16 * s, -74 * s, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// 5. 樱花微盆景
function drawSakuraBonsai(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
  time: number,
): void {
  const { palette } = plant;
  const hScale = stage === 1 ? 0.65 : stage === 2 ? 0.88 : 1.0;

  // Hand-inked sculpted gnarled bonsai trunk (dark outline then warm bark fill)
  const traceTrunk = () => {
    ctx.beginPath();
    ctx.moveTo(-2 * s, 3 * s);
    ctx.bezierCurveTo(-14 * s, -22 * s * hScale, 18 * s, -42 * s * hScale, 4 * s + sway * 12 * s, -72 * s * hScale);
  };
  setInkStroke(ctx, 8.6 * s * hScale + lw * 2, INK_DARK);
  traceTrunk();
  ctx.stroke();
  setInkStroke(ctx, 8.0 * s * hScale, palette.stem);
  traceTrunk();
  ctx.stroke();

  // Hand-inked branches
  const traceBranches = () => {
    ctx.beginPath();
    ctx.moveTo(-3 * s, -36 * s * hScale);
    ctx.quadraticCurveTo(-24 * s, -48 * s * hScale, -38 * s + sway * 16 * s, -60 * s * hScale);
    ctx.moveTo(8 * s, -48 * s * hScale);
    ctx.quadraticCurveTo(28 * s, -54 * s * hScale, 40 * s + sway * 18 * s, -66 * s * hScale);
    ctx.moveTo(4 * s + sway * 12 * s, -70 * s * hScale);
    ctx.quadraticCurveTo(-10 * s, -86 * s * hScale, -16 * s + sway * 20 * s, -94 * s * hScale);
  };
  setInkStroke(ctx, 4.6 * s * hScale + lw * 1.6, INK_DARK);
  traceBranches();
  ctx.stroke();
  setInkStroke(ctx, 4.2 * s * hScale, palette.stem);
  traceBranches();
  ctx.stroke();

  const leaves: Array<[number, number, number]> = [
    [-34, -56, -2.6],
    [35, -62, -0.5],
    [-12, -88, -2.1],
    [14, -84, -0.9],
  ];
  for (const [lx, ly, ang] of leaves) {
    drawOrganicLeaf(
      ctx,
      lx * s * hScale + sway * 16 * s,
      ly * s * hScale,
      14 * s,
      5.5 * s,
      ang + sway,
      palette.leaf,
      palette.leafLight,
      palette.leafDark,
      lw * 0.82,
    );
  }

  // Hand-inked scalloped sakura blossom cloud clusters
  if (stage >= 2) {
    const clusters: Array<[number, number, number, string]> =
      stage === 3
        ? [
            [-36, -63, 15, palette.bloomAccent],
            [33, -68, 16, palette.bloomAccent],
            [-14, -76, 17, palette.bloom],
            [18, -82, 18, palette.bloom],
            [-4, -95, 19, '#f9dde3'],
            [-26, -74, 15, palette.bloom],
            [24, -64, 14, '#f9dde3'],
          ]
        : [
            [-28, -56, 11, palette.bloomAccent],
            [-10, -74, 12, palette.bloom],
            [8, -78, 13, '#f9dde3'],
            [26, -60, 11, palette.bloomAccent],
          ];

    // Draw back sepia cloud silhouette first so inner puff overlaps stay seamless & hand-inked!
    for (const [cx, cy, cr] of clusters) {
      const bx = cx * s * hScale + sway * 20 * s;
      const by = cy * s * hScale;
      ctx.fillStyle = INK_DARK;
      ctx.beginPath();
      ctx.ellipse(bx, by, cr * 1.15 * s + lw, cr * 0.88 * s + lw, cx * 0.01, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const [cx, cy, cr, col] of clusters) {
      const bx = cx * s * hScale + sway * 20 * s;
      const by = cy * s * hScale;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(bx, by, cr * 1.13 * s, cr * 0.86 * s, cx * 0.01, 0, Math.PI * 2);
      ctx.fill();
    }

    if (stage === 3) {
      const blossomSpots: Array<[number, number, number]> = [
        [-36, -63, 5.0],
        [-20, -86, 5.4],
        [-3, -95, 5.6],
        [16, -84, 5.2],
        [33, -69, 4.9],
        [-8, -74, 4.6],
      ];
      for (const [fx, fy, fr] of blossomSpots) {
        drawTinySakura(ctx, fx * s * hScale + sway * 20 * s, fy * s * hScale, fr * s, lw * 0.65, palette);
      }

      // Falling hand-inked sakura petals
      for (let i = 0; i < 4; i++) {
        const pCycle = (time * 0.25 + i * 0.27) % 1;
        const px = (-26 + i * 18 + Math.sin(time * 1.6 + i * 2) * 15) * s;
        const py = (-78 + pCycle * 86) * s;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - pCycle);
        ctx.translate(px, py);
        ctx.rotate(time * 1.3 + i);
        ctx.fillStyle = '#f8d2dc';
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.8 * s, 2.2 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        setInkStroke(ctx, 0.9 * s, INK_MID);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
}

function drawTinySakura(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  lw: number,
  palette: PlantDef['palette'],
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#fff5f7';
  setInkStroke(ctx, lw, INK_MID);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.5, r * 0.34, a, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = palette.center;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 6. 银杏小盆景
function drawGinkgoBonsai(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
  time: number,
): void {
  const { palette } = plant;
  const hScale = stage === 1 ? 0.65 : stage === 2 ? 0.88 : 1.0;

  const traceTrunk = () => {
    ctx.beginPath();
    ctx.moveTo(2 * s, 3 * s);
    ctx.bezierCurveTo(16 * s, -24 * s * hScale, -16 * s, -46 * s * hScale, -4 * s + sway * 14 * s, -78 * s * hScale);
  };
  setInkStroke(ctx, 8.2 * s * hScale + lw * 2, INK_DARK);
  traceTrunk();
  ctx.stroke();
  setInkStroke(ctx, 7.6 * s * hScale, palette.stem);
  traceTrunk();
  ctx.stroke();

  const traceBranches = () => {
    ctx.beginPath();
    ctx.moveTo(-4 * s, -42 * s * hScale);
    ctx.quadraticCurveTo(-28 * s, -52 * s * hScale, -38 * s + sway * 16 * s, -66 * s * hScale);
    ctx.moveTo(4 * s, -54 * s * hScale);
    ctx.quadraticCurveTo(28 * s, -60 * s * hScale, 36 * s + sway * 16 * s, -74 * s * hScale);
  };
  setInkStroke(ctx, 4.2 * s * hScale + lw * 1.6, INK_DARK);
  traceBranches();
  ctx.stroke();
  setInkStroke(ctx, 3.8 * s * hScale, palette.stem);
  traceBranches();
  ctx.stroke();

  const drawFan = (fx: number, fy: number, r: number, rot: number, bright: boolean) => {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(rot);
    ctx.fillStyle = bright ? palette.leafLight : palette.leaf;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, -Math.PI * 0.82, -Math.PI * 0.18);
    ctx.closePath();
    ctx.fill();
    setInkStroke(ctx, lw * 0.85, INK_DARK);
    ctx.stroke();

    // Little fan rib line
    setInkStroke(ctx, lw * 0.52, INK_MID);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r * 0.82);
    ctx.stroke();
    ctx.restore();
  };

  const fanCoords: Array<[number, number, number, number]> =
    stage === 1
      ? [
          [-16, -42, 12, -0.5],
          [0, -52, 13, 0.05],
          [16, -44, 12, 0.5],
        ]
      : [
          [-38, -66, 15, -0.7],
          [-26, -74, 16, -0.35],
          [-12, -88, 17, -0.15],
          [4, -92, 18, 0.12],
          [20, -82, 16, 0.4],
          [34, -72, 15, 0.65],
          [-4, -70, 15, -0.1],
          [14, -64, 14, 0.25],
        ];

  fanCoords.forEach(([fx, fy, r, rot], i) => {
    drawFan(
      fx * s * hScale + sway * 18 * s,
      fy * s * hScale,
      r * s * (stage === 3 ? 1.12 : 0.92),
      rot + sway,
      i % 2 === 0,
    );
  });

  if (stage === 3) {
    for (let i = 0; i < 2; i++) {
      const pCycle = (time * 0.22 + i * 0.52) % 1;
      const px = (-14 + i * 32 + Math.sin(time * 1.5 + i) * 12) * s;
      const py = (-66 + pCycle * 70) * s;
      drawFan(px, py, 6.5 * s, time + i, true);
    }
  }
}

// 7. 铃兰
function drawLilyOfValley(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 0.68 : stage === 2 ? 0.88 : 1.0) * s;

  drawOrganicLeaf(ctx, -6 * s, 0, 74 * h, 17 * h, -1.88 + sway * 0.6, palette.leaf, palette.leafLight, palette.leafDark, lw);
  drawOrganicLeaf(ctx, 5 * s, 0, 78 * h, 18 * h, -1.25 + sway * 0.6, palette.leaf, palette.leafLight, palette.leafDark, lw);
  drawOrganicLeaf(ctx, -12 * s, 2 * s, 58 * h, 14 * h, -2.18 + sway * 0.5, palette.leafDark, palette.leaf, palette.leafDark, lw);

  if (stage >= 2) {
    const stems = stage === 3 ? [-1, 1] : [1];
    for (const dir of stems) {
      setInkStroke(ctx, 2.2 * s, INK_DARK);
      ctx.beginPath();
      ctx.moveTo(dir * 2 * s, 0);
      ctx.bezierCurveTo(
        dir * 4 * s,
        -52 * h,
        dir * 18 * s + sway * 24 * s,
        -88 * h,
        dir * 34 * s + sway * 36 * s,
        -76 * h,
      );
      ctx.stroke();

      const bells = stage === 3 ? 5 : 3;
      for (let i = 0; i < bells; i++) {
        const u = 0.42 + (i / (bells - 1)) * 0.56;
        const bx = dir * (6 + u * 28) * s + sway * (28 * u) * s;
        const by = (-50 - Math.sin(u * Math.PI) * 32) * h;
        ctx.fillStyle = palette.bloom;
        ctx.beginPath();
        ctx.arc(bx, by + 5 * s, (stage === 3 ? 5.6 : 4.0) * s, Math.PI, 0);
        ctx.lineTo(bx + (stage === 3 ? 6.2 : 4.4) * s, by + 10.5 * s);
        ctx.lineTo(bx - (stage === 3 ? 6.2 : 4.4) * s, by + 10.5 * s);
        ctx.closePath();
        ctx.fill();
        setInkStroke(ctx, lw * 0.82, INK_DARK);
        ctx.stroke();
      }
    }
  }
}

// 8. 薰衣草
function drawLavender(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const stalks = stage === 1 ? 5 : stage === 2 ? 7 : 9;

  for (let i = 0; i < 8; i++) {
    const t = (i / 7) * 2 - 1;
    drawOrganicLeaf(
      ctx,
      t * 10 * s,
      0,
      (34 + (1 - Math.abs(t)) * 12) * s,
      4.0 * s,
      -Math.PI / 2 + t * 0.72 + sway * 0.5,
      palette.leaf,
      palette.leafLight,
      palette.leafDark,
      lw * 0.78,
    );
  }

  for (let i = 0; i < stalks; i++) {
    const t = (i / (stalks - 1)) * 2 - 1;
    const h = (stage === 1 ? 48 : stage === 2 ? 78 : 96) * s * (0.86 + (1 - Math.abs(t)) * 0.18);
    const tipX = t * 32 * s + sway * 38 * s;

    drawInkedStem(ctx, t * 9 * s, 0, t * 18 * s, -h * 0.55, tipX, -h, 1.8 * s, palette.stem, lw * 0.8);

    if (stage >= 2) {
      const tiers = stage === 3 ? 6 : 3;
      for (let k = 0; k < tiers; k++) {
        const fy = -h + k * 5.8 * s;
        const fx = tipX * (1 - k * 0.055);
        ctx.fillStyle = k % 2 === 0 ? palette.bloom : palette.bloomAccent;
        setInkStroke(ctx, lw * 0.68, INK_DARK);
        ctx.beginPath();
        ctx.ellipse(fx - 2.6 * s, fy, 3.2 * s, 4.2 * s, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(fx + 2.6 * s, fy, 3.2 * s, 4.2 * s, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
}

// 9. 粉月季
function drawPinkRose(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 52 : stage === 2 ? 78 : 92) * s;

  const stems = [
    { x: -20, y: -h * 0.82, r: 15 },
    { x: 2, y: -h, r: 18 },
    { x: 22, y: -h * 0.78, r: 14 },
  ];

  stems.forEach((st, idx) => {
    if (stage === 1 && idx !== 1) return;
    const tx = st.x * s + sway * 32 * s;
    drawInkedStem(ctx, st.x * 0.25 * s, 0, st.x * 0.65 * s, st.y * 0.55, tx, st.y, 2.5 * s, palette.stem, lw * 0.85);

    drawOrganicLeaf(ctx, tx * 0.52, st.y * 0.45, 20 * s, 8.5 * s, -2.5 + sway, palette.leaf, palette.leafLight, palette.leafDark, lw * 0.85);
    drawOrganicLeaf(ctx, tx * 0.6, st.y * 0.62, 19 * s, 8 * s, -0.55 + sway, palette.leaf, palette.leafLight, palette.leafDark, lw * 0.85);

    if (stage === 2) {
      ctx.fillStyle = palette.bloom;
      ctx.beginPath();
      ctx.ellipse(tx, st.y - 4 * s, 6.8 * s, 9 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      setInkStroke(ctx, lw * 0.85, INK_DARK);
      ctx.stroke();
    } else if (stage === 3) {
      drawSwirlRose(ctx, tx, st.y, st.r * s, lw * 0.85, palette);
    }
  });
}

function drawSwirlRose(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  lw: number,
  palette: PlantDef['palette'],
): void {
  ctx.save();
  ctx.translate(x, y);
  setInkStroke(ctx, lw, INK_DARK);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    ctx.fillStyle = i % 2 === 0 ? palette.bloom : '#f8d5dd';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 + 0.35;
    ctx.fillStyle = palette.bloomAccent;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = palette.center;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// 10. 龟背竹 (Crisp hand-inked botanical split fronds!)
function drawMonstera(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const drawSplitLeaf = (lx: number, ly: number, sz: number, rot: number, split: boolean) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);

    ctx.fillStyle = palette.leaf;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-sz * 0.95, -sz * 0.1, -sz * 1.05, -sz * 0.95, 0, -sz * 1.45);
    ctx.bezierCurveTo(sz * 1.05, -sz * 0.95, sz * 0.95, -sz * 0.1, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Right-half cel shadow
    ctx.save();
    ctx.clip();
    ctx.fillStyle = CEL_SHADOW;
    ctx.fillRect(0, -sz * 1.5, sz * 1.2, sz * 1.6);
    ctx.restore();

    setInkStroke(ctx, lw, INK_DARK);
    ctx.stroke();

    // Hand-inked fenestration slits
    if (split) {
      setInkStroke(ctx, sz * 0.1, '#f4ebd9');
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * sz * 0.28, -sz * 0.48);
        ctx.lineTo(side * sz * 0.8, -sz * 0.56);
        ctx.moveTo(side * sz * 0.24, -sz * 0.86);
        ctx.lineTo(side * sz * 0.7, -sz * 0.96);
        ctx.stroke();
      }
      setInkStroke(ctx, lw * 0.65, INK_DARK);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * sz * 0.28, -sz * 0.48);
        ctx.lineTo(side * sz * 0.78, -sz * 0.56);
        ctx.moveTo(side * sz * 0.24, -sz * 0.86);
        ctx.lineTo(side * sz * 0.68, -sz * 0.96);
        ctx.stroke();
      }
    }

    setInkStroke(ctx, lw * 0.7, INK_MID);
    ctx.beginPath();
    ctx.moveTo(0, -sz * 0.06);
    ctx.lineTo(0, -sz * 1.25);
    ctx.stroke();
    ctx.restore();
  };

  const fronds =
    stage === 1
      ? [
          { x: -16, y: -42, sz: 22, rot: -0.45 },
          { x: 14, y: -48, sz: 24, rot: 0.4 },
        ]
      : stage === 2
        ? [
            { x: -28, y: -56, sz: 28, rot: -0.62 },
            { x: 0, y: -76, sz: 32, rot: 0.04 },
            { x: 26, y: -58, sz: 28, rot: 0.58 },
          ]
        : [
            { x: -34, y: -52, sz: 30, rot: -0.74 },
            { x: -14, y: -86, sz: 36, rot: -0.22 },
            { x: 18, y: -82, sz: 34, rot: 0.26 },
            { x: 34, y: -48, sz: 28, rot: 0.75 },
          ];

  for (const f of fronds) {
    const tx = f.x * s + sway * 24 * s;
    const ty = f.y * s;
    drawInkedStem(ctx, f.x * 0.15 * s, 0, f.x * 0.45 * s, ty * 0.55, tx, ty, 3.0 * s, palette.stem, lw);
    drawSplitLeaf(tx, ty, f.sz * s, f.rot + sway * 0.8, stage >= 2);
  }
}

// 11. 蝴蝶兰
function drawPhalaenopsis(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  drawOrganicLeaf(ctx, -4 * s, 0, 38 * s, 14 * s, -2.55, palette.leaf, palette.leafLight, palette.leafDark, lw);
  drawOrganicLeaf(ctx, 4 * s, 0, 40 * s, 14 * s, -0.58, palette.leaf, palette.leafLight, palette.leafDark, lw);
  drawOrganicLeaf(ctx, -2 * s, -2 * s, 32 * s, 12 * s, -2.1, palette.leafDark, palette.leaf, palette.leafDark, lw);

  const archH = (stage === 1 ? 58 : stage === 2 ? 88 : 108) * s;
  setInkStroke(ctx, 2.8 * s + lw, INK_DARK);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-10 * s, -archH * 0.72, 10 * s + sway * 24 * s, -archH * 1.08, 34 * s + sway * 38 * s, -archH * 0.76);
  ctx.stroke();
  setInkStroke(ctx, 2.4 * s, palette.stem);
  ctx.stroke();

  if (stage >= 2) {
    const blooms = stage === 3 ? 4 : 2;
    for (let i = 0; i < blooms; i++) {
      const u = 0.46 + (i / Math.max(1, blooms - 1)) * 0.5;
      const bx = (-6 + u * 40) * s + sway * (32 * u) * s;
      const by = -archH * (0.76 + Math.sin(u * Math.PI) * 0.25);
      if (stage === 2) {
        ctx.fillStyle = palette.bloomAccent;
        ctx.beginPath();
        ctx.ellipse(bx, by, 5.5 * s, 7 * s, 0.3, 0, Math.PI * 2);
        ctx.fill();
        setInkStroke(ctx, lw * 0.85, INK_DARK);
        ctx.stroke();
      } else {
        drawOrchidBloom(ctx, bx, by, (14 - i * 1.4) * s, lw * 0.85, palette);
      }
    }
  }
}

function drawOrchidBloom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  lw: number,
  palette: PlantDef['palette'],
): void {
  ctx.save();
  ctx.translate(x, y);
  setInkStroke(ctx, lw, INK_DARK);
  ctx.fillStyle = palette.bloom;

  const petals: Array<[number, number, number, number, number]> = [
    [0, -r * 0.56, r * 0.42, r * 0.54, 0],
    [-r * 0.34, r * 0.48, r * 0.36, r * 0.44, 0.4],
    [r * 0.34, r * 0.48, r * 0.36, r * 0.44, -0.4],
    [-r * 0.62, -r * 0.05, r * 0.68, r * 0.46, -0.22],
    [r * 0.62, -r * 0.05, r * 0.68, r * 0.46, 0.22],
  ];
  for (const [px, py, rx, ry, rot] of petals) {
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = palette.center;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.14, r * 0.28, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f5da84';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 12 & 13. 白雏菊 / 玛格丽特
function drawDaisyBush(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
  isPinkMarguerite: boolean,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 46 : stage === 2 ? 68 : 80) * s;

  for (let i = 0; i < 9; i++) {
    const t = (i / 8) * 2 - 1;
    drawOrganicLeaf(
      ctx,
      t * 14 * s,
      -4 * s,
      (28 + (1 - Math.abs(t)) * 14) * s,
      6.5 * s,
      -Math.PI / 2 + t * 0.9 + sway * 0.5,
      palette.leaf,
      palette.leafLight,
      palette.leafDark,
      lw * 0.85,
    );
  }

  const flowers: Array<[number, number, number]> =
    stage === 3
      ? [
          [-26, -0.78, 12],
          [-10, -1.0, 14],
          [11, -0.96, 13.5],
          [27, -0.74, 11.5],
          [0, -0.7, 12.5],
        ]
      : stage === 2
        ? [
            [-14, -0.82, 8],
            [4, -0.95, 9],
            [18, -0.8, 8],
          ]
        : [];

  for (const [fx, fyRatio, fr] of flowers) {
    const tx = fx * s + sway * 28 * s;
    const ty = fyRatio * h;
    drawInkedStem(ctx, fx * 0.3 * s, 0, fx * 0.7 * s, ty * 0.5, tx, ty, 1.9 * s, palette.stem, lw * 0.8);

    if (stage === 2) {
      ctx.fillStyle = palette.bloom;
      ctx.beginPath();
      ctx.arc(tx, ty, 4.8 * s, 0, Math.PI * 2);
      ctx.fill();
      setInkStroke(ctx, lw * 0.8, INK_DARK);
      ctx.stroke();
    } else {
      const petals = 8;
      ctx.save();
      ctx.translate(tx, ty);
      setInkStroke(ctx, lw * 0.75, INK_DARK);
      for (let p = 0; p < petals; p++) {
        const a = (p * Math.PI * 2) / petals;
        ctx.fillStyle = isPinkMarguerite && p % 2 === 0 ? palette.bloomAccent : palette.bloom;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * fr * 0.58 * s, Math.sin(a) * fr * 0.58 * s, fr * 0.44 * s, fr * 0.24 * s, a, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = palette.center;
      ctx.beginPath();
      ctx.arc(0, 0, fr * 0.3 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

// 14. 开花仙人掌
function drawFloweringCactus(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const r = (stage === 1 ? 19 : stage === 2 ? 24 : 27) * s;

  ctx.save();
  ctx.rotate(sway * 0.3);

  if (stage >= 2) {
    ctx.fillStyle = palette.leafDark;
    ctx.beginPath();
    ctx.ellipse(r * 0.88, -r * 0.65, r * 0.46, r * 0.54, 0.2, 0, Math.PI * 2);
    ctx.fill();
    setInkStroke(ctx, lw, INK_DARK);
    ctx.stroke();
  }

  ctx.fillStyle = palette.leaf;
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.95, r * 0.92, r * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = CEL_SHADOW;
  ctx.fillRect(r * 0.2, -r * 2.1, r, r * 2.3);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  ctx.stroke();

  // Vertical hand-inked ribs + tiny V spine ticks
  setInkStroke(ctx, lw * 0.72, INK_MID);
  for (const rx of [-0.46, 0, 0.46]) {
    ctx.beginPath();
    ctx.moveTo(rx * r * 0.7, -r * 1.9);
    ctx.quadraticCurveTo(rx * r * 1.12, -r * 0.95, rx * r * 0.64, -2 * s);
    ctx.stroke();

    for (let y = 0.26; y <= 0.78; y += 0.26) {
      const sx = rx * r * 0.9;
      const sy = -r * (0.2 + y * 1.5);
      ctx.beginPath();
      ctx.moveTo(sx - 2.2 * s, sy - 1.4 * s);
      ctx.lineTo(sx, sy);
      ctx.lineTo(sx + 2.2 * s, sy - 1.4 * s);
      ctx.stroke();
    }
  }

  if (stage >= 2) {
    const crown = stage === 3 ? [-12, 0, 12] : [0];
    setInkStroke(ctx, lw * 0.78, INK_DARK);
    for (const cx of crown) {
      const cy = -r * 1.98 + Math.abs(cx) * 0.2;
      if (stage === 2) {
        ctx.fillStyle = palette.bloom;
        ctx.beginPath();
        ctx.arc(cx * s, cy, 5.5 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        for (let p = 0; p < 6; p++) {
          const a = (p * Math.PI * 2) / 6;
          ctx.fillStyle = p % 2 === 0 ? palette.bloom : palette.bloomAccent;
          ctx.beginPath();
          ctx.ellipse(cx * s + Math.cos(a) * 5.2 * s, cy + Math.sin(a) * 5.2 * s, 4.4 * s, 2.6 * s, a, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = palette.center;
        ctx.beginPath();
        ctx.arc(cx * s, cy, 2.8 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// 15. 蓝雪花
function drawPlumbago(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 52 : stage === 2 ? 78 : 92) * s;

  const branches: Array<[number, number]> = [
    [-26, -h * 0.74],
    [-8, -h],
    [16, -h * 0.92],
    [30, -h * 0.66],
  ];

  branches.forEach(([bx, by], i) => {
    if (stage === 1 && i > 1) return;
    const tx = bx * s + sway * 30 * s;
    drawInkedStem(ctx, bx * 0.2 * s, 0, bx * 0.6 * s, by * 0.5, tx, by, 2.0 * s, palette.stem, lw * 0.8);

    drawOrganicLeaf(ctx, tx * 0.55, by * 0.5, 16 * s, 6.5 * s, -2.4 + sway, palette.leaf, palette.leafLight, palette.leafDark, lw * 0.82);
    drawOrganicLeaf(ctx, tx * 0.65, by * 0.68, 15 * s, 6 * s, -0.6 + sway, palette.leaf, palette.leafLight, palette.leafDark, lw * 0.82);

    if (stage >= 2) {
      const count = stage === 3 ? 6 : 3;
      setInkStroke(ctx, lw * 0.72, INK_DARK);
      for (let k = 0; k < count; k++) {
        const a = (k * Math.PI * 2) / count;
        const fx = tx + Math.cos(a) * (stage === 3 ? 9 : 4.5) * s;
        const fy = by + Math.sin(a) * (stage === 3 ? 8 : 4.5) * s;
        for (let p = 0; p < 5; p++) {
          const pa = (p * Math.PI * 2) / 5;
          ctx.fillStyle = p % 2 === 0 ? palette.bloom : palette.bloomAccent;
          ctx.beginPath();
          ctx.ellipse(fx + Math.cos(pa) * 3.8 * s, fy + Math.sin(pa) * 3.8 * s, 3.2 * s, 2.1 * s, pa, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = palette.center;
        ctx.beginPath();
        ctx.arc(fx, fy, 1.5 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

// 16. 金桂小株
function drawOsmanthus(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 54 : stage === 2 ? 78 : 94) * s;

  drawInkedStem(ctx, 0, 2 * s, -4 * s, -h * 0.45, sway * 16 * s, -h * 0.85, 4.4 * s, palette.stem, lw);

  const twigs: Array<[number, number]> = [
    [-26, -h * 0.62],
    [24, -h * 0.68],
    [-16, -h * 0.88],
    [16, -h * 0.92],
  ];
  for (const [bx, by] of twigs) {
    const tx = bx * s + sway * 24 * s;
    drawInkedStem(ctx, 0, by * 0.72, tx * 0.5, by * 0.88, tx, by, 2.2 * s, palette.stem, lw * 0.85);
    drawOrganicLeaf(ctx, tx, by, 20 * s, 7.5 * s, bx < 0 ? -2.4 + sway : -0.7 + sway, palette.leaf, palette.leafLight, palette.leafDark, lw * 0.85);
    drawOrganicLeaf(ctx, tx * 0.6, by * 0.86, 17 * s, 6.5 * s, bx < 0 ? -2.8 : -0.35, palette.leafDark, palette.leaf, palette.leafDark, lw * 0.85);

    if (stage >= 2) {
      const dots = stage === 3 ? 7 : 3;
      setInkStroke(ctx, lw * 0.65, INK_DARK);
      for (let k = 0; k < dots; k++) {
        const a = (k * Math.PI * 2) / dots;
        const ox = tx * 0.85 + Math.cos(a) * 8 * s;
        const oy = by + Math.sin(a) * 7 * s;
        ctx.fillStyle = k % 2 === 0 ? palette.bloom : palette.bloomAccent;
        ctx.beginPath();
        ctx.arc(ox, oy, 3.0 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
}

// 17. 红郁金香
function drawRedTulip(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 52 : stage === 2 ? 78 : 96) * s;

  drawOrganicLeaf(ctx, -10 * s, 2 * s, 72 * s, 11 * s, -1.9 + sway * 0.5, palette.leaf, palette.leafLight, palette.leafDark, lw);
  drawOrganicLeaf(ctx, 10 * s, 2 * s, 70 * s, 11 * s, -1.24 + sway * 0.5, palette.leaf, palette.leafLight, palette.leafDark, lw);

  const tulips =
    stage === 1
      ? [{ x: 0, h: h * 0.85 }]
      : [
          { x: -16, h: h * 0.86 },
          { x: 2, h },
          { x: 18, h: h * 0.82 },
        ];

  for (const t of tulips) {
    const tx = t.x * s + sway * 28 * s;
    drawInkedStem(ctx, t.x * 0.35 * s, 0, t.x * 0.65 * s, -t.h * 0.5, tx, -t.h, 2.8 * s, palette.stem, lw * 0.9);

    if (stage >= 2) {
      const open = stage === 3 ? 1.0 : 0.65;
      ctx.save();
      ctx.translate(tx, -t.h);
      ctx.rotate(t.x * 0.008 + sway * 0.8);
      setInkStroke(ctx, lw * 0.9, INK_DARK);

      ctx.fillStyle = palette.bloomAccent;
      ctx.beginPath();
      ctx.ellipse(0, -10 * s, 7.5 * s * open, 14 * s * open, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = palette.bloom;
      ctx.beginPath();
      ctx.ellipse(-5.2 * s * open, -8 * s, 7 * s * open, 13.5 * s * open, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(5.2 * s * open, -8 * s, 7 * s * open, 13.5 * s * open, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

// 18. 风信子
function drawHyacinth(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 46 : stage === 2 ? 74 : 92) * s;

  for (const ang of [-2.02, -1.78, -1.36, -1.12]) {
    drawOrganicLeaf(ctx, 0, 0, 62 * s, 9.5 * s, ang + sway * 0.4, palette.leaf, palette.leafLight, palette.leafDark, lw * 0.9);
  }

  const tx = sway * 24 * s;
  drawInkedStem(ctx, 0, 0, tx * 0.4, -h * 0.5, tx, -h, 4.2 * s, palette.stem, lw);

  if (stage >= 2) {
    const rows = stage === 3 ? 7 : 4;
    setInkStroke(ctx, lw * 0.72, INK_DARK);
    for (let r = 0; r < rows; r++) {
      const fy = -h * 0.42 - r * 7.5 * s;
      const spread = (1 - Math.abs(r / rows - 0.45)) * (stage === 3 ? 13 : 8) * s;
      for (let c = -1; c <= 1; c++) {
        const fx = tx * (0.4 + (r / rows) * 0.6) + c * spread * 0.65;
        ctx.fillStyle = (r + c) % 2 === 0 ? palette.bloom : palette.bloomAccent;
        ctx.beginPath();
        ctx.arc(fx, fy, (stage === 3 ? 5.6 : 4.1) * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = palette.center;
        ctx.beginPath();
        ctx.arc(fx, fy, 1.5 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

// 19. 玉露多肉
function drawHaworthia(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const count = stage === 1 ? 6 : stage === 2 ? 9 : 12;

  ctx.save();
  ctx.rotate(sway * 0.35);

  for (let layer = 0; layer < 2; layer++) {
    const n = layer === 0 ? count : Math.max(4, Math.floor(count * 0.6));
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * 2 - 1;
      const len = (layer === 0 ? 28 : 20) * s * (stage === 1 ? 0.72 : 1.0);
      const ang = -Math.PI / 2 + t * (layer === 0 ? 1.08 : 0.65);
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = layer === 0 ? palette.leaf : palette.leafLight;
      ctx.beginPath();
      ctx.moveTo(0, -4 * s);
      ctx.quadraticCurveTo(len * 0.7, -8.5 * s, len, 0);
      ctx.quadraticCurveTo(len * 0.7, 8.5 * s, 0, 4 * s);
      ctx.closePath();
      ctx.fill();

      // Pastel translucent window tip patch (flat watercolor, not plastic glare)
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(242, 250, 236, 0.58)';
      ctx.beginPath();
      ctx.arc(len * 0.85, 0, len * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      setInkStroke(ctx, lw * 0.85, INK_DARK);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

// 20. 红掌
function drawAnthurium(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  lw: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 52 : stage === 2 ? 74 : 88) * s;

  drawOrganicLeaf(ctx, -6 * s, 0, 46 * s, 16 * s, -2.35 + sway * 0.5, palette.leaf, palette.leafLight, palette.leafDark, lw);
  drawOrganicLeaf(ctx, 6 * s, 0, 48 * s, 17 * s, -0.78 + sway * 0.5, palette.leaf, palette.leafLight, palette.leafDark, lw);
  drawOrganicLeaf(ctx, 0, -4 * s, 54 * s, 18 * s, -1.6 + sway * 0.6, palette.leafDark, palette.leaf, palette.leafDark, lw);

  if (stage >= 2) {
    const spathes: Array<[number, number, number, number]> =
      stage === 3
        ? [
            [-20, -h * 0.84, 15, -0.35],
            [2, -h, 18, 0.06],
            [22, -h * 0.78, 14, 0.38],
          ]
        : [[0, -h * 0.9, 13, 0.05]];

    for (const [sx, sy, sr, rot] of spathes) {
      const tx = sx * s + sway * 26 * s;
      drawInkedStem(ctx, sx * 0.2 * s, 0, sx * 0.5 * s, sy * 0.5, tx, sy, 2.5 * s, palette.stem, lw * 0.85);

      ctx.save();
      ctx.translate(tx, sy);
      ctx.rotate(rot + sway * 0.6);

      ctx.fillStyle = palette.bloom;
      ctx.beginPath();
      ctx.moveTo(0, sr * 0.8 * s);
      ctx.bezierCurveTo(-sr * 1.15 * s, sr * 0.2 * s, -sr * 0.95 * s, -sr * 0.95 * s, 0, -sr * 0.45 * s);
      ctx.bezierCurveTo(sr * 0.95 * s, -sr * 0.95 * s, sr * 1.15 * s, sr * 0.2 * s, 0, sr * 0.8 * s);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.clip();
      ctx.fillStyle = CEL_SHADOW;
      ctx.fillRect(0, -sr * s, sr * 1.3 * s, sr * 2 * s);
      ctx.restore();

      setInkStroke(ctx, lw * 0.9, INK_DARK);
      ctx.stroke();

      // Golden-cream spadix spike with sepia outline
      setInkStroke(ctx, 4.4 * s, INK_DARK);
      ctx.beginPath();
      ctx.moveTo(0, 2 * s);
      ctx.lineTo(1.5 * s, -sr * 0.92 * s);
      ctx.stroke();
      setInkStroke(ctx, 2.4 * s, palette.center);
      ctx.stroke();
      ctx.restore();
    }
  }
}

/** Gentle interactive care visitor: hand-inked seven-spot ladybug or fluffy storybook dust puff */
function drawCareEvent(
  ctx: CanvasRenderingContext2D,
  kind: CareEventKind,
  s: number,
  lw: number,
  time: number,
  phase: number,
): void {
  const bob = Math.sin(time * 2.8 + phase) * 2.5 * s;
  const cx = 18 * s;
  const cy = -44 * s + bob;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft warm paper halo ring
  ctx.fillStyle = 'rgba(255, 248, 220, 0.55)';
  ctx.beginPath();
  ctx.arc(0, 0, 11.5 * s, 0, Math.PI * 2);
  ctx.fill();

  if (kind === 'ladybug') {
    ctx.rotate(Math.sin(time * 2.2) * 0.16);
    ctx.fillStyle = '#df6f64';
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.2 * s, 7.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    setInkStroke(ctx, lw * 0.8, INK_DARK);
    ctx.stroke();

    ctx.fillStyle = INK_DARK;
    ctx.beginPath();
    ctx.arc(0, -6.2 * s, 3.0 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -4.5 * s);
    ctx.lineTo(0, 6.8 * s);
    ctx.stroke();

    for (const [dx, dy] of [
      [-2.5, -1],
      [2.5, -1],
      [-2.2, 2.8],
      [2.2, 2.8],
    ]) {
      ctx.beginPath();
      ctx.arc(dx * s, dy * s, 1.15 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#efe5d2';
    setInkStroke(ctx, lw * 0.75, INK_MID);
    for (const [dx, dy, dr] of [
      [-4, 1, 4.5],
      [1, -2, 5.2],
      [5, 2, 4.0],
      [0, 3, 4.4],
    ]) {
      ctx.beginPath();
      ctx.arc(dx * s, dy * s, dr * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawWaterSparkles(
  ctx: CanvasRenderingContext2D,
  s: number,
  remaining: number,
  time: number,
): void {
  const alpha = Math.min(1, remaining / 0.8);
  ctx.save();
  for (let i = 0; i < 8; i++) {
    const progress = (1.8 - remaining + i * 0.14) % 1.2;
    const dx = Math.sin(i * 1.9 + time) * 26 * s;
    const dy = (-84 + progress * 72) * s;
    const a = Math.max(0, alpha * (1 - progress / 1.25));
    ctx.fillStyle = `rgba(166, 214, 232, ${a})`;
    ctx.strokeStyle = `rgba(78, 59, 46, ${a * 0.65})`;
    ctx.lineWidth = 1.1 * s;
    ctx.beginPath();
    ctx.ellipse(dx, dy, 2.8 * s, 4.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
