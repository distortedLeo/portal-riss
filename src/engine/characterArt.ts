import type { EnemyEntity } from './types';
import { ENEMY_DEFS } from '../content/enemies';

const INK = '#0c1012';

// === STRICT CANVAS2D SAFETY HELPERS ===
function clampAlpha(a: number): number {
  if (!Number.isFinite(a)) return 1;
  return a < 0 ? 0 : a > 1 ? 1 : a;
}

function posR(r: number): number {
  if (!Number.isFinite(r)) return 0.5;
  return r > 0.5 ? r : 0.5;
}

function drawStarPupil(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const sr = posR(r);
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.1, sr * 0.65);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - sr, y - sr);
  ctx.lineTo(x + sr, y + sr);
  ctx.moveTo(x + sr, y - sr);
  ctx.lineTo(x - sr, y + sr);
  ctx.moveTo(x, y - sr * 1.15);
  ctx.lineTo(x, y + sr * 1.15);
  ctx.stroke();
}

function drawGooglyEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  lookX: number,
  lookY: number,
  sclera = '#ffffff'
): void {
  const erx = posR(rx);
  const ery = posR(ry);
  ctx.fillStyle = sclera;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(x, y, erx, ery, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawStarPupil(ctx, x + lookX * erx * 0.34, y + lookY * ery * 0.34, Math.max(1.0, Math.min(erx, ery) * 0.38));
}

function drawInkLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  width: number,
  color: string,
  outlineExtra = 3.2
): void {
  const w = Math.max(1.5, width);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = w + outlineExtra;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.stroke();
}

