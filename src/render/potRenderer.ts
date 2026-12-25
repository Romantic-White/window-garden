import type { PotDef } from '../types';
import { hexAlpha } from './colorUtils';

export interface PotRenderOptions {
  /** Base scale around 1.0 = ~82px wide pot */
  scale: number;
  /** 0..1 soil moisture: darker moist soil vs warm dry soil */
  moisture?: number;
  /** 0..1 ambient night factor to soften highlights & add warm rim */
  nightMix?: number;
  /** Whether to draw contact shadow underneath (true on sill/shelf, false on hanging/thumb) */
  drawShadow?: boolean;
  /** Optional subtle highlight ring when hovered */
  hovered?: boolean;
}

export interface PotMetrics {
  /** Y offset from pot bottom center (0, 0) up to soil surface center */
  soilY: number;
  /** Half-width of the pot rim opening */
  rimHalfW: number;
  /** Total pot height */
  height: number;
}

export function getPotMetrics(pot: PotDef, scale: number): PotMetrics {
  const s = scale;
  switch (pot.style) {
    case 'hydro_glass':
      return { soilY: -78 * s, rimHalfW: 16 * s, height: 84 * s };
    case 'glass_moss_orb':
      return { soilY: -54 * s, rimHalfW: 28 * s, height: 70 * s };
    case 'wood_crate':
    case 'red_clay_square':
      return { soilY: -58 * s, rimHalfW: 36 * s, height: 64 * s };
    case 'amber_urn':
      return { soilY: -70 * s, rimHalfW: 24 * s, height: 74 * s };
    case 'rattan_basket':
    case 'bamboo_basket':
      return { soilY: -58 * s, rimHalfW: 36 * s, height: 64 * s };
    case 'celadon_lotus':
    case 'cloud_porcelain':
    case 'pumpkin_glaze':
      return { soilY: -56 * s, rimHalfW: 35 * s, height: 62 * s };
    default:
      return { soilY: -64 * s, rimHalfW: 35 * s, height: 68 * s };
  }
}

/**
 * Draws the pot anchored at (x, y) where (x, y) is the BOTTOM CENTER resting point of the pot.
 * Returns PotMetrics so plantRenderer can emerge directly from the soil surface.
 */
