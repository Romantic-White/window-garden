import type { PotDef } from '../types';
import { hexAlpha } from './colorUtils';
import {
  CEL_SHADOW,
  CEL_SHADOW_DEEP,
  drawInkHatching,
  INK_DARK,
  INK_MID,
  INK_SOFT,
  setInkStroke,
  WARM_GROUND_SHADOW,
} from './inkStyle';

export interface PotRenderOptions {
  /** Base scale around 1.0 = ~82px wide pot */
  scale: number;
  /** 0..1 soil moisture: darker moist soil vs warm dry soil */
  moisture?: number;
  /** 0..1 ambient night factor to soften highlights & deepen ink warmth */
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
 * Hand-inked sepia linework + flat pastel watercolor wash + crisp 1-side cel shadow + pen hatching.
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
  const lw = Math.max(1.4, 2.0 * s);

  ctx.save();
  ctx.translate(x, y);

  // Grounded warm oval shadow on wooden sill / shelf (flat watercolor wash, zero muddy black blur)
  if (opts.drawShadow) {
    ctx.fillStyle = WARM_GROUND_SHADOW;
    ctx.beginPath();
    ctx.ellipse(4 * s, 2.5 * s, 40 * s, 9.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gentle warm cream hover halo (storybook dotted outline)
  if (opts.hovered) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 246, 214, 0.92)';
    ctx.lineWidth = 3.2 * s;
    ctx.setLineDash([5 * s, 4 * s]);
    ctx.beginPath();
    ctx.ellipse(0, -metrics.height * 0.46, 44 * s, metrics.height * 0.56, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  switch (pot.style) {
    case 'terracotta':
      drawTerracottaPot(ctx, s, lw, moisture);
      break;
    case 'blue_white':
      drawBlueWhitePot(ctx, s, lw, moisture);
      break;
    case 'cream_cat':
      drawCreamCatPot(ctx, s, lw, moisture);
      break;
    case 'polka_glaze':
      drawPolkaGlazePot(ctx, s, lw, moisture);
      break;
    case 'matcha_crackle':
      drawMatchaCracklePot(ctx, s, lw, moisture);
      break;
    case 'red_clay_square':
      drawRedClaySquarePot(ctx, s, lw, moisture);
      break;
    case 'glass_moss_orb':
      drawGlassMossOrb(ctx, s, lw, moisture);
      break;
    case 'rattan_basket':
      drawRattanBasket(ctx, s, lw, moisture);
      break;
    case 'sakura_glaze':
      drawSakuraGlazePot(ctx, s, lw, moisture);
      break;
    case 'starry_navy':
      drawStarryNavyPot(ctx, s, lw, moisture);
      break;
    case 'wood_crate':
      drawWoodCratePot(ctx, s, lw, moisture);
      break;
    case 'pumpkin_glaze':
      drawPumpkinGlazePot(ctx, s, lw, moisture);
      break;
    case 'bamboo_basket':
      drawBambooBasket(ctx, s, lw, moisture);
      break;
    case 'hydro_glass':
      drawHydroGlassBottle(ctx, s, lw);
      break;
    case 'amber_urn':
      drawAmberUrnPot(ctx, s, lw, moisture);
      break;
    case 'cloud_porcelain':
      drawCloudPorcelainPot(ctx, s, lw, moisture);
      break;
    case 'celadon_lotus':
      drawCeladonLotusPot(ctx, s, lw, moisture);
      break;
    case 'lemon_ceramic':
      drawLemonCeramicPot(ctx, s, lw, moisture);
      break;
  }

  // Gentle cozy evening wash at night
  if (nightMix > 0.06) {
    ctx.save();
    ctx.fillStyle = `rgba(42, 46, 76, ${nightMix * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(0, -metrics.height * 0.48, metrics.rimHalfW * 1.04, metrics.height * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
  return metrics;
}

/** Shared tapered storybook pot body contour */
function traceTaperBody(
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
    -h * 0.54 * s,
    -(botW + bulge * 0.42) * s,
    -h * 0.16 * s,
    -botW * s,
    -3 * s,
  );
  ctx.quadraticCurveTo(0, 4.2 * s, botW * s, -3 * s);
  ctx.bezierCurveTo(
    (botW + bulge * 0.42) * s,
    -h * 0.16 * s,
    (topW + bulge) * s,
    -h * 0.54 * s,
    topW * s,
    -h * s,
  );
  ctx.closePath();
}

/** Clean 1-side cel-watercolor shadow band + subtle pen hatch ticks inside clipped pot body */
function applyPotCelShadow(
  ctx: CanvasRenderingContext2D,
  s: number,
  topW: number,
  h: number,
  deep = false,
): void {
  // Right-side & bottom curved cel shadow
  ctx.fillStyle = deep ? CEL_SHADOW_DEEP : CEL_SHADOW;
  ctx.beginPath();
  ctx.moveTo(topW * 0.25 * s, -h * s);
  ctx.quadraticCurveTo(topW * 0.36 * s, -h * 0.4 * s, topW * 0.08 * s, 5 * s);
  ctx.lineTo((topW + 18) * s, 8 * s);
  ctx.lineTo((topW + 18) * s, -h * s - 4 * s);
  ctx.closePath();
  ctx.fill();

  // Gentle soft shadow under top collar
  ctx.fillStyle = 'rgba(88, 67, 52, 0.11)';
  ctx.fillRect(-(topW + 12) * s, -h * s, (topW + 12) * 2 * s, 7 * s);

  // Subtle hand-drawn pen hatch ticks on the shadowed bottom-right belly
  drawInkHatching(ctx, topW * 0.46 * s, -h * 0.26 * s, 4, 3.8 * s, 7.5 * s, -0.58, s);
}

/** Hand-inked soil mound with tiny pebble dots and warm moisture tint */
function drawSoilTop(
  ctx: CanvasRenderingContext2D,
  s: number,
  lw: number,
  y: number,
  rx: number,
  ry: number,
  moisture: number,
): void {
  // Flat warm earth tone (richer cocoa when freshly watered, dusty tan when dry)
  ctx.fillStyle = moisture > 0.5 ? '#75543e' : '#967258';
  ctx.beginPath();
  ctx.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back crescent shadow inside soil rim
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(78, 59, 46, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, y - ry * 0.58, rx * 1.02, ry * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny hand-drawn pebble & soil crumb dots
  const crumbs: Array<[number, number, number, string]> = [
    [-0.44, 0.14, 2.2, '#b99c7e'],
    [-0.14, -0.18, 1.8, '#5f4331'],
    [0.24, 0.18, 2.4, '#c4a789'],
    [0.48, -0.06, 1.7, '#5c412f'],
    [0.04, 0.28, 1.9, '#b19172'],
  ];
  for (const [cx, cy, rad, col] of crumbs) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx * rx, y + cy * ry, rad * s, rad * 0.65 * s, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Inner soil rim ink contour
  setInkStroke(ctx, lw * 0.72, INK_MID);
  ctx.beginPath();
  ctx.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** Helper to draw standard hand-inked elliptical rim + soil */
function drawEllipticalRim(
  ctx: CanvasRenderingContext2D,
  s: number,
  lw: number,
  y: number,
  rx: number,
  ry: number,
  rimColor: string,
  moisture: number,
): void {
  ctx.fillStyle = rimColor;
  ctx.beginPath();
  ctx.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  setInkStroke(ctx, lw * 0.9, INK_DARK);
  ctx.stroke();
  drawSoilTop(ctx, s, lw, y, rx * 0.87, ry * 0.76, moisture);
}

// 1. 素烧粗陶盆
function drawTerracottaPot(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  traceTaperBody(ctx, s, 34, 23, 55, 2);
  ctx.fillStyle = '#d68c65';
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Soft warm sunlit pastel patch on left
  ctx.fillStyle = 'rgba(245, 224, 198, 0.24)';
  ctx.beginPath();
  ctx.ellipse(-15 * s, -28 * s, 14 * s, 20 * s, -0.15, 0, Math.PI * 2);
  ctx.fill();
  applyPotCelShadow(ctx, s, 34, 55);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  traceTaperBody(ctx, s, 34, 23, 55, 2);
  ctx.stroke();

  // Wide rustic terracotta collar rim
  ctx.fillStyle = '#de9973';
  ctx.beginPath();
  ctx.roundRect(-38.5 * s, -65.5 * s, 77 * s, 13 * s, 4.5 * s);
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = CEL_SHADOW;
  ctx.fillRect(10 * s, -66 * s, 32 * s, 15 * s);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  ctx.beginPath();
  ctx.roundRect(-38.5 * s, -65.5 * s, 77 * s, 13 * s, 4.5 * s);
  ctx.stroke();

  drawEllipticalRim(ctx, s, lw, -64.5 * s, 37 * s, 7.2 * s, '#cf845d', moisture);
}

// 2. 青花瓷圆盆
function drawBlueWhitePot(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  // Foot ring
  ctx.fillStyle = '#e7dfcf';
  ctx.beginPath();
  ctx.ellipse(0, -1.5 * s, 20 * s, 4.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  setInkStroke(ctx, lw * 0.85, INK_DARK);
  ctx.stroke();

  traceTaperBody(ctx, s, 34, 21, 61, 10);
  ctx.fillStyle = '#f5f0e5';
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Hand-painted dusty indigo-slate bands & floral vine
  setInkStroke(ctx, 2.2 * s, '#56789c');
  ctx.beginPath();
  ctx.moveTo(-42 * s, -54 * s);
  ctx.quadraticCurveTo(0, -48 * s, 42 * s, -54 * s);
  ctx.stroke();

  setInkStroke(ctx, 1.3 * s, '#56789c');
  ctx.beginPath();
  ctx.moveTo(-42 * s, -49 * s);
  ctx.quadraticCurveTo(0, -43 * s, 42 * s, -49 * s);
  ctx.stroke();

  setInkStroke(ctx, 1.6 * s, '#5a7ea3');
  ctx.beginPath();
  ctx.moveTo(-36 * s, -30 * s);
  ctx.bezierCurveTo(-18 * s, -41 * s, -8 * s, -17 * s, 10 * s, -30 * s);
  ctx.bezierCurveTo(22 * s, -39 * s, 30 * s, -21 * s, 40 * s, -28 * s);
  ctx.stroke();

  const blossoms: Array<[number, number, number]> = [
    [-21, -33, 5.0],
    [0, -26, 5.8],
    [22, -32, 4.6],
  ];
  for (const [bx, by, br] of blossoms) {
    ctx.fillStyle = '#6083a8';
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.ellipse(
        (bx + Math.cos(a) * br * 0.65) * s,
        (by + Math.sin(a) * br * 0.65) * s,
        br * 0.46 * s,
        br * 0.32 * s,
        a,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.fillStyle = '#f5f0e5';
    ctx.beginPath();
    ctx.arc(bx * s, by * s, br * 0.25 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  setInkStroke(ctx, 1.3 * s, '#6c8db0');
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(i * 10 * s, -7 * s, 5.2 * s, Math.PI, 0);
    ctx.stroke();
  }

  applyPotCelShadow(ctx, s, 40, 61);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  traceTaperBody(ctx, s, 34, 21, 61, 10);
  ctx.stroke();

  drawEllipticalRim(ctx, s, lw, -63 * s, 35.5 * s, 7.0 * s, '#f2ecdf', moisture);
}

// 3. 奶油猫耳盆
function drawCreamCatPot(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  const drawEar = (sign: number) => {
    ctx.fillStyle = '#f5ebd8';
    ctx.beginPath();
    ctx.moveTo(sign * 17 * s, -61 * s);
    ctx.quadraticCurveTo(sign * 27 * s, -79 * s, sign * 34 * s, -59 * s);
    ctx.closePath();
    ctx.fill();
    setInkStroke(ctx, lw, INK_DARK);
    ctx.stroke();

    ctx.fillStyle = '#ebb6ae';
    ctx.beginPath();
    ctx.moveTo(sign * 21 * s, -62.5 * s);
    ctx.quadraticCurveTo(sign * 27 * s, -72.5 * s, sign * 30.5 * s, -61 * s);
    ctx.closePath();
    ctx.fill();
  };
  drawEar(-1);
  drawEar(1);

  traceTaperBody(ctx, s, 34, 24, 62, 6);
  ctx.fillStyle = '#f6ecd9';
  ctx.fill();

  ctx.save();
  ctx.clip();
  applyPotCelShadow(ctx, s, 36, 62);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  traceTaperBody(ctx, s, 34, 24, 62, 6);
  ctx.stroke();

  // Adorable hand-inked cat face (Cats & Soup style!)
  setInkStroke(ctx, 1.7 * s, INK_DARK);
  ctx.beginPath();
  ctx.arc(-11 * s, -35 * s, 3.6 * s, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(11 * s, -35 * s, 3.6 * s, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  ctx.fillStyle = '#e2948b';
  ctx.beginPath();
  ctx.arc(0, -31.5 * s, 2.2 * s, 0, Math.PI * 2);
  ctx.fill();

  setInkStroke(ctx, 1.5 * s, INK_DARK);
  ctx.beginPath();
  ctx.moveTo(-4 * s, -28.5 * s);
  ctx.quadraticCurveTo(-2 * s, -26 * s, 0, -29.2 * s);
  ctx.quadraticCurveTo(2 * s, -26 * s, 4 * s, -28.5 * s);
  ctx.stroke();

  // Pastel blush ovals
  ctx.fillStyle = 'rgba(235, 148, 142, 0.48)';
  ctx.beginPath();
  ctx.ellipse(-18 * s, -30 * s, 4.8 * s, 2.8 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(18 * s, -30 * s, 4.8 * s, 2.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny whiskers
  setInkStroke(ctx, 1.2 * s, INK_SOFT);
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sign * 19 * s, -33 * s);
    ctx.lineTo(sign * 27 * s, -34.5 * s);
    ctx.moveTo(sign * 19 * s, -29.5 * s);
    ctx.lineTo(sign * 27 * s, -28.5 * s);
    ctx.stroke();
  }

  drawEllipticalRim(ctx, s, lw, -63 * s, 34.5 * s, 6.8 * s, '#efe2ca', moisture);
}

// 4. 波点釉彩盆
function drawPolkaGlazePot(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  traceTaperBody(ctx, s, 34, 24, 62, 5);
  ctx.fillStyle = '#a4c4b8';
  ctx.fill();

  ctx.save();
  ctx.clip();
  const dots: Array<[number, number, number, string]> = [
    [-22, -46, 4.5, '#fbf4e3'],
    [-5, -50, 4.1, '#f2cf94'],
    [14, -46, 4.6, '#fbf4e3'],
    [27, -38, 3.8, '#ebb9a6'],
    [-26, -28, 4.2, '#f2cf94'],
    [-9, -32, 4.8, '#fbf4e3'],
    [9, -28, 4.3, '#ebb9a6'],
    [23, -18, 4.4, '#fbf4e3'],
    [-16, -13, 4.5, '#ebb9a6'],
    [3, -11, 4.2, '#f2cf94'],
  ];
  for (const [dx, dy, dr, col] of dots) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(dx * s, dy * s, dr * s, 0, Math.PI * 2);
    ctx.fill();
    setInkStroke(ctx, 0.85 * s, hexAlpha(INK_MID, 0.35));
    ctx.stroke();
  }
  applyPotCelShadow(ctx, s, 36, 62);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  traceTaperBody(ctx, s, 34, 24, 62, 5);
  ctx.stroke();

  drawEllipticalRim(ctx, s, lw, -63 * s, 35 * s, 6.9 * s, '#b2cfc4', moisture);
}

// 5. 抹茶冰裂瓷
function drawMatchaCracklePot(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  traceTaperBody(ctx, s, 35, 23, 62, 6);
  ctx.fillStyle = '#a9c097';
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Unglazed warm clay foot band
  ctx.fillStyle = '#baa082';
  ctx.fillRect(-38 * s, -12 * s, 76 * s, 15 * s);
  setInkStroke(ctx, 1.4 * s, INK_MID);
  ctx.beginPath();
  ctx.moveTo(-38 * s, -12 * s);
  ctx.lineTo(38 * s, -12 * s);
  ctx.stroke();

  // Hand-drawn delicate crackle glaze lines
  setInkStroke(ctx, 1.0 * s, hexAlpha('#f6f3e4', 0.65));
  const cracks: Array<[number, number, number, number, number, number]> = [
    [-28, -52, -16, -38, -22, -22],
    [-16, -38, -2, -44, 8, -29],
    [-2, -44, 14, -54, 24, -36],
    [8, -29, 22, -32, 30, -16],
    [-10, -24, 4, -18, 16, -13],
    [-22, -22, -8, -14, -14, -12],
  ];
  for (const [x1, y1, x2, y2, x3, y3] of cracks) {
    ctx.beginPath();
    ctx.moveTo(x1 * s, y1 * s);
    ctx.lineTo(x2 * s, y2 * s);
    ctx.lineTo(x3 * s, y3 * s);
    ctx.stroke();
  }
  applyPotCelShadow(ctx, s, 37, 62);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  traceTaperBody(ctx, s, 35, 23, 62, 6);
  ctx.stroke();

  drawEllipticalRim(ctx, s, lw, -63 * s, 35.5 * s, 6.9 * s, '#b6cba4', moisture);
}

// 6. 红陶方盆
function drawRedClaySquarePot(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  const traceSquare = () => {
    ctx.beginPath();
    ctx.moveTo(-36 * s, -57 * s);
    ctx.lineTo(-30.5 * s, -2 * s);
    ctx.lineTo(30.5 * s, -2 * s);
    ctx.lineTo(36 * s, -57 * s);
    ctx.closePath();
  };

  traceSquare();
  ctx.fillStyle = '#cc7a5c';
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Clean 1-side cel shadow on right face
  ctx.fillStyle = CEL_SHADOW_DEEP;
  ctx.fillRect(10 * s, -58 * s, 30 * s, 60 * s);

  // Recessed storybook carved panel
  setInkStroke(ctx, 1.4 * s, INK_MID);
  ctx.strokeRect(-22.5 * s, -44 * s, 45 * s, 28 * s);
  drawInkHatching(ctx, 19 * s, -24 * s, 4, 3.6 * s, 7 * s, -0.55, s);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  traceSquare();
  ctx.stroke();

  // Wide square top lip
  ctx.fillStyle = '#d7896a';
  ctx.beginPath();
  ctx.roundRect(-39 * s, -64 * s, 78 * s, 10.5 * s, 3.2 * s);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = CEL_SHADOW;
  ctx.fillRect(11 * s, -65 * s, 30 * s, 12 * s);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  ctx.beginPath();
  ctx.roundRect(-39 * s, -64 * s, 78 * s, 10.5 * s, 3.2 * s);
  ctx.stroke();

  drawSoilTop(ctx, s, lw, -59.5 * s, 33 * s, 5.2 * s, moisture);
}

// 7. 玻璃苔藓球 (Hand-inked terrarium orb with Tabikaeru-style outlined stones & moss!)
function drawGlassMossOrb(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  // Translucent dusty aqua-glass wash
  ctx.fillStyle = 'rgba(204, 228, 228, 0.54)';
  ctx.beginPath();
  ctx.arc(0, -34 * s, 35.5 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, -34 * s, 33.5 * s, 0, Math.PI * 2);
  ctx.clip();

  // Pebble bed with cute hand-inked river stones (inspired by Tabikaeru stone ring!)
  ctx.fillStyle = '#d6cfbe';
  ctx.fillRect(-36 * s, -15 * s, 72 * s, 20 * s);
  const pebbles: Array<[number, number, number, string]> = [
    [-21, -8, 6.2, '#e2dac9'],
    [-8, -6, 7.0, '#c6bfb0'],
    [6, -7, 6.6, '#ded7c7'],
    [19, -9, 6.0, '#bbb3a4'],
    [-14, -13, 5.0, '#ebe4d6'],
    [13, -13, 5.2, '#cfc8b8'],
  ];
  for (const [px, py, pr, col] of pebbles) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(px * s, py * s, pr * s, pr * 0.65 * s, 0.1, 0, Math.PI * 2);
    ctx.fill();
    setInkStroke(ctx, 1.15 * s, INK_MID);
    ctx.stroke();
  }

  // Earthy soil band
  ctx.fillStyle = moisture > 0.5 ? '#75543e' : '#947056';
  ctx.fillRect(-36 * s, -32 * s, 72 * s, 18 * s);

  // Scalloped picture-book moss cushion
  ctx.fillStyle = '#8eb562';
  ctx.beginPath();
  ctx.moveTo(-36 * s, -32 * s);
  ctx.quadraticCurveTo(-18 * s, -44 * s, 0, -38 * s);
  ctx.quadraticCurveTo(18 * s, -44 * s, 36 * s, -32 * s);
  ctx.lineTo(36 * s, -24 * s);
  ctx.lineTo(-36 * s, -24 * s);
  ctx.closePath();
  ctx.fill();
  setInkStroke(ctx, 1.35 * s, INK_DARK);
  ctx.beginPath();
  ctx.moveTo(-35 * s, -32 * s);
  ctx.quadraticCurveTo(-18 * s, -44 * s, 0, -38 * s);
  ctx.quadraticCurveTo(18 * s, -44 * s, 35 * s, -32 * s);
  ctx.stroke();

  // Subtle cel shadow on right side of glass
  ctx.fillStyle = 'rgba(116, 152, 158, 0.16)';
  ctx.beginPath();
  ctx.arc(14 * s, -30 * s, 34 * s, -Math.PI * 0.45, Math.PI * 0.55);
  ctx.fill();
  ctx.restore();

  // Crisp hand-inked glass contour
  setInkStroke(ctx, lw, INK_DARK);
  ctx.beginPath();
  ctx.arc(0, -34 * s, 35.5 * s, 0, Math.PI * 2);
  ctx.stroke();

  // Top rim opening
  ctx.fillStyle = 'rgba(232, 244, 242, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, -61 * s, 25.5 * s, 5.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  setInkStroke(ctx, lw * 0.85, INK_DARK);
  ctx.stroke();

  // Minimal hand-drawn cream glass line accent (NOT a plastic oval)
  setInkStroke(ctx, 2.0 * s, 'rgba(255, 252, 244, 0.72)');
  ctx.beginPath();
  ctx.arc(0, -34 * s, 29 * s, Math.PI * 1.15, Math.PI * 1.38);
  ctx.stroke();
}

// 8. 藤编吊篮
function drawRattanBasket(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  traceTaperBody(ctx, s, 36, 22, 58, 8);
  ctx.fillStyle = '#d4a66e';
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Hand-drawn crosshatch rattan weave lines
  setInkStroke(ctx, 1.45 * s, hexAlpha(INK_MID, 0.58));
  for (let y = -52; y <= -4; y += 9) {
    ctx.beginPath();
    ctx.moveTo(-42 * s, y * s);
    ctx.quadraticCurveTo(0, (y + 5) * s, 42 * s, y * s);
    ctx.stroke();
  }
  setInkStroke(ctx, 1.3 * s, hexAlpha(INK_MID, 0.45));
  for (let x = -34; x <= 34; x += 10) {
    ctx.beginPath();
    ctx.moveTo(x * s, -60 * s);
    ctx.lineTo(x * 0.72 * s, 0);
    ctx.stroke();
  }
  applyPotCelShadow(ctx, s, 38, 58);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  traceTaperBody(ctx, s, 36, 22, 58, 8);
  ctx.stroke();

  // Braided rope rim with diagonal ink ticks
  ctx.fillStyle = '#dfb57d';
  ctx.beginPath();
  ctx.roundRect(-39 * s, -64 * s, 78 * s, 10 * s, 5 * s);
  ctx.fill();
  setInkStroke(ctx, lw, INK_DARK);
  ctx.stroke();

  setInkStroke(ctx, 1.35 * s, INK_MID);
  for (let x = -32; x <= 32; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x * s, -63 * s);
    ctx.lineTo((x + 4) * s, -55 * s);
    ctx.stroke();
  }

  drawSoilTop(ctx, s, lw, -59.5 * s, 32 * s, 5.2 * s, moisture);
}

// 9. 樱花粉釉盆
function drawSakuraGlazePot(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  traceTaperBody(ctx, s, 34, 24, 62, 6);
  ctx.fillStyle = '#f0c4cc';
  ctx.fill();

  ctx.save();
  ctx.clip();
  const petals: Array<[number, number, number]> = [
    [-16, -40, 0.4],
    [4, -26, -0.5],
    [19, -44, 0.8],
    [-6, -15, 0.2],
  ];
  for (const [px, py, rot] of petals) {
    ctx.save();
    ctx.translate(px * s, py * s);
    ctx.rotate(rot);
    ctx.fillStyle = '#fcf2f4';
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.2 * s, 3.0 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    setInkStroke(ctx, 0.9 * s, hexAlpha(INK_MID, 0.45));
    ctx.stroke();
    ctx.restore();
  }
  applyPotCelShadow(ctx, s, 36, 62);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  traceTaperBody(ctx, s, 34, 24, 62, 6);
  ctx.stroke();

  drawEllipticalRim(ctx, s, lw, -63 * s, 35 * s, 6.8 * s, '#f5d2d8', moisture);
}

// 10. 深海星夜盆
function drawStarryNavyPot(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  traceTaperBody(ctx, s, 35, 23, 62, 7);
  ctx.fillStyle = '#485a7c';
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Hand-painted warm cream-gold crescent moon
  ctx.fillStyle = '#f2da8d';
  ctx.beginPath();
  ctx.arc(-11 * s, -36 * s, 6.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#485a7c';
  ctx.beginPath();
  ctx.arc(-8.3 * s, -37.5 * s, 5.2 * s, 0, Math.PI * 2);
  ctx.fill();

  const stars: Array<[number, number, number]> = [
    [12, -44, 3.4],
    [22, -28, 2.4],
    [-23, -20, 2.5],
    [4, -18, 2.9],
    [17, -14, 1.9],
    [-2, -46, 2.0],
  ];
  for (const [sx, sy, sr] of stars) {
    ctx.fillStyle = '#f7e5a8';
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
  applyPotCelShadow(ctx, s, 37, 62, true);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  traceTaperBody(ctx, s, 35, 23, 62, 7);
  ctx.stroke();

  drawEllipticalRim(ctx, s, lw, -63 * s, 35.5 * s, 6.9 * s, '#5b6f93', moisture);
}

// 11. 原木手作箱
function drawWoodCratePot(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  const slatColors = ['#d8ae7e', '#cfa170', '#c59462'];
  for (let i = 0; i < 3; i++) {
    const yTop = (-58 + i * 19) * s;
    ctx.fillStyle = slatColors[i];
    ctx.beginPath();
    ctx.roundRect(-37 * s, yTop, 74 * s, 18.5 * s, 2 * s);
    ctx.fill();

    // Subtle wood grain pen line
    setInkStroke(ctx, 1.0 * s, hexAlpha(INK_MID, 0.32));
    ctx.beginPath();
    ctx.moveTo(-26 * s, yTop + 9 * s);
    ctx.quadraticCurveTo(0, yTop + (i % 2 === 0 ? 7 : 11) * s, 26 * s, yTop + 9 * s);
    ctx.stroke();

    setInkStroke(ctx, lw * 0.9, INK_DARK);
    ctx.beginPath();
    ctx.roundRect(-37 * s, yTop, 74 * s, 18.5 * s, 2 * s);
    ctx.stroke();
  }

  // Right-side cel shadow band across slats
  ctx.fillStyle = CEL_SHADOW;
  ctx.fillRect(14 * s, -58 * s, 23 * s, 56 * s);

  // Corner posts + hand-inked tiny nail dots
  for (const sign of [-1, 1]) {
    const px = (sign < 0 ? -38 : 30) * s;
    ctx.fillStyle = sign < 0 ? '#e1ba8b' : '#bf8f5e';
    ctx.fillRect(px, -60 * s, 8 * s, 60 * s);
    setInkStroke(ctx, lw * 0.9, INK_DARK);
    ctx.strokeRect(px, -60 * s, 8 * s, 60 * s);

    ctx.fillStyle = INK_DARK;
    for (const ny of [-51, -32, -13]) {
      ctx.beginPath();
      ctx.arc((sign < 0 ? -34 : 34) * s, ny * s, 1.8 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawSoilTop(ctx, s, lw, -58.5 * s, 33.5 * s, 5.0 * s, moisture);
}

// 12. 南瓜暖釉盆
function drawPumpkinGlazePot(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  const lobes: Array<[number, number, string]> = [
    [-24, 15.5, '#d5814b'],
    [24, 15.5, '#c26c3a'],
    [-13, 17.5, '#e29258'],
    [13, 17.5, '#d37d46'],
    [0, 18.5, '#eb9f64'],
  ];
  for (const [lx, rx, col] of lobes) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(lx * s, -29 * s, rx * s, 27.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    setInkStroke(ctx, lw * 0.9, INK_DARK);
    ctx.stroke();
  }

  drawInkHatching(ctx, 20 * s, -16 * s, 3, 3.6 * s, 7 * s, -0.55, s);
  drawEllipticalRim(ctx, s, lw, -56 * s, 32 * s, 6.6 * s, '#df8f56', moisture);
}

// 13. 竹编小篮
function drawBambooBasket(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  traceTaperBody(ctx, s, 36, 25, 58, 5);
  ctx.fillStyle = '#e0c794';
  ctx.fill();

  ctx.save();
  ctx.clip();
  setInkStroke(ctx, 1.25 * s, hexAlpha(INK_MID, 0.48));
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
  applyPotCelShadow(ctx, s, 37, 58);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  traceTaperBody(ctx, s, 36, 25, 58, 5);
  ctx.stroke();

  // Smoked bamboo rim band
  ctx.fillStyle = '#a88354';
  ctx.beginPath();
  ctx.roundRect(-38.5 * s, -63 * s, 77 * s, 9.2 * s, 4 * s);
  ctx.fill();
  setInkStroke(ctx, lw, INK_DARK);
  ctx.stroke();

  drawSoilTop(ctx, s, lw, -58.5 * s, 32 * s, 5.0 * s, moisture);
}

// 14. 琉璃水培瓶
function drawHydroGlassBottle(ctx: CanvasRenderingContext2D, s: number, lw: number): void {
  const traceBottle = () => {
    ctx.beginPath();
    ctx.moveTo(-16 * s, -80 * s);
    ctx.bezierCurveTo(-15 * s, -60 * s, -34 * s, -48 * s, -33 * s, -20 * s);
    ctx.quadraticCurveTo(-32 * s, 2 * s, 0, 3 * s);
    ctx.quadraticCurveTo(32 * s, 2 * s, 33 * s, -20 * s);
    ctx.bezierCurveTo(34 * s, -48 * s, 15 * s, -60 * s, 16 * s, -80 * s);
    ctx.closePath();
  };

  traceBottle();
  ctx.fillStyle = 'rgba(182, 218, 220, 0.56)';
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Calm pastel aqua water level
  ctx.fillStyle = 'rgba(138, 194, 200, 0.54)';
  ctx.fillRect(-38 * s, -44 * s, 76 * s, 50 * s);

  // Hand-drawn wavy pale plant roots
  setInkStroke(ctx, 1.5 * s, '#f2ead4');
  const roots: Array<[number, number, number, number, number, number]> = [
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

  // Water meniscus surface line
  ctx.fillStyle = 'rgba(232, 246, 246, 0.65)';
  ctx.beginPath();
  ctx.ellipse(0, -44 * s, 28 * s, 4.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  setInkStroke(ctx, 1.2 * s, hexAlpha(INK_MID, 0.5));
  ctx.stroke();

  // Cel shadow on right glass wall
  ctx.fillStyle = 'rgba(84, 128, 136, 0.16)';
  ctx.fillRect(8 * s, -80 * s, 28 * s, 85 * s);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  traceBottle();
  ctx.stroke();

  // Subtle vertical cream glass line
  setInkStroke(ctx, 1.8 * s, 'rgba(255, 252, 245, 0.72)');
  ctx.beginPath();
  ctx.moveTo(-22 * s, -36 * s);
  ctx.quadraticCurveTo(-24 * s, -22 * s, -19 * s, -12 * s);
  ctx.stroke();

  // Bottle lip
  ctx.fillStyle = 'rgba(218, 240, 240, 0.78)';
  ctx.beginPath();
  ctx.ellipse(0, -80 * s, 17.5 * s, 4.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  setInkStroke(ctx, lw * 0.85, INK_DARK);
  ctx.stroke();
}

// 15. 复古琥珀瓮
function drawAmberUrnPot(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  // Hand-inked twin ceramic ear handles
  for (const sign of [-1, 1]) {
    setInkStroke(ctx, 6.2 * s, INK_DARK);
    ctx.beginPath();
    ctx.arc(sign * 30 * s, -46 * s, 7.2 * s, 0, Math.PI * 2);
    ctx.stroke();
    setInkStroke(ctx, 3.0 * s, '#c88346');
    ctx.beginPath();
    ctx.arc(sign * 30 * s, -46 * s, 7.2 * s, 0, Math.PI * 2);
    ctx.stroke();
  }

  traceTaperBody(ctx, s, 25, 21, 70, 15);
  ctx.fillStyle = '#cc874b';
  ctx.fill();

  ctx.save();
  ctx.clip();
  applyPotCelShadow(ctx, s, 35, 70, true);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  traceTaperBody(ctx, s, 25, 21, 70, 15);
  ctx.stroke();

  drawEllipticalRim(ctx, s, lw, -70 * s, 26.5 * s, 5.6 * s, '#d89659', moisture);
}

// 16. 云朵白瓷盆
function drawCloudPorcelainPot(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  traceTaperBody(ctx, s, 33, 25, 54, 7);
  ctx.fillStyle = '#f6f1e6';
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Soft dusty sky-slate cel shadow
  ctx.fillStyle = 'rgba(136, 156, 176, 0.22)';
  ctx.fillRect(10 * s, -56 * s, 30 * s, 60 * s);
  drawInkHatching(ctx, 18 * s, -16 * s, 3, 3.6 * s, 7 * s, -0.55, s);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  traceTaperBody(ctx, s, 33, 25, 54, 7);
  ctx.stroke();

  // Fluffy hand-inked scalloped cloud rim puffs
  const puffs = [-26, -15, -4, 7, 18, 28];
  for (const px of puffs) {
    ctx.fillStyle = px < 8 ? '#faf6ed' : '#eae4d8';
    ctx.beginPath();
    ctx.arc(px * s, -53 * s, 9.0 * s, 0, Math.PI * 2);
    ctx.fill();
    setInkStroke(ctx, lw * 0.85, INK_DARK);
    ctx.stroke();
  }

  drawSoilTop(ctx, s, lw, -56 * s, 29 * s, 5.0 * s, moisture);
}

// 17. 青瓷莲瓣盆
function drawCeladonLotusPot(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  traceTaperBody(ctx, s, 35, 22, 56, 8);
  ctx.fillStyle = '#a0bfb3';
  ctx.fill();

  ctx.save();
  ctx.clip();
  const petalXs = [-24, -12, 0, 12, 24];
  for (const px of petalXs) {
    ctx.fillStyle = 'rgba(235, 244, 236, 0.28)';
    ctx.beginPath();
    ctx.moveTo((px - 10) * s, -7 * s);
    ctx.quadraticCurveTo(px * s, -48 * s, (px + 10) * s, -7 * s);
    ctx.closePath();
    ctx.fill();
    setInkStroke(ctx, 1.3 * s, INK_MID);
    ctx.stroke();
  }
  applyPotCelShadow(ctx, s, 38, 56);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  traceTaperBody(ctx, s, 35, 22, 56, 8);
  ctx.stroke();

  drawEllipticalRim(ctx, s, lw, -56 * s, 35.5 * s, 6.8 * s, '#b0cdc1', moisture);
}

// 18. 暖黄柠檬瓷盆
function drawLemonCeramicPot(ctx: CanvasRenderingContext2D, s: number, lw: number, moisture: number): void {
  traceTaperBody(ctx, s, 34, 24, 62, 5);
  ctx.fillStyle = '#efd47a';
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Hand-painted citrus leaf & 5-petal cream blossom motif
  ctx.fillStyle = '#82a962';
  ctx.beginPath();
  ctx.ellipse(-10 * s, -30 * s, 8.5 * s, 4.2 * s, -0.45, 0, Math.PI * 2);
  ctx.fill();
  setInkStroke(ctx, 1.15 * s, INK_DARK);
  ctx.stroke();

  ctx.fillStyle = '#82a962';
  ctx.beginPath();
  ctx.ellipse(10 * s, -32 * s, 8.0 * s, 3.8 * s, 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fbf7ec';
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.ellipse(
      Math.cos(a) * 5.2 * s,
      (-31 + Math.sin(a) * 5.2) * s,
      3.6 * s,
      2.4 * s,
      a,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    setInkStroke(ctx, 0.9 * s, INK_MID);
    ctx.stroke();
  }
  ctx.fillStyle = '#e5a448';
  ctx.beginPath();
  ctx.arc(0, -31 * s, 2.4 * s, 0, Math.PI * 2);
  ctx.fill();

  applyPotCelShadow(ctx, s, 36, 62);
  ctx.restore();

  setInkStroke(ctx, lw, INK_DARK);
  traceTaperBody(ctx, s, 34, 24, 62, 5);
  ctx.stroke();

  drawEllipticalRim(ctx, s, lw, -63 * s, 35 * s, 6.8 * s, '#f4de91', moisture);
}