function drawBoot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  soleColor = '#1e2429'
): void {
  const brx = posR(rx);
  const bry = posR(ry);
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.ellipse(x, y, brx, bry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = soleColor;
  ctx.beginPath();
  ctx.ellipse(x, y + bry * 0.42, posR(brx * 0.88), posR(bry * 0.42), 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawMiniPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  colA: string,
  colB: string,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const pw = 9 * scale;
  const ph = 4.6 * scale;
  const rad = ph * 0.5;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.3, 1.8 * scale);

  // Left half
  ctx.fillStyle = colA;
  ctx.beginPath();
  ctx.roundRect(-pw * 0.5, -ph * 0.5, pw * 0.55, ph, [rad, 0, 0, rad]);
  ctx.fill();
  // Right half
  ctx.fillStyle = colB;
  ctx.beginPath();
  ctx.roundRect(0, -ph * 0.5, pw * 0.5, ph, [0, rad, rad, 0]);
  ctx.fill();
  // Outer outline & center seam
  ctx.beginPath();
  ctx.roundRect(-pw * 0.5, -ph * 0.5, pw, ph, rad);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -ph * 0.5);
  ctx.lineTo(0, ph * 0.5);
  ctx.stroke();
  // Comic shine
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-pw * 0.22, -ph * 0.18, posR(1.6 * scale), posR(0.75 * scale), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMiniSyringe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  fluidCol: string,
  scale = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const s = Math.max(0.45, scale);
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.3, 1.9 * s);
  ctx.lineCap = 'round';

  // Sharp steel needle + glowing drip tip
  ctx.strokeStyle = '#d9ecf2';
  ctx.lineWidth = Math.max(1.2, 2.2 * s);
  ctx.beginPath();
  ctx.moveTo(6.5 * s, 0);
  ctx.lineTo(14 * s, 0);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.0, 1.3 * s);
  ctx.beginPath();
  ctx.moveTo(6.5 * s, -0.8 * s);
  ctx.lineTo(14 * s, 0);
  ctx.lineTo(6.5 * s, 0.8 * s);
  ctx.stroke();

  // Plunger rod & T-handle
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.6, 2.5 * s);
  ctx.beginPath();
  ctx.moveTo(-12.5 * s, 0);
  ctx.lineTo(-6.5 * s, 0);
  ctx.moveTo(-12.5 * s, -3.5 * s);
  ctx.lineTo(-12.5 * s, 3.5 * s);
  ctx.stroke();

  // Glass barrel
  ctx.fillStyle = '#e8fbff';
  ctx.lineWidth = Math.max(1.3, 1.9 * s);
  ctx.beginPath();
  ctx.roundRect(-7 * s, -3.2 * s, 14 * s, 6.4 * s, 1.8 * s);
  ctx.fill();
  ctx.stroke();

  // Glowing mutagen fluid inside barrel
  ctx.fillStyle = fluidCol;
  ctx.fillRect(-3.8 * s, -2.2 * s, 9.6 * s, 4.4 * s);

  // Dose tick marks
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(0.9, 1.2 * s);
  for (const tx of [-2.5, 0.5, 3.5]) {
    ctx.beginPath();
    ctx.moveTo(tx * s, -3.0 * s);
    ctx.lineTo(tx * s, -0.6 * s);
    ctx.stroke();
  }

  // Glowing drip droplet at needle tip
  ctx.fillStyle = fluidCol;
  ctx.beginPath();
  ctx.arc(14.8 * s, 2.2 * s, posR(1.8 * s), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawSpiralLens(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  time: number,
  dir: number,
  rimCol: string,
  cracked = false
): void {
  const rad = posR(r);
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = '#fff5ff';
  ctx.strokeStyle = rimCol;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, rad, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.save();
  ctx.rotate(time * 8.5 * dir);
  ctx.lineCap = 'round';
  ctx.strokeStyle = dir > 0 ? '#c46bff' : '#3ad7f2';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, posR(rad * 0.72), 0, Math.PI * 1.35);
  ctx.stroke();
  ctx.strokeStyle = '#ff2e63';
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.arc(0, 0, posR(rad * 0.44), Math.PI * 0.6, Math.PI * 1.95);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, posR(rad * 0.2), Math.PI, Math.PI * 2.4);
  ctx.stroke();
  ctx.restore();

  if (cracked) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(rad * 0.72, -rad * 0.55);
    ctx.lineTo(rad * 0.08, -rad * 0.05);
    ctx.lineTo(rad * 0.42, rad * 0.55);
    ctx.moveTo(rad * 0.08, -rad * 0.05);
    ctx.lineTo(-rad * 0.48, rad * 0.2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawBuzzingFlies(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  count: number,
  time: number,
  seed: number
): void {
  for (let f = 0; f < count; f++) {
    const fa = time * (5.2 + (f % 2) * 1.7) + seed + (f * Math.PI * 2) / Math.max(1, count);
    const fx = cx + Math.cos(fa) * rx;
    const fy = cy + Math.sin(fa) * ry;
    const wing = Math.sin(time * 46 + f * 2.3) * 1.1;
    ctx.fillStyle = '#d9f6ff';
    ctx.beginPath();
    ctx.ellipse(fx - 1.8, fy - 1.4 + wing * 0.4, 2.0, 1.1, -0.35, 0, Math.PI * 2);
    ctx.ellipse(fx + 1.8, fy - 1.4 - wing * 0.4, 2.0, 1.1, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(fx, fy, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStinkWaves(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  offsets: number[],
  height: number,
  time: number,
  seed: number,
  color = 'rgba(168, 217, 38, 0.88)'
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  for (let i = 0; i < offsets.length; i++) {
    const sx = cx + offsets[i];
    const sway = Math.sin(time * 7.5 + seed + i * 2.1) * 2.6;
    ctx.beginPath();
    ctx.moveTo(sx, baseY);
    ctx.quadraticCurveTo(sx + sway, baseY - height * 0.5, sx - sway * 0.6, baseY - height);
    ctx.stroke();
  }
}

function drawVomitMouth(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  time: number,
  isRainbow: boolean
): void {
  const jitter = Math.sin(time * 42 + x) * 0.8;
  const rx = posR(6.2 * scale);
  const ry = posR((5.2 + jitter * 0.5) * scale);
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = '#1b0912';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.4, 2 * scale);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ff6b9d';
  ctx.beginPath();
  ctx.ellipse(0, -ry * 0.25, posR(1.5 * scale), posR(2.2 * scale), 0, 0, Math.PI * 2);
  ctx.fill();

  const hue = (time * 380 + x * 12) % 360;
  const vomitCol = isRainbow ? `hsl(${hue}, 96%, 58%)` : '#88f026';
  const hiCol = isRainbow ? `hsl(${(hue + 80) % 360}, 96%, 72%)` : '#d8ff57';

  ctx.fillStyle = vomitCol;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.2, 1.6 * scale);
  ctx.beginPath();
  ctx.moveTo(-rx * 0.55, ry * 0.2);
  ctx.quadraticCurveTo(-rx * 0.8, ry * 1.5, -rx * 0.2, ry * 1.9 + jitter);
  ctx.quadraticCurveTo(rx * 0.4, ry * 2.2, rx * 0.65, ry * 1.3);
  ctx.quadraticCurveTo(rx * 0.7, ry * 0.4, rx * 0.5, ry * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (let k = 0; k < 4; k++) {
    const ph = (time * 4.5 + k * 0.27) % 1;
    const dx = (k - 1.5) * 3.4 * scale + Math.sin(time * 18 + k) * 1.4;
    const dy = ry * 0.8 + ph * 11 * scale;
    const dr = posR((2.3 - ph * 0.9) * scale);
    ctx.fillStyle = isRainbow ? `hsl(${(hue + k * 75) % 360}, 96%, 62%)` : k % 2 === 0 ? vomitCol : hiCol;
    ctx.beginPath();
    ctx.arc(dx, dy, dr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawGoldCrown(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rot: number,
  flash: boolean,
  gemCol = '#ff2e63'
): void {
  const s = Math.max(0.4, scale);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = flash ? '#ffffff' : '#ffe03d';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.6, 2.4 * s);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-13 * s, 6 * s);
  ctx.lineTo(-15 * s, -7 * s);
  ctx.lineTo(-6 * s, -1 * s);
  ctx.lineTo(0, -11 * s);
  ctx.lineTo(6 * s, -1 * s);
  ctx.lineTo(15 * s, -7 * s);
  ctx.lineTo(13 * s, 6 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = gemCol;
    ctx.beginPath();
    ctx.arc(0, 1.2 * s, posR(2.7 * s), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3ad7f2';
    ctx.beginPath();
    ctx.arc(-7.5 * s, 2 * s, posR(1.7 * s), 0, Math.PI * 2);
    ctx.arc(7.5 * s, 2 * s, posR(1.7 * s), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSparkStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  points: number,
  rot: number,
  fillCol: string,
  outline = true
): void {
  const oR = posR(outerR);
  const iR = posR(innerR);
  const total = Math.max(4, points * 2);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = fillCol;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < total; i++) {
    const a = (i * Math.PI * 2) / total;
    const rad = i % 2 === 0 ? oR : iR;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  if (outline) ctx.stroke();
  ctx.restore();
}

// ============================================================================
// 1. SHOPKEEPER BLORG — BACK-ALLEY COSMIC DRUG-DEALER (FULL ARTICULATED BODY!)
// ============================================================================
export function drawShopkeeperBlorgBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  happy = false
): void {
  const bounceSpd = happy ? 11 : 4.2;
  const bob = Math.sin(time * bounceSpd) * (happy ? 3.2 : 1.8);
  const tapL = Math.max(0, Math.sin(time * (happy ? 13 : 6.2))) * 3.2;
  const tapR = Math.max(0, -Math.sin(time * (happy ? 13 : 6.2))) * 2.4;
  const wave = Math.sin(time * (happy ? 9.5 : 4.6));
  const hue = (time * 180) % 360;

  ctx.save();
  ctx.translate(x, y);

  // Ground shadow under boots
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 26, 22, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle shady neon-violet back-alley glow behind open coat
  ctx.save();
  ctx.globalAlpha = clampAlpha(happy ? 0.32 : 0.2);
  ctx.fillStyle = '#c46bff';
  ctx.beginPath();
  ctx.ellipse(0, 2 + bob * 0.5, 29, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 1. Articulated crooked alien legs in tattered boots tapping on floor
  drawInkLimb(ctx, -7, 10 + bob * 0.5, -13, 17, -10, 23 - tapL, 5.2, '#241a33');
  drawInkLimb(ctx, 7, 10 + bob * 0.5, 13, 17, 10, 23 - tapR, 5.2, '#241a33');
  drawBoot(ctx, -11.5, 24 - tapL, 6.2, 3.6, '#4d3528', '#1c1512');
  drawBoot(ctx, 11.5, 24 - tapR, 6.2, 3.6, '#4d3528', '#1c1512');
  // Tattered boot cuffs
  ctx.fillStyle = '#73513d';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.fillRect(-14, 19.5 - tapL, 6.5, 3.2);
  ctx.strokeRect(-14, 19.5 - tapL, 6.5, 3.2);
  ctx.fillRect(7.5, 19.5 - tapR, 6.5, 3.2);
  ctx.strokeRect(7.5, 19.5 - tapR, 6.5, 3.2);

  // 2. Wide-open dark purple/neon-lined trenchcoat back & flared inner flaps!
  ctx.save();
  ctx.translate(0, bob);

  // Coat outer back silhouette
  ctx.fillStyle = '#221036';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-14, -7);
  ctx.lineTo(-27, 4);
  ctx.lineTo(-25, 21);
  ctx.lineTo(25, 21);
  ctx.lineTo(27, 4);
  ctx.lineTo(14, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner neon-purple silk coat lining packed with illicit goodies!
  ctx.fillStyle = '#471e70';
  ctx.strokeStyle = '#ff47d1';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-11, -5);
  ctx.lineTo(-23, 5);
  ctx.lineTo(-21, 18.5);
  ctx.lineTo(-8, 18.5);
  ctx.lineTo(-8, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(11, -5);
  ctx.lineTo(23, 5);
  ctx.lineTo(21, 18.5);
  ctx.lineTo(8, 18.5);
  ctx.lineTo(8, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hunched muscular teal-green alien torso in center
  ctx.fillStyle = '#45b884';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-9.5, -6, 19, 21, 7);
  ctx.fill();
  ctx.stroke();
  // Shady dark tank-top + glowing gold chain
  ctx.fillStyle = '#1a232b';
  ctx.beginPath();
  ctx.roundRect(-7.5, -2, 15, 16, 4);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#ffe03d';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-5.5, -2);
  ctx.quadraticCurveTo(0, 6.5, 5.5, -2);
  ctx.stroke();
  // Glowing alien chest pendant
  ctx.fillStyle = '#46e83a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 5.5, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // === PACKED INNER COAT DRUG STASH ===
  // Left flap: neon pills, perforated LSD blotter tab, bubbling lime vial
  drawMiniPill(ctx, -16, 3.5, -0.35, '#ff47d1', '#46e83a', 0.68);
  drawMiniPill(ctx, -14.5, 9.2, 0.25, '#3ad7f2', '#ffe03d', 0.62);
  // Tiny perforated rainbow blotter tab
  ctx.fillStyle = `hsl(${hue}, 95%, 62%)`;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.fillRect(-20.5, 11.5, 5.5, 5.5);
  ctx.strokeRect(-20.5, 11.5, 5.5, 5.5);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-17.8, 14.2, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Tiny bubbling green vial
  ctx.fillStyle = '#88f026';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-13.5, 12.2, 4.2, 5.6, 1.5);
  ctx.fill();
  ctx.stroke();

  // Right flap: glowing cyan syringe, neon pill, violet vial, golden blotter
  drawMiniSyringe(ctx, 16.2, 5.2, -1.15, '#3ad7f2', 0.48);
  drawMiniPill(ctx, 15.5, 12.0, -0.25, '#ff7e29', '#c46bff', 0.66);
  ctx.fillStyle = '#ff47d1';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(10.5, 12.8, 4.0, 5.2, 1.4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffe03d';
  ctx.fillRect(16.8, 13.8, 4.2, 4.0);
  ctx.strokeRect(16.8, 13.8, 4.2, 4.0);

  // Coat popped purple neon-trimmed collar lapels
  ctx.fillStyle = '#2d1447';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-14, -6);
  ctx.lineTo(-21, -13);
  ctx.lineTo(-9, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(14, -6);
  ctx.lineTo(21, -13);
  ctx.lineTo(9, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 3. FOUR ANIMATED GESTURING ALIEN ARMS!
  const armCol = '#4fd196';
  // Arm 1 (upper-left): pulling open left coat lapel
  drawInkLimb(ctx, -12, -2, -22, 0, -24.5, 8 + wave * 1.6, 4.4, armCol);
  ctx.fillStyle = armCol;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(-24.5, 8 + wave * 1.6, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Arm 2 (upper-right): pulling open right coat lapel
  drawInkLimb(ctx, 12, -2, 22, 0, 24.5, 8 - wave * 1.6, 4.4, armCol);
  ctx.fillStyle = armCol;
  ctx.beginPath();
  ctx.arc(24.5, 8 - wave * 1.6, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Arm 3 (lower-left): raised up holding a glowing neon pill-blister pack!
  const lHandX = -27 - wave * 2.5;
  const lHandY = -9 - (happy ? 5 : 0) + Math.cos(time * 5.4) * 2.5;
  drawInkLimb(ctx, -11, 5, -26, 7, lHandX, lHandY, 4.2, armCol);
  ctx.save();
  ctx.translate(lHandX - 2, lHandY - 4);
  ctx.rotate(-0.28 + wave * 0.14);
  ctx.fillStyle = '#b9cdd6';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.roundRect(-6.5, -8, 13, 15, 2.5);
  ctx.fill();
  ctx.stroke();
  const blisterCols = ['#ff47d1', '#46e83a', '#3ad7f2', '#ffe03d'];
  for (let i = 0; i < 4; i++) {
    const px = (i % 2 === 0 ? -2.6 : 2.6);
    const py = i < 2 ? -3.2 : 2.6;
    ctx.fillStyle = blisterCols[i];
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(px, py, 2.2, 1.7, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = armCol;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(lHandX, lHandY, 3.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Arm 4 (lower-right): waving a smoking purple neon beaker/vial!
  const rHandX = 27 + wave * 2.5;
  const rHandY = -8 - (happy ? 5 : 0) - Math.cos(time * 5.4) * 2.5;
  drawInkLimb(ctx, 11, 5, 26, 7, rHandX, rHandY, 4.2, armCol);
  ctx.save();
  ctx.translate(rHandX + 2, rHandY - 5);
  ctx.rotate(0.26 - wave * 0.16);
  // Smoking beaker glass
  ctx.fillStyle = '#d4f6ff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-2.4, -8);
  ctx.lineTo(2.4, -8);
  ctx.lineTo(2.8, -3);
  ctx.lineTo(6.8, 5);
  ctx.quadraticCurveTo(6.8, 7.5, 4, 7.5);
  ctx.lineTo(-4, 7.5);
  ctx.quadraticCurveTo(-6.8, 7.5, -6.8, 5);
  ctx.lineTo(-2.8, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Bubbling glowing neon purple potion
  ctx.fillStyle = '#c46bff';
  ctx.beginPath();
  ctx.moveTo(-5.2, 4.5);
  ctx.lineTo(-3.4, 0.5);
  ctx.lineTo(3.4, 0.5);
  ctx.lineTo(5.2, 4.5);
  ctx.quadraticCurveTo(5.2, 6.2, 3, 6.2);
  ctx.lineTo(-3, 6.2);
  ctx.closePath();
  ctx.fill();
  // Rising purple-cyan smoke puffs
  for (let sm = 0; sm < 3; sm++) {
    const ph = (time * 1.4 + sm * 0.33) % 1;
    ctx.save();
    ctx.globalAlpha = clampAlpha(Math.sin(ph * Math.PI) * 0.85);
    ctx.fillStyle = sm % 2 === 0 ? '#e1a8ff' : '#73f5ff';
    ctx.beginPath();
    ctx.arc(Math.sin(time * 8 + sm * 2) * 3, -10 - ph * 11, posR(2.2 + ph * 2.2), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = armCol;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(rHandX, rHandY, 3.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 4. Twitching alien antennae with glowing bulbs
  const antTw = Math.sin(time * 11) * 2.4;
  drawInkLimb(ctx, -6, -24, -12, -31, -15 + antTw, -34, 2.4, '#4fd196', 2.4);
  drawInkLimb(ctx, 6, -24, 12, -31, 15 - antTw, -34, 2.4, '#4fd196', 2.4);
  ctx.fillStyle = '#ff47d1';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-15 + antTw, -34, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#46e83a';
  ctx.beginPath();
  ctx.arc(15 - antTw, -34, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 5. Expressive 3-eyed alien head!
  ctx.fillStyle = '#57cc96';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, -15.5, 14.5, 12.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Alien cheek highlight
  ctx.fillStyle = '#8ef5c1';
  ctx.beginPath();
  ctx.ellipse(-6, -21, 4.2, 2.1, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // 3rd Eye peeking wide open ABOVE shades!
  drawGooglyEye(ctx, 0, -22.2, 3.6, 3.8, Math.sin(time * 2.3) * 0.6, 0.25, '#fff9df');

  // Crooked psychedelic shades over lower 2 eyes!
  ctx.save();
  ctx.translate(0, -15.2);
  ctx.rotate(happy ? Math.sin(time * 14) * 0.08 : -0.07);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.fillStyle = '#ff2eb8';
  ctx.beginPath();
  ctx.roundRect(-12.5, -3.5, 11.2, 6.8, 2.4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3ad7f2';
  ctx.beginPath();
  ctx.roundRect(1.3, -3.5, 11.2, 6.8, 2.4);
  ctx.fill();
  ctx.stroke();
  // Gold bridge + comic reflection slashes
  ctx.strokeStyle = '#ffe03d';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-1.5, -1);
  ctx.lineTo(1.5, -1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-10, -2);
  ctx.lineTo(-6, 2);
  ctx.moveTo(4, -2);
  ctx.lineTo(8, 2);
  ctx.stroke();
  ctx.restore();

  // Scheming wide grin + gleaming GOLD TOOTH!
  ctx.fillStyle = '#1f0b17';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-8.5, -8.5);
  ctx.quadraticCurveTo(0, happy ? -1.2 : -3.2, 8.8, -9.2);
  ctx.quadraticCurveTo(0, -6.8, -8.5, -8.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // White teeth + GLEAMING GOLD TOOTH!
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-5.5, -8.4, 3.6, 2.6);
  ctx.fillRect(-1.5, -8.2, 3.6, 2.6);
  ctx.fillStyle = '#ffe03d';
  ctx.fillRect(2.4, -8.4, 3.6, 2.9);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.0;
  ctx.strokeRect(2.4, -8.4, 3.6, 2.9);
  // Gold tooth comic sparkle!
  drawSparkStar(ctx, 5.2, -7.2, happy ? 4.4 : 3.2, 1.0, 4, time * 3, '#fff9b0', false);

  // Extra ecstatic sparkles if happy
  if (happy) {
    drawSparkStar(ctx, -20, -26, 4.5, 1.4, 4, time * 4, '#ffe03d', true);
    drawSparkStar(ctx, 21, -24, 4.0, 1.3, 4, -time * 5, '#46e83a', true);
  }

  ctx.restore();
  ctx.restore();
}

// ============================================================================
// 2. PACT BROKER — FLOATING HORNED COSMIC ROBE & RIBCAGE BODY
// ============================================================================
export function drawPactBrokerBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
): void {
  const bob = Math.sin(time * 2.6) * 3.4;
  ctx.save();
  ctx.translate(x, y);

  // Dark crimson shadow pool underneath
  ctx.fillStyle = 'rgba(20, 4, 12, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 29, 22, 6.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pulsing blood-crimson aura
  ctx.save();
  ctx.globalAlpha = clampAlpha(0.24 + Math.sin(time * 4.5) * 0.08);
  ctx.fillStyle = '#ef3f51';
  ctx.beginPath();
  ctx.arc(0, bob, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Hovering crimson occult runes orbiting around body!
  for (let r = 0; r < 4; r++) {
    const ra = time * 1.4 + (r * Math.PI * 2) / 4;
    const rx = Math.cos(ra) * 32;
    const ry = bob - 2 + Math.sin(ra) * 14;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(time * 2 + r);
    ctx.strokeStyle = '#ff5266';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -4.5);
    ctx.lineTo(3.5, 0);
    ctx.lineTo(0, 4.5);
    ctx.lineTo(-3.5, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#ffe03d';
    ctx.beginPath();
    ctx.arc(0, 0, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(0, bob);

  // 1. Wispy shadow-legs undulating beneath tattered robe!
  for (let l = 0; l < 4; l++) {
    const lx = -12 + l * 8;
    const sway = Math.sin(time * 5.2 + l * 1.5) * 4.5;
    drawInkLimb(ctx, lx, 14, lx + sway * 0.5, 22, lx - sway, 30 + (l % 2) * 3, 4.2, '#1d0918', 2.4);
  }

  // 2. Towering tattered crimson-and-black velvet robe torso!
  ctx.fillStyle = '#170812';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.7;
  ctx.beginPath();
  ctx.moveTo(-14, -12);
  ctx.quadraticCurveTo(-24, 4, -22, 22);
  ctx.lineTo(-14, 18);
  ctx.lineTo(-7, 24);
  ctx.lineTo(0, 18.5);
  ctx.lineTo(7, 24);
  ctx.lineTo(14, 18);
  ctx.lineTo(22, 22);
  ctx.quadraticCurveTo(24, 4, 14, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crimson velvet shoulder mantle & lining lapels
  ctx.fillStyle = '#9e132c';
  ctx.strokeStyle = '#ef3f51';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-17, -10);
  ctx.lineTo(-22, 2);
  ctx.lineTo(-11, 14);
  ctx.lineTo(-8, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(17, -10);
  ctx.lineTo(22, 2);
  ctx.lineTo(11, 14);
  ctx.lineTo(8, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 3. Glowing exposed cosmic ribcage inside robe chest!
  ctx.fillStyle = '#09030d';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-8.5, -5, 17, 19, 5);
  ctx.fill();
  ctx.stroke();

  // Pulsing cosmic heart core inside ribs
  const coreR = posR(3.6 + Math.sin(time * 8) * 0.8);
  ctx.fillStyle = '#ff2e63';
  ctx.beginPath();
  ctx.arc(0, 3.5, coreR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe03d';
  ctx.beginPath();
  ctx.arc(0, 3.5, posR(coreR * 0.45), 0, Math.PI * 2);
  ctx.fill();

  // Curved bone-white ribs + sternum
  ctx.strokeStyle = '#f2e8cf';
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -3);
  ctx.lineTo(0, 12);
  for (const ry of [-1, 3, 7, 11]) {
    ctx.moveTo(-7.2, ry + 1.2);
    ctx.quadraticCurveTo(-3.5, ry - 1.5, 0, ry);
    ctx.moveTo(7.2, ry + 1.2);
    ctx.quadraticCurveTo(3.5, ry - 1.5, 0, ry);
  }
  ctx.stroke();

  // 4. Articulated clawed skeleton-tentacle arms!
  const armWave = Math.sin(time * 3.8) * 2.4;
  // Left bony-tentacle arm holding glowing blood-syringes
  const lhX = -25;
  const lhY = 3 + armWave;
  drawInkLimb(ctx, -15, -4, -25, -4, lhX, lhY, 3.8, '#e8dec5');
  drawMiniSyringe(ctx, lhX - 3, lhY - 4, -2.2, '#ef3f51', 0.72);
  drawMiniSyringe(ctx, lhX + 2, lhY - 7, -1.65, '#ff2e63', 0.65);
  // Bony claw fingers
  ctx.strokeStyle = '#f2e8cf';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(lhX, lhY);
  ctx.lineTo(lhX - 4, lhY + 3);
  ctx.moveTo(lhX, lhY);
  ctx.lineTo(lhX - 1, lhY + 4.5);
  ctx.stroke();

  // Right bony-tentacle arm holding glowing cursed contract scroll!
  const rhX = 25;
  const rhY = 3 - armWave;
  drawInkLimb(ctx, 15, -4, 25, -4, rhX, rhY, 3.8, '#e8dec5');
  ctx.save();
  ctx.translate(rhX + 2, rhY - 3);
  ctx.rotate(0.18 + armWave * 0.04);
  ctx.fillStyle = '#f5e4b8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.roundRect(-5.5, -8, 11, 15, 2);
  ctx.fill();
  ctx.stroke();
  // Scroll end rollers
  ctx.fillStyle = '#a81430';
  ctx.fillRect(-6.8, -9.2, 13.6, 2.8);
  ctx.strokeRect(-6.8, -9.2, 13.6, 2.8);
  ctx.fillRect(-6.8, 5.8, 13.6, 2.8);
  ctx.strokeRect(-6.8, 5.8, 13.6, 2.8);
  // Glowing red cursed script lines & wax seal
  ctx.strokeStyle = '#ef3f51';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-3.2, -4);
  ctx.lineTo(3.2, -4);
  ctx.moveTo(-3.2, -1);
  ctx.lineTo(2.4, -1);
  ctx.moveTo(-3.2, 2);
  ctx.lineTo(1.5, 2);
  ctx.stroke();
  ctx.fillStyle = '#ef3f51';
  ctx.beginPath();
  ctx.arc(2.5, 3.2, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 5. Floating Horned Skull-Hood!
  // Curved ivory-crimson demon horns bursting from hood
  ctx.fillStyle = '#f2e8cf';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-10, -21);
  ctx.quadraticCurveTo(-22, -26, -18, -36);
  ctx.quadraticCurveTo(-12, -30, -6, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(10, -21);
  ctx.quadraticCurveTo(22, -26, 18, -36);
  ctx.quadraticCurveTo(12, -30, 6, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tall pointed crimson-trimmed hood
  ctx.fillStyle = '#1c0916';
  ctx.strokeStyle = '#ef3f51';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -33);
  ctx.quadraticCurveTo(17, -23, 15, -7);
  ctx.lineTo(-15, -7);
  ctx.quadraticCurveTo(-17, -23, 0, -33);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Skull face peeking from deep hood shadow
  ctx.fillStyle = '#f2e8cf';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, -16.5, 8.6, 8.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-4.6, -11.5, 9.2, 4.4);
  ctx.strokeRect(-4.6, -11.5, 9.2, 4.4);
  // Skull teeth lines
  ctx.beginPath();
  ctx.moveTo(-2, -11.5);
  ctx.lineTo(-2, -7.2);
  ctx.moveTo(2, -11.5);
  ctx.lineTo(2, -7.2);
  ctx.stroke();
  // Blazing toxic-lime eyes!
  ctx.fillStyle = '#46e83a';
  ctx.beginPath();
  ctx.arc(-3.6, -17.2, 2.7, 0, Math.PI * 2);
  ctx.arc(3.6, -17.2, 2.7, 0, Math.PI * 2);
  ctx.fill();
  drawStarPupil(ctx, -3.6, -17.2, 1.1);
  drawStarPupil(ctx, 3.6, -17.2, 1.1);

  ctx.restore();
  ctx.restore();
}

// ============================================================================
// 3. ALLIANZ DOC — FEDERATION CYBER-ANGEL SCIENTIST (FULL ARTICULATED BODY!)
// ============================================================================
export function drawAllianzDocBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
): void {
  const hover = Math.sin(time * 3.1) * 3.2;
  const wingFlap = Math.sin(time * 6.4) * 0.18;

  ctx.save();
  ctx.translate(x, y);

  // Radiant golden floor halo shadow
  ctx.fillStyle = 'rgba(255, 232, 117, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 27, 23, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, hover);

  // 1. Fluttering Holographic Cyan-Gold Energy Wings!
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 10, -4);
    ctx.rotate(side * (-0.18 + wingFlap));
    // Outer cyan energy feathers
    ctx.fillStyle = 'rgba(58, 215, 242, 0.72)';
    ctx.strokeStyle = '#8ef5ff';
    ctx.lineWidth = 1.8;
    for (let f = 0; f < 3; f++) {
      ctx.beginPath();
      ctx.moveTo(0, f * 3.5 - 3);
      ctx.quadraticCurveTo(side * (16 - f * 2), -14 + f * 7, side * (29 - f * 4), -8 + f * 9);
      ctx.quadraticCurveTo(side * (14 - f * 2), -2 + f * 6, 0, f * 3.5 + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Inner golden core pinion
    ctx.fillStyle = 'rgba(255, 232, 117, 0.85)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(side * 17, -9);
    ctx.lineTo(side * 14, 1);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 2. Articulated white-and-gold armored boots & legs
  const legBob = Math.sin(time * 4.5) * 1.4;
  drawInkLimb(ctx, -5.5, 11, -7, 17, -6.5, 22 + legBob, 5.2, '#e8f4f8');
  drawInkLimb(ctx, 5.5, 11, 7, 17, 6.5, 22 - legBob, 5.2, '#e8f4f8');
  // Gold knee guards
  ctx.fillStyle = '#ffe03d';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(-6.5, 16.5, 2.5, 0, Math.PI * 2);
  ctx.arc(6.5, 16.5, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Hover armored boots
  drawBoot(ctx, -7, 23 + legBob, 5.4, 3.2, '#f4fbff', '#3ad7f2');
  drawBoot(ctx, 7, 23 - legBob, 5.4, 3.2, '#f4fbff', '#3ad7f2');

  // 3. Gleaming White-and-Gold Armored Lab-Suit Torso
  ctx.fillStyle = '#f2f9fc';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-12, -8);
  ctx.lineTo(12, -8);
  ctx.lineTo(14.5, 13);
  ctx.lineTo(-14.5, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden armor trim, shoulder pauldrons & cyan Federation sternum core
  ctx.fillStyle = '#ffe03d';
  ctx.beginPath();
  ctx.ellipse(-13.5, -5.5, 5.4, 3.8, -0.3, 0, Math.PI * 2);
  ctx.ellipse(13.5, -5.5, 5.4, 3.8, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-13.5, 9, 27, 3.2);
  ctx.strokeRect(-13.5, 9, 27, 3.2);

  // Cyan chest diamond emblem
  ctx.fillStyle = '#3ad7f2';
  ctx.beginPath();
  ctx.moveTo(0, -5.5);
  ctx.lineTo(4.5, 0);
  ctx.lineTo(0, 5.5);
  ctx.lineTo(-4.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 4. Articulated Armored Arms cradling a glowing Golden Crystal Chalice/Capsule!
  drawInkLimb(ctx, -13, -3, -18, 5, -9, 7, 4.4, '#f2f9fc');
  drawInkLimb(ctx, 13, -3, 18, 5, 9, 7, 4.4, '#f2f9fc');
  // Golden gauntlets
  ctx.fillStyle = '#ffe03d';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(-8.5, 7, 3.2, 0, Math.PI * 2);
  ctx.arc(8.5, 7, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing Golden Crystal Chalice / Capsule floating between hands!
  const cupBob = Math.sin(time * 5.2) * 1.4;
  ctx.save();
  ctx.translate(0, 3 + cupBob);
  ctx.fillStyle = 'rgba(255, 232, 117, 0.36)';
  ctx.beginPath();
  ctx.arc(0, -1, 10.5, 0, Math.PI * 2);
  ctx.fill();
  // Chalice stem & base
  ctx.fillStyle = '#ffe03d';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-4, 7);
  ctx.lineTo(4, 7);
  ctx.lineTo(1.8, 3);
  ctx.lineTo(-1.8, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Crystal cup / capsule bowl
  ctx.fillStyle = '#73f5ff';
  ctx.beginPath();
  ctx.moveTo(-6, -5);
  ctx.lineTo(6, -5);
  ctx.lineTo(4.5, 3);
  ctx.lineTo(-4.5, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Golden crystal rim & floating sparkle
  ctx.fillStyle = '#ffe875';
  ctx.fillRect(-6.5, -6.5, 13, 2.5);
  ctx.strokeRect(-6.5, -6.5, 13, 2.5);
  drawSparkStar(ctx, 0, -9.5, 3.8, 1.1, 4, time * 3.5, '#ffffff', false);
  ctx.restore();

  // 5. Sleek Cyber-Angel Visor-Helmet + Floating Halo!
  ctx.fillStyle = '#f2f9fc';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, -17, 11.8, 11.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Golden helmet crest fin
  ctx.fillStyle = '#ffe03d';
  ctx.beginPath();
  ctx.moveTo(-2.5, -27.5);
  ctx.lineTo(0, -32.5);
  ctx.lineTo(2.5, -27.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Glowing cyan wraparound visor!
  ctx.fillStyle = '#3ad7f2';
  ctx.beginPath();
  ctx.roundRect(-9.2, -20.5, 18.4, 7.2, 3.6);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-6.2, -18.2);
  ctx.lineTo(-1.2, -18.2);
  ctx.stroke();

  // Floating Golden Halo Ring!
  const haloBob = Math.sin(time * 5.6) * 1.6;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.ellipse(0, -33.5 + haloBob, 12.5, 3.4, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffe875';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

// ============================================================================
// 4. FLEA DEALER — SCRAPYARD GOBLIN MECHANIC (FULL ARTICULATED BODY!)
// ============================================================================
export function drawFleaDealerBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
): void {
  const bob = Math.sin(time * 5.2) * 1.8;
  const tap = Math.max(0, Math.sin(time * 7.8)) * 2.5;
  const snap = Math.abs(Math.sin(time * 5.5)) * 0.42;

  ctx.save();
  ctx.translate(x, y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 24, 21, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1. Stumpy work boots & short overall legs
  drawInkLimb(ctx, -6, 11 + bob * 0.4, -8, 16, -8, 21 - tap, 5.4, '#365066');
  drawInkLimb(ctx, 6, 11 + bob * 0.4, 8, 16, 8, 21, 5.4, '#365066');
  drawBoot(ctx, -9, 22 - tap, 6.2, 3.8, '#4a311e', '#1a120c');
  drawBoot(ctx, 9, 22, 6.2, 3.8, '#4a311e', '#1a120c');
  // Steel toe glints
  ctx.fillStyle = '#b4c6cf';
  ctx.beginPath();
  ctx.arc(-11.5, 21 - tap, 1.8, 0, Math.PI * 2);
  ctx.arc(11.5, 21, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, bob);

  // 2. Oil-stained overalls torso + chunky toolbelt!
  // Mustard work shirt underneath
  ctx.fillStyle = '#cf9c36';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-12, -5, 24, 19, 6);
  ctx.fill();
  ctx.stroke();

  // Greasy denim overalls bib & straps
  ctx.fillStyle = '#3b576e';
  ctx.beginPath();
  ctx.roundRect(-10.5, 1, 21, 13, 3.5);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-8.5, -5, 4, 8);
  ctx.strokeRect(-8.5, -5, 4, 8);
  ctx.fillRect(4.5, -5, 4, 8);
  ctx.strokeRect(4.5, -5, 4, 8);
  // Brass overall buttons & oil blotches
  ctx.fillStyle = '#ffe03d';
  ctx.beginPath();
  ctx.arc(-6.5, 2.2, 1.5, 0, Math.PI * 2);
  ctx.arc(6.5, 2.2, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#182126';
  ctx.beginPath();
  ctx.ellipse(-3, 7, 3.2, 2.1, 0.3, 0, Math.PI * 2);
  ctx.ellipse(4.5, 5.5, 2.0, 1.5, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Chunky leather toolbelt + buckle + hanging tools
  ctx.fillStyle = '#694022';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.fillRect(-12.5, 9.2, 25, 4.4);
  ctx.strokeRect(-12.5, 9.2, 25, 4.4);
  ctx.fillStyle = '#ffe03d';
  ctx.fillRect(-3.2, 8.8, 6.4, 5.2);
  ctx.strokeRect(-3.2, 8.8, 6.4, 5.2);
  // Screwdriver tucked in belt
  ctx.fillStyle = '#ff4757';
  ctx.fillRect(6.5, 7.5, 3, 4.5);
  ctx.strokeRect(6.5, 7.5, 3, 4.5);

  // 3. OVERSIZED MECHANICAL CRAB-CLAW ARM (left side)!
  const clawY = -2 + Math.sin(time * 4.2) * 2.2;
  drawInkLimb(ctx, -12, -1, -20, 4, -22, clawY, 5.2, '#7d929c');
  // Hydraulic elbow rivet
  ctx.fillStyle = '#ffe03d';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-18.5, 3, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Snapping mechanical orange-red crab pincer!
  ctx.save();
  ctx.translate(-23, clawY - 1);
  // Upper pincer blade
  ctx.save();
  ctx.rotate(-0.35 - snap);
  ctx.fillStyle = '#ff6b21';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-8, -11, -15, -3);
  ctx.quadraticCurveTo(-7, -2, 0, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Lower pincer blade
  ctx.save();
  ctx.rotate(0.35 + snap);
  ctx.fillStyle = '#ff8a29';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-7, 10, -14, 2);
  ctx.quadraticCurveTo(-6, 2, 0, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Claw hub bolt
  ctx.fillStyle = '#3a484f';
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 4. WRENCH ARM (right side)!
  const wrX = 21;
  const wrY = -3 - Math.sin(time * 4.2) * 2.4;
  drawInkLimb(ctx, 12, -1, 19, 3, wrX, wrY, 4.4, '#62b846');
  // Oversized chrome cartoon pipe-wrench
  ctx.save();
  ctx.translate(wrX, wrY);
  ctx.rotate(0.45 + Math.sin(time * 5.2) * 0.16);
  ctx.fillStyle = '#b9cdd6';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.roundRect(-2.6, -15, 5.2, 22, 2);
  ctx.fill();
  ctx.stroke();
  // Open U-shaped wrench jaw
  ctx.beginPath();
  ctx.arc(0, -16, 6.4, 0.35, Math.PI * 2 - 0.35);
  ctx.lineTo(2.4, -15);
  ctx.lineTo(2.4, -19);
  ctx.lineTo(-2.4, -19);
  ctx.lineTo(-2.4, -15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Goblin hand gripping wrench
  ctx.fillStyle = '#62b846';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(wrX, wrY, 3.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 5. Hunched Green Goblin Head + Pointy Ears + Glowing Welding Goggles + Toothy Grin!
  // Big notched pointy goblin ears!
  ctx.fillStyle = '#62b846';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-10, -14);
  ctx.lineTo(-22, -20);
  ctx.lineTo(-16, -11);
  ctx.lineTo(-10, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(10, -14);
  ctx.lineTo(22, -20);
  ctx.lineTo(16, -11);
  ctx.lineTo(10, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Rusty gold hoop earring on left ear
  ctx.strokeStyle = '#ffe03d';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(-18.5, -13.5, 2.4, 0, Math.PI * 2);
  ctx.stroke();

  // Head oval
  ctx.fillStyle = '#6cc74e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, -14, 12.5, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Goggle strap & Glowing Neon Welding Goggles!
  ctx.fillStyle = '#293238';
  ctx.fillRect(-12.5, -18.5, 25, 4.5);
  ctx.strokeRect(-12.5, -18.5, 25, 4.5);
  const gGlow = 0.78 + Math.sin(time * 9) * 0.22;
  for (const gx of [-5.2, 5.2]) {
    ctx.fillStyle = '#4f5e66';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(gx, -16.2, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = gx < 0 ? '#3ad7f2' : '#ffe03d';
    ctx.save();
    ctx.globalAlpha = clampAlpha(gGlow);
    ctx.beginPath();
    ctx.arc(gx, -16.2, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(gx - 1.1, -17.3, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wide jagged toothy goblin grin!
  ctx.fillStyle = '#1f0c12';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-7.5, -9.2);
  ctx.quadraticCurveTo(0, -3.5, 7.5, -9.2);
  ctx.quadraticCurveTo(0, -7.2, -7.5, -9.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff5d1';
  ctx.beginPath();
  ctx.moveTo(-5.2, -8.5);
  ctx.lineTo(-3.6, -5.8);
  ctx.lineTo(-2.0, -8.3);
  ctx.moveTo(2.0, -8.3);
  ctx.lineTo(3.8, -5.6);
  ctx.lineTo(5.4, -8.5);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

// ============================================================================
// 5. MUTATION SCIENTIST — UNHINGED 3-ARMED MUTANT LAB-DOC (FULL BODY!)
// ============================================================================
export function drawMutationScientistBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number
): void {
  const twitchX = Math.sin(time * 21) * 0.9;
  const bob = Math.sin(time * 6.8) * 2.1;
  const footTwL = Math.max(0, Math.sin(time * 15)) * 2.4;
  const footTwR = Math.max(0, Math.cos(time * 14)) * 2.2;

  ctx.save();
  ctx.translate(x, y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 26, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1. Twitching acid-soled lab boots
  drawInkLimb(ctx, -5.5, 11 + bob * 0.4, -8, 17, -7.5, 22.5 - footTwL, 4.8, '#2b333d');
  drawInkLimb(ctx, 5.5, 11 + bob * 0.4, 8, 17, 7.5, 22.5 - footTwR, 4.8, '#2b333d');
  drawBoot(ctx, -8.5, 23.5 - footTwL, 5.5, 3.2, '#242c33', '#88f026');
  drawBoot(ctx, 8.5, 23.5 - footTwR, 5.5, 3.2, '#242c33', '#c46bff');

  ctx.save();
  ctx.translate(twitchX, bob);

  // 2. Acid-splattered Lab Coat Torso with Bubbling Chest Tubes!
  ctx.fillStyle = '#eff7f2';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-11, -7);
  ctx.lineTo(11, -7);
  ctx.lineTo(15, 16);
  ctx.lineTo(-15, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing acid & mutagen splatters on coat!
  ctx.fillStyle = '#88f026';
  ctx.beginPath();
  ctx.ellipse(-9, 10, 3.4, 2.2, 0.3, 0, Math.PI * 2);
  ctx.arc(-6, 13.5, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c46bff';
  ctx.beginPath();
  ctx.ellipse(9.5, 8.5, 3.2, 2.4, -0.4, 0, Math.PI * 2);
  ctx.arc(7, 13, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Bubbling glass chest tubes strapped across chest!
  const bPh = (time * 1.8) % 1;
  for (let t = 0; t < 2; t++) {
    const tx = t === 0 ? -4.8 : 4.8;
    const fCol = t === 0 ? '#46e83a' : '#c46bff';
    ctx.fillStyle = '#1b2c36';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(tx - 2.8, -3, 5.6, 14, 2.6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = fCol;
    ctx.fillRect(tx - 1.8, 0.5, 3.6, 9.5);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tx, 9.5 - ((bPh + t * 0.45) % 1) * 9, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Connecting chest harness strap
  ctx.strokeStyle = '#3d4c54';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-10, 4);
  ctx.lineTo(10, 4);
  ctx.stroke();

  // 3. THREE WILD ANIMATED ARMS!
  const wave = Math.sin(time * 8.2);
  // Arm 1 (upper-left): waving oversized glowing purple mutagen syringe!
  const a1x = -24 + wave * 2.2;
  const a1y = -8 + Math.cos(time * 7.4) * 3;
  drawInkLimb(ctx, -11, -3, -21, -2, a1x, a1y, 4.4, '#eff7f2');
  drawMiniSyringe(ctx, a1x - 4, a1y - 4, -2.35 + wave * 0.16, '#c46bff', 0.96);
  ctx.fillStyle = '#a8e89e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(a1x, a1y, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Arm 2 (upper-right): clutching bubbling neon-green DNA vial!
  const a2x = 24 - wave * 2.0;
  const a2y = -6 - Math.cos(time * 6.8) * 3;
  drawInkLimb(ctx, 11, -3, 21, -1, a2x, a2y, 4.4, '#eff7f2');
  ctx.save();
  ctx.translate(a2x + 2, a2y - 6);
  ctx.rotate(0.22 - wave * 0.15);
  ctx.fillStyle = '#d9fbff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.roundRect(-4.6, -8, 9.2, 14.5, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#46e83a';
  ctx.beginPath();
  ctx.roundRect(-3.4, -2, 6.8, 7.5, 2.8);
  ctx.fill();
  // Mini DNA helix inside vial
  ctx.strokeStyle = '#ff47d1';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-2, -5.5);
  ctx.quadraticCurveTo(2.5, -2.5, -2, 0.5);
  ctx.quadraticCurveTo(2.5, 3.5, -2, 5.5);
  ctx.stroke();
  // Cork stopper
  ctx.fillStyle = '#8c5327';
  ctx.fillRect(-3, -10.5, 6, 3);
  ctx.strokeRect(-3, -10.5, 6, 3);
  ctx.restore();
  ctx.fillStyle = '#a8e89e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(a2x, a2y, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Arm 3 (extra lower-left mutant arm!): reaching up to nervously adjust cracked spiral goggles!
  const a3x = -12 + Math.sin(time * 12) * 1.4;
  const a3y = -15 + Math.cos(time * 12) * 1.1;
  drawInkLimb(ctx, -11, 6, -24, 5, a3x, a3y, 3.8, '#8be07e');
  ctx.fillStyle = '#8be07e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(a3x, a3y, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 4. Wild Electrified Neon Hair!
  const hairBounce = Math.sin(time * 14) * 1.2;
  ctx.fillStyle = '#3ad7f2';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-12, -16);
  ctx.lineTo(-22, -23 + hairBounce);
  ctx.lineTo(-14, -25);
  ctx.lineTo(-18, -36 - hairBounce);
  ctx.lineTo(-7, -28);
  ctx.lineTo(-2, -40 + hairBounce);
  ctx.lineTo(5, -28);
  ctx.lineTo(15, -37 - hairBounce);
  ctx.lineTo(13, -25);
  ctx.lineTo(22, -23 + hairBounce);
  ctx.lineTo(12, -16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Electric neon-yellow static zig-zags crackling in hair!
  ctx.strokeStyle = '#ffe03d';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-15, -31);
  ctx.lineTo(-11, -35);
  ctx.lineTo(-8, -32);
  ctx.moveTo(10, -33);
  ctx.lineTo(14, -36);
  ctx.lineTo(17, -31);
  ctx.stroke();

  // 5. Unhinged Head + Cracked Spiral-Lens Goggles!
  ctx.fillStyle = '#d6e8c8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, -15.5, 11.4, 11.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cracked Spiral-Lens Goggles (mismatched sizes!)
  drawSpiralLens(ctx, -5.2, -16.8, 5.2, time, 1, '#ffe03d', true);
  drawSpiralLens(ctx, 5.2, -16.2, 4.4, time, -1, '#ffe03d', false);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-0.4, -16.5);
  ctx.lineTo(0.8, -16.5);
  ctx.stroke();

  // Manic teeth-clenched grin + glowing purple mutagen drool!
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-6.8, -10.2, 13.6, 4.6, 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-3.2, -10.2);
  ctx.lineTo(-3.2, -5.6);
  ctx.moveTo(0, -10.2);
  ctx.lineTo(0, -5.6);
  ctx.moveTo(3.2, -10.2);
  ctx.lineTo(3.2, -5.6);
  ctx.stroke();
  // Mutagen drool drop
  ctx.fillStyle = '#c46bff';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(5.5, -4.4 + Math.sin(time * 9) * 0.8, 1.9, 3.0, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

// ============================================================================
// 6. FULL ARTICULATED ENEMIES (ALL 21 NORMAL ENEMIES + ALL 7 ELDEN-RING BOSSES)
// ============================================================================

function drawEnemySlime(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number,
  accent: string
): void {
  const r = posR(Math.max(7, e.radius));
  const isMini = e.kind === 'mini_slime';
  const spd = Math.hypot(e.vx, e.vy);
  const stride = Math.sin(time * (spd > 15 ? 14 : 7) + e.animSeed);
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);

  // Squishy animated pseudopod legs waddling below
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.1;
  for (let d = 0; d < 3; d++) {
    const dx = (d - 1) * r * 0.56;
    const step = (d === 1 ? -stride : stride) * (isMini ? 1.6 : 2.6);
    ctx.beginPath();
    ctx.ellipse(dx + w * 0.4, r * 0.72 + step * 0.4, posR(r * 0.24), posR(r * 0.34), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Tiny flailing gelatinous goo-arms!
  const armWag = Math.sin(time * 13 + e.animSeed) * (isMini ? 2.5 : 4.2);
  drawInkLimb(ctx, -r * 0.85, 0, -r * 1.15, -r * 0.1 + armWag, -r * 1.32, -r * 0.35 - armWag * 0.6, Math.max(2.6, r * 0.24), fill, 2.6);
  drawInkLimb(ctx, r * 0.85, 0, r * 1.15, -r * 0.1 - armWag, r * 1.32, -r * 0.35 + armWag * 0.6, Math.max(2.6, r * 0.24), fill, 2.6);

  // Translucent bubbling gelatinous torso!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-r * 1.02 + w, r * 0.45);
  ctx.quadraticCurveTo(-r * 1.12 + w, -r * 0.92, w, -r * 0.95);
  ctx.quadraticCurveTo(r * 1.12 + w, -r * 0.92, r * 1.02 + w, r * 0.45);
  ctx.quadraticCurveTo(0, r * 0.86, -r * 1.02 + w, r * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Visible half-dissolved skull, beaker & tiny syringe floating INSIDE translucent goo!
    ctx.save();
    ctx.globalAlpha = 0.56;
    const floatY = Math.sin(time * 3.8 + e.animSeed) * 1.6;
    if (!isMini) {
      // Half-dissolved floating mini cartoon skull on lower-left
      ctx.fillStyle = '#f2ebd4';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-r * 0.36, r * 0.22 + floatY, posR(r * 0.24), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-r * 0.43, r * 0.2 + floatY, 1.0, 0, Math.PI * 2);
      ctx.arc(-r * 0.28, r * 0.2 + floatY, 1.0, 0, Math.PI * 2);
      ctx.fill();

      // Tilted dissolved beaker / syringe on lower-right
      ctx.save();
      ctx.translate(r * 0.36, r * 0.14 - floatY);
      ctx.rotate(0.55);
      ctx.fillStyle = '#d4f6ff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-2.4, -4, 4.8, 7.5, 1.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff47d1';
      ctx.fillRect(-1.6, -1, 3.2, 3.6);
      ctx.restore();
    } else {
      // Tiny dissolved bone speck inside mini slime
      ctx.fillStyle = '#f2ebd4';
      ctx.fillRect(-2.5, 1.5 + floatY * 0.5, 5, 2.2);
    }

    // Internal rising slime bubbles & glossy specular highlight
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.ellipse(-r * 0.4, -r * 0.44, posR(r * 0.28), posR(r * 0.15), -0.4, 0, Math.PI * 2);
    ctx.fill();
    const bPh = (time * 1.4 + e.animSeed) % 1;
    ctx.fillStyle = '#eaffc4';
    ctx.beginPath();
    ctx.arc(r * 0.35, r * 0.45 - bPh * r * 0.85, posR(r * 0.11), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Asymmetrical mismatched Rick-&-Morty googly eyes!
  drawGooglyEye(ctx, -r * 0.35, -r * 0.22, posR(r * 0.32), posR(r * 0.34), lx, ly);
  drawGooglyEye(ctx, r * 0.38, -r * 0.3, posR(r * 0.21), posR(r * 0.23), lx, ly);

  // Jagged toothy slime grin!
  if (!flash) {
    ctx.fillStyle = '#1b0d14';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.46, r * 0.16);
    ctx.quadraticCurveTo(0, r * 0.54, r * 0.48, r * 0.1);
    ctx.quadraticCurveTo(0, r * 0.28, -r * 0.46, r * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-r * 0.26, r * 0.2);
    ctx.lineTo(-r * 0.14, r * 0.38);
    ctx.lineTo(-r * 0.04, r * 0.22);
    ctx.moveTo(r * 0.12, r * 0.2);
    ctx.lineTo(r * 0.25, r * 0.36);
    ctx.lineTo(r * 0.34, r * 0.16);
    ctx.closePath();
    ctx.fill();
  }
}

function drawEnemyAcidSpitter(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(10, e.radius));
  const stride = Math.sin(time * 12 + e.animSeed) * 3.2;
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);
  const backX = -lx;

  // Twitching spiked lizard tail behind
  const tailWag = Math.sin(time * 10 + e.animSeed) * 4;
  drawInkLimb(ctx, backX * 4, r * 0.35, backX * (r * 1.1), r * 0.5 + tailWag * 0.5, backX * (r * 1.5), r * 0.15 + tailWag, 4.4, fill, 2.8);

  // Clawed scaly hind walking legs!
  drawInkLimb(ctx, -r * 0.55, r * 0.32, -r * 0.85, r * 0.65, -r * 0.65, r * 0.96 + stride * 0.5, 4.2, fill, 2.6);
  drawInkLimb(ctx, r * 0.55, r * 0.32, r * 0.85, r * 0.65, r * 0.65, r * 0.96 - stride * 0.5, 4.2, fill, 2.6);
  // Clawed toes
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  for (const [fx, fy] of [[-r * 0.65, r * 0.96 + stride * 0.5], [r * 0.65, r * 0.96 - stride * 0.5]]) {
    ctx.beginPath();
    ctx.moveTo(fx - 3, fy + 1);
    ctx.lineTo(fx, fy - 1);
    ctx.lineTo(fx + 3, fy + 1);
    ctx.stroke();
  }

  // Spiked dorsal ridge running along hunched back
  ctx.fillStyle = flash ? '#ffffff' : '#ffe03d';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  for (let s = -2; s <= 2; s++) {
    const sx = s * 4.5;
    ctx.beginPath();
    ctx.moveTo(sx - 2.6, -r * 0.65);
    ctx.lineTo(sx, -r * 1.14 - (s === 0 ? 2.5 : 0));
    ctx.lineTo(sx + 2.6, -r * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Hunched scaly lizard torso + swollen glowing orange acid-belly!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, r * 0.08, posR(r * 0.96), posR(r * 0.78), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Swollen glowing orange acid belly & puffing throat sac!
  const throatR = posR(e.telegraphTimer > 0 ? 10.5 : 6.8 + Math.sin(time * 9 + e.animSeed) * 0.9);
  ctx.fillStyle = flash ? '#ffffff' : '#ff7e29';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.34, posR(throatR * 1.05), posR(throatR * 0.85), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Grasping clawed fore-arms reaching forward
  const clawBob = Math.sin(time * 11 + e.animSeed) * 2.2;
  drawInkLimb(ctx, -r * 0.72, 0, -r * 1.15, 2, -r * 1.1, 7 + clawBob, 3.4, fill, 2.4);
  drawInkLimb(ctx, r * 0.72, 0, r * 1.15, 2, r * 1.1, 7 - clawBob, 3.4, fill, 2.4);

  // Lizard head & dripping acid cheeks
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.ellipse(w * 0.4, -r * 0.35, posR(r * 0.86), posR(r * 0.64), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Acid cheeks + hanging drool
    const drip = Math.sin(time * 9 + e.animSeed) * 1.6;
    ctx.fillStyle = '#ff9429';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-7.5, -1, 3.2, 0, Math.PI * 2);
    ctx.arc(7.5, -1, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d4ff47';
    ctx.beginPath();
    ctx.ellipse(-6.5, 4.5 + drip * 0.4, 1.7, posR(2.8 + drip * 0.3), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Asymmetrical googly lizard eyes!
  drawGooglyEye(ctx, -5.2, -r * 0.58, 4.3, 4.5, lx, ly);
  drawGooglyEye(ctx, 5.2, -r * 0.45, 2.9, 3.1, lx, ly);

  // Gaping gross-out vomit jaw when spewing!
  if ((e.vomitMouthTimer ?? 0) > 0) {
    drawVomitMouth(ctx, 0, 2.8, 1.05, time, false);
  } else if (!flash) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-5, 0.5);
    ctx.quadraticCurveTo(0, 3.2, 5, 0.5);
    ctx.stroke();
  }
}

function drawEnemyBeakerLobber(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(10, e.radius));
  const stride = Math.sin(time * 15 + e.animSeed) * 3.8;
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);
  const cock = e.telegraphTimer > 0 ? 1 : 0;

  // Overflowing brown steaming backpack behind hunched goblin!
  ctx.fillStyle = flash ? '#ffffff' : '#634329';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-r * 0.92, -r * 0.55, r * 1.84, r * 1.08, 5);
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    // Overflowing brown sludge peaking out of backpack top + stink lines!
    ctx.fillStyle = '#8c5327';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.62, posR(r * 0.72), posR(r * 0.28), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawStinkWaves(ctx, 0, -r * 0.88, [-5, 4], 8, time, e.animSeed);
  }

  // Sprinting lab-boots & legs!
  drawInkLimb(ctx, -4.5, r * 0.35, -7, r * 0.7, -6, r * 0.96 + stride * 0.55, 3.8, '#28333a', 2.4);
  drawInkLimb(ctx, 4.5, r * 0.35, 7, r * 0.7, 6, r * 0.96 - stride * 0.55, 3.8, '#28333a', 2.4);
  drawBoot(ctx, -6.5, r * 1.0 + stride * 0.55, 4.2, 2.5, '#1d2429', '#4bc999');
  drawBoot(ctx, 6.5, r * 1.0 - stride * 0.55, 4.2, 2.5, '#1d2429', '#4bc999');

  // Torn stained lab-coat torso
  ctx.fillStyle = flash ? '#ffffff' : '#e6efe9';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(-8.5, -2);
  ctx.lineTo(8.5, -2);
  ctx.lineTo(10.5, r * 0.65);
  ctx.lineTo(4, r * 0.5);
  ctx.lineTo(0, r * 0.7);
  ctx.lineTo(-4, r * 0.52);
  ctx.lineTo(-10.5, r * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    // Mud stain blotches on coat
    ctx.fillStyle = '#8c5327';
    ctx.beginPath();
    ctx.arc(-4, 4, 2.4, 0, Math.PI * 2);
    ctx.arc(3.5, 2.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Left balance arm
  drawInkLimb(ctx, -8.5, 0, -13, 3, -14, 7 - stride * 0.4, 3.2, flash ? '#ffffff' : '#e6efe9', 2.2);

  // Right articulated throwing arm cocked back holding a steaming cartoon POOP GLOB + flies!
  const throwX = 12 + cock * 3.5;
  const throwY = -5 - cock * 4.5 + Math.sin(time * 9 + e.animSeed) * 1.6;
  drawInkLimb(ctx, 8.5, 0, 14, -1, throwX, throwY, 3.4, flash ? '#ffffff' : '#e6efe9', 2.2);

  // Steaming cartoon poop glob in hand!
  ctx.save();
  ctx.translate(throwX + 2, throwY - 3);
  ctx.fillStyle = flash ? '#ffffff' : '#8c5327';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 2.5, 5.2, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -0.3, 3.8, 2.0, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-2.2, -1.6);
  ctx.quadraticCurveTo(0, -6.2, 2.4, -1.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    drawBuzzingFlies(ctx, 0, -3, 7.5, 4.5, 2, time, e.animSeed);
  }
  ctx.restore();

  // Crazed hunched goblin-chemist head!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.ellipse(w * 0.4, -r * 0.52, posR(r * 0.72), posR(r * 0.62), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Pointy ears
  ctx.beginPath();
  ctx.moveTo(-8.5, -7);
  ctx.lineTo(-14, -10.5);
  ctx.lineTo(-8, -4);
  ctx.moveTo(8.5, -7);
  ctx.lineTo(14, -10.5);
  ctx.lineTo(8, -4);
  ctx.fill();
  ctx.stroke();

  drawGooglyEye(ctx, -3.8, -r * 0.62, 3.5, 3.7, lx, ly);
  drawGooglyEye(ctx, 4.0, -r * 0.56, 2.6, 2.8, lx, ly);
  if (!flash) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-4, -2.5);
    ctx.quadraticCurveTo(0, 0.5, 4.5, -3);
    ctx.stroke();
  }
}

function drawEnemySlimeHive(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  w: number
): void {
  const r = posR(Math.max(13, e.radius));
  const step = Math.sin(time * 9 + e.animSeed) * 3.0;
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);

  // 4 Articulated mechanical spider-walker legs!
  const legColor = flash ? '#ffffff' : '#4a5c63';
  for (const side of [-1, 1]) {
    const s1 = side * step;
    drawInkLimb(ctx, side * 12, 5, side * 20, 4 + s1 * 0.4, side * 23, 17 + s1 * 0.6, 3.8, legColor, 2.4);
    drawInkLimb(ctx, side * 10, 10, side * 16, 12 - s1 * 0.4, side * 17, 21 - s1 * 0.6, 3.6, legColor, 2.4);
    // Knee rivet joints
    ctx.fillStyle = flash ? '#ffffff' : '#ff9f29';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(side * 19, 6 + s1 * 0.3, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Flexible ribbed pressure hoses curving from base to top cap!
  for (const side of [-1, 1]) {
    drawInkLimb(ctx, side * 14, 11, side * 21, -2, side * 14, -14, 2.6, flash ? '#ffffff' : '#ff9f29', 2.0);
  }

  // Glowing Bio-Violet Glass Containment Tank Torso!
  ctx.fillStyle = flash ? '#ffffff' : '#4a1b78';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-14.5 + w * 0.3, -17, 29, 30, 7);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = '#8b3de0';
    ctx.beginPath();
    ctx.roundRect(-11.5, -13, 23, 22, 4.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(218, 130, 255, 0.34)';
    ctx.fillRect(-9, -11, 7, 18);

    // 2 floating grotesque mutant embryos bobbing inside!
    const bob1 = Math.sin(time * 3.8 + e.animSeed) * 2.4;
    const bob2 = Math.cos(time * 4.4 + e.animSeed) * 2.4;
    ctx.fillStyle = '#8dff4d';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(-4.5, -4 + bob1, 4.4, 3.3, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-6, -4.5 + bob1, 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff85b3';
    ctx.beginPath();
    ctx.ellipse(4.8, 3.8 + bob2, 3.8, 2.9, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(5.8, 3.4 + bob2, 1.1, 0, Math.PI * 2);
    ctx.fill();

    // Rising bubbles & cracked glass lines!
    const bPh = (time * 1.2 + e.animSeed) % 1;
    ctx.fillStyle = '#f2d6ff';
    ctx.beginPath();
    ctx.arc(0.5, 7 - bPh * 16, posR(2.1 - bPh * 0.5), 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(10.5, -11);
    ctx.lineTo(3, -3);
    ctx.lineTo(6.5, 4);
    ctx.moveTo(3, -3);
    ctx.lineTo(-4, 1);
    ctx.stroke();
  }

  // Bolted iron top & bottom chassis caps!
  ctx.fillStyle = flash ? '#ffffff' : '#3a4a4f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.roundRect(-16.5, -20.5, 33, 7, 3);
  ctx.roundRect(-16.5, 9.5, 33, 7, 3);
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    ctx.fillStyle = '#9bb0b8';
    for (const bx of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.arc(bx, -17, 1.3, 0, Math.PI * 2);
      ctx.arc(bx, 13, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Angry sensor eyes mounted under top cap
  drawGooglyEye(ctx, -5, -9, 3.0, 3.0, lx, ly, '#fff9df');
  drawGooglyEye(ctx, 5, -9, 3.0, 3.0, lx, ly, '#fff9df');
  void r;
}

function drawEnemyHeadCrab(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(8, e.radius));
  const tw = Math.sin(time * 24 + e.animSeed) * 3.2;
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);

  // 6 Articulated chitin-armored segmented parasite legs!
  const legCol = flash ? '#ffffff' : '#c95c78';
  for (const side of [-1, 1]) {
    const rows = [-4.5, 0.5, 5.5];
    for (let i = 0; i < 3; i++) {
      const lyOff = rows[i];
      const phase = (i % 2 === 0 ? 1 : -1) * tw;
      drawInkLimb(
        ctx,
        side * 6,
        lyOff,
        side * 12.5,
        lyOff - 2.5 + side * phase * 0.35,
        side * 16.8,
        lyOff + 5.5 + side * phase * 0.5,
        2.6,
        legCol,
        2.2
      );
    }
  }

  // Dripping segmented antennae sprouting from brow!
  const antWag = Math.sin(time * 13 + e.animSeed) * 2.2;
  for (const side of [-1, 1]) {
    const tipX = side * 11.5 + antWag * 0.5;
    const tipY = -14.5 - side * 1.4;
    drawInkLimb(ctx, side * 4, -7, side * 8, -12, tipX, tipY, 2.0, legCol, 2.0);
    if (!flash) {
      ctx.fillStyle = '#8dff3d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(tipX, tipY + 1.4, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Pulsing segmented fleshy carapace abdomen
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, 0, posR(r * 1.08), posR(r * 0.9), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Chitin plate ridges across back
    ctx.strokeStyle = '#9e3b58';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 1, posR(r * 0.65), Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    // Tiny snapping front pincer mandibles!
    ctx.fillStyle = '#fff1c9';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, r * 0.65);
    ctx.lineTo(-2, r * 1.05);
    ctx.lineTo(0, r * 0.72);
    ctx.moveTo(4, r * 0.65);
    ctx.lineTo(2, r * 1.05);
    ctx.lineTo(0, r * 0.72);
    ctx.fill();
    ctx.stroke();
  }

  // 3 Manic asymmetrical eyes!
  drawGooglyEye(ctx, -4.3, -1.8, 3.6, 3.6, lx, ly);
  drawGooglyEye(ctx, 4.5, -4.6, 2.1, 2.2, lx, ly);
  drawGooglyEye(ctx, 3.6, 1.4, 2.7, 2.7, lx, ly);
}

function drawEnemyFleshTurret(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(11, e.radius));
  const pulse = Math.sin(time * 7 + e.animSeed) * 1.4;
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);

  // Gripping muscular tendon-claws rooted into floor!
  const rootCol = flash ? '#ffffff' : '#9c364d';
  for (let i = 0; i < 4; i++) {
    const a = -0.35 + (i / 3) * (Math.PI + 0.7);
    const rx = Math.cos(a) * (r * 1.25);
    const ry = r * 0.75 + Math.sin(a) * (r * 0.35);
    drawInkLimb(ctx, Math.cos(a) * 6, r * 0.45, rx * 0.7, r * 0.45, rx, ry, 4.2, rootCol, 2.4);
  }

  // Pulsing artery-arms twitching at sides!
  const armTw = Math.sin(time * 9 + e.animSeed) * 3.5;
  drawInkLimb(ctx, -r * 0.68, 0, -r * 1.2, -3 + armTw, -r * 1.25, -8 - armTw * 0.5, 3.6, rootCol, 2.2);
  drawInkLimb(ctx, r * 0.68, 0, r * 1.2, -3 - armTw, r * 1.25, -8 + armTw * 0.5, 3.6, rootCol, 2.2);

  // Muscular veined flesh-stalk body
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-r * 0.85, r * 0.72);
  ctx.quadraticCurveTo(-r * 0.98 - pulse * 0.4, -r * 0.1, -r * 0.76, -r * 0.65);
  ctx.quadraticCurveTo(0, -r * 1.05, r * 0.76, -r * 0.65);
  ctx.quadraticCurveTo(r * 0.98 + pulse * 0.4, -r * 0.1, r * 0.85, r * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Exposed bony rib-collar encircling stalk!
    ctx.strokeStyle = '#f2e8cf';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (const rx of [-r * 0.68, -r * 0.3, r * 0.3, r * 0.68]) {
      ctx.beginPath();
      ctx.moveTo(rx, r * 0.52);
      ctx.quadraticCurveTo(rx * 1.15, r * 0.25, rx * 0.78, r * 0.08);
      ctx.stroke();
    }
  }

  // Giant bloodshot rotating cyclops eye!
  ctx.fillStyle = flash ? '#ffffff' : '#fffbe8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(w * 0.3, -r * 0.28, posR(r * 0.64), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Bloodshot veins
    ctx.strokeStyle = '#ef3f51';
    ctx.lineWidth = 1.2;
    for (let v = 0; v < 5; v++) {
      const va = (v * Math.PI * 2) / 5 + 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(va) * (r * 0.6), -r * 0.28 + Math.sin(va) * (r * 0.6));
      ctx.lineTo(Math.cos(va + 0.15) * (r * 0.38), -r * 0.28 + Math.sin(va + 0.15) * (r * 0.38));
      ctx.stroke();
    }
    const ex = lx * (r * 0.22);
    const ey = -r * 0.28 + ly * (r * 0.22);
    ctx.fillStyle = '#ef3f51';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ex, ey, posR(r * 0.3), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawStarPupil(ctx, ex, ey, posR(r * 0.14));
  }
}

function drawEnemyTentacleWorm(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(10, e.radius));
  const backA = e.facing + Math.PI;
  const perpX = -Math.sin(backA);
  const perpY = Math.cos(backA);
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);

  // 3 Trailing undulating flesh-wyrm body rings with spiked dorsal fins & gripping side cilia!
  for (let s = 3; s >= 1; s--) {
    const sway = Math.sin(time * 9.5 + e.animSeed - s * 1.1) * (3.5 + s * 1.4);
    const sx = Math.cos(backA) * (s * r * 0.68) + perpX * sway;
    const sy = Math.sin(backA) * (s * r * 0.68) + perpY * sway;
    const sr = posR(r * (0.94 - s * 0.14));

    // Gripping wiggling side cilia
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const wig = Math.sin(time * 18 + s * 2 + side) * 2.2;
      ctx.beginPath();
      ctx.moveTo(sx + perpX * side * sr * 0.7, sy + perpY * side * sr * 0.7);
      ctx.lineTo(sx + perpX * side * (sr + 4.5) + lx * wig, sy + perpY * side * (sr + 4.5) + ly * wig);
      ctx.stroke();
    }

    // Body ring segment
    ctx.fillStyle = flash ? '#ffffff' : s % 2 === 0 ? '#a83c58' : fill;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spiked dorsal fin!
    if (!flash) {
      ctx.fillStyle = '#ff9466';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx - 3, sy - sr * 0.6);
      ctx.lineTo(sx, sy - sr - 4.5);
      ctx.lineTo(sx + 3, sy - sr * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Head segment!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(w * 0.4, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Circular toothed lamprey maw facing target!
  const mx = lx * (r * 0.42);
  const my = ly * (r * 0.42);
  const mawR = posR(r * 0.46);
  ctx.fillStyle = flash ? '#ffffff' : '#240911';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.arc(mx, my, mawR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Ring of sharp lamprey fangs!
    ctx.fillStyle = '#fff5d6';
    for (let t = 0; t < 6; t++) {
      const ta = (t * Math.PI * 2) / 6 + time * 4;
      const fx = mx + Math.cos(ta) * mawR * 0.85;
      const fy = my + Math.sin(ta) * mawR * 0.85;
      ctx.beginPath();
      ctx.arc(fx, fy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Furious eyes above maw
  drawGooglyEye(ctx, -4.5, -r * 0.45, 3.0, 3.0, lx, ly, '#fff9df');
  drawGooglyEye(ctx, 4.5, -r * 0.45, 3.0, 3.0, lx, ly, '#fff9df');
}

function drawEnemyFleshCharger(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(10, e.radius));
  const fast = e.telegraphTimer > 0 || Math.hypot(e.vx, e.vy) > 120;
  const stomp = Math.sin(time * (fast ? 22 : 11) + e.animSeed) * 3.8;
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);

  // Stomping muscular legs & cloven hooves!
  drawInkLimb(ctx, -6, r * 0.35, -9, r * 0.7, -8, r * 0.98 + stomp * 0.5, 4.8, fill, 2.6);
  drawInkLimb(ctx, 6, r * 0.35, 9, r * 0.7, 8, r * 0.98 - stomp * 0.5, 4.8, fill, 2.6);
  drawBoot(ctx, -8, r * 1.04 + stomp * 0.5, 4.5, 2.7, '#29171a', '#12080a');
  drawBoot(ctx, 8, r * 1.04 - stomp * 0.5, 4.5, 2.7, '#29171a', '#12080a');

  // Huge muscular veined minotaur torso!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-r * 1.12 + w * 0.3, -r * 0.55);
  ctx.lineTo(r * 1.12 + w * 0.3, -r * 0.55);
  ctx.lineTo(r * 0.82, r * 0.65);
  ctx.lineTo(-r * 0.82, r * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jagged bone shoulder spikes!
  ctx.fillStyle = flash ? '#ffffff' : '#f2e8cf';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-r * 0.95, -r * 0.5);
  ctx.lineTo(-r * 1.48, -r * 0.95);
  ctx.lineTo(-r * 0.58, -r * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(r * 0.95, -r * 0.5);
  ctx.lineTo(r * 1.48, -r * 0.95);
  ctx.lineTo(r * 0.58, -r * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Muscular chest pec lines & angry crimson veins
    ctx.strokeStyle = '#7d1e30';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-r * 0.58, 0);
    ctx.quadraticCurveTo(0, 3.5, r * 0.58, 0);
    ctx.moveTo(0, -r * 0.3);
    ctx.lineTo(0, r * 0.48);
    ctx.stroke();
  }

  // Muscular punching fists swinging!
  const punch = Math.sin(time * (fast ? 20 : 10) + e.animSeed) * 4;
  drawInkLimb(ctx, -r * 0.95, -2, -r * 1.32, 3, -r * 1.15, 7 + punch * 0.5, 4.6, fill, 2.6);
  drawInkLimb(ctx, r * 0.95, -2, r * 1.32, 3, r * 1.15, 7 - punch * 0.5, 4.6, fill, 2.6);
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(-r * 1.15, 7 + punch * 0.5, 4.0, 0, Math.PI * 2);
  ctx.arc(r * 1.15, 7 - punch * 0.5, 4.0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Lowered horned bull-head!
  ctx.fillStyle = flash ? '#ffffff' : '#f6f3e3';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-7, -r * 0.68);
  ctx.quadraticCurveTo(-18, -r * 1.1, -14, -r * 1.55);
  ctx.quadraticCurveTo(-9, -r * 1.05, -3, -r * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(7, -r * 0.68);
  ctx.quadraticCurveTo(18, -r * 1.1, 14, -r * 1.55);
  ctx.quadraticCurveTo(9, -r * 1.05, 3, -r * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.45, posR(r * 0.68), posR(r * 0.55), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawGooglyEye(ctx, -4.4, -r * 0.55, 3.0, 3.0, lx, ly, '#ffe052');
  drawGooglyEye(ctx, 4.4, -r * 0.55, 3.0, 3.0, lx, ly, '#ffe052');

  if (!flash) {
    // Heavy angry bull brow + brass nose ring + snorting steam puffs!
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-8, -r * 0.82);
    ctx.lineTo(-1.5, -r * 0.65);
    ctx.moveTo(8, -r * 0.82);
    ctx.lineTo(1.5, -r * 0.65);
    ctx.stroke();

    ctx.strokeStyle = '#ffd966';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(0, -r * 0.1, 3.2, 0.2, Math.PI - 0.2);
    ctx.stroke();

    // Snorting white steam puffs!
    const sPh = (time * (fast ? 4.5 : 2.2) + e.animSeed) % 1;
    ctx.save();
    ctx.globalAlpha = clampAlpha(Math.sin(sPh * Math.PI) * 0.85);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-5 - sPh * 7, -r * 0.12 - sPh * 3, posR(2.2 + sPh * 1.8), 0, Math.PI * 2);
    ctx.arc(5 + sPh * 7, -r * 0.12 - sPh * 3, posR(2.2 + sPh * 1.8), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawEnemySynapseLeech(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(8, e.radius));
  const hover = Math.sin(time * 7.2 + e.animSeed) * 2.5;
  const flap = Math.sin(time * 32 + e.animSeed) * 0.45;
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);

  ctx.save();
  ctx.translate(0, hover);

  // Translucent fluttering bio-cyber bug-wings!
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 6, -3);
    ctx.rotate(side * (-0.25 + flap));
    ctx.fillStyle = flash ? '#ffffff' : 'rgba(115, 255, 186, 0.56)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(side * 8.5, -2, 9.2, 4.2, side * -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(side * 6.5, 3, 6.2, 3.0, side * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Dangling glowing neon-mint IV-drip tubes swinging underneath!
  for (let t = -1; t <= 1; t++) {
    const sw = Math.sin(time * 8 + e.animSeed + t * 1.7) * 3.5;
    drawInkLimb(ctx, t * 4.5, r * 0.5, t * 5.5 + sw * 0.5, r * 1.1, t * 4 - sw, r * 1.55, 2.2, flash ? '#ffffff' : '#73ffba', 1.8);
  }

  // Segmented bio-cyber med-parasite torso!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.ellipse(w * 0.4, 2, posR(r * 0.82), posR(r * 0.96), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Glowing neon-mint cyber med-cross on belly!
    ctx.fillStyle = '#73ffba';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.fillRect(-1.8, 1.5, 3.6, 8.2);
    ctx.fillRect(-4.1, 3.8, 8.2, 3.6);
    ctx.strokeRect(-1.8, 1.5, 3.6, 8.2);
  }

  // Snapping chrome syringe-mandibles jutting forward!
  const snap = Math.abs(Math.sin(time * 11 + e.animSeed)) * 2.2;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.fillStyle = flash ? '#ffffff' : '#d9f6ff';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 5, -r * 0.55);
    ctx.lineTo(side * (8 - snap), -r * 1.25);
    ctx.lineTo(side * 2.5, -r * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Glowing insectoid med-eyes!
  drawGooglyEye(ctx, -4.2, -3.5, 3.4, 3.6, lx, ly, '#e6fff4');
  drawGooglyEye(ctx, 4.2, -3.5, 3.4, 3.6, lx, ly, '#e6fff4');

  ctx.restore();
}

function drawEnemySporePuff(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(10, e.radius));
  const bloat = 1 + Math.sin(time * 6.5 + e.animSeed) * 0.08 + (e.telegraphTimer > 0 ? 0.12 : 0);
  const step = Math.sin(time * 10 + e.animSeed) * 2.8;
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);

  // Stumpy fungal root-legs waddling below!
  const rootCol = flash ? '#ffffff' : '#e6d8a8';
  drawInkLimb(ctx, -5, r * 0.45, -7, r * 0.8, -8.5, r * 1.04 + step * 0.5, 4.4, rootCol, 2.4);
  drawInkLimb(ctx, 5, r * 0.45, 7, r * 0.8, 8.5, r * 1.04 - step * 0.5, 4.4, rootCol, 2.4);

  // Waving slimy fungal tendrils (arms!)
  const wag = Math.sin(time * 11 + e.animSeed) * 4;
  drawInkLimb(ctx, -r * 0.72, 2, -r * 1.15, 0 + wag, -r * 1.35, -3 - wag * 0.5, 3.2, rootCol, 2.2);
  drawInkLimb(ctx, r * 0.72, 2, r * 1.15, 0 - wag, r * 1.35, -3 + wag * 0.5, 3.2, rootCol, 2.2);

  // Bloated spotted fungal belly-torso!
  ctx.fillStyle = rootCol;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(w * 0.3, r * 0.25, posR(r * 0.82 * bloat), posR(r * 0.68 * bloat), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Glowing toxic pink-red pustules on belly!
    ctx.fillStyle = '#ff6378';
    ctx.lineWidth = 1.4;
    for (const [px, py, pr] of [[-5, 5, 2.8], [5.5, 4, 2.4], [0, 8.5, 2.1]]) {
      ctx.beginPath();
      ctx.arc(px, py, posR(pr + Math.sin(time * 10 + px) * 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Overhanging spotted glowing mushroom cap-head!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-r * 1.18 * bloat, -1);
  ctx.quadraticCurveTo(-r * 1.12 * bloat, -r * 1.22, w * 0.4, -r * 1.18);
  ctx.quadraticCurveTo(r * 1.12 * bloat, -r * 1.22, r * 1.18 * bloat, -1);
  ctx.quadraticCurveTo(0, r * 0.24, -r * 1.18 * bloat, -1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Glowing crimson-pink cap spots
    ctx.fillStyle = '#ff6378';
    ctx.lineWidth = 1.4;
    for (const [sx, sy, sr] of [[-7.5, -7.5, 3.2], [6.5, -8.5, 2.8], [0.5, -12, 2.5]]) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Floating toxic spore motes
    for (let k = 0; k < 3; k++) {
      const ph = (time * 1.1 + e.animSeed + k * 0.33) % 1;
      ctx.save();
      ctx.globalAlpha = clampAlpha(Math.sin(ph * Math.PI) * 0.85);
      ctx.fillStyle = '#ffe052';
      ctx.beginPath();
      ctx.arc((k - 1) * 9 + Math.sin(time * 5 + k) * 3, -r - ph * 10, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Grumpy peering eyes underneath mushroom gill rim!
  drawGooglyEye(ctx, -4.5, 0.5, 3.4, 3.2, lx, ly);
  drawGooglyEye(ctx, 4.5, 0.5, 2.7, 2.6, lx, ly);
}

function drawEnemyBureaucratBug(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(10, e.radius));
  const hover = Math.sin(time * 6.2 + e.animSeed) * 2.0;
  const flap = Math.sin(time * 30 + e.animSeed) * 5;
  const kick = Math.sin(time * 13 + e.animSeed) * 2.5;
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);

  ctx.save();
  ctx.translate(0, hover);

  // Flapping translucent insect wings!
  ctx.fillStyle = flash ? '#ffffff' : 'rgba(220, 245, 255, 0.72)';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.ellipse(-r * 1.1, -3 + flap * 0.4, 9.2, 4.4, -0.32, 0, Math.PI * 2);
  ctx.ellipse(r * 1.1, -3 - flap * 0.4, 9.2, 4.4, 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dress-shoe legs kicking below office suit!
  drawInkLimb(ctx, -4, 9, -5.5, 14, -5.5, 17 + kick * 0.4, 3.0, '#3d4a52', 2.0);
  drawInkLimb(ctx, 4, 9, 5.5, 14, 5.5, 17 - kick * 0.4, 3.0, '#3d4a52', 2.0);
  drawBoot(ctx, -6, 17.5 + kick * 0.4, 3.8, 2.1, '#14191c', '#0c1012');
  drawBoot(ctx, 6, 17.5 - kick * 0.4, 3.8, 2.1, '#14191c', '#0c1012');

  // Gray Office Blazer + White Collared Shirt + Crooked Red Necktie!
  ctx.fillStyle = flash ? '#ffffff' : '#5e6d75';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-9.5, -1, 19, 13, 4);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Crisp white shirt triangle
    ctx.fillStyle = '#f6f3e3';
    ctx.beginPath();
    ctx.moveTo(-4.8, -1);
    ctx.lineTo(0, 7.5);
    ctx.lineTo(4.8, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crooked flapping red necktie!
    ctx.save();
    ctx.translate(0.5, 0.5);
    ctx.rotate(0.2 + Math.sin(time * 10 + e.animSeed) * 0.12);
    ctx.fillStyle = '#ef3f51';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-1.8, 0);
    ctx.lineTo(1.8, 0);
    ctx.lineTo(2.6, 7.2);
    ctx.lineTo(0, 10.2);
    ctx.lineTo(-2.6, 7.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 4 Articulated Insect Arms (holding red laser-clipboard & steaming coffee mug!)
  // Upper-left: red laser-clipboard
  drawInkLimb(ctx, -9, 1, -14, 2, -16, -2, 2.6, fill, 2.0);
  ctx.save();
  ctx.translate(-17.5, -4);
  ctx.rotate(-0.2);
  ctx.fillStyle = flash ? '#ffffff' : '#855838';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-4.2, -5.5, 8.4, 10.5, 1.5);
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-3.0, -3.5, 6.0, 7.2);
    ctx.strokeStyle = '#ff4757';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2, -1.5);
    ctx.lineTo(2, -1.5);
    ctx.moveTo(-2, 1.2);
    ctx.lineTo(1.5, 1.2);
    ctx.stroke();
  }
  ctx.restore();

  // Upper-right: steaming office coffee mug!
  drawInkLimb(ctx, 9, 1, 14, 2, 16, -1, 2.6, fill, 2.0);
  ctx.save();
  ctx.translate(17.5, -2.5);
  ctx.fillStyle = flash ? '#ffffff' : '#f6f3e3';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-3.4, -3.8, 6.8, 7.2, 1.5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(3.6, -0.2, 1.8, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();
  if (!flash) {
    drawStinkWaves(ctx, 0, -4.5, [-1.2, 1.4], 5, time, e.animSeed, 'rgba(255,255,255,0.75)');
  }
  ctx.restore();

  // Lower 2 stressed gesturing insect arms
  drawInkLimb(ctx, -8.5, 6, -13, 9, -11, 12, 2.2, fill, 1.8);
  drawInkLimb(ctx, 8.5, 6, 13, 9, 11, 12, 2.2, fill, 1.8);

  // Stressed Gromflomite alien-insect head!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.ellipse(w * 0.4, -8.5, 9.2, 8.0, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bulging tired bug-eyes + dark under-eye bags + stress sweat!
  drawGooglyEye(ctx, -4.2, -9.5, 3.9, 4.5, lx, ly, '#fff9df');
  drawGooglyEye(ctx, 4.2, -9.0, 3.3, 4.0, lx, ly, '#fff9df');
  if (!flash) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-4.2, -7.8, 3.1, 0.35, Math.PI - 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(4.2, -7.4, 2.8, 0.35, Math.PI - 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -14.2);
    ctx.lineTo(-1.8, -12.6);
    ctx.moveTo(8, -13.6);
    ctx.lineTo(1.8, -12.2);
    ctx.stroke();
    // Blue stress sweat drop
    ctx.fillStyle = '#57e3ff';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(9.2, -13.5, 1.7, 2.6, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawEnemyFileDrone(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(9, e.radius));
  const hover = Math.sin(time * 7.5 + e.animSeed) * 2.4;
  const jetFlicker = 5.5 + Math.sin(time * 42 + e.animSeed) * 2.4;

  ctx.save();
  ctx.translate(0, hover);

  // Twin Jet-Thruster Pods underneath + flickering flames!
  for (const sx of [-7.5, 7.5]) {
    if (!flash) {
      ctx.fillStyle = '#ff7e29';
      ctx.beginPath();
      ctx.moveTo(sx - 2.6, r * 0.8);
      ctx.lineTo(sx, r * 0.8 + jetFlicker);
      ctx.lineTo(sx + 2.6, r * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3ad7f2';
      ctx.beginPath();
      ctx.moveTo(sx - 1.4, r * 0.8);
      ctx.lineTo(sx, r * 0.8 + jetFlicker * 0.65);
      ctx.lineTo(sx + 1.4, r * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = flash ? '#ffffff' : '#3a4952';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.roundRect(sx - 3.6, r * 0.4, 7.2, 6, 2);
    ctx.fill();
    ctx.stroke();
  }

  // Spinning top radar antenna!
  const antX = Math.cos(time * 9 + e.animSeed) * 5.5;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.82);
  ctx.lineTo(0, -r * 1.42);
  ctx.moveTo(-antX, -r * 1.42);
  ctx.lineTo(antX, -r * 1.42);
  ctx.stroke();
  ctx.fillStyle = flash ? '#ffffff' : '#f4cc3e';
  ctx.beginPath();
  ctx.arc(0, -r * 1.42, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Articulated steel claw-arms gripping overflowing manila folders!
  const armSway = Math.sin(time * 8 + e.animSeed) * 2.0;
  drawInkLimb(ctx, -r * 0.85, 1, -r * 1.35, 3, -r * 1.35, 7 + armSway, 2.8, '#8fa3ad', 2.0);
  drawInkLimb(ctx, r * 0.85, 1, r * 1.35, 3, r * 1.35, 7 - armSway, 2.8, '#8fa3ad', 2.0);

  // Overflowing manila folders gripped in claws!
  for (const [fx, fy, rot] of [[-r * 1.45, 7 + armSway, -0.22], [r * 1.45, 7 - armSway, 0.22]]) {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(rot);
    ctx.fillStyle = flash ? '#ffffff' : '#f0c96e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-4.5, -5, 9, 10, 1.5);
    ctx.fill();
    ctx.stroke();
    if (!flash) {
      // Sticking-out white paper sheets!
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3.4, -7.2, 6.4, 3.0);
      ctx.strokeRect(-3.4, -7.2, 6.4, 3.0);
    }
    ctx.restore();
  }

  // Armored Floating Bureaucrat-Chassis Torso
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-r * 0.98 + w * 0.4, -r * 0.85, r * 1.96, r * 1.52, 5);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Glowing Yellow Scanner Visor + sliding crimson scanner dot!
    ctx.fillStyle = '#182126';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-r * 0.78, -r * 0.48, r * 1.56, r * 0.62, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f4cc3e';
    ctx.fillRect(-r * 0.68, -r * 0.38, r * 1.36, r * 0.42);
    const scanX = Math.sin(time * 9 + e.animSeed) * (r * 0.48);
    ctx.fillStyle = '#ff2e63';
    ctx.beginPath();
    ctx.arc(scanX, -r * 0.17, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Caution vent bars on lower chest
    ctx.fillStyle = '#2d3b42';
    ctx.fillRect(-r * 0.55, r * 0.28, r * 1.1, 2.2);
  }

  ctx.restore();
}

function drawEnemyCloneVex(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(10, e.radius));
  const stride = Math.sin(time * 16 + e.animSeed) * 3.8;
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);

  // Sprinting dark pants & lab-shoes!
  drawInkLimb(ctx, -4, 6, -6, 11, -5.5, 14.5 + stride * 0.55, 3.8, '#38304d', 2.2);
  drawInkLimb(ctx, 4, 6, 6, 11, 5.5, 14.5 - stride * 0.55, 3.8, '#38304d', 2.2);
  drawBoot(ctx, -6, 15.2 + stride * 0.55, 4.0, 2.3, '#1a2024', '#3ad7f2');
  drawBoot(ctx, 6, 15.2 - stride * 0.55, 4.0, 2.3, '#1a2024', '#3ad7f2');

  // Tattered dirty lab coat torso!
  ctx.fillStyle = flash ? '#ffffff' : '#dce6df';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-8.5, -2);
  ctx.lineTo(8.5, -2);
  ctx.lineTo(10.5, 10.5);
  ctx.lineTo(5, 8.2);
  ctx.lineTo(0, 11);
  ctx.lineTo(-5, 8.4);
  ctx.lineTo(-10.5, 10.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Torn cyan undershirt + green lab stain
    ctx.fillStyle = '#5bbbd1';
    ctx.fillRect(-3.4, -1.5, 6.8, 9.5);
    ctx.fillStyle = '#88f026';
    ctx.beginPath();
    ctx.arc(-6, 5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Left flailing arm
  drawInkLimb(ctx, -8.5, 0, -13, 3, -12, 7 - stride * 0.4, 3.2, flash ? '#ffffff' : '#dce6df', 2.0);

  // Right articulated arm aiming a glowing MAGENTA PORTAL-PISTOL along e.facing!
  ctx.save();
  ctx.translate(0, 2);
  ctx.rotate(e.facing);
  drawInkLimb(ctx, 4, 1, 9, 1, 13, 0, 3.2, flash ? '#ffffff' : '#dce6df', 2.0);
  // Portal pistol barrel + glowing magenta bulb!
  ctx.fillStyle = flash ? '#ffffff' : '#b8c9cf';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.roundRect(10, -3.2, 10.5, 6.2, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = flash ? '#ffffff' : '#ff36c6';
  ctx.beginPath();
  ctx.arc(14.5, -3.2, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Spiky cyan Clone-Vex hair!
  ctx.fillStyle = flash ? '#ffffff' : '#63d2eb';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-10, -7);
  ctx.lineTo(-16, -12);
  ctx.lineTo(-11, -15);
  ctx.lineTo(-13, -22);
  ctx.lineTo(-5, -17);
  ctx.lineTo(0, -24);
  ctx.lineTo(6, -17);
  ctx.lineTo(13, -21);
  ctx.lineTo(11, -14);
  ctx.lineTo(16, -11);
  ctx.lineTo(10, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head!
  ctx.fillStyle = flash ? '#ffffff' : '#e5c6a3';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.ellipse(w * 0.4, -8.5, 9.2, 8.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crazed asymmetrical star-pupil eyes + unibrow + LIME DROOL!
  drawGooglyEye(ctx, -4.0, -9.5, 3.8, 3.9, lx, ly);
  drawGooglyEye(ctx, 4.0, -9.2, 3.0, 3.2, lx, ly);
  if (!flash) {
    ctx.strokeStyle = '#4bbbd4';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-7.8, -14.2);
    ctx.quadraticCurveTo(0, -11.5, 7.8, -14.2);
    ctx.stroke();
    // Twisted maniac smirk
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4.5, -3.6);
    ctx.quadraticCurveTo(0, -1.2, 4.8, -4.4);
    ctx.stroke();
    // Lime green drool!
    ctx.fillStyle = '#8dff3d';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(3.8, -1.2 + Math.sin(time * 9 + e.animSeed) * 0.6, 1.9, 2.9, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  void r;
  void fill;
}

function drawEnemyShieldGuard(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(11, e.radius));
  const stomp = Math.sin(time * 10 + e.animSeed) * 3.0;
  const sa = e.shieldAngle ?? e.facing;
  const open = (e.shieldOpenTimer ?? 0) > 0;

  // Stomping heavy armored greaves & steel boots!
  drawInkLimb(ctx, -5.5, r * 0.35, -7, r * 0.72, -7.5, r * 0.96 + stomp * 0.45, 5.0, '#2d4b63', 2.4);
  drawInkLimb(ctx, 5.5, r * 0.35, 7, r * 0.72, 7.5, r * 0.96 - stomp * 0.45, 5.0, '#2d4b63', 2.4);
  drawBoot(ctx, -8, r * 1.02 + stomp * 0.45, 4.8, 2.8, '#233542', '#3ad7f2');
  drawBoot(ctx, 8, r * 1.02 - stomp * 0.45, 4.8, 2.8, '#233542', '#3ad7f2');

  // Bulky steel chest-plate torso + shoulder pauldrons + glowing chest core!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-r * 0.92 + w * 0.3, -r * 0.45, r * 1.84, r * 1.05, 5);
  ctx.fill();
  ctx.stroke();
  // Heavy shoulder pauldrons
  ctx.fillStyle = flash ? '#ffffff' : '#355f7d';
  ctx.beginPath();
  ctx.ellipse(-r * 0.98, -r * 0.25, 4.8, 4.0, -0.25, 0, Math.PI * 2);
  ctx.ellipse(r * 0.98, -r * 0.25, 4.8, 4.0, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    // Glowing cyan chest core
    ctx.fillStyle = '#3ad7f2';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, r * 0.08, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Right weapon arm holding stun-baton / blaster
  const bAng = sa - 0.75;
  drawInkLimb(ctx, Math.cos(bAng) * 8, Math.sin(bAng) * 5, Math.cos(bAng) * 14, Math.sin(bAng) * 10, Math.cos(bAng) * 16, Math.sin(bAng) * 13, 3.6, fill, 2.2);
  ctx.fillStyle = flash ? '#ffffff' : '#f4cc3e';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(Math.cos(bAng) * 17, Math.sin(bAng) * 14, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Helmeted Riot-Mech Head + Glowing Visor!
  ctx.fillStyle = flash ? '#ffffff' : '#3d6987';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.roundRect(-8.5, -r * 1.08, 17, 11.5, 4.5);
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    ctx.fillStyle = '#3ad7f2';
    ctx.beginPath();
    ctx.roundRect(-6.8, -r * 0.88, 13.6, 4.4, 2);
    ctx.fill();
    ctx.stroke();
    // Helmet fin
    ctx.fillStyle = '#f4cc3e';
    ctx.fillRect(-1.6, -r * 1.28, 3.2, 3.4);
    ctx.strokeRect(-1.6, -r * 1.28, 3.2, 3.4);
  }

  // Articulated Shield-Arm reaching toward shieldAngle + Curved Cyan Energy Riot-Shield!
  const shDist = r + 5.5;
  const armEndX = Math.cos(sa) * (r + 2);
  const armEndY = Math.sin(sa) * (r + 2);
  drawInkLimb(ctx, Math.cos(sa) * 5, Math.sin(sa) * 5, armEndX * 0.65, armEndY * 0.65, armEndX, armEndY, 4.0, '#355f7d', 2.2);

  // Curved Energy Riot-Shield oriented at e.shieldAngle!
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = open ? 4.8 : 9.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, posR(shDist), sa - 0.85, sa + 0.85);
  ctx.stroke();
  ctx.strokeStyle = open ? 'rgba(244, 204, 62, 0.55)' : '#3ad7f2';
  ctx.lineWidth = open ? 2.6 : 5.6;
  ctx.stroke();
  if (!open) {
    ctx.strokeStyle = '#d4fbff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, posR(shDist), sa - 0.6, sa + 0.6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnemyShredderBot(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(11, e.radius));
  const spin = time * 18 + e.animSeed;
  const treadShift = (time * 36) % 6;

  // Heavy industrial tank treads on left & right!
  for (const side of [-1, 1]) {
    ctx.fillStyle = flash ? '#ffffff' : '#262e33';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(side * r * 0.72 - 4.2, r * 0.1, 8.4, r * 0.96, 3.2);
    ctx.fill();
    ctx.stroke();
    if (!flash) {
      ctx.strokeStyle = '#5c6c75';
      ctx.lineWidth = 1.4;
      for (let ty = r * 0.2 + (treadShift % 5); ty < r * 0.96; ty += 4.5) {
        ctx.beginPath();
        ctx.moveTo(side * r * 0.72 - 3.2, ty);
        ctx.lineTo(side * r * 0.72 + 3.2, ty);
        ctx.stroke();
      }
    }
  }

  // Twin Articulated Hydraulic Arms ending in Spinning Sawblades!
  for (const side of [-1, 1]) {
    const sx = side * (r * 1.24);
    const sy = -r * 0.1 + Math.sin(time * 12 + side) * 2.2;
    drawInkLimb(ctx, side * r * 0.82, -2, side * r * 1.08, -2, sx, sy, 4.2, '#4f5e66', 2.2);

    // Spinning circular sawblade!
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(spin * side);
    ctx.fillStyle = flash ? '#ffffff' : '#d2e2e8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    const teeth = 12;
    for (let i = 0; i < teeth; i++) {
      const a = (i * Math.PI * 2) / teeth;
      const rad = i % 2 === 0 ? 7.6 : 4.6;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = flash ? '#ffffff' : '#ff7e29';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Industrial Steel Shredder Chassis Torso!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-r * 0.88 + w * 0.3, -r * 0.88, r * 1.76, r * 1.62, 5);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Yellow & black caution hazard stripe band across top!
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-r * 0.82, -r * 0.82, r * 1.64, 6.2, 2);
    ctx.clip();
    ctx.fillStyle = '#ffe03d';
    ctx.fillRect(-r, -r, r * 2, 10);
    ctx.fillStyle = INK;
    for (let hx = -r; hx < r; hx += 7) {
      ctx.beginPath();
      ctx.moveTo(hx, -r * 0.82 + 6.5);
      ctx.lineTo(hx + 3.5, -r * 0.82);
      ctx.lineTo(hx + 6.5, -r * 0.82);
      ctx.lineTo(hx + 3, -r * 0.82 + 6.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-r * 0.82, -r * 0.82, r * 1.64, 6.2);

    // Angry glowing furnace-mouth shredder grille in belly!
    ctx.fillStyle = '#240b08';
    ctx.beginPath();
    ctx.roundRect(-r * 0.62, r * 0.08, r * 1.24, r * 0.5, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff6b21';
    ctx.fillRect(-r * 0.54, r * 0.16, r * 1.08, r * 0.34);
    // Metal shredder teeth bars
    ctx.fillStyle = '#d2e2e8';
    for (let tx = -r * 0.45; tx <= r * 0.45; tx += 4.5) {
      ctx.fillRect(tx - 1, r * 0.08, 2, r * 0.22);
      ctx.fillRect(tx + 0.5, r * 0.38, 2, r * 0.2);
    }

    // Angry glowing red sensor eyes!
    ctx.fillStyle = '#ff2e63';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-7.5, -4.5);
    ctx.lineTo(-1.5, -2.2);
    ctx.lineTo(-7.2, -0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(7.5, -4.5);
    ctx.lineTo(1.5, -2.2);
    ctx.lineTo(7.2, -0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawEnemyBoomBlob(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(9, e.radius));
  const panicRun = Math.sin(time * 26 + e.animSeed) * 4.5;
  const fuseBlink = e.dyingFuse !== undefined && Math.floor(time * 24) % 2 === 0;
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);

  // Frantic sprinting stubby goblin legs!
  drawInkLimb(ctx, -4, r * 0.45, -7, r * 0.78, -6.5, r * 1.08 + panicRun * 0.55, 3.6, '#2b2428', 2.2);
  drawInkLimb(ctx, 4, r * 0.45, 7, r * 0.78, 6.5, r * 1.08 - panicRun * 0.55, 3.6, '#2b2428', 2.2);
  drawBoot(ctx, -7, r * 1.12 + panicRun * 0.55, 3.8, 2.2, '#473026', '#170f0c');
  drawBoot(ctx, 7, r * 1.12 - panicRun * 0.55, 3.8, 2.2, '#473026', '#170f0c');

  // Flailing panicking arms waving wildly!
  const flail = Math.sin(time * 28 + e.animSeed) * 5;
  drawInkLimb(ctx, -r * 0.75, 2, -r * 1.25, -4 + flail, -r * 1.45, -9 - flail * 0.6, 3.2, '#ff9447', 2.0);
  drawInkLimb(ctx, r * 0.75, 2, r * 1.25, -4 - flail, r * 1.45, -9 + flail * 0.6, 3.2, '#ff9447', 2.0);

  // Strapped Dynamite-Belt Torso!
  ctx.fillStyle = flash ? '#ffffff' : '#3a424a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.roundRect(-8.5, 2, 17, 7.5, 3);
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    // Red dynamite sticks strapped across torso!
    ctx.fillStyle = '#ef3f51';
    for (const dx of [-5.2, 0, 5.2]) {
      ctx.fillRect(dx - 1.8, 2.2, 3.6, 7.2);
      ctx.strokeRect(dx - 1.8, 2.2, 3.6, 7.2);
    }
  }

  // Pressurized Bomb-Head!
  ctx.fillStyle = fuseBlink ? '#ffe052' : fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(w * 0.5, -r * 0.22, posR(r * 0.92), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Metal fuse collar + curved hemp fuse + crackling multi-spark burst!
  ctx.fillStyle = flash ? '#ffffff' : '#3a474d';
  ctx.beginPath();
  ctx.roundRect(-4.5, -r * 1.22, 9, 5, 2);
  ctx.fill();
  ctx.stroke();

  const fuseTipX = 7.5;
  const fuseTipY = -r * 1.22 - 8.5;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.22);
  ctx.quadraticCurveTo(2, -r * 1.22 - 7, fuseTipX, fuseTipY);
  ctx.stroke();
  ctx.strokeStyle = '#d9b56c';
  ctx.lineWidth = 2.0;
  ctx.stroke();

  drawSparkStar(
    ctx,
    fuseTipX,
    fuseTipY,
    6.4 + Math.sin(time * 32) * 1.2,
    2.4,
    5,
    time * 20 + e.animSeed,
    Math.floor(time * 20) % 2 === 0 ? '#ffe03d' : '#ff4757',
    true
  );

  // Wide panicking asymmetrical eyes + quivering "O" scream mouth!
  const jx = Math.sin(time * 40 + e.animSeed) * 0.6;
  drawGooglyEye(ctx, -4.2 + jx, -r * 0.35, 4.4, 4.5, lx, ly);
  drawGooglyEye(ctx, 4.5 - jx, -r * 0.25, 3.1, 3.2, lx, ly);
  if (!flash) {
    ctx.fillStyle = '#240b10';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0.4, r * 0.16, 3.1, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawEnemyPukeHydra(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(12, e.radius));
  const stride = Math.sin(time * 11 + e.animSeed) * 3.0;
  const isSpewing = (e.vomitMouthTimer ?? 0) > 0;
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);
  const headColors = ['#7cff47', '#ff52c8', '#3ad7f2'];

  // Twitching spotted mutant tail behind!
  const tailWag = Math.sin(time * 9 + e.animSeed) * 4.5;
  drawInkLimb(ctx, -4, r * 0.4, -r * 1.15, r * 0.6 + tailWag * 0.4, -r * 1.55, r * 0.25 + tailWag, 5.0, fill, 2.6);

  // Stomping webbed lizard feet!
  drawInkLimb(ctx, -r * 0.55, r * 0.38, -r * 0.72, r * 0.72, -r * 0.62, r * 0.98 + stride * 0.45, 4.6, fill, 2.5);
  drawInkLimb(ctx, r * 0.55, r * 0.38, r * 0.72, r * 0.72, r * 0.62, r * 0.98 - stride * 0.45, 4.6, fill, 2.5);
  drawBoot(ctx, -r * 0.65, r * 1.04 + stride * 0.45, 5.2, 2.8, '#55b832', '#266113');
  drawBoot(ctx, r * 0.65, r * 1.04 - stride * 0.45, 5.2, 2.8, '#55b832', '#266113');

  // Bulky scaly rainbow-mutant belly torso!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, r * 0.28, posR(r * 0.95), posR(r * 0.66), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Colorful rainbow spots on belly
    ctx.fillStyle = '#9aff4d';
    ctx.beginPath();
    ctx.ellipse(-5, r * 0.3, 3.8, 2.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3ad7f2';
    ctx.beginPath();
    ctx.ellipse(5.5, r * 0.36, 3.2, 2.2, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grasping clawed arms!
  const armBob = Math.sin(time * 12 + e.animSeed) * 2.5;
  drawInkLimb(ctx, -r * 0.85, r * 0.16, -r * 1.25, r * 0.25, -r * 1.2, r * 0.58 + armBob, 3.6, fill, 2.2);
  drawInkLimb(ctx, r * 0.85, r * 0.16, r * 1.25, r * 0.25, r * 1.2, r * 0.58 - armBob, 3.6, fill, 2.2);

  // 3 Wriggling rainbow-vomiting necks & heads!
  const neckSpecs: Array<[number, number, number, number]> = [
    [-r * 0.82, -r * 0.68, -r * 0.44, 0],
    [0, -r * 1.02, 0, 2.1],
    [r * 0.82, -r * 0.68, r * 0.44, 4.2],
  ];
  for (let h = 0; h < 3; h++) {
    const [tx, ty, bx, phaseOff] = neckSpecs[h];
    const hx = tx + Math.sin(time * 6.5 + e.animSeed + phaseOff) * 3.0;
    const hy = ty + Math.cos(time * 7.8 + e.animSeed + phaseOff) * 2.6;
    const ctrlX = (bx + hx) * 0.5 + Math.cos(time * 8 + phaseOff) * 4.2;
    const ctrlY = (r * 0.12 + hy) * 0.5;
    drawInkLimb(ctx, bx, r * 0.12, ctrlX, ctrlY, hx, hy, 4.0, flash ? '#ffffff' : headColors[h], 3.4);

    const hr = posR(h === 1 ? r * 0.48 : r * 0.42);
    ctx.fillStyle = flash ? '#ffffff' : headColors[h];
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const bigE = posR(hr * 0.42);
    const smallE = posR(hr * 0.27);
    if (h % 2 === 0) {
      drawGooglyEye(ctx, hx - hr * 0.35, hy - hr * 0.16, bigE, bigE, lx, ly);
      drawGooglyEye(ctx, hx + hr * 0.36, hy - hr * 0.22, smallE, smallE, lx, ly);
    } else {
      drawGooglyEye(ctx, hx - hr * 0.36, hy - hr * 0.22, smallE, smallE, lx, ly);
      drawGooglyEye(ctx, hx + hr * 0.35, hy - hr * 0.16, bigE, bigE, lx, ly);
    }

    if (isSpewing) {
      drawVomitMouth(ctx, hx, hy + hr * 0.42, 0.72, time, true);
    } else if (!flash) {
      const droolHue = (time * 260 + h * 115 + e.id * 29) % 360;
      const droolLen = posR(3.0 + Math.sin(time * 9 + h * 2) * 1.3);
      ctx.fillStyle = `hsl(${droolHue}, 95%, 60%)`;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(hx + (h - 1) * 1.2, hy + hr * 0.62 + droolLen * 0.35, 1.8, droolLen, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

function drawEnemyPoopGolem(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  w: number
): void {
  const r = posR(Math.max(12, e.radius));
  const poopCol = flash ? '#ffffff' : '#8c5327';
  const stomp = Math.sin(time * 8.5 + e.animSeed) * 3.0;
  const lx = Math.cos(e.facing) * 1.4;
  const ly = Math.sin(e.facing) * 1.2;

  if (!flash) {
    drawStinkWaves(ctx, 0, -r * 0.9, [-r * 0.52, 0, r * 0.52], r * 0.72, time, e.animSeed);
  }

  // Heavy stomping mud-boots!
  drawBoot(ctx, -r * 0.52, r * 0.92 + stomp * 0.45, posR(r * 0.36), posR(r * 0.22), flash ? '#ffffff' : '#573114', '#261306');
  drawBoot(ctx, r * 0.52, r * 0.92 - stomp * 0.45, posR(r * 0.36), posR(r * 0.22), flash ? '#ffffff' : '#573114', '#261306');

  // Giant articulated swinging mud-arms & fists!
  drawInkLimb(ctx, -r * 0.85, -r * 0.05, -r * 1.3, r * 0.08, -r * 1.18, r * 0.35 + stomp, 6.2, poopCol, 2.8);
  drawInkLimb(ctx, r * 0.85, -r * 0.05, r * 1.3, r * 0.08, r * 1.18, r * 0.35 - stomp, 6.2, poopCol, 2.8);
  ctx.fillStyle = poopCol;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(-r * 1.18, r * 0.38 + stomp, posR(r * 0.32), 0, Math.PI * 2);
  ctx.arc(r * 1.18, r * 0.38 - stomp, posR(r * 0.32), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Towering muscular 3-tier poop-ogre torso!
  ctx.fillStyle = poopCol;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(w, r * 0.42, posR(r * 1.08), posR(r * 0.5), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(w * 0.6, -r * 0.08, posR(r * 0.92), posR(r * 0.46), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-r * 0.56, -r * 0.36);
  ctx.quadraticCurveTo(-r * 0.42, -r * 0.96, r * 0.15, -r * 1.16);
  ctx.quadraticCurveTo(r * 0.34, -r * 0.72, r * 0.58, -r * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Caramel muscle highlights
    ctx.fillStyle = '#c4814b';
    ctx.beginPath();
    ctx.ellipse(-r * 0.42, r * 0.3, posR(r * 0.28), posR(r * 0.12), -0.1, 0, Math.PI * 2);
    ctx.ellipse(-r * 0.3, -r * 0.2, posR(r * 0.22), posR(r * 0.1), -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Glowing yellow angry eyes + jagged V-brows + roaring mouth!
    for (const sx of [-r * 0.34, r * 0.34]) {
      ctx.fillStyle = '#ffe03d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(sx, -r * 0.08, posR(r * 0.21), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(sx + lx, -r * 0.08 + ly, posR(r * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.64, -r * 0.38);
    ctx.lineTo(-r * 0.12, -r * 0.2);
    ctx.moveTo(r * 0.64, -r * 0.38);
    ctx.lineTo(r * 0.12, -r * 0.2);
    ctx.stroke();

    ctx.fillStyle = '#291408';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, r * 0.42);
    ctx.lineTo(-r * 0.2, r * 0.26);
    ctx.lineTo(0, r * 0.38);
    ctx.lineTo(r * 0.2, r * 0.26);
    ctx.lineTo(r * 0.42, r * 0.42);
    ctx.quadraticCurveTo(0, r * 0.56, -r * 0.42, r * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 3 Buzzing orbiting cartoon flies!
  drawBuzzingFlies(ctx, 0, -r * 0.96, r * 0.96, r * 0.36, 3, time, e.animSeed);
}

function drawEnemyLsdEyeball(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  w: number
): void {
  const r = posR(Math.max(10, e.radius));
  const hover = Math.sin(time * 5.4 + e.animSeed) * 2.8;
  const backAng = e.facing + Math.PI;
  const perpX = -Math.sin(backAng);
  const perpY = Math.cos(backAng);
  const baseHue = (time * 420 + e.animSeed * 45) % 360;

  ctx.save();
  ctx.translate(0, hover);

  // Trailing veined cosmic spinal-cord torso + pulsing neon rib-frills!
  const spineSway = Math.sin(time * 8 + e.animSeed) * 4.5;
  drawInkLimb(ctx, 0, r * 0.45, spineSway * 0.6, r * 1.0, -spineSway, r * 1.62, 4.4, flash ? '#ffffff' : '#ff5299', 2.6);
  if (!flash) {
    for (let rib = 0; rib < 3; rib++) {
      const ry = r * 0.72 + rib * 4.6;
      const rw = 8.5 - rib * 1.8;
      ctx.strokeStyle = `hsl(${(baseHue + rib * 90) % 360}, 96%, 62%)`;
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-rw + spineSway * 0.2, ry);
      ctx.quadraticCurveTo(0, ry - 2.2, rw + spineSway * 0.2, ry);
      ctx.stroke();
    }
  }

  // 2 Grasping skeletal astral hands hovering on either side!
  for (const side of [-1, 1]) {
    const hx = side * (r * 1.18);
    const hy = r * 0.25 + Math.sin(time * 7 + side * 2 + e.animSeed) * 3.0;
    drawInkLimb(ctx, side * (r * 0.65), r * 0.35, side * (r * 1.05), r * 0.48, hx, hy, 2.8, flash ? '#ffffff' : '#e8f7ff', 2.0);
    // Astral skeletal claw fingers
    ctx.strokeStyle = flash ? '#ffffff' : '#3ad7f2';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + side * 4.5, hy - 2.5);
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + side * 5.0, hy + 1.0);
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + side * 3.5, hy + 4.0);
    ctx.stroke();
  }

  // 4 Twitching optic-nerve tendrils trailing behind!
  for (let t = 0; t < 4; t++) {
    const off = (t - 1.5) * (r * 0.32);
    const sway = Math.sin(time * 12 + t * 1.6 + e.animSeed) * 5.5;
    const sx = Math.cos(backAng) * (r * 0.5) + perpX * off;
    const sy = Math.sin(backAng) * (r * 0.5) + perpY * off;
    const mx = Math.cos(backAng) * (r * 1.15) + perpX * (off + sway * 0.6);
    const my = Math.sin(backAng) * (r * 1.15) + perpY * (off + sway * 0.6);
    const ex = Math.cos(backAng) * (r * 1.7) + perpX * (off - sway * 0.7);
    const ey = Math.sin(backAng) * (r * 1.7) + perpY * (off - sway * 0.7);
    drawInkLimb(ctx, sx, sy, mx, my, ex, ey, 2.2, flash ? '#ffffff' : t % 2 === 0 ? '#ff5299' : '#c46bff', 2.2);
  }

  // Giant floating bloodshot eyeball head!
  ctx.fillStyle = flash ? '#ffffff' : '#fffaf0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(w * 0.4, -r * 0.14, posR(r * 0.94), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Crimson bloodshot veins
    ctx.strokeStyle = '#ef3f51';
    ctx.lineWidth = 1.4;
    for (let v = 0; v < 6; v++) {
      const va = (v * Math.PI * 2) / 6 + 0.3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(va) * (r * 0.9), -r * 0.14 + Math.sin(va) * (r * 0.9));
      ctx.lineTo(Math.cos(va + 0.14) * (r * 0.64), -r * 0.14 + Math.sin(va + 0.14) * (r * 0.64));
      ctx.stroke();
    }

    // Rapidly cycling psychedelic rainbow concentric iris!
    const ix = Math.cos(e.facing) * (r * 0.26);
    const iy = -r * 0.14 + Math.sin(e.facing) * (r * 0.26);
    const irisR = posR(r * 0.54);
    ctx.fillStyle = `hsl(${baseHue}, 96%, 56%)`;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = `hsl(${(baseHue + 120) % 360}, 96%, 60%)`;
    ctx.beginPath();
    ctx.arc(ix, iy, posR(irisR * 0.7), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `hsl(${(baseHue + 240) % 360}, 96%, 62%)`;
    ctx.beginPath();
    ctx.arc(ix, iy, posR(irisR * 0.44), 0, Math.PI * 2);
    ctx.fill();

    // Dilating black pupil + catchlight!
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(ix, iy, posR(irisR * (0.24 + Math.sin(time * 10) * 0.06)), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ix - irisR * 0.32, iy - irisR * 0.32, posR(irisR * 0.2), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawEnemySarcasmBot(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(10, e.radius));
  const tap = Math.max(0, Math.sin(time * 12 + e.animSeed)) * 2.8;
  const pointBob = Math.sin(time * 9 + e.animSeed) * 2.4;

  // Tapping retro sneakers & articulated robot legs!
  drawInkLimb(ctx, -4.5, r * 0.45, -6, r * 0.85, -6, r * 1.12 - tap, 3.0, '#4f5e66', 2.0);
  drawInkLimb(ctx, 4.5, r * 0.45, 6, r * 0.85, 6, r * 1.12, 3.0, '#4f5e66', 2.0);
  drawBoot(ctx, -6.8, r * 1.18 - tap, 4.6, 2.5, flash ? '#ffffff' : '#ff2e63', '#ffffff');
  drawBoot(ctx, 6.8, r * 1.18, 4.6, 2.5, flash ? '#ffffff' : '#ff2e63', '#ffffff');

  // Full articulated dapper retro-suit torso (jacket, white shirt, smug red tie)!
  ctx.fillStyle = flash ? '#ffffff' : '#2d3b45';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-9, 1, 18, 12, 3.5);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = '#f6f3e3';
    ctx.beginPath();
    ctx.moveTo(-4, 1);
    ctx.lineTo(0, 8);
    ctx.lineTo(4, 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff2e63';
    ctx.beginPath();
    ctx.moveTo(-1.4, 2);
    ctx.lineTo(1.4, 2);
    ctx.lineTo(2.0, 9.5);
    ctx.lineTo(0, 11.5);
    ctx.lineTo(-2.0, 9.5);
    ctx.closePath();
    ctx.fill();
  }

  // Smug robot arms: left hand sassy on hip, right arm pointing mockingly!
  drawInkLimb(ctx, -9, 3, -15, 6, -9, 10, 2.8, '#8598a3', 2.0);
  drawInkLimb(ctx, 9, 3, 15, 3, 19, -1 + pointBob, 2.8, '#8598a3', 2.0);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(19.5, -1 + pointBob, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bent crooked LED antenna on top of CRT head!
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.92);
  ctx.lineTo(-4, -r * 1.32);
  ctx.lineTo(5, -r * 1.54);
  ctx.stroke();
  ctx.fillStyle = Math.floor(time * 6 + e.id) % 2 === 0 ? '#ff4757' : '#3ad7f2';
  ctx.beginPath();
  ctx.arc(5, -r * 1.54, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Chunky Retro CRT Monitor Head!
  ctx.fillStyle = flash ? '#ffffff' : fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-r * 0.96 + w * 0.4, -r * 0.98, r * 1.92, r * 1.18, 4.5);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Dark CRT phosphor glass screen
    const sx = -r * 0.78;
    const sy = -r * 0.82;
    const sw = r * 1.3;
    const sh = r * 0.86;
    ctx.fillStyle = '#102429';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sh, 2);
    ctx.fill();
    ctx.stroke();

    // Side tuning knobs
    ctx.fillStyle = '#ef3f51';
    ctx.beginPath();
    ctx.arc(r * 0.72, -r * 0.58, 1.5, 0, Math.PI * 2);
    ctx.arc(r * 0.72, -r * 0.22, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Scanlines
    const scanOff = (time * 14) % 3;
    ctx.fillStyle = 'rgba(58, 215, 242, 0.16)';
    for (let y = sy + 1 + scanOff; y < sy + sh - 1; y += 3) {
      ctx.fillRect(sx + 1, y, sw - 2, 1);
    }

    // Scrolling pixel face: "-_-" / ">_<" / "LOL"
    const faceMode = e.telegraphTimer > 0 ? 1 : Math.floor(time * 0.75 + e.animSeed) % 3;
    const cxS = sx + sw * 0.5 + Math.sin(time * 3.1 + e.animSeed) * 1.2;
    const cyS = sy + sh * 0.52;
    if (faceMode === 2) {
      ctx.fillStyle = '#ff47d1';
      ctx.font = '800 7.5px "Chakra Petch", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LOL', cxS, cyS);
    } else {
      ctx.strokeStyle = faceMode === 1 ? '#ffe03d' : '#73ffba';
      ctx.lineWidth = 1.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (faceMode === 1) {
        ctx.moveTo(cxS - 5.5, cyS - 2.2);
        ctx.lineTo(cxS - 2.2, cyS);
        ctx.lineTo(cxS - 5.5, cyS + 2.2);
        ctx.moveTo(cxS + 5.5, cyS - 2.2);
        ctx.lineTo(cxS + 2.2, cyS);
        ctx.lineTo(cxS + 5.5, cyS + 2.2);
        ctx.moveTo(cxS - 2, cyS + 3.4);
        ctx.lineTo(cxS + 2, cyS + 3.4);
      } else {
        ctx.moveTo(cxS - 5.5, cyS - 0.5);
        ctx.lineTo(cxS - 2, cyS - 0.5);
        ctx.moveTo(cxS + 2, cyS - 0.5);
        ctx.lineTo(cxS + 5.5, cyS - 0.5);
        ctx.moveTo(cxS - 2.4, cyS + 3.0);
        ctx.lineTo(cxS + 2.4, cyS + 3.0);
      }
      ctx.stroke();
    }
  }
}

// === ALL 7 TOWERING ELDEN-RING BOSS BODIES ===

function drawBossGlibber(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number,
  accent: string
): void {
  const r = posR(Math.max(16, e.radius));
  const isHalf = e.kind === 'boss_glibber_half';
  const stomp = Math.sin(time * (isHalf ? 11 : 7) + e.animSeed) * (isHalf ? 3.5 : 4.5);
  const slamRaise = e.telegraphTimer > 0 ? -r * 0.45 : 0;
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);

  // Flowing tattered royal purple cape billowing behind shoulders!
  const capeWave = Math.sin(time * 5.2 + e.animSeed) * 4.5;
  ctx.fillStyle = flash ? '#ffffff' : '#581a8a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-r * 0.85, -r * 0.45);
  ctx.quadraticCurveTo(-r * 1.42, r * 0.15 + capeWave * 0.4, -r * 1.32, r * 0.96);
  ctx.lineTo(-r * 0.72, r * 0.78);
  ctx.lineTo(0, r * 1.05 + capeWave * 0.3);
  ctx.lineTo(r * 0.72, r * 0.78);
  ctx.lineTo(r * 1.32, r * 0.96);
  ctx.quadraticCurveTo(r * 1.42, r * 0.15 - capeWave * 0.4, r * 0.85, -r * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Stomping massive slime-feet oozing on the floor!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(-r * 0.56, r * 0.86 + stomp * 0.4, posR(r * 0.36), posR(r * 0.24), 0, 0, Math.PI * 2);
  ctx.ellipse(r * 0.56, r * 0.86 - stomp * 0.4, posR(r * 0.36), posR(r * 0.24), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 2 Massive slamming articulated goo-arms & cartoon fists!
  const fY = r * 0.22 + slamRaise;
  drawInkLimb(ctx, -r * 0.9, -r * 0.1, -r * 1.35, fY * 0.5, -r * 1.28, fY + stomp * 0.5, r * 0.3, fill, 3.2);
  drawInkLimb(ctx, r * 0.9, -r * 0.1, r * 1.35, fY * 0.5, r * 1.28, fY - stomp * 0.5, r * 0.3, fill, 3.2);
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(-r * 1.28, fY + stomp * 0.5, posR(r * 0.32), 0, Math.PI * 2);
  ctx.arc(r * 1.28, fY - stomp * 0.5, posR(r * 0.32), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Massive regal translucent Slime-Monarch torso!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.moveTo(-r * 1.05 + w, r * 0.55);
  ctx.quadraticCurveTo(-r * 1.15 + w, -r * 0.98, w, -r * 0.98);
  ctx.quadraticCurveTo(r * 1.15 + w, -r * 0.98, r * 1.05 + w, r * 0.55);
  ctx.quadraticCurveTo(0, r * 0.94, -r * 1.05 + w, r * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Visible floating skeleton ribcage & broadsword inside translucent slime!
    const fBob = Math.sin(time * 3.2 + e.animSeed) * 2.2;
    ctx.save();
    ctx.globalAlpha = 0.62;
    // Floating skeleton ribcage on left belly
    ctx.strokeStyle = '#f2ebd4';
    ctx.lineWidth = Math.max(1.8, r * 0.085);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.36, -r * 0.04 + fBob);
    ctx.lineTo(-r * 0.36, r * 0.52 + fBob);
    for (const ry of [0.06, 0.24, 0.42]) {
      ctx.moveTo(-r * 0.62, r * ry + fBob);
      ctx.lineTo(-r * 0.1, r * ry + fBob);
    }
    ctx.stroke();

    // Floating gleaming broadsword suspended on right belly!
    ctx.save();
    ctx.translate(r * 0.36, r * 0.26 - fBob);
    ctx.rotate(0.45);
    ctx.fillStyle = '#d6eaf2';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-2.2, -r * 0.35);
    ctx.lineTo(0, -r * 0.52);
    ctx.lineTo(2.2, -r * 0.35);
    ctx.lineTo(2.2, r * 0.14);
    ctx.lineTo(-2.2, r * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe03d';
    ctx.fillRect(-5.5, r * 0.12, 11, 2.8);
    ctx.strokeRect(-5.5, r * 0.12, 11, 2.8);
    ctx.fillRect(-1.5, r * 0.22, 3, 5);
    ctx.restore();

    // Glossy lime slime highlights
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.ellipse(-r * 0.46, -r * 0.46, posR(r * 0.26), posR(r * 0.13), -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Giant asymmetrical furious monarch eyes + jagged royal grin!
  drawGooglyEye(ctx, -r * 0.36, -r * 0.24, posR(r * 0.28), posR(r * 0.29), lx, ly);
  drawGooglyEye(ctx, r * 0.36, -r * 0.28, posR(r * 0.22), posR(r * 0.23), lx, ly);
  if (!flash) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, -r * 0.56);
    ctx.lineTo(-r * 0.12, -r * 0.42);
    ctx.moveTo(r * 0.62, -r * 0.56);
    ctx.lineTo(r * 0.12, -r * 0.42);
    ctx.stroke();

    ctx.fillStyle = '#1b0912';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-r * 0.48, r * 0.12);
    ctx.quadraticCurveTo(0, r * 0.56, r * 0.48, r * 0.12);
    ctx.quadraticCurveTo(0, r * 0.28, -r * 0.48, r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-r * 0.32, r * 0.18, r * 0.16, r * 0.14);
    ctx.fillRect(r * 0.14, r * 0.18, r * 0.16, r * 0.14);
  }

  // Crooked Jeweled Gold Crown!
  drawGoldCrown(
    ctx,
    r * 0.06,
    -r * 1.06 + Math.sin(time * 6) * 1.5,
    isHalf ? 0.72 : 1.02,
    isHalf ? -0.22 : 0.14,
    flash,
    '#ff2e63'
  );
}

function drawBossKraken(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(20, e.radius));
  const tentCol = flash ? '#ffffff' : '#268a7d';
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);

  // 6 Thick suction-cupped articulated tentacles!
  // Lower 2 tentacles striding underneath
  for (const side of [-1, 1]) {
    const sw = Math.sin(time * 6 + side * 2 + e.animSeed) * 6;
    drawInkLimb(ctx, side * 10, r * 0.35, side * 18 + sw * 0.5, r * 0.9, side * 24 + sw, r * 1.24, 6.8, tentCol, 3.2);
  }

  // Mid 2 tentacles wielding GLOWING ORANGE ACID BEAKERS!
  for (const side of [-1, 1]) {
    const wave = Math.sin(time * 5.2 + side * 1.4 + e.animSeed) * 5;
    const tx = side * (r * 1.38);
    const ty = r * 0.18 + wave;
    drawInkLimb(ctx, side * 14, 4, side * (r * 1.05), r * 0.3 + wave * 0.5, tx, ty, 6.4, tentCol, 3.0);
    // Suction cup pips
    if (!flash) {
      ctx.fillStyle = '#f5a8be';
      ctx.beginPath();
      ctx.arc(side * (r * 0.95), r * 0.28 + wave * 0.4, 2.2, 0, Math.PI * 2);
      ctx.arc(side * (r * 1.18), r * 0.24 + wave * 0.7, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glowing orange acid beaker held in tentacle tip!
    ctx.save();
    ctx.translate(tx + side * 2, ty - 5);
    ctx.rotate(side * 0.24);
    ctx.fillStyle = flash ? '#ffffff' : '#d6fbff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-2.5, -7);
    ctx.lineTo(2.5, -7);
    ctx.lineTo(6.5, 5);
    ctx.lineTo(-6.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!flash) {
      ctx.fillStyle = '#ff7e29';
      ctx.beginPath();
      ctx.moveTo(-5, 4);
      ctx.lineTo(-3.2, -1);
      ctx.lineTo(3.2, -1);
      ctx.lineTo(5, 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Upper 2 tentacles wielding CRACKLING RED LASER-WANDS!
  for (const side of [-1, 1]) {
    const wave = Math.cos(time * 6.0 + side + e.animSeed) * 4.5;
    const tx = side * (r * 1.32);
    const ty = -r * 0.48 + wave;
    drawInkLimb(ctx, side * 13, -5, side * (r * 1.05), -r * 0.25, tx, ty, 6.0, tentCol, 3.0);
    // Crackling Red Laser-Wand!
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(side * -0.55);
    ctx.fillStyle = flash ? '#ffffff' : '#3a4a52';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.roundRect(-2.5, -13, 5, 16, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff2e63';
    ctx.beginPath();
    ctx.arc(0, -14.5, posR(3.6 + Math.sin(time * 18 + side) * 0.8), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Towering Soaked Tattered Lab-Coat Torso!
  ctx.fillStyle = flash ? '#ffffff' : '#d5e6e0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-16, -6);
  ctx.lineTo(16, -6);
  ctx.lineTo(20, r * 0.86);
  ctx.lineTo(10, r * 0.68);
  ctx.lineTo(0, r * 0.92);
  ctx.lineTo(-10, r * 0.68);
  ctx.lineTo(-20, r * 0.86);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Soaked dark-teal undershirt & belt with bubbling vials
    ctx.fillStyle = '#1c5e56';
    ctx.fillRect(-6, -5, 12, r * 0.72);
    ctx.fillStyle = '#33424a';
    ctx.fillRect(-16, r * 0.25, 32, 4.5);
    ctx.strokeRect(-16, r * 0.25, 32, 4.5);
    ctx.fillStyle = '#ff8a33';
    ctx.fillRect(-10, r * 0.22, 4, 7);
    ctx.fillStyle = '#88f026';
    ctx.fillRect(6, r * 0.22, 4, 7);
  }

  // Bulbous Kraken Head!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, -r * 0.52, posR(r * 0.74), posR(r * 0.64), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Furious glowing eyes + angry cephalopod brow!
  drawGooglyEye(ctx, -8.5, -r * 0.56, 5.6, 5.8, lx, ly, '#ffe052');
  drawGooglyEye(ctx, 8.5, -r * 0.56, 5.6, 5.8, lx, ly, '#ffe052');
  if (!flash) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(-15, -r * 0.84);
    ctx.lineTo(-3, -r * 0.66);
    ctx.moveTo(15, -r * 0.84);
    ctx.lineTo(3, -r * 0.66);
    ctx.stroke();
  }

  // Cracked Glass Diving Dome (intact in Phase 1, SHATTERED jagged collar in Phase 2+!)
  ctx.save();
  if (e.phase <= 1) {
    ctx.fillStyle = 'rgba(155, 240, 255, 0.22)';
    ctx.strokeStyle = 'rgba(205, 248, 255, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -r * 0.52, posR(r * 0.86), Math.PI * 0.88, Math.PI * 2.12);
    ctx.fill();
    ctx.stroke();
    // Glass crack lines
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(11, -r * 1.15);
    ctx.lineTo(4, -r * 0.86);
    ctx.lineTo(9, -r * 0.66);
    ctx.stroke();
  } else {
    // Phase 2+: SHATTERED jagged glass shards around brass collar!
    ctx.fillStyle = 'rgba(185, 245, 255, 0.72)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-18, -8);
    ctx.lineTo(-22, -18);
    ctx.lineTo(-13, -12);
    ctx.moveTo(18, -8);
    ctx.lineTo(23, -19);
    ctx.lineTo(13, -12);
    ctx.fill();
    ctx.stroke();
  }
  // Brass diving collar bolts
  ctx.fillStyle = flash ? '#ffffff' : '#d9a432';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-18, -10, 36, 6, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBossCronenberg(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(22, e.radius));
  const tendCol = flash ? '#ffffff' : '#9c2d4a';
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);

  // 6 Writhing clawed muscle-tendrils with suction cups flailing radially!
  for (let i = 0; i < 6; i++) {
    const a = time * 1.2 + (i * Math.PI * 2) / 6;
    const sw = Math.sin(time * 5 + i * 2) * 8;
    const x1 = Math.cos(a) * (r * 0.65);
    const y1 = Math.sin(a) * (r * 0.65);
    const cx = Math.cos(a + 0.35) * (r * 1.05) + sw * 0.3;
    const cy = Math.sin(a + 0.35) * (r * 1.05);
    const x2 = Math.cos(a) * (r * 1.48);
    const y2 = Math.sin(a) * (r * 1.48);
    drawInkLimb(ctx, x1, y1, cx, cy, x2, y2, 7.2, tendCol, 3.2);
    if (!flash) {
      // Suction cups & bone claw tip
      ctx.fillStyle = '#f5a8be';
      ctx.beginPath();
      ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2e8cf';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x2, y2, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Eldritch Flesh-Colossus Torso!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, r * 0.14, posR(r * 1.02), posR(r * 0.96), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Exposed pulsing bone ribcage framing a GAPING TOOTHED BELLY-MAW!
    const chomp = Math.sin(time * 8 + e.animSeed) * 2.5;
    ctx.fillStyle = '#240710';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.44, posR(r * 0.62), posR(r * 0.32 + chomp * 0.35), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Jagged belly-maw teeth!
    ctx.fillStyle = '#fff5d6';
    for (let t = -3; t <= 3; t++) {
      const tx = t * (r * 0.16);
      ctx.beginPath();
      ctx.moveTo(tx - 2.6, r * 0.22);
      ctx.lineTo(tx, r * 0.39);
      ctx.lineTo(tx + 2.6, r * 0.22);
      ctx.closePath();
      ctx.fill();
    }

    // Exposed pulsing ivory ribs flanking chest
    ctx.strokeStyle = '#f2e8cf';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      for (const ry of [0.1, 0.32, 0.54]) {
        ctx.beginPath();
        ctx.moveTo(side * r * 0.94, r * ry);
        ctx.quadraticCurveTo(side * r * 0.72, r * (ry - 0.1), side * r * 0.54, r * (ry + 0.04));
        ctx.stroke();
      }
    }
  }

  // Towering Bloodshot Cosmic Cyclops Head!
  ctx.fillStyle = flash ? '#ffffff' : '#fffbe8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, -r * 0.34, posR(r * 0.58), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Bloodshot veins
    ctx.strokeStyle = '#ef3f51';
    ctx.lineWidth = 1.6;
    for (let v = 0; v < 6; v++) {
      const va = (v * Math.PI * 2) / 6 + 0.2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(va) * (r * 0.54), -r * 0.34 + Math.sin(va) * (r * 0.54));
      ctx.lineTo(Math.cos(va + 0.15) * (r * 0.34), -r * 0.34 + Math.sin(va + 0.15) * (r * 0.34));
      ctx.stroke();
    }
    const ix = lx * 5.2;
    const iy = -r * 0.34 + ly * 5.2;
    ctx.fillStyle = '#ef3f51';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(ix, iy, posR(r * 0.27), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe361';
    ctx.beginPath();
    ctx.arc(ix, iy, posR(r * 0.16), 0, Math.PI * 2);
    ctx.fill();
    drawStarPupil(ctx, ix, iy, posR(r * 0.12));
  }
}

function drawBossWormKing(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(18, e.radius));
  const backA = e.facing + Math.PI;
  const perpX = -Math.sin(backA);
  const perpY = Math.cos(backA);
  const lx = Math.cos(e.facing);
  const ly = Math.sin(e.facing);

  // Massive 5-segment armored Leviathan wyrm body trailing behind head!
  for (let s = 4; s >= 1; s--) {
    const sway = Math.sin(time * 7.5 + e.animSeed - s * 0.95) * (5 + s * 2.2);
    const sx = Math.cos(backA) * (s * r * 0.66) + perpX * sway;
    const sy = Math.sin(backA) * (s * r * 0.66) + perpY * sway;
    const sr = posR(r * (0.94 - s * 0.11));

    // Scuttling chitinous side spines/legs on every segment!
    for (const side of [-1, 1]) {
      const scut = Math.sin(time * 18 + s * 1.9 + side) * 3.5;
      drawInkLimb(
        ctx,
        sx + perpX * side * sr * 0.65,
        sy + perpY * side * sr * 0.65,
        sx + perpX * side * (sr + 5),
        sy + perpY * side * (sr + 5),
        sx + perpX * side * (sr + 10) + lx * scut,
        sy + perpY * side * (sr + 10) + ly * scut,
        3.2,
        flash ? '#ffffff' : '#571c2e',
        2.2
      );
    }

    // Armored body ring
    ctx.fillStyle = flash ? '#ffffff' : s % 2 === 0 ? '#8a2a44' : fill;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      // Dark chitin plate arc + glowing toxic-lime pustules!
      ctx.strokeStyle = '#3b111e';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(sx, sy, posR(sr * 0.72), backA - 0.8, backA + 0.8);
      ctx.stroke();

      ctx.fillStyle = '#b7ff4a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sx + perpX * sr * 0.35, sy + perpY * sr * 0.35, posR(3.6 - s * 0.3), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Towering Armored Leviathan Head!
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(w * 0.5, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Massive circular fang-maw!
  const mx = lx * (r * 0.38);
  const my = ly * (r * 0.38);
  const mawR = posR(r * 0.52);
  ctx.fillStyle = flash ? '#ffffff' : '#240810';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(mx, my, mawR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Multi-ring jagged ivory fangs + lime venom drops!
    ctx.fillStyle = '#fff5d6';
    for (let t = 0; t < 8; t++) {
      const ta = (t * Math.PI * 2) / 8 + time * 3.5;
      const fx = mx + Math.cos(ta) * (mawR * 0.86);
      const fy = my + Math.sin(ta) * (mawR * 0.86);
      const tx = mx + Math.cos(ta) * (mawR * 0.42);
      const ty = my + Math.sin(ta) * (mawR * 0.42);
      ctx.beginPath();
      ctx.moveTo(fx - Math.sin(ta) * 2.4, fy + Math.cos(ta) * 2.4);
      ctx.lineTo(tx, ty);
      ctx.lineTo(fx + Math.sin(ta) * 2.4, fy - Math.cos(ta) * 2.4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#b7ff4a';
    ctx.beginPath();
    ctx.arc(mx, my, posR(mawR * 0.24), 0, Math.PI * 2);
    ctx.fill();
  }

  // 4 Furious predator eyes flanking brow!
  drawGooglyEye(ctx, -r * 0.48, -r * 0.42, 4.4, 4.4, lx, ly, '#ffe03d');
  drawGooglyEye(ctx, r * 0.48, -r * 0.42, 4.4, 4.4, lx, ly, '#ffe03d');
  drawGooglyEye(ctx, -r * 0.24, -r * 0.66, 2.8, 2.8, lx, ly, '#b7ff4a');
  drawGooglyEye(ctx, r * 0.24, -r * 0.66, 2.8, 2.8, lx, ly, '#b7ff4a');
}

function drawBossMechWalker(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const r = posR(Math.max(22, e.radius));
  const isHydra = e.kind === 'boss_hydra';
  const stomp = Math.sin(time * 7.5 + e.animSeed) * 3.5;
  const flameH = 7 + Math.sin(time * 38 + e.animSeed) * 2.8;

  // Articulated Heavy Armored Walker Legs + Thruster Jets!
  const legCol = flash ? '#ffffff' : '#2f454d';
  for (const side of [-1, 1]) {
    const legOff = side === -1 ? stomp : -stomp;
    drawInkLimb(ctx, side * 12, r * 0.4, side * 18, r * 0.78, side * 16, r * 1.12 + legOff * 0.4, 7.0, legCol, 3.0);
    drawBoot(ctx, side * 16.5, r * 1.18 + legOff * 0.4, 7.2, 3.8, flash ? '#ffffff' : '#1f2e33', '#3ad7f2');
    if (!flash) {
      // Thruster flame beneath armored boot!
      ctx.fillStyle = '#3ad7f2';
      ctx.beginPath();
      ctx.moveTo(side * 16.5 - 3.5, r * 1.24 + legOff * 0.4);
      ctx.lineTo(side * 16.5, r * 1.24 + legOff * 0.4 + flameH);
      ctx.lineTo(side * 16.5 + 3.5, r * 1.24 + legOff * 0.4);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Twin Shoulder-Mounted Laser-Cannons tracking e.facing!
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * (r * 1.05), -r * 0.25);
    ctx.rotate(e.facing);
    ctx.fillStyle = flash ? '#ffffff' : '#3e565e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-8, -6, 22, 12, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = flash ? '#ffffff' : '#ff4757';
    ctx.beginPath();
    ctx.arc(13, 0, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Massive Riveted Steel Mech Torso!
  ctx.fillStyle = flash ? '#ffffff' : '#2d454a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.roundRect(-r * 0.98 + w * 0.4, -r * 0.62, r * 1.96, r * 1.28, 10);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Glowing pulsing red chest-reactor core!
    const coreR = posR(6.8 + Math.sin(time * 9) * 1.1);
    ctx.fillStyle = '#182429';
    ctx.beginPath();
    ctx.arc(0, r * 0.3, coreR + 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff4757';
    ctx.beginPath();
    ctx.arc(0, r * 0.3, coreR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe03d';
    ctx.beginPath();
    ctx.arc(0, r * 0.3, posR(coreR * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }

  // Domed Glass Cockpit with Tiny Stressed Bureaucrat Piloting Inside!
  ctx.fillStyle = flash ? '#ffffff' : '#122930';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, -r * 0.34, posR(r * 0.64), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Tiny stressed Gromflomite bureaucrat inside cockpit!
    ctx.fillStyle = fill;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -r * 0.36, 7.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tiny red tie & frantic bug eyes
    ctx.fillStyle = '#ef3f51';
    ctx.beginPath();
    ctx.moveTo(-2, -r * 0.36 + 6);
    ctx.lineTo(2, -r * 0.36 + 6);
    ctx.lineTo(0, -r * 0.36 + 13);
    ctx.closePath();
    ctx.fill();
    drawGooglyEye(ctx, -3.2, -r * 0.42, 2.8, 3.2, Math.cos(e.facing), Math.sin(e.facing), '#fff9df');
    drawGooglyEye(ctx, 3.2, -r * 0.42, 2.5, 2.9, Math.cos(e.facing), Math.sin(e.facing), '#fff9df');

    // Cockpit glass dome sheen
    ctx.fillStyle = 'rgba(130, 240, 255, 0.24)';
    ctx.beginPath();
    ctx.arc(0, -r * 0.34, posR(r * 0.62), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, -r * 0.34, posR(r * 0.48), Math.PI * 1.15, Math.PI * 1.55);
    ctx.stroke();
  }

  // Golden Galactic Bureau-Crown bolted on top!
  drawGoldCrown(ctx, 0, -r * 1.06, 0.95, 0, flash, isHydra ? '#3ad7f2' : '#ff4757');

  // Rotating Cyan Plasma Shield Arc for boss_hydra!
  if (isHydra && e.shieldAngle !== undefined) {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, posR(r + 8), e.shieldAngle - 0.85, e.shieldAngle + 0.85);
    ctx.stroke();
    ctx.strokeStyle = '#3ad7f2';
    ctx.lineWidth = 5.2;
    ctx.stroke();
    ctx.strokeStyle = '#e0fcff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, posR(r + 8), e.shieldAngle - 0.62, e.shieldAngle + 0.62);
    ctx.stroke();
    ctx.restore();
  }
}

function drawBossAndre(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  w: number
): void {
  // === ANDRE — GOTT DER PEPTIDE & ANABOLIKA · FSK 99 (PHOTO-ACCURATE BODYBUILDER GOD-BOSS!) ===
  const r = posR(Math.max(26, e.radius));
  const hover = Math.sin(time * 5.2) * 3.2;
  const p2 = e.phase >= 2;
  const p3 = e.phase >= 3;
  const hue = (time * 260) % 360;
  const pump = 1 + Math.sin(time * (p3 ? 14 : 7.5)) * (p3 ? 0.045 : 0.025);

  ctx.save();

  // 1. Pulsing Anabolic Orange-Crimson-Gold Aura behind ANDRE!
  const auraR = posR(r + (p3 ? 20 : p2 ? 15 : 10) + Math.sin(time * (p3 ? 18 : 10)) * 3.8);
  ctx.fillStyle = p3
    ? `hsla(${hue}, 96%, 58%, 0.28)`
    : p2
      ? 'rgba(255, 118, 36, 0.25)'
      : 'rgba(255, 46, 99, 0.22)';
  ctx.beginPath();
  ctx.arc(0, hover, auraR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p3 ? `hsl(${(hue + 40) % 360}, 96%, 62%)` : p2 ? '#ff6a1f' : '#ff2e63';
  ctx.lineWidth = p3 ? 3.4 : 2.5;
  ctx.beginPath();
  ctx.arc(0, hover, posR(auraR - 3), 0, Math.PI * 2);
  ctx.stroke();

  // Phase 2/3 Crackling Anabolic-Trenbolon Lightning Bolts!
  if (p2) {
    ctx.strokeStyle = p3 ? '#ffe03d' : '#ff6a1f';
    ctx.lineWidth = 2.5;
    const bolts = p3 ? 6 : 3;
    for (let b = 0; b < bolts; b++) {
      const ba = time * (p3 ? 6.8 : 4.2) + (b * Math.PI * 2) / bolts;
      const bx1 = Math.cos(ba) * (r - 2);
      const by1 = hover + Math.sin(ba) * (r - 2);
      const bmX = Math.cos(ba + 0.16) * (r + 13);
      const bmY = hover + Math.sin(ba + 0.16) * (r + 13);
      const bx2 = Math.cos(ba - 0.1) * (r + 22);
      const by2 = hover + Math.sin(ba - 0.1) * (r + 22);
      ctx.beginPath();
      ctx.moveTo(bx1, by1);
      ctx.lineTo(bmX, bmY);
      ctx.lineTo(bx2, by2);
      ctx.stroke();
    }
  }

  // 2. Orbiting Glowing Peptide Syringes & Anabolic TREN Vials!
  const orbitSpd = p3 ? 4.2 : p2 ? 3.1 : 2.1;
  for (let c = 0; c < 3; c++) {
    const oa = time * orbitSpd + (c * Math.PI * 2) / 3;
    const cx = Math.cos(oa) * (r + 21);
    const cy = hover + Math.sin(oa) * (r + 15);
    if (c < 2) {
      drawMiniSyringe(
        ctx,
        cx,
        cy,
        e.facing + (c === 0 ? 0.18 : -0.18),
        c === 0 ? '#ff5a1f' : p3 ? '#ffe03d' : '#7aff3d',
        0.92
      );
    } else if (!flash) {
      // Glowing Peptide Vial (BPC-157 / TREN-500)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(time * 6) * 0.25);
      ctx.fillStyle = '#e7f4ff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.roundRect(-5.5, -7, 11, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p3 ? '#ff2e63' : '#ff6a1f';
      ctx.fillRect(-4, -1, 8, 6.5);
      ctx.fillStyle = '#ffe03d';
      ctx.fillRect(-4.2, -9.5, 8.4, 3);
      ctx.strokeRect(-4.2, -9.5, 8.4, 3);
      ctx.restore();
    }
  }

  ctx.translate(0, hover);
  ctx.scale(pump, 2 - pump);

  // 3. BILLOWING CRIMSON-GOLD PEPTIDE-GOD CAPE behind his massive bare shoulders!
  const capeWave = Math.sin(time * 6.5) * 6;
  ctx.fillStyle = flash ? '#ffffff' : '#9c0c30';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.moveTo(-24, -4);
  ctx.quadraticCurveTo(-40, 14 + capeWave * 0.4, -35, 34 + capeWave * 0.5);
  ctx.quadraticCurveTo(-12, 26, 0, 36 - capeWave * 0.4);
  ctx.quadraticCurveTo(12, 26, 35, 34 - capeWave * 0.5);
  ctx.quadraticCurveTo(40, 14 - capeWave * 0.4, 24, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    ctx.strokeStyle = '#ffe03d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-31, 30 + capeWave * 0.4);
    ctx.quadraticCurveTo(0, 33, 31, 30 - capeWave * 0.4);
    ctx.stroke();
  }

  // 4. MUSCULAR LEGS + GOLD-TRIMMED HOVER BOOTS!
  const kick = Math.sin(time * 6.2) * 3.5;
  drawInkLimb(ctx, -8, 17, -13, 24, -12, 31 + kick * 0.5, 6.8, flash ? '#ffffff' : '#1b1026', 2.8);
  drawInkLimb(ctx, 8, 17, 13, 24, 12, 29 - kick * 0.5, 6.8, flash ? '#ffffff' : '#1b1026', 2.8);
  drawBoot(ctx, -12.5, 32 + kick * 0.5, 7.0, 3.6, flash ? '#ffffff' : '#ff2e63', '#ffe03d');
  drawBoot(ctx, 12.5, 30 - kick * 0.5, 7.0, 3.6, flash ? '#ffffff' : '#ff2e63', '#ffe03d');
  if (!flash) {
    const jet = 5.5 + Math.sin(time * 32) * 2;
    ctx.fillStyle = '#ff6a1f';
    ctx.beginPath();
    ctx.moveTo(-15, 35 + kick * 0.5);
    ctx.lineTo(-12.5, 35 + kick * 0.5 + jet);
    ctx.lineTo(-10, 35 + kick * 0.5);
    ctx.moveTo(10, 33 - kick * 0.5);
    ctx.lineTo(12.5, 33 - kick * 0.5 + jet);
    ctx.lineTo(15, 33 - kick * 0.5);
    ctx.fill();
  }

  // 5. MASSIVE SHIRTLESS JACKED BODYBUILDER TORSO WITH CHEST TATTOOS & HAIR (from Andre's photo!)
  const skin = flash ? '#ffffff' : '#e2aa86';
  const skinShade = '#b87a58';
  ctx.fillStyle = skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.moveTo(-27, -2);
  ctx.quadraticCurveTo(-24, -10, -11, -11);
  ctx.lineTo(11, -11);
  ctx.quadraticCurveTo(24, -10, 27, -2);
  ctx.lineTo(17, 19);
  ctx.lineTo(-17, 19);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Bulging Pec Contours & Ripped 6-Pack Abs!
    ctx.strokeStyle = skinShade;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-20, 4);
    ctx.quadraticCurveTo(-10, 9.5, -1.5, 5.5);
    ctx.moveTo(20, 4);
    ctx.quadraticCurveTo(10, 9.5, 1.5, 5.5);
    ctx.moveTo(0, 5.5);
    ctx.lineTo(0, 15.5);
    ctx.moveTo(-8, 11.5);
    ctx.lineTo(8, 11.5);
    ctx.stroke();

    // UNMISTAKABLE SYMMETRICAL DARK-GRAY CHEST TATTOOS curving across both pecs (like the photo!)
    ctx.strokeStyle = 'rgba(46, 48, 54, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    // Left pec swirling wing/scroll tattoo
    ctx.moveTo(-21, -2);
    ctx.quadraticCurveTo(-13, -6, -6, 1.5);
    ctx.quadraticCurveTo(-12, 6, -18, 2.5);
    // Right pec swirling wing/scroll tattoo
    ctx.moveTo(21, -2);
    ctx.quadraticCurveTo(13, -6, 6, 1.5);
    ctx.quadraticCurveTo(12, 6, 18, 2.5);
    ctx.stroke();

    // Subtle masculine chest hair strokes between the pecs!
    ctx.strokeStyle = 'rgba(56, 38, 28, 0.58)';
    ctx.lineWidth = 1.25;
    for (const [hx, hy] of [
      [-4, 1],
      [0, 2.5],
      [4, 1],
      [-2.5, 5.5],
      [2.5, 5.5],
      [0, 8.5],
    ]) {
      ctx.beginPath();
      ctx.moveTo(hx - 1.5, hy);
      ctx.quadraticCurveTo(hx, hy + 1.8, hx + 1.5, hy);
      ctx.stroke();
    }

    // Pulsing Anabolic Veins on Chest/Shoulders in Phase 2/3!
    if (p2) {
      ctx.strokeStyle = p3 ? '#ff2e63' : '#ff6a1f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-22, -4);
      ctx.lineTo(-17, 1);
      ctx.moveTo(22, -4);
      ctx.lineTo(17, 1);
      ctx.stroke();
    }

    // Gold Peptide-Champion Belt + Crimson Buckle!
    ctx.fillStyle = '#ffe03d';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.fillRect(-17, 15.2, 34, 4.4);
    ctx.strokeRect(-17, 15.2, 34, 4.4);
    ctx.fillStyle = '#ff2e63';
    ctx.beginPath();
    ctx.roundRect(-5.5, 14.5, 11, 5.8, 2);
    ctx.fill();
    ctx.stroke();
  }

  // 6. TWO GIGANTIC PUMPED BARE MUSCULAR ARMS (flexing / winding up his mighty [ZENSIERT]-Slam!)
  const armFlex = Math.sin(time * (p3 ? 12 : 6)) * 3.5;
  const slamPose = (e.slamSweepTimer ?? 0) > 0 || e.telegraphType === 'andre_slam' ? -8 : 0;
  drawInkLimb(ctx, -25, -1, -38, 3 + slamPose, -33, 13 + armFlex + slamPose, 9.6, skin, 3.0);
  drawInkLimb(ctx, 25, -1, 38, 3 + slamPose, 33, 13 - armFlex + slamPose, 9.6, skin, 3.0);
  for (const [fx, fy, side] of [
    [-33, 13 + armFlex + slamPose, -1],
    [33, 13 - armFlex + slamPose, 1],
  ] as const) {
    if (!flash) {
      // Glowing Anabolic Power Fist Aura + bicep vein
      ctx.fillStyle = p3 ? 'rgba(255,224,61,0.52)' : 'rgba(255,90,31,0.45)';
      ctx.beginPath();
      ctx.arc(fx, fy, posR(9.5 + Math.sin(time * 20) * 1.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 56, 42, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(side * 28, 1 + slamPose * 0.5);
      ctx.lineTo(side * 34, 6 + slamPose * 0.6);
      ctx.stroke();
    }
    ctx.fillStyle = skin;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(fx, fy, 6.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 7. ANDRE'S UNMISTAKABLE HEAD FROM THE PHOTO!
  // Short messy tousled salt-and-pepper / ash-brown hair (with wild tuft on top-right!)
  ctx.fillStyle = flash ? '#ffffff' : '#6f695f';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-18, -16);
  ctx.quadraticCurveTo(-20, -29, -11, -33);
  ctx.lineTo(-10, -37);
  ctx.lineTo(-4, -34);
  ctx.quadraticCurveTo(3, -36, 9, -34);
  ctx.lineTo(15, -40); // Iconic wild messy hair spike on top-right!
  ctx.lineTo(15.5, -32);
  ctx.quadraticCurveTo(21, -28, 18.5, -16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rugged broad face oval
  ctx.fillStyle = skin;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(w * 0.4, -14.5, 17.5, 16.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Tousled salt-and-pepper messy bangs & silver hair texture on forehead!
    ctx.fillStyle = '#736d62';
    ctx.beginPath();
    ctx.moveTo(-16.5, -21);
    ctx.quadraticCurveTo(-11, -32, 0, -31.5);
    ctx.quadraticCurveTo(12, -31.5, 16.5, -21);
    ctx.quadraticCurveTo(8, -26.5, 0, -26);
    ctx.quadraticCurveTo(-8, -26.5, -16.5, -21);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b9b3a7';
    ctx.lineWidth = 1.45;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -29.5);
    ctx.lineTo(-4, -27.2);
    ctx.moveTo(2, -31);
    ctx.lineTo(11, -28.5);
    ctx.moveTo(10, -33.5);
    ctx.lineTo(14.5, -38.5);
    ctx.stroke();

    // MASSIVE WILD BUSHY DARK FULL BEARD & MUSTACHE framing jaw & cheeks (signature photo feature!)
    ctx.fillStyle = '#261c17';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-17.5, -12.5);
    ctx.bezierCurveTo(-21, -2, -16, 8, -7, 10.5);
    ctx.quadraticCurveTo(0, 12.2, 7, 10.5);
    ctx.bezierCurveTo(16, 8, 21, -2, 17.5, -12.5);
    ctx.quadraticCurveTo(13, -7.5, 9, -8.5);
    ctx.quadraticCurveTo(0, -11, -9, -8.5);
    ctx.quadraticCurveTo(-13, -7.5, -17.5, -12.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle salt-and-pepper stray beard curls for rich rugged texture!
    ctx.strokeStyle = 'rgba(184, 178, 168, 0.52)';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(-11, 2.5);
    ctx.quadraticCurveTo(-8, 5.5, -6, 4);
    ctx.moveTo(6, 5.2);
    ctx.quadraticCurveTo(10, 6.5, 12, 3);
    ctx.moveTo(-3, 7.2);
    ctx.quadraticCurveTo(1, 9.2, 4, 7.4);
    ctx.stroke();

    // Thick Expressive Raised Dark Eyebrows!
    ctx.strokeStyle = '#241a15';
    ctx.lineWidth = 2.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-13.8, -22.5);
    ctx.quadraticCurveTo(-8.2, -25.2, -3.2, -22.8);
    ctx.moveTo(3.2, -22.8);
    ctx.quadraticCurveTo(8.2, -25.2, 13.8, -22.5);
    ctx.stroke();

    // HUGE WIDE-OPEN CRAZY PSYCHO-STARE EYES! (Blazing crimson-gold rims in Phase 2/3!)
    const lookX = Math.cos(e.facing) * 0.9;
    const lookY = Math.sin(e.facing) * 0.6;
    for (const ex of [-7.4, 7.4]) {
      ctx.fillStyle = p3 ? '#fff7c4' : '#ffffff';
      ctx.strokeStyle = p2 ? '#ff2e63' : INK;
      ctx.lineWidth = p2 ? 2.2 : 1.9;
      ctx.beginPath();
      ctx.ellipse(ex, -17.4, 4.9, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Intense staring dark iris & pinpoint crazy pupil!
      ctx.fillStyle = p3 ? '#ff2e63' : '#241b16';
      ctx.beginPath();
      ctx.arc(ex + lookX, -17.2 + lookY, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0a0808';
      ctx.beginPath();
      ctx.arc(ex + lookX, -17.2 + lookY, 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + lookX - 0.8, -18.2 + lookY, 0.75, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bared Gritting White Teeth framed by thick mustache!
    ctx.fillStyle = '#331214';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-8.2, -7.2, 16.4, 7.2, 3.2);
    ctx.fill();
    ctx.stroke();
    // Upper & lower clenched white teeth rows
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(-7.0, -6.4, 14.0, 2.7);
    ctx.fillRect(-6.6, -2.9, 13.2, 2.2);
    ctx.strokeStyle = '#9c8f86';
    ctx.lineWidth = 0.8;
    for (const tx of [-4.2, -1.5, 1.5, 4.2]) {
      ctx.beginPath();
      ctx.moveTo(tx, -6.4);
      ctx.lineTo(tx, -0.7);
      ctx.stroke();
    }

    // === ICONIC VERTICAL PEPTIDE / INSULIN SYRINGE HELD RIGHT IN HIS TEETH UP HIS NOSE! ===
    ctx.save();
    ctx.translate(0, -14.5);
    // Subtle glowing anabolic aura around the syringe in Phase 2/3!
    if (p2) {
      ctx.save();
      ctx.globalAlpha = clampAlpha(0.45 + Math.sin(time * 20) * 0.15);
      ctx.fillStyle = '#ff6a1f';
      ctx.beginPath();
      ctx.ellipse(0, 1, 5.5, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Bright ORANGE insulin cap gripped straight between his teeth!
    ctx.fillStyle = '#ff5a1f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.roundRect(-2.1, 4.6, 4.2, 6.8, 1.3);
    ctx.fill();
    ctx.stroke();
    // Clear graduated syringe barrel rising straight up his nose bridge!
    ctx.fillStyle = '#d4f5ff';
    ctx.beginPath();
    ctx.roundRect(-2.3, -5.8, 4.6, 10.8, 1.1);
    ctx.fill();
    ctx.stroke();
    // Black graduation ticks on clear barrel
    ctx.strokeStyle = '#2c3438';
    ctx.lineWidth = 0.9;
    for (const ty of [-3.5, -1.2, 1.1, 3.2]) {
      ctx.beginPath();
      ctx.moveTo(-1.8, ty);
      ctx.lineTo(0.4, ty);
      ctx.stroke();
    }
    // White horizontal T-shaped finger-flange wings right between his wide eyes!
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.55;
    ctx.beginPath();
    ctx.roundRect(-6.4, -7.2, 12.8, 3.0, 1.4);
    ctx.fill();
    ctx.stroke();
    // Vertical white plunger stem + round white thumb disc sticking up to his eyebrows!
    ctx.fillRect(-1.3, -13.6, 2.6, 6.6);
    ctx.strokeRect(-1.3, -13.6, 2.6, 6.6);
    ctx.beginPath();
    ctx.ellipse(0, -14.2, 3.2, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 8. Floating Crooked Jeweled Royal Gold Crown atop his messy salt-and-pepper hair!
  drawGoldCrown(
    ctx,
    2,
    -44 + Math.sin(time * 8) * 2.2,
    0.98,
    0.12 + Math.sin(time * 4) * 0.06,
    flash,
    '#ff5a1f'
  );

  ctx.restore();
}

function drawBossArmin(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  w: number
): void {
  const p2 = e.phase >= 2;
  const p3 = e.phase >= 3;
  const isPraising = e.telegraphType === 'praise_lord' || (e.praiseBeamTimer ?? 0) > 0;
  const hover = Math.sin(time * (p3 ? 5.2 : 3.4) + e.animSeed) * 3.4 - (isPraising ? 6.5 : 1.5);
  const hue = (time * (p3 ? 210 : 95)) % 360;

  ctx.save();
  ctx.translate(0, hover);

  // 1. Radiant Cosmic Peace-Mandala Halo & Heavenly Sunbeams behind Armin's peaked hood!
  if (!flash) {
    ctx.save();
    ctx.translate(0, -12);

    // Expanding golden-rainbow sunbeams during PRAISE THE LORD!! (and softly in Phase 2/3)
    const rayCount = isPraising ? 14 : p2 ? 10 : 8;
    const rayLen = isPraising ? 66 + Math.sin(time * 22) * 8 : p3 ? 50 : p2 ? 43 : 36;
    ctx.save();
    ctx.rotate(time * (isPraising ? 1.4 : p3 ? 0.9 : 0.45));
    for (let i = 0; i < rayCount; i++) {
      const a = (i / rayCount) * Math.PI * 2;
      const spread = isPraising ? 0.14 : 0.1;
      const rHue = (hue + i * (360 / rayCount)) % 360;
      ctx.globalAlpha = clampAlpha(isPraising ? 0.42 : p2 ? 0.24 : 0.14);
      ctx.fillStyle = i % 2 === 0 ? '#ffe03d' : `hsl(${rHue}, 95%, 64%)`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - spread) * rayLen, Math.sin(a - spread) * rayLen);
      ctx.lineTo(Math.cos(a + spread) * rayLen, Math.sin(a + spread) * rayLen);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Spinning Sacred Mandala Halo Ring
    const haloR = posR(isPraising ? 35 + Math.sin(time * 24) * 2.5 : 30 + Math.sin(time * 4) * 1.4);
    ctx.globalAlpha = clampAlpha(isPraising ? 0.92 : p2 ? 0.72 : 0.52);
    ctx.strokeStyle = isPraising ? '#ffe03d' : `hsl(${hue}, 94%, 66%)`;
    ctx.lineWidth = isPraising ? 3.2 : 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.stroke();

    // Inner dashed golden ring + tiny sacred peace-dots
    ctx.save();
    ctx.rotate(-time * (isPraising ? 1.8 : 0.7));
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#fff5b8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, posR(haloR - 5.5), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Floating incense smoke wisps rising serenely from behind his shoulders
    for (let s = 0; s < 4; s++) {
      const ph = (time * 0.55 + s * 0.25) % 1;
      const side = s % 2 === 0 ? -1 : 1;
      const sx = side * (25 + Math.sin(time * 3.5 + s * 2) * 5);
      const sy = 22 - ph * 48;
      ctx.globalAlpha = clampAlpha(Math.sin(ph * Math.PI) * 0.36);
      ctx.fillStyle = s % 2 === 0 ? '#d8b4ff' : '#ffe994';
      ctx.beginPath();
      ctx.arc(sx, sy, posR(3.5 + ph * 4.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Levitating Cross-Legged Hippie Sandals peeking beneath his draped blanket robe
  if (!flash) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#c99677';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(side * 12, 27.5, 6.2, 3.4, side * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Brown leather hippie sandal strap
      ctx.strokeStyle = '#6b452a';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(side * 8.5, 26.2);
      ctx.lineTo(side * 15, 28.4);
      ctx.stroke();
    }
  }

  // 3. Articulated Preacher Arms — raised straight up skyward (\o/) for PRAISE THE LORD!!
  const armSway = Math.sin(time * 4.2) * 2.6;
  const sleeveCol = flash ? '#ffffff' : '#e7e0ce';
  const handCol = flash ? '#ffffff' : '#c99677';
  const lHandX = isPraising ? -27 : -31;
  const lHandY = isPraising ? -31 + Math.sin(time * 24) * 2.2 : 1 + armSway;
  const rHandX = isPraising ? 27 : 31;
  const rHandY = isPraising ? -31 - Math.sin(time * 24) * 2.2 : -5 - armSway;
  const lElbowX = isPraising ? -34 : -33;
  const lElbowY = isPraising ? -9 : 11;
  const rElbowX = isPraising ? 34 : 33;
  const rElbowY = isPraising ? -9 : 7;

  drawInkLimb(ctx, -18, 8, lElbowX, lElbowY, lHandX, lHandY, 9.2, sleeveCol, 3.0);
  drawInkLimb(ctx, 18, 8, rElbowX, rElbowY, rHandX, rHandY, 9.2, sleeveCol, 3.0);

  // Preacher Hands + Glowing Golden Blessing / Praise-Orbs!
  for (const [hx, hy, side] of [
    [lHandX, lHandY, -1],
    [rHandX, rHandY, 1],
  ] as const) {
    if (!flash) {
      const orbR = posR(isPraising ? 11 + Math.sin(time * 26) * 2.2 : 6.2 + Math.sin(time * 7 + side) * 1.1);
      ctx.save();
      ctx.globalAlpha = clampAlpha(isPraising ? 0.65 : 0.34);
      ctx.fillStyle = isPraising ? '#ffe03d' : side < 0 ? '#ffe03d' : `hsl(${(hue + 140) % 360}, 95%, 65%)`;
      ctx.beginPath();
      ctx.arc(hx, hy - (isPraising ? 4 : 0), orbR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = handCol;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(hx, hy, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Open praise fingers (or mellow Peace-V sign when hovering normally!)
    if (!flash) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      if (isPraising) {
        for (const fa of [-0.55, -0.15, 0.25, 0.65]) {
          const ang = -Math.PI * 0.5 + fa * side;
          ctx.beginPath();
          ctx.moveTo(hx + Math.cos(ang) * 3.2, hy + Math.sin(ang) * 3.2);
          ctx.lineTo(hx + Math.cos(ang) * 8.2, hy + Math.sin(ang) * 8.2);
          ctx.stroke();
        }
      } else if (side > 0) {
        // Right hand throwing a chill Peace-V sign!
        ctx.beginPath();
        ctx.moveTo(hx - 1.5, hy - 3.5);
        ctx.lineTo(hx - 4.2, hy - 10.2);
        ctx.moveTo(hx + 1.5, hy - 3.5);
        ctx.lineTo(hx + 4.4, hy - 10.2);
        ctx.stroke();
      }
    }
  }

  // 4. Iconic Thick Draped Cream-White Woven Blanket Robe with Charcoal Diagonal Stripes!
  ctx.fillStyle = flash ? '#ffffff' : '#ede7d7';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.moveTo(-25, 4);
  ctx.quadraticCurveTo(-30, 17, -22, 26);
  ctx.quadraticCurveTo(0, 31, 22, 26);
  ctx.quadraticCurveTo(30, 17, 25, 4);
  ctx.quadraticCurveTo(0, -1, -25, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Clip stripes & blanket folds neatly inside the draped robe silhouette
    ctx.save();
    ctx.clip();

    // Soft woven blanket shading folds
    ctx.fillStyle = '#ddd4be';
    ctx.beginPath();
    ctx.moveTo(-28, 13);
    ctx.quadraticCurveTo(0, 22, 28, 11);
    ctx.lineTo(28, 32);
    ctx.lineTo(-28, 32);
    ctx.closePath();
    ctx.fill();

    // Signature dark charcoal woven geometric stripe bands sweeping diagonally across the chest!
    ctx.strokeStyle = '#333a3e';
    ctx.lineCap = 'round';
    // Main bold woven stripe band
    ctx.lineWidth = 3.4;
    ctx.setLineDash([4.2, 2.4]);
    ctx.beginPath();
    ctx.moveTo(-26, 22);
    ctx.quadraticCurveTo(-2, 16, 26, 6);
    ctx.stroke();
    // Companion thin parallel stripe
    ctx.lineWidth = 1.9;
    ctx.setLineDash([3.0, 2.2]);
    ctx.beginPath();
    ctx.moveTo(-24, 27.5);
    ctx.quadraticCurveTo(2, 22, 27, 12.5);
    ctx.stroke();
    // Subtle upper blanket fold line
    ctx.setLineDash([]);
    ctx.strokeStyle = '#b9ae94';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-24, 9.5);
    ctx.quadraticCurveTo(0, 15.5, 24, 8.5);
    ctx.stroke();
    ctx.restore();

    // Re-stroke crisp outer blanket outline
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-25, 4);
    ctx.quadraticCurveTo(-30, 17, -22, 26);
    ctx.quadraticCurveTo(0, 31, 22, 26);
    ctx.quadraticCurveTo(30, 17, 25, 4);
    ctx.stroke();
  }

  // 5. ICONIC TALL PEAKED CREAM-WHITE WOVEN HOOD (Signature silhouette from the photo!)
  ctx.fillStyle = flash ? '#ffffff' : '#f1ecdf';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.1;
  ctx.beginPath();
  ctx.moveTo(-24, 7);
  ctx.bezierCurveTo(-26, -12, -16, -32, -2 + w * 0.4, -43);
  ctx.bezierCurveTo(9, -43.5, 23, -24, 25, 7);
  ctx.quadraticCurveTo(0, 14, -24, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Soft inner-rim shading + signature dark charcoal woven stripe along viewer's right hood edge!
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ddd4be';
    ctx.beginPath();
    ctx.moveTo(-25, -44);
    ctx.lineTo(-10, -44);
    ctx.lineTo(-15, 14);
    ctx.lineTo(-25, 14);
    ctx.closePath();
    ctx.fill();

    // Iconic stitched dark charcoal stripe running down the right edge of the hood (just like the photo!)
    ctx.strokeStyle = '#333a3e';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([3.6, 2.0]);
    ctx.beginPath();
    ctx.moveTo(11, -34);
    ctx.quadraticCurveTo(21.5, -16, 21.5, 6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Re-stroke outer hood contour
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(-24, 7);
    ctx.bezierCurveTo(-26, -12, -16, -32, -2 + w * 0.4, -43);
    ctx.bezierCurveTo(9, -43.5, 23, -24, 25, 7);
    ctx.stroke();

    // Dark recessed interior of the peaked hood framing Armin's face & hair
    ctx.fillStyle = '#241e1c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-17.5, 4);
    ctx.bezierCurveTo(-19, -12, -11, -28, -1, -34);
    ctx.bezierCurveTo(9, -32, 18, -14, 17.5, 4);
    ctx.quadraticCurveTo(0, 10, -17.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 6. ARMIN'S UNMISTAKABLE FACE (Dark wavy hair, olive skin, heavy-lidded chill eyes, SILVER NOSE RING, dark horseshoe mustache & soul patch!)
  // Dark wavy hair tucked inside the hood along top & sides
  ctx.fillStyle = flash ? '#ffffff' : '#161313';
  ctx.beginPath();
  ctx.ellipse(0, -14, 15.8, 17.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm olive-tan oval face
  ctx.fillStyle = flash ? '#ffffff' : '#c99677';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.ellipse(0, -11.5, 13.2, 15.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Dark swept wavy bangs across the upper forehead & dark locks hugging left temple
    ctx.fillStyle = '#161313';
    ctx.beginPath();
    ctx.moveTo(-13.2, -16.5);
    ctx.quadraticCurveTo(-10, -27.5, 1.5, -27.5);
    ctx.quadraticCurveTo(11, -26.8, 13.2, -16.5);
    ctx.quadraticCurveTo(5, -22.8, -4.5, -22.0);
    ctx.quadraticCurveTo(-10.5, -21.2, -13.2, -16.5);
    ctx.closePath();
    ctx.fill();

    // Subtle soft cheek shading
    ctx.fillStyle = 'rgba(138, 86, 62, 0.24)';
    ctx.beginPath();
    ctx.ellipse(-9.4, -7.5, 3.0, 4.6, 0.15, 0, Math.PI * 2);
    ctx.ellipse(9.4, -7.5, 3.0, 4.6, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Soft jawline & chin beard stubble
    ctx.fillStyle = 'rgba(22, 18, 18, 0.42)';
    ctx.beginPath();
    ctx.moveTo(-11.2, -5.5);
    ctx.quadraticCurveTo(-10.5, 4.5, 0, 5.2);
    ctx.quadraticCurveTo(10.5, 4.5, 11.2, -5.5);
    ctx.quadraticCurveTo(6.5, 1.8, 0, 2.2);
    ctx.quadraticCurveTo(-6.5, 1.8, -11.2, -5.5);
    ctx.closePath();
    ctx.fill();

    // Glowing Third Eye on forehead in Phase 2/3 or PRAISE THE LORD!
    if (p2 || isPraising) {
      ctx.fillStyle = isPraising ? '#ffe03d' : `hsl(${(hue + 60) % 360}, 98%, 68%)`;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, -19.8, 3.4, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -19.8, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Thick Prominent Dark Eyebrows (clean skin gap above half-closed chill eyes!)
    ctx.strokeStyle = '#141111';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    const browLift = isPraising ? -1.4 : 0;
    ctx.beginPath();
    ctx.moveTo(-10.5, -16.2 + browLift);
    ctx.quadraticCurveTo(-6.4, -17.6 + browLift, -2.5, -16.3 + browLift);
    ctx.moveTo(2.5, -16.3 + browLift);
    ctx.quadraticCurveTo(6.4, -17.6 + browLift, 10.5, -16.2 + browLift);
    ctx.stroke();

    // Signature Heavy-Lidded / Half-Closed Chill Hippie Eyes! (Glowing gold-rainbow when Praising!)
    const lookX = Math.cos(e.facing) * 0.85;
    for (const ex of [-5.8, 5.8]) {
      // Eye sclera
      ctx.fillStyle = isPraising ? '#fff7b2' : '#f8f2ea';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.ellipse(ex, -11.9, 3.6, 2.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Iris & pupil
      ctx.fillStyle = isPraising ? '#ffaa00' : p3 ? `hsl(${hue}, 95%, 56%)` : '#261812';
      ctx.beginPath();
      ctx.arc(ex + lookX, -11.6, 1.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + lookX - 0.6, -12.1, 0.65, 0, Math.PI * 2);
      ctx.fill();

      // Heavy drooping upper eyelid covering top ~42% of the eye (signature spaced-out gaze!)
      ctx.fillStyle = '#c48f71';
      ctx.beginPath();
      ctx.ellipse(ex, -13.1, 3.7, 1.35, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(ex + 3.6, -12.2);
      ctx.lineTo(ex - 3.6, -12.2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#141111';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(ex - 3.6, -12.3);
      ctx.quadraticCurveTo(ex, -13.0, ex + 3.6, -12.3);
      ctx.stroke();
    }

    // Soft nose tip contour
    ctx.strokeStyle = '#996449';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-1.4, -7.8);
    ctx.quadraticCurveTo(0, -6.5, 1.8, -7.6);
    ctx.stroke();

    // UNMISTAKABLE SILVER LEFT-NOSTRIL NOSE RING (sleek hoop hugging viewer's right nostril!)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.15;
    ctx.beginPath();
    ctx.arc(3.0, -7.3, 1.65, -0.5, Math.PI * 1.15);
    ctx.stroke();
    ctx.strokeStyle = '#eef8ff';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(3.0, -7.3, 1.65, -0.5, Math.PI * 1.15);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(4.2, -6.6, 0.6, 0, Math.PI * 2);
    ctx.fill();

    // Slightly parted mellow lips (or wide chanting golden mouth during PRAISE THE LORD!!)
    if (isPraising) {
      ctx.fillStyle = '#fff1a6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, -1.8, 4.6, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#a6655a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.ellipse(0, -2.5, 3.6, 1.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#291513';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-2.5, -2.6);
      ctx.lineTo(2.5, -2.6);
      ctx.stroke();
    }

    // Thick Dark Drooping Horseshoe Mustache curving cleanly around the mouth!
    ctx.fillStyle = '#151212';
    ctx.beginPath();
    ctx.moveTo(-8.0, 0.8);
    ctx.quadraticCurveTo(-7.6, -5.8, 0, -5.6);
    ctx.quadraticCurveTo(7.6, -5.8, 8.0, 0.8);
    ctx.quadraticCurveTo(6.2, 1.5, 5.4, -0.6);
    ctx.quadraticCurveTo(4.0, -3.5, 0, -3.4);
    ctx.quadraticCurveTo(-4.0, -3.5, -5.4, -0.6);
    ctx.quadraticCurveTo(-6.2, 1.5, -8.0, 0.8);
    ctx.closePath();
    ctx.fill();

    // Distinct Dark Triangular Soul Patch right beneath lower lip!
    ctx.fillStyle = '#151212';
    ctx.beginPath();
    ctx.moveTo(-2.6, -0.4);
    ctx.lineTo(2.6, -0.4);
    ctx.lineTo(0, 3.2);
    ctx.closePath();
    ctx.fill();
  }

  // 7. Thick Overlapping Cream-White Blanket Collar Fold tucked right under Armin's chin (photo signature!)
  ctx.fillStyle = flash ? '#ffffff' : '#f4f0e4';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-24.5, 3.5);
  ctx.quadraticCurveTo(-9, 1.5, 0, 6.2);
  ctx.quadraticCurveTo(10, 10.5, 24.5, 3.5);
  ctx.quadraticCurveTo(19, 14.5, 0, 15.5);
  ctx.quadraticCurveTo(-19, 14.5, -24.5, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Subtle dark woven stripe highlight hugging the underside of the chin cowl fold
    ctx.strokeStyle = '#333a3e';
    ctx.lineWidth = 1.9;
    ctx.setLineDash([3.0, 2.0]);
    ctx.beginPath();
    ctx.moveTo(-16, 11.2);
    ctx.quadraticCurveTo(0, 13.8, 17, 10.6);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

export function drawArticulatedEnemy(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  flash: boolean,
  fill: string,
  w: number
): void {
  const def = ENEMY_DEFS[e.kind];
  const accent = def?.accentColor ?? '#ffe03d';

  ctx.save();
  switch (e.kind) {
    case 'lab_slime':
    case 'mini_slime':
      drawEnemySlime(ctx, e, time, flash, fill, w, accent);
      break;
    case 'acid_spitter':
      drawEnemyAcidSpitter(ctx, e, time, flash, fill, w);
      break;
    case 'beaker_lobber':
      drawEnemyBeakerLobber(ctx, e, time, flash, fill, w);
      break;
    case 'slime_hive':
      drawEnemySlimeHive(ctx, e, time, flash, w);
      break;
    case 'head_crab':
      drawEnemyHeadCrab(ctx, e, time, flash, fill, w);
      break;
    case 'flesh_turret':
      drawEnemyFleshTurret(ctx, e, time, flash, fill, w);
      break;
    case 'tentacle_worm':
      drawEnemyTentacleWorm(ctx, e, time, flash, fill, w);
      break;
    case 'flesh_charger':
      drawEnemyFleshCharger(ctx, e, time, flash, fill, w);
      break;
    case 'synapse_leech':
      drawEnemySynapseLeech(ctx, e, time, flash, fill, w);
      break;
    case 'spore_puff':
      drawEnemySporePuff(ctx, e, time, flash, fill, w);
      break;
    case 'bureaucrat_bug':
      drawEnemyBureaucratBug(ctx, e, time, flash, fill, w);
      break;
    case 'file_drone':
      drawEnemyFileDrone(ctx, e, time, flash, fill, w);
      break;
    case 'clone_vex':
      drawEnemyCloneVex(ctx, e, time, flash, fill, w);
      break;
    case 'shield_guard':
      drawEnemyShieldGuard(ctx, e, time, flash, fill, w);
      break;
    case 'shredder_bot':
      drawEnemyShredderBot(ctx, e, time, flash, fill, w);
      break;
    case 'boom_blob':
      drawEnemyBoomBlob(ctx, e, time, flash, fill, w);
      break;
    case 'puke_hydra':
      drawEnemyPukeHydra(ctx, e, time, flash, fill, w);
      break;
    case 'poop_golem':
      drawEnemyPoopGolem(ctx, e, time, flash, w);
      break;
    case 'lsd_eyeball':
      drawEnemyLsdEyeball(ctx, e, time, flash, w);
      break;
    case 'sarcasm_bot':
      drawEnemySarcasmBot(ctx, e, time, flash, fill, w);
      break;
    case 'boss_glibber':
    case 'boss_glibber_half':
      drawBossGlibber(ctx, e, time, flash, fill, w, accent);
      break;
    case 'boss_kraken':
      drawBossKraken(ctx, e, time, flash, fill, w);
      break;
    case 'boss_cronenberg':
      drawBossCronenberg(ctx, e, time, flash, fill, w);
      break;
    case 'boss_worm_king':
      drawBossWormKing(ctx, e, time, flash, fill, w);
      break;
    case 'boss_bureaucrat':
    case 'boss_hydra':
      drawBossMechWalker(ctx, e, time, flash, fill, w);
      break;
    case 'boss_armin':
      drawBossArmin(ctx, e, time, flash, w);
      break;
    case 'boss_andre':
      drawBossAndre(ctx, e, time, flash, w);
      break;
  }
  ctx.restore();
}

// ============================================================================
// 7. UNHINGED PSYCHEDELIC CARTOON SUBSTANCE GLYPHS (NO BORING CIRCLES!)
// ============================================================================
export function drawCrazySubstanceGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  iconKey: string,
  color: string,
  time: number,
  isCursed = false
): void {
  const seed = x * 0.13 + y * 0.07;
  const wobble = Math.sin(time * 4.6 + seed) * 0.085;
  const breath = 1 + Math.sin(time * 6.2 + seed) * 0.045;
  const hue = (time * 240 + seed * 35) % 360;

  ctx.save();
  ctx.translate(x, y);

  // Subtle ambient neon mist & rising sparkles behind substance!
  ctx.save();
  ctx.globalAlpha = clampAlpha(isCursed ? 0.3 : 0.22);
  ctx.fillStyle = isCursed ? '#c46bff' : color;
  ctx.beginPath();
  ctx.arc(0, 0, posR(14.5 + Math.sin(time * 5 + seed) * 1.6), 0, Math.PI * 2);
  ctx.fill();
  for (let v = 0; v < 3; v++) {
    const ph = (time * 0.85 + seed * 0.2 + v * 0.333) % 1;
    const vx = (v - 1) * 7.5 + Math.sin(time * 6 + v * 2.1 + seed) * 2.4;
    const vy = 8 - ph * 22;
    ctx.globalAlpha = clampAlpha(Math.sin(ph * Math.PI) * 0.85);
    ctx.fillStyle = isCursed
      ? v % 2 === 0
        ? '#ffe03d'
        : '#ff47d1'
      : v === 1
        ? '#ffffff'
        : color;
    ctx.beginPath();
    ctx.arc(vx, vy, posR(2.1 - ph * 0.9), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.rotate(wobble);
  ctx.scale(breath, breath);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (iconKey) {
    // === 12 BRAND-NEW UNHINGED PSYCHEDELIC SUBSTANCES ===
    case 'tab': {
      // Perforated neon-rainbow LSD-blotter square with melting 3rd eye & dripping acid corners!
      const s = 10.5;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(-s, -s, s * 2, s * 2, 2.2);
      ctx.clip();
      for (let b = 0; b < 5; b++) {
        ctx.fillStyle = `hsl(${(hue + b * 68) % 360}, 96%, 60%)`;
        ctx.beginPath();
        ctx.moveTo(-s * 1.6 + b * 8, -s * 1.4);
        ctx.lineTo(-s * 0.6 + b * 8, -s * 1.4);
        ctx.lineTo(-s * 1.8 + b * 8, s * 1.6);
        ctx.lineTo(-s * 2.8 + b * 8, s * 1.6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Perforated blotter border notches!
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-s, -s, s * 2, s * 2, 2.2);
      ctx.stroke();
      ctx.fillStyle = INK;
      for (const p of [-6, 0, 6]) {
        ctx.beginPath();
        ctx.arc(p, -s, 1.3, 0, Math.PI * 2);
        ctx.arc(p, s, 1.3, 0, Math.PI * 2);
        ctx.arc(-s, p, 1.3, 0, Math.PI * 2);
        ctx.arc(s, p, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dripping neon acid corners!
      const drip = Math.sin(time * 7 + seed) * 1.4;
      ctx.fillStyle = '#88f026';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(-7.5, s + 2.5 + drip * 0.5, 2.2, posR(3.6 + drip * 0.4), 0, 0, Math.PI * 2);
      ctx.ellipse(8.2, s + 1.8 - drip * 0.4, 1.8, posR(2.8 - drip * 0.3), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Melting cartoon 3rd Eye in center!
      ctx.fillStyle = '#fff9df';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-7.5, 0);
      ctx.quadraticCurveTo(0, -6.8, 7.5, 0);
      ctx.quadraticCurveTo(0, 6.8, -7.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff2e63';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      drawStarPupil(ctx, 0, 0, 1.6);
      break;
    }

    case 'shroom': {
      // Glowing magenta/cyan spotted alien mushroom with 2 crazy eyeballs on cap & floating spores!
      // Plump cream alien stalk
      ctx.fillStyle = '#f5ecd0';
      ctx.beginPath();
      ctx.moveTo(-4.8, 1);
      ctx.quadraticCurveTo(-6.2, 11, -3.5, 12.2);
      ctx.lineTo(3.5, 12.2);
      ctx.quadraticCurveTo(6.2, 11, 4.8, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Wavy neon-cyan mushroom cap!
      ctx.fillStyle = '#ff36c6';
      ctx.beginPath();
      ctx.moveTo(-13, 2);
      ctx.quadraticCurveTo(-13.5, -12, 0, -12.5);
      ctx.quadraticCurveTo(13.5, -12, 13, 2);
      ctx.quadraticCurveTo(0, 5.5, -13, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing cyan spots on cap
      ctx.fillStyle = '#3ad7f2';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-8.5, -3.5, 2.5, 0, Math.PI * 2);
      ctx.arc(8.5, -3, 2.3, 0, Math.PI * 2);
      ctx.arc(0, -9.2, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 2 Crazy asymmetrical eyeballs right on the cap!
      drawGooglyEye(ctx, -4.0, -3.8, 3.5, 3.6, Math.sin(time * 3), Math.cos(time * 2.5));
      drawGooglyEye(ctx, 4.2, -3.2, 2.5, 2.7, -Math.sin(time * 3), Math.cos(time * 2.5));

      // Floating glowing neon spores!
      for (let sp = 0; sp < 3; sp++) {
        const ph = (time * 1.2 + sp * 0.34 + seed) % 1;
        ctx.fillStyle = sp % 2 === 0 ? '#88f026' : '#ffe03d';
        ctx.beginPath();
        ctx.arc((sp - 1) * 9, -11 - ph * 6, posR(1.6 - ph * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'pill': {
      // Oversized split neon-pink/toxic-green capsule cracking open with lightning sparks & tiny grinning skull!
      ctx.save();
      ctx.rotate(-0.52);
      const splitGap = 1.8 + Math.sin(time * 9 + seed) * 0.7;

      // Left neon-pink capsule half
      ctx.fillStyle = '#ff36c6';
      ctx.beginPath();
      ctx.roundRect(-12.5 - splitGap * 0.5, -6.2, 12.2, 12.4, [6.2, 1, 1, 6.2]);
      ctx.fill();
      ctx.stroke();

      // Right toxic-green capsule half
      ctx.fillStyle = '#5ee838';
      ctx.beginPath();
      ctx.roundRect(0.3 + splitGap * 0.5, -6.2, 12.2, 12.4, [1, 6.2, 6.2, 1]);
      ctx.fill();
      ctx.stroke();

      // Comic gloss highlight
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(-6.5, -2.5, 3.2, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crackling golden lightning bolts erupting from split seam!
      ctx.strokeStyle = '#ffe03d';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(-2, -10.5);
      ctx.lineTo(2, -12.5);
      ctx.moveTo(0, 6.5);
      ctx.lineTo(2, 10.5);
      ctx.lineTo(-2, 12.5);
      ctx.stroke();

      // Tiny grinning skull stamp on pink half!
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-6.2, 0.8, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(-7.3, 0.5, 0.9, 0, Math.PI * 2);
      ctx.arc(-5.1, 0.5, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'bong': {
      // Bubbling translucent purple cosmic plasma bong with swirling neon smoke puffing out top!
      // Swirling neon smoke puffs rising from top mouthpiece
      for (let sm = 0; sm < 3; sm++) {
        const ph = (time * 1.35 + sm * 0.33 + seed) % 1;
        ctx.save();
        ctx.globalAlpha = clampAlpha(Math.sin(ph * Math.PI) * 0.88);
        ctx.fillStyle = sm % 2 === 0 ? '#73f5ff' : '#ff66e0';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(Math.sin(time * 7 + sm * 2) * 3.5, -11.5 - ph * 8, posR(2.6 + ph * 2.2), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Angled plasma bowl stem sticking out right
      ctx.fillStyle = '#c46bff';
      ctx.beginPath();
      ctx.moveTo(4, 3);
      ctx.lineTo(12, -3.5);
      ctx.lineTo(14, -1);
      ctx.lineTo(6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing ember cherry in bowl!
      ctx.fillStyle = '#ff6b21';
      ctx.beginPath();
      ctx.arc(12.5, -3.5, posR(2.6 + Math.sin(time * 14) * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Flared translucent purple cosmic glass beaker body & neck!
      ctx.fillStyle = '#9b42f5';
      ctx.beginPath();
      ctx.moveTo(-4.2, -10.5);
      ctx.lineTo(4.2, -10.5);
      ctx.lineTo(4.2, 0);
      ctx.lineTo(10.2, 8.8);
      ctx.quadraticCurveTo(10.5, 12.2, 6, 12.2);
      ctx.lineTo(-6, 12.2);
      ctx.quadraticCurveTo(-10.5, 12.2, -10.2, 8.8);
      ctx.lineTo(-4.2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bubbling neon-cyan cosmic plasma liquid inside chamber!
      ctx.fillStyle = '#3ad7f2';
      ctx.beginPath();
      ctx.moveTo(-8.2, 8.8);
      ctx.lineTo(-5.8, 4.2);
      ctx.lineTo(5.8, 4.2);
      ctx.lineTo(8.2, 8.8);
      ctx.quadraticCurveTo(8, 10.6, 5, 10.6);
      ctx.lineTo(-5, 10.6);
      ctx.closePath();
      ctx.fill();
      // Rising chamber bubbles + thick glass mouthpiece rim
      const bPh = (time * 2.1 + seed) % 1;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-2, 9.5 - bPh * 6, 1.4, 0, Math.PI * 2);
      ctx.arc(2.5, 9.5 - ((bPh + 0.5) % 1) * 6, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0a3ff';
      ctx.beginPath();
      ctx.roundRect(-5.6, -12.2, 11.2, 3.2, 1.5);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'crystal': {
      // Jagged cluster of 3 electric-cyan/magenta Kalaxian space-crystals crackling with sparks!
      // Left magenta shard
      ctx.fillStyle = '#ff36c6';
      ctx.beginPath();
      ctx.moveTo(-4, 11);
      ctx.lineTo(-12.5, 3);
      ctx.lineTo(-10.5, -7.5);
      ctx.lineTo(-3.5, -2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Right violet-cyan shard
      ctx.fillStyle = '#c46bff';
      ctx.beginPath();
      ctx.moveTo(3, 11);
      ctx.lineTo(12.5, 2);
      ctx.lineTo(11, -6.5);
      ctx.lineTo(3.5, -1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Center tall electric-cyan shard!
      ctx.fillStyle = '#3ad7f2';
      ctx.beginPath();
      ctx.moveTo(-5.5, 11.5);
      ctx.lineTo(-6.2, -3);
      ctx.lineTo(0, -13.5);
      ctx.lineTo(6.2, -3);
      ctx.lineTo(5.5, 11.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bright white crystal facet shine
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(0, -11.5);
      ctx.lineTo(-3.2, -3);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();

      // Crackling Kalaxian sparks!
      drawSparkStar(ctx, -9, -10, 4.2, 1.2, 4, time * 5, '#ffe03d', true);
      drawSparkStar(ctx, 10, -9, 3.4, 1.0, 4, -time * 4, '#ffffff', true);
      break;
    }

    case 'lean_cup': {
      // Double-stacked styrofoam cosmic purple syrup cup overflowing with glowing bubbles & floating mini-eyeball!
      // Bent neon-pink straw!
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(1, -5);
      ctx.lineTo(3.5, -13.5);
      ctx.lineTo(9.5, -11.5);
      ctx.stroke();
      ctx.strokeStyle = '#ff47d1';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Outer lower stacked styrofoam cup!
      ctx.fillStyle = '#eef5f7';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-8.8, 0);
      ctx.lineTo(8.8, 0);
      ctx.lineTo(6.8, 12.2);
      ctx.lineTo(-6.8, 12.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Upper stacked styrofoam cup!
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-10.2, -5.5);
      ctx.lineTo(10.2, -5.5);
      ctx.lineTo(8.4, 5.2);
      ctx.lineTo(-8.4, 5.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Overflowing glowing cosmic purple syrup dripping down rim!
      ctx.fillStyle = '#9b3df5';
      ctx.beginPath();
      ctx.ellipse(0, -5.5, 10.4, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-8.5, -4);
      ctx.quadraticCurveTo(-7.5, 4.5, -5.2, 2.2);
      ctx.quadraticCurveTo(-2.5, -1.5, -0.5, 4.8);
      ctx.quadraticCurveTo(2.5, 5.5, 3.2, -1);
      ctx.quadraticCurveTo(6.5, 2.8, 8.2, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing neon-violet bubbles & floating mini-eyeball!
      ctx.fillStyle = '#e0a3ff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-5.5, -7.8, 2.5, 0, Math.PI * 2);
      ctx.arc(5.8, -7.2, 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Floating mini-eyeball bobbing in the purple foam!
      drawGooglyEye(ctx, 0.5, -7.2 + Math.sin(time * 6) * 0.9, 3.1, 3.1, Math.cos(time * 3), Math.sin(time * 3));
      break;
    }

    case 'inhaler': {
      // Radioactive neon-yellow crooked warp-inhaler puffing a rainbow nebula cloud!
      // Rainbow nebula cloud puffing out nozzle on right!
      for (let n = 0; n < 3; n++) {
        const ph = (time * 1.4 + n * 0.33 + seed) % 1;
        ctx.save();
        ctx.globalAlpha = clampAlpha(Math.sin(ph * Math.PI) * 0.9);
        ctx.fillStyle = `hsl(${(hue + n * 105) % 360}, 96%, 62%)`;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(9 + ph * 8, 2.5 + Math.sin(time * 9 + n * 2) * 3.5, posR(2.8 + ph * 2.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Silver pressurized top canister
      ctx.fillStyle = '#c8dde6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.roundRect(-7.5, -13.5, 8.5, 7.5, 2.2);
      ctx.fill();
      ctx.stroke();

      // Crooked L-shaped radioactive neon-yellow inhaler body!
      ctx.fillStyle = '#e8ff33';
      ctx.beginPath();
      ctx.moveTo(-9, -7.5);
      ctx.lineTo(2.5, -7.5);
      ctx.lineTo(2.5, 0.5);
      ctx.lineTo(10, 0.5);
      ctx.lineTo(10, 8.8);
      ctx.lineTo(-7.5, 8.8);
      ctx.quadraticCurveTo(-9.5, 8.8, -9.5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dark nozzle opening + tiny neon bio-dot
      ctx.fillStyle = '#1b1026';
      ctx.fillRect(7.5, 2.0, 2.5, 5.2);
      ctx.fillStyle = '#ff2e63';
      ctx.beginPath();
      ctx.arc(-3.2, 2.2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'eye_drop': {
      // Squeezing cartoon dropper bottle dripping a glowing rainbow eyeball droplet!
      const sqz = Math.sin(time * 7 + seed) * 1.1;
      // Squeezing rubber dropper bulb on top
      ctx.fillStyle = '#ff47d1';
      ctx.beginPath();
      ctx.ellipse(0, -10.5, posR(4.6 - sqz * 0.6), posR(4.4 + sqz * 0.4), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bottle collar & glass body
      ctx.fillStyle = '#293842';
      ctx.beginPath();
      ctx.roundRect(-5.6, -7.2, 11.2, 3.2, 1.4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#3ad7f2';
      ctx.beginPath();
      ctx.moveTo(-5.2, -4);
      ctx.lineTo(5.2, -4);
      ctx.lineTo(4.0, 2.5);
      ctx.lineTo(1.6, 5.5);
      ctx.lineTo(-1.6, 5.5);
      ctx.lineTo(-4.0, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Giant dripping glowing rainbow EYEBALL droplet hanging below nozzle!
      const dropY = 10.2 + Math.sin(time * 7 + seed) * 1.6;
      ctx.fillStyle = `hsl(${hue}, 95%, 64%)`;
      ctx.beginPath();
      ctx.moveTo(0, 5.5);
      ctx.quadraticCurveTo(6.2, dropY + 1, 0, dropY + 5.2);
      ctx.quadraticCurveTo(-6.2, dropY + 1, 0, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawGooglyEye(ctx, 0, dropY + 1.2, 2.8, 2.8, 0, 0.2);
      break;
    }

    case 'brain_jar': {
      // Cracked glass specimen jar containing pulsing glowing neon mutant brain with wires!
      // Sparking copper electrode wires sprouting out top lid
      ctx.strokeStyle = '#ff9429';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-4, -10.5);
      ctx.quadraticCurveTo(-9, -15, -12, -11);
      ctx.moveTo(4, -10.5);
      ctx.quadraticCurveTo(9, -15, 12, -11);
      ctx.stroke();
      drawSparkStar(ctx, -12, -11, 3.2, 1.0, 4, time * 8, '#ffe03d', false);

      // Cylindrical glass specimen jar
      ctx.fillStyle = '#1d4d3e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-9.2, -8.5, 18.4, 20.5, 4.5);
      ctx.fill();
      ctx.stroke();

      // Glowing green specimen liquid
      ctx.fillStyle = '#46e83a';
      ctx.beginPath();
      ctx.roundRect(-7.4, -6, 14.8, 16, 3);
      ctx.fill();

      // Pulsing wrinkly neon-pink mutant brain floating inside!
      const bPulse = 1 + Math.sin(time * 9 + seed) * 0.08;
      ctx.save();
      ctx.translate(0, 2);
      ctx.scale(bPulse, bPulse);
      ctx.fillStyle = '#ff66b8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(-2.4, -1, 4.2, 4.6, -0.2, 0, Math.PI * 2);
      ctx.ellipse(2.4, -1, 4.2, 4.6, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Brain squiggle folds
      ctx.strokeStyle = '#a81c6b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.quadraticCurveTo(-1, -4, 0, -1);
      ctx.quadraticCurveTo(2, 2, 4, -2);
      ctx.stroke();
      ctx.restore();

      // Cracked glass fracture + riveted steel lid!
      ctx.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(7.5, -5);
      ctx.lineTo(3, 0);
      ctx.lineTo(6.2, 4);
      ctx.stroke();
      ctx.fillStyle = '#52656e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.roundRect(-10.2, -11.5, 20.4, 4.2, 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'powder': {
      // Open glowing cosmic stardust pouch/vial exploding with twinkling rainbow nebula sparkles!
      // Exploding rainbow stardust cloud puffing out top!
      for (let s = 0; s < 5; s++) {
        const sa = -Math.PI * 0.85 + (s / 4) * Math.PI * 0.7;
        const dist = 9 + ((time * 12 + s * 3.1) % 6);
        const sx = Math.cos(sa) * dist;
        const sy = -4 + Math.sin(sa) * dist;
        drawSparkStar(ctx, sx, sy, 3.6, 1.1, 4, time * 4 + s, `hsl(${(hue + s * 72) % 360}, 96%, 64%)`, true);
      }

      // Open tilted cosmic glass pouch/vial
      ctx.save();
      ctx.rotate(-0.2);
      ctx.fillStyle = '#471e70';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-5, -4);
      ctx.lineTo(5, -4);
      ctx.lineTo(9.5, 8.5);
      ctx.quadraticCurveTo(9.5, 11.8, 5.5, 11.8);
      ctx.lineTo(-5.5, 11.8);
      ctx.quadraticCurveTo(-9.5, 11.8, -9.5, 8.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing stardust fill
      ctx.fillStyle = `hsl(${hue}, 96%, 62%)`;
      ctx.beginPath();
      ctx.ellipse(0, -3.5, 5.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe03d';
      ctx.beginPath();
      ctx.arc(-3, 5, 1.6, 0, Math.PI * 2);
      ctx.arc(3.5, 7, 1.4, 0, Math.PI * 2);
      ctx.arc(0.5, 2.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'leaf_alien': {
      // Glowing 5-fingered alien neon space-fern with glowing trippy eye at center!
      const frondAngles = [-1.45, -0.75, 0, 0.75, 1.45];
      const frondLens = [9.5, 12.2, 14.2, 12.2, 9.5];
      // Stem
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.lineTo(0, 12.5);
      ctx.stroke();

      for (let f = 0; f < 5; f++) {
        ctx.save();
        ctx.translate(0, 3.5);
        ctx.rotate(frondAngles[f]);
        const len = frondLens[f];
        ctx.fillStyle = f % 2 === 0 ? '#46e83a' : '#3ad7f2';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-4.2, -len * 0.45, 0, -len);
        ctx.quadraticCurveTo(4.2, -len * 0.45, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Hypnotic trippy eye right at the leaf center!
      drawGooglyEye(ctx, 0, 1.2, 4.4, 3.6, Math.cos(time * 2.5), Math.sin(time * 2.5), '#ffe03d');
      break;
    }

    case 'syringe':
    case 'syringe_trippy': {
      // Oversized crooked cartoon glass syringe overflowing with bubbling neon mutagen & dripping needle!
      const fluid = iconKey === 'syringe_trippy' ? `hsl(${hue}, 96%, 60%)` : color;
      drawMiniSyringe(ctx, 0, 0, -0.72, fluid, 1.08);
      break;
    }

    // === ALL CLASSIC & v4.0 SILHOUETTE-BREAKING CARTOON ITEMS ===
    case 'flask': {
      ctx.save();
      ctx.rotate(-0.18);
      ctx.fillStyle = '#e3f9ff';
      ctx.beginPath();
      ctx.moveTo(-3.2, -11);
      ctx.lineTo(3.2, -11);
      ctx.lineTo(3.2, -4);
      ctx.lineTo(10.5, 8.5);
      ctx.quadraticCurveTo(10.5, 11.5, 6.5, 11.5);
      ctx.lineTo(-6.5, 11.5);
      ctx.quadraticCurveTo(-10.5, 11.5, -10.5, 8.5);
      ctx.lineTo(-3.2, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-8.4, 8.2);
      ctx.lineTo(-5.2, 1.5);
      ctx.lineTo(5.2, 1.5);
      ctx.lineTo(8.4, 8.2);
      ctx.quadraticCurveTo(8, 9.8, 5, 9.8);
      ctx.lineTo(-5, 9.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-2.5, 5.5, 1.7, 0, Math.PI * 2);
      ctx.arc(2.5, 3.5, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8c5327';
      ctx.fillRect(-3.6, -13.2, 7.2, 2.8);
      ctx.strokeRect(-3.6, -13.2, 7.2, 2.8);
      ctx.restore();
      break;
    }

    case 'poop': {
      drawStinkWaves(ctx, 0, -8, [-4, 4], 6, time, seed);
      ctx.fillStyle = '#8c5327';
      ctx.beginPath();
      ctx.ellipse(0, 7.2, 10.5, 4.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 1.5, 7.8, 3.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4.8, -1.2);
      ctx.quadraticCurveTo(-3.5, -8.5, 1.5, -10.5);
      ctx.quadraticCurveTo(3.2, -6.2, 5.0, -1.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#c4814b';
      ctx.beginPath();
      ctx.ellipse(-3.5, 6.2, 3.0, 1.3, -0.1, 0, Math.PI * 2);
      ctx.fill();
      drawBuzzingFlies(ctx, 0, -4, 12, 6, 2, time, seed);
      break;
    }

    case 'vortex': {
      ctx.fillStyle = '#090314';
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.rotate(time * 4.2);
      for (let a = 0; a < 3; a++) {
        ctx.strokeStyle = a === 0 ? '#c46bff' : a === 1 ? '#3ad7f2' : '#ffe03d';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, posR(6.5 + a * 2.6), a * 2.1, a * 2.1 + Math.PI * 1.15);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'prism': {
      // Rainbow rays splitting from prism!
      const rayCols = ['#ff2e63', '#ffe03d', '#3ad7f2'];
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = rayCols[i];
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(3, -1 + (i - 1) * 2.5);
        ctx.lineTo(13, -5 + i * 5);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-13, 1);
      ctx.lineTo(-4, 0);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(0, -11.5);
      ctx.lineTo(11, 9.5);
      ctx.lineTo(-11, 9.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.moveTo(0, -8.5);
      ctx.lineTo(-6, 7.2);
      ctx.lineTo(0, 7.2);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'crown': {
      drawGoldCrown(ctx, 0, 1, 0.92, -0.06, false, '#ff2e63');
      break;
    }

    case 'boots': {
      // Futuristic hover-boot with warp flames underneath!
      ctx.fillStyle = '#3ad7f2';
      ctx.beginPath();
      ctx.moveTo(-7, 9);
      ctx.lineTo(-3, 14.5 + Math.sin(time * 24) * 1.5);
      ctx.lineTo(1, 9);
      ctx.moveTo(2, 9);
      ctx.lineTo(6, 14.5 - Math.sin(time * 24) * 1.5);
      ctx.lineTo(10, 9);
      ctx.fill();

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-7.5, -10.5);
      ctx.lineTo(2.5, -10.5);
      ctx.lineTo(2.5, 1);
      ctx.lineTo(11.5, 3.5);
      ctx.lineTo(11.5, 9.5);
      ctx.lineTo(-8.5, 9.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe03d';
      ctx.fillRect(-7.5, -6, 10, 3);
      ctx.strokeRect(-7.5, -6, 10, 3);
      break;
    }

    case 'clone': {
      // Double glitch-offset cartoon heads!
      ctx.fillStyle = '#ff47d1';
      ctx.beginPath();
      ctx.arc(-4.5, -2.5, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(4.2, 2.2, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawGooglyEye(ctx, 1.5, 1.5, 2.4, 2.5, 0.2, 0);
      drawGooglyEye(ctx, 7.0, 1.8, 2.0, 2.1, 0.2, 0);
      break;
    }

    case 'beam': {
      // Crackling jagged cartoon plasma lightning bolt!
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(3, -13);
      ctx.lineTo(-9, 1);
      ctx.lineTo(-1, 1);
      ctx.lineTo(-4, 13);
      ctx.lineTo(9, -1.5);
      ctx.lineTo(1.5, -1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(1.5, -8);
      ctx.lineTo(-4, 0);
      ctx.lineTo(0, 0);
      ctx.lineTo(-1.5, 7.5);
      ctx.lineTo(4, -0.5);
      ctx.lineTo(0.5, -0.5);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'ring': {
      // Glowing concentric sci-fi plasma energy ring!
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7.4;
      ctx.beginPath();
      ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 4.2;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 9.2, time * 4, time * 4 + Math.PI * 0.9);
      ctx.stroke();
      break;
    }

    case 'saw': {
      // Rotating jagged chrome circular plasma sawblade!
      ctx.save();
      ctx.rotate(time * 7);
      ctx.fillStyle = '#d4e6ed';
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI * 2) / 14;
        const rad = i % 2 === 0 ? 12.2 : 7.5;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'eye': {
      // Floating veined hypnotic cartoon eyeball!
      ctx.fillStyle = '#fff9eb';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12.2, 8.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(Math.cos(time * 2.5) * 2.0, Math.sin(time * 2.5) * 1.2, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawStarPupil(ctx, Math.cos(time * 2.5) * 2.0, Math.sin(time * 2.5) * 1.2, 2.4);
      break;
    }

    case 'glasses': {
      // Stylish neon sci-fi X-ray shades!
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(-13, -4.8, 11.2, 8.6, 2.6);
      ctx.roundRect(1.8, -4.8, 11.2, 8.6, 2.6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-1.8, -1.2);
      ctx.lineTo(1.8, -1.2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-10, -2.8);
      ctx.lineTo(-5.5, 2.2);
      ctx.moveTo(4.8, -2.8);
      ctx.lineTo(9.3, 2.2);
      ctx.stroke();
      break;
    }

    case 'shield': {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.lineTo(10.5, -7);
      ctx.lineTo(9, 4);
      ctx.lineTo(0, 12.5);
      ctx.lineTo(-9, 4);
      ctx.lineTo(-10.5, -7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1.8, -6.5, 3.6, 13);
      ctx.fillRect(-5.8, -2.5, 11.6, 3.6);
      break;
    }

    case 'heart': {
      const hBeat = 1 + Math.sin(time * 9) * 0.08;
      ctx.save();
      ctx.scale(hBeat, hBeat);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 11);
      ctx.bezierCurveTo(-14, 2, -13, -11, -5.5, -10.5);
      ctx.bezierCurveTo(-1.8, -10.2, 0, -6.5, 0, -5.5);
      ctx.bezierCurveTo(0, -6.5, 1.8, -10.2, 5.5, -10.5);
      ctx.bezierCurveTo(13, -11, 14, 2, 0, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(-5, -5.2, 2.8, 1.6, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'skull': {
      ctx.fillStyle = '#f5eedc';
      ctx.beginPath();
      ctx.ellipse(0, -2.5, 10.2, 8.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-6.2, 4, 12.4, 6.8, 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-2.5, 4.5);
      ctx.lineTo(-2.5, 10.5);
      ctx.moveTo(2.5, 4.5);
      ctx.lineTo(2.5, 10.5);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(-4.2, -2.5, 3.0, 0, Math.PI * 2);
      ctx.arc(4.2, -2.5, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'clock': {
      ctx.fillStyle = '#ffe03d';
      ctx.beginPath();
      ctx.roundRect(-3, -13.5, 6, 3.5, 1.4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 1, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 1, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.lineTo(Math.cos(time * 4) * 5.2, 1 + Math.sin(time * 4) * 5.2);
      ctx.moveTo(0, 1);
      ctx.lineTo(Math.cos(time * 0.8) * 3.8, 1 + Math.sin(time * 0.8) * 3.8);
      ctx.stroke();
      break;
    }

    case 'bomb': {
      ctx.fillStyle = '#2d373d';
      ctx.beginPath();
      ctx.arc(-1, 2.5, 9.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(-4.5, -1, 2.8, 1.8, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5a6b73';
      ctx.fillRect(-4, -8.5, 6, 3.5);
      ctx.strokeRect(-4, -8.5, 6, 3.5);
      ctx.beginPath();
      ctx.moveTo(-1, -8.5);
      ctx.quadraticCurveTo(3, -13.5, 8, -10.5);
      ctx.stroke();
      drawSparkStar(ctx, 8.5, -10.5, 4.8, 1.6, 5, time * 16, '#ffe03d', true);
      break;
    }

    case 'dice': {
      ctx.save();
      ctx.rotate(-0.18);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(-9.5, -9.5, 19, 19, 3.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      for (const [px, py] of [[-4.5, -4.5], [4.5, -4.5], [0, 0], [-4.5, 4.5], [4.5, 4.5]]) {
        ctx.beginPath();
        ctx.arc(px, py, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case 'dna': {
      // Twisting glowing double-helix cartoon strand!
      ctx.lineWidth = 2.6;
      for (let step = -9; step <= 9; step += 4.5) {
        const s = Math.sin(step * 0.32 + time * 4) * 6.5;
        ctx.strokeStyle = '#ffe03d';
        ctx.beginPath();
        ctx.moveTo(-s, step);
        ctx.lineTo(s, step);
        ctx.stroke();
      }
      for (const strand of [-1, 1]) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        for (let yOff = -11; yOff <= 11; yOff += 2) {
          const sx = Math.sin(yOff * 0.32 + time * 4) * 6.8 * strand;
          if (yOff === -11) ctx.moveTo(sx, yOff);
          else ctx.lineTo(sx, yOff);
        }
        ctx.stroke();
        ctx.strokeStyle = strand < 0 ? color : '#3ad7f2';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      break;
    }

    case 'drone': {
      const flap = Math.sin(time * 24) * 2.5;
      ctx.fillStyle = '#d9f6ff';
      ctx.beginPath();
      ctx.ellipse(-10, -2 + flap * 0.4, 5.2, 2.6, -0.3, 0, Math.PI * 2);
      ctx.ellipse(10, -2 - flap * 0.4, 5.2, 2.6, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 1, 8.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawGooglyEye(ctx, 0, 0.5, 4.2, 4.2, Math.cos(time * 3), Math.sin(time * 3));
      break;
    }

    case 'nuke': {
      ctx.save();
      ctx.rotate(-0.42);
      // Tail fins
      ctx.fillStyle = '#ef3f51';
      ctx.beginPath();
      ctx.moveTo(-11, -6);
      ctx.lineTo(-4, -3);
      ctx.lineTo(-4, 3);
      ctx.lineTo(-11, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Atomic warhead body
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(2, 0, 10.5, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe03d';
      ctx.beginPath();
      ctx.arc(3, 0, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'pickle': {
      ctx.save();
      ctx.rotate(-0.22);
      ctx.fillStyle = '#5ee838';
      ctx.beginPath();
      ctx.roundRect(-6.8, -12, 13.6, 24, 6.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2d8a1d';
      ctx.beginPath();
      ctx.arc(-3.5, 5, 1.5, 0, Math.PI * 2);
      ctx.arc(4, 7.5, 1.4, 0, Math.PI * 2);
      ctx.arc(4.2, -7.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
      drawGooglyEye(ctx, -2.8, -3.2, 2.6, 2.7, 0.1, 0);
      drawGooglyEye(ctx, 2.8, -3.2, 2.4, 2.5, 0.1, 0);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-3.5, 2.5);
      ctx.quadraticCurveTo(0, 0.8, 3.5, 2.5);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'coin': {
      const spinX = Math.max(0.38, Math.abs(Math.cos(time * 3.5 + seed)));
      ctx.fillStyle = '#ffe03d';
      ctx.beginPath();
      ctx.ellipse(0, 0, posR(10.5 * spinX), 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff9f29';
      ctx.beginPath();
      ctx.ellipse(0, 0, posR(7.2 * spinX), 7.2, 0, 0, Math.PI * 2);
      ctx.fill();
      drawSparkStar(ctx, 7, -8, 3.8, 1.1, 4, time * 4, '#ffffff', false);
      break;
    }

    case 'key': {
      ctx.save();
      ctx.rotate(-0.45);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(-5.5, 0, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#182429';
      ctx.beginPath();
      ctx.arc(-5.5, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(0, -2.4, 12.5, 4.8, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(5.5, 2.2, 2.6, 4.2);
      ctx.strokeRect(5.5, 2.2, 2.6, 4.2);
      ctx.fillRect(9.5, 2.2, 2.6, 3.4);
      ctx.strokeRect(9.5, 2.2, 2.6, 3.4);
      ctx.restore();
      break;
    }

    case 'wing': {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-11, 8);
      ctx.quadraticCurveTo(-12, -10, 12, -11);
      ctx.quadraticCurveTo(6, -1, 10, 1);
      ctx.quadraticCurveTo(2, 5, 5, 8);
      ctx.quadraticCurveTo(-4, 10, -11, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6, 4);
      ctx.quadraticCurveTo(-2, -4, 7, -7);
      ctx.stroke();
      break;
    }

    case 'tentacle': {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-8, 11);
      ctx.quadraticCurveTo(-11, -4, 0, -11);
      ctx.quadraticCurveTo(11, -13, 10, -3);
      ctx.quadraticCurveTo(8, 2, 3, -1);
      ctx.quadraticCurveTo(2, -5, 5, -5);
      ctx.quadraticCurveTo(1, -8, -2, -2);
      ctx.quadraticCurveTo(-4, 5, 2, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe3ec';
      for (const [sx, sy] of [[-5, 6], [-5, 1], [-1, -5], [5, -8]]) {
        ctx.beginPath();
        ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'stamp': {
      ctx.save();
      ctx.rotate(-0.18);
      ctx.fillStyle = '#8c5327';
      ctx.beginPath();
      ctx.roundRect(-3.6, -11.5, 7.2, 11, 3.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d49e2a';
      ctx.beginPath();
      ctx.roundRect(-9.5, -1, 19, 6.2, 2.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef3f51';
      ctx.fillRect(-8.5, 5, 17, 4.2);
      ctx.strokeRect(-8.5, 5, 17, 4.2);
      ctx.restore();
      break;
    }

    case 'magnet': {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8.4;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(0, -1, 7.8, Math.PI, 0, false);
      ctx.moveTo(-7.8, -1);
      ctx.lineTo(-7.8, 9);
      ctx.moveTo(7.8, -1);
      ctx.lineTo(7.8, 9);
      ctx.stroke();
      ctx.strokeStyle = '#ef3f51';
      ctx.lineWidth = 4.6;
      ctx.stroke();
      ctx.fillStyle = '#d6e8f0';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-10.5, 5, 5.4, 5.2);
      ctx.strokeRect(-10.5, 5, 5.4, 5.2);
      ctx.fillRect(5.1, 5, 5.4, 5.2);
      ctx.strokeRect(5.1, 5, 5.4, 5.2);
      // Blue magnetic sparks
      ctx.strokeStyle = '#3ad7f2';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, 9.5);
      ctx.lineTo(0, 12);
      ctx.lineTo(4, 9.5);
      ctx.stroke();
      break;
    }

    case 'chip': {
      // Sci-fi microchip with golden circuit legs!
      ctx.strokeStyle = '#ffe03d';
      ctx.lineWidth = 2.0;
      for (const p of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.moveTo(p, -12);
        ctx.lineTo(p, 12);
        ctx.moveTo(-12, p);
        ctx.lineTo(12, p);
        ctx.stroke();
      }
      ctx.fillStyle = '#202b33';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-8.5, -8.5, 17, 17, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillRect(-4.5, -4.5, 9, 9);
      ctx.strokeRect(-4.5, -4.5, 9, 9);
      break;
    }

    case 'acid': {
      const drip = Math.sin(time * 8 + seed) * 1.5;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(11, -1, 10, 6);
      ctx.quadraticCurveTo(8, 12, 0, 10.5);
      ctx.quadraticCurveTo(-8, 12, -10, 6);
      ctx.quadraticCurveTo(-11, -1, 0, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e6ff80';
      ctx.beginPath();
      ctx.arc(-3.5, 2.5, 2.4, 0, Math.PI * 2);
      ctx.arc(3.5, 5 + drip * 0.3, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'box': {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(-10, -7, 20, 18, 3.5);
      ctx.fill();
      ctx.stroke();
      // Big red Helfer-Box press button on top!
      ctx.fillStyle = '#ef3f51';
      ctx.beginPath();
      ctx.ellipse(0, -8.5, 5.5, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'portal': {
      ctx.save();
      ctx.rotate(time * 3.5);
      ctx.fillStyle = '#46e83a';
      ctx.beginPath();
      ctx.ellipse(0, 0, 11.5, 10.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#e8ff66';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0, Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, Math.PI * 0.7, Math.PI * 2.2);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'triple': {
      for (const [lx, ly] of [[0, -5.8], [-5.8, 4.5], [5.8, 4.5]]) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(lx, ly, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(lx - 1.4, ly - 1.4, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'trophy': {
      ctx.fillStyle = '#ffe03d';
      ctx.beginPath();
      ctx.moveTo(-9, -9);
      ctx.lineTo(9, -9);
      ctx.quadraticCurveTo(8, 3, 0, 4.5);
      ctx.quadraticCurveTo(-8, 3, -9, -9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-2.4, 4, 4.8, 4.8);
      ctx.strokeRect(-2.4, 4, 4.8, 4.8);
      ctx.fillRect(-6.5, 8.5, 13, 3.2);
      ctx.strokeRect(-6.5, 8.5, 13, 3.2);
      break;
    }

    case 'blink': {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(-9, -7);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-9, 7);
      ctx.moveTo(1, -7);
      ctx.lineTo(8, 0);
      ctx.lineTo(1, 7);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      break;
    }

    case 'trinket':
    default: {
      // Unhinged faceted cosmic charm / radioactive alien shard (NEVER a boring circle!)
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -12.5);
      ctx.lineTo(9.5, -3);
      ctx.lineTo(6.5, 10.5);
      ctx.lineTo(0, 12.5);
      ctx.lineTo(-6.5, 10.5);
      ctx.lineTo(-9.5, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -8.5);
      ctx.lineTo(4.2, -1);
      ctx.lineTo(0, 6.5);
      ctx.lineTo(-4.2, -1);
      ctx.closePath();
      ctx.fill();
      drawSparkStar(ctx, 8, -9, 3.6, 1.1, 4, time * 4, '#ffe03d', true);
      break;
    }
  }

  ctx.restore();
}