export function drawPot(
  ctx: CanvasRenderingContext2D,
  pot: PotDef,
  x: number,
  y: number,
  opts: PotRenderOptions,
): PotMetrics {
  const s = opts.scale;
  const moisture = opts.moisture ?? 0.75;
  const nightMix = opts.nightMix ?? 0;
  const metrics = getPotMetrics(pot, s);

  ctx.save();
  ctx.translate(x, y);

  // Soft warm contact shadow on wooden sill / shelf
  if (opts.drawShadow) {
    ctx.save();
    const shGrad = ctx.createRadialGradient(
      4 * s,
      2 * s,
      4 * s,
      4 * s,
      2 * s,
      48 * s,
    );
    shGrad.addColorStop(0, `rgba(48, 28, 16, ${0.38 + nightMix * 0.14})`);
    shGrad.addColorStop(0.6, `rgba(62, 36, 20, ${0.18 + nightMix * 0.08})`);
    shGrad.addColorStop(1, 'rgba(62, 36, 20, 0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(4 * s, 2 * s, 46 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Hover aura
  if (opts.hovered) {
    ctx.save();
    ctx.shadowColor = 'rgba(255, 224, 152, 0.72)';
    ctx.shadowBlur = 16 * s;
    ctx.fillStyle = 'rgba(255, 240, 200, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, -metrics.height * 0.45, 46 * s, metrics.height * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  switch (pot.style) {
    case 'terracotta':
      drawTerracottaPot(ctx, s, moisture);
      break;
    case 'blue_white':
      drawBlueWhitePot(ctx, s, moisture);
      break;
    case 'cream_cat':
      drawCreamCatPot(ctx, s, moisture);
      break;
    case 'polka_glaze':
      drawPolkaGlazePot(ctx, s, moisture);
      break;
    case 'matcha_crackle':
      drawMatchaCracklePot(ctx, s, moisture);
      break;
    case 'red_clay_square':
      drawRedClaySquarePot(ctx, s, moisture);
      break;
    case 'glass_moss_orb':
      drawGlassMossOrb(ctx, s, moisture);
      break;
    case 'rattan_basket':
      drawRattanBasket(ctx, s, moisture);
      break;
    case 'sakura_glaze':
      drawSakuraGlazePot(ctx, s, moisture);
      break;
    case 'starry_navy':
      drawStarryNavyPot(ctx, s, moisture);
      break;
    case 'wood_crate':
      drawWoodCratePot(ctx, s, moisture);
      break;
    case 'pumpkin_glaze':
      drawPumpkinGlazePot(ctx, s, moisture);
      break;
    case 'bamboo_basket':
      drawBambooBasket(ctx, s, moisture);
      break;
    case 'hydro_glass':
      drawHydroGlassBottle(ctx, s);
      break;
    case 'amber_urn':
      drawAmberUrnPot(ctx, s, moisture);
      break;
    case 'cloud_porcelain':
      drawCloudPorcelainPot(ctx, s, moisture);
      break;
    case 'celadon_lotus':
      drawCeladonLotusPot(ctx, s, moisture);
      break;
    case 'lemon_ceramic':
      drawLemonCeramicPot(ctx, s, moisture);
      break;
  }

  // Soft evening shadow glaze over pot silhouette (no canvas-wide source-atop rectangle!)
  if (nightMix > 0.05) {
    ctx.save();
    ctx.fillStyle = `rgba(26, 30, 58, ${nightMix * 0.22})`;
    ctx.beginPath();
    ctx.ellipse(0, -metrics.height * 0.48, metrics.rimHalfW * 1.02, metrics.height * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
  return metrics;
}

/** Shared rich organic soil ellipse with moisture tint & tiny pebble texture */
function drawSoilTop(
  ctx: CanvasRenderingContext2D,
  s: number,
  y: number,
  rx: number,
  ry: number,
  moisture: number,
): void {
  const dry = 1 - moisture;
  const r = Math.round(74 + dry * 38);
  const g = Math.round(52 + dry * 28);
  const b = Math.round(38 + dry * 18);

  const grad = ctx.createRadialGradient(-rx * 0.2, y - ry * 0.2, rx * 0.1, 0, y, rx * 1.05);
  grad.addColorStop(0, `rgb(${r + 22}, ${g + 16}, ${b + 12})`);
  grad.addColorStop(0.7, `rgb(${r}, ${g}, ${b})`);
  grad.addColorStop(1, `rgb(${Math.max(24, r - 24)}, ${Math.max(18, g - 20)}, ${Math.max(12, b - 14)})`);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Gentle organic soil mound crumbs
  ctx.fillStyle = `rgba(${r + 34}, ${g + 25}, ${b + 18}, 0.5)`;
  const crumbs = [
    [-0.45, 0.1, 2.4],
    [-0.18, -0.22, 1.9],
    [0.24, 0.16, 2.6],
    [0.48, -0.08, 1.8],
    [0.05, 0.26, 2.0],
  ];
  for (const [cx, cy, rad] of crumbs) {
    ctx.beginPath();
    ctx.ellipse(cx * rx, y + cy * ry, rad * s, rad * 0.65 * s, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpecularStreak(
  ctx: CanvasRenderingContext2D,
  x: number,
  y1: number,
  y2: number,
  width: number,
  alpha = 0.28,
): void {
  ctx.save();
  ctx.strokeStyle = `rgba(255, 252, 245, ${alpha})`;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y1);
  ctx.quadraticCurveTo(x - width * 0.9, (y1 + y2) * 0.5, x + width * 0.35, y2);
  ctx.stroke();
  ctx.restore();
}

function traceRoundedTaperBody(
  ctx: CanvasRenderingContext2D,
  s: number,
  topW: number,
  botW: number,
  h: number,
  bulge = 0,
): void {
  ctx.beginPath();
  ctx.moveTo(-topW * s, -h * s);
  ctx.bezierCurveTo(
    -(topW + bulge) * s,
    -h * 0.55 * s,
    -(botW + bulge * 0.4) * s,
    -h * 0.15 * s,
    -botW * s,
    -3 * s,
  );
  ctx.quadraticCurveTo(0, 4.5 * s, botW * s, -3 * s);
  ctx.bezierCurveTo(
    (botW + bulge * 0.4) * s,
    -h * 0.15 * s,
    (topW + bulge) * s,
    -h * 0.55 * s,
    topW * s,
    -h * s,
  );
  ctx.closePath();
}

// 1. 素烧粗陶盆
function drawTerracottaPot(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  traceRoundedTaperBody(ctx, s, 34, 23, 56, 2);
  const bodyGrad = ctx.createLinearGradient(-36 * s, -30 * s, 36 * s, -22 * s);
  bodyGrad.addColorStop(0, '#e39c78');
  bodyGrad.addColorStop(0.32, '#cc7b56');
  bodyGrad.addColorStop(0.75, '#ad5d3d');
  bodyGrad.addColorStop(1, '#8c472d');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Subtle chalky handmade clay mineral patina
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(248, 233, 215, 0.12)';
  ctx.beginPath();
  ctx.ellipse(-10 * s, -24 * s, 22 * s, 14 * s, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rim shadow
  ctx.fillStyle = 'rgba(72, 32, 18, 0.25)';
  ctx.fillRect(-34 * s, -54 * s, 68 * s, 4.5 * s);

  // Classic wide terracotta collar rim
  const rimGrad = ctx.createLinearGradient(-39 * s, -62 * s, 39 * s, -62 * s);
  rimGrad.addColorStop(0, '#ebaa86');
  rimGrad.addColorStop(0.35, '#d58660');
  rimGrad.addColorStop(0.8, '#b46241');
  rimGrad.addColorStop(1, '#944b30');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.roundRect(-38.5 * s, -66 * s, 77 * s, 13.5 * s, 4.5 * s);
  ctx.fill();

  // Soft painterly outline
  ctx.strokeStyle = 'rgba(110, 52, 30, 0.35)';
  ctx.lineWidth = 1.2 * s;
  ctx.stroke();

  // Rim top & soil
  ctx.fillStyle = '#ba6b49';
  ctx.beginPath();
  ctx.ellipse(0, -64.5 * s, 37 * s, 7.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  drawSoilTop(ctx, s, -64 * s, 32.5 * s, 5.8 * s, moisture);
}

// 2. 青花瓷圆盆
function drawBlueWhitePot(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  // Foot ring
  ctx.fillStyle = '#d7d5ce';
  ctx.beginPath();
  ctx.ellipse(0, -2 * s, 21 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  traceRoundedTaperBody(ctx, s, 34, 21, 61, 10);
  const grad = ctx.createLinearGradient(-42 * s, -34 * s, 42 * s, -30 * s);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.35, '#f5f4ef');
  grad.addColorStop(0.78, '#dcded9');
  grad.addColorStop(1, '#bfc6ca');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Cobalt blue rim & foot bands
  ctx.strokeStyle = '#365f98';
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.moveTo(-42 * s, -54 * s);
  ctx.quadraticCurveTo(0, -48 * s, 42 * s, -54 * s);
  ctx.stroke();

  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.moveTo(-42 * s, -49 * s);
  ctx.quadraticCurveTo(0, -43 * s, 42 * s, -49 * s);
  ctx.stroke();

  // Flowing cobalt floral vine
  ctx.strokeStyle = '#3b67a4';
  ctx.lineWidth = 1.7 * s;
  ctx.beginPath();
  ctx.moveTo(-36 * s, -30 * s);
  ctx.bezierCurveTo(-18 * s, -42 * s, -8 * s, -16 * s, 10 * s, -30 * s);
  ctx.bezierCurveTo(22 * s, -40 * s, 30 * s, -20 * s, 40 * s, -28 * s);
  ctx.stroke();

  // Delicate blue blossoms along vine
  const blossoms = [
    [-21, -33, 5.2],
    [0, -26, 6.0],
    [22, -32, 4.8],
  ];
  for (const [bx, by, br] of blossoms) {
    ctx.fillStyle = '#3f6da9';
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.ellipse(
        (bx + Math.cos(a) * br * 0.65) * s,
        (by + Math.sin(a) * br * 0.65) * s,
        br * 0.48 * s,
        br * 0.34 * s,
        a,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.fillStyle = '#eff2f7';
    ctx.beginPath();
    ctx.arc(bx * s, by * s, br * 0.26 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lower cobalt lotus petal border
  ctx.strokeStyle = 'rgba(54, 95, 152, 0.72)';
  ctx.lineWidth = 1.4 * s;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(i * 10 * s, -7 * s, 5.5 * s, Math.PI, 0);
    ctx.stroke();
  }
  ctx.restore();

  drawSpecularStreak(ctx, -23 * s, -48 * s, -18 * s, 4.2 * s, 0.55);

  // Porcelain rim
  ctx.fillStyle = '#eeefe9';
  ctx.beginPath();
  ctx.ellipse(0, -63 * s, 35.5 * s, 7.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(54, 95, 152, 0.45)';
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();
  drawSoilTop(ctx, s, -63 * s, 31 * s, 5.5 * s, moisture);
}

// 3. 奶油猫耳盆
function drawCreamCatPot(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  // Cute sculpted cat ears rising from the rim
  const drawEar = (sign: number) => {
    ctx.fillStyle = '#f7ebd5';
    ctx.beginPath();
    ctx.moveTo(sign * 18 * s, -62 * s);
    ctx.quadraticCurveTo(sign * 28 * s, -78 * s, sign * 34 * s, -60 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(176, 145, 114, 0.4)';
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();

    // Soft pink inner ear
    ctx.fillStyle = '#efc0b9';
    ctx.beginPath();
    ctx.moveTo(sign * 21.5 * s, -63 * s);
    ctx.quadraticCurveTo(sign * 27.5 * s, -72.5 * s, sign * 30.8 * s, -61.5 * s);
    ctx.closePath();
    ctx.fill();
  };
  drawEar(-1);
  drawEar(1);

  traceRoundedTaperBody(ctx, s, 34, 24, 62, 6);
  const grad = ctx.createLinearGradient(-38 * s, -32 * s, 38 * s, -28 * s);
  grad.addColorStop(0, '#fffaf0');
  grad.addColorStop(0.42, '#f6ebd8');
  grad.addColorStop(0.82, '#e2cfb5');
  grad.addColorStop(1, '#ccb496');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(164, 134, 102, 0.32)';
  ctx.lineWidth = 1.2 * s;
  ctx.stroke();

  // Tiny cute happy cat face
  ctx.strokeStyle = '#6c5342';
  ctx.lineWidth = 1.7 * s;
  ctx.lineCap = 'round';
  // Closed happy eyes
  ctx.beginPath();
  ctx.arc(-11 * s, -35 * s, 3.8 * s, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(11 * s, -35 * s, 3.8 * s, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();

  // Tiny pink nose + w mouth
  ctx.fillStyle = '#df8d84';
  ctx.beginPath();
  ctx.arc(0, -31.5 * s, 2.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4 * s, -28.5 * s);
  ctx.quadraticCurveTo(-2 * s, -26 * s, 0, -29.5 * s);
  ctx.quadraticCurveTo(2 * s, -26 * s, 4 * s, -28.5 * s);
  ctx.stroke();

  // Rosy cheeks
  ctx.fillStyle = 'rgba(235, 152, 145, 0.42)';
  ctx.beginPath();
  ctx.ellipse(-18 * s, -30 * s, 4.5 * s, 2.8 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(18 * s, -30 * s, 4.5 * s, 2.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Little whiskers
  ctx.strokeStyle = 'rgba(108, 83, 66, 0.5)';
  ctx.lineWidth = 1.1 * s;
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sign * 19 * s, -33 * s);
    ctx.lineTo(sign * 27 * s, -34.5 * s);
    ctx.moveTo(sign * 19 * s, -29.5 * s);
    ctx.lineTo(sign * 27 * s, -28.5 * s);
    ctx.stroke();
  }

  drawSpecularStreak(ctx, -24 * s, -50 * s, -20 * s, 3.5 * s, 0.5);

  ctx.fillStyle = '#efe2cd';
  ctx.beginPath();
  ctx.ellipse(0, -63 * s, 34.5 * s, 6.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  drawSoilTop(ctx, s, -63 * s, 30.5 * s, 5.4 * s, moisture);
}

// 4. 波点釉彩盆
function drawPolkaGlazePot(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  traceRoundedTaperBody(ctx, s, 34, 24, 62, 5);
  const grad = ctx.createLinearGradient(-38 * s, -30 * s, 38 * s, -28 * s);
  grad.addColorStop(0, '#b9dcd3');
  grad.addColorStop(0.45, '#92bfb4');
  grad.addColorStop(0.85, '#6e9c92');
  grad.addColorStop(1, '#588178');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  const dots = [
    [-22, -46, 4.4, '#fff7e6'],
    [-5, -50, 4.0, '#f7cf9c'],
    [14, -46, 4.6, '#fff7e6'],
    [27, -38, 3.8, '#f5c0ad'],
    [-26, -28, 4.2, '#f7cf9c'],
    [-9, -32, 4.8, '#fff7e6'],
    [9, -28, 4.3, '#f5c0ad'],
    [23, -18, 4.4, '#fff7e6'],
    [-16, -13, 4.5, '#f5c0ad'],
    [3, -11, 4.2, '#f7cf9c'],
  ] as const;
  for (const [dx, dy, dr, col] of dots) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(dx * s, dy * s, dr * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  drawSpecularStreak(ctx, -23 * s, -52 * s, -16 * s, 3.8 * s, 0.35);

  ctx.fillStyle = '#a4cec3';
  ctx.beginPath();
  ctx.ellipse(0, -63 * s, 35 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  drawSoilTop(ctx, s, -63 * s, 30.5 * s, 5.5 * s, moisture);
}

// 5. 抹茶冰裂瓷
function drawMatchaCracklePot(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  traceRoundedTaperBody(ctx, s, 35, 23, 62, 6);
  const grad = ctx.createLinearGradient(-38 * s, -32 * s, 38 * s, -28 * s);
  grad.addColorStop(0, '#c8d9bd');
  grad.addColorStop(0.4, '#a6be9b');
  grad.addColorStop(0.8, '#819b77');
  grad.addColorStop(1, '#667f5e');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Un-glazed stoneware base foot
  ctx.fillStyle = '#9b836b';
  ctx.fillRect(-38 * s, -11 * s, 76 * s, 14 * s);

  // Ice crackle network
  ctx.strokeStyle = 'rgba(244, 249, 238, 0.42)';
  ctx.lineWidth = 1.0 * s;
  const cracks: Array<[number, number, number, number, number, number]> = [
    [-28, -52, -16, -38, -22, -22],
    [-16, -38, -2, -44, 8, -29],
    [-2, -44, 14, -54, 24, -36],
    [8, -29, 22, -32, 30, -16],
    [-10, -24, 4, -18, 16, -12],
    [-22, -22, -8, -14, -14, -10],
  ];
  for (const [x1, y1, x2, y2, x3, y3] of cracks) {
    ctx.beginPath();
    ctx.moveTo(x1 * s, y1 * s);
    ctx.lineTo(x2 * s, y2 * s);
    ctx.lineTo(x3 * s, y3 * s);
    ctx.stroke();
  }
  ctx.restore();

  drawSpecularStreak(ctx, -23 * s, -52 * s, -18 * s, 4.2 * s, 0.36);

  ctx.fillStyle = '#b4c9a9';
  ctx.beginPath();
  ctx.ellipse(0, -63 * s, 35.5 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  drawSoilTop(ctx, s, -63 * s, 31 * s, 5.4 * s, moisture);
}

// 6. 红陶方盆
function drawRedClaySquarePot(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  const grad = ctx.createLinearGradient(-38 * s, -30 * s, 38 * s, -24 * s);
  grad.addColorStop(0, '#d88263');
  grad.addColorStop(0.55, '#ba6448');
  grad.addColorStop(0.62, '#9a4c34');
  grad.addColorStop(1, '#7e3b27');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-36 * s, -58 * s);
  ctx.lineTo(-31 * s, -2 * s);
  ctx.lineTo(31 * s, -2 * s);
  ctx.lineTo(36 * s, -58 * s);
  ctx.closePath();
  ctx.fill();

  // Architectural recessed geometric panel
  ctx.strokeStyle = 'rgba(246, 206, 184, 0.35)';
  ctx.lineWidth = 1.6 * s;
  ctx.strokeRect(-24 * s, -44 * s, 48 * s, 30 * s);
  ctx.strokeStyle = 'rgba(84, 34, 20, 0.32)';
  ctx.strokeRect(-22.5 * s, -42.5 * s, 45 * s, 27 * s);

  // Wide square top lip
  ctx.fillStyle = '#ce7455';
  ctx.beginPath();
  ctx.roundRect(-39 * s, -64 * s, 78 * s, 10 * s, 3 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(92, 40, 24, 0.32)';
  ctx.lineWidth = 1.1 * s;
  ctx.stroke();

  drawSoilTop(ctx, s, -59.5 * s, 33 * s, 5.4 * s, moisture);
}

// 7. 玻璃苔藓球
function drawGlassMossOrb(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  // Back glass wall
  const glassGrad = ctx.createRadialGradient(-12 * s, -44 * s, 6 * s, 0, -34 * s, 42 * s);
  glassGrad.addColorStop(0, 'rgba(240, 252, 254, 0.56)');
  glassGrad.addColorStop(0.65, 'rgba(188, 224, 229, 0.38)');
  glassGrad.addColorStop(1, 'rgba(128, 178, 188, 0.55)');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.arc(0, -34 * s, 36 * s, 0, Math.PI * 2);
  ctx.fill();

  // Inner layered pebbles + dark soil + lush emerald moss bed
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, -34 * s, 33.5 * s, 0, Math.PI * 2);
  ctx.clip();

  // Pebble bottom layer
  ctx.fillStyle = '#c5bfb0';
  ctx.fillRect(-36 * s, -15 * s, 72 * s, 20 * s);
  const pebbles = [
    [-20, -8, 6.5, '#d8d0c0'],
    [-8, -6, 7.2, '#b0a896'],
    [6, -7, 6.8, '#d4ccbc'],
    [19, -9, 6.0, '#9f9684'],
    [-14, -12, 5.2, '#e2dacb'],
    [13, -12, 5.4, '#b8b09e'],
  ] as const;
  for (const [px, py, pr, col] of pebbles) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(px * s, py * s, pr * s, pr * 0.65 * s, 0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rich soil layer
  ctx.fillStyle = moisture > 0.5 ? '#4e3929' : '#6c523c';
  ctx.fillRect(-36 * s, -32 * s, 72 * s, 19 * s);

  // Soft mossy cushion visible through glass
  const mossGrad = ctx.createLinearGradient(0, -45 * s, 0, -28 * s);
  mossGrad.addColorStop(0, '#85bc72');
  mossGrad.addColorStop(1, '#4f8546');
  ctx.fillStyle = mossGrad;
  ctx.beginPath();
  ctx.moveTo(-36 * s, -32 * s);
  ctx.quadraticCurveTo(-18 * s, -44 * s, 0, -38 * s);
  ctx.quadraticCurveTo(18 * s, -44 * s, 36 * s, -32 * s);
  ctx.lineTo(36 * s, -24 * s);
  ctx.lineTo(-36 * s, -24 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Glass opening rim & bright curved reflection
  ctx.strokeStyle = 'rgba(225, 245, 248, 0.82)';
  ctx.lineWidth = 2.0 * s;
  ctx.beginPath();
  ctx.arc(0, -34 * s, 35.5 * s, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(232, 248, 250, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, -61 * s, 26 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();

  // Curved glass highlights
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 4.2 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -34 * s, 29 * s, Math.PI * 1.12, Math.PI * 1.42);
  ctx.stroke();

  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.arc(0, -34 * s, 29 * s, Math.PI * 0.15, Math.PI * 0.34);
  ctx.stroke();
}

// 8. 藤编吊篮
function drawRattanBasket(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  traceRoundedTaperBody(ctx, s, 36, 22, 58, 8);
  const grad = ctx.createLinearGradient(-40 * s, -30 * s, 40 * s, -28 * s);
  grad.addColorStop(0, '#dfb377');
  grad.addColorStop(0.45, '#c79658');
  grad.addColorStop(0.85, '#9d6e3a');
  grad.addColorStop(1, '#7e5429');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Criss-cross woven rattan texture
  ctx.strokeStyle = 'rgba(116, 74, 34, 0.42)';
  ctx.lineWidth = 2.0 * s;
  for (let y = -52; y <= -4; y += 9) {
    ctx.beginPath();
    ctx.moveTo(-42 * s, y * s);
    ctx.quadraticCurveTo(0, (y + 5) * s, 42 * s, y * s);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(248, 224, 178, 0.32)';
  ctx.lineWidth = 1.8 * s;
  for (let x = -34; x <= 34; x += 10) {
    ctx.beginPath();
    ctx.moveTo(x * s, -60 * s);
    ctx.lineTo(x * 0.72 * s, 0);
    ctx.stroke();
  }
  ctx.restore();

  // Braided rope rim
  ctx.fillStyle = '#d6a86c';
  ctx.beginPath();
  ctx.roundRect(-39 * s, -64 * s, 78 * s, 10 * s, 5 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122, 79, 36, 0.5)';
  ctx.lineWidth = 1.4 * s;
  for (let x = -33; x <= 33; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x * s, -63 * s);
    ctx.lineTo((x + 4) * s, -55 * s);
    ctx.stroke();
  }

  drawSoilTop(ctx, s, -59.5 * s, 32 * s, 5.4 * s, moisture);
}

// 9. 樱花粉釉盆
function drawSakuraGlazePot(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  traceRoundedTaperBody(ctx, s, 34, 24, 62, 6);
  const grad = ctx.createLinearGradient(-20 * s, -64 * s, 26 * s, 0);
  grad.addColorStop(0, '#fde2e7');
  grad.addColorStop(0.45, '#f2c1cb');
  grad.addColorStop(0.85, '#dc9aa9');
  grad.addColorStop(1, '#c37b8e');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Floating kiln-glazed sakura petals
  const petals = [
    [-16, -40, 0.4],
    [4, -26, -0.5],
    [19, -44, 0.8],
    [-6, -15, 0.2],
  ];
  for (const [px, py, rot] of petals) {
    ctx.save();
    ctx.translate(px * s, py * s);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(255, 247, 250, 0.65)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.2 * s, 3.0 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  drawSpecularStreak(ctx, -23 * s, -50 * s, -18 * s, 4 * s, 0.46);

  ctx.fillStyle = '#f8d2da';
  ctx.beginPath();
  ctx.ellipse(0, -63 * s, 35 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  drawSoilTop(ctx, s, -63 * s, 30.5 * s, 5.5 * s, moisture);
}

// 10. 深海星夜盆
function drawStarryNavyPot(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  traceRoundedTaperBody(ctx, s, 35, 23, 62, 7);
  const grad = ctx.createLinearGradient(-38 * s, -52 * s, 38 * s, -10 * s);
  grad.addColorStop(0, '#445d8b');
  grad.addColorStop(0.42, '#2d4169');
  grad.addColorStop(0.82, '#1f2d4d');
  grad.addColorStop(1, '#152038');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Tiny hand-painted gold crescent moon
  ctx.fillStyle = '#f4d98c';
  ctx.beginPath();
  ctx.arc(-11 * s, -36 * s, 6.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d4169';
  ctx.beginPath();
  ctx.arc(-8.5 * s, -37.5 * s, 5.2 * s, 0, Math.PI * 2);
  ctx.fill();

  // Golden stars & stardust
  const stars = [
    [12, -44, 3.2],
    [22, -28, 2.2],
    [-23, -20, 2.4],
    [4, -18, 2.8],
    [17, -14, 1.8],
    [-2, -46, 1.9],
  ];
  for (const [sx, sy, sr] of stars) {
    ctx.fillStyle = '#f8e3a1';
    ctx.beginPath();
    ctx.moveTo(sx * s, (sy - sr) * s);
    ctx.lineTo((sx + sr * 0.32) * s, (sy - sr * 0.32) * s);
    ctx.lineTo((sx + sr) * s, sy * s);
    ctx.lineTo((sx + sr * 0.32) * s, (sy + sr * 0.32) * s);
    ctx.lineTo(sx * s, (sy + sr) * s);
    ctx.lineTo((sx - sr * 0.32) * s, (sy + sr * 0.32) * s);
    ctx.lineTo((sx - sr) * s, sy * s);
    ctx.lineTo((sx - sr * 0.32) * s, (sy - sr * 0.32) * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  drawSpecularStreak(ctx, -24 * s, -50 * s, -18 * s, 3.6 * s, 0.25);

  // Gold-rimmed indigo lip
  ctx.fillStyle = '#384e78';
  ctx.beginPath();
  ctx.ellipse(0, -63 * s, 35.5 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 217, 140, 0.65)';
  ctx.lineWidth = 1.5 * s;
  ctx.stroke();
  drawSoilTop(ctx, s, -63 * s, 31 * s, 5.4 * s, moisture);
}

// 11. 原木手作箱
function drawWoodCratePot(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  const slatColors = ['#d5aa79', '#c89967', '#bc8b59'];
  for (let i = 0; i < 3; i++) {
    const yTop = (-58 + i * 19) * s;
    const g = ctx.createLinearGradient(-38 * s, yTop, 38 * s, yTop);
    g.addColorStop(0, slatColors[i]);
    g.addColorStop(0.65, '#b68553');
    g.addColorStop(1, '#92643a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-37 * s, yTop, 74 * s, 18 * s, 2 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(98, 63, 33, 0.42)';
    ctx.lineWidth = 1.1 * s;
    ctx.stroke();
  }

  // Vertical corner posts & tiny brass nails
  for (const sign of [-1, 1]) {
    ctx.fillStyle = sign < 0 ? '#dfb888' : '#a37345';
    ctx.fillRect((sign < 0 ? -38 : 30) * s, -60 * s, 8 * s, 60 * s);
    ctx.strokeStyle = 'rgba(96, 62, 32, 0.35)';
    ctx.strokeRect((sign < 0 ? -38 : 30) * s, -60 * s, 8 * s, 60 * s);

    ctx.fillStyle = '#e7c677';
    for (const ny of [-51, -32, -13]) {
      ctx.beginPath();
      ctx.arc((sign < 0 ? -34 : 34) * s, ny * s, 1.7 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawSoilTop(ctx, s, -58.5 * s, 33.5 * s, 5.2 * s, moisture);
}

// 12. 南瓜暖釉盆
function drawPumpkinGlazePot(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  const lobes = [
    [-25, 16, '#c86631'],
    [25, 16, '#9f471e'],
    [-14, 18, '#e38748'],
    [14, 18, '#c05e2a'],
    [0, 19, '#ef9c5c'],
  ] as const;
  for (const [lx, rx, col] of lobes) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(lx * s, -29 * s, rx * s, 28 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(128, 52, 20, 0.28)';
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();
  }

  drawSpecularStreak(ctx, -18 * s, -44 * s, -16 * s, 3.8 * s, 0.38);

  ctx.fillStyle = '#dc7f42';
  ctx.beginPath();
  ctx.ellipse(0, -56 * s, 32 * s, 6.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  drawSoilTop(ctx, s, -56 * s, 27.5 * s, 5.2 * s, moisture);
}

// 13. 竹编小篮
function drawBambooBasket(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  traceRoundedTaperBody(ctx, s, 36, 25, 58, 5);
  const grad = ctx.createLinearGradient(-38 * s, -30 * s, 38 * s, -28 * s);
  grad.addColorStop(0, '#ebd5a3');
  grad.addColorStop(0.5, '#d5ba82');
  grad.addColorStop(0.9, '#ae9058');
  grad.addColorStop(1, '#927441');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Herringbone pale bamboo strips
  ctx.strokeStyle = 'rgba(135, 104, 52, 0.36)';
  ctx.lineWidth = 1.6 * s;
  for (let y = -54; y <= -2; y += 7.5) {
    ctx.beginPath();
    ctx.moveTo(-40 * s, y * s);
    ctx.lineTo(40 * s, y * s);
    ctx.stroke();
  }
  for (let x = -34; x <= 34; x += 8.5) {
    ctx.beginPath();
    ctx.moveTo(x * s, -58 * s);
    ctx.lineTo(x * 0.85 * s, 0);
    ctx.stroke();
  }
  ctx.restore();

  // Smoked bamboo rim band
  ctx.fillStyle = '#8b6a3c';
  ctx.beginPath();
  ctx.roundRect(-38.5 * s, -63 * s, 77 * s, 9 * s, 4 * s);
  ctx.fill();

  drawSoilTop(ctx, s, -58.5 * s, 32 * s, 5.2 * s, moisture);
}

// 14. 琉璃水培瓶
function drawHydroGlassBottle(ctx: CanvasRenderingContext2D, s: number): void {
  ctx.beginPath();
  ctx.moveTo(-16 * s, -80 * s);
  ctx.bezierCurveTo(-15 * s, -60 * s, -34 * s, -48 * s, -33 * s, -20 * s);
  ctx.quadraticCurveTo(-32 * s, 2 * s, 0, 3 * s);
  ctx.quadraticCurveTo(32 * s, 2 * s, 33 * s, -20 * s);
  ctx.bezierCurveTo(34 * s, -48 * s, 15 * s, -60 * s, 16 * s, -80 * s);
  ctx.closePath();

  const glassGrad = ctx.createLinearGradient(-34 * s, -40 * s, 34 * s, -36 * s);
  glassGrad.addColorStop(0, 'rgba(205, 240, 241, 0.65)');
  glassGrad.addColorStop(0.5, 'rgba(143, 206, 209, 0.45)');
  glassGrad.addColorStop(1, 'rgba(92, 162, 170, 0.62)');
  ctx.fillStyle = glassGrad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Translucent aqua water fill
  const waterGrad = ctx.createLinearGradient(0, -48 * s, 0, 2 * s);
  waterGrad.addColorStop(0, 'rgba(155, 218, 224, 0.52)');
  waterGrad.addColorStop(1, 'rgba(84, 156, 168, 0.68)');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(-38 * s, -44 * s, 76 * s, 50 * s);

  // Delicate submerged pale roots
  ctx.strokeStyle = 'rgba(246, 241, 224, 0.72)';
  ctx.lineWidth = 1.4 * s;
  const roots = [
    [-2, -74, -8, -42, -14, -14],
    [0, -74, -2, -38, -4, -9],
    [2, -74, 7, -40, 12, -16],
    [1, -60, 14, -36, 18, -22],
  ];
  for (const [x1, y1, cx, cy, x2, y2] of roots) {
    ctx.beginPath();
    ctx.moveTo(x1 * s, y1 * s);
    ctx.quadraticCurveTo(cx * s, cy * s, x2 * s, y2 * s);
    ctx.stroke();
  }

  // Water surface meniscus
  ctx.fillStyle = 'rgba(235, 252, 254, 0.62)';
  ctx.beginPath();
  ctx.ellipse(0, -44 * s, 28 * s, 4.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outer bottle sheen
  ctx.strokeStyle = 'rgba(238, 252, 253, 0.85)';
  ctx.lineWidth = 1.8 * s;
  ctx.stroke();

  drawSpecularStreak(ctx, -21 * s, -42 * s, -12 * s, 4.0 * s, 0.62);

  // Bottle lip
  ctx.fillStyle = 'rgba(220, 246, 247, 0.78)';
  ctx.beginPath();
  ctx.ellipse(0, -80 * s, 17.5 * s, 4.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 1.3 * s;
  ctx.stroke();
}

// 15. 复古琥珀瓮
function drawAmberUrnPot(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  // Twin delicate ear handles
  ctx.strokeStyle = '#9a5624';
  ctx.lineWidth = 4.2 * s;
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sign * 30 * s, -46 * s, 7.5 * s, 0, Math.PI * 2);
    ctx.stroke();
  }

  traceRoundedTaperBody(ctx, s, 25, 21, 70, 15);
  const grad = ctx.createRadialGradient(-14 * s, -44 * s, 5 * s, 0, -34 * s, 44 * s);
  grad.addColorStop(0, '#ecae63');
  grad.addColorStop(0.45, '#bf7433');
  grad.addColorStop(0.85, '#8c4c1d');
  grad.addColorStop(1, '#683412');
  ctx.fillStyle = grad;
  ctx.fill();

  drawSpecularStreak(ctx, -20 * s, -52 * s, -22 * s, 4.5 * s, 0.42);

  ctx.fillStyle = '#cf833f';
  ctx.beginPath();
  ctx.ellipse(0, -70 * s, 26.5 * s, 5.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  drawSoilTop(ctx, s, -70 * s, 22.5 * s, 4.4 * s, moisture);
}

// 16. 云朵白瓷盆
function drawCloudPorcelainPot(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  traceRoundedTaperBody(ctx, s, 33, 25, 54, 7);
  const grad = ctx.createLinearGradient(-36 * s, -28 * s, 36 * s, -26 * s);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, '#f4f6f9');
  grad.addColorStop(0.88, '#dce4ee');
  grad.addColorStop(1, '#c3d0df');
  ctx.fillStyle = grad;
  ctx.fill();

  // Fluffy scalloped cloud rim
  const puffs = [-28, -16, -4, 8, 20, 30];
  for (const px of puffs) {
    ctx.fillStyle = px < 6 ? '#fcfdff' : '#e6edf4';
    ctx.beginPath();
    ctx.arc(px * s, -53 * s, 9.2 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(165, 184, 204, 0.35)';
  ctx.lineWidth = 1.1 * s;
  ctx.beginPath();
  ctx.ellipse(0, -56 * s, 34 * s, 6.8 * s, 0, 0, Math.PI * 2);
  ctx.stroke();

  drawSoilTop(ctx, s, -56 * s, 29.5 * s, 5.2 * s, moisture);
}

// 17. 青瓷莲瓣盆
function drawCeladonLotusPot(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  traceRoundedTaperBody(ctx, s, 35, 22, 56, 8);
  const grad = ctx.createLinearGradient(-38 * s, -30 * s, 38 * s, -26 * s);
  grad.addColorStop(0, '#c6dfd4');
  grad.addColorStop(0.45, '#99bcb0');
  grad.addColorStop(0.85, '#72978c');
  grad.addColorStop(1, '#587b71');
  ctx.fillStyle = grad;
  ctx.fill();

  // Overlapping carved Song-dynasty lotus petal reliefs
  const petalXs = [-24, -12, 0, 12, 24];
  for (const px of petalXs) {
    ctx.fillStyle = hexAlpha('#e2f2ea', 0.25);
    ctx.strokeStyle = 'rgba(235, 248, 242, 0.55)';
    ctx.lineWidth = 1.3 * s;
    ctx.beginPath();
    ctx.moveTo((px - 10) * s, -8 * s);
    ctx.quadraticCurveTo(px * s, -48 * s, (px + 10) * s, -8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  drawSpecularStreak(ctx, -23 * s, -44 * s, -16 * s, 3.6 * s, 0.34);

  ctx.fillStyle = '#acd0c3';
  ctx.beginPath();
  ctx.ellipse(0, -56 * s, 35.5 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  drawSoilTop(ctx, s, -56 * s, 31 * s, 5.4 * s, moisture);
}

// 18. 暖黄柠檬瓷盆
function drawLemonCeramicPot(ctx: CanvasRenderingContext2D, s: number, moisture: number): void {
  traceRoundedTaperBody(ctx, s, 34, 24, 62, 5);
  const grad = ctx.createLinearGradient(-36 * s, -32 * s, 36 * s, -28 * s);
  grad.addColorStop(0, '#fff0a8');
  grad.addColorStop(0.45, '#f4d573');
  grad.addColorStop(0.85, '#dcb44a');
  grad.addColorStop(1, '#c09632');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Delicate painted lemon leaf & white citrus blossom motif
  ctx.fillStyle = '#65965d';
  ctx.beginPath();
  ctx.ellipse(-10 * s, -30 * s, 8.5 * s, 4.2 * s, -0.45, 0, Math.PI * 2);
  ctx.ellipse(10 * s, -32 * s, 8.0 * s, 3.8 * s, 0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fffdf6';
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.ellipse(
      Math.cos(a) * 5.2 * s,
      (-31 + Math.sin(a) * 5.2) * s,
      3.5 * s,
      2.4 * s,
      a,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.fillStyle = '#eb9f34';
  ctx.beginPath();
  ctx.arc(0, -31 * s, 2.3 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawSpecularStreak(ctx, -23 * s, -52 * s, -16 * s, 3.8 * s, 0.42);

  ctx.fillStyle = '#f8e08a';
  ctx.beginPath();
  ctx.ellipse(0, -63 * s, 35 * s, 6.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  drawSoilTop(ctx, s, -63 * s, 30.5 * s, 5.4 * s, moisture);
}
