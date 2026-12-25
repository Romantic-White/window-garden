import { getGrowthStage, type CareEventKind, type PlantDef } from '../types';
import { hexAlpha } from './colorUtils';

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
 * Draws a handcrafted botanical plant emerging from (x, y) — the pot's soil center.
 * Supports all 20 plant species across 4 organic growth stages (0 萌芽 -> 1 幼苗 -> 2 含苞 -> 3 盛放).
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
  const sway =
    Math.sin(opts.time * 1.45 + opts.phase) * 0.045 * opts.windStrength +
    Math.sin(opts.time * 2.6 + opts.phase * 1.7) * 0.015 * opts.windStrength;
  const bounceScale = opts.bounce ? 1 + Math.sin(opts.bounce * Math.PI) * 0.065 : 1;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(bounceScale, 2 - bounceScale * 0.999 > 0.9 ? 1 / Math.sqrt(bounceScale) : 1);

  if (stage === 0) {
    drawSproutStage(ctx, plant, s, sway);
  } else {
    switch (plant.id) {
      case 'pothos':
        drawPothos(ctx, plant, s, stage, sway, opts.potRimHalfW ?? 34 * s);
        break;
      case 'english_ivy':
        drawEnglishIvy(ctx, plant, s, stage, sway, opts.potRimHalfW ?? 34 * s);
        break;
      case 'sunflower':
        drawSunflower(ctx, plant, s, stage, sway);
        break;
      case 'bear_paw':
        drawBearPaw(ctx, plant, s, stage, sway);
        break;
      case 'sakura_bonsai':
        drawSakuraBonsai(ctx, plant, s, stage, sway, opts.time);
        break;
      case 'ginkgo_bonsai':
        drawGinkgoBonsai(ctx, plant, s, stage, sway, opts.time);
        break;
      case 'lily_of_valley':
        drawLilyOfValley(ctx, plant, s, stage, sway);
        break;
      case 'lavender':
        drawLavender(ctx, plant, s, stage, sway);
        break;
      case 'pink_rose':
        drawPinkRose(ctx, plant, s, stage, sway);
        break;
      case 'monstera':
        drawMonstera(ctx, plant, s, stage, sway);
        break;
      case 'phalaenopsis':
        drawPhalaenopsis(ctx, plant, s, stage, sway);
        break;
      case 'white_daisy':
        drawDaisyBush(ctx, plant, s, stage, sway, false);
        break;
      case 'marguerite':
        drawDaisyBush(ctx, plant, s, stage, sway, true);
        break;
      case 'flowering_cactus':
        drawFloweringCactus(ctx, plant, s, stage, sway);
        break;
      case 'plumbago':
        drawPlumbago(ctx, plant, s, stage, sway);
        break;
      case 'osmanthus':
        drawOsmanthus(ctx, plant, s, stage, sway);
        break;
      case 'red_tulip':
        drawRedTulip(ctx, plant, s, stage, sway);
        break;
      case 'hyacinth':
        drawHyacinth(ctx, plant, s, stage, sway);
        break;
      case 'haworthia':
        drawHaworthia(ctx, plant, s, stage, sway);
        break;
      case 'anthurium':
        drawAnthurium(ctx, plant, s, stage, sway);
        break;
      default:
        drawDaisyBush(ctx, plant, s, stage, sway, false);
        break;
    }
  }

  // Optional gentle care event (cute ladybug or soft dust tuft)
  if (opts.careEvent && stage >= 1) {
    drawCareEvent(ctx, opts.careEvent, s, opts.time, opts.phase);
  }

  // Optional sparkling watering droplets
  if (opts.waterSparkle && opts.waterSparkle > 0) {
    drawWaterSparkles(ctx, s, opts.waterSparkle, opts.time);
  }

  ctx.restore();
}

/** Shared curved organic leaf with central midrib & highlight */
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
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const grad = ctx.createLinearGradient(0, 0, len, 0);
  grad.addColorStop(0, darkColor);
  grad.addColorStop(0.55, color);
  grad.addColorStop(1, lightColor);
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * 0.28, -wid, len * 0.78, -wid * 0.75, len, 0);
  ctx.bezierCurveTo(len * 0.78, wid * 0.75, len * 0.28, wid, 0, 0);
  ctx.closePath();
  ctx.fill();

  // Delicate center vein
  ctx.strokeStyle = hexAlpha(lightColor, 0.55);
  ctx.lineWidth = Math.max(0.8, wid * 0.11);
  ctx.beginPath();
  ctx.moveTo(len * 0.08, 0);
  ctx.quadraticCurveTo(len * 0.5, -wid * 0.06, len * 0.86, 0);
  ctx.stroke();
  ctx.restore();
}

/** Stage 0: Delicate sprouting cotyledons customized by plant category */
function drawSproutStage(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  sway: number,
): void {
  const { palette, category } = plant;
  ctx.save();
  ctx.rotate(sway * 1.1);

  if (category === '多肉') {
    // Plump miniature succulent bud cluster
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = i === 0 ? palette.leafLight : palette.leaf;
      ctx.beginPath();
      ctx.ellipse(i * 6.5 * s, (-6 - (1 - Math.abs(i)) * 4) * s, 5.2 * s, 8.5 * s, i * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Tender curved stem + twin heart cotyledons
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = (category === '木本' ? 3.2 : 2.2) * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-3 * s, -11 * s, 0, -20 * s);
    ctx.stroke();

    drawOrganicLeaf(ctx, 0, -19 * s, 14 * s, 6.2 * s, -2.55, palette.leaf, palette.leafLight, palette.leafDark);
    drawOrganicLeaf(ctx, 0, -19 * s, 14 * s, 6.2 * s, -0.58, palette.leaf, palette.leafLight, palette.leafDark);
  }
  ctx.restore();
}

// 1. 绿萝垂蔓 (Trailing heart leaves)
function drawPothos(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  stage: number,
  sway: number,
  rimHalfW: number,
): void {
  const { palette } = plant;
  const drawHeartLeaf = (lx: number, ly: number, sz: number, rot: number, marbled: boolean) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    const g = ctx.createLinearGradient(0, 0, 0, sz * 1.4);
    g.addColorStop(0, palette.leafDark);
    g.addColorStop(0.5, palette.leaf);
    g.addColorStop(1, marbled ? palette.leafLight : palette.leaf);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-sz * 0.9, -sz * 0.35, -sz * 1.05, sz * 0.72, 0, sz * 1.38);
    ctx.bezierCurveTo(sz * 1.05, sz * 0.72, sz * 0.9, -sz * 0.35, 0, 0);
    ctx.fill();

    // Golden marbling vein
    ctx.strokeStyle = hexAlpha(palette.leafLight, marbled ? 0.72 : 0.4);
    ctx.lineWidth = 1.1 * s;
    ctx.beginPath();
    ctx.moveTo(0, sz * 0.12);
    ctx.lineTo(0, sz * 1.12);
    ctx.stroke();
    ctx.restore();
  };

  // Lush crown leaves rising above soil
  const crownCount = stage === 1 ? 5 : stage === 2 ? 8 : 11;
  for (let i = 0; i < crownCount; i++) {
    const t = (i / Math.max(1, crownCount - 1)) * 2 - 1;
    const h = (26 + (1 - Math.abs(t)) * 24) * s * (stage === 1 ? 0.75 : 1);
    const tx = t * 24 * s + sway * 18 * s;
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = 2.1 * s;
    ctx.beginPath();
    ctx.moveTo(t * 6 * s, 0);
    ctx.quadraticCurveTo(t * 14 * s, -h * 0.65, tx, -h);
    ctx.stroke();
    drawHeartLeaf(tx, -h, (11 + (i % 3) * 2) * s, t * 0.85 + Math.PI, i % 2 === 0);
  }

  // Cascading vines over the pot rim (stages 2 & 3)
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
      ctx.strokeStyle = palette.stem;
      ctx.lineWidth = 2.0 * s;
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
        const lx =
          v.startX * (1 - u * 0.1) + v.dir * 14 * s * u + sway * 48 * s * u * u;
        const ly = u * v.len;
        const side = k % 2 === 0 ? 1 : -1;
        drawHeartLeaf(
          lx + side * 4 * s,
          ly,
          (12.5 - u * 3.5) * s,
          side * 0.55 + sway * 0.7,
          k % 2 === 1,
        );
      }
    }
  }
}

// 2. 常春藤 (Lobed trailing ivy)
function drawEnglishIvy(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  stage: number,
  sway: number,
  rimHalfW: number,
): void {
  const { palette } = plant;
  const drawIvyLeaf = (lx: number, ly: number, sz: number, rot: number) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = palette.leaf;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-sz * 0.8, sz * 0.25);
    ctx.lineTo(-sz * 0.55, sz * 0.72);
    ctx.lineTo(0, sz * 1.15);
    ctx.lineTo(sz * 0.55, sz * 0.72);
    ctx.lineTo(sz * 0.8, sz * 0.25);
    ctx.closePath();
    ctx.fill();

    // Pale cream veins
    ctx.strokeStyle = hexAlpha(palette.bloom, 0.55);
    ctx.lineWidth = 0.9 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, sz * 0.9);
    ctx.moveTo(0, sz * 0.15);
    ctx.lineTo(-sz * 0.52, sz * 0.35);
    ctx.moveTo(0, sz * 0.15);
    ctx.lineTo(sz * 0.52, sz * 0.35);
    ctx.stroke();
    ctx.restore();
  };

  // Upright mound
  const tufts = stage === 1 ? 6 : 10;
  for (let i = 0; i < tufts; i++) {
    const t = (i / (tufts - 1)) * 2 - 1;
    const tx = t * 24 * s + sway * 14 * s;
    const ty = (-14 - (1 - Math.abs(t)) * 22) * s * (stage === 1 ? 0.75 : 1);
    drawIvyLeaf(tx, ty, 10.5 * s, t * 0.8 + Math.PI);
  }

  if (stage >= 2) {
    const runners = stage === 3 ? [-0.82, -0.32, 0.24, 0.78] : [-0.65, 0.62];
    for (const r of runners) {
      const len = (stage === 3 ? 88 : 54) * s * (0.85 + Math.abs(r) * 0.22);
      const sx = r * rimHalfW;
      ctx.strokeStyle = palette.stem;
      ctx.lineWidth = 1.7 * s;
      ctx.beginPath();
      ctx.moveTo(sx * 0.6, -4 * s);
      ctx.quadraticCurveTo(sx * 1.05 + sway * 24 * s, len * 0.45, sx + r * 12 * s + sway * 48 * s, len);
      ctx.stroke();
      const count = stage === 3 ? 7 : 4;
      for (let k = 1; k <= count; k++) {
        const u = k / count;
        const lx = sx + r * 10 * s * u + sway * 42 * s * u * u;
        const ly = u * len;
        drawIvyLeaf(lx, ly, (11 - u * 3) * s, (k % 2 === 0 ? 0.5 : -0.5) + sway);
      }
    }
  }
}

// 3. 向日葵
function drawSunflower(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 56 : stage === 2 ? 92 : 114) * s;
  const topX = sway * 45 * s;

  // Main sturdy curved stem
  ctx.strokeStyle = palette.stem;
  ctx.lineWidth = (stage === 1 ? 4.2 : 5.4) * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 2 * s);
  ctx.quadraticCurveTo(topX * 0.35, -h * 0.5, topX, -h);
  ctx.stroke();

  // Broad warm leaves
  drawOrganicLeaf(ctx, topX * 0.28, -h * 0.34, 34 * s, 15 * s, -2.55 + sway * 0.6, palette.leaf, palette.leafLight, palette.leafDark);
  drawOrganicLeaf(ctx, topX * 0.38, -h * 0.45, 36 * s, 15 * s, -0.52 + sway * 0.6, palette.leaf, palette.leafLight, palette.leafDark);
  if (stage >= 2) {
    drawOrganicLeaf(ctx, topX * 0.62, -h * 0.68, 28 * s, 12 * s, -2.35 + sway, palette.leaf, palette.leafLight, palette.leafDark);
    drawOrganicLeaf(ctx, topX * 0.7, -h * 0.75, 26 * s, 11 * s, -0.75 + sway, palette.leaf, palette.leafLight, palette.leafDark);
  }

  // Secondary smaller sunflower on full bloom
  if (stage === 3) {
    const bx = -24 * s + sway * 34 * s;
    const by = -h * 0.72;
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    ctx.moveTo(topX * 0.4, -h * 0.42);
    ctx.quadraticCurveTo(-14 * s, -h * 0.58, bx, by);
    ctx.stroke();
    drawSunflowerHead(ctx, bx, by, 17 * s, palette, sway - 0.15);
  }

  if (stage === 2) {
    // Plump sunlit bud
    ctx.save();
    ctx.translate(topX, -h);
    ctx.rotate(sway);
    ctx.fillStyle = palette.bloom;
    ctx.beginPath();
    ctx.ellipse(0, -4 * s, 10 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.leafDark;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(i * 4.2 * s, 1 * s, 4 * s, 9 * s, i * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (stage === 3) {
    drawSunflowerHead(ctx, topX, -h, 29 * s, palette, sway + 0.08);
  }
}

function drawSunflowerHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  palette: PlantDef['palette'],
  rot: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  // Back golden-amber petals
  const petals = 16;
  for (let i = 0; i < petals; i++) {
    const a = (i * Math.PI * 2) / petals + 0.18;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = palette.bloomAccent;
    ctx.beginPath();
    ctx.ellipse(r * 0.72, 0, r * 0.45, r * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Front bright sunlit yellow petals
  for (let i = 0; i < petals; i++) {
    const a = (i * Math.PI * 2) / petals;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = palette.bloom;
    ctx.beginPath();
    ctx.ellipse(r * 0.74, 0, r * 0.46, r * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Velvety dark-chocolate seed disc
  const cGrad = ctx.createRadialGradient(-r * 0.14, -r * 0.14, r * 0.05, 0, 0, r * 0.48);
  cGrad.addColorStop(0, '#855635');
  cGrad.addColorStop(0.6, palette.center);
  cGrad.addColorStop(1, '#3b2213');
  ctx.fillStyle = cGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
  ctx.fill();

  // Golden pollen stipples
  ctx.fillStyle = 'rgba(247, 206, 92, 0.55)';
  for (let i = 0; i < 14; i++) {
    const a = i * 2.39996;
    const rad = Math.sqrt(i / 14) * r * 0.36;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rad, Math.sin(a) * rad, r * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// 4. 熊童子多肉 (Cute plump fuzzy paw leaves with red claws)
function drawBearPaw(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const drawPaw = (px: number, py: number, sz: number, angle: number, hasClaws: boolean) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    const g = ctx.createRadialGradient(-sz * 0.18, -sz * 0.45, sz * 0.1, 0, -sz * 0.5, sz);
    g.addColorStop(0, palette.leafLight);
    g.addColorStop(0.65, palette.leaf);
    g.addColorStop(1, palette.leafDark);
    ctx.fillStyle = g;

    ctx.beginPath();
    ctx.moveTo(-sz * 0.28, 0);
    ctx.bezierCurveTo(-sz * 0.72, -sz * 0.45, -sz * 0.62, -sz * 1.1, -sz * 0.34, -sz * 1.15);
    ctx.quadraticCurveTo(-sz * 0.18, -sz * 1.32, 0, -sz * 1.16);
    ctx.quadraticCurveTo(sz * 0.18, -sz * 1.32, sz * 0.34, -sz * 1.15);
    ctx.bezierCurveTo(sz * 0.62, -sz * 1.1, sz * 0.72, -sz * 0.45, sz * 0.28, 0);
    ctx.closePath();
    ctx.fill();

    // Cute sun-kissed cinnamon red paw tips!
    if (hasClaws) {
      ctx.fillStyle = palette.bloom;
      for (const cx of [-0.34, 0, 0.34]) {
        ctx.beginPath();
        ctx.arc(cx * sz, -sz * 1.18, sz * 0.12, 0, Math.PI * 2);
        ctx.fill();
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
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = 4.2 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(st.x * 0.4 * s, 2 * s);
    ctx.quadraticCurveTo(st.x * 0.8 * s, -st.h * 0.5 * s, st.x * s, -st.h * s);
    ctx.stroke();

    drawPaw(st.x * s - 4 * s, -st.h * 0.5 * s, 14 * s, -0.75, stage >= 2);
    drawPaw(st.x * s + 4 * s, -st.h * 0.55 * s, 14 * s, 0.72, stage >= 2);
    drawPaw(st.x * s - 2 * s, -st.h * 0.92 * s, 16 * s, -0.32, stage >= 2);
    drawPaw(st.x * s + 3 * s, -st.h * 0.94 * s, 15.5 * s, 0.38, stage >= 2);
  }

  // Stage 3 delicate apricot bell flower stalk above paws
  if (stage === 3) {
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.moveTo(2 * s, -48 * s);
    ctx.quadraticCurveTo(10 * s, -68 * s, 18 * s + sway * 16 * s, -74 * s);
    ctx.stroke();
    ctx.fillStyle = palette.bloomAccent;
    ctx.beginPath();
    ctx.arc(18 * s + sway * 16 * s, -74 * s, 5.5 * s, 0, Math.PI * 2);
    ctx.fill();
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
  stage: number,
  sway: number,
  time: number,
): void {
  const { palette } = plant;
  const hScale = stage === 1 ? 0.65 : stage === 2 ? 0.88 : 1.0;

  // Artistic sculpted gnarled bonsai trunk
  ctx.strokeStyle = palette.stem;
  ctx.lineCap = 'round';
  ctx.lineWidth = 8.5 * s * hScale;
  ctx.beginPath();
  ctx.moveTo(-2 * s, 3 * s);
  ctx.bezierCurveTo(-14 * s, -22 * s * hScale, 18 * s, -42 * s * hScale, 4 * s + sway * 12 * s, -72 * s * hScale);
  ctx.stroke();

  // Branches
  ctx.lineWidth = 4.6 * s * hScale;
  ctx.beginPath();
  ctx.moveTo(-3 * s, -36 * s * hScale);
  ctx.quadraticCurveTo(-24 * s, -48 * s * hScale, -38 * s + sway * 16 * s, -60 * s * hScale);
  ctx.moveTo(8 * s, -48 * s * hScale);
  ctx.quadraticCurveTo(28 * s, -54 * s * hScale, 40 * s + sway * 18 * s, -66 * s * hScale);
  ctx.moveTo(4 * s + sway * 12 * s, -70 * s * hScale);
  ctx.quadraticCurveTo(-10 * s, -86 * s * hScale, -16 * s + sway * 20 * s, -94 * s * hScale);
  ctx.stroke();

  // Young green spring leaves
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
    );
  }

  // Blossom clouds (organic scalloped watercolor cherry blossom foliage, never geometric balls!)
  if (stage >= 2) {
    const puffs: Array<[number, number, number, string]> =
      stage === 3
        ? [
            // Soft back blush puffs
            [-42, -59, 13, palette.bloomAccent],
            [-26, -70, 15, palette.bloomAccent],
            [-6, -98, 17, palette.bloomAccent],
            [18, -92, 16, palette.bloomAccent],
            [38, -68, 15, palette.bloomAccent],
            [12, -66, 14, palette.bloomAccent],
            // Mid painterly sakura blossom puffs
            [-36, -64, 14, palette.bloom],
            [-22, -88, 16, palette.bloom],
            [-2, -92, 18, palette.bloom],
            [14, -84, 17, palette.bloom],
            [32, -72, 15, palette.bloom],
            [-14, -72, 14, palette.bloom],
            [24, -62, 13, palette.bloom],
            // Sunlit pale-ivory pink top highlights
            [-30, -70, 10, '#fff0f4'],
            [-12, -98, 12, '#fff2f6'],
            [8, -94, 12, '#fff0f4'],
            [26, -78, 10, '#fff2f6'],
          ]
        : [
            [-30, -56, 10, palette.bloomAccent],
            [-14, -74, 11, palette.bloom],
            [6, -78, 13, palette.bloom],
            [26, -60, 10, palette.bloomAccent],
            [0, -82, 9, '#fff0f4'],
          ];

    for (const [cx, cy, cr, col] of puffs) {
      const bx = cx * s * hScale + sway * 20 * s;
      const by = cy * s * hScale;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(bx, by, cr * 1.12 * s, cr * 0.84 * s, (cx * 0.012), 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp delicate 5-petal sakura highlights nestled across the canopy
    if (stage === 3) {
      const blossomSpots: Array<[number, number, number]> = [
        [-38, -63, 4.8],
        [-22, -88, 5.4],
        [-4, -96, 5.6],
        [15, -86, 5.2],
        [34, -70, 4.9],
        [-10, -74, 4.6],
        [20, -66, 4.5],
      ];
      for (const [fx, fy, fr] of blossomSpots) {
        drawTinySakura(ctx, fx * s * hScale + sway * 20 * s, fy * s * hScale, fr * s, palette);
      }
    }

    // Gently drifting falling sakura petals on full bloom!
    if (stage === 3) {
      for (let i = 0; i < 4; i++) {
        const pCycle = (time * 0.25 + i * 0.27) % 1;
        const px = (-26 + i * 18 + Math.sin(time * 1.6 + i * 2) * 15) * s;
        const py = (-78 + pCycle * 86) * s;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(time * 1.3 + i);
        ctx.fillStyle = hexAlpha('#fbd4de', (1 - pCycle) * 0.88);
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.6 * s, 2.1 * s, 0, 0, Math.PI * 2);
        ctx.fill();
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
  palette: PlantDef['palette'],
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#fff5f8';
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, r * 0.5, r * 0.34, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = palette.center;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 6. 银杏小盆景
function drawGinkgoBonsai(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  stage: number,
  sway: number,
  time: number,
): void {
  const { palette } = plant;
  const hScale = stage === 1 ? 0.65 : stage === 2 ? 0.88 : 1.0;

  ctx.strokeStyle = palette.stem;
  ctx.lineCap = 'round';
  ctx.lineWidth = 8.2 * s * hScale;
  ctx.beginPath();
  ctx.moveTo(2 * s, 3 * s);
  ctx.bezierCurveTo(16 * s, -24 * s * hScale, -16 * s, -46 * s * hScale, -4 * s + sway * 14 * s, -78 * s * hScale);
  ctx.stroke();

  ctx.lineWidth = 4.2 * s * hScale;
  ctx.beginPath();
  ctx.moveTo(-4 * s, -42 * s * hScale);
  ctx.quadraticCurveTo(-28 * s, -52 * s * hScale, -38 * s + sway * 16 * s, -66 * s * hScale);
  ctx.moveTo(4 * s, -54 * s * hScale);
  ctx.quadraticCurveTo(28 * s, -60 * s * hScale, 36 * s + sway * 16 * s, -74 * s * hScale);
  ctx.stroke();

  const drawFan = (fx: number, fy: number, r: number, rot: number, bright: boolean) => {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(rot);
    const g = ctx.createLinearGradient(0, 0, 0, -r);
    g.addColorStop(0, palette.leafDark);
    g.addColorStop(0.55, bright ? palette.leafLight : palette.leaf);
    g.addColorStop(1, '#fff1a6');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, -Math.PI * 0.82, -Math.PI * 0.18);
    ctx.closePath();
    ctx.fill();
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

// 7. 铃兰 (Arching broad leaves + ivory bells)
function drawLilyOfValley(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 0.68 : stage === 2 ? 0.88 : 1.0) * s;

  // Broad upright arching lance leaves
  drawOrganicLeaf(ctx, -6 * s, 0, 74 * h, 17 * h, -1.88 + sway * 0.6, palette.leaf, palette.leafLight, palette.leafDark);
  drawOrganicLeaf(ctx, 5 * s, 0, 78 * h, 18 * h, -1.25 + sway * 0.6, palette.leaf, palette.leafLight, palette.leafDark);
  drawOrganicLeaf(ctx, -12 * s, 2 * s, 58 * h, 14 * h, -2.18 + sway * 0.5, palette.leafDark, palette.leaf, palette.leafDark);

  if (stage >= 2) {
    const stems = stage === 3 ? [-1, 1] : [1];
    for (const dir of stems) {
      ctx.strokeStyle = palette.stem;
      ctx.lineWidth = 2.0 * s;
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
        // Tiny drooping ivory bell
        ctx.fillStyle = palette.bloom;
        ctx.beginPath();
        ctx.arc(bx, by + 5 * s, (stage === 3 ? 5.6 : 3.8) * s, Math.PI, 0);
        ctx.lineTo(bx + (stage === 3 ? 6.2 : 4.2) * s, by + 10 * s);
        ctx.lineTo(bx - (stage === 3 ? 6.2 : 4.2) * s, by + 10 * s);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(182, 196, 174, 0.55)';
        ctx.lineWidth = 0.9 * s;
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
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const stalks = stage === 1 ? 5 : stage === 2 ? 7 : 9;

  // Silvery narrow basal leaves
  for (let i = 0; i < 8; i++) {
    const t = (i / 7) * 2 - 1;
    drawOrganicLeaf(
      ctx,
      t * 10 * s,
      0,
      (34 + (1 - Math.abs(t)) * 12) * s,
      3.8 * s,
      -Math.PI / 2 + t * 0.72 + sway * 0.5,
      palette.leaf,
      palette.leafLight,
      palette.leafDark,
    );
  }

  // Tall aromatic violet flower spikes
  for (let i = 0; i < stalks; i++) {
    const t = (i / (stalks - 1)) * 2 - 1;
    const h = (stage === 1 ? 48 : stage === 2 ? 78 : 96) * s * (0.86 + (1 - Math.abs(t)) * 0.18);
    const tipX = t * 32 * s + sway * 38 * s;

    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.moveTo(t * 9 * s, 0);
    ctx.quadraticCurveTo(t * 18 * s, -h * 0.55, tipX, -h);
    ctx.stroke();

    if (stage >= 2) {
      const tiers = stage === 3 ? 6 : 3;
      for (let k = 0; k < tiers; k++) {
        const fy = -h + k * 5.8 * s;
        const fx = tipX * (1 - k * 0.055);
        ctx.fillStyle = k % 2 === 0 ? palette.bloom : palette.bloomAccent;
        ctx.beginPath();
        ctx.ellipse(fx - 2.6 * s, fy, 3.2 * s, 4.2 * s, -0.3, 0, Math.PI * 2);
        ctx.ellipse(fx + 2.6 * s, fy, 3.2 * s, 4.2 * s, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

// 9. 粉月季 (Spiral garden roses)
function drawPinkRose(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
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
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.moveTo(st.x * 0.25 * s, 0);
    ctx.quadraticCurveTo(st.x * 0.65 * s, st.y * 0.55, tx, st.y);
    ctx.stroke();

    drawOrganicLeaf(ctx, tx * 0.52, st.y * 0.45, 20 * s, 8.5 * s, -2.5 + sway, palette.leaf, palette.leafLight, palette.leafDark);
    drawOrganicLeaf(ctx, tx * 0.6, st.y * 0.62, 19 * s, 8 * s, -0.55 + sway, palette.leaf, palette.leafLight, palette.leafDark);

    if (stage === 2) {
      // Plump rosebud
      ctx.fillStyle = palette.bloomAccent;
      ctx.beginPath();
      ctx.ellipse(tx, st.y - 4 * s, 6.5 * s, 9 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.bloom;
      ctx.beginPath();
      ctx.ellipse(tx, st.y - 5 * s, 4.5 * s, 6.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (stage === 3) {
      drawSwirlRose(ctx, tx, st.y, st.r * s, palette);
    }
  });
}

function drawSwirlRose(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  palette: PlantDef['palette'],
): void {
  ctx.save();
  ctx.translate(x, y);
  // Outer blush petals
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    ctx.fillStyle = i % 2 === 0 ? palette.bloom : '#fbd0db';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.52, 0, Math.PI * 2);
    ctx.fill();
  }
  // Middle deeper rose petals
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 + 0.35;
    ctx.fillStyle = palette.bloomAccent;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }
  // Inner spiral highlight
  ctx.fillStyle = palette.center;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 245, 248, 0.72)';
  ctx.lineWidth = r * 0.08;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0.2, Math.PI * 1.45);
  ctx.stroke();
  ctx.restore();
}

// 10. 龟背竹 (Iconic fenestrated split leaves)
function drawMonstera(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const drawSplitLeaf = (lx: number, ly: number, sz: number, rot: number, split: boolean) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    const g = ctx.createLinearGradient(0, 0, 0, -sz * 1.3);
    g.addColorStop(0, palette.leafDark);
    g.addColorStop(0.55, palette.leaf);
    g.addColorStop(1, palette.leafLight);
    ctx.fillStyle = g;

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-sz * 0.95, -sz * 0.1, -sz * 1.05, -sz * 0.95, 0, -sz * 1.45);
    ctx.bezierCurveTo(sz * 1.05, -sz * 0.95, sz * 0.95, -sz * 0.1, 0, 0);
    ctx.fill();

    // Characteristic fenestration cutouts (warm light glimpse through leaves)
    if (split) {
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.65)';
      ctx.lineWidth = sz * 0.085;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * sz * 0.28, -sz * 0.48);
        ctx.lineTo(side * sz * 0.78, -sz * 0.56);
        ctx.moveTo(side * sz * 0.24, -sz * 0.85);
        ctx.lineTo(side * sz * 0.68, -sz * 0.96);
        ctx.stroke();
      }
    }

    ctx.strokeStyle = hexAlpha(palette.leafLight, 0.5);
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(0, -sz * 0.05);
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
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    ctx.moveTo(f.x * 0.15 * s, 0);
    ctx.quadraticCurveTo(f.x * 0.45 * s, ty * 0.55, tx, ty);
    ctx.stroke();
    drawSplitLeaf(tx, ty, f.sz * s, f.rot + sway * 0.8, stage >= 2);
  }
}

// 11. 蝴蝶兰
function drawPhalaenopsis(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  // Glossy dark basal orchid leaves
  drawOrganicLeaf(ctx, -4 * s, 0, 38 * s, 14 * s, -2.55, palette.leaf, palette.leafLight, palette.leafDark);
  drawOrganicLeaf(ctx, 4 * s, 0, 40 * s, 14 * s, -0.58, palette.leaf, palette.leafLight, palette.leafDark);
  drawOrganicLeaf(ctx, -2 * s, -2 * s, 32 * s, 12 * s, -2.1, palette.leafDark, palette.leaf, palette.leafDark);

  const archH = (stage === 1 ? 58 : stage === 2 ? 88 : 108) * s;
  ctx.strokeStyle = palette.stem;
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-10 * s, -archH * 0.72, 10 * s + sway * 24 * s, -archH * 1.08, 34 * s + sway * 38 * s, -archH * 0.76);
  ctx.stroke();

  if (stage >= 2) {
    const blooms = stage === 3 ? 4 : 2;
    for (let i = 0; i < blooms; i++) {
      const u = 0.46 + (i / Math.max(1, blooms - 1)) * 0.5;
      const bx = (-6 + u * 40) * s + sway * (32 * u) * s;
      const by = (-archH * (0.76 + Math.sin(u * Math.PI) * 0.25));
      if (stage === 2) {
        ctx.fillStyle = palette.bloomAccent;
        ctx.beginPath();
        ctx.ellipse(bx, by, 5.5 * s, 7 * s, 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawOrchidBloom(ctx, bx, by, (14 - i * 1.4) * s, palette);
      }
    }
  }
}

function drawOrchidBloom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  palette: PlantDef['palette'],
): void {
  ctx.save();
  ctx.translate(x, y);
  // Broad butterfly wings
  ctx.fillStyle = palette.bloom;
  ctx.strokeStyle = hexAlpha(palette.bloomAccent, 0.65);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(-r * 0.62, -r * 0.05, r * 0.68, r * 0.46, -0.22, 0, Math.PI * 2);
  ctx.ellipse(r * 0.62, -r * 0.05, r * 0.68, r * 0.46, 0.22, 0, Math.PI * 2);
  ctx.ellipse(0, -r * 0.56, r * 0.42, r * 0.54, 0, 0, Math.PI * 2);
  ctx.ellipse(-r * 0.34, r * 0.48, r * 0.36, r * 0.44, 0.4, 0, Math.PI * 2);
  ctx.ellipse(r * 0.34, r * 0.48, r * 0.36, r * 0.44, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Magenta orchid lip
  ctx.fillStyle = palette.center;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.14, r * 0.28, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8d878';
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
  stage: number,
  sway: number,
  isPinkMarguerite: boolean,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 46 : stage === 2 ? 68 : 80) * s;

  // Bushy foliage cluster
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
    );
  }

  const flowers =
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
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.moveTo(fx * 0.3 * s, 0);
    ctx.quadraticCurveTo(fx * 0.7 * s, ty * 0.5, tx, ty);
    ctx.stroke();

    if (stage === 2) {
      ctx.fillStyle = palette.bloom;
      ctx.beginPath();
      ctx.arc(tx, ty, 4.5 * s, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const petals = 10;
      ctx.save();
      ctx.translate(tx, ty);
      for (let p = 0; p < petals; p++) {
        const a = (p * Math.PI * 2) / petals;
        ctx.fillStyle = isPinkMarguerite && p % 2 === 0 ? palette.bloomAccent : palette.bloom;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * fr * 0.58 * s, Math.sin(a) * fr * 0.58 * s, fr * 0.44 * s, fr * 0.2 * s, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = palette.center;
      ctx.beginPath();
      ctx.arc(0, 0, fr * 0.28 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

// 14. 开花仙人掌
function drawFloweringCactus(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const r = (stage === 1 ? 19 : stage === 2 ? 24 : 27) * s;

  ctx.save();
  ctx.rotate(sway * 0.3);

  // Side baby offset on stages 2 & 3
  if (stage >= 2) {
    ctx.fillStyle = palette.leafDark;
    ctx.beginPath();
    ctx.ellipse(r * 0.88, -r * 0.65, r * 0.46, r * 0.54, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main ribbed cactus globe
  const g = ctx.createRadialGradient(-r * 0.3, -r * 1.1, r * 0.15, 0, -r * 0.9, r * 1.25);
  g.addColorStop(0, palette.leafLight);
  g.addColorStop(0.55, palette.leaf);
  g.addColorStop(1, palette.leafDark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.95, r * 0.92, r * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();

  // Vertical soft ribs + tiny star areoles
  ctx.strokeStyle = hexAlpha(palette.leafDark, 0.42);
  ctx.lineWidth = 1.4 * s;
  for (const rx of [-0.48, 0, 0.48]) {
    ctx.beginPath();
    ctx.moveTo(rx * r * 0.7, -r * 1.92);
    ctx.quadraticCurveTo(rx * r * 1.15, -r * 0.95, rx * r * 0.65, -2 * s);
    ctx.stroke();

    // Cute tiny pale spine dots
    ctx.fillStyle = 'rgba(255, 250, 232, 0.75)';
    for (let y = 0.25; y <= 0.8; y += 0.26) {
      ctx.beginPath();
      ctx.arc(rx * r * 0.9, -r * (0.2 + y * 1.5), 1.3 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Coral-pink blossom crown
  if (stage >= 2) {
    const crown = stage === 3 ? [-12, 0, 12] : [0];
    for (const cx of crown) {
      const cy = -r * 1.98 + Math.abs(cx) * 0.2;
      if (stage === 2) {
        ctx.fillStyle = palette.bloom;
        ctx.beginPath();
        ctx.arc(cx * s, cy, 5.5 * s, 0, Math.PI * 2);
        ctx.fill();
      } else {
        for (let p = 0; p < 7; p++) {
          const a = (p * Math.PI * 2) / 7;
          ctx.fillStyle = p % 2 === 0 ? palette.bloom : palette.bloomAccent;
          ctx.beginPath();
          ctx.ellipse(cx * s + Math.cos(a) * 5.5 * s, cy + Math.sin(a) * 5.5 * s, 4.6 * s, 2.5 * s, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = palette.center;
        ctx.beginPath();
        ctx.arc(cx * s, cy, 2.6 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

// 15. 蓝雪花 (Airy sky-blue blossom clusters)
function drawPlumbago(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 52 : stage === 2 ? 78 : 92) * s;

  const branches = [
    [-26, -h * 0.74],
    [-8, -h],
    [16, -h * 0.92],
    [30, -h * 0.66],
  ];

  branches.forEach(([bx, by], i) => {
    if (stage === 1 && i > 1) return;
    const tx = bx * s + sway * 30 * s;
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = 2.0 * s;
    ctx.beginPath();
    ctx.moveTo(bx * 0.2 * s, 0);
    ctx.quadraticCurveTo(bx * 0.6 * s, by * 0.5, tx, by);
    ctx.stroke();

    drawOrganicLeaf(ctx, tx * 0.55, by * 0.5, 16 * s, 6.5 * s, -2.4 + sway, palette.leaf, palette.leafLight, palette.leafDark);
    drawOrganicLeaf(ctx, tx * 0.65, by * 0.68, 15 * s, 6 * s, -0.6 + sway, palette.leaf, palette.leafLight, palette.leafDark);

    if (stage >= 2) {
      const count = stage === 3 ? 6 : 3;
      for (let k = 0; k < count; k++) {
        const a = (k * Math.PI * 2) / count;
        const fx = tx + Math.cos(a) * (stage === 3 ? 9 : 4.5) * s;
        const fy = by + Math.sin(a) * (stage === 3 ? 8 : 4.5) * s;
        for (let p = 0; p < 5; p++) {
          const pa = (p * Math.PI * 2) / 5;
          ctx.fillStyle = p % 2 === 0 ? palette.bloom : palette.bloomAccent;
          ctx.beginPath();
          ctx.ellipse(fx + Math.cos(pa) * 3.8 * s, fy + Math.sin(pa) * 3.8 * s, 3.2 * s, 2.0 * s, pa, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = palette.center;
        ctx.beginPath();
        ctx.arc(fx, fy, 1.3 * s, 0, Math.PI * 2);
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
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 54 : stage === 2 ? 78 : 94) * s;

  ctx.strokeStyle = palette.stem;
  ctx.lineWidth = 4.5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 2 * s);
  ctx.quadraticCurveTo(-4 * s, -h * 0.45, sway * 16 * s, -h * 0.85);
  ctx.stroke();

  const twigs = [
    [-26, -h * 0.62],
    [24, -h * 0.68],
    [-16, -h * 0.88],
    [16, -h * 0.92],
  ];
  for (const [bx, by] of twigs) {
    const tx = bx * s + sway * 24 * s;
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(0, by * 0.72);
    ctx.lineTo(tx, by);
    ctx.stroke();
    drawOrganicLeaf(ctx, tx, by, 20 * s, 7.5 * s, bx < 0 ? -2.4 + sway : -0.7 + sway, palette.leaf, palette.leafLight, palette.leafDark);
    drawOrganicLeaf(ctx, tx * 0.6, by * 0.86, 17 * s, 6.5 * s, bx < 0 ? -2.8 : -0.35, palette.leafDark, palette.leaf, palette.leafDark);

    // Golden-amber fragrant 4-petal osmanthus clusters
    if (stage >= 2) {
      const dots = stage === 3 ? 7 : 3;
      for (let k = 0; k < dots; k++) {
        const a = (k * Math.PI * 2) / dots;
        const ox = tx * 0.85 + Math.cos(a) * 8 * s;
        const oy = by + Math.sin(a) * 7 * s;
        ctx.fillStyle = k % 2 === 0 ? palette.bloom : palette.bloomAccent;
        ctx.beginPath();
        ctx.arc(ox, oy, 2.8 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

// 17. 红郁金香
function drawRedTulip(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 52 : stage === 2 ? 78 : 96) * s;

  // Sleek glaucous blade leaves
  drawOrganicLeaf(ctx, -10 * s, 2 * s, 72 * s, 11 * s, -1.9 + sway * 0.5, palette.leaf, palette.leafLight, palette.leafDark);
  drawOrganicLeaf(ctx, 10 * s, 2 * s, 70 * s, 11 * s, -1.24 + sway * 0.5, palette.leaf, palette.leafLight, palette.leafDark);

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
    ctx.strokeStyle = palette.stem;
    ctx.lineWidth = 3.0 * s;
    ctx.beginPath();
    ctx.moveTo(t.x * 0.35 * s, 0);
    ctx.quadraticCurveTo(t.x * 0.65 * s, -t.h * 0.5, tx, -t.h);
    ctx.stroke();

    if (stage >= 2) {
      const open = stage === 3 ? 1.0 : 0.62;
      ctx.save();
      ctx.translate(tx, -t.h);
      ctx.rotate(t.x * 0.008 + sway * 0.8);
      // Center petal
      ctx.fillStyle = palette.bloomAccent;
      ctx.beginPath();
      ctx.ellipse(0, -10 * s, 7.5 * s * open, 14 * s * open, 0, 0, Math.PI * 2);
      ctx.fill();
      // Left & right cup petals
      ctx.fillStyle = palette.bloom;
      ctx.beginPath();
      ctx.ellipse(-5.2 * s * open, -8 * s, 7 * s * open, 13.5 * s * open, -0.25, 0, Math.PI * 2);
      ctx.ellipse(5.2 * s * open, -8 * s, 7 * s * open, 13.5 * s * open, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

// 18. 风信子 (Dense periwinkle star-blossom spire)
function drawHyacinth(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 46 : stage === 2 ? 74 : 92) * s;

  for (const ang of [-2.02, -1.78, -1.36, -1.12]) {
    drawOrganicLeaf(ctx, 0, 0, 62 * s, 9.5 * s, ang + sway * 0.4, palette.leaf, palette.leafLight, palette.leafDark);
  }

  const tx = sway * 24 * s;
  ctx.strokeStyle = palette.stem;
  ctx.lineWidth = 4.6 * s;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(tx * 0.4, -h * 0.5, tx, -h);
  ctx.stroke();

  if (stage >= 2) {
    const rows = stage === 3 ? 7 : 4;
    for (let r = 0; r < rows; r++) {
      const fy = -h * 0.42 - r * 7.5 * s;
      const spread = (1 - Math.abs(r / rows - 0.45)) * (stage === 3 ? 13 : 8) * s;
      for (let c = -1; c <= 1; c++) {
        const fx = tx * (0.4 + (r / rows) * 0.6) + c * spread * 0.65;
        ctx.fillStyle = (r + c) % 2 === 0 ? palette.bloom : palette.bloomAccent;
        ctx.beginPath();
        ctx.arc(fx, fy, (stage === 3 ? 5.6 : 4.0) * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = palette.center;
        ctx.beginPath();
        ctx.arc(fx, fy, 1.6 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

// 19. 玉露多肉 (Translucent crystal jewel rosette)
function drawHaworthia(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const count = stage === 1 ? 6 : stage === 2 ? 9 : 13;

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
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, palette.leafDark);
      g.addColorStop(0.55, palette.leaf);
      g.addColorStop(0.85, palette.leafLight);
      g.addColorStop(1, 'rgba(235, 255, 240, 0.92)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -4 * s);
      ctx.quadraticCurveTo(len * 0.7, -8.5 * s, len, 0);
      ctx.quadraticCurveTo(len * 0.7, 8.5 * s, 0, 4 * s);
      ctx.closePath();
      ctx.fill();

      // Glossy jewel-window highlight at leaf tip!
      ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.beginPath();
      ctx.ellipse(len * 0.76, -1.6 * s, len * 0.16, 2.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

// 20. 红掌 (Waxy scarlet heart spathes)
function drawAnthurium(
  ctx: CanvasRenderingContext2D,
  plant: PlantDef,
  s: number,
  stage: number,
  sway: number,
): void {
  const { palette } = plant;
  const h = (stage === 1 ? 52 : stage === 2 ? 74 : 88) * s;

  // Glossy dark emerald leaves
  drawOrganicLeaf(ctx, -6 * s, 0, 46 * s, 16 * s, -2.35 + sway * 0.5, palette.leaf, palette.leafLight, palette.leafDark);
  drawOrganicLeaf(ctx, 6 * s, 0, 48 * s, 17 * s, -0.78 + sway * 0.5, palette.leaf, palette.leafLight, palette.leafDark);
  drawOrganicLeaf(ctx, 0, -4 * s, 54 * s, 18 * s, -1.6 + sway * 0.6, palette.leafDark, palette.leaf, palette.leafDark);

  if (stage >= 2) {
    const spathes =
      stage === 3
        ? [
            [-20, -h * 0.84, 15, -0.35],
            [2, -h, 18, 0.06],
            [22, -h * 0.78, 14, 0.38],
          ]
        : [[0, -h * 0.9, 13, 0.05]];

    for (const [sx, sy, sr, rot] of spathes) {
      const tx = sx * s + sway * 26 * s;
      ctx.strokeStyle = palette.stem;
      ctx.lineWidth = 2.6 * s;
      ctx.beginPath();
      ctx.moveTo(sx * 0.2 * s, 0);
      ctx.quadraticCurveTo(sx * 0.5 * s, sy * 0.5, tx, sy);
      ctx.stroke();

      ctx.save();
      ctx.translate(tx, sy);
      ctx.rotate(rot + sway * 0.6);
      // Scarlet waxy heart spathe
      const g = ctx.createLinearGradient(-sr * s, -sr * s, sr * s, sr * s);
      g.addColorStop(0, palette.bloomAccent);
      g.addColorStop(0.55, palette.bloom);
      g.addColorStop(1, '#9d252b');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, sr * 0.8 * s);
      ctx.bezierCurveTo(-sr * 1.15 * s, sr * 0.2 * s, -sr * 0.95 * s, -sr * 0.95 * s, 0, -sr * 0.45 * s);
      ctx.bezierCurveTo(sr * 0.95 * s, -sr * 0.95 * s, sr * 1.15 * s, sr * 0.2 * s, 0, sr * 0.8 * s);
      ctx.fill();

      // Golden-cream spadix spike
      ctx.strokeStyle = palette.center;
      ctx.lineWidth = 3.2 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 2 * s);
      ctx.lineTo(1.5 * s, -sr * 0.95 * s);
      ctx.stroke();
      ctx.restore();
    }
  }
}

/** Gentle interactive care visitor: cute seven-spot ladybug or fluffy warm dust puff */
function drawCareEvent(
  ctx: CanvasRenderingContext2D,
  kind: CareEventKind,
  s: number,
  time: number,
  phase: number,
): void {
  const bob = Math.sin(time * 2.8 + phase) * 2.5 * s;
  const cx = 18 * s;
  const cy = -44 * s + bob;

  ctx.save();
  ctx.translate(cx, cy);

  // Subtle inviting halo
  const halo = ctx.createRadialGradient(0, 0, 2 * s, 0, 0, 14 * s);
  halo.addColorStop(0, 'rgba(255, 245, 200, 0.55)');
  halo.addColorStop(1, 'rgba(255, 245, 200, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 14 * s, 0, Math.PI * 2);
  ctx.fill();

  if (kind === 'ladybug') {
    ctx.rotate(Math.sin(time * 2.2) * 0.16);
    ctx.fillStyle = '#dc4c46';
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.2 * s, 7.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Black head & spots
    ctx.fillStyle = '#2d2825';
    ctx.beginPath();
    ctx.arc(0, -6.2 * s, 3.0 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2d2825';
    ctx.lineWidth = 1.0 * s;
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
    // Cozy warm translucent lint/dust puff
    ctx.fillStyle = 'rgba(235, 224, 206, 0.85)';
    for (const [dx, dy, dr] of [
      [-4, 1, 4.5],
      [1, -2, 5.2],
      [5, 2, 4.0],
      [0, 3, 4.4],
    ]) {
      ctx.beginPath();
      ctx.arc(dx * s, dy * s, dr * s, 0, Math.PI * 2);
      ctx.fill();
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
    ctx.fillStyle = `rgba(174, 232, 255, ${alpha * (1 - progress / 1.25)})`;
    ctx.beginPath();
    ctx.ellipse(dx, dy, 2.5 * s, 4.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
