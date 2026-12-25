import { CHARACTERS } from '../content/characters';
import { CHAMPION_INFO, DIMENSION_THEMES, ENEMY_DEFS } from '../content/enemies';
import { ACTIVE_BY_ID, CHIP_BY_ID, PASSIVE_BY_ID, TRINKET_BY_ID } from '../content/items';
import {
  drawAllianzDocBody,
  drawArticulatedEnemy,
  drawCrazySubstanceGlyph,
  drawFleaDealerBody,
  drawMutationScientistBody,
  drawPactBrokerBody,
  drawShopkeeperBlorgBody,
} from './characterArt';
import type { GameEngine } from './game';
import {
  DOOR_COL,
  DOOR_ROW,
  ROOM_COLS,
  ROOM_HEIGHT,
  ROOM_ROWS,
  ROOM_WIDTH,
  TILE_SIZE,
  type Dir,
  type EnemyEntity,
  type PedestalEntity,
  type PickupEntity,
  type PlayerState,
  type RoomData,
  type RoomMachine,
} from './types';

const INK = '#0c1012';
const clampAlpha = (v: number): number => Math.max(0, Math.min(1, v));

export class CartoonRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private wobbleTick = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  private getTripLevel(game: GameEngine): number {
    const maxTrip = game.meta.settings.psychedelicMax !== false;
    const p = game.player;
    const ug = p?.tripDoseUg ?? 150;
    let level = 0.38 + Math.max(0, Math.min(1, (ug - 150) / 850)) * 0.62;
    if (p) {
      if (p.spaceTripTimer > 0 || p.overdriveTimer > 0) level = 1.0;
      if (p.synergy.mirrorBrain || p.synergy.egoDeath) level = Math.max(level, 0.85);
    }
    if ((game.tripRushTimer ?? 0) > 0) {
      level = 1.0;
    }
    if (game.room?.mutator === 'lsd_prism') {
      level = Math.max(level, 0.85);
    }
    level = Math.max(0.38, Math.min(1.0, level));
    return maxTrip ? level : level * 0.22;
  }

  resizeToContainer(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = Math.max(200, Math.floor(rect.width));
    const h = Math.max(200, Math.floor(rect.height));
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }
  }

  render(game: GameEngine): void {
    this.resizeToContainer();
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const wobbleOn = game.meta.settings.wobbleEnabled;
    this.wobbleTick = wobbleOn ? Math.floor(game.time * 8) : 0;
    const tripLevel = this.getTripLevel(game);

    ctx.save();
    try {
      // Seamless Psychedelic Surround Void instead of flat letterbox bars!
      const theme = game.floor ? DIMENSION_THEMES[game.floor.dimension] : DIMENSION_THEMES[1];
      ctx.fillStyle = theme.wallFill;
      ctx.fillRect(0, 0, cw, ch);
      this.drawPsychedelicSurroundVoid(ctx, game, cw, ch, tripLevel);

      if (!game.floor || !game.player) {
        return;
      }

      const scale = Math.min(cw / ROOM_WIDTH, ch / ROOM_HEIGHT);
      const ox = (cw - ROOM_WIDTH * scale) * 0.5;
      const oy = (ch - ROOM_HEIGHT * scale) * 0.5;

      let sx = game.camKickX;
      let sy = game.camKickY;
      if (game.shakeTimer > 0) {
        const mag = game.shakeMag * Math.min(1, game.shakeTimer * 4);
        sx += (Math.random() - 0.5) * 2 * mag;
        sy += (Math.random() - 0.5) * 2 * mag;
      }

      ctx.translate(ox + sx * scale, oy + sy * scale);
      ctx.scale(scale, scale);

      // Camera Micro-Zoom Punch + Gentle Psychedelic Breathing Wave Skew!
      const zoom = 1 + Math.max(-0.08, Math.min(0.18, game.zoomPunch ?? 0));
      const waveSkew = Math.sin(game.time * 2.2) * 0.008 * tripLevel;
      if (Math.abs(zoom - 1) > 0.0002 || Math.abs(waveSkew) > 0.0002) {
        ctx.translate(ROOM_WIDTH * 0.5, ROOM_HEIGHT * 0.5);
        ctx.scale(zoom, zoom);
        ctx.transform(1, waveSkew * 0.45, waveSkew, 1, 0, 0);
        ctx.translate(-ROOM_WIDTH * 0.5, -ROOM_HEIGHT * 0.5);
      }

      ctx.beginPath();
      ctx.rect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.clip();

      if (game.transition) {
        const t = this.easeOutCubic(Math.max(0, Math.min(1, game.transition.progress)));
        const d = game.transition.dir;
        const moveX = d === 'E' ? -ROOM_WIDTH : d === 'W' ? ROOM_WIDTH : 0;
        const moveY = d === 'S' ? -ROOM_HEIGHT : d === 'N' ? ROOM_HEIGHT : 0;

        // Render FULL static + props of BOTH rooms so nothing pops in after slide (Agents 5 & 8 fix)!
        ctx.save();
        ctx.translate(moveX * t, moveY * t);
        this.drawRoomStaticAndProps(ctx, game, game.transition.prevRoom);
        ctx.restore();

        ctx.save();
        ctx.translate(moveX * (t - 1), moveY * (t - 1));
        this.drawRoomStaticAndProps(ctx, game, game.room);
        this.drawPlayer(ctx, game, game.player);
        ctx.restore();
      } else {
        this.drawRoomStaticAndProps(ctx, game, game.room);
        this.drawPuddles(ctx, game);
        this.drawBlackHoles(ctx, game);
        this.drawWallPortals(ctx, game);
        this.drawBombs(ctx, game);
        this.drawMinions(ctx, game);
        this.drawEnemies(ctx, game, game.room);
        if (game.dyingBoss) this.drawSingleEnemy(ctx, game, game.dyingBoss.entity);
        this.drawAfterimages(ctx, game);
        this.drawPlayer(ctx, game, game.player);
        this.drawOrbitalsAndDrones(ctx, game, game.player);
        this.drawBeams(ctx, game);
        this.drawArminPraisePillars(ctx, game);
        this.drawProjectiles(ctx, game);
        this.drawParticles(ctx, game);
        this.drawFloatingTexts(ctx, game);
        this.drawSpeechBubbles(ctx, game);

        // Interactive 30s Mini-Tutorial Banner inside Start Room on first run!
        if (game.room.type === 'start' && game.tutorialStep < 3) {
          this.drawMiniTutorialChecklist(ctx, game);
        }

        // Atmosphere Vignette + Low-HP Heartbeat Pulse + Edge Hit Flash + Portal Warp!
        this.drawAtmosphereOverlays(ctx, game);
      }
    } finally {
      ctx.restore();
    }
  }

  private drawPsychedelicSurroundVoid(
    ctx: CanvasRenderingContext2D,
    game: GameEngine,
    cw: number,
    ch: number,
    tripLevel: number
  ): void {
    const t = game.time;
    const cx = cw * 0.5;
    const cy = ch * 0.5;
    const maxR = Math.max(cw, ch) * 0.78;
    const baseHue = (t * 28) % 360;

    ctx.save();
    // Slowly rotating dark-psychedelic rainbow plasma wash
    const bgWash = ctx.createRadialGradient(cx, cy, maxR * 0.15, cx, cy, maxR);
    bgWash.addColorStop(0, `hsla(${baseHue}, 82%, 22%, ${clampAlpha(0.18 * tripLevel)})`);
    bgWash.addColorStop(0.55, `hsla(${(baseHue + 125) % 360}, 86%, 20%, ${clampAlpha(0.24 * tripLevel)})`);
    bgWash.addColorStop(1, `hsla(${(baseHue + 250) % 360}, 84%, 14%, ${clampAlpha(0.32 * tripLevel)})`);
    ctx.fillStyle = bgWash;
    ctx.fillRect(0, 0, cw, ch);

    // 8 Slowly rotating swirling dark-rainbow plasma wave ribbons!
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.16);
    const waveCount = 8;
    for (let i = 0; i < waveCount; i++) {
      const a = (i * Math.PI * 2) / waveCount;
      const hue = (baseHue + i * (360 / waveCount)) % 360;
      const rMid = Math.max(40, maxR * (0.58 + Math.sin(t * 1.4 + i) * 0.08));
      ctx.globalAlpha = clampAlpha((0.12 + (i % 2) * 0.06) * tripLevel);
      ctx.strokeStyle = `hsl(${hue}, 92%, 52%)`;
      ctx.lineWidth = Math.max(12, maxR * 0.06);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (maxR * 0.18), Math.sin(a) * (maxR * 0.18));
      ctx.quadraticCurveTo(
        Math.cos(a + 0.45) * rMid,
        Math.sin(a + 0.45) * rMid,
        Math.cos(a + 0.12) * maxR,
        Math.sin(a + 0.12) * maxR
      );
      ctx.stroke();
    }
    ctx.restore();

    // 4 Subtle Blinking Cosmic Void-Eyes watching from the surround margins!
    const eyeSize = Math.max(12, Math.min(cw, ch) * 0.036);
    const eyeCoords: Array<[number, number]> = [
      [cw * 0.08, ch * 0.16],
      [cw * 0.92, ch * 0.18],
      [cw * 0.08, ch * 0.84],
      [cw * 0.92, ch * 0.82],
    ];
    for (let i = 0; i < eyeCoords.length; i++) {
      const [ex, ey] = eyeCoords[i];
      const blink = Math.sin(t * 1.25 + i * 2.15) > 0.91;
      const eHue = (baseHue + i * 92 + 60) % 360;
      const eyeAlpha = clampAlpha((0.26 + Math.sin(t * 2.1 + i) * 0.08) * tripLevel);
      const look = Math.atan2(cy - ey, cx - ex);

      ctx.save();
      ctx.translate(ex, ey);
      ctx.globalAlpha = eyeAlpha;
      // Soft violet void halo behind eye
      ctx.fillStyle = `hsla(${eHue}, 95%, 54%, 0.28)`;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, eyeSize * 1.45), 0, Math.PI * 2);
      ctx.fill();

      // Eye sclera
      ctx.fillStyle = '#e8dcff';
      ctx.strokeStyle = `hsl(${eHue}, 94%, 60%)`;
      ctx.lineWidth = Math.max(1.4, eyeSize * 0.12);
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(3, eyeSize), Math.max(1.2, blink ? eyeSize * 0.14 : eyeSize * 0.56), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (!blink) {
        const px = Math.cos(look) * (eyeSize * 0.22);
        const py = Math.sin(look) * (eyeSize * 0.14);
        ctx.fillStyle = `hsl(${(eHue + 140) % 360}, 96%, 56%)`;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(1.5, eyeSize * 0.36), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090512';
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.8, eyeSize * 0.16), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private drawSacredKaleidoscopeFloor(
    ctx: CanvasRenderingContext2D,
    game: GameEngine,
    tripLevel: number
  ): void {
    if (tripLevel <= 0.02) return;
    const t = game.time;
    const cx = ROOM_WIDTH * 0.5;
    const cy = ROOM_HEIGHT * 0.5;
    const baseHue = (t * 52) % 360;
    const petals = tripLevel >= 0.72 ? 12 : tripLevel >= 0.5 ? 10 : 8;
    const breathe = 1 + Math.sin(t * 2.4) * 0.055;

    ctx.save();
    ctx.beginPath();
    ctx.rect(TILE_SIZE, TILE_SIZE, ROOM_WIDTH - TILE_SIZE * 2, ROOM_HEIGHT - TILE_SIZE * 2);
    ctx.clip();

    ctx.translate(cx, cy);
    ctx.scale(breathe, breathe);

    // 1. Concentric shifting HSV sacred rings (alpha 0.08..0.22 * tripLevel)
    const ringRadii = [44, 96, 150];
    for (let i = 0; i < ringRadii.length; i++) {
      const r = Math.max(8, ringRadii[i] + Math.sin(t * 2.8 + i * 1.4) * 4);
      const rHue = (baseHue + i * 105) % 360;
      ctx.save();
      ctx.rotate(t * (i % 2 === 0 ? 0.24 : -0.32));
      ctx.globalAlpha = clampAlpha((0.12 + i * 0.03) * tripLevel);
      ctx.strokeStyle = `hsl(${rHue}, 96%, 62%)`;
      ctx.lineWidth = i === 1 ? 2.2 : 1.6;
      ctx.setLineDash(i === 1 ? [14, 9] : []);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 2. Rotating Symmetrical Sacred-Geometry Lotus Petals (8..12 fold!)
    ctx.save();
    ctx.rotate(t * 0.22);
    for (let i = 0; i < petals; i++) {
      const a = (i * Math.PI * 2) / petals;
      const pHue = (baseHue + i * (360 / petals)) % 360;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = `hsla(${pHue}, 95%, 58%, ${clampAlpha(0.08 * tripLevel)})`;
      ctx.strokeStyle = `hsla(${(pHue + 35) % 360}, 98%, 66%, ${clampAlpha(0.18 * tripLevel)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.quadraticCurveTo(86, -24, 152, 0);
      ctx.quadraticCurveTo(86, 24, 22, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 3. Counter-rotating Fractal Star Polygon & Flower-of-Life Core!
    ctx.save();
    ctx.rotate(-t * 0.34);
    ctx.strokeStyle = `hsla(${(baseHue + 165) % 360}, 96%, 68%, ${clampAlpha(0.16 * tripLevel)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const starPts = petals;
    for (let i = 0; i <= starPts; i++) {
      const idx = (i * 3) % starPts;
      const sa = (idx * Math.PI * 2) / starPts;
      const px = Math.cos(sa) * 112;
      const py = Math.sin(sa) * 112;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Inner flower-of-life overlapping sacred circles
    for (let i = 0; i < petals; i++) {
      const a = (i * Math.PI * 2) / petals;
      const fHue = (baseHue + 210 + i * (360 / petals)) % 360;
      ctx.strokeStyle = `hsla(${fHue}, 96%, 65%, ${clampAlpha(0.14 * tripLevel)})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 32, Math.sin(a) * 32, 24, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Center pulsing geometric jewel
    ctx.strokeStyle = `hsla(${(baseHue + 70) % 360}, 98%, 72%, ${clampAlpha(0.22 * tripLevel)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < petals; i++) {
      const a = (i * Math.PI * 2) / petals;
      const rr = i % 2 === 0 ? 28 : 13;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private drawMeltingWallOoze(
    ctx: CanvasRenderingContext2D,
    game: GameEngine,
    tripLevel: number
  ): void {
    if (tripLevel <= 0.04) return;
    const t = game.time;
    const doorCenterX = DOOR_COL * TILE_SIZE + 20;
    const topY = TILE_SIZE - 5;

    ctx.save();
    // Thin iridescent neon paint ribbon across top inner wall lip (left & right of North door)
    const drawLipSegment = (x1: number, x2: number) => {
      if (x2 <= x1) return;
      const grad = ctx.createLinearGradient(x1, topY, x2, topY);
      const h0 = (t * 62) % 360;
      grad.addColorStop(0, `hsla(${h0}, 96%, 60%, ${clampAlpha(0.45 * tripLevel)})`);
      grad.addColorStop(0.5, `hsla(${(h0 + 120) % 360}, 96%, 60%, ${clampAlpha(0.52 * tripLevel)})`);
      grad.addColorStop(1, `hsla(${(h0 + 240) % 360}, 96%, 60%, ${clampAlpha(0.45 * tripLevel)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(x1, topY, x2 - x1, 4.5);
    };
    drawLipSegment(TILE_SIZE - 4, doorCenterX - 30);
    drawLipSegment(doorCenterX + 30, ROOM_WIDTH - TILE_SIZE + 4);

    // Dripping neon melting-paint wall-ooze tendrils along top inner wall trim!
    const dripCount = 16;
    const startX = TILE_SIZE + 10;
    const spanW = ROOM_WIDTH - TILE_SIZE * 2 - 20;
    for (let i = 0; i < dripCount; i++) {
      const dx = startX + (i / (dripCount - 1)) * spanW;
      if (Math.abs(dx - doorCenterX) < 33) continue;
      const wave = 0.5 + 0.5 * Math.sin(t * (1.25 + (i % 4) * 0.32) + i * 1.73);
      const len = 7 + wave * (10 + 14 * tripLevel);
      const w = 3.2 + (i % 3) * 0.9;
      const hue = (t * 58 + i * 29) % 360;

      ctx.globalAlpha = clampAlpha(0.32 + 0.44 * tripLevel);
      ctx.fillStyle = `hsl(${hue}, 96%, 58%)`;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(dx - w * 0.75, topY + 2);
      ctx.quadraticCurveTo(dx - w * 0.35, topY + len * 0.65, dx - w * 0.5, topY + len);
      ctx.arc(dx, topY + len, Math.max(1.2, w * 0.55), Math.PI, 0, true);
      ctx.quadraticCurveTo(dx + w * 0.35, topY + len * 0.65, dx + w * 0.75, topY + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glossy neon specular highlight on hanging droplet tip
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(dx - w * 0.16, topY + len - 0.6, Math.max(0.7, w * 0.2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawRoomStaticAndProps(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    this.drawRoomStatic(ctx, game, room);
    this.drawDecals(ctx, room);
    this.drawMachines(ctx, game, room);
    this.drawPortalExit(ctx, game, room);
    this.drawPedestals(ctx, game, room);
    this.drawPickups(ctx, game, room);
  }

  private easeOutCubic(t: number): number {
    return 1 - Math.pow(1 - t, 3);
  }

  private wob(seed: number, amp = 1.0): number {
    if (this.wobbleTick === 0) return 0;
    const x = Math.sin(seed * 12.9898 + this.wobbleTick * 78.233) * 43758.5453;
    return ((x - Math.floor(x)) - 0.5) * 2 * amp;
  }

  private drawRoomStatic(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    const theme = DIMENSION_THEMES[game.floor.dimension];
    const isPact = room.type === 'pact';
    const isAllianz = room.type === 'allianz';
    const isSecret = room.type === 'secret';
    const isShop = room.type === 'shop';
    const tripLevel = this.getTripLevel(game);

    // Outer 2.5D Wall Backdrop
    ctx.fillStyle = isPact ? '#24121a' : isAllianz ? '#1d2f3b' : isShop ? '#1b0d29' : isSecret ? '#1c2529' : theme.wallFill;
    ctx.fillRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);

    // 2.5D Visible Top Wall Front & Bevel Trim
    ctx.fillStyle = isPact ? '#3e1a27' : isAllianz ? '#2e4e61' : isShop ? '#2e1645' : theme.wallFront;
    ctx.fillRect(TILE_SIZE - 8, 12, ROOM_WIDTH - (TILE_SIZE - 8) * 2, TILE_SIZE - 12);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.strokeRect(3, 3, ROOM_WIDTH - 6, ROOM_HEIGHT - 6);

    ctx.fillStyle = isPact ? '#522232' : isAllianz ? '#5cb8d4' : isShop ? '#562980' : theme.wallTrim;
    ctx.fillRect(TILE_SIZE - 6, TILE_SIZE - 6, ROOM_WIDTH - (TILE_SIZE - 6) * 2, ROOM_HEIGHT - (TILE_SIZE - 6) * 2);
    ctx.strokeRect(TILE_SIZE - 6, TILE_SIZE - 6, ROOM_WIDTH - (TILE_SIZE - 6) * 2, ROOM_HEIGHT - (TILE_SIZE - 6) * 2);

    // Dimension North-Wall Gags (skip in Pact, Allianz, and Shop so Shop neon signs own the wall cleanly!)
    if (!isPact && !isAllianz && !isShop) {
      this.drawNorthWallGags(ctx, game, room);
    }

    // Interior Checkerboard Tiles + Undulating Iridescent Chromatic Wave-Tints!
    for (let r = 1; r < ROOM_ROWS - 1; r++) {
      for (let c = 1; c < ROOM_COLS - 1; c++) {
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        const alt = (r + c) % 2 === 0;
        ctx.fillStyle = isPact
          ? alt ? '#331722' : '#2a121b'
          : isAllianz
            ? alt ? '#2e4a57' : '#263f4a'
            : isShop
              ? alt ? '#241436' : '#1d0f2b'
              : isSecret
                ? alt ? '#2b383e' : '#253136'
                : alt
                  ? theme.floorTileA
                  : theme.floorTileB;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

        // Undulating iridescent chromatic wave-tint breathing across floor tiles!
        if (tripLevel > 0.03) {
          const wave = Math.sin(game.time * 3 + r * 0.7 + c * 0.6);
          const tileHue = (game.time * 44 + r * 24 + c * 28 + wave * 34) % 360;
          const tileAlpha = clampAlpha((0.035 + (wave * 0.5 + 0.5) * 0.075) * tripLevel);
          ctx.fillStyle = `hsla(${tileHue}, 92%, 58%, ${tileAlpha})`;
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        }

        // Dim 1: Bolted steel deck bevels & industrial lab seams!
        if (game.floor.dimension === 1 && !isPact && !isAllianz && !isSecret && !isShop) {
          // Top-left crisp highlight bevel
          ctx.strokeStyle = 'rgba(195, 240, 215, 0.13)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x + 1.5, y + TILE_SIZE - 2);
          ctx.lineTo(x + 1.5, y + 1.5);
          ctx.lineTo(x + TILE_SIZE - 2, y + 1.5);
          ctx.stroke();

          // Bottom-right shadow bevel
          ctx.strokeStyle = 'rgba(8, 14, 12, 0.34)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x + TILE_SIZE - 1.5, y + 2);
          ctx.lineTo(x + TILE_SIZE - 1.5, y + TILE_SIZE - 1.5);
          ctx.lineTo(x + 2, y + TILE_SIZE - 1.5);
          ctx.stroke();

          // Subtle corner steel rivets on alternating plates
          if (alt) {
            ctx.fillStyle = 'rgba(12, 16, 18, 0.38)';
            for (const [rx, ry] of [
              [x + 5, y + 5],
              [x + TILE_SIZE - 5, y + 5],
              [x + 5, y + TILE_SIZE - 5],
              [x + TILE_SIZE - 5, y + TILE_SIZE - 5],
            ]) {
              ctx.beginPath();
              ctx.arc(rx, ry, 1.3, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        ctx.strokeStyle = 'rgba(12, 16, 18, 0.28)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);

        // Desaturated subtle floor details (NEVER confused with green acid puddles — Agent 2 fix!)
        const decorHash = room.decorSeed + r * 7 + c * 13;
        if (decorHash % 13 === 0) {
          if (game.floor.dimension === 2) {
            const pulse = clampAlpha(0.22 + Math.sin(game.time * 2.5 + r + c) * 0.08);
            ctx.strokeStyle = `rgba(170, 52, 84, ${pulse})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x + 6, y + 12);
            ctx.quadraticCurveTo(x + 20, y + 26, x + 34, y + 14);
            ctx.stroke();
          } else if (game.floor.dimension === 3) {
            ctx.fillStyle = 'rgba(244, 204, 62, 0.1)';
            ctx.fillRect(x + 5, y + 32, TILE_SIZE - 10, 3);
          } else {
            // Bolted lab drainage grate / access hatch
            ctx.fillStyle = 'rgba(12, 18, 16, 0.28)';
            ctx.fillRect(x + 8, y + 8, 24, 24);
            ctx.strokeStyle = 'rgba(12, 16, 18, 0.45)';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(x + 8, y + 8, 24, 24);
            ctx.fillStyle = 'rgba(12, 16, 18, 0.42)';
            for (let s = 0; s < 3; s++) {
              ctx.fillRect(x + 11, y + 12 + s * 6, 18, 2.5);
            }
          }
        } else if (game.floor.dimension === 1 && !isPact && !isAllianz && !isSecret && !isShop && decorHash % 19 === 0) {
          // Bolted steel seam panel with subtle diagonal plate split
          ctx.strokeStyle = 'rgba(12, 16, 18, 0.34)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x + 6, y + 20);
          ctx.lineTo(x + TILE_SIZE - 6, y + 20);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(195, 240, 215, 0.12)';
          ctx.beginPath();
          ctx.moveTo(x + 6, y + 21.5);
          ctx.lineTo(x + TILE_SIZE - 6, y + 21.5);
          ctx.stroke();
        }
      }
    }

    // 2.5D Inner Wall Ambient-Occlusion Drop Shadow on Floor!
    const topGrad = ctx.createLinearGradient(0, TILE_SIZE, 0, TILE_SIZE + 22);
    topGrad.addColorStop(0, 'rgba(0,0,0,0.42)');
    topGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(TILE_SIZE, TILE_SIZE, ROOM_WIDTH - TILE_SIZE * 2, 22);

    // v5.0 Breathing Sacred-Geometry Fractal Mandala / Kaleidoscope Floor Overlay!
    this.drawSacredKaleidoscopeFloor(ctx, game, tripLevel);

    // Dripping Neon Melting-Paint Wall-Ooze along top inner wall trim!
    if (!isShop) {
      this.drawMeltingWallOoze(ctx, game, tripLevel);
    }

    // Distinct Special Room Environmental Storytelling!
    if (room.type === 'start') {
      this.drawStartRoomChalk(ctx, game);
    } else if (room.type === 'treasure') {
      this.drawTreasureSpotlight(ctx, game);
    } else if (room.type === 'shop') {
      this.drawShopScene(ctx, game, room);
    } else if (room.type === 'arcade') {
      this.drawArcadeRug(ctx);
    } else if (room.type === 'pact') {
      this.drawPactAltar(ctx, game);
    } else if (room.type === 'allianz') {
      this.drawAllianzSanctum(ctx, game);
    } else if (room.type === 'mutation_lab') {
      this.drawMutationLabScene(ctx, game, room);
    } else if (room.type === 'warp_arena') {
      this.drawWarpArenaVortex(ctx, game, room);
    } else if (room.type === 'flea_market') {
      this.drawFleaMarketScene(ctx, game);
    } else if (room.type === 'glitch') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 126, 41, 0.4)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(TILE_SIZE + 14, TILE_SIZE + 14, ROOM_WIDTH - TILE_SIZE * 2 - 28, ROOM_HEIGHT - TILE_SIZE * 2 - 28);
      ctx.restore();
    } else if (room.type === 'boss') {
      // Warning hazard stripes in boss room corners
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 63, 81, 0.25)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(ROOM_WIDTH * 0.5, ROOM_HEIGHT * 0.5, 78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Active Room Mutator & Psychedelic Floor Ambiance!
    this.drawRoomMutatorFloor(ctx, game, room);

    // Interior Solid / Destructible / Hazard Tiles
    for (let r = 1; r < ROOM_ROWS - 1; r++) {
      for (let c = 1; c < ROOM_COLS - 1; c++) {
        const t = room.tiles[r][c];
        if (t === 'floor') continue;
        this.drawTile(ctx, game, t, c * TILE_SIZE, r * TILE_SIZE, c * 17 + r * 31, c, r);
      }
    }

    this.drawDoors(ctx, game, room);
  }

  private drawNorthWallGags(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    const slots = [82, ROOM_WIDTH - 82];
    ctx.save();

    if (game.floor.dimension === 1) {
      // Exposed riveted basement coolant pipe running along upper lab wall
      ctx.fillStyle = '#3b4f48';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillRect(TILE_SIZE - 4, 21, ROOM_WIDTH - (TILE_SIZE - 4) * 2, 6);
      ctx.strokeRect(TILE_SIZE - 4, 21, ROOM_WIDTH - (TILE_SIZE - 4) * 2, 6);
      ctx.fillStyle = 'rgba(180, 235, 205, 0.24)';
      ctx.fillRect(TILE_SIZE, 22, ROOM_WIDTH - TILE_SIZE * 2, 2);

      // Wall-mounted Bubbling Green/Cyan DNA Specimen Tubes!
      for (let i = 0; i < slots.length; i++) {
        const gx = slots[i];
        const isCyan = (i + room.decorSeed) % 2 === 1;
        const fluidCol = isCyan ? '#2cd6f5' : '#46e83a';
        const deepCol = isCyan ? '#13576e' : '#1b5e20';
        const helixCol = isCyan ? '#d8fbff' : '#d6ff75';

        // Subtle wall glow halo behind tube
        ctx.fillStyle = isCyan ? 'rgba(58, 215, 242, 0.18)' : 'rgba(70, 232, 58, 0.18)';
        ctx.beginPath();
        ctx.arc(gx, 19, 20, 0, Math.PI * 2);
        ctx.fill();

        // Glass cylinder body
        ctx.fillStyle = deepCol;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(gx - 14, 6, 28, 26, 6);
        ctx.fill();
        ctx.stroke();

        // Glowing fluid interior
        ctx.fillStyle = fluidCol;
        ctx.fillRect(gx - 11, 11, 22, 16);

        // DNA double-helix squiggle inside fluid
        ctx.strokeStyle = helixCol;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let s = 0; s <= 12; s += 2) {
          const sy = 12 + s;
          const sx = gx + Math.sin(game.time * 3.4 + s * 0.55 + i * 2) * 5.5;
          if (s === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let s = 0; s <= 12; s += 2) {
          const sy = 12 + s;
          const sx = gx - Math.sin(game.time * 3.4 + s * 0.55 + i * 2) * 5.5;
          if (s === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();

        // Rising animated bubbles inside specimen tube
        for (let b = 0; b < 3; b++) {
          const phase = (game.time * 0.85 + b * 0.34 + i * 0.5) % 1;
          const bx = gx - 6 + b * 6 + Math.sin(game.time * 5 + b) * 1.4;
          const by = 25 - phase * 13;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(1.5, 1.8 - phase * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }

        // Top & bottom chrome caps
        ctx.fillStyle = '#738b83';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.fillRect(gx - 16, 5, 32, 5);
        ctx.strokeRect(gx - 16, 5, 32, 5);
        ctx.fillRect(gx - 16, 27, 32, 5);
        ctx.strokeRect(gx - 16, 27, 32, 5);

        // Glass specular highlight streak
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(gx - 8, 12);
        ctx.lineTo(gx - 8, 25);
        ctx.stroke();
      }

      // Cracked Glowing CRT Monitors flanking the North Door!
      const crtSlots = [146, ROOM_WIDTH - 146];
      for (let i = 0; i < crtSlots.length; i++) {
        const mx = crtSlots[i];
        const flicker = Math.sin(game.time * 17 + i * 4.1) > -0.82;
        const screenGlow = i === 0 ? '#57ff7a' : '#4ce8ff';

        // Heavy retro CRT housing
        ctx.fillStyle = '#4e5d58';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(mx - 19, 7, 38, 24, 4);
        ctx.fill();
        ctx.stroke();

        // Phosphor CRT glass inset
        ctx.fillStyle = flicker ? '#102924' : '#0a1414';
        ctx.fillRect(mx - 15, 10, 26, 17);
        ctx.strokeRect(mx - 15, 10, 26, 17);

        if (flicker) {
          // Animated oscilloscope / sci-fi radar pulse line
          ctx.strokeStyle = screenGlow;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let px = 0; px <= 22; px += 3) {
            const py = 18.5 + Math.sin(game.time * 8 + px * 0.55 + i * 2) * (px === 12 ? 5 : 2.5);
            if (px === 0) ctx.moveTo(mx - 13 + px, py);
            else ctx.lineTo(mx - 13 + px, py);
          }
          ctx.stroke();
        }

        // Sharp glass crack lines!
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(mx + 10, 10);
        ctx.lineTo(mx + 3, 16);
        ctx.lineTo(mx + 6, 20);
        ctx.moveTo(mx + 3, 16);
        ctx.lineTo(mx - 2, 18);
        ctx.stroke();

        // Blinking power LED on right bezel
        ctx.fillStyle = Math.floor(game.time * 4 + i) % 2 === 0 ? '#ff4757' : '#ffe03d';
        ctx.beginPath();
        ctx.arc(mx + 14.5, 22, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    for (let i = 0; i < slots.length; i++) {
      const gx = slots[i];
      if (game.floor.dimension === 2) {
        // Blinking Wall-Embedded Cronenberg Eye!
        const blink = Math.sin(game.time * 1.9 + i * 3.1) > 0.94;
        ctx.fillStyle = '#8c3b50';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(gx, 19, 15, blink ? 3 : 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (!blink) {
          ctx.fillStyle = '#fff9df';
          ctx.beginPath();
          ctx.ellipse(gx, 19, 11, 6.5, 0, 0, Math.PI * 2);
          ctx.fill();
          const look = Math.atan2(game.player.y - 19, game.player.x - gx);
          ctx.fillStyle = '#ef3f51';
          ctx.beginPath();
          ctx.arc(gx + Math.cos(look) * 3, 19 + Math.sin(look) * 2, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Bureaucracy "NR. 0815" Red LED Queue Sign!
        ctx.fillStyle = '#11181a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.fillRect(gx - 22, 9, 44, 19);
        ctx.strokeRect(gx - 22, 9, 44, 19);
        ctx.fillStyle = '#ff4757';
        ctx.font = '700 9px "Chakra Petch", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(i === 0 ? 'NR.0815' : `R-${room.decorSeed % 99}`, gx, 22);
      }
    }
    ctx.restore();
  }

  private drawStartRoomChalk(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    const side = game.meta.settings.leftHanded ? 'RECHTS' : 'LINKS';
    ctx.save();

    // Garage Workbench Silhouette (Upper-Left) — Rick's chaotic lab bench!
    ctx.save();
    ctx.globalAlpha = 0.86;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    // Workbench shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fillRect(48, 64, 114, 10);
    // Wooden bench top & steel frame
    ctx.fillStyle = '#6d4b34';
    ctx.beginPath();
    ctx.roundRect(46, 44, 116, 22, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8b6245';
    ctx.fillRect(49, 46, 110, 6);
    // Blueprint sheet pinned on bench
    ctx.fillStyle = '#2d6f9e';
    ctx.fillRect(54, 48, 34, 14);
    ctx.strokeRect(54, 48, 34, 14);
    ctx.strokeStyle = 'rgba(215, 248, 255, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(68, 55, 4.2, 0, Math.PI * 2);
    ctx.moveTo(76, 51);
    ctx.lineTo(84, 51);
    ctx.moveTo(76, 55);
    ctx.lineTo(84, 55);
    ctx.stroke();
    // Bubbling Portal Fluid Flask on bench
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.fillStyle = '#46e83a';
    ctx.beginPath();
    ctx.moveTo(106, 46);
    ctx.lineTo(112, 46);
    ctx.lineTo(116, 59);
    ctx.lineTo(102, 59);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Wrench & mystery coil silhouette
    ctx.strokeStyle = '#9db3ba';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(126, 57);
    ctx.lineTo(148, 50);
    ctx.stroke();
    ctx.fillStyle = '#f4cc3e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.fillRect(142, 52, 12, 8);
    ctx.strokeRect(142, 52, 12, 8);
    ctx.restore();

    // Garage Cluttered Tool/Specimen Shelf Silhouette (Upper-Right)
    ctx.save();
    ctx.globalAlpha = 0.86;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fillRect(ROOM_WIDTH - 162, 64, 114, 10);
    // Steel garage shelf rack
    ctx.fillStyle = '#47595d';
    ctx.beginPath();
    ctx.roundRect(ROOM_WIDTH - 162, 44, 116, 22, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#62797e';
    ctx.fillRect(ROOM_WIDTH - 159, 46, 110, 5);
    // Cluttered glowing jars & cardboard box on shelf
    const shelfJars: Array<[number, string]> = [
      [ROOM_WIDTH - 150, '#46e83a'],
      [ROOM_WIDTH - 134, '#3ad7f2'],
      [ROOM_WIDTH - 118, '#ff7e29'],
    ];
    for (const [jx, jcol] of shelfJars) {
      ctx.fillStyle = jcol;
      ctx.beginPath();
      ctx.roundRect(jx, 47, 11, 14, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d7e6ea';
      ctx.fillRect(jx + 2, 45, 7, 3);
    }
    // Cardboard "PORTAL-MÜLL" box silhouette
    ctx.fillStyle = '#997248';
    ctx.fillRect(ROOM_WIDTH - 96, 47, 42, 16);
    ctx.strokeRect(ROOM_WIDTH - 96, 47, 42, 16);
    ctx.strokeStyle = '#5c4125';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ROOM_WIDTH - 95, 55);
    ctx.lineTo(ROOM_WIDTH - 55, 55);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(246, 243, 227, 0.38)';
    ctx.textAlign = 'center';
    ctx.font = '700 11px "Chakra Petch", monospace';
    ctx.fillText(`DIMENSION ${game.floor.code} · ${game.floor.name.toUpperCase()}`, ROOM_WIDTH * 0.5, 96);
    ctx.font = '700 10px "Chakra Petch", monospace';
    ctx.fillText(`${side}: LAUFEN & AUSWEICHEN · AUTO-FEUER AKTIV`, ROOM_WIDTH * 0.5, 405);
    ctx.fillText('BLINK DURCH KUGELN = RISS-KONTER! · BOMBE = GEHEIMWÄNDE', ROOM_WIDTH * 0.5, 425);
    ctx.fillText(`SEED: ${game.seedText}${game.difficulty === 'chaos' ? ' · SOFORT ELDEN 2000µg' : ''}`, ROOM_WIDTH * 0.5, 446);
    ctx.restore();
  }

  private drawMiniTutorialChecklist(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    const step = game.tutorialStep;
    const msg =
      step === 0
        ? '1/3  Bewege dich mit dem Stick'
        : step === 1
          ? '2/3  Tippe auf den großen BLINK-Button!'
          : '3/3  Geh durch eine Tür — Auto-Feuer startet selbst!';
    ctx.save();
    ctx.fillStyle = 'rgba(20, 32, 24, 0.9)';
    ctx.strokeStyle = '#46e83a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(48, 52, ROOM_WIDTH - 96, 28, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c8ff57';
    ctx.font = '700 10.5px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(msg, ROOM_WIDTH * 0.5, 70);
    ctx.restore();
  }

  private drawTreasureSpotlight(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    const cx = ROOM_WIDTH * 0.5;
    const cy = 6.5 * TILE_SIZE;
    ctx.save();
    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 105);
    grad.addColorStop(0, 'rgba(244, 204, 62, 0.28)');
    grad.addColorStop(1, 'rgba(244, 204, 62, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 105, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 204, 62, 0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(4, 62 + Math.sin(game.time * 2.5) * 3), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawShopScene(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    ctx.save();
    const t = game.time;
    const baseHue = (t * 68) % 360;
    const neonFlickerA = Math.sin(t * 23) > -0.84 ? 1 : 0.45;
    const neonFlickerB = Math.sin(t * 17.5 + 1.9) > -0.82 ? 1 : 0.4;
    const neonPulse = 0.76 + Math.sin(t * 5.4) * 0.18;

    // 1. UV-Blacklight Ambient Floor Wash across BLORGS KOSMO-APOTHEKE!
    const bx = 2.35 * TILE_SIZE;
    const by = 2.85 * TILE_SIZE;
    const uvWash = ctx.createRadialGradient(ROOM_WIDTH * 0.5, 5.8 * TILE_SIZE, 24, ROOM_WIDTH * 0.5, 5.8 * TILE_SIZE, 210);
    uvWash.addColorStop(0, `hsla(${(baseHue + 280) % 360}, 92%, 44%, ${clampAlpha(0.18 * neonPulse)})`);
    uvWash.addColorStop(0.55, `hsla(${(baseHue + 190) % 360}, 92%, 40%, ${clampAlpha(0.1 * neonPulse)})`);
    uvWash.addColorStop(1, 'rgba(20, 6, 38, 0)');
    ctx.fillStyle = uvWash;
    ctx.fillRect(TILE_SIZE, TILE_SIZE, ROOM_WIDTH - TILE_SIZE * 2, ROOM_HEIGHT - TILE_SIZE * 2);

    // 2. Flickering Neon Signs mounted cleanly on Upper Wall (clear of North Door 195..245 & machines!)
    // Left Wall Sign: "BLORGS APOTHEKE · 1000µg"
    ctx.save();
    const leftGlow = ctx.createRadialGradient(118, 23, 6, 118, 23, 66);
    leftGlow.addColorStop(0, `rgba(255, 71, 209, ${clampAlpha(0.32 * neonFlickerA)})`);
    leftGlow.addColorStop(1, 'rgba(255, 71, 209, 0)');
    ctx.fillStyle = leftGlow;
    ctx.fillRect(42, 6, 152, 42);

    ctx.fillStyle = '#130721';
    ctx.strokeStyle = neonFlickerA > 0.6 ? `hsl(${(baseHue + 300) % 360}, 98%, 64%)` : '#63296e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(45, 13, 146, 19, 4.5);
    ctx.fill();
    ctx.stroke();
    ctx.font = '800 7.6px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = neonFlickerA > 0.6 ? '#ffb8f8' : '#7f548a';
    ctx.fillText('BLORGS APOTHEKE · 1000µg', 118, 22.8);
    ctx.restore();

    // Right Wall Sign: "KEIN REZEPT!"
    ctx.save();
    const rightGlow = ctx.createRadialGradient(322, 23, 6, 322, 23, 62);
    rightGlow.addColorStop(0, `rgba(70, 232, 58, ${clampAlpha(0.28 * neonFlickerB)})`);
    rightGlow.addColorStop(1, 'rgba(58, 215, 242, 0)');
    ctx.fillStyle = rightGlow;
    ctx.fillRect(248, 6, 148, 42);

    ctx.fillStyle = '#0c1c1e';
    ctx.strokeStyle = neonFlickerB > 0.6 ? '#46e83a' : '#266134';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(256, 13, 134, 19, 4.5);
    ctx.fill();
    ctx.stroke();
    ctx.font = '800 8.5px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = neonFlickerB > 0.6 ? '#c8ff57' : '#588547';
    ctx.fillText('KEIN REZEPT!', 323, 22.8);
    ctx.restore();

    // 3. Back-Wall Apothecary Shelves (y = 43..68, left 46..184 & right 256..394 — clear of door, Blorg & machines!)
    const drawApothecaryShelf = (sx: number, sw: number, isRight: boolean) => {
      ctx.save();
      // Shelf ambient UV under-glow
      ctx.fillStyle = isRight ? 'rgba(58, 215, 242, 0.16)' : 'rgba(196, 107, 255, 0.18)';
      ctx.fillRect(sx - 2, 42, sw + 4, 27);

      // Dark mahogany-violet shelf backing & plank
      ctx.fillStyle = '#241236';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.roundRect(sx, 43, sw, 22, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#472566';
      ctx.fillRect(sx + 2, 60, sw - 4, 4.5);
      // Glowing UV neon trim under shelf lip
      ctx.strokeStyle = isRight ? '#3ad7f2' : '#ff47d1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx + 4, 65.5);
      ctx.lineTo(sx + sw - 4, 65.5);
      ctx.stroke();

      // Glowing specimen jars (left slots)
      const jarCols = isRight ? ['#3ad7f2', '#ff47d1'] : ['#46e83a', '#3ad7f2'];
      for (let j = 0; j < 2; j++) {
        const jx = sx + 10 + j * 22;
        ctx.fillStyle = jarCols[j];
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(jx, 46, 14, 15, 3.5);
        ctx.fill();
        ctx.stroke();
        // Tiny floating eyeball or spore inside specimen jar
        const jBob = Math.sin(t * 3.8 + j * 2 + (isRight ? 1 : 0)) * 1.4;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(jx + 7, 53.5 + jBob, 3.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ef3f51';
        ctx.beginPath();
        ctx.arc(jx + 7.4, 53.5 + jBob, 1.3, 0, Math.PI * 2);
        ctx.fill();
        // Lid
        ctx.fillStyle = '#9bb3bf';
        ctx.fillRect(jx + 2, 44.5, 10, 2.5);
      }

      // Glowing Alien Mushrooms (mid slot)
      const mx = sx + 64;
      ctx.fillStyle = '#e8d9ff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.fillRect(mx - 2.5, 53, 5, 8);
      ctx.strokeRect(mx - 2.5, 53, 5, 8);
      ctx.fillStyle = isRight ? '#ff47d1' : '#c46bff';
      ctx.beginPath();
      ctx.arc(mx, 53.5, 7.5, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe03d';
      ctx.beginPath();
      ctx.arc(mx - 3, 50.5, 1.4, 0, Math.PI * 2);
      ctx.arc(mx + 2.6, 51.2, 1.2, 0, Math.PI * 2);
      ctx.fill();

      // Stacked Neon Acid Blotter-Sheets (mid-right slot)
      const blx = sx + 80;
      ctx.fillStyle = '#fff5b8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.fillRect(blx, 48, 17, 13);
      ctx.strokeRect(blx, 48, 17, 13);
      for (let br = 0; br < 2; br++) {
        for (let bc = 0; bc < 3; bc++) {
          const bHue = (baseHue + br * 90 + bc * 55 + (isRight ? 140 : 0)) % 360;
          ctx.fillStyle = `hsl(${bHue}, 96%, 60%)`;
          ctx.fillRect(blx + 1.6 + bc * 4.8, 49.6 + br * 5.2, 4, 4.2);
        }
      }

      // Bubbling Purple Erlenmeyer Flask (right slot)
      const fx = sx + sw - 22;
      ctx.fillStyle = '#9b30ff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(fx + 4, 45);
      ctx.lineTo(fx + 9, 45);
      ctx.lineTo(fx + 14, 60);
      ctx.lineTo(fx - 1, 60);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Rising animated purple/lime flask bubbles!
      for (let b = 0; b < 2; b++) {
        const bPh = (t * 1.3 + b * 0.5 + (isRight ? 0.3 : 0)) % 1;
        ctx.fillStyle = b % 2 === 0 ? '#d2ff57' : '#f2c4ff';
        ctx.beginPath();
        ctx.arc(fx + 6.5 + Math.sin(t * 6 + b) * 1.6, 56 - bPh * 13, Math.max(1, 2.0 - bPh * 0.7), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };
    drawApothecaryShelf(46, 136, false);
    drawApothecaryShelf(258, 136, true);

    // 4. Psychedelic UV-Blacklight Warped Checker/Diamond Neon Carpet under Wares!
    const rx = 1.65 * TILE_SIZE;
    const ry = 5.1 * TILE_SIZE;
    const rw = 7.75 * TILE_SIZE;
    const rh = 2.95 * TILE_SIZE;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 12);
    ctx.clip();

    // Deep UV-blacklight backdrop
    ctx.fillStyle = '#17072b';
    ctx.fillRect(rx, ry, rw, rh);

    // Warped animated psychedelic diamond/checker tiles!
    const cols = 10;
    const rows = 5;
    const cellW = rw / cols;
    const cellH = rh / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cxCell = rx + (c + 0.5) * cellW + Math.sin(t * 2.8 + r * 0.9 + c * 0.6) * 2.8;
        const cyCell = ry + (r + 0.5) * cellH + Math.cos(t * 2.4 + c * 0.8 - r * 0.7) * 2.4;
        const isAlt = (r + c) % 2 === 0;
        const tileHue = (baseHue + c * 22 + r * 36) % 360;
        ctx.fillStyle = isAlt
          ? `hsla(${tileHue}, 92%, 52%, 0.24)`
          : `hsla(${(tileHue + 135) % 360}, 92%, 44%, 0.14)`;
        ctx.beginPath();
        ctx.moveTo(cxCell, cyCell - cellH * 0.54);
        ctx.lineTo(cxCell + cellW * 0.54, cyCell);
        ctx.lineTo(cxCell, cyCell + cellH * 0.54);
        ctx.lineTo(cxCell - cellW * 0.54, cyCell);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();

    // Double animated hue-shifting UV neon trim around the carpet!
    ctx.strokeStyle = `hsl(${(baseHue + 295) % 360}, 98%, 62%)`;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 12);
    ctx.stroke();
    ctx.strokeStyle = `hsl(${(baseHue + 185) % 360}, 98%, 66%)`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.roundRect(rx + 5, ry + 5, rw - 10, rh - 10, 9);
    ctx.stroke();
    ctx.setLineDash([]);

    // 5. Glowing Individual Neon Display-Tray Halos under EVERY Shop Pedestal & Pickup!
    for (const ped of room.pedestals) {
      if (ped.taken) continue;
      const pDef = ped.itemKind === 'passive' ? PASSIVE_BY_ID[ped.itemId] : undefined;
      const isCursed = Boolean(pDef?.cursedTradeoff);
      const isHeartDeal = Boolean(ped.priceHearts);
      const trayY = ped.y + 8;

      ctx.save();
      if (isHeartDeal) {
        // Crimson Blood-Rune Halo for Heart-Deal!
        const bPulse = 0.5 + 0.5 * Math.sin(t * 7.2 + ped.id);
        const hGlow = ctx.createRadialGradient(ped.x, trayY, 5, ped.x, trayY, 34);
        hGlow.addColorStop(0, `rgba(255, 46, 99, ${clampAlpha(0.45 + bPulse * 0.18)})`);
        hGlow.addColorStop(1, 'rgba(255, 46, 99, 0)');
        ctx.fillStyle = hGlow;
        ctx.beginPath();
        ctx.arc(ped.x, trayY, 34, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(ped.x, trayY);
        ctx.rotate(t * 1.4);
        ctx.strokeStyle = '#ff2e63';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let n = 0; n < 4; n++) {
          const na = (n * Math.PI) * 0.5;
          ctx.fillStyle = '#ff99b3';
          ctx.beginPath();
          ctx.arc(Math.cos(na) * 24, Math.sin(na) * 24, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (isCursed) {
        // Pulsing Violet-Gold Danger Case for Cursed Risk-Substance!
        const cPulse = 0.5 + 0.5 * Math.sin(t * 8.4 + ped.id);
        const cGlow = ctx.createRadialGradient(ped.x, trayY, 5, ped.x, trayY, 34);
        cGlow.addColorStop(0, `rgba(255, 224, 61, ${clampAlpha(0.32 + cPulse * 0.14)})`);
        cGlow.addColorStop(0.55, `rgba(196, 107, 255, ${clampAlpha(0.38 + cPulse * 0.14)})`);
        cGlow.addColorStop(1, 'rgba(196, 107, 255, 0)');
        ctx.fillStyle = cGlow;
        ctx.beginPath();
        ctx.arc(ped.x, trayY, 34, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(42, 14, 66, 0.65)';
        ctx.strokeStyle = cPulse > 0.5 ? '#ffe03d' : '#c46bff';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(ped.x - 24, trayY - 14, 48, 28, 7);
        ctx.fill();
        ctx.stroke();
      } else {
        // Toxic Green Neon Display-Tray Halo for Normal Substance!
        const gPulse = 0.5 + 0.5 * Math.sin(t * 5.8 + ped.id);
        const nGlow = ctx.createRadialGradient(ped.x, trayY, 4, ped.x, trayY, 31);
        nGlow.addColorStop(0, `rgba(70, 232, 58, ${clampAlpha(0.42 + gPulse * 0.14)})`);
        nGlow.addColorStop(1, 'rgba(70, 232, 58, 0)');
        ctx.fillStyle = nGlow;
        ctx.beginPath();
        ctx.arc(ped.x, trayY, 31, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#57ff5a';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(ped.x, trayY, 23, 12.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const pk of room.pickups) {
      const isHeartPk = pk.kind === 'heart_full' || pk.kind === 'heart_half';
      const isShieldPk = pk.kind === 'shield_heart';
      const trayCol = isHeartPk ? '#ff2e63' : isShieldPk ? '#3ad7f2' : '#46e83a';
      const pkPulse = 0.5 + 0.5 * Math.sin(t * 6.2 + pk.id);
      ctx.save();
      ctx.globalAlpha = clampAlpha(0.32 + pkPulse * 0.14);
      ctx.fillStyle = trayCol;
      ctx.beginPath();
      ctx.ellipse(pk.x, pk.y + 6, 16, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.78;
      ctx.strokeStyle = trayCol;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(pk.x, pk.y + 6, 14.5, 7.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Full-Body Blorg behind Sleek Neon-Lit Back-Alley Apothecary Counter!
    drawShopkeeperBlorgBody(ctx, bx, by, t, true);

    // Sleek dark-obsidian & UV-chrome neon apothecary counter right in front of Blorg
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.fillRect(bx - 39, by + 35, 80, 6);

    ctx.fillStyle = '#1f1333';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(bx - 42, by + 17, 84, 21, 5);
    ctx.fill();
    ctx.stroke();

    // Glossy amethyst counter top edge
    ctx.fillStyle = '#3d2463';
    ctx.fillRect(bx - 39, by + 19, 78, 5);

    // Animated UV neon under-bar along counter front
    ctx.strokeStyle = `hsl(${(baseHue + 185) % 360}, 98%, 64%)`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(bx - 37, by + 36);
    ctx.lineTo(bx + 37, by + 36);
    ctx.stroke();

    // Tiny glowing apothecary vials sitting along the counter top!
    const counterVials: Array<[number, string, number]> = [
      [-32, '#46e83a', 8],
      [-24, '#ff47d1', 6.5],
      [22, '#3ad7f2', 7.5],
      [30, '#ffe03d', 6],
    ];
    for (const [vxOff, vCol, vh] of counterVials) {
      ctx.fillStyle = vCol;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(bx + vxOff - 2.4, by + 18 - vh, 4.8, vh + 1, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx + vxOff - 1.2, by + 19 - vh, 1.2, Math.max(1.5, vh * 0.45));
    }

    ctx.font = '800 7.2px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9ff6ff';
    ctx.fillText('BLORGS KOSMO-APOTHEKE', bx, by + 31.5);
    ctx.restore();

    // 7. Rising Soft Purple / Cyan Psychedelic Incense Smoke Wisps drifting upward!
    for (let wIdx = 0; wIdx < 10; wIdx++) {
      const ph = (t * (0.28 + (wIdx % 3) * 0.08) + wIdx * 0.13) % 1;
      const anchorX = wIdx < 4 ? bx - 12 + wIdx * 18 : rx + 24 + ((wIdx - 4) * (rw - 48)) / 5;
      const wx = anchorX + Math.sin(t * 2.4 + wIdx * 1.7 + ph * 5) * (8 + ph * 10);
      const wy = (wIdx < 4 ? by + 8 : ry + rh - 10) - ph * 86;
      const wr = Math.max(2, 4.5 + ph * 9.5);
      ctx.save();
      ctx.globalAlpha = clampAlpha(Math.sin(ph * Math.PI) * 0.22);
      ctx.fillStyle = wIdx % 2 === 0 ? '#c46bff' : '#3ad7f2';
      ctx.beginPath();
      ctx.arc(wx, wy, wr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawArcadeRug(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = 'rgba(244, 204, 62, 0.12)';
    ctx.strokeStyle = 'rgba(244, 204, 62, 0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(2.2 * TILE_SIZE, 5.2 * TILE_SIZE, 6.6 * TILE_SIZE, 2.8 * TILE_SIZE, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(244, 204, 62, 0.45)';
    ctx.font = '700 10px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MULTIVERSUMS-SPIELHALLE', ROOM_WIDTH * 0.5, 4.9 * TILE_SIZE);
    ctx.restore();
  }

  private drawPactAltar(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    const cx = ROOM_WIDTH * 0.5;
    const cy = 3.2 * TILE_SIZE;
    ctx.save();
    // Crimson rune circle
    ctx.strokeStyle = 'rgba(239, 63, 81, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, 6.8 * TILE_SIZE, 94, 0, Math.PI * 2);
    ctx.stroke();

    // Flickering altar candles
    for (const sx of [-52, 52]) {
      ctx.fillStyle = '#e8dec5';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillRect(cx + sx - 4, cy + 8, 8, 16);
      ctx.strokeRect(cx + sx - 4, cy + 8, 8, 16);
      ctx.fillStyle = '#ff7e29';
      ctx.beginPath();
      ctx.ellipse(cx + sx, cy + 3, 4.5, Math.max(0.5, 6.5 + Math.sin(game.time * 14 + sx) * 1.5), 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Full-Body Hooded Cosmic Pact Broker (characterArt.ts)!
    drawPactBrokerBody(ctx, cx, cy, game.time);
    ctx.restore();
  }

  private drawAllianzSanctum(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    const cx = ROOM_WIDTH * 0.5;
    const cy = 6.8 * TILE_SIZE;
    ctx.save();
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 120);
    grad.addColorStop(0, 'rgba(255, 241, 153, 0.28)');
    grad.addColorStop(1, 'rgba(58, 215, 242, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 120, 0, Math.PI * 2);
    ctx.fill();

    // Soft glowing Federation Emblem aureole behind Dr. Allianz
    const docY = 3.15 * TILE_SIZE;
    const sy = docY - 6 + Math.sin(game.time * 2.8) * 2.5;
    ctx.save();
    ctx.globalAlpha = 0.52;
    ctx.fillStyle = '#ffe875';
    ctx.strokeStyle = '#3ad7f2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + game.time * 0.35;
      const r = i % 2 === 0 ? 27 : 13;
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, sy + Math.sin(a) * r);
      else ctx.lineTo(cx + Math.cos(a) * r, sy + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Full-Body Allianz Sanctum Doctor NPC (characterArt.ts)!
    drawAllianzDocBody(ctx, cx, docY, game.time);
    ctx.restore();
  }

  private drawMutationLabScene(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    ctx.save();
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 4.2);

    // Glowing Bio-Violet & Hazard Lab Warning Stripes along top & bottom interior margins!
    const drawWarningBand = (by: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(TILE_SIZE + 8, by, ROOM_WIDTH - TILE_SIZE * 2 - 16, 10);
      ctx.clip();
      ctx.fillStyle = 'rgba(196, 107, 255, 0.22)';
      ctx.fillRect(TILE_SIZE + 8, by, ROOM_WIDTH - TILE_SIZE * 2 - 16, 10);
      ctx.fillStyle = `rgba(255, 224, 61, ${Math.max(0, Math.min(1, 0.34 + pulse * 0.18))})`;
      for (let sx = TILE_SIZE; sx < ROOM_WIDTH - TILE_SIZE; sx += 22) {
        ctx.beginPath();
        ctx.moveTo(sx, by + 10);
        ctx.lineTo(sx + 9, by + 10);
        ctx.lineTo(sx + 17, by);
        ctx.lineTo(sx + 8, by);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(196, 107, 255, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(TILE_SIZE + 8, by, ROOM_WIDTH - TILE_SIZE * 2 - 16, 10);
    };
    drawWarningBand(TILE_SIZE + 8);
    drawWarningBand(ROOM_HEIGHT - TILE_SIZE - 18);

    // Glowing Bio-Violet Floor Containment Rings under both pedestals!
    const spots =
      room.pedestals.length > 0
        ? room.pedestals.map((p) => ({ x: p.x, y: p.y + 4 }))
        : [
            { x: ROOM_WIDTH * 0.32, y: ROOM_HEIGHT * 0.52 },
            { x: ROOM_WIDTH * 0.68, y: ROOM_HEIGHT * 0.52 },
          ];

    // Power conduit line linking pedestals
    if (spots.length >= 2) {
      ctx.strokeStyle = `rgba(196, 107, 255, ${Math.max(0, Math.min(1, 0.32 + pulse * 0.2))})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(spots[0].x, spots[0].y);
      ctx.lineTo(spots[1].x, spots[1].y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      const glow = ctx.createRadialGradient(sp.x, sp.y, 6, sp.x, sp.y, 50);
      glow.addColorStop(0, `rgba(196, 107, 255, ${Math.max(0, Math.min(1, 0.34 + pulse * 0.12))})`);
      glow.addColorStop(0.65, 'rgba(136, 240, 38, 0.14)');
      glow.addColorStop(1, 'rgba(196, 107, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 50, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(game.time * (i % 2 === 0 ? 1.1 : -1.1));
      ctx.strokeStyle = 'rgba(196, 107, 255, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([9, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, 36 + Math.sin(game.time * 4 + i) * 2), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(184, 255, 71, 0.52)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Crisp "RISIKO-LABOR · 2× ÜBERLEGEN!" Floor Stencil!
    ctx.font = '800 11px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(232, 185, 255, 0.62)';
    ctx.fillText('RISIKO-LABOR · 2× ÜBERLEGEN!', ROOM_WIDTH * 0.5, 3.1 * TILE_SIZE);
    ctx.font = '700 9px "Chakra Petch", monospace';
    ctx.fillStyle = 'rgba(255, 224, 61, 0.5)';
    ctx.fillText('MUTATIONS-ROULETTE · NUR EIN PODEST WÄHLBAR', ROOM_WIDTH * 0.5, 9.65 * TILE_SIZE);

    // Crazy 3-Armed Mutation Lab Scientist watching over the lab!
    const sx = 2.2 * TILE_SIZE;
    const sy = 2.75 * TILE_SIZE;
    const sciGlow = ctx.createRadialGradient(sx, sy + 6, 5, sx, sy + 6, 38);
    sciGlow.addColorStop(0, `rgba(184, 255, 71, ${clampAlpha(0.24 + pulse * 0.1)})`);
    sciGlow.addColorStop(0.6, 'rgba(196, 107, 255, 0.14)');
    sciGlow.addColorStop(1, 'rgba(196, 107, 255, 0)');
    ctx.fillStyle = sciGlow;
    ctx.beginPath();
    ctx.arc(sx, sy + 6, 38, 0, Math.PI * 2);
    ctx.fill();

    drawMutationScientistBody(ctx, sx, sy, game.time);
    ctx.restore();
  }

  private drawWarpArenaVortex(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    const vc = room.vortexCenter ?? { x: ROOM_WIDTH * 0.5, y: ROOM_HEIGHT * 0.5, radius: 52 };
    const cx = vc.x;
    const cy = vc.y;
    const baseR = Math.max(24, vc.radius);

    ctx.save();
    // Outer cosmic gravity distortion glow
    const haloR = Math.max(30, baseR * 1.95);
    const halo = ctx.createRadialGradient(cx, cy, baseR * 0.2, cx, cy, haloR);
    halo.addColorStop(0, 'rgba(6, 3, 14, 0.92)');
    halo.addColorStop(0.36, 'rgba(130, 38, 214, 0.44)');
    halo.addColorStop(0.66, 'rgba(58, 215, 242, 0.22)');
    halo.addColorStop(1, 'rgba(196, 107, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Rotating spiral accretion disk in violet, cyan & gold!
    ctx.save();
    ctx.translate(cx, cy);
    const armCols = ['#c46bff', '#3ad7f2', '#ffe03d', '#ff47d1', '#3ad7f2', '#c46bff'];
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 6; arm++) {
      const startA = game.time * 2.4 + (arm * Math.PI * 2) / 6;
      ctx.strokeStyle = armCols[arm];
      ctx.lineWidth = arm % 2 === 0 ? 3.2 : 2.2;
      ctx.globalAlpha = arm % 2 === 0 ? 0.72 : 0.55;
      ctx.beginPath();
      for (let step = 0; step <= 14; step++) {
        const f = step / 14;
        const rr = baseR * 0.34 + f * (baseR * 1.25);
        const aa = startA + f * 2.15;
        const px = Math.cos(aa) * rr;
        const py = Math.sin(aa) * rr * 0.86;
        if (step === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Tilted pulsing golden-cyan accretion ring ellipses
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = '#ffe03d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(6, baseR * 0.96), Math.max(4, baseR * 0.48), game.time * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#3ad7f2';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(6, baseR * 0.78), Math.max(4, baseR * 0.42), -game.time * 0.85, 0, Math.PI * 2);
    ctx.stroke();

    // Twinkling stars sucked inward along spiral trajectories!
    for (let s = 0; s < 16; s++) {
      const ph = (game.time * 0.55 + s * 0.173) % 1;
      const rr = Math.max(4, (1 - ph) * (baseR * 1.72) + baseR * 0.22);
      const aa = s * 2.39996 + ph * 4.4 + game.time * 0.9;
      const sx = Math.cos(aa) * rr;
      const sy = Math.sin(aa) * rr * 0.88;
      const sr = Math.max(1, (1 - ph * 0.55) * (s % 3 === 0 ? 2.4 : 1.5));
      ctx.globalAlpha = Math.max(0, Math.min(1, Math.sin(ph * Math.PI) * 0.95));
      ctx.fillStyle = s % 3 === 0 ? '#ffe03d' : s % 3 === 1 ? '#8ef5ff' : '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Deep pitch-black Space Black Hole Event Horizon core!
    ctx.globalAlpha = 1;
    const coreR = Math.max(8, baseR * 0.4 + Math.sin(game.time * 6) * 1.4);
    ctx.fillStyle = '#05030b';
    ctx.strokeStyle = '#3ad7f2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#c46bff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(4, coreR + 3.5), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.font = '800 10px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(218, 150, 255, 0.5)';
    ctx.fillText('CHAOS-KARUSSELL · GRAVITATIONS-STRUDEL', ROOM_WIDTH * 0.5, 2.05 * TILE_SIZE);
    ctx.restore();
  }

  private drawFleaMarketScene(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    ctx.save();
    const flicker = Math.sin(game.time * 19) > -0.88 ? 1 : 0.42;

    // Warm molten furnace ambient floor wash
    const wash = ctx.createRadialGradient(ROOM_WIDTH * 0.5, 6.2 * TILE_SIZE, 18, ROOM_WIDTH * 0.5, 6.2 * TILE_SIZE, 148);
    wash.addColorStop(0, `rgba(255, 138, 41, ${Math.max(0, Math.min(1, 0.24 * flicker))})`);
    wash.addColorStop(1, 'rgba(255, 138, 41, 0)');
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(ROOM_WIDTH * 0.5, 6.2 * TILE_SIZE, 148, 0, Math.PI * 2);
    ctx.fill();

    // Gritty Neon-Orange Scrapyard Rug!
    const rx = 2.0 * TILE_SIZE;
    const ry = 4.9 * TILE_SIZE;
    const rw = 7.0 * TILE_SIZE;
    const rh = 3.2 * TILE_SIZE;
    ctx.fillStyle = 'rgba(66, 33, 14, 0.62)';
    ctx.strokeStyle = '#ff8a29';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 10);
    ctx.fill();
    ctx.stroke();

    // Corrugated gritty metallic patches & hazard stitching inside rug
    ctx.strokeStyle = 'rgba(255, 224, 61, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.roundRect(rx + 6, ry + 6, rw - 12, rh - 12, 7);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(255, 138, 41, 0.14)';
    ctx.fillRect(rx + 18, ry + 18, 44, 24);
    ctx.fillRect(rx + rw - 68, ry + rh - 42, 48, 22);

    // Floating Molten Scrapyard Sparks drifting upward around the rug!
    for (let s = 0; s < 12; s++) {
      const ph = (game.time * (0.75 + (s % 3) * 0.22) + s * 0.29) % 1;
      const sx = rx + 14 + ((s * 43) % (rw - 28)) + Math.sin(game.time * 7 + s * 2) * 5;
      const sy = ry + rh - ph * (rh + 24);
      const sr = Math.max(1, (2.3 - ph * 1.1));
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, Math.sin(ph * Math.PI) * 0.92));
      ctx.fillStyle = s % 2 === 0 ? '#ffe03d' : '#ff6b21';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Neon "SCHROTT-SCHMELZE" Sign tucked cleanly beside the furnace (clear of top room-entry toasts!)
    ctx.save();
    ctx.fillStyle = '#180d07';
    ctx.strokeStyle = flicker > 0.6 ? '#ff8a29' : '#8c4412';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(256, 152, 114, 17, 4.5);
    ctx.fill();
    ctx.stroke();
    ctx.font = '800 8px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = flicker > 0.6 ? '#ffd87a' : '#9c6c3e';
    ctx.fillText('SCHROTT-SCHMELZE', 313, 163.5);
    ctx.restore();

    ctx.font = '700 9.5px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 184, 92, 0.56)';
    ctx.fillText('SCHROTT-SCHMELZE · 6◉ CHAOS-OFEN!', ROOM_WIDTH * 0.5, ry + rh + 16);

    // Subtle warm scrap-mat & spotlight under the Flea Market Dealer!
    const dx = 2.3 * TILE_SIZE;
    const dy = 2.85 * TILE_SIZE;
    const dealerGlow = ctx.createRadialGradient(dx, dy + 6, 6, dx, dy + 6, 40);
    dealerGlow.addColorStop(0, `rgba(255, 168, 52, ${clampAlpha(0.28 * flicker)})`);
    dealerGlow.addColorStop(1, 'rgba(255, 138, 41, 0)');
    ctx.fillStyle = dealerGlow;
    ctx.beginPath();
    ctx.arc(dx, dy + 6, 40, 0, Math.PI * 2);
    ctx.fill();

    drawFleaDealerBody(ctx, dx, dy, game.time);
    ctx.restore();
  }

  private drawRoomMutatorFloor(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    const isTrippy =
      game.player.spaceTripTimer > 0 ||
      room.mutator === 'lsd_prism' ||
      Boolean(game.player.synergy.mirrorBrain);

    // Subtle psychedelic floor edge glow when Space-Trip / LSD Prism / Mirror Brain is active!
    if (isTrippy) {
      ctx.save();
      const hue = (game.time * 160) % 360;
      const cx = ROOM_WIDTH * 0.5;
      const cy = ROOM_HEIGHT * 0.5;
      const glow = ctx.createRadialGradient(cx, cy, 85, cx, cy, 245);
      glow.addColorStop(0, 'rgba(0, 0, 0, 0)');
      glow.addColorStop(0.72, `hsla(${hue}, 95%, 56%, 0.08)`);
      glow.addColorStop(1, `hsla(${(hue + 120) % 360}, 95%, 58%, 0.2)`);
      ctx.fillStyle = glow;
      ctx.fillRect(TILE_SIZE, TILE_SIZE, ROOM_WIDTH - TILE_SIZE * 2, ROOM_HEIGHT - TILE_SIZE * 2);

      // Faint rotating prismatic floor mandala ring
      ctx.translate(cx, cy);
      ctx.rotate(game.time * 0.55);
      ctx.strokeStyle = `hsla(${(hue + 60) % 360}, 95%, 64%, 0.18)`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, 106, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    const mut = room.mutator;
    if (!mut) return;

    ctx.save();
    const cx = ROOM_WIDTH * 0.5;
    const cy = ROOM_HEIGHT * 0.5;

    if (mut === 'low_grav') {
      // Soft pulsing violet anti-gravity rings etched on the arena floor!
      for (let i = 0; i < 3; i++) {
        const ph = (game.time * 0.45 + i * 0.333) % 1;
        const rr = Math.max(12, 26 + ph * 115);
        ctx.globalAlpha = Math.max(0, Math.min(1, (1 - ph) * 0.28));
        ctx.strokeStyle = i % 2 === 0 ? '#c46bff' : '#78e8ff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (mut === 'hyper_speed') {
      // Electric cyan warp chevron marks pulsing along floor lanes!
      const lanes = [TILE_SIZE * 2.5, ROOM_WIDTH - TILE_SIZE * 2.5];
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2.8;
      for (const lx of lanes) {
        for (let row = 0; row < 5; row++) {
          const ly = TILE_SIZE * 2.5 + row * 72;
          const wave = 0.5 + 0.5 * Math.sin(game.time * 9 - row * 0.9);
          ctx.globalAlpha = Math.max(0, Math.min(1, 0.16 + wave * 0.24));
          ctx.strokeStyle = wave > 0.6 ? '#9ff6ff' : '#3ad7f2';
          ctx.beginPath();
          ctx.moveTo(lx - 10, ly + 6);
          ctx.lineTo(lx, ly - 5);
          ctx.lineTo(lx + 10, ly + 6);
          ctx.stroke();
        }
      }
    } else if (mut === 'puke_monsoon') {
      // Tiny rippling neon-green raindrop floor splashes!
      for (let i = 0; i < 6; i++) {
        const ph = (game.time * 1.45 + i * 0.27) % 1;
        const rx = TILE_SIZE + 26 + ((i * 71 + room.decorSeed * 13) % (ROOM_WIDTH - TILE_SIZE * 2 - 52));
        const ry = TILE_SIZE + 26 + ((i * 97 + room.decorSeed * 19) % (ROOM_HEIGHT - TILE_SIZE * 2 - 52));
        ctx.globalAlpha = Math.max(0, Math.min(1, (1 - ph) * 0.34));
        ctx.strokeStyle = '#88f026';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(rx, ry, Math.max(1.5, 3 + ph * 12), Math.max(1, 1.5 + ph * 6), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (mut === 'blood_chaos') {
      // Glowing crimson chaos pentagram & arcane double-ring on floor!
      const pulse = 0.22 + Math.abs(Math.sin(game.time * 4.2)) * 0.18;
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(game.time * 0.6) * 0.08);
      ctx.globalAlpha = Math.max(0, Math.min(1, pulse));
      ctx.strokeStyle = '#ef3f51';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 82, 0, Math.PI * 2);
      ctx.stroke();

      // 5-point chaos pentagram star inside ring!
      const order = [0, 2, 4, 1, 3];
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= 5; i++) {
        const idx = order[i % 5];
        const a = -Math.PI * 0.5 + (idx * Math.PI * 2) / 5;
        const px = Math.cos(a) * 80;
        const py = Math.sin(a) * 80;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawDecals(ctx: CanvasRenderingContext2D, room: RoomData): void {
    for (const d of room.decals) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, d.alpha));
      ctx.fillStyle = d.color;
      if (d.kind === 'scorch') {
        // Cartoon jagged blast crater with radial fracture cracks!
        const pts = 10;
        ctx.beginPath();
        for (let i = 0; i < pts; i++) {
          const a = d.seed + (i * Math.PI * 2) / pts;
          const rr = Math.max(4, d.radius * (i % 2 === 0 ? 1.06 : 0.78));
          const px = d.x + Math.cos(a) * rr;
          const py = d.y + Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        // Inner dark crater pit + 4 cartoon blast cracks
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.arc(d.x, d.y, Math.max(2, d.radius * 0.46), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 4; k++) {
          const ca = d.seed + k * (Math.PI * 0.5) + 0.35;
          ctx.beginPath();
          ctx.moveTo(d.x + Math.cos(ca) * (d.radius * 0.45), d.y + Math.sin(ca) * (d.radius * 0.45));
          ctx.lineTo(d.x + Math.cos(ca) * (d.radius * 1.18), d.y + Math.sin(ca) * (d.radius * 1.18));
          ctx.stroke();
        }
      } else if (d.kind === 'rubble') {
        for (let k = 0; k < 4; k++) {
          const a = d.seed + k * 1.5;
          ctx.fillRect(d.x + Math.cos(a) * 8 - 3, d.y + Math.sin(a) * 8 - 2, 6, 4);
        }
      } else {
        // Splat main blob + satellite droplets
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.radius, d.radius * 0.72, d.seed % 3, 0, Math.PI * 2);
        ctx.fill();
        for (let k = 0; k < 3; k++) {
          const a = d.seed + k * 2.1;
          ctx.beginPath();
          ctx.arc(d.x + Math.cos(a) * (d.radius + 4), d.y + Math.sin(a) * (d.radius + 3), d.radius * 0.26, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  private drawMachines(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    for (const m of room.machines) {
      this.drawSingleMachine(ctx, game, m);
    }
  }

  private drawSingleMachine(ctx: CanvasRenderingContext2D, game: GameEngine, m: RoomMachine): void {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(m.x, m.y + 18, 19, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (m.kind === 'smelter') {
      // Chunky Cartoon Furnace / Junk-Crusher with glowing molten lava slit, chimney puffs & "6◉ SCHMELZE" tag!
      const lavaPulse = 0.5 + 0.5 * Math.sin(game.time * 7 + m.id);

      // Chimney stack on upper-right + rising animated smoke puffs!
      ctx.fillStyle = m.broken ? '#333b40' : '#4a5259';
      ctx.beginPath();
      ctx.roundRect(m.x + 7, m.y - 31, 9, 15, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6b757d';
      ctx.fillRect(m.x + 5.5, m.y - 32.5, 12, 4);
      ctx.strokeRect(m.x + 5.5, m.y - 32.5, 12, 4);

      if (!m.broken) {
        for (let p = 0; p < 3; p++) {
          const ph = (game.time * 0.85 + p * 0.34 + m.id * 0.2) % 1;
          const px = m.x + 11.5 + Math.sin(game.time * 4 + p * 2) * 3.5 + ph * 4;
          const py = m.y - 35 - ph * 18;
          const pr = Math.max(1.8, 3.2 + ph * 4.2);
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, (1 - ph) * 0.72));
          ctx.fillStyle = p === 0 ? '#ffc985' : '#9aa6ad';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Top angled scrap hopper funnel
      ctx.fillStyle = m.broken ? '#384045' : '#5e666e';
      ctx.beginPath();
      ctx.moveTo(m.x - 16, m.y - 24);
      ctx.lineTo(m.x + 6, m.y - 24);
      ctx.lineTo(m.x + 3, m.y - 17);
      ctx.lineTo(m.x - 13, m.y - 17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chunky cast-iron furnace body
      ctx.fillStyle = m.broken ? '#414b4f' : '#504749';
      ctx.beginPath();
      ctx.roundRect(m.x - 21, m.y - 18, 42, 35, 6);
      ctx.fill();
      ctx.stroke();

      // Side industrial orange hazard strips
      if (!m.broken) {
        ctx.fillStyle = '#ff8a29';
        ctx.fillRect(m.x - 19, m.y - 14, 4, 24);
        ctx.fillRect(m.x + 15, m.y - 14, 4, 24);
      }

      // Glowing Molten Lava Slit across belly + crusher iron grate teeth!
      ctx.fillStyle = m.broken ? '#1d2226' : '#ff5514';
      ctx.beginPath();
      ctx.roundRect(m.x - 13, m.y - 8, 26, 12, 3.5);
      ctx.fill();
      ctx.stroke();
      if (!m.broken) {
        ctx.fillStyle = lavaPulse > 0.5 ? '#ffe04d' : '#ff9f29';
        ctx.fillRect(m.x - 10, m.y - 4.5, 20, 5.5);
        // Iron furnace grate bars
        ctx.fillStyle = INK;
        for (const gx of [-6, 0, 6]) {
          ctx.fillRect(m.x + gx - 1, m.y - 8, 2, 12);
        }
      }

      // Crisp tag below / on front plate: "6◉ SCHMELZE"
      const smelterLabel = m.broken ? 'KAPUTT' : `${m.cost > 0 ? m.cost : 6}◉ SCHMELZE`;
      ctx.font = '700 8.5px "Chakra Petch", monospace';
      ctx.textAlign = 'center';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.strokeText(smelterLabel, m.x, m.y + 15.5);
      ctx.fillStyle = m.broken ? '#98a6ad' : '#ffe07a';
      ctx.fillText(smelterLabel, m.x, m.y + 15.5);
      ctx.restore();
      return;
    }

    if (m.kind === 'mutator_pod') {
      // Glowing Purple-Lime Glass DNA Chamber with Bubbling Helix & "KAPUTT!" tag!
      // Soft bio-violet ambient glow behind chamber
      if (!m.broken) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, 0.28 + Math.sin(game.time * 5 + m.id) * 0.08));
        ctx.fillStyle = '#c46bff';
        ctx.beginPath();
        ctx.arc(m.x, m.y - 2, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Glass DNA cylinder core
      ctx.fillStyle = m.broken ? '#21262b' : '#3a1163';
      ctx.beginPath();
      ctx.roundRect(m.x - 16, m.y - 19, 32, 34, 8);
      ctx.fill();
      ctx.stroke();

      if (!m.broken) {
        // Glowing purple-lime fluid gradient inside chamber
        const dnaGrad = ctx.createLinearGradient(m.x, m.y - 16, m.x, m.y + 13);
        dnaGrad.addColorStop(0, '#c46bff');
        dnaGrad.addColorStop(0.55, '#6228a8');
        dnaGrad.addColorStop(1, '#76eb34');
        ctx.fillStyle = dnaGrad;
        ctx.fillRect(m.x - 13, m.y - 14, 26, 25);

        // Animated twisting DNA double helix inside!
        ctx.lineCap = 'round';
        for (let step = 0; step <= 18; step += 3) {
          const hy = m.y - 12 + step;
          const x1 = m.x + Math.sin(game.time * 4.6 + step * 0.38 + m.id) * 8.5;
          const x2 = m.x - Math.sin(game.time * 4.6 + step * 0.38 + m.id) * 8.5;
          ctx.strokeStyle = 'rgba(255, 240, 140, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x1, hy);
          ctx.lineTo(x2, hy);
          ctx.stroke();
        }
        ctx.strokeStyle = '#d2ff57';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let step = 0; step <= 18; step += 2) {
          const hy = m.y - 12 + step;
          const hx = m.x + Math.sin(game.time * 4.6 + step * 0.38 + m.id) * 8.5;
          if (step === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.stroke();
        ctx.strokeStyle = '#f2c4ff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let step = 0; step <= 18; step += 2) {
          const hy = m.y - 12 + step;
          const hx = m.x - Math.sin(game.time * 4.6 + step * 0.38 + m.id) * 8.5;
          if (step === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.stroke();

        // Rising bubbling mutagen pearls
        for (let b = 0; b < 4; b++) {
          const ph = (game.time * 1.15 + b * 0.27 + m.id) % 1;
          const bx = m.x - 8 + b * 5.3 + Math.sin(game.time * 6 + b) * 1.3;
          const by = m.y + 9 - ph * 21;
          ctx.fillStyle = b % 2 === 0 ? '#ffffff' : '#d2ff57';
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(1.2, 2.2 - ph * 0.7), 0, Math.PI * 2);
          ctx.fill();
        }

        // Crisp vertical glass specular shine
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(m.x - 9.5, m.y - 12);
        ctx.lineTo(m.x - 9.5, m.y + 8);
        ctx.stroke();
      }

      // Riveted sci-fi violet-steel top & bottom pressure caps
      ctx.fillStyle = m.broken ? '#3c454a' : '#4f3e6e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(m.x - 19, m.y - 23, 38, 8, 3);
      ctx.roundRect(m.x - 19, m.y + 10, 38, 8, 3);
      ctx.fill();
      ctx.stroke();

      // Bold "KAPUTT!" tag
      ctx.font = '800 8.5px "Chakra Petch", monospace';
      ctx.textAlign = 'center';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      const podTag = m.broken ? 'LEER' : 'KAPUTT!';
      ctx.strokeText(podTag, m.x, m.y + 16.5);
      ctx.fillStyle = m.broken ? '#98a6ad' : '#d2ff57';
      ctx.fillText(podTag, m.x, m.y + 16.5);
      ctx.restore();
      return;
    }

    if (m.kind === 'drug_sampler') {
      // Glowing Neon-Pink/Cyan Glass Gumball/Pill-Capsule Dispenser packed with bouncing psychedelic pills & flickering '0◉ PROBE!' tag!
      const flicker = Math.sin(game.time * 22 + m.id) > -0.78;
      const pulse = 0.5 + 0.5 * Math.sin(game.time * 6.5 + m.id);

      // Soft neon-pink / cyan radial glow aura behind dispenser
      if (!m.broken) {
        const glow = ctx.createRadialGradient(m.x, m.y - 8, 4, m.x, m.y - 8, 30);
        glow.addColorStop(0, `rgba(255, 71, 209, ${clampAlpha(0.38 + pulse * 0.14)})`);
        glow.addColorStop(0.6, `rgba(58, 215, 242, ${clampAlpha(0.22 + pulse * 0.1)})`);
        glow.addColorStop(1, 'rgba(58, 215, 242, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(m.x, m.y - 8, 30, 0, Math.PI * 2);
        ctx.fill();
      }

      // Retro flared dispenser base cabinet (neon magenta + cyan trim)
      ctx.fillStyle = m.broken ? '#3e474d' : '#c92b9f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(m.x - 13, m.y - 1);
      ctx.lineTo(m.x + 13, m.y - 1);
      ctx.lineTo(m.x + 17, m.y + 16);
      ctx.lineTo(m.x - 17, m.y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chrome dispenser dial & pill-drop chute on base
      ctx.fillStyle = m.broken ? '#262d31' : '#3ad7f2';
      ctx.beginPath();
      ctx.roundRect(m.x - 10, m.y + 1.5, 20, 8.5, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0e1318';
      ctx.fillRect(m.x - 4, m.y + 4, 8, 4);
      // Crank knob on right side
      ctx.fillStyle = '#ffe03d';
      ctx.beginPath();
      ctx.arc(m.x + 15.5, m.y + 6, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Giant Glass Gumball / Pill-Capsule Globe!
      const gx = m.x;
      const gy = m.y - 14;
      const gr = 15.5;
      ctx.fillStyle = m.broken ? '#1f282e' : 'rgba(18, 24, 48, 0.78)';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (!m.broken) {
        // Clip inside glass dome and fill with bouncing multicolored psychedelic pills & capsules!
        ctx.save();
        ctx.beginPath();
        ctx.arc(gx, gy, gr - 1.5, 0, Math.PI * 2);
        ctx.clip();

        // Subtle cyan-pink inner neon glass tint
        const gGrad = ctx.createRadialGradient(gx - 4, gy - 4, 2, gx, gy, gr);
        gGrad.addColorStop(0, 'rgba(142, 245, 255, 0.25)');
        gGrad.addColorStop(1, 'rgba(255, 71, 209, 0.28)');
        ctx.fillStyle = gGrad;
        ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);

        const pills: Array<[number, number, number, string, string]> = [
          [-7, 6, 0.4, '#ff2e63', '#ffe03d'],
          [0, 8, -0.3, '#46e83a', '#3ad7f2'],
          [7, 5, 0.7, '#c46bff', '#ffffff'],
          [-5, 0, -0.5, '#3ad7f2', '#ff47d1'],
          [4, 0, 0.2, '#ffe03d', '#ff7e29'],
          [-2, -5, 0.6, '#ff47d1', '#b8ff47'],
          [6, -5, -0.4, '#73ffba', '#c46bff'],
          [-8, -4, 0.25, '#ff8a29', '#3ad7f2'],
        ];
        for (let pIdx = 0; pIdx < pills.length; pIdx++) {
          const [ox, oy, rot0, colA, colB] = pills[pIdx];
          const bounce = Math.abs(Math.sin(game.time * (5.2 + (pIdx % 3) * 1.4) + pIdx * 1.3 + m.id)) * -3.4;
          const wobble = Math.sin(game.time * 4.5 + pIdx * 2.1) * 0.25;
          ctx.save();
          ctx.translate(gx + ox, gy + oy + bounce);
          ctx.rotate(rot0 + wobble);
          // Two-tone psychedelic capsule pill!
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.2;
          ctx.fillStyle = colA;
          ctx.beginPath();
          ctx.roundRect(-4.2, -2.3, 4.4, 4.6, [2.2, 0, 0, 2.2]);
          ctx.fill();
          ctx.fillStyle = colB;
          ctx.beginPath();
          ctx.roundRect(0, -2.3, 4.2, 4.6, [0, 2.2, 2.2, 0]);
          ctx.fill();
          ctx.beginPath();
          ctx.roundRect(-4.2, -2.3, 8.4, 4.6, 2.2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();

        // Neon cyan glass rim glow + crisp white curved reflection highlight
        ctx.strokeStyle = 'rgba(142, 245, 255, 0.75)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(gx, gy, Math.max(2, gr - 2.2), Math.PI * 1.12, Math.PI * 1.56);
        ctx.stroke();
      }

      // Chrome neon-pink top finial cap on dome
      ctx.fillStyle = m.broken ? '#4b555c' : '#ff47d1';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(gx - 7, gy - gr - 3.5, 14, 5, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3ad7f2';
      ctx.beginPath();
      ctx.arc(gx, gy - gr - 4.5, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Flickering '0◉ PROBE!' neon tag!
      const tagText = m.broken ? 'LEER' : '0◉ PROBE!';
      ctx.save();
      ctx.fillStyle = '#140821';
      ctx.strokeStyle = m.broken ? '#556066' : flicker ? '#3ad7f2' : '#ff47d1';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(m.x - 24, m.y + 11, 48, 12.5, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.font = '800 7.6px "Chakra Petch", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = m.broken ? '#98a6ad' : flicker ? '#ffe03d' : '#ff7de8';
      ctx.fillText(tagText, m.x, m.y + 17.4);
      ctx.restore();

      ctx.restore();
      return;
    }

    const bodyCol = m.broken
      ? '#414b4f'
      : m.kind === 'reroll'
        ? '#d94c57'
        : m.kind === 'blood'
          ? '#b82538'
          : '#d49e2a';

    // Machine cabinet (wide enough that labels NEVER overflow — Agent 1 & 3 fix!)
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.roundRect(m.x - 19, m.y - 19, 38, 36, 6);
    ctx.fill();
    ctx.stroke();

    // Screen window
    ctx.fillStyle = m.broken ? '#202629' : '#f6f3e3';
    ctx.fillRect(m.x - 14, m.y - 14, 28, 14);
    ctx.strokeRect(m.x - 14, m.y - 14, 28, 14);

    ctx.fillStyle = INK;
    ctx.font = '700 8px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    const title = m.broken ? 'KAPUTT' : m.kind === 'reroll' ? 'REROLL' : m.kind === 'blood' ? 'BLUT' : '7·7·7';
    ctx.fillText(title, m.x, m.y - 4);

    if (!m.broken) {
      ctx.fillStyle = '#ffe77a';
      ctx.font = '700 9px "Chakra Petch", monospace';
      ctx.fillText(m.kind === 'blood' ? '½ ❤' : `${m.cost}◉`, m.x, m.y + 12);
    }
    ctx.restore();
  }

  private drawTile(
    ctx: CanvasRenderingContext2D,
    game: GameEngine,
    tile: string,
    x: number,
    y: number,
    seed: number,
    col = 0,
    row = 0
  ): void {
    const theme = DIMENSION_THEMES[game.floor.dimension];
    const w = this.wob(seed, 0.7);
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;

    if (tile === 'rock' || tile === 'tinted_rock') {
      const tinted = tile === 'tinted_rock';
      const xray = game.player.synergy.xray;
      const variant = Math.abs(col * 7 + row * 13 + col * row * 3) % 3;

      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 7, TILE_SIZE - 6, TILE_SIZE - 7, 7);
      ctx.fill();

      if (tinted) {
        // Keep Tinted Rock super recognizable (blue-slate casing with signature X crack + X-ray cyan glow)
        ctx.fillStyle = xray ? '#47d9ff' : '#58788a';
        ctx.beginPath();
        if (game.floor.dimension === 2) {
          ctx.ellipse(x + 20 + w, y + 21, 17, 15, 0, 0, Math.PI * 2);
        } else {
          ctx.roundRect(x + 3 + w, y + 3, TILE_SIZE - 6, TILE_SIZE - 7, 7);
        }
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#8ce9ff';
        ctx.beginPath();
        ctx.roundRect(x + 7 + w, y + 6, TILE_SIZE - 18, 8, 4);
        ctx.fill();

        ctx.strokeStyle = xray ? '#ffffff' : 'rgba(12,16,18,0.68)';
        ctx.lineWidth = xray ? 2.5 : 1.9;
        ctx.beginPath();
        ctx.moveTo(x + 15, y + 17); ctx.lineTo(x + 25, y + 27);
        ctx.moveTo(x + 25, y + 17); ctx.lineTo(x + 15, y + 27);
        ctx.stroke();
      } else if (game.floor.dimension === 2) {
        // Dim 2: Gnarled Cronenberg Flesh-Pillars (3 deterministic organic variants per tile!)
        ctx.fillStyle = theme.rockFill;
        ctx.beginPath();
        ctx.ellipse(x + 20 + w, y + 23, 16.5, 13.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#99475c';
        ctx.beginPath();
        ctx.ellipse(x + 19 + w, y + 15, 13.5, 10.5, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Wet specular highlight & organic vein
        ctx.fillStyle = theme.rockHighlight;
        ctx.beginPath();
        ctx.ellipse(x + 14 + w, y + 11, 5.5, 2.6, -0.35, 0, Math.PI * 2);
        ctx.fill();

        if (variant === 0) {
          // Embedded bloodshot Cronenberg eyeball
          ctx.fillStyle = '#fff9df';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(x + 21 + w, y + 17, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ef3f51';
          ctx.beginPath();
          ctx.arc(x + 21.5 + w, y + 17, 2.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = INK;
          ctx.beginPath();
          ctx.arc(x + 21.5 + w, y + 17, 1.1, 0, Math.PI * 2);
          ctx.fill();
        } else if (variant === 1) {
          // Jagged protruding bone spurs
          ctx.fillStyle = '#f2e8cf';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + 10, y + 12); ctx.lineTo(x + 6, y + 3); ctx.lineTo(x + 15, y + 9);
          ctx.moveTo(x + 25, y + 11); ctx.lineTo(x + 33, y + 4); ctx.lineTo(x + 29, y + 15);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          // Clustered toxic-yellow mutant pustules
          ctx.fillStyle = '#f0de54';
          ctx.lineWidth = 1.6;
          for (const [px, py, pr] of [[x + 14, y + 19, 3.6], [x + 25, y + 15, 3.1], [x + 22, y + 24, 2.6]]) {
            ctx.beginPath();
            ctx.arc(px + w, py, Math.max(1.5, pr), 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
      } else if (variant === 0) {
        // Dim 1/3 Variant 0: Cartoon Lab Cryo-Tank!
        const isDim3 = game.floor.dimension === 3;
        const fluidCol = isDim3 ? '#3ad7f2' : '#46e83a';
        const deepFluid = isDim3 ? '#175d73' : '#1b5e20';

        // Outer metallic frame & glass body
        ctx.fillStyle = deepFluid;
        ctx.beginPath();
        ctx.roundRect(x + 6 + w, y + 4, TILE_SIZE - 12, TILE_SIZE - 9, 8);
        ctx.fill();
        ctx.stroke();

        // Glowing cryogenic liquid column
        ctx.fillStyle = fluidCol;
        ctx.fillRect(x + 9 + w, y + 10, TILE_SIZE - 18, TILE_SIZE - 20);

        // Floating specimen blob & animated bubbles
        const bob = Math.sin(game.time * 2.8 + col + row) * 2;
        ctx.fillStyle = isDim3 ? '#d2fbff' : '#d6ff75';
        ctx.beginPath();
        ctx.arc(x + 20 + w, y + 19 + bob, 4.2, 0, Math.PI * 2);
        ctx.fill();
        const bPhase = (game.time * 0.9 + (col * 0.3 + row * 0.5)) % 1;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x + 15 + w, y + 26 - bPhase * 13, Math.max(1.5, 2.1 - bPhase * 0.5), 0, Math.PI * 2);
        ctx.fill();

        // Top & bottom riveted steel caps
        ctx.fillStyle = theme.rockFill;
        ctx.beginPath();
        ctx.roundRect(x + 4 + w, y + 3, TILE_SIZE - 8, 8, 3);
        ctx.roundRect(x + 4 + w, y + TILE_SIZE - 12, TILE_SIZE - 8, 8, 3);
        ctx.fill();
        ctx.stroke();

        // Cartoon glass reflection slash
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x + 12 + w, y + 13);
        ctx.lineTo(x + 12 + w, y + 24);
        ctx.stroke();
      } else if (variant === 1) {
        // Dim 1/3 Variant 1: Cracked Science Console!
        ctx.fillStyle = theme.rockFill;
        ctx.beginPath();
        ctx.roundRect(x + 3 + w, y + 3, TILE_SIZE - 6, TILE_SIZE - 7, 6);
        ctx.fill();
        ctx.stroke();

        // Top bevel highlight
        ctx.fillStyle = theme.rockHighlight;
        ctx.fillRect(x + 6 + w, y + 5, TILE_SIZE - 12, 4);

        // Glowing inset monitor screen
        const screenTint = game.floor.dimension === 3 ? '#2c173d' : '#112e27';
        const traceCol = game.floor.dimension === 3 ? '#ff47d1' : '#57ff8a';
        ctx.fillStyle = screenTint;
        ctx.lineWidth = 1.8;
        ctx.fillRect(x + 7 + w, y + 9, TILE_SIZE - 14, 14);
        ctx.strokeRect(x + 7 + w, y + 9, TILE_SIZE - 14, 14);

        // Glowing blip + diagonal crack
        ctx.strokeStyle = traceCol;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x + 9 + w, y + 16);
        ctx.lineTo(x + 16 + w, y + 16);
        ctx.lineTo(x + 19 + w, y + 12);
        ctx.lineTo(x + 23 + w, y + 19);
        ctx.lineTo(x + 30 + w, y + 16);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + 29 + w, y + 9);
        ctx.lineTo(x + 22 + w, y + 16);
        ctx.lineTo(x + 25 + w, y + 22);
        ctx.stroke();

        // Colorful cartoon console buttons along bottom
        const btnCols = ['#ef3f51', '#f4cc3e', '#46e83a'];
        for (let b = 0; b < 3; b++) {
          ctx.fillStyle = btnCols[b];
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.3;
          ctx.fillRect(x + 8 + b * 8 + w, y + 26, 6, 5);
          ctx.strokeRect(x + 8 + b * 8 + w, y + 26, 6, 5);
        }
      } else {
        // Dim 1/3 Variant 2: Heavy Bio-Hazard Crate!
        ctx.fillStyle = game.floor.dimension === 3 ? '#51626e' : '#53665d';
        ctx.beginPath();
        ctx.roundRect(x + 3 + w, y + 3, TILE_SIZE - 6, TILE_SIZE - 7, 5);
        ctx.fill();
        ctx.stroke();

        // Top highlight strip
        ctx.fillStyle = theme.rockHighlight;
        ctx.fillRect(x + 6 + w, y + 5, TILE_SIZE - 12, 4);

        // Bold yellow & black hazard band across center
        ctx.fillStyle = '#f4cc3e';
        ctx.lineWidth = 1.8;
        ctx.fillRect(x + 5 + w, y + 14, TILE_SIZE - 10, 11);
        ctx.strokeRect(x + 5 + w, y + 14, TILE_SIZE - 10, 11);

        // Diagonal black hazard stripes
        ctx.fillStyle = INK;
        for (let s = 0; s < 3; s++) {
          const sx = x + 7 + s * 9 + w;
          ctx.beginPath();
          ctx.moveTo(sx, y + 25);
          ctx.lineTo(sx + 4, y + 14);
          ctx.lineTo(sx + 8, y + 14);
          ctx.lineTo(sx + 4, y + 25);
          ctx.closePath();
          ctx.fill();
        }

        // Corner bolts
        ctx.fillStyle = '#9bb3ab';
        for (const [bx, by] of [[x + 7, y + 8], [x + 31, y + 8], [x + 7, y + 29], [x + 31, y + 29]]) {
          ctx.fillRect(bx + w, by, 2.5, 2.5);
        }
      }
    } else if (tile === 'barrel') {
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(x + 20, y + 35, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d96926';
      ctx.beginPath();
      ctx.roundRect(x + 6, y + 4, TILE_SIZE - 12, TILE_SIZE - 8, 7);
      ctx.fill();
      ctx.stroke();
      // Biohazard stripe (vector trefoil, NO OS emoji!)
      ctx.fillStyle = '#8ef026';
      ctx.fillRect(x + 8, y + 15, TILE_SIZE - 16, 10);
      ctx.strokeRect(x + 8, y + 15, TILE_SIZE - 16, 10);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(x + 20, y + 20, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (tile === 'crate') {
      // Destructible Lab Supply Crate!
      ctx.fillStyle = '#997248';
      ctx.beginPath();
      ctx.roundRect(x + 5, y + 5, TILE_SIZE - 10, TILE_SIZE - 10, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#5c4125';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x + 7, y + 7); ctx.lineTo(x + 33, y + 33);
      ctx.moveTo(x + 33, y + 7); ctx.lineTo(x + 7, y + 33);
      ctx.stroke();
    } else if (tile === 'slime_pile') {
      // Destructible Isaac-style Mutant Slime Pile!
      ctx.fillStyle = '#6bd13b';
      ctx.beginPath();
      ctx.ellipse(x + 20, y + 26, 14, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x + 20, y + 18, 10, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 20, y + 11, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (tile === 'pit') {
      // 2.5D Chasm with stone edge lip!
      ctx.fillStyle = theme.pitFill;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(x + 5, y + 4, TILE_SIZE - 10, 5);
    } else if (tile === 'spikes') {
      ctx.fillStyle = '#252e31';
      ctx.fillRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      ctx.fillStyle = '#d3e1e6';
      for (const [px, py] of [[x + 12, y + 12], [x + 28, y + 12], [x + 12, y + 28], [x + 28, y + 28], [x + 20, y + 20]]) {
        ctx.beginPath();
        ctx.moveTo(px, py - 6);
        ctx.lineTo(px + 5, py + 4);
        ctx.lineTo(px - 5, py + 4);
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    } else if (tile === 'slime') {
      // Bubbling sticky floor goo clearly distinct from damage puddles!
      ctx.fillStyle = 'rgba(72, 165, 118, 0.48)';
      ctx.beginPath();
      ctx.ellipse(x + 20, y + 20, Math.max(1, 16 + w), Math.max(1, 13 - w), 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#1e523a';
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawDoors(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    const doorX = DOOR_COL * TILE_SIZE + 20;
    const doorY = DOOR_ROW * TILE_SIZE + 20;
    for (const dir of ['N', 'S', 'W', 'E'] as Dir[]) {
      const door = room.doors[dir];
      if (!door) continue;

      ctx.save();
      let cx = doorX;
      let cy = TILE_SIZE * 0.5;
      let rot = 0;
      if (dir === 'S') { cy = ROOM_HEIGHT - TILE_SIZE * 0.5; rot = Math.PI; }
      else if (dir === 'W') { cx = TILE_SIZE * 0.5; cy = doorY; rot = -Math.PI * 0.5; }
      else if (dir === 'E') { cx = ROOM_WIDTH - TILE_SIZE * 0.5; cy = doorY; rot = Math.PI * 0.5; }

      ctx.translate(cx, cy);
      ctx.rotate(rot);

      if (door.hidden) {
        ctx.strokeStyle = game.player.synergy.xray ? '#46e83a' : 'rgba(12, 16, 18, 0.6)';
        ctx.lineWidth = game.player.synergy.xray ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(-8, 12); ctx.lineTo(-2, 4); ctx.lineTo(5, 9); ctx.lineTo(9, 1);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      let frameColor = '#5e757a';
      if (door.targetType === 'treasure') frameColor = '#f4cc3e';
      else if (door.targetType === 'shop') frameColor = '#3ad7f2';
      else if (door.targetType === 'arcade') frameColor = '#d49e2a';
      else if (door.targetType === 'boss') frameColor = '#ef3f51';
      else if (door.targetType === 'glitch') frameColor = '#ff7e29';
      else if (door.targetType === 'pact') frameColor = '#9b42f5';
      else if (door.targetType === 'allianz') frameColor = '#fff199';
      else if (door.targetType === 'secret') frameColor = '#8aa3a8';
      else if (door.targetType === 'mutation_lab') frameColor = '#c46bff';
      else if (door.targetType === 'warp_arena') frameColor = '#ff47d1';
      else if (door.targetType === 'flea_market') frameColor = '#ff8a29';

      ctx.fillStyle = frameColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-25, -17, 50, 34, [10, 10, 4, 4]);
      ctx.fill();
      ctx.stroke();

      // Dark opening interior
      ctx.fillStyle =
        door.targetType === 'pact' || door.targetType === 'mutation_lab'
          ? '#1c0524'
          : door.targetType === 'warp_arena'
            ? '#160726'
            : door.targetType === 'flea_market'
              ? '#241005'
              : door.targetType === 'allianz'
                ? '#204d61'
                : '#090e10';
      ctx.beginPath();
      ctx.roundRect(-17, -10, 34, 26, [8, 8, 2, 2]);
      ctx.fill();
      ctx.stroke();

      // Swirling Dimensional Portal Rift inside unlocked open doors!
      const shut = door.locked ? 1 : Math.max(0, Math.min(1, door.animClose));
      if (door.open && !door.locked && !door.hidden && shut < 0.96) {
        let pDeep = '#125c19';
        let pMid = '#46e83a';
        let pBright = '#c8ff57';
        if (door.targetType === 'treasure' || door.targetType === 'arcade') {
          pDeep = '#7d5708'; pMid = '#f4cc3e'; pBright = '#fff7ad';
        } else if (door.targetType === 'shop') {
          pDeep = '#0b5c70'; pMid = '#3ad7f2'; pBright = '#d1f9ff';
        } else if (door.targetType === 'glitch') {
          pDeep = '#853108'; pMid = '#ff7e29'; pBright = '#ffe18a';
        } else if (door.targetType === 'boss') {
          pDeep = '#6e0d1d'; pMid = '#ef3f51'; pBright = '#ff9cab';
        } else if (door.targetType === 'pact') {
          pDeep = '#3f0e70'; pMid = '#b55cff'; pBright = '#f0d6ff';
        } else if (door.targetType === 'allianz') {
          pDeep = '#827328'; pMid = '#fff199'; pBright = '#ffffff';
        } else if (door.targetType === 'mutation_lab') {
          pDeep = '#4a1280'; pMid = '#c46bff'; pBright = '#c8ff57';
        } else if (door.targetType === 'warp_arena') {
          pDeep = '#4d0b66'; pMid = '#ff47d1'; pBright = '#3ad7f2';
        } else if (door.targetType === 'flea_market') {
          pDeep = '#7a2b04'; pMid = '#ff8a29'; pBright = '#ffe07a';
        }

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(-16, -9, 32, 24, [7, 7, 2, 2]);
        ctx.clip();

        // Swirling portal vortex backdrop
        ctx.fillStyle = pDeep;
        ctx.fillRect(-17, -10, 34, 26);

        const pPulse = Math.sin(game.time * 5.2) * 1.4;
        ctx.translate(0, 3);

        // Pulsing mid-glow oval
        ctx.fillStyle = pMid;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(2, 13.5 + pPulse * 0.5), Math.max(2, 11 + pPulse * 0.4), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Rotating concentric swirl arcs!
        ctx.lineCap = 'round';
        const spin = game.time * 3.8;
        ctx.save();
        ctx.rotate(spin);
        ctx.strokeStyle = pMid;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(2, 11.5), 0, Math.PI * 1.25);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(2, 11.5), Math.PI * 1.45, Math.PI * 1.85);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.rotate(-spin * 1.35);
        ctx.strokeStyle = pBright;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(2, 7.2), 0.2, Math.PI * 1.35);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.rotate(spin * 2.1);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1.5, 3.4), 0, Math.PI * 1.2);
        ctx.stroke();
        ctx.restore();

        ctx.restore();

        // Inviting threshold energy shimmer when fully open
        if (shut <= 0.04) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, 0.36 + Math.sin(game.time * 6) * 0.14));
          ctx.fillStyle = pBright;
          ctx.fillRect(-14, 11, 28, 5);
          ctx.restore();
        }
      }

      // Animated sliding blast-door halves (door.animClose: 0=open, 1=slammed shut!)
      if (shut > 0.04) {
        const wHalf = 17 * shut;
        ctx.fillStyle = door.locked ? '#244b59' : '#314046';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.fillRect(-17, -9, wHalf, 24);
        ctx.fillRect(17 - wHalf, -9, wHalf, 24);
        ctx.strokeRect(-17, -9, wHalf, 24);
        ctx.strokeRect(17 - wHalf, -9, wHalf, 24);
        if (shut > 0.75) {
          // Vector padlock or red bar instead of OS emoji!
          ctx.fillStyle = door.locked ? '#3ad7f2' : '#ff5e5e';
          if (door.locked) {
            ctx.fillRect(-5, -1, 10, 9);
            ctx.strokeRect(-5, -1, 10, 9);
          } else {
            ctx.strokeStyle = '#ff5e5e';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(-5, -2); ctx.lineTo(5, 8);
            ctx.moveTo(5, -2); ctx.lineTo(-5, 8);
            ctx.stroke();
          }
        }
      }

      // Vector Boss Skull badge on boss door
      if (door.targetType === 'boss') {
        ctx.fillStyle = '#f6f3e3';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, -10, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.fillRect(-3.5, -11.5, 2.2, 2.2);
        ctx.fillRect(1.3, -11.5, 2.2, 2.2);
      }

      ctx.restore();
    }
  }

  private drawPortalExit(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    const pe = room.portalExit;
    if (!pe || !pe.active) return;
    const x = pe.x;
    const y = pe.y;
    const t = game.time;

    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#1b8a23';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26 + Math.sin(t * 5) * 1.5, 29 + Math.cos(t * 4) * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.rotate(t * 2.6);
    ctx.fillStyle = '#46e83a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#c8ff57';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 1.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 7, Math.PI, Math.PI * 2.4);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.font = '700 10px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c8ff57';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    const label = pe.isLoopPortal ? 'ZIEL-PORTAL!' : 'NÄCHSTE DIMENSION';
    ctx.strokeText(label, x, y - 34);
    ctx.fillText(label, x, y - 34);
    ctx.restore();
  }

  private drawWallPortals(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    for (const wp of game.wallPortals) {
      const a = Math.min(1, (wp.ttl / wp.maxTtl) * 1.6);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(wp.x, wp.y);
      ctx.rotate(game.time * 5);
      ctx.fillStyle = wp.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 1.3);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawPedestals(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    for (const ped of room.pedestals) this.drawSinglePedestal(ctx, game, ped);
  }

  private drawSinglePedestal(ctx: CanvasRenderingContext2D, game: GameEngine, ped: PedestalEntity): void {
    const passiveDef = ped.itemKind === 'passive' ? PASSIVE_BY_ID[ped.itemId] : undefined;
    const itemDef = passiveDef ?? ACTIVE_BY_ID[ped.itemId];
    const color = itemDef?.color ?? '#46e83a';
    const q = itemDef?.quality ?? 2;
    const isCursed = Boolean(passiveDef?.cursedTradeoff);
    const isHeartDeal = Boolean(ped.priceHearts);
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 5.2 + ped.id);
    const hue = (game.time * 120 + ped.id * 47) % 360;
    const neonCol = ped.taken
      ? '#4b5a63'
      : isHeartDeal
        ? '#ff2e63'
        : isCursed
          ? '#c46bff'
          : q === 4
            ? '#ffe03d'
            : `hsl(${hue}, 94%, 60%)`;
    const sludgeCol = ped.taken
      ? '#39474f'
      : isHeartDeal
        ? '#ff477e'
        : isCursed
          ? '#d682ff'
          : '#57ff5a';

    ctx.save();

    // Soft glowing floor aura beneath psychedelic rune pedestal
    if (!ped.taken) {
      const floorGlow = ctx.createRadialGradient(ped.x, ped.y + 10, 4, ped.x, ped.y + 10, 30);
      floorGlow.addColorStop(
        0,
        isHeartDeal
          ? `rgba(255, 46, 99, ${clampAlpha(0.32 + pulse * 0.14)})`
          : isCursed
            ? `rgba(196, 107, 255, ${clampAlpha(0.34 + pulse * 0.14)})`
            : `rgba(70, 232, 58, ${clampAlpha(0.28 + pulse * 0.12)})`
      );
      floorGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = floorGlow;
      ctx.beginPath();
      ctx.ellipse(ped.x, ped.y + 11, 28, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dark obsidian psychedelic pedestal column
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.fillStyle = isCursed ? '#2c193d' : isHeartDeal ? '#381522' : '#26303d';
    ctx.beginPath();
    ctx.roundRect(ped.x - 16, ped.y + 2, 32, 16, 4);
    ctx.fill();
    ctx.stroke();

    // Etched glowing psychedelic rune glyph & circuit trim on pedestal front!
    if (!ped.taken) {
      ctx.save();
      ctx.strokeStyle = neonCol;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = clampAlpha(0.7 + pulse * 0.3);
      ctx.beginPath();
      // Central diamond rune + side circuit wings
      ctx.moveTo(ped.x, ped.y + 5.5);
      ctx.lineTo(ped.x + 4.5, ped.y + 10);
      ctx.lineTo(ped.x, ped.y + 14.5);
      ctx.lineTo(ped.x - 4.5, ped.y + 10);
      ctx.closePath();
      ctx.moveTo(ped.x - 12, ped.y + 10);
      ctx.lineTo(ped.x - 6.5, ped.y + 10);
      ctx.moveTo(ped.x + 6.5, ped.y + 10);
      ctx.lineTo(ped.x + 12, ped.y + 10);
      ctx.stroke();
      ctx.restore();
    }

    // Top altar slab + glowing neon top trim!
    ctx.fillStyle = isCursed ? '#4a2968' : isHeartDeal ? '#592134' : '#3c4f61';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(ped.x - 19, ped.y - 2, 38, 7.5, 2.5);
    ctx.fill();
    ctx.stroke();

    if (!ped.taken) {
      // Glowing neon top energy rim
      ctx.strokeStyle = neonCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(ped.x - 16, ped.y - 1);
      ctx.lineTo(ped.x + 16, ped.y - 1);
      ctx.stroke();

      // Dripping psychedelic neon sludge beads oozing down pedestal lip!
      ctx.fillStyle = sludgeCol;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      for (let d = 0; d < 3; d++) {
        const dx = ped.x - 11 + d * 11;
        const dripLen = 3.2 + Math.sin(game.time * 4.2 + ped.id + d * 2.1) * 1.4;
        ctx.beginPath();
        ctx.ellipse(dx, ped.y + 5.2 + dripLen * 0.4, 2.1, Math.max(1.4, dripLen), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Rising neon psychedelic vapor particles drifting upward from the pedestal!
      for (let v = 0; v < 5; v++) {
        const ph = (game.time * (0.62 + (v % 2) * 0.2) + ped.id * 0.19 + v * 0.2) % 1;
        const vx = ped.x + Math.sin(game.time * 4.5 + v * 1.8 + ped.id) * (8 + ph * 6);
        const vy = ped.y - 2 - ph * 34;
        const vr = Math.max(1.0, (2.8 - ph * 1.4) * Math.sin(ph * Math.PI));
        ctx.save();
        ctx.globalAlpha = clampAlpha(Math.sin(ph * Math.PI) * 0.78);
        ctx.fillStyle = v % 2 === 0 ? neonCol : sludgeCol;
        ctx.beginPath();
        ctx.arc(vx, vy, vr, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    if (!ped.taken) {
      const bob = Math.sin(game.time * 4.5 + ped.id) * 4;

      if (isCursed) {
        // Pulsing Violet-Gold Danger Aura + Tiny Floating "⚠" Hazard Sparks for Risk/Reward Cursed Tradeoff Items!
        const cPulse = Math.sin(game.time * 7.5 + ped.id);
        const auraR = Math.max(12, 25 + cPulse * 3.5);
        const grad = ctx.createRadialGradient(ped.x, ped.y - 16 + bob, 4, ped.x, ped.y - 16 + bob, auraR);
        grad.addColorStop(0, 'rgba(255, 224, 61, 0.44)');
        grad.addColorStop(0.55, 'rgba(196, 107, 255, 0.36)');
        grad.addColorStop(1, 'rgba(196, 107, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ped.x, ped.y - 16 + bob, auraR, 0, Math.PI * 2);
        ctx.fill();

        // Rotating dashed violet-gold containment danger rings
        ctx.save();
        ctx.translate(ped.x, ped.y - 17 + bob);
        ctx.rotate(game.time * 2.4);
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = '#c46bff';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(8, 18.5 + cPulse * 1.4), 0, Math.PI * 2);
        ctx.stroke();
        ctx.rotate(-game.time * 4.2);
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = '#ffe03d';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(8, 15.5), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // 3 tiny floating "⚠" hazard sparks orbiting/rising around the pedestal!
        ctx.save();
        ctx.font = '800 8.5px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let k = 0; k < 3; k++) {
          const ph = (game.time * 0.72 + ped.id * 0.31 + k * 0.333) % 1;
          const ang = game.time * 2.1 + k * ((Math.PI * 2) / 3) + ped.id;
          const sx = ped.x + Math.cos(ang) * 19;
          const sy = ped.y - 6 - ph * 26 + Math.sin(ang) * 4;
          ctx.globalAlpha = clampAlpha(Math.sin(ph * Math.PI) * 0.95);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.strokeText('⚠', sx, sy);
          ctx.fillStyle = k % 2 === 0 ? '#ffe03d' : '#e0a3ff';
          ctx.fillText('⚠', sx, sy);
        }
        ctx.restore();
      } else {
        // Q4 Golden / Psychedelic Substance Glow!
        ctx.fillStyle = q === 4 ? 'rgba(255, 224, 82, 0.34)' : 'rgba(70, 232, 58, 0.24)';
        ctx.beginPath();
        ctx.arc(ped.x, ped.y - 17 + bob, q === 4 ? 19 : 15, 0, Math.PI * 2);
        ctx.fill();
      }

      // v5.0 Crazy Psychedelic Substance Vector Art Glyph (characterArt.ts)!
      drawCrazySubstanceGlyph(ctx, ped.x, ped.y - 17 + bob, itemDef?.iconKey ?? 'pill', color, game.time, isCursed);

      // Price tag (accurate shield hearts for Drone 09 — Agent 9 & 10 fix!)
      ctx.font = '700 10px "Chakra Petch", monospace';
      ctx.textAlign = 'center';
      if (ped.priceCoins) {
        const cost = game.player.shopVoucherActive
          ? 0
          : game.player.synergy.shopDiscount
            ? Math.max(1, Math.round(ped.priceCoins * 0.7))
            : ped.priceCoins;
        const txt = cost === 0 ? 'GRATIS!' : `${cost}◉`;
        ctx.fillStyle = '#f4cc3e';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.strokeText(txt, ped.x, ped.y + 30);
        ctx.fillText(txt, ped.x, ped.y + 30);
      } else if (ped.priceHearts) {
        const useShield = game.player.onlyShieldHearts || game.player.maxRedHearts < ped.priceHearts * 2;
        const txt = useShield ? `${ped.priceHearts === 1 ? 2 : 3} SCHILD` : `${ped.priceHearts} HERZ`;
        ctx.fillStyle = useShield ? '#3ad7f2' : '#ff596b';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.strokeText(txt, ped.x, ped.y + 30);
        ctx.fillText(txt, ped.x, ped.y + 30);
      }

      // Hold-to-confirm progress ring around pedestal if player is standing on it
      if (game.activeInspect?.targetKind === 'pedestal' && game.activeInspect.targetId === ped.id && game.activeInspect.holdProgress) {
        ctx.strokeStyle = '#b7ff4a';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(ped.x, ped.y - 17 + bob, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * game.activeInspect.holdProgress);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawPickups(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    for (const pk of room.pickups) this.drawSinglePickup(ctx, game, pk);
  }

  private drawSinglePickup(ctx: CanvasRenderingContext2D, game: GameEngine, pk: PickupEntity): void {
    const bob = Math.sin(pk.bobPhase) * 2.5;
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;

    if (pk.kind === 'coin' || pk.kind === 'coin_5') {
      ctx.fillStyle = pk.kind === 'coin_5' ? '#ff9f29' : '#f4cc3e';
      ctx.beginPath();
      ctx.arc(pk.x, pk.y + bob, pk.kind === 'coin_5' ? 9 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = '700 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(pk.kind === 'coin_5' ? '5' : 'S', pk.x, pk.y + 3 + bob);
    } else if (pk.kind === 'heart_full' || pk.kind === 'heart_half' || pk.kind === 'shield_heart') {
      // Clean clipped half-heart (NO ugly opaque rectangle over floor — Agent 10 fix!)
      const drawHeartPath = () => {
        ctx.beginPath();
        ctx.arc(pk.x - 4, pk.y - 2 + bob, 5, 0, Math.PI * 2);
        ctx.arc(pk.x + 4, pk.y - 2 + bob, 5, 0, Math.PI * 2);
        ctx.lineTo(pk.x, pk.y + 8 + bob);
        ctx.closePath();
      };
      drawHeartPath();
      ctx.fillStyle = pk.kind === 'heart_half' ? '#2c1e22' : pk.kind === 'shield_heart' ? '#3ad7f2' : '#ef3f51';
      ctx.fill();
      if (pk.kind === 'heart_half') {
        ctx.save();
        drawHeartPath();
        ctx.clip();
        ctx.fillStyle = '#ef3f51';
        ctx.fillRect(pk.x - 10, pk.y - 10 + bob, 10, 22);
        ctx.restore();
      }
      drawHeartPath();
      ctx.stroke();
    } else if (pk.kind === 'bomb') {
      ctx.fillStyle = '#2d373b';
      ctx.beginPath();
      ctx.arc(pk.x, pk.y + 2 + bob, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff7e29';
      ctx.beginPath();
      ctx.arc(pk.x + 2, pk.y - 7 + bob, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (pk.kind === 'key') {
      ctx.fillStyle = '#3ad7f2';
      ctx.beginPath();
      ctx.roundRect(pk.x - 5, pk.y - 8 + bob, 10, 16, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f4cc3e';
      ctx.fillRect(pk.x - 2, pk.y - 4 + bob, 4, 8);
    } else if (pk.kind === 'battery') {
      ctx.fillStyle = '#46e83a';
      ctx.beginPath();
      ctx.roundRect(pk.x - 6, pk.y - 7 + bob, 12, 15, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d9ff78';
      ctx.fillRect(pk.x - 3, pk.y - 10 + bob, 6, 3);
    } else if (pk.kind === 'chip') {
      const cdef = pk.chipId ? CHIP_BY_ID[pk.chipId] : null;
      ctx.fillStyle = cdef?.color ?? '#f4cc3e';
      ctx.beginPath();
      ctx.roundRect(pk.x - 8, pk.y - 8 + bob, 16, 16, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pk.x - 2, pk.y - 5 + bob, 4, 10);
    } else if (pk.kind === 'trinket') {
      const tdef = pk.trinketId ? TRINKET_BY_ID[pk.trinketId] : null;
      ctx.fillStyle = tdef?.color ?? '#f4cc3e';
      ctx.beginPath();
      ctx.moveTo(pk.x, pk.y - 10 + bob);
      ctx.lineTo(pk.x + 9, pk.y + bob);
      ctx.lineTo(pk.x, pk.y + 10 + bob);
      ctx.lineTo(pk.x - 9, pk.y + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (pk.kind === 'chest_normal' || pk.kind === 'chest_gold') {
      ctx.fillStyle = pk.kind === 'chest_gold' ? '#f4cc3e' : '#96643a';
      ctx.beginPath();
      ctx.roundRect(pk.x - 13, pk.y - 10, 26, 20, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pk.kind === 'chest_gold' ? '#fff3a1' : '#c9935b';
      ctx.fillRect(pk.x - 12, pk.y - 2, 24, 4);
      ctx.fillStyle = INK;
      ctx.fillRect(pk.x - 3, pk.y - 4, 6, 8);
    }

    if (pk.price) {
      const cost = game.player.shopVoucherActive
        ? 0
        : game.player.synergy.shopDiscount
          ? Math.max(1, Math.round(pk.price * 0.7))
          : pk.price;
      const txt = cost === 0 ? 'GRATIS' : `${cost}◉`;
      ctx.font = '700 9.5px "Chakra Petch", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f4cc3e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.strokeText(txt, pk.x, pk.y + 21);
      ctx.fillText(txt, pk.x, pk.y + 21);
    }
    ctx.restore();
  }

  private drawAfterimages(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    const ug = game.player?.tripDoseUg ?? 150;
    const isPsychedelic = ug >= 350 || (game.player?.spaceTripTimer ?? 0) > 0 || (game.tripRushTimer ?? 0) > 0;
    for (let i = 0; i < game.afterimages.length; i++) {
      const ai = game.afterimages[i];
      ctx.save();
      if (isPsychedelic) {
        const hue = (game.time * 320 + i * 62) % 360;
        const rimHue = (hue + 145) % 360;
        ctx.globalAlpha = clampAlpha(ai.alpha * 0.62);
        ctx.fillStyle = `hsl(${hue}, 96%, 62%)`;
        ctx.strokeStyle = `hsl(${rimHue}, 98%, 68%)`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(ai.x, ai.y - 2, 10.5, 14.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.globalAlpha = clampAlpha(ai.alpha * 0.55);
        ctx.fillStyle = '#46e83a';
        ctx.beginPath();
        ctx.ellipse(ai.x, ai.y - 2, 10, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, game: GameEngine, p: PlayerState): void {
    const cdef = CHARACTERS[p.charId];
    const moving = Math.hypot(p.vx, p.vy) > 15;
    const stride = moving ? Math.sin(p.animTime * 18) : 0;
    const hairBounce = moving ? Math.abs(stride) * -1.8 : Math.sin(p.animTime * 4) * 0.5;
    const armSwing = moving ? stride * 3.4 : Math.sin(p.animTime * 3.5) * 0.6;
    const walkBob = moving ? Math.abs(stride) * -2.2 : Math.sin(p.animTime * 3.5) * 0.8;
    const hoverOff = p.synergy.flying ? -6 + Math.sin(p.animTime * 6) * 2 : 0;
    const scaleMod = p.synergy.shrinkHitbox ? 0.84 : 1;
    const warpScale = game.portalWarpTimer > 0 ? Math.max(0.05, game.portalWarpTimer / 0.52) : 1;
    const deathScale = game.dyingPlayerTimer > 0 ? Math.max(0.2, game.dyingPlayerTimer / 0.78) : 1;
    const w = this.wob(7, 0.55);
    const ug = p.tripDoseUg ?? 150;
    const parryBuff = p.parryBuffTimer ?? 0;

    ctx.save();
    ctx.translate(p.x, p.y);

    // Visible 50%-opacity I-Frame flicker instead of completely vanishing (Agent 2 Fix)!
    if (p.invulnTimer > 0 && p.blinkActiveTimer <= 0 && Math.floor(game.time * 18) % 2 === 0) {
      ctx.globalAlpha = 0.52;
    }

    // Shadow on floor
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 14, Math.max(1, (p.charId === 'ferris_9000' ? 13 : 11) * scaleMod), Math.max(1, 5 * scaleMod), 0, 0, Math.PI * 2);
    ctx.fill();

    // v5.0 Cumulative Psychedelic Trip-Dose Aura Stacking!
    // Tier 1 (>= 350µg): Faint pulsing rainbow outline shimmer & tiny floating neon sparkles!
    if (ug >= 350) {
      const shimmerHue = (game.time * 220) % 360;
      const shimmerR = Math.max(8, 18.5 + Math.sin(game.time * 7.5) * 1.8);
      ctx.save();
      ctx.globalAlpha = clampAlpha(ug >= 1000 ? 0.55 : ug >= 650 ? 0.42 : 0.3);
      ctx.strokeStyle = `hsl(${shimmerHue}, 96%, 64%)`;
      ctx.lineWidth = ug >= 650 ? 2.6 : 1.9;
      ctx.beginPath();
      ctx.arc(0, 1, shimmerR, 0, Math.PI * 2);
      ctx.stroke();

      // Tiny floating neon sparkles rising around player
      const sparkCount = ug >= 1000 ? 7 : ug >= 650 ? 5 : 4;
      for (let s = 0; s < sparkCount; s++) {
        const ph = (game.time * 0.9 + s * (1 / sparkCount)) % 1;
        const sa = game.time * 2.4 + s * ((Math.PI * 2) / sparkCount);
        const sx = Math.cos(sa) * (15 + Math.sin(ph * Math.PI) * 5);
        const sy = 12 - ph * 28;
        const sr = Math.max(1.0, (2.2 - ph * 0.9) * Math.sin(ph * Math.PI));
        ctx.globalAlpha = clampAlpha(Math.sin(ph * Math.PI) * 0.85);
        ctx.fillStyle = `hsl(${(shimmerHue + s * 65) % 360}, 98%, 70%)`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Tier 2 (>= 650µg): Dripping psychedelic chromatic foot-trails + orbiting hallucination rainbow eyes!
    if (ug >= 650) {
      const spd = Math.hypot(p.vx, p.vy);
      const backX = spd > 12 ? -p.vx / spd : -p.facingX;
      const backY = spd > 12 ? -p.vy / spd : -p.facingY;
      ctx.save();
      // Dripping chromatic foot-trails
      for (let d = 0; d < 4; d++) {
        const ph = (game.time * 2.6 + d * 0.25) % 1;
        const dx = backX * (6 + ph * 18) + Math.sin(game.time * 10 + d * 2.1) * 4;
        const dy = 13 + backY * (4 + ph * 12) + Math.cos(game.time * 9 + d) * 1.5;
        const dr = Math.max(1.2, (3.4 - ph * 2.0));
        ctx.globalAlpha = clampAlpha((1 - ph) * 0.72);
        ctx.fillStyle = `hsl(${(game.time * 300 + d * 88) % 360}, 96%, 62%)`;
        ctx.beginPath();
        ctx.ellipse(dx, dy, dr * 1.25, Math.max(0.8, dr * 0.65), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3 Orbiting Hallucination Rainbow Eyes!
      for (let eIdx = 0; eIdx < 3; eIdx++) {
        const ea = game.time * 2.3 + (eIdx * Math.PI * 2) / 3;
        const ex = Math.cos(ea) * 24;
        const ey = Math.sin(ea) * 19 - 2;
        const blink = Math.sin(game.time * 3.4 + eIdx * 2.3) > 0.92;
        const eHue = (game.time * 320 + eIdx * 120) % 360;
        ctx.globalAlpha = 0.86;
        ctx.fillStyle = '#fff8ff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(ex, ey, 5.2, Math.max(1.0, blink ? 1.1 : 3.2), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (!blink) {
          ctx.fillStyle = `hsl(${eHue}, 98%, 58%)`;
          ctx.beginPath();
          ctx.arc(ex + p.facingX * 1.2, ey + p.facingY * 0.8, 2.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = INK;
          ctx.beginPath();
          ctx.arc(ex + p.facingX * 1.2, ey + p.facingY * 0.8, 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Tier 3 (>= 1000µg — 1mg LSD EGO-DEATH!): Full blazing cosmic crown aura + rapid rainbow afterimages!
    if (ug >= 1000) {
      const egoHue = (game.time * 420) % 360;
      ctx.save();
      // Rapid rainbow ghost-afterimage echoes around player body
      for (let g = 0; g < 3; g++) {
        const ga = game.time * 13 + (g * Math.PI * 2) / 3;
        const gx = Math.cos(ga) * 5.2;
        const gy = Math.sin(ga) * 3.8 - 2;
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = `hsl(${(egoHue + g * 120) % 360}, 98%, 64%)`;
        ctx.beginPath();
        ctx.ellipse(gx, gy, 11.5, 14.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Rotating sacred-geometry cosmic halo ring behind player
      ctx.rotate(game.time * 1.8);
      ctx.globalAlpha = 0.58;
      ctx.strokeStyle = `hsl(${egoHue}, 98%, 66%)`;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(8, 23 + Math.sin(game.time * 10) * 2), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Elden-Ring Perfect Blink-Parry Counter-Glow (parryBuffTimer > 0)!
    if (parryBuff > 0) {
      const pHue = (game.time * 460) % 360;
      const pPulse = 0.72 + 0.28 * Math.sin(game.time * 24);
      const pR = Math.max(8, 20.5 + Math.sin(game.time * 18) * 2.2);
      ctx.save();
      ctx.globalAlpha = clampAlpha(0.28 * pPulse);
      ctx.fillStyle = '#ffe03d';
      ctx.beginPath();
      ctx.arc(0, 0, pR + 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = clampAlpha(0.92 * pPulse);
      ctx.strokeStyle = '#ffe03d';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, pR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = clampAlpha(0.75 * pPulse);
      ctx.strokeStyle = `hsl(${pHue}, 98%, 68%)`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, pR + 3.5), 0, Math.PI * 2);
      ctx.stroke();

      // 4 Rotating golden counter-spark flares!
      for (let f = 0; f < 4; f++) {
        const fa = game.time * 7 + (f * Math.PI) * 0.5;
        const fx = Math.cos(fa) * (pR + 2);
        const fy = Math.sin(fa) * (pR + 2);
        ctx.fillStyle = f % 2 === 0 ? '#ffffff' : '#ffe03d';
        ctx.beginPath();
        ctx.arc(fx, fy, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Holy Mantle golden bubble
    if (p.holyMantleReady) {
      ctx.strokeStyle = 'rgba(255, 241, 153, 0.8)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Active FLASCHE countdown ring right around player (Agent 2 & 4 Fix)!
    if (p.flaskBuffTimer > 0) {
      const frac = Math.min(1, p.flaskBuffTimer / 5.2);
      ctx.strokeStyle = '#9aff4d';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 2, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
    }

    // Tier-2 SPACE-TRIP 9000! Prismatic Rainbow Hyperspace Aura!
    if (p.spaceTripTimer > 0) {
      const tFrac = clampAlpha(p.spaceTripTimer / 7.5);
      const hue = (game.time * 360) % 360;
      const tripR = Math.max(8, 25 + Math.sin(game.time * 24) * 3.2);
      ctx.save();
      ctx.strokeStyle = `hsl(${hue}, 96%, 60%)`;
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.arc(0, 1, tripR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * tFrac);
      ctx.stroke();
      ctx.strokeStyle = `hsl(${(hue + 140) % 360}, 96%, 64%)`;
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(0, 1, Math.max(4, tripR - 4.5), 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const a = game.time * 9 + (k * Math.PI * 2) / 6;
        ctx.fillStyle = `hsl(${(hue + k * 60) % 360}, 96%, 68%)`;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (tripR + 3.5), Math.sin(a) * (tripR + 3.5), 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (p.overdriveTimer > 0) {
      // ADHS-OVERDRIVE Blazing Neon Aura!
      const oFrac = clampAlpha(p.overdriveTimer / 6.5);
      const pulseR = 23 + Math.sin(game.time * 22) * 3;
      ctx.save();
      ctx.strokeStyle = '#ff47d1';
      ctx.lineWidth = 3.5;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, 1, Math.max(4, pulseR), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * oFrac);
      ctx.stroke();
      ctx.strokeStyle = '#d2ff4d';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(0, 1, Math.max(4, pulseR - 4), 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 5; k++) {
        const a = game.time * 7.5 + (k * Math.PI * 2) / 5;
        const sx = Math.cos(a) * (pulseR + 3);
        const sy = Math.sin(a) * (pulseR + 3);
        ctx.fillStyle = k % 2 === 0 ? '#ffe03d' : '#ff47d1';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Acid Aura Mutation
    if (p.mutations.includes('acid_aura') || p.transformations.includes('cronenberg')) {
      ctx.strokeStyle = 'rgba(136, 240, 38, 0.65)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 4, Math.max(4, 17 + Math.sin(game.time * 8) * 2), 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.translate(0, walkBob + hoverOff);
    if (game.portalWarpTimer > 0) ctx.rotate((1 - warpScale) * 10);
    ctx.scale(scaleMod * p.squashX * warpScale * deathScale, scaleMod * p.squashY * warpScale * deathScale);

    // Cosmic Transformation dark wings!
    if (p.transformations.includes('cosmic')) {
      ctx.fillStyle = '#241321';
      ctx.strokeStyle = '#ff5266';
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 6, 2);
        ctx.lineTo(side * 22, -10 + Math.sin(game.time * 12) * 3);
        ctx.lineTo(side * 16, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Tentacles Mutation behind body
    if (p.mutations.includes('tentacles')) {
      ctx.strokeStyle = INK;
      ctx.fillStyle = '#e87898';
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        const wave = Math.sin(game.time * 9 + side) * 4;
        ctx.beginPath();
        ctx.moveTo(side * 6, 4);
        ctx.quadraticCurveTo(side * 18, 2 + wave, side * 16, 12 + wave);
        ctx.lineTo(side * 9, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    const lookX = p.facingX * 1.8;
    const lookY = p.facingY * 1.4;

    if (p.charId === 'ferris_9000') {
      // === FERRIS-9000: Cybernetic Red-Orange Space Crab Rig! ===
      const shellCol = cdef?.coatColor ?? '#eb4b20';
      const scuttle = moving ? p.animTime * 22 : p.animTime * 3;
      const snapping = p.muzzleFlashTimer > 0;
      const jawOpen = snapping ? 0.04 : 0.42 + Math.sin(p.animTime * 6.5) * 0.08;

      if (p.mutations.includes('hover_boots')) {
        ctx.fillStyle = '#3ad7f2';
        ctx.beginPath();
        ctx.moveTo(-8, 10); ctx.lineTo(-5, 20 + Math.random() * 4); ctx.lineTo(-1, 10);
        ctx.moveTo(1, 10); ctx.lineTo(5, 20 + Math.random() * 4); ctx.lineTo(8, 10);
        ctx.fill();
      }

      // 4 Scuttling Cybernetic Crab Legs (2 left, 2 right)!
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const side of [-1, 1]) {
        for (let leg = 0; leg < 2; leg++) {
          const lyBase = 3 + leg * 5;
          const stepY = Math.sin(scuttle + leg * Math.PI + (side < 0 ? 0 : Math.PI * 0.5)) * (moving ? 3.2 : 0.7);
          const kx = side * (13.5 + leg * 1.2);
          const ky = lyBase - 2 + stepY * 0.5;
          const fx = side * (16.5 - leg * 1.4);
          const fy = lyBase + 7.5 + stepY;

          ctx.strokeStyle = INK;
          ctx.lineWidth = 4.6;
          ctx.beginPath();
          ctx.moveTo(side * 8, lyBase);
          ctx.lineTo(kx, ky);
          ctx.lineTo(fx, fy);
          ctx.stroke();

          ctx.strokeStyle = '#d93d18';
          ctx.lineWidth = 2.1;
          ctx.stroke();
        }
      }

      // 2 Animated Snapping Plasma Pincer Claws!
      if (!p.pickupAnim) {
        for (const side of [-1, 1]) {
          const clawBob = Math.sin(p.animTime * 7 + side) * 1.2 + (snapping ? -2.2 : 0);
          ctx.save();
          ctx.translate(side * 12.5, -2 + clawBob);
          ctx.rotate(side * (-0.38 + (snapping ? 0.14 : 0)));

          // Armored crab forearm joint
          ctx.strokeStyle = INK;
          ctx.lineWidth = 4.6;
          ctx.beginPath();
          ctx.moveTo(-side * 3.5, 4);
          ctx.lineTo(0, 0);
          ctx.stroke();
          ctx.strokeStyle = '#ff6b2b';
          ctx.lineWidth = 2.2;
          ctx.stroke();

          // Upper & lower articulated snapping pincer blades
          for (const jaw of [-1, 1]) {
            ctx.save();
            ctx.rotate(jaw * jawOpen);
            ctx.fillStyle = '#ff5a1f';
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(side * 6, jaw * 6.5, side * 10.5, jaw * 1.8);
            ctx.quadraticCurveTo(side * 5.2, jaw * 2.2, 0, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // Glowing cyan plasma inner claw edge!
            ctx.strokeStyle = '#3ad7f2';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(side * 2, jaw * 1.1);
            ctx.lineTo(side * 9.5, jaw * 1.7);
            ctx.stroke();
            ctx.restore();
          }

          // Snap spark when muzzleFlashTimer > 0!
          if (snapping) {
            ctx.fillStyle = '#d8fbff';
            ctx.beginPath();
            ctx.arc(side * 9.5, 0, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Cute Bouncy Eyestalks with Glowing Cyan Visor Eyes!
      for (const side of [-1, 1]) {
        const ex = side * 5.8 + lookX * 0.45;
        const ey = -15.5 + hairBounce + lookY * 0.35;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4.4;
        ctx.beginPath();
        ctx.moveTo(side * 4.5, -7);
        ctx.lineTo(ex, ey + 2.5);
        ctx.stroke();
        ctx.strokeStyle = '#ff7b3b';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Glowing cyan visor pod on stalk tip
        ctx.fillStyle = p.mutations.includes('xray_glasses') ? '#73ffba' : '#3ad7f2';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(ex - 4.2, ey - 3.2, 8.4, 6.2, 2.8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 1.4 + lookX * 0.4, ey - 0.8 + lookY * 0.3, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rounded Armored Cybernetic Crab Shell!
      ctx.fillStyle = shellCol;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(w * 0.6, 0.5, 13.5, 10.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Shell armor ridge highlight + cyber steel plate & cyan core vent
      ctx.strokeStyle = '#ff975e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(w * 0.6, 1.5, 9.2, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
      ctx.fillStyle = '#7e97a1';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-5.5, -5.5, 11, 5.2, 2.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3ad7f2';
      ctx.fillRect(-3.2, -3.9, 6.4, 2.1);

      // Crab mouth smirk
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-4.5, 4.5);
      ctx.quadraticCurveTo(0, 6.5, 4.5, 4.5);
      ctx.stroke();

      if (p.mutations.includes('thorns')) {
        ctx.fillStyle = '#93de3c';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-12, 0); ctx.lineTo(-18, -3); ctx.lineTo(-12, 4);
        ctx.moveTo(12, 0); ctx.lineTo(18, -3); ctx.lineTo(12, 4);
        ctx.fill();
        ctx.stroke();
      }
    } else {
      // === HUMANOID / GURKVEX RIGS ===
      // Animated Cartoon Legs & Shoes (with lively stride horizontal + vertical bounce!)
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      if (!p.mutations.includes('hover_boots')) {
        ctx.fillStyle = p.charId === 'cosmo_klaus' ? '#7b2cbf' : '#2d3a42';
        ctx.beginPath();
        ctx.ellipse(-4.5 - stride * 1.3, 12 + stride * 2.6, 3.6, 2.4, 0, 0, Math.PI * 2);
        ctx.ellipse(4.5 + stride * 1.3, 12 - stride * 2.6, 3.6, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#3ad7f2';
        ctx.beginPath();
        ctx.moveTo(-6, 12); ctx.lineTo(-3, 21 + Math.random() * 4); ctx.lineTo(0, 12);
        ctx.moveTo(2, 12); ctx.lineTo(5, 21 + Math.random() * 4); ctx.lineTo(8, 12);
        ctx.fill();
      }

      if (p.charId === 'gurkvex') {
        // Ridged Cartoon Pickle with Scrap Exoskeleton Straps!
        ctx.fillStyle = '#5ec93c';
        ctx.beginPath();
        ctx.roundRect(-9 + w, -16, 18, 28, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#368720';
        ctx.beginPath();
        ctx.arc(-5, -9, 2, 0, Math.PI * 2);
        ctx.arc(6, 4, 2.2, 0, Math.PI * 2);
        ctx.arc(-4, 7, 1.8, 0, Math.PI * 2);
        ctx.fill();
        // Scrap harness strap
        ctx.strokeStyle = '#7e8f96';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-8, 4); ctx.lineTo(8, 8);
        ctx.stroke();
      } else {
        // Animated Swinging Cartoon Arms (opposite to legs!) when not holding up an item
        if (!p.pickupAnim) {
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.1;
          ctx.fillStyle = cdef?.coatColor ?? '#f3f7f4';
          ctx.beginPath();
          ctx.ellipse(-10.2, 5.5 - armSwing * 0.7, 2.6, 4.2, 0.25 + armSwing * 0.08, 0, Math.PI * 2);
          ctx.ellipse(10.2, 5.5 + armSwing * 0.7, 2.6, 4.2, -0.25 - armSwing * 0.08, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Lab Coat / Torso
        ctx.fillStyle = cdef?.coatColor ?? '#f3f7f4';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-9, 1, 18, 12, 4);
        ctx.fill();
        ctx.stroke();

        if (p.charId === 'vex') {
          ctx.fillStyle = '#7ed9e8';
          ctx.fillRect(-3.5, 2, 7, 10);
        } else if (p.charId === 'cosmo_klaus') {
          // Rainbow Tie-Dye Coat Hem + Golden Peace-Sign Amulet!
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(-8.2, 1.8, 16.4, 10.6, 3.2);
          ctx.clip();
          const tieCols = ['#ff2e63', '#ff8a29', '#ffe03d', '#46e83a', '#3ad7f2', '#c46bff'];
          for (let s = 0; s < tieCols.length; s++) {
            const waveY = Math.sin(game.time * 5 + s * 1.1) * 1.1;
            ctx.fillStyle = tieCols[s];
            ctx.fillRect(-9 + s * 3.1, 7.2 + waveY, 3.3, 6.5);
          }
          ctx.restore();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(-9, 1, 18, 12, 4);
          ctx.stroke();

          // Peace-Sign Amulet on Gold Chain!
          ctx.strokeStyle = '#ffe03d';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-4, 1.5);
          ctx.lineTo(0, 6.2);
          ctx.lineTo(4, 1.5);
          ctx.stroke();
          ctx.fillStyle = '#ffe03d';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(0, 7.6, 3.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(0, 4.6); ctx.lineTo(0, 10.5);
          ctx.moveTo(0, 7.6); ctx.lineTo(-2.1, 9.7);
          ctx.moveTo(0, 7.6); ctx.lineTo(2.1, 9.7);
          ctx.stroke();
        }

        if (p.mutations.includes('thorns')) {
          ctx.fillStyle = '#93de3c';
          ctx.beginPath();
          ctx.moveTo(-9, 5); ctx.lineTo(-15, 2); ctx.lineTo(-9, 9);
          ctx.moveTo(9, 5); ctx.lineTo(15, 2); ctx.lineTo(9, 9);
          ctx.fill();
          ctx.stroke();
        }

        // Hair back layer (with stride hair bounce!)
        if (p.charId === 'vex') {
          ctx.fillStyle = p.mutations.includes('slime_hair') ? '#7cff47' : cdef.hairColor;
          ctx.beginPath();
          ctx.moveTo(-11, -3 + hairBounce); ctx.lineTo(-17, -7 + hairBounce); ctx.lineTo(-12, -12 + hairBounce); ctx.lineTo(-14, -19 + hairBounce);
          ctx.lineTo(-5, -15 + hairBounce); ctx.lineTo(0, -23 + hairBounce); ctx.lineTo(6, -15 + hairBounce); ctx.lineTo(14, -19 + hairBounce);
          ctx.lineTo(12, -12 + hairBounce); ctx.lineTo(17, -7 + hairBounce); ctx.lineTo(11, -3 + hairBounce);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (p.charId === 'cosmo_klaus') {
          // Huge Wild Magenta Spiky Afro-Hair!
          const afroCol = p.mutations.includes('slime_hair') ? '#7cff47' : (cdef?.hairColor ?? '#e639b8');
          ctx.fillStyle = afroCol;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          const spikes = 14;
          for (let i = 0; i < spikes; i++) {
            const a = Math.PI * 0.85 + (i / (spikes - 1)) * Math.PI * 1.3;
            const rad = i % 2 === 0 ? 18.5 + Math.sin(game.time * 6 + i) * 0.9 : 13.8;
            const hx = Math.cos(a) * rad;
            const hy = -9.5 + hairBounce + Math.sin(a) * rad * 0.92;
            if (i === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Fluffy hot-pink afro highlight puffs
          ctx.fillStyle = '#ff8ce6';
          ctx.beginPath();
          ctx.arc(-7.5, -16 + hairBounce, 3.2, 0, Math.PI * 2);
          ctx.arc(6.5, -17.5 + hairBounce, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Head
        const headR = p.mutations.includes('big_head') ? 12 : 10.2;
        ctx.fillStyle = cdef?.skinColor ?? '#e7c9a8';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        if (p.charId === 'drone09') ctx.roundRect(-10 + w, -16, 20, 18, 5);
        else ctx.ellipse(w, -6, headR, headR * 1.05, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (p.charId === 'milo') {
          ctx.fillStyle = p.mutations.includes('slime_hair') ? '#7cff47' : cdef.hairColor;
          ctx.beginPath();
          ctx.arc(0, -10 + hairBounce * 0.7, 11, Math.PI * 1.05, Math.PI * 1.95);
          ctx.fill();
          ctx.stroke();
          // Milo's panic sweat drop!
          ctx.fillStyle = '#57e3ff';
          ctx.beginPath();
          ctx.ellipse(10.5, -11, 2, 3.2, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Iron Jaw Mutation (previously unrendered — Agent 5 & 8 fix!)
      if (p.mutations.includes('iron_jaw')) {
        ctx.fillStyle = '#8fa3ab';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-6.5, -2.5, 13, 5.5, 2);
        ctx.fill();
        ctx.stroke();
      }

      // Drunk Blush Mutation (previously unrendered — Agent 5 & 8 fix!)
      if (p.mutations.includes('drunk_blush') || p.flaskBuffTimer > 0) {
        ctx.fillStyle = 'rgba(239, 63, 81, 0.45)';
        ctx.beginPath();
        ctx.arc(-6, -3.5, 2.6, 0, Math.PI * 2);
        ctx.arc(6, -3.5, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Expressive Cartoon Eyes & Spinning Hypnotic Spiral Glasses!
      if (p.mutations.includes('visor') || p.charId === 'drone09') {
        ctx.fillStyle = '#3ad7f2';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-8 + lookX * 0.5, -10 + lookY * 0.4, 16, 6.5, 3);
        ctx.fill();
        ctx.stroke();
      } else if (p.charId === 'cosmo_klaus') {
        // Spinning Hypnotic Spiral Glasses (ctx.arc concentric spirals!)
        const spin = game.time * 9.5;
        for (let idx = 0; idx < 2; idx++) {
          const ex = idx === 0 ? -4.7 : 4.7;
          const gx = ex + lookX * 0.35;
          const gy = -6.8 + lookY * 0.25;
          const dir = idx === 0 ? 1 : -1;

          // White lens + gold rim + dark INK frame
          ctx.fillStyle = '#fff5ff';
          ctx.strokeStyle = '#ffe03d';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(gx, gy, 4.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.1;
          ctx.stroke();

          // Concentric spinning spiral arcs inside each lens!
          ctx.save();
          ctx.translate(gx, gy);
          ctx.rotate(spin * dir);
          ctx.lineCap = 'round';
          ctx.strokeStyle = idx === 0 ? '#c46bff' : '#3ad7f2';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, 3.3, 0, Math.PI * 1.35);
          ctx.stroke();
          ctx.strokeStyle = '#ff2e63';
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.arc(0, 0, 2.1, Math.PI * 0.55, Math.PI * 1.9);
          ctx.stroke();
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(0, 0, 1.1, Math.PI, Math.PI * 2.4);
          ctx.stroke();
          ctx.restore();
        }
        // Golden glasses bridge
        ctx.strokeStyle = '#ffe03d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-0.8 + lookX * 0.35, -6.8 + lookY * 0.25);
        ctx.lineTo(0.8 + lookX * 0.35, -6.8 + lookY * 0.25);
        ctx.stroke();
      } else {
        for (const ex of [-4.2, 4.2]) {
          ctx.fillStyle = p.mutations.includes('xray_glasses') ? '#73ffba' : '#ffffff';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.arc(ex + lookX * 0.4, -7 + lookY * 0.3, 4.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          this.drawStarPupil(ctx, ex + lookX * 0.9, -7 + lookY * 0.8, 1.8);
        }
        if (p.charId === 'vex') {
          ctx.strokeStyle = cdef.hairColor;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-8, -12.5);
          ctx.quadraticCurveTo(0, -10.5, 8, -12.5);
          ctx.stroke();
        }
      }

      // Dynamic Mouth (grimace on hurt, panic O for Milo, groovy grin for Cosmo-Klaus, smirk + drool for Vex!)
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      if (p.invulnTimer > 0.65 || p.charId === 'milo') {
        ctx.fillStyle = '#241416';
        ctx.beginPath();
        ctx.ellipse(0, -0.5, 2.6, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(-4, -0.5);
        ctx.quadraticCurveTo(0, p.charId === 'gurkvex' ? -2.5 : p.charId === 'cosmo_klaus' ? 2.4 : 0.8, 4, -0.5);
        ctx.stroke();
      }
      if (p.charId === 'vex') {
        ctx.fillStyle = '#8dff3d';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(3.6, 1.4, 2.1, 3, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Shared Head/Crown Mutations (work on ALL characters including ferris_9000 & cosmo_klaus!)
    if (p.mutations.includes('halo_ring')) {
      ctx.strokeStyle = '#ffe875';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, -21, 9, 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (p.mutations.includes('horn_crown')) {
      ctx.fillStyle = '#ef3f51';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, -14); ctx.lineTo(-13, -24); ctx.lineTo(-2, -16);
      ctx.moveTo(7, -14); ctx.lineTo(13, -24); ctx.lineTo(2, -16);
      ctx.fill();
      ctx.stroke();
    }

    if (p.mutations.includes('third_eye')) {
      ctx.fillStyle = '#c8ff57';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -14, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawStarPupil(ctx, 0, -14, 1.4);
    }

    if (p.mutations.includes('spark_coil')) {
      ctx.strokeStyle = '#3ad7f2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, -16); ctx.lineTo(-7, -21); ctx.lineTo(0, -18); ctx.lineTo(8, -22);
      ctx.stroke();
    }

    // Swiveling Cartoon PORTAL-GUN + Recoil + 2-Frame Muzzle Flash (Agent 5 & 8 Upgrade)!
    if (!p.pickupAnim) {
      const gunAng = Math.atan2(p.aimY, p.aimX);
      const kick = p.recoilTimer > 0 ? -4 * (p.recoilTimer / 0.09) : 0;
      ctx.save();
      ctx.translate(0, 3);
      ctx.rotate(gunAng);
      ctx.translate(9 + kick, 0);
      if (p.charId !== 'ferris_9000') {
        // Gun barrel
        ctx.fillStyle = '#d9e3e6';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-2, -3.5, 12, 7, 2.5);
        ctx.fill();
        ctx.stroke();
        // Glowing portal fluid bulb on top!
        ctx.fillStyle =
          p.charId === 'cosmo_klaus'
            ? `hsl(${(game.time * 280) % 360}, 95%, 62%)`
            : p.weaponOverrides.includes('ring')
              ? '#3ad7f2'
              : '#46e83a';
        ctx.beginPath();
        ctx.arc(3, -3.5, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Chunky 6-Point Cartoon Comic Muzzle Star Flash!
      if (p.muzzleFlashTimer > 0) {
        const isOver = p.overdriveTimer > 0 || p.spaceTripTimer > 0;
        const flashScale = 0.85 + Math.min(0.45, p.muzzleFlashTimer * 6);
        const mx = p.charId === 'ferris_9000' ? 9.5 : 12.5;
        ctx.save();
        ctx.translate(mx, 0);
        ctx.scale(flashScale, flashScale);
        // Outer 6-point comic burst with thick INK outline
        ctx.fillStyle =
          p.spaceTripTimer > 0
            ? `hsl(${(game.time * 360) % 360}, 95%, 60%)`
            : p.charId === 'ferris_9000'
              ? '#ff6b21'
              : isOver
                ? '#ff47d1'
                : '#7cff3a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6;
          const r = i % 2 === 0 ? (i === 0 ? 13.5 : 10.8) : 4.6;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Blazing inner 6-point white (or cyan/gold) core star
        ctx.fillStyle = p.charId === 'ferris_9000' ? '#3ad7f2' : isOver ? '#ffe03d' : '#ffffff';
        ctx.beginPath();
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6;
          const r = i % 2 === 0 ? (i === 0 ? 7.8 : 6.2) : 2.5;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // Isaac-Style OVERHEAD ITEM HOLD-UP Animation (Agents 5 & 6)!
    if (p.pickupAnim) {
      const pa = p.pickupAnim;
      // Overhead spotlight beam
      ctx.fillStyle = pa.quality === 4 ? 'rgba(255, 224, 82, 0.28)' : 'rgba(70, 232, 58, 0.24)';
      ctx.beginPath();
      ctx.moveTo(-22, -62); ctx.lineTo(22, -62); ctx.lineTo(14, 14); ctx.lineTo(-14, 14);
      ctx.closePath();
      ctx.fill();
      // Raised celebratory arms!
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-8, 2); ctx.lineTo(-12, -16);
      ctx.moveTo(8, 2); ctx.lineTo(12, -16);
      ctx.stroke();
      drawCrazySubstanceGlyph(ctx, 0, -28, pa.iconKey, pa.color, game.time, false);
    }

    // 1000µg EGO-DEATH Blazing Cosmic Prismatic Crown floating above head!
    if ((p.tripDoseUg ?? 150) >= 1000) {
      const cHue = (game.time * 320) % 360;
      const cBob = Math.sin(game.time * 7.5) * 2.2;
      ctx.save();
      ctx.translate(0, -25 + cBob);
      // Radiant halo disk behind crown
      ctx.globalAlpha = 0.42;
      ctx.fillStyle = `hsl(${cHue}, 98%, 64%)`;
      ctx.beginPath();
      ctx.arc(0, -2, Math.max(4, 12 + Math.sin(game.time * 12) * 1.8), 0, Math.PI * 2);
      ctx.fill();

      // Blazing cosmic 5-spike crown!
      ctx.globalAlpha = 1;
      ctx.fillStyle = `hsl(${(cHue + 55) % 360}, 98%, 66%)`;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-10, 4);
      ctx.lineTo(-12, -5);
      ctx.lineTo(-5, -1);
      ctx.lineTo(0, -10);
      ctx.lineTo(5, -1);
      ctx.lineTo(12, -5);
      ctx.lineTo(10, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cosmic glowing third-eye jewel inside crown
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -1.2, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `hsl(${(cHue + 180) % 360}, 98%, 54%)`;
      ctx.beginPath();
      ctx.arc(0, -1.2, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Beam Charge Orb
    if (p.weaponOverrides.includes('beam') && !p.weaponOverrides.includes('ring') && p.chargeRatio > 0.08) {
      const r = Math.max(1, 3 + p.chargeRatio * 9);
      ctx.fillStyle = '#b8ff47';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.aimX * 16, -2 + p.aimY * 16, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Chainsaw Yo-Yo weapon override
    if (p.weaponOverrides.includes('saw')) {
      ctx.save();
      ctx.strokeStyle = '#ff9c33';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.sawX, p.sawY);
      ctx.stroke();
      ctx.setLineDash([]);

      const sawR = 16 + p.projectileSize * 0.55;
      ctx.translate(p.sawX, p.sawY);
      ctx.rotate(game.time * 16);
      ctx.fillStyle = p.weaponOverrides.includes('beam') ? '#46e83a' : '#ff7e29';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI * 2) / 16;
        const rad = i % 2 === 0 ? sawR : sawR * 0.65;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe875';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawOrbitalsAndDrones(ctx: CanvasRenderingContext2D, game: GameEngine, p: PlayerState): void {
    for (let i = 0; i < p.synergy.orbitals; i++) {
      const ang = p.orbitalAngle + (i * Math.PI * 2) / p.synergy.orbitals;
      const ox = p.x + Math.cos(ang) * 30;
      const oy = p.y + Math.sin(ang) * 30;
      ctx.save();
      ctx.fillStyle = '#e7c9a8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ox, oy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(ox - 2.5, oy - 1, 2.2, 0, Math.PI * 2);
      ctx.arc(ox + 2.5, oy - 1, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.fillRect(ox - 3, oy - 1.5, 1.4, 1.4);
      ctx.fillRect(ox + 2, oy - 1.5, 1.4, 1.4);
      ctx.restore();
    }

    for (let i = 0; i < p.synergy.helperDrones; i++) {
      const ang = -p.orbitalAngle * 0.7 + i * 2.4;
      const dx = p.x + Math.cos(ang) * 38;
      const dy = p.y + Math.sin(ang) * 38;
      ctx.save();
      ctx.fillStyle = '#3ad7f2';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(dx, dy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(dx, dy - 1, 3.5, 0, Math.PI * 2);
      ctx.fill();
      this.drawStarPupil(ctx, dx, dy - 1, 1.3);
      ctx.restore();
    }

    // LSD-Disco-Orbital: Spinning faceted silver-rainbow disco ball flashing colorful facet squares!
    if (p.synergy.discoOrbital) {
      const dAng = p.orbitalAngle * 1.25 + 1.15;
      const bx = p.x + Math.cos(dAng) * 44;
      const by = p.y + Math.sin(dAng) * 44;
      const ballR = 9.5;
      const hue = (game.time * 260) % 360;

      ctx.save();
      ctx.translate(bx, by);

      // Pulsing psychedelic disco glow halo
      ctx.save();
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = `hsl(${hue}, 96%, 62%)`;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, ballR + 4.8 + Math.sin(game.time * 12) * 1.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Rotating sparkle disco light rays
      ctx.save();
      ctx.rotate(game.time * 3.4);
      for (let r = 0; r < 4; r++) {
        const ra = (r * Math.PI) / 2;
        const rLen = 14 + Math.sin(game.time * 14 + r * 2) * 3;
        ctx.globalAlpha = 0.65;
        ctx.strokeStyle = `hsl(${(hue + r * 90) % 360}, 96%, 68%)`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ra) * (ballR + 1), Math.sin(ra) * (ballR + 1));
        ctx.lineTo(Math.cos(ra) * rLen, Math.sin(ra) * rLen);
        ctx.stroke();
      }
      ctx.restore();

      // Faceted silver-rainbow disco ball interior (clipped to sphere)
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, ballR, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = '#cfdce3';
      ctx.fillRect(-ballR, -ballR, ballR * 2, ballR * 2);

      const facetCols = ['#ffffff', '#9cb2bd', '#ff2e63', '#3ad7f2', '#ffe03d', '#c46bff', '#46e83a', '#e8f3f8'];
      const step = 4.6;
      const spinShift = (game.time * 18) % step;
      const flashTick = Math.floor(game.time * 11);
      for (let row = -2; row <= 2; row++) {
        for (let col = -3; col <= 3; col++) {
          const fx = col * step + spinShift - step * 0.5;
          const fy = row * step - step * 0.5;
          const idx = Math.abs(row * 7 + col * 5 + flashTick) % facetCols.length;
          ctx.fillStyle = facetCols[idx];
          ctx.fillRect(fx, fy, step - 0.7, step - 0.7);
        }
      }
      ctx.restore();

      // Crisp dark INK outer outline & specular glint
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(0, 0, ballR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-3.2, -3.2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Kater-Klon (quantumClone): Translucent wobbly tipsy mini-Vex with hiccup bubbles!
    if (p.synergy.quantumClone && p.cloneX !== undefined && p.cloneY !== undefined) {
      const cx = p.cloneX;
      const cy = p.cloneY;
      const tipsyTilt = Math.sin(game.time * 5.2) * 0.24;
      const bobY = Math.sin(game.time * 7.6) * 3.1;

      ctx.save();
      ctx.translate(cx, cy);

      // Soft translucent clone ground shadow
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#071417';
      ctx.beginPath();
      ctx.ellipse(0, 12, 8.5, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Translucent wobbly tipsy mini-Vex body
      ctx.globalAlpha = 0.74;
      ctx.translate(0, bobY);
      ctx.rotate(tipsyTilt);
      ctx.scale(0.78, 0.78);

      // Holographic quantum aura ring
      ctx.strokeStyle = '#6cf7ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -1, Math.max(1, 16 + Math.sin(game.time * 9) * 1.2), 0, Math.PI * 2);
      ctx.stroke();

      // Mini lab coat
      ctx.fillStyle = '#c8f8ff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.roundRect(-8, 1, 16, 11, 4);
      ctx.fill();
      ctx.stroke();

      // Spiky mini-Vex cyan hair
      ctx.fillStyle = '#7bf0ff';
      ctx.beginPath();
      ctx.moveTo(-10, -3); ctx.lineTo(-15, -7); ctx.lineTo(-11, -12); ctx.lineTo(-12, -18);
      ctx.lineTo(-4, -14); ctx.lineTo(0, -21); ctx.lineTo(5, -14); ctx.lineTo(12, -18);
      ctx.lineTo(11, -12); ctx.lineTo(15, -7); ctx.lineTo(10, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tipsy mini-Vex head + rosy drunk blush
      ctx.fillStyle = '#e7d5bc';
      ctx.beginPath();
      ctx.ellipse(0, -6, 9.5, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 71, 130, 0.55)';
      ctx.beginPath();
      ctx.arc(-5.5, -3.5, 2.5, 0, Math.PI * 2);
      ctx.arc(5.5, -3.5, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Dizzy half-lidded tipsy eyes
      for (const ex of [-3.8, 3.8]) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ex, -7, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ex + Math.sin(game.time * 8 + ex) * 1.1, -6.5, 1.3, 0, Math.PI * 2);
        ctx.fill();
        // Droopy eyelid
        ctx.fillStyle = '#d4bf9f';
        ctx.fillRect(ex - 3.5, -10.8, 7, 3.2);
      }

      // Goofy hiccup 'o' mouth + lime drool
      ctx.fillStyle = '#241416';
      ctx.beginPath();
      ctx.ellipse(0, -0.5, 2.2, 1.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8dff3d';
      ctx.beginPath();
      ctx.ellipse(2.8, 1.8, 1.6, 2.4, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Rising fizzy hiccup bubbles floating above Kater-Klon!
      for (let b = 0; b < 3; b++) {
        const ph = (game.time * 1.25 + b * 0.34) % 1;
        const bx = 5 + Math.sin(game.time * 6 + b * 2.4) * 5;
        const by = -14 - ph * 22;
        const br = Math.max(1.2, (3.1 - ph * 1.4));
        ctx.globalAlpha = Math.max(0, Math.min(1, (1 - ph) * 0.85));
        ctx.fillStyle = b % 2 === 0 ? '#b8ff75' : '#9ff6ff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawEnemies(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    // Draw Synapse Leech healing tether beams behind enemies
    for (const e of room.enemies) {
      if (e.kind === 'synapse_leech' && e.healTargetId) {
        const ally = room.enemies.find((x) => x.id === e.healTargetId);
        if (ally) {
          ctx.save();
          ctx.strokeStyle = '#73ffba';
          ctx.lineWidth = 3;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(ally.x, ally.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    for (const e of room.enemies) this.drawSingleEnemy(ctx, game, e);
  }

  private drawSingleEnemy(ctx: CanvasRenderingContext2D, game: GameEngine, e: EnemyEntity): void {
    const def = ENEMY_DEFS[e.kind];

    // Rift Reinforcement 1.0s Swirling Green/Gold Portal Materialization Countdown Ring!
    if (e.spawnGrace > 0) {
      const frac = Math.max(0, Math.min(1, e.spawnGrace / 1.05));
      const progress = 1 - frac;
      const pulse = Math.sin(game.time * 18 + e.animSeed) * 1.6;
      const ringR = Math.max(2, e.radius + 8 + frac * 10 + pulse);
      const vortexR = Math.max(2, e.radius * (0.45 + progress * 0.65));

      ctx.save();
      ctx.translate(e.x, e.y);

      // Toxic green portal base pool
      ctx.globalAlpha = Math.max(0, Math.min(1, 0.34 + progress * 0.44));
      ctx.fillStyle = '#1b8a23';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2, vortexR + 2.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Swirling green & gold inner portal arcs
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.rotate(game.time * 7.2);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#46e83a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2, vortexR), 0, Math.PI * 1.35);
      ctx.stroke();
      ctx.strokeStyle = '#ffe03d';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2, vortexR * 0.62), Math.PI * 0.6, Math.PI * 1.85);
      ctx.stroke();
      ctx.restore();

      // Materializing enemy core silhouette
      ctx.globalAlpha = Math.max(0, Math.min(1, 0.24 + progress * 0.48));
      ctx.fillStyle = def.primaryColor;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1, e.radius * Math.max(0.28, progress)), 0, Math.PI * 2);
      ctx.fill();

      // Shrinking countdown progress arc (1.0s telegraph -> 0)
      ctx.globalAlpha = 1;
      const startA = -Math.PI * 0.5;
      const endA = startA + Math.PI * 2 * frac;
      if (frac > 0.01) {
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5.6;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, startA, endA);
        ctx.stroke();

        ctx.strokeStyle = frac < 0.35 ? '#ffe03d' : '#8dff3d';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, startA, endA);
        ctx.stroke();

        // Glowing leading spark dot on the countdown arc tip
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(Math.cos(endA) * ringR, Math.sin(endA) * ringR, Math.max(1.5, 2.8), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
      return;
    }

    // Floor Telegraphs BEFORE Attacks!
    if (e.telegraphTimer > 0) {
      ctx.save();
      if ((e.telegraphType === 'jump' || e.telegraphType === 'burrow' || e.telegraphType === 'lob') && e.telegraphX !== undefined && e.telegraphY !== undefined) {
        ctx.strokeStyle = '#ff4757';
        ctx.fillStyle = 'rgba(255, 71, 87, 0.24)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(e.telegraphX, e.telegraphY, e.telegraphType === 'lob' ? 24 : e.radius + 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if ((e.telegraphType === 'laser' || e.telegraphType === 'charge') && e.telegraphX !== undefined && e.telegraphY !== undefined) {
        const la = Math.atan2(e.telegraphY - e.y, e.telegraphX - e.x);
        const len =
          e.telegraphType === 'charge'
            ? 180
            : e.kind === 'sarcasm_bot'
              ? 280
              : e.kind === 'bureaucrat_bug'
                ? 265
                : 490;
        const angles =
          e.telegraphType === 'laser' && e.kind === 'boss_cronenberg'
            ? [la - 0.28, la, la + 0.28]
            : e.telegraphType === 'laser' && e.kind === 'boss_kraken' && e.phase >= 2
              ? [la - 0.22, la + 0.22]
              : [la];
        ctx.strokeStyle = 'rgba(255, 61, 77, 0.82)';
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        for (const a of angles) {
          ctx.moveTo(e.x, e.y);
          ctx.lineTo(e.x + Math.cos(a) * len, e.y + Math.sin(a) * len);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (e.telegraphType === 'grid' && e.telegraphX !== undefined && e.telegraphY !== undefined) {
        ctx.strokeStyle = 'rgba(255, 61, 77, 0.78)';
        ctx.lineWidth = 3.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(TILE_SIZE, e.telegraphY); ctx.lineTo(ROOM_WIDTH - TILE_SIZE, e.telegraphY);
        ctx.moveTo(e.telegraphX, TILE_SIZE); ctx.lineTo(e.telegraphX, ROOM_HEIGHT - TILE_SIZE);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (e.telegraphType === 'andre_cross' && e.telegraphX !== undefined && e.telegraphY !== undefined) {
        const gx = e.telegraphX;
        const gy = e.telegraphY;
        const minX = TILE_SIZE;
        const maxX = ROOM_WIDTH - TILE_SIZE;
        const minY = TILE_SIZE;
        const maxY = ROOM_HEIGHT - TILE_SIZE;
        const clipDiag = (sx: number, sy: number): { x: number; y: number } => {
          let tMin = 10000;
          if (sx > 0) tMin = Math.min(tMin, (maxX - gx) / sx);
          else if (sx < 0) tMin = Math.min(tMin, (minX - gx) / sx);
          if (sy > 0) tMin = Math.min(tMin, (maxY - gy) / sy);
          else if (sy < 0) tMin = Math.min(tMin, (minY - gy) / sy);
          return { x: gx + sx * tMin, y: gy + sy * tMin };
        };
        const blink = Math.floor(game.time * 22) % 2 === 0;
        ctx.setLineDash([9, 6]);
        ctx.lineWidth = 3.8;
        ctx.strokeStyle = blink ? 'rgba(255, 46, 99, 0.92)' : 'rgba(255, 224, 61, 0.92)';
        ctx.beginPath();
        ctx.moveTo(minX, gy); ctx.lineTo(maxX, gy);
        ctx.moveTo(gx, minY); ctx.lineTo(gx, maxY);
        ctx.stroke();
        // Both diagonals (×)
        const d1a = clipDiag(-1, -1);
        const d1b = clipDiag(1, 1);
        const d2a = clipDiag(-1, 1);
        const d2b = clipDiag(1, -1);
        ctx.strokeStyle = blink ? 'rgba(255, 224, 61, 0.92)' : 'rgba(255, 46, 99, 0.92)';
        ctx.beginPath();
        ctx.moveTo(d1a.x, d1a.y); ctx.lineTo(d1b.x, d1b.y);
        ctx.moveTo(d2a.x, d2a.y); ctx.lineTo(d2b.x, d2b.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255, 46, 99, 0.32)';
        ctx.beginPath();
        ctx.arc(gx, gy, Math.max(6, 14 + Math.sin(game.time * 24) * 3), 0, Math.PI * 2);
        ctx.fill();
      } else if (e.telegraphType === 'andre_slam') {
        // Huge pulsing red-and-gold 135px warning sweep fan (±1.15 rad around e.slamAngle) + "⚠ FSK 99 ⚠" stamp!
        const slamAng = e.slamAngle ?? e.facing;
        const sweepR = 135;
        const halfArc = 1.15;
        const startA = slamAng - halfArc;
        const endA = slamAng + halfArc;
        const pulse = 0.5 + 0.5 * Math.sin(game.time * 22);
        const blink = Math.floor(game.time * 18) % 2 === 0;

        // Pulsing red-and-gold translucent warning sector
        const fanGrad = ctx.createRadialGradient(e.x, e.y, 14, e.x, e.y, sweepR);
        fanGrad.addColorStop(0, `rgba(255, 46, 99, ${Math.max(0, Math.min(1, 0.14 + pulse * 0.14))})`);
        fanGrad.addColorStop(0.68, `rgba(255, 46, 99, ${Math.max(0, Math.min(1, 0.24 + pulse * 0.14))})`);
        fanGrad.addColorStop(1, `rgba(255, 224, 61, ${Math.max(0, Math.min(1, 0.34 + pulse * 0.18))})`);
        ctx.fillStyle = fanGrad;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.arc(e.x, e.y, sweepR, startA, endA);
        ctx.closePath();
        ctx.fill();

        // Expanding inner danger timing ripple
        const waveR = Math.max(18, 22 + ((game.time * 190) % (sweepR - 22)));
        ctx.strokeStyle = blink ? 'rgba(255, 224, 61, 0.78)' : 'rgba(255, 46, 99, 0.78)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(e.x, e.y, waveR, startA, endA);
        ctx.stroke();

        // Bold dashed boundary lines & outer sweep arc
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = blink ? '#ff2e63' : '#ffe03d';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(startA) * sweepR, e.y + Math.sin(startA) * sweepR);
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(endA) * sweepR, e.y + Math.sin(endA) * sweepR);
        ctx.stroke();
        ctx.strokeStyle = blink ? '#ffe03d' : '#ff2e63';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(e.x, e.y, sweepR, startA, endA);
        ctx.stroke();
        ctx.setLineDash([]);

        // Bold "⚠ FSK 99 ⚠" center stamp pill inside the fan!
        const sx = e.x + Math.cos(slamAng) * 74;
        const sy = e.y + Math.sin(slamAng) * 74;
        ctx.save();
        ctx.translate(sx, sy);
        const sScale = 1 + pulse * 0.1;
        ctx.scale(sScale, sScale);
        ctx.fillStyle = blink ? '#a80c32' : '#1b0d14';
        ctx.strokeStyle = blink ? '#ffe03d' : '#ff2e63';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-42, -12, 84, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.font = '800 10.5px "Bungee", "Chakra Petch", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.2;
        ctx.strokeText('⚠ FSK 99 ⚠', 0, 0.5);
        ctx.fillStyle = '#ffe03d';
        ctx.fillText('⚠ FSK 99 ⚠', 0, 0.5);
        ctx.restore();
      } else if (e.telegraphType === 'vomit_fan') {
        // Pulsing neon-lime/rainbow vomit spray warning cone!
        const ang = e.facing;
        const coneR = 96;
        const halfC = 0.52;
        const hue = (game.time * 280 + e.id * 35) % 360;
        ctx.fillStyle = e.kind === 'puke_hydra' ? `hsla(${hue}, 95%, 58%, 0.2)` : 'rgba(136, 240, 38, 0.22)';
        ctx.strokeStyle = e.kind === 'puke_hydra' ? `hsl(${hue}, 95%, 62%)` : '#b8ff47';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.arc(e.x, e.y, coneR, ang - halfC, ang + halfC);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (e.telegraphType === 'nova_ring') {
        // Pulsing expanding crimson-gold danger ring telegraph around the boss (e.radius + 14..115)!
        const innerR = Math.max(8, e.radius + 14);
        const outerR = Math.max(innerR + 12, 115);
        const pulse = 0.5 + 0.5 * Math.sin(game.time * 22);
        const blink = Math.floor(game.time * 18) % 2 === 0;
        const expandPhase = (game.time * 2.1) % 1;
        const waveR = Math.max(innerR, innerR + expandPhase * (outerR - innerR));
        const wave2Phase = (expandPhase + 0.5) % 1;
        const wave2R = Math.max(innerR, innerR + wave2Phase * (outerR - innerR));

        // Radial crimson-gold warning zone
        const novaGrad = ctx.createRadialGradient(e.x, e.y, innerR * 0.7, e.x, e.y, outerR);
        novaGrad.addColorStop(0, `rgba(255, 46, 99, ${clampAlpha(0.08 + pulse * 0.1)})`);
        novaGrad.addColorStop(0.68, `rgba(255, 46, 99, ${clampAlpha(0.22 + pulse * 0.14)})`);
        novaGrad.addColorStop(1, `rgba(255, 224, 61, ${clampAlpha(0.32 + pulse * 0.18)})`);
        ctx.fillStyle = novaGrad;
        ctx.beginPath();
        ctx.arc(e.x, e.y, outerR, 0, Math.PI * 2);
        ctx.fill();

        // Two pulsing expanding crimson-gold shockwaves from e.radius + 14 -> 115!
        ctx.strokeStyle = blink ? '#ffe03d' : '#ff2e63';
        ctx.lineWidth = 3.4;
        ctx.globalAlpha = clampAlpha((1 - expandPhase * 0.45) * 0.92);
        ctx.beginPath();
        ctx.arc(e.x, e.y, waveR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = blink ? '#ff2e63' : '#ffe03d';
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = clampAlpha((1 - wave2Phase * 0.45) * 0.78);
        ctx.beginPath();
        ctx.arc(e.x, e.y, wave2R, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp outer max-reach dashed crimson-gold danger border
        ctx.globalAlpha = 0.95;
        ctx.setLineDash([10, 6]);
        ctx.strokeStyle = blink ? '#ff2e63' : '#ffe03d';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.arc(e.x, e.y, outerR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (e.telegraphType === 'sweeping_laser') {
        // Pulsing red-yellow sweeping arc wedge (sweepStartAngle - 0.55 to + 0.55, length 500)!
        const centerAng = e.sweepStartAngle ?? e.facing;
        const startA = centerAng - 0.55;
        const endA = centerAng + 0.55;
        const len = 500;
        const pulse = 0.5 + 0.5 * Math.sin(game.time * 24);
        const blink = Math.floor(game.time * 20) % 2 === 0;

        // Translucent red-yellow laser sweep wedge fill
        const sweepGrad = ctx.createRadialGradient(e.x, e.y, 12, e.x, e.y, len);
        sweepGrad.addColorStop(0, `rgba(255, 224, 61, ${clampAlpha(0.32 + pulse * 0.16)})`);
        sweepGrad.addColorStop(0.55, `rgba(255, 46, 99, ${clampAlpha(0.24 + pulse * 0.14)})`);
        sweepGrad.addColorStop(1, `rgba(255, 46, 99, ${clampAlpha(0.08 + pulse * 0.08)})`);
        ctx.fillStyle = sweepGrad;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.arc(e.x, e.y, len, startA, endA);
        ctx.closePath();
        ctx.fill();

        // Animated preview sweep ray gliding across the exact laser arc!
        const sweepPos = 0.5 + 0.5 * Math.sin(game.time * 9.5);
        const curRayAng = startA + sweepPos * (endA - startA);
        ctx.strokeStyle = '#fff59e';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(curRayAng) * len, e.y + Math.sin(curRayAng) * len);
        ctx.stroke();
        ctx.strokeStyle = '#ff2e63';
        ctx.lineWidth = 2.0;
        ctx.stroke();

        // Pulsing concentric range arcs inside wedge
        ctx.strokeStyle = blink ? 'rgba(255, 224, 61, 0.72)' : 'rgba(255, 46, 99, 0.72)';
        ctx.lineWidth = 2.2;
        for (const arcR of [140, 270, 400]) {
          ctx.beginPath();
          ctx.arc(e.x, e.y, arcR, startA, endA);
          ctx.stroke();
        }

        // Bold dashed red-yellow boundary edges
        ctx.setLineDash([10, 6]);
        ctx.strokeStyle = blink ? '#ff2e63' : '#ffe03d';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(startA) * len, e.y + Math.sin(startA) * len);
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(endA) * len, e.y + Math.sin(endA) * len);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (e.telegraphType === 'praise_lord' && e.praiseSpots && e.praiseSpots.length > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(game.time * 24);
        const hue = (game.time * 240) % 360;
        const progress = Math.max(0, Math.min(1, 1 - e.telegraphTimer / 0.68));
        const strikeR = 34;

        for (let i = 0; i < e.praiseSpots.length; i++) {
          const spot = e.praiseSpots[i];
          const sHue = (hue + i * 54) % 360;

          // Shimmering translucent sky-beam shaft descending from the heavens!
          const shaftW = Math.max(8, 12 + progress * 22);
          const shaftGrad = ctx.createLinearGradient(spot.x - shaftW, 0, spot.x + shaftW, 0);
          shaftGrad.addColorStop(0, 'rgba(255, 224, 61, 0)');
          shaftGrad.addColorStop(0.5, `rgba(255, 240, 148, ${clampAlpha(0.16 + progress * 0.28)})`);
          shaftGrad.addColorStop(1, 'rgba(255, 224, 61, 0)');
          ctx.fillStyle = shaftGrad;
          ctx.fillRect(spot.x - shaftW, 0, shaftW * 2, spot.y);

          // Glowing golden-rainbow target zone circle
          const zoneGrad = ctx.createRadialGradient(spot.x, spot.y, 4, spot.x, spot.y, strikeR);
          zoneGrad.addColorStop(0, `rgba(255, 252, 200, ${clampAlpha(0.32 + pulse * 0.16)})`);
          zoneGrad.addColorStop(0.65, `hsla(${sHue}, 95%, 62%, ${clampAlpha(0.24 + progress * 0.18)})`);
          zoneGrad.addColorStop(1, 'rgba(255, 224, 61, 0.08)');
          ctx.fillStyle = zoneGrad;
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, strikeR, 0, Math.PI * 2);
          ctx.fill();

          // Outer sacred dashed circle
          ctx.strokeStyle = i % 2 === 0 ? '#ffe03d' : `hsl(${sHue}, 98%, 68%)`;
          ctx.lineWidth = 2.6;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, strikeR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Closing Elden-Parry timing ring (shrinks to center right before sky slam!)
          const innerR = Math.max(2, strikeR * (1 - progress * 0.85));
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(spot.x, spot.y, innerR, 0, Math.PI * 2);
          ctx.stroke();

          // Sacred Golden Cross inside the strike zone
          ctx.strokeStyle = '#fff5b5';
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(spot.x, spot.y - 11);
          ctx.lineTo(spot.x, spot.y + 11);
          ctx.moveTo(spot.x - 8, spot.y - 3);
          ctx.lineTo(spot.x + 8, spot.y - 3);
          ctx.stroke();
        }

        // Bold floating golden preacher stamp above Armin
        const badgeY = Math.max(TILE_SIZE + 14, e.y - 62);
        ctx.font = '800 10.5px "Chakra Petch", "Fredoka", sans-serif';
        const stamp = '✝ PRAISE THE LORD!! ✝';
        const sw = ctx.measureText(stamp).width + 16;
        ctx.fillStyle = 'rgba(34, 22, 6, 0.92)';
        ctx.strokeStyle = '#ffe03d';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(e.x - sw * 0.5, badgeY - 10, sw, 20, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff3b0';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(stamp, e.x, badgeY + 0.5);
      }
      ctx.restore();
    }

    if (e.burrowed) return;

    const pulse = 1 + Math.sin(game.time * 7 + e.animSeed) * 0.06;
    const teleScale = e.telegraphTimer > 0 ? 1.15 : 1;
    const sq = e.hitSquash * 0.18;
    const w = this.wob(e.id, 0.8);

    ctx.save();
    ctx.translate(e.x, e.y);

    // Dying boom_blob glowing blast radius telegraph!
    if (e.dyingFuse !== undefined) {
      ctx.strokeStyle = '#ff4757';
      ctx.fillStyle = 'rgba(255, 126, 41, 0.22)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, 58 * (1 - e.dyingFuse * 0.4)), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Champion Colored Aura Ring!
    if (e.champion) {
      const ci = CHAMPION_INFO[e.champion];
      ctx.fillStyle = ci.glow;
      ctx.beginPath();
      ctx.arc(0, 2, e.radius + 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ground Shadow (shrinks slightly when jumping high!)
    const maxVisZ = def.isBoss ? 64 : Math.max(0, Math.min(24, e.y - TILE_SIZE));
    const visZ = Math.min(e.z, maxVisZ);
    const shadowScale = Math.max(0.45, 1 - visZ / 110);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, e.radius * 0.85, e.radius * 0.9 * shadowScale, e.radius * 0.4 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Apply clamped Z height offset for parabolic jumps so hoppers never fly above top wall!
    ctx.translate(0, -visZ);
    ctx.scale((pulse + sq) * teleScale, (2 - pulse - sq) * teleScale);
    ctx.strokeStyle = INK;
    ctx.lineWidth = def.isBoss ? 3.2 : 2.5;

    const flash = e.hitFlash > 0;
    const fill = flash
      ? '#ffffff'
      : e.freezeTimer > 0
        ? '#78ebff'
        : e.champion === 'gold'
          ? '#f4cc3e'
          : def.primaryColor;
    ctx.fillStyle = fill;

    // v5.0 Full-Body Articulated Enemies & Bosses (characterArt.ts)!
    drawArticulatedEnemy(ctx, e, game.time, flash, fill, w);

    // Gaping gross-out vomit mouth overlay when vomiting
    if ((e.vomitMouthTimer ?? 0) > 0) {
      this.drawGapingVomitMouth(
        ctx,
        game,
        0,
        e.radius * 0.28,
        e.kind === 'puke_hydra' ? 0.95 : 0.9,
        e.kind === 'puke_hydra'
      );
    }

    // Cyan Champion Plasma Shield Bubble
    if (e.shieldHits && e.shieldHits > 0) {
      ctx.strokeStyle = '#3ad7f2';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Status indicators
    if (e.poisonTimer > 0) {
      ctx.fillStyle = '#99ff33';
      ctx.beginPath();
      ctx.arc(-6, -e.radius - 4, 3, 0, Math.PI * 2);
      ctx.arc(5, -e.radius - 6, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (e.stunTimer > 0) {
      ctx.fillStyle = '#f4cc3e';
      ctx.font = '700 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ ★', 0, -e.radius - 5);
    }
    if (e.telegraphTimer > 0 && e.telegraphType === 'shot') {
      ctx.fillStyle = '#ffe052';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.font = '700 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('!', 0, -e.radius - 6);
      ctx.fillText('!', 0, -e.radius - 6);
    }

    if (!def.isBoss && e.hp < e.maxHp) {
      const bw = 24;
      ctx.fillStyle = INK;
      ctx.fillRect(-bw * 0.5, e.radius + 4, bw, 5);
      ctx.fillStyle = '#ef3f51';
      ctx.fillRect(-bw * 0.5 + 1, e.radius + 5, (bw - 2) * Math.max(0, e.hp / e.maxHp), 3);
    }

    // Distinct Manual Focus Crosshair (Magenta-Cyan Rotating Reticle) vs Auto-Aim Lime Brackets!
    const manualId = (game as { manualFocusId?: number | null }).manualFocusId ?? null;
    if (manualId === e.id) {
      const rr = Math.max(8, e.radius + 9 + Math.sin(game.time * 13) * 2.1);
      ctx.save();
      ctx.rotate(game.time * 2.4);

      // Pulsing cyan target ring with thick INK outline
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#3ad7f2';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.stroke();

      // 4 bold rotating magenta crosshair tick bars with INK outline
      ctx.lineCap = 'round';
      const drawTicks = () => {
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) * 0.5;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          ctx.moveTo(ca * Math.max(2, rr - 4.5), sa * Math.max(2, rr - 4.5));
          ctx.lineTo(ca * (rr + 7.5), sa * (rr + 7.5));
        }
        ctx.stroke();
      };
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5.6;
      drawTicks();
      ctx.strokeStyle = '#ff36c6';
      ctx.lineWidth = 2.8;
      drawTicks();

      // 4 crisp diagonal cyan accent pips
      ctx.fillStyle = '#3ad7f2';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        const a = Math.PI * 0.25 + (i * Math.PI) * 0.5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    } else if (game.lockedTargetId === e.id) {
      const rr = e.radius + 7 + Math.sin(game.time * 10) * 1.5;
      const arm = 6;
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      const drawB = () => {
        ctx.beginPath();
        ctx.moveTo(-rr, -rr + arm); ctx.lineTo(-rr, -rr); ctx.lineTo(-rr + arm, -rr);
        ctx.moveTo(rr - arm, -rr); ctx.lineTo(rr, -rr); ctx.lineTo(rr, -rr + arm);
        ctx.moveTo(rr, rr - arm); ctx.lineTo(rr, rr); ctx.lineTo(rr - arm, rr);
        ctx.moveTo(-rr + arm, rr); ctx.lineTo(-rr, rr); ctx.lineTo(-rr, rr - arm);
        ctx.stroke();
      };
      drawB();
      ctx.strokeStyle = '#b7ff4a';
      ctx.lineWidth = 2;
      drawB();
      ctx.restore();
    }

    ctx.restore();

    // ENDBOSS ANDRE Active Swing: Gigantic Pixelated [ZENSIERT] Mega-Bar Club!
    if ((e.slamSweepTimer ?? 0) > 0) {
      this.drawAndreCensorSlam(ctx, game, e, visZ);
    }
  }

  private drawGapingVomitMouth(
    ctx: CanvasRenderingContext2D,
    game: GameEngine,
    x: number,
    y: number,
    scale: number,
    isRainbow: boolean
  ): void {
    const jitter = Math.sin(game.time * 42 + x) * 0.8;
    const rx = Math.max(2, 6.2 * scale);
    const ry = Math.max(2, (5.2 + jitter * 0.5) * scale);
    ctx.save();
    ctx.translate(x, y);

    // Wide gaping dark cartoon mouth + pink dangling uvula!
    ctx.fillStyle = '#1b0912';
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.4, 2 * scale);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ff6b9d';
    ctx.beginPath();
    ctx.ellipse(0, -ry * 0.25, Math.max(1, 1.5 * scale), Math.max(1.2, 2.2 * scale), 0, 0, Math.PI * 2);
    ctx.fill();

    // Spewing bright green / rainbow cartoon vomit stream + animated flying droplets!
    const hue = (game.time * 380 + x * 12) % 360;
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
      const ph = (game.time * 4.5 + k * 0.27) % 1;
      const dx = (k - 1.5) * 3.4 * scale + Math.sin(game.time * 18 + k) * 1.4;
      const dy = ry * 0.8 + ph * 11 * scale;
      const dr = Math.max(1, (2.3 - ph * 0.9) * scale);
      ctx.fillStyle = isRainbow ? `hsl(${(hue + k * 75) % 360}, 96%, 62%)` : k % 2 === 0 ? vomitCol : hiCol;
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawAndreCensorSlam(ctx: CanvasRenderingContext2D, game: GameEngine, e: EnemyEntity, visZ: number): void {
    const tRem = Math.max(0, e.slamSweepTimer ?? 0);
    const maxDur = 0.42;
    const prog = Math.max(0, Math.min(1, 1 - tRem / maxDur));
    const baseAng = e.slamAngle ?? e.facing;
    const startArc = baseAng - 1.15;
    const curAng = startArc + prog * 2.3;
    const barLen = 132;
    const barThick = 26;
    const halfThick = barThick * 0.5;
    const ox = e.x;
    const oy = e.y - visZ;

    ctx.save();
    ctx.translate(ox, oy);

    // 1. Blazing Golden-Crimson Impact Trail Arc behind the swing!
    const trailStart = Math.max(startArc, curAng - 1.3);
    if (curAng > trailStart + 0.04) {
      ctx.save();
      const trailGrad = ctx.createRadialGradient(0, 0, 24, 0, 0, barLen + 6);
      trailGrad.addColorStop(0, 'rgba(255, 224, 61, 0.06)');
      trailGrad.addColorStop(0.65, 'rgba(255, 46, 99, 0.26)');
      trailGrad.addColorStop(1, 'rgba(255, 224, 61, 0.52)');
      ctx.fillStyle = trailGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, barLen + 4, trailStart, curAng);
      ctx.closePath();
      ctx.fill();

      ctx.lineCap = 'round';
      ctx.strokeStyle = '#ffe03d';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.arc(0, 0, barLen + 1, trailStart, curAng);
      ctx.stroke();

      ctx.strokeStyle = '#ff2e63';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(10, barLen - 22), trailStart + 0.08, curAng);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(10, barLen - 6), Math.max(trailStart, curAng - 0.6), curAng);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Gigantic Pixelated Black-and-White [ZENSIERT] Censor-Bar Club (132px x 26px)!
    ctx.rotate(curAng);
    const x0 = 4;

    // Clipped interior for crisp checkered pixel mosaic + hazard tape!
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x0, -halfThick, barLen, barThick, 3);
    ctx.clip();

    // Checkered Adult-Swim pixelated black/white/grey censor mosaic squares!
    const cellW = 8.8;
    const cellH = barThick / 3;
    const shades = ['#0e1116', '#f2f6fa', '#414a56', '#d4dde6', '#1e242d', '#ffffff', '#7e8a99'];
    const cols = Math.ceil(barLen / cellW);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < cols; col++) {
        const idx = (col * 5 + row * 3 + Math.floor(game.time * 18)) % shades.length;
        ctx.fillStyle = shades[idx];
        ctx.fillRect(x0 + col * cellW, -halfThick + row * cellH, cellW + 0.6, cellH + 0.6);
      }
    }

    // Red/Yellow & Black/Yellow Diagonal Hazard Tape Stripes wrapping both ends!
    const drawHazardTape = (tx: number, tw: number, accentCol: string) => {
      ctx.fillStyle = '#ffe03d';
      ctx.fillRect(tx, -halfThick, tw, barThick);
      ctx.fillStyle = accentCol;
      for (let sx = tx - barThick; sx < tx + tw + barThick; sx += 10) {
        ctx.beginPath();
        ctx.moveTo(sx, halfThick);
        ctx.lineTo(sx + 5, halfThick);
        ctx.lineTo(sx + 13, -halfThick);
        ctx.lineTo(sx + 8, -halfThick);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(tx, -halfThick, tw, barThick);
    };
    drawHazardTape(x0, 18, INK);
    drawHazardTape(x0 + barLen - 26, 16, '#ff2e63');

    // Crisp black center censor banner strip behind "[ZENSIERT]"
    ctx.fillStyle = 'rgba(10, 13, 18, 0.9)';
    ctx.fillRect(x0 + 20, -9, barLen - 48, 18);
    ctx.restore();

    // Thick INK outer comic outline around the entire Mega-Bar!
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(x0, -halfThick, barLen, barThick, 3);
    ctx.stroke();

    // Bold white "[ZENSIERT]" text stamped across the bar (always upright!)
    ctx.save();
    ctx.translate(x0 + (barLen - 8) * 0.5, 0);
    if (Math.cos(curAng) < 0) ctx.rotate(Math.PI);
    ctx.font = '800 11.5px "Bungee", "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeText('[ZENSIERT]', 0, 0.5);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('[ZENSIERT]', 0, 0.5);
    ctx.restore();

    // Flashing Crimson "FSK 99" Sticker Badge at the tip!
    const blinkTip = Math.floor(game.time * 24) % 2 === 0;
    ctx.save();
    ctx.translate(x0 + barLen - 4, -2);
    ctx.rotate(-0.18);
    if (Math.cos(curAng) < 0) ctx.rotate(Math.PI);
    ctx.fillStyle = blinkTip ? '#ff2e63' : '#b80f3c';
    ctx.strokeStyle = blinkTip ? '#ffe03d' : INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-20, -10.5, 40, 21, 5);
    ctx.fill();
    ctx.stroke();
    ctx.font = '800 8.5px "Bungee", "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.strokeText('FSK 99', 0, 0.5);
    ctx.fillStyle = blinkTip ? '#ffffff' : '#ffe03d';
    ctx.fillText('FSK 99', 0, 0.5);
    ctx.restore();

    ctx.restore();
  }

  private drawMonsterEyes(ctx: CanvasRenderingContext2D, sep: number, y: number, r: number, facing: number): void {
    const lx = Math.cos(facing) * (r * 0.35);
    const ly = Math.sin(facing) * (r * 0.35);
    for (const sx of [-sep, sep]) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawStarPupil(ctx, sx + lx, y + ly, Math.max(1.2, r * 0.42));
    }
  }

  private drawStarPupil(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r);
    ctx.moveTo(x, y - r * 1.15); ctx.lineTo(x, y + r * 1.15);
    ctx.stroke();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    const tripLevel = this.getTripLevel(game);
    for (const pr of game.projectiles) {
      const prR = Math.max(1, pr.radius);
      const baseAlpha = clampAlpha(pr.spectral ? 0.78 : 1);
      ctx.save();

      // Floor Shadow beneath Z-height tear / lobbed beaker (Agent 6 Upgrade)!
      if (!pr.isRing) {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.ellipse(pr.x, pr.y + 3, Math.max(1, prR * 0.85), Math.max(1, prR * 0.4), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const py = pr.y - pr.z;

      // IRONCLAD ELDEN-RING READABILITY PRE-PASS: Every non-ring enemy projectile gets
      // an outer pulsing danger rim + thick pitch-black contrast ring (#06050a, +2.8px)!
      if (!pr.fromPlayer && !pr.isRing) {
        const pulse = 0.5 + 0.5 * Math.sin(game.time * 22 + pr.id * 1.7);
        const dangerRimCol = pulse > 0.55 ? '#ff2e63' : '#ffe03d';
        const dangerOuterR = Math.max(2, prR + 5.2 + pulse * 1.3);

        ctx.save();
        ctx.globalAlpha = clampAlpha(0.38 + pulse * 0.24);
        ctx.fillStyle = dangerRimCol;
        ctx.beginPath();
        ctx.arc(pr.x, py, dangerOuterR, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = clampAlpha(0.84 + pulse * 0.16);
        ctx.strokeStyle = dangerRimCol;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(pr.x, py, Math.max(1.5, prR + 3.9 + pulse * 0.7), 0, Math.PI * 2);
        ctx.stroke();

        // Thick pitch-black contrast halo (#06050a, +2.8px) separates enemy bullets from ANY kaleidoscope floor!
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#06050a';
        ctx.beginPath();
        ctx.arc(pr.x, py, Math.max(1.5, prR + 2.8), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (pr.isRing && pr.ringRadius) {
        const ringR = Math.max(2, pr.ringRadius);
        if (!pr.fromPlayer) {
          const pulse = 0.5 + 0.5 * Math.sin(game.time * 20 + pr.id);
          ctx.strokeStyle = pulse > 0.5 ? 'rgba(255, 46, 99, 0.58)' : 'rgba(255, 224, 61, 0.58)';
          ctx.lineWidth = 14 + pulse * 2.5;
          ctx.beginPath();
          ctx.arc(pr.x, py, ringR, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = pr.fromPlayer ? INK : '#06050a';
        ctx.lineWidth = (pr.isBeamRing ? 9 : 7) + (pr.fromPlayer ? 0 : 4.2);
        ctx.beginPath();
        ctx.arc(pr.x, py, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = pr.isBeamRing ? 5.5 : 4.4;
        ctx.stroke();
        ctx.strokeStyle = pr.fromPlayer ? pr.coreColor : '#ffffff';
        ctx.lineWidth = pr.fromPlayer ? 1.8 : 2.3;
        ctx.stroke();
      } else if (pr.visualStyle === 'vomit') {
        // Lumpy organic multi-blob cartoon vomit globs + wavy lime/rainbow goo trail!
        const ang = Math.atan2(pr.vy, pr.vx);
        const spd = Math.hypot(pr.vx, pr.vy);
        const rainbowGoo = game.player.spaceTripTimer > 0 || pr.color.toLowerCase().includes('ff');
        const gooCol = rainbowGoo ? `hsl(${(game.time * 320 + pr.id * 45) % 360}, 92%, 56%)` : (pr.color || '#88f026');
        const hiCol = rainbowGoo ? `hsl(${(game.time * 320 + pr.id * 45 + 65) % 360}, 95%, 74%)` : '#d8ff66';

        // Wavy lime/rainbow goo trail behind velocity
        if (spd > 15 && !pr.isLob) {
          const trailLen = Math.min(34, Math.max(12, spd * 0.048 + prR * 1.8));
          ctx.save();
          ctx.translate(pr.x, py);
          ctx.rotate(ang);
          ctx.globalAlpha = clampAlpha(baseAlpha * 0.72);
          ctx.strokeStyle = gooCol;
          ctx.lineWidth = Math.max(2.2, prR * 0.65);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(-trailLen * 0.36, Math.sin(game.time * 18 + pr.id) * prR * 0.65, -trailLen * 0.72, -Math.sin(game.time * 18 + pr.id) * prR * 0.45);
          ctx.lineTo(-trailLen, 0);
          ctx.stroke();
          // Trailing goo micro-droplets
          ctx.fillStyle = hiCol;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(-trailLen * 0.62, prR * 0.45, Math.max(1.2, prR * 0.28), 0, Math.PI * 2);
          ctx.arc(-trailLen * 0.96, -prR * 0.25, Math.max(1, prR * 0.22), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // 3 overlapping dripping organic blobs with unified dark INK outline!
        ctx.save();
        ctx.globalAlpha = baseAlpha;
        ctx.translate(pr.x, py);
        const w1 = Math.sin(game.time * 16 + pr.id) * 1.1;
        const w2 = Math.cos(game.time * 14 + pr.id * 1.7) * 1.1;
        const blobs: Array<[number, number, number]> = [
          [0, 0, Math.max(1.8, prR * 0.96)],
          [-prR * 0.56, prR * 0.34 + w1 * 0.4, Math.max(1.4, prR * 0.68)],
          [prR * 0.52, -prR * 0.28 + w2 * 0.4, Math.max(1.3, prR * 0.58)],
        ];
        // Outer INK silhouette pass
        ctx.fillStyle = pr.fromPlayer ? INK : '#06050a';
        for (const [bx, by, br] of blobs) {
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(1, br + 2.2), 0, Math.PI * 2);
          ctx.fill();
        }
        // Inner goo fill pass
        ctx.fillStyle = gooCol;
        for (const [bx, by, br] of blobs) {
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(1, br), 0, Math.PI * 2);
          ctx.fill();
        }
        // Glossy highlights + tiny orange chunk speck
        ctx.fillStyle = hiCol;
        ctx.beginPath();
        ctx.arc(-prR * 0.24, -prR * 0.26, Math.max(1, prR * 0.32), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff9429';
        ctx.beginPath();
        ctx.arc(prR * 0.26, prR * 0.2, Math.max(1, prR * 0.22), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (pr.visualStyle === 'poop') {
        // Classic swirled 3-tier steaming cartoon poop + wavy stink lines + 2 buzzing black flies!
        ctx.save();
        ctx.globalAlpha = baseAlpha;
        ctx.translate(pr.x, py);
        const sc = Math.max(0.68, prR / 7.2);

        // Wavy cartoon stink lines above
        ctx.strokeStyle = 'rgba(168, 217, 38, 0.88)';
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        for (const sx of [-3.2 * sc, 2.8 * sc]) {
          const wave = Math.sin(game.time * 11 + pr.id + sx) * 1.6;
          ctx.beginPath();
          ctx.moveTo(sx, -6.5 * sc);
          ctx.quadraticCurveTo(sx + wave, -9.8 * sc, sx - wave * 0.6, -13.2 * sc);
          ctx.stroke();
        }

        // 3-tier swirled cartoon poop (#8c5327 + highlight + dark INK outline)
        ctx.fillStyle = '#8c5327';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.1;
        // Tier 1 (bottom coil)
        ctx.beginPath();
        ctx.ellipse(0, 3.2 * sc, Math.max(2, 7.2 * sc), Math.max(1.5, 3.4 * sc), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Tier 2 (middle coil)
        ctx.beginPath();
        ctx.ellipse(0, -0.3 * sc, Math.max(1.8, 5.4 * sc), Math.max(1.4, 2.8 * sc), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Tier 3 (swirled top peak)
        ctx.beginPath();
        ctx.moveTo(-3.4 * sc, -2.0 * sc);
        ctx.quadraticCurveTo(-2.5 * sc, -6.2 * sc, 0.8 * sc, -7.8 * sc);
        ctx.quadraticCurveTo(1.8 * sc, -5.0 * sc, 3.5 * sc, -2.0 * sc);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Warm caramel cartoon highlights
        ctx.fillStyle = '#c4814b';
        ctx.beginPath();
        ctx.ellipse(-2.2 * sc, 2.5 * sc, Math.max(1, 2.2 * sc), Math.max(1, 1.0 * sc), -0.1, 0, Math.PI * 2);
        ctx.ellipse(-1.4 * sc, -0.9 * sc, Math.max(1, 1.7 * sc), Math.max(1, 0.85 * sc), -0.1, 0, Math.PI * 2);
        ctx.fill();

        // 2 tiny buzzing black cartoon flies orbiting it!
        for (let f = 0; f < 2; f++) {
          const fa = game.time * (f === 0 ? 10.5 : -12.2) + pr.id * 1.9 + f * Math.PI;
          const orbitR = Math.max(5, prR * 1.48);
          const fx = Math.cos(fa) * orbitR;
          const fy = Math.sin(fa) * orbitR * 0.72 - 2 * sc;
          const wingBeat = Math.sin(game.time * 48 + f * 3) * 0.9;
          ctx.fillStyle = '#d9f6ff';
          ctx.beginPath();
          ctx.ellipse(fx - 1.5, fy - 1.2 + wingBeat * 0.4, 1.6, 1.0, -0.4, 0, Math.PI * 2);
          ctx.ellipse(fx + 1.5, fy - 1.2 - wingBeat * 0.4, 1.6, 1.0, 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = INK;
          ctx.beginPath();
          ctx.arc(fx, fy, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (pr.visualStyle === 'lsd_orb' || pr.visualStyle === 'rainbow') {
        // Cycling prismatic rainbow orb with hypnotic spiral ring & prismatic trail!
        const hue = (game.time * 360 + pr.id * 40) % 360;
        const mainCol = `hsl(${hue}, 95%, 60%)`;
        const altCol = `hsl(${(hue + 120) % 360}, 95%, 64%)`;
        const triCol = `hsl(${(hue + 240) % 360}, 95%, 68%)`;
        const spd = Math.hypot(pr.vx, pr.vy);

        // Prismatic rainbow ribbon trail
        if (spd > 15 && !pr.isLob) {
          const ang = Math.atan2(pr.vy, pr.vx);
          const trailLen = Math.min(36, Math.max(14, spd * 0.05 + prR * 1.8));
          ctx.save();
          ctx.translate(pr.x, py);
          ctx.rotate(ang);
          for (let t = 0; t < 3; t++) {
            ctx.globalAlpha = clampAlpha(baseAlpha * (0.42 - t * 0.08));
            ctx.strokeStyle = `hsl(${(hue + t * 85) % 360}, 96%, 62%)`;
            ctx.lineWidth = Math.max(1.4, prR * (0.65 - t * 0.14));
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(0, (t - 1) * prR * 0.34);
            ctx.quadraticCurveTo(
              -trailLen * 0.5,
              Math.sin(game.time * 20 + pr.id + t * 2) * prR * 0.7,
              -trailLen,
              (t - 1) * prR * 0.15
            );
            ctx.stroke();
          }
          ctx.restore();
        }

        ctx.save();
        ctx.translate(pr.x, py);
        if (pr.fromPlayer) {
          ctx.globalAlpha = 0.36;
          ctx.fillStyle = altCol;
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(2, prR + 3.5), 0, Math.PI * 2);
          ctx.fill();
        }

        // Main rainbow orb body with crisp INK outline
        ctx.globalAlpha = baseAlpha;
        ctx.fillStyle = mainCol;
        ctx.strokeStyle = pr.fromPlayer ? INK : '#06050a';
        ctx.lineWidth = pr.fromPlayer ? 2.3 : 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, prR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Spinning hypnotic spiral ring inside orb!
        ctx.save();
        ctx.rotate(game.time * 13 + pr.id);
        ctx.lineCap = 'round';
        ctx.strokeStyle = altCol;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1.2, prR * 0.68), 0, Math.PI * 1.35);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1, prR * 0.38), Math.PI * 0.7, Math.PI * 2.1);
        ctx.stroke();
        ctx.restore();

        // Outer dashed hypnotic orbit ring
        ctx.strokeStyle = triCol;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(2, prR + 2.2), game.time * 8, game.time * 8 + Math.PI * 1.25);
        ctx.stroke();
        ctx.restore();
      } else if (pr.visualStyle === 'claw') {
        // Sharp glowing orange-cyan energy crescent / pincer bolt (Ferris-9000 / Rust Borrow-Checker)!
        const ang = Math.atan2(pr.vy, pr.vx);
        const spd = Math.hypot(pr.vx, pr.vy);
        ctx.save();
        ctx.translate(pr.x, py);
        ctx.rotate(ang);

        // Energy speed-streak tail
        if (spd > 15) {
          ctx.globalAlpha = clampAlpha(baseAlpha * 0.48);
          ctx.strokeStyle = '#3ad7f2';
          ctx.lineWidth = Math.max(1.6, prR * 0.45);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-prR * 0.4, -prR * 0.55);
          ctx.lineTo(-prR * 2.2, -prR * 0.72);
          ctx.moveTo(-prR * 0.4, prR * 0.55);
          ctx.lineTo(-prR * 2.2, prR * 0.72);
          ctx.stroke();
        }

        // Fiery Rust-orange outer pincer crescent with crisp INK outline
        ctx.globalAlpha = baseAlpha;
        const cR = Math.max(4, prR * 1.32);
        ctx.fillStyle = '#ff6b21';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, cR, -Math.PI * 0.62, Math.PI * 0.62, false);
        ctx.quadraticCurveTo(cR * 0.15, 0, Math.cos(-Math.PI * 0.62) * cR, Math.sin(-Math.PI * 0.62) * cR);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Blazing electric cyan leading razor energy edge!
        ctx.strokeStyle = '#3ad7f2';
        ctx.lineWidth = Math.max(2, prR * 0.44);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(1.2, 0, Math.max(2, cR * 0.86), -Math.PI * 0.48, Math.PI * 0.48);
        ctx.stroke();
        ctx.strokeStyle = '#e3fdff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(1.8, 0, Math.max(2, cR * 0.82), -Math.PI * 0.34, Math.PI * 0.34);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.globalAlpha = baseAlpha;

        // Short glowing velocity-stretched plasma/drool streak trails behind player projectiles!
        if (pr.fromPlayer && !pr.isLob) {
          const spd = Math.hypot(pr.vx, pr.vy);
          if (spd > 20) {
            const ang = Math.atan2(pr.vy, pr.vx);
            const trailLen = Math.min(34, Math.max(10, spd * 0.045 + prR * 1.6));
            ctx.save();
            ctx.translate(pr.x, py);
            ctx.rotate(ang);

            // Outer glowing plasma teardrop streak
            ctx.globalAlpha = clampAlpha(baseAlpha * 0.44);
            ctx.fillStyle = pr.color;
            ctx.beginPath();
            ctx.moveTo(0, -prR * 0.85);
            ctx.quadraticCurveTo(-trailLen * 0.55, -prR * 0.48, -trailLen, 0);
            ctx.quadraticCurveTo(-trailLen * 0.55, prR * 0.48, 0, prR * 0.85);
            ctx.closePath();
            ctx.fill();

            // Inner blazing plasma core streak
            ctx.globalAlpha = clampAlpha(baseAlpha * 0.78);
            ctx.fillStyle = pr.coreColor || '#f2ffba';
            ctx.beginPath();
            ctx.moveTo(0, -prR * 0.42);
            ctx.lineTo(-trailLen * 0.72, 0);
            ctx.lineTo(0, prR * 0.42);
            ctx.closePath();
            ctx.fill();

            // Trailing plasma/drool satellite specks
            ctx.globalAlpha = clampAlpha(baseAlpha * 0.62);
            ctx.fillStyle = pr.color;
            ctx.beginPath();
            ctx.arc(-trailLen * 0.74, prR * 0.32, Math.max(1, prR * 0.26), 0, Math.PI * 2);
            ctx.arc(-trailLen * 1.02, -prR * 0.2, Math.max(1, prR * 0.19), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        if (!pr.fromPlayer) {
          // Main enemy bullet orb with bold pitch-black rim (already framed by #06050a +2.8px pre-pass!)
          ctx.globalAlpha = baseAlpha;
          ctx.fillStyle = pr.color;
          ctx.strokeStyle = '#06050a';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(pr.x, py, prR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          // Player bullet body
          ctx.globalAlpha = baseAlpha;
          ctx.fillStyle = pr.color;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(pr.x, py, prR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = pr.coreColor;
          ctx.beginPath();
          ctx.arc(pr.x - prR * 0.2, py - prR * 0.2, Math.max(1, prR * 0.42), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // IRONCLAD ELDEN-RING READABILITY POST-PASS: Blazing bright white-hot core on EVERY non-ring enemy projectile!
      if (!pr.fromPlayer && !pr.isRing) {
        ctx.save();
        ctx.globalAlpha = baseAlpha;
        ctx.fillStyle = '#fff59e';
        ctx.beginPath();
        ctx.arc(pr.x, py, Math.max(1.2, prR * 0.58), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(pr.x - prR * 0.1, py - prR * 0.1, Math.max(1.0, prR * 0.38), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // High-contrast pulsing bright white outer danger halo on enemy bullets at high trip or SPACE-TRIP!
      if (!pr.fromPlayer && (game.player.spaceTripTimer > 0 || tripLevel >= 0.45)) {
        const tripPulse = 0.72 + 0.28 * Math.sin(game.time * 18 + pr.id);
        const haloRadius =
          pr.isRing && pr.ringRadius ? Math.max(2, pr.ringRadius + 4.5) : Math.max(2, prR + 3.4);
        ctx.save();
        ctx.globalAlpha = clampAlpha(baseAlpha * tripPulse * (game.player.spaceTripTimer > 0 ? 1 : 0.75));
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(pr.x, py, haloRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Homing halo ring for player projectiles (applies to custom visualStyles too!)
      if (pr.fromPlayer && pr.homing && !pr.isRing) {
        ctx.globalAlpha = baseAlpha;
        ctx.strokeStyle = 'rgba(215, 255, 120, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(pr.x, py, Math.max(2, prR + 2.8), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawBeams(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    for (const b of game.beams) {
      const alpha = Math.max(0, b.ttl / b.maxTtl);
      ctx.save();
      ctx.lineCap = 'round';
      const drawCurve = (w: number, col: string) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = w * alpha;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        if (b.midX !== undefined && b.midY !== undefined) ctx.quadraticCurveTo(b.midX, b.midY, b.x2, b.y2);
        else ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
      };
      drawCurve(b.width + 6, INK);
      drawCurve(b.width, b.color);
      drawCurve(b.width * 0.42, '#f2ffba');
      ctx.restore();
    }
  }

  private drawArminPraisePillars(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    const hue = (game.time * 280) % 360;
    for (const e of game.room.enemies) {
      if (e.kind !== 'boss_armin') continue;
      const t = e.praiseBeamTimer ?? 0;
      if (t <= 0 || !e.praiseSpots || e.praiseSpots.length === 0) continue;
      const ratio = Math.max(0, Math.min(1, t / 0.44));
      const alpha = clampAlpha(Math.min(1, ratio * 1.45));

      ctx.save();
      for (let i = 0; i < e.praiseSpots.length; i++) {
        const spot = e.praiseSpots[i];
        const sHue = (hue + i * 52) % 360;
        const beamHalf = Math.max(6, 26 * (0.45 + 0.55 * ratio));

        // 1. Prismatic Rainbow-Gold Outer Sky Pillar descending from the heavens (y = 0 -> spot.y)
        const outerGrad = ctx.createLinearGradient(spot.x - beamHalf * 1.6, 0, spot.x + beamHalf * 1.6, 0);
        outerGrad.addColorStop(0, 'rgba(255, 224, 61, 0)');
        outerGrad.addColorStop(0.25, `hsla(${sHue}, 98%, 64%, ${clampAlpha(0.55 * alpha)})`);
        outerGrad.addColorStop(0.5, `rgba(255, 252, 220, ${clampAlpha(0.95 * alpha)})`);
        outerGrad.addColorStop(0.75, `hsla(${(sHue + 120) % 360}, 98%, 64%, ${clampAlpha(0.55 * alpha)})`);
        outerGrad.addColorStop(1, 'rgba(255, 224, 61, 0)');
        ctx.fillStyle = outerGrad;
        ctx.fillRect(spot.x - beamHalf * 1.6, 0, beamHalf * 3.2, spot.y + 8);

        // 2. Blazing Pure White-Gold Core Beam
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#fffce0';
        ctx.fillRect(spot.x - beamHalf * 0.44, 0, beamHalf * 0.88, spot.y + 4);

        // 3. Expanding Ground Impact Shockwave Rings & Golden Glow Pool
        const impR = Math.max(4, 34 + (1 - ratio) * 20);
        ctx.fillStyle = `rgba(255, 232, 110, ${clampAlpha(0.45 * alpha)})`;
        ctx.beginPath();
        ctx.ellipse(spot.x, spot.y, impR * 0.95, impR * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#ffe03d';
        ctx.lineWidth = Math.max(1.2, 3.6 * ratio);
        ctx.beginPath();
        ctx.arc(spot.x, spot.y, impR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, 2.0 * ratio);
        ctx.beginPath();
        ctx.arc(spot.x, spot.y, Math.max(2, impR * 0.64), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawBombs(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    for (const b of game.bombs) {
      const ratio = Math.max(0, Math.min(1, b.fuse / Math.max(0.01, b.maxFuse)));
      const blinkFast = Math.floor(game.time * (ratio < 0.38 ? 24 : 10)) % 2 === 0;
      const scale = 1 + (1 - ratio) * 0.28;
      ctx.save();
      ctx.translate(b.x, b.y);

      // Visible growing Blast Radius Telegraph Ring (Agent 2 Fix)!
      ctx.strokeStyle = ratio < 0.35 ? 'rgba(255, 71, 87, 0.75)' : 'rgba(255, 126, 41, 0.42)';
      ctx.fillStyle = 'rgba(255, 126, 41, 0.08)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, b.radius * (0.45 + (1 - ratio) * 0.55)), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.scale(scale, scale);
      ctx.fillStyle = blinkFast ? '#ff595e' : '#263236';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = b.poison ? '#99ff33' : '#ffe052';
      ctx.beginPath();
      ctx.arc(3, -11, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawPuddles(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    for (const pd of game.puddles) {
      const alpha = Math.max(0, Math.min(0.84, (pd.ttl / Math.max(0.01, pd.maxTtl)) * 1.15));
      const rx = Math.max(4, pd.radius);
      const ry = Math.max(3, pd.radius * 0.78);
      const seed = Math.round(pd.x * 0.7 + pd.y * 1.3);
      const isEnemyHazard = !pd.fromPlayer;

      // Build organic wavy cartoon puddle contour (+ slightly expanded outer rim for enemy hazards)
      const segs = 12;
      const pts: Array<{ x: number; y: number }> = [];
      const outerPts: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < segs; i++) {
        const a = (i * Math.PI * 2) / segs;
        const wob = 1 + Math.sin(a * 3 + seed) * 0.13 + Math.cos(a * 5 - seed + game.time * 1.6) * 0.06;
        pts.push({
          x: pd.x + Math.cos(a) * rx * wob,
          y: pd.y + Math.sin(a) * ry * wob,
        });
        if (isEnemyHazard) {
          outerPts.push({
            x: pd.x + Math.cos(a) * (rx * wob + 2.6),
            y: pd.y + Math.sin(a) * (ry * wob + 2.6),
          });
        }
      }

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pd.color;
      ctx.beginPath();
      const firstMidX = (pts[segs - 1].x + pts[0].x) * 0.5;
      const firstMidY = (pts[segs - 1].y + pts[0].y) * 0.5;
      ctx.moveTo(firstMidX, firstMidY);
      for (let i = 0; i < segs; i++) {
        const next = pts[(i + 1) % segs];
        const midX = (pts[i].x + next.x) * 0.5;
        const midY = (pts[i].y + next.y) * 0.5;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
      }
      ctx.closePath();
      ctx.fill();

      // Inner contrasting toxic rim
      ctx.strokeStyle = pd.fromPlayer ? 'rgba(20, 92, 24, 0.42)' : 'rgba(130, 18, 28, 0.48)';
      ctx.lineWidth = 4.2;
      ctx.stroke();

      // Thick Adult-Swim INK outer outline!
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Unmistakable pulsing crimson-amber hazard border right outside INK contour for lethal enemy puddles!
      if (isEnemyHazard) {
        const blink = Math.floor(game.time * 6.5 + seed * 0.3) % 2 === 0;
        const hazardCol = blink ? '#ff2e63' : '#ffe03d';
        ctx.save();
        ctx.beginPath();
        const oFirstMidX = (outerPts[segs - 1].x + outerPts[0].x) * 0.5;
        const oFirstMidY = (outerPts[segs - 1].y + outerPts[0].y) * 0.5;
        ctx.moveTo(oFirstMidX, oFirstMidY);
        for (let i = 0; i < segs; i++) {
          const next = outerPts[(i + 1) % segs];
          const midX = (outerPts[i].x + next.x) * 0.5;
          const midY = (outerPts[i].y + next.y) * 0.5;
          ctx.quadraticCurveTo(outerPts[i].x, outerPts[i].y, midX, midY);
        }
        ctx.closePath();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.32));
        ctx.strokeStyle = hazardCol;
        ctx.lineWidth = 5.2;
        ctx.stroke();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 1.15));
        ctx.strokeStyle = hazardCol;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();
      }

      // Glossy specular crescent highlight on upper-left surface
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
      ctx.lineWidth = Math.max(1.8, Math.min(3.5, rx * 0.12));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(pd.x, pd.y, Math.max(2, rx * 0.68), Math.max(2, ry * 0.64), 0, Math.PI * 1.08, Math.PI * 1.48);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.beginPath();
      ctx.arc(pd.x - rx * 0.18, pd.y - ry * 0.54, Math.max(1.5, Math.min(2.6, rx * 0.08)), 0, Math.PI * 2);
      ctx.fill();

      // Animated rising toxic bubbles (strictly clamped >= 1.5 radius; extra bright glowing bubbles for enemy hazards!)
      const bubbleCount = isEnemyHazard ? (rx >= 18 ? 5 : 4) : rx >= 18 ? 4 : 3;
      for (let k = 0; k < bubbleCount; k++) {
        const phase = (game.time * 1.15 + seed * 0.17 + k * 0.31) % 1;
        const ang = seed + k * 2.15;
        const dist = (0.22 + ((k * 0.23) % 0.42)) * rx;
        const bx = pd.x + Math.cos(ang) * dist;
        const by = pd.y + Math.sin(ang) * dist * 0.62 - phase * 6.5;
        const br = Math.max(
          1.5,
          ((isEnemyHazard ? 2.4 : 2.1) + (k % 2) * (isEnemyHazard ? 1.45 : 1.35)) * Math.sin(phase * Math.PI)
        );
        const bAlpha = Math.max(
          0,
          Math.min(1, alpha * (isEnemyHazard ? 1.18 : 1) * (1 - phase * (isEnemyHazard ? 0.25 : 0.35)))
        );
        ctx.save();
        if (isEnemyHazard) {
          ctx.globalAlpha = Math.max(0, Math.min(1, bAlpha * 0.45));
          ctx.fillStyle = k % 2 === 0 ? '#ffe03d' : '#ff2e63';
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(1.5, br + 2.2), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = bAlpha;
        ctx.fillStyle = pd.fromPlayer ? '#d2ff75' : k % 2 === 0 ? '#fff06b' : '#ff8c42';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx - br * 0.28, by - br * 0.28, Math.max(1, br * 0.34), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }
  }

  private drawBlackHoles(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    for (const bh of game.blackHoles) {
      ctx.save();
      ctx.translate(bh.x, bh.y);
      ctx.rotate(game.time * 5);
      ctx.strokeStyle = '#46e83a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 1.5);
      ctx.stroke();
      ctx.fillStyle = '#070a0b';
      ctx.strokeStyle = '#9aff4d';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawMinions(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    for (const m of game.minions) {
      ctx.save();
      // Fixed Agent 10 Eyeless Meeseek Bug: translate to (m.x, m.y) BEFORE drawing eyes!
      ctx.translate(m.x, m.y);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      if (m.kind === 'spider') {
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(side * 4, -2); ctx.lineTo(side * 10, -4);
          ctx.moveTo(side * 4, 2); ctx.lineTo(side * 10, 4);
          ctx.stroke();
        }
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Meeseek helper with orange hair tuft + big goofy grin + properly placed eyes!
        ctx.fillStyle = '#ff7e29';
        ctx.beginPath();
        ctx.moveTo(-3, -9); ctx.lineTo(0, -14); ctx.lineTo(3, -9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        this.drawMonsterEyes(ctx, 3.2, -1.5, 2.5, Math.atan2(m.vy, m.vx));
        ctx.beginPath();
        ctx.arc(0, 2.5, 4, 0.1, Math.PI - 0.1);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    for (const pt of game.particles) {
      const a = Math.max(0, Math.min(1, pt.ttl / Math.max(0.01, pt.maxTtl)));
      const py = pt.y - (pt.z ?? 0);
      ctx.save();
      ctx.globalAlpha = a;
      if (pt.shape === 'ring') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(0.5, 3.5 * a);
        ctx.beginPath();
        ctx.arc(pt.x, py, Math.max(1, pt.size), 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.shape === 'shard') {
        ctx.translate(pt.x, py);
        ctx.rotate(pt.rot ?? 0);
        ctx.fillStyle = pt.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        const s = Math.max(0.8, pt.size * (0.45 + a * 0.55));
        ctx.fillRect(-s, -s * 0.65, s * 2, s * 1.3);
        ctx.strokeRect(-s, -s * 0.65, s * 2, s * 1.3);
      } else if (pt.shape === 'spark') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(pt.x, py);
        ctx.lineTo(pt.x - pt.vx * 0.04, py - pt.vy * 0.04);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, py, Math.max(0.6, pt.size * (0.4 + a * 0.6)), 0, Math.PI * 2);
        ctx.fill();
        if (pt.outline) {
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    for (const ft of game.floatingTexts) {
      const a = Math.max(0, Math.min(1, (ft.ttl / Math.max(0.01, ft.maxTtl)) * 1.6));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(ft.x, ft.y);
      if (ft.scale >= 1.15) {
        const hash = ft.text.charCodeAt(0) + ft.text.length * 7;
        const tilt = ((hash % 5) - 2) * 0.06;
        ctx.rotate(tilt);
        const popScale = 1 + Math.max(0, ft.ttl / Math.max(0.01, ft.maxTtl) - 0.7) * 0.75;
        ctx.scale(popScale, popScale);
      }
      ctx.font = `700 ${Math.round(11 * ft.scale)}px "Bungee", "Chakra Petch", sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = INK;
      ctx.lineWidth = ft.scale >= 1.15 ? 4.2 : 3.5;
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
  }

  private wrapSpeechBubbleLines(ctx: CanvasRenderingContext2D, text: string, maxLineWidth: number): string[] {
    const trimmed = text.trim();
    if (!trimmed) return [''];
    if (ctx.measureText(trimmed).width <= maxLineWidth) return [trimmed];

    const words = trimmed.split(/\s+/).filter(Boolean);
    if (words.length <= 1) return [trimmed];

    // Prefer a balanced 2-line split where both lines fit cleanly within maxLineWidth
    let bestPair: [string, string] | null = null;
    let bestMaxW = Number.POSITIVE_INFINITY;
    for (let i = 1; i < words.length; i++) {
      const l1 = words.slice(0, i).join(' ');
      const l2 = words.slice(i).join(' ');
      const w1 = ctx.measureText(l1).width;
      const w2 = ctx.measureText(l2).width;
      if (w1 <= maxLineWidth && w2 <= maxLineWidth) {
        const m = Math.max(w1, w2);
        if (m < bestMaxW) {
          bestMaxW = m;
          bestPair = [l1, l2];
        }
      }
    }
    if (bestPair) return bestPair;

    // Fallback for extra-long barks: pack line 1, then line 2 with clean ellipsis if truncated
    let line1 = words[0];
    let idx = 1;
    while (idx < words.length) {
      const cand = `${line1} ${words[idx]}`;
      if (ctx.measureText(cand).width > maxLineWidth) break;
      line1 = cand;
      idx++;
    }

    if (idx >= words.length) return [line1];

    let line2 = words[idx];
    idx++;
    let truncated = false;
    while (idx < words.length) {
      const cand = `${line2} ${words[idx]}`;
      if (ctx.measureText(cand).width > maxLineWidth) {
        truncated = true;
        break;
      }
      line2 = cand;
      idx++;
    }
    if (truncated || ctx.measureText(line2).width > maxLineWidth) {
      let clipped = line2;
      while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxLineWidth) {
        clipped = clipped.slice(0, -1).trimEnd();
      }
      line2 = `${clipped}…`;
    }
    return [line1, line2];
  }

  private drawSpeechBubbles(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    const minLeft = TILE_SIZE + 8;
    const maxRight = ROOM_WIDTH - TILE_SIZE - 8;
    const maxLineWidth = 178;
    const padX = 18;
    const maxBubbleW = Math.min(maxRight - minLeft, maxLineWidth + padX);

    for (const sb of game.speechBubbles) {
      const alpha = Math.max(0, Math.min(1, sb.ttl < 0.25 ? sb.ttl / 0.25 : 0.96));
      const speaker = sb.speaker ?? 'vex';
      const isAndre = speaker === 'andre';
      const isArmin = speaker === 'armin';
      const isBlorg = speaker === 'blorg';
      const isEnemy = speaker === 'enemy';

      const fillCol = isAndre
        ? '#360a1c'
        : isArmin
          ? '#fff6d6'
          : isBlorg
            ? '#d6fbff'
            : isEnemy
              ? '#ffe6d6'
              : '#f6f3e3';
      const borderCol = isAndre || isArmin ? '#ffe03d' : INK;
      const innerAccent = isArmin ? '#d98c00' : isBlorg ? '#18b7d4' : isEnemy ? '#ff4d5a' : null;
      const textCol = isAndre ? '#ffe03d' : isArmin ? '#261700' : INK;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font =
        isAndre || isArmin ? '800 10.5px "Chakra Petch", "Fredoka", sans-serif' : '700 10px "Fredoka", sans-serif';
      const lines = this.wrapSpeechBubbleLines(ctx, sb.text, maxLineWidth);
      let widest = 0;
      for (const line of lines) {
        widest = Math.max(widest, ctx.measureText(line).width);
      }
      const w = Math.min(maxBubbleW, Math.max(68, Math.min(maxLineWidth, widest) + padX));
      const lineHeight = 12.5;
      const h = lines.length > 1 ? 34 : 22;
      const bx = Math.max(minLeft + w * 0.5, Math.min(maxRight - w * 0.5, sb.x));
      const by = Math.max(TILE_SIZE + h + 6, Math.min(ROOM_HEIGHT - TILE_SIZE - 12, sb.y));
      const left = bx - w * 0.5;
      const top = by - h - 3;
      const tailX = Math.max(left + 13, Math.min(left + w - 13, sb.x));
      const tailTipX = Math.max(left + 9, Math.min(left + w - 9, sb.x));

      // Outer dark ink halo behind Andre's / Armin's gold-bordered bubble for ultra readability
      if (isAndre || isArmin) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5.2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(tailX - 5, top + h - 1);
        ctx.lineTo(tailTipX, top + h + 6.5);
        ctx.lineTo(tailX + 5, top + h - 1);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(left, top, w, h, 8);
        ctx.stroke();
      }

      // Pointer tail outline + fill
      ctx.fillStyle = fillCol;
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX - 5, top + h - 1.5);
      ctx.lineTo(tailTipX, top + h + 6);
      ctx.lineTo(tailX + 5, top + h - 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Main solid high-contrast comic bubble body with crisp 2.6px INK border
      ctx.beginPath();
      ctx.roundRect(left, top, w, h, 8);
      ctx.fill();
      ctx.stroke();

      // Inner accent border for Blorg (#18b7d4) and panicky Enemy (#ff4d5a)
      if (innerAccent) {
        ctx.strokeStyle = innerAccent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(left + 2.3, top + 2.3, Math.max(8, w - 4.6), h - 4.6, 6);
        ctx.stroke();
      }

      // Seamless fill mask joining bubble interior into triangular tail
      ctx.fillStyle = fillCol;
      ctx.beginPath();
      ctx.moveTo(tailX - 3.8, top + h - 2.6);
      ctx.lineTo(tailTipX, top + h + 3.6);
      ctx.lineTo(tailX + 3.8, top + h - 2.6);
      ctx.closePath();
      ctx.fill();

      // Crisp centered 1- or 2-line speaker text clamped inside bubble width
      ctx.fillStyle = textCol;
      ctx.textAlign = 'center';
      const maxTextW = Math.max(20, w - 12);
      if (lines.length === 1) {
        ctx.fillText(lines[0], bx, top + 14.5, maxTextW);
      } else {
        ctx.fillText(lines[0], bx, top + 13.5, maxTextW);
        ctx.fillText(lines[1], bx, top + 13.5 + lineHeight, maxTextW);
      }
      ctx.restore();
    }
  }

  private drawAtmosphereOverlays(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    const tripLevel = this.getTripLevel(game);
    const maxTrip = game.meta.settings.psychedelicMax !== false;
    const ug = game.player.tripDoseUg ?? 150;
    const rushTimer = game.tripRushTimer ?? 0;
    const parryFlash = game.parryFlashTimer ?? 0;

    // Subtle corner vignette for depth
    const vig = ctx.createRadialGradient(
      ROOM_WIDTH * 0.5,
      ROOM_HEIGHT * 0.5,
      ROOM_WIDTH * 0.34,
      ROOM_WIDTH * 0.5,
      ROOM_HEIGHT * 0.5,
      ROOM_HEIGHT * 0.62
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);

    // Active Room Mutator Atmosphere Ambiance!
    const mut = game.room.mutator;
    if (mut === 'low_grav') {
      // Drifting glowing cosmic dust specks & floating violet anti-gravity edge rings!
      ctx.save();
      for (let i = 0; i < 18; i++) {
        const seed = i * 37.3 + 11;
        const dx = ((seed * 19.7 + Math.sin(game.time * 0.9 + i) * 18) % (ROOM_WIDTH - 48) + (ROOM_WIDTH - 48)) % (ROOM_WIDTH - 48) + 24;
        const dy = ((ROOM_HEIGHT - ((game.time * (18 + (i % 4) * 7) + seed * 13) % ROOM_HEIGHT)) + ROOM_HEIGHT) % ROOM_HEIGHT;
        const r = Math.max(1, 1.3 + (i % 3) * 0.65);
        ctx.globalAlpha = clampAlpha(0.32 + Math.sin(game.time * 3.5 + i) * 0.22);
        ctx.fillStyle = i % 3 === 0 ? '#d89bff' : i % 3 === 1 ? '#78e8ff' : '#ffffff';
        ctx.beginPath();
        ctx.arc(dx, dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let k = 0; k < 4; k++) {
        const phase = (game.time * 0.42 + k * 0.25) % 1;
        const rx = k % 2 === 0 ? 52 + k * 14 : ROOM_WIDTH - 52 - k * 10;
        const ry = ROOM_HEIGHT - 36 - phase * (ROOM_HEIGHT - 72);
        ctx.globalAlpha = clampAlpha(Math.sin(phase * Math.PI) * 0.35);
        ctx.strokeStyle = '#c46bff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(rx, ry, Math.max(2, 11 + phase * 8), Math.max(1.2, 4.5 + phase * 3), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (mut === 'hyper_speed') {
      // Electric cyan perimeter speed ticks!
      ctx.save();
      const pulse = clampAlpha(0.14 + Math.abs(Math.sin(game.time * 10)) * 0.14);
      ctx.strokeStyle = `rgba(58, 215, 242, ${pulse})`;
      ctx.lineWidth = 8;
      ctx.strokeRect(2, 2, ROOM_WIDTH - 4, ROOM_HEIGHT - 4);
      ctx.restore();
    } else if (mut === 'puke_monsoon') {
      // Falling neon-green cartoon rain streaks!
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 22; i++) {
        const speed = 290 + (i % 5) * 45;
        const phase = ((game.time * speed + i * 73) % (ROOM_HEIGHT + 90)) - 45;
        const x = ((i * 59 + Math.floor((game.time * speed + i * 73) / (ROOM_HEIGHT + 90)) * 31) % (ROOM_WIDTH - 24)) + 12;
        const len = 14 + (i % 3) * 6;
        ctx.globalAlpha = clampAlpha(0.24 + (i % 4) * 0.06);
        ctx.strokeStyle = i % 3 === 0 ? '#c8ff57' : '#88f026';
        ctx.lineWidth = i % 4 === 0 ? 2.2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(x, phase);
        ctx.lineTo(x - len * 0.22, phase + len);
        ctx.stroke();
      }
      ctx.restore();
    } else if (mut === 'blood_chaos') {
      // Pulsing dark crimson corner vignette!
      ctx.save();
      const pulse = 0.28 + Math.abs(Math.sin(game.time * 4.2)) * 0.18;
      const bloodVig = ctx.createRadialGradient(
        ROOM_WIDTH * 0.5,
        ROOM_HEIGHT * 0.5,
        ROOM_WIDTH * 0.3,
        ROOM_WIDTH * 0.5,
        ROOM_HEIGHT * 0.5,
        ROOM_HEIGHT * 0.62
      );
      bloodVig.addColorStop(0, 'rgba(130, 8, 28, 0)');
      bloodVig.addColorStop(1, `rgba(145, 12, 34, ${clampAlpha(pulse)})`);
      ctx.fillStyle = bloodVig;
      ctx.fillRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.strokeStyle = `rgba(239, 63, 81, ${clampAlpha(pulse * 0.6)})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.restore();
    }

    // v5.0 1000µg LSD / SPACE-TRIP 9000! / Trip-Rush Rim-Constrained Kaleidoscopic Post-Overlays!
    const isSpaceTrip = game.player.spaceTripTimer > 0;
    const isHighDose = ug >= 600 || rushTimer > 0;
    const isTrippy =
      isSpaceTrip ||
      isHighDose ||
      mut === 'lsd_prism' ||
      Boolean(game.player.synergy.mirrorBrain);

    // Subtle ambient RGB-split chromatic border even at mid doses (scaled by tripLevel)
    if (tripLevel > 0.15 && !isTrippy) {
      ctx.save();
      const softOff = Math.sin(game.time * 5.2) * 1.4 * tripLevel;
      const softA = clampAlpha(0.11 * tripLevel);
      ctx.globalAlpha = softA;
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ff2e63';
      ctx.strokeRect(softOff, -softOff * 0.5, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.strokeStyle = '#3ad7f2';
      ctx.strokeRect(-softOff, softOff * 0.5, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.restore();
    }

    if (isTrippy) {
      const doseFactor = Math.max(0, Math.min(1, (ug - 550) / 450));
      const rawPower = isSpaceTrip
        ? 1.0
        : rushTimer > 0
          ? 0.95
          : mut === 'lsd_prism'
            ? Math.max(0.82, 0.55 + doseFactor * 0.45)
            : Math.max(0.52, 0.42 + doseFactor * 0.58);
      const tripPower = maxTrip ? rawPower : rawPower * 0.25;
      const cx = ROOM_WIDTH * 0.5;
      const cy = ROOM_HEIGHT * 0.5;
      const rot = game.time * (isSpaceTrip || rushTimer > 0 ? 2.25 : 1.05 + doseFactor * 0.7);
      const tick = Math.max(0, Math.floor(game.time * 18));
      const count = 32;

      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < count; i++) {
        const ang = (i * Math.PI * 2) / count + rot;
        const hue = (game.time * (isSpaceTrip ? 290 : 155) + i * (360 / count)) % 360;
        const innerR = 250 + ((i * 37 + tick * 19) % 24);
        const outerR = 374;
        const midAng = ang + (isSpaceTrip || rushTimer > 0 ? 0.12 : 0.07);
        const midR = (innerR + outerR) * 0.52;

        // Rim-constrained HSV neon warp-ribbon (outer 14% rim only!)
        const rayAlpha = i % 3 === 0 ? 0.46 : i % 2 === 0 ? 0.4 : 0.34;
        ctx.globalAlpha = clampAlpha(rayAlpha * tripPower);
        ctx.strokeStyle = `hsl(${hue}, 96%, 60%)`;
        ctx.lineWidth = i % 3 === 0 ? 4.0 : 2.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
        ctx.quadraticCurveTo(
          cx + Math.cos(midAng) * midR,
          cy + Math.sin(midAng) * midR,
          cx + Math.cos(ang + 0.18) * outerR,
          cy + Math.sin(ang + 0.18) * outerR
        );
        ctx.stroke();

        // Subtle rim-only star-streak every 4th ribbon
        if (i % 4 === 0) {
          const streakShift = (game.time * 1.9 + i * 0.17) % 1;
          const sR1 = innerR + streakShift * 54;
          const sR2 = Math.min(outerR, sR1 + 22);
          ctx.globalAlpha = clampAlpha(0.42 * tripPower);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * sR1, cy + Math.sin(ang) * sR1);
          ctx.lineTo(cx + Math.cos(ang) * sR2, cy + Math.sin(ang) * sR2);
          ctx.stroke();
        }
      }

      // 4 Rotating Kaleidoscopic Corner Edge-Fractals!
      const corners: Array<[number, number, number]> = [
        [0, 0, 1],
        [ROOM_WIDTH, 0, -1],
        [0, ROOM_HEIGHT, -1],
        [ROOM_WIDTH, ROOM_HEIGHT, 1],
      ];
      for (let c = 0; c < corners.length; c++) {
        const [kx, ky, dir] = corners[c];
        ctx.save();
        ctx.translate(kx, ky);
        ctx.rotate(game.time * 0.65 * dir + c * 0.8);
        const fPetals = 8;
        for (let p = 0; p < fPetals; p++) {
          const pa = (p * Math.PI * 2) / fPetals;
          const fHue = (game.time * 190 + c * 70 + p * 45) % 360;
          const len = 42 + Math.sin(game.time * 4.5 + p + c) * 9;
          ctx.globalAlpha = clampAlpha(0.28 * tripPower);
          ctx.strokeStyle = `hsl(${fHue}, 96%, 64%)`;
          ctx.fillStyle = `hsla(${(fHue + 40) % 360}, 95%, 56%, ${clampAlpha(0.12 * tripPower)})`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(pa - 0.18) * (len * 0.65), Math.sin(pa - 0.18) * (len * 0.65));
          ctx.lineTo(Math.cos(pa) * len, Math.sin(pa) * len);
          ctx.lineTo(Math.cos(pa + 0.18) * (len * 0.65), Math.sin(pa + 0.18) * (len * 0.65));
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Melting Rainbow Color Waves undulating strictly along Top & Bottom Outer Rim!
      if (isHighDose || isSpaceTrip) {
        for (const isTop of [true, false]) {
          const baseY = isTop ? 0 : ROOM_HEIGHT;
          const dir = isTop ? 1 : -1;
          for (let layer = 0; layer < 2; layer++) {
            const wHue = (game.time * 170 + (isTop ? 0 : 180) + layer * 95) % 360;
            ctx.globalAlpha = clampAlpha((0.18 - layer * 0.05) * tripPower);
            ctx.fillStyle = `hsl(${wHue}, 96%, 58%)`;
            ctx.beginPath();
            ctx.moveTo(0, baseY);
            for (let wx = 0; wx <= ROOM_WIDTH; wx += 22) {
              const amp = (9 + layer * 6) * tripPower;
              const wy =
                baseY +
                dir *
                  (8 +
                    layer * 6 +
                    Math.sin(game.time * (3.6 + layer) + wx * 0.032 + (isTop ? 0 : 2.1)) * amp);
              ctx.lineTo(wx, wy);
            }
            ctx.lineTo(ROOM_WIDTH, baseY);
            ctx.closePath();
            ctx.fill();
          }
        }

        // 6 Floating Translucent Hallucination Eyes along Outer Rim Margins!
        const eyeAnchors: Array<[number, number]> = [
          [22, 118],
          [ROOM_WIDTH - 22, 146],
          [22, 260],
          [ROOM_WIDTH - 22, 290],
          [22, 396],
          [ROOM_WIDTH - 22, 418],
        ];
        for (let ei = 0; ei < eyeAnchors.length; ei++) {
          const [ex0, ey0] = eyeAnchors[ei];
          const ex = ex0 + Math.sin(game.time * 1.8 + ei * 2.1) * 4;
          const ey = ey0 + Math.cos(game.time * 1.4 + ei * 1.7) * 10;
          const blink = Math.sin(game.time * 2.1 + ei * 2.7) > 0.9;
          const eHue = (game.time * 220 + ei * 62) % 360;
          const eyeAlpha = clampAlpha((0.28 + Math.sin(game.time * 2.8 + ei) * 0.12) * tripPower);

          ctx.save();
          ctx.translate(ex, ey);
          ctx.globalAlpha = eyeAlpha;
          ctx.fillStyle = '#fff5ff';
          ctx.strokeStyle = `hsl(${eHue}, 96%, 62%)`;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(0, 0, Math.max(2, 10.5), Math.max(1.2, blink ? 1.8 : 6.2), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (!blink) {
            const look = Math.atan2(game.player.y - ey, game.player.x - ex);
            const ix = Math.cos(look) * 2.4;
            const iy = Math.sin(look) * 1.4;
            ctx.fillStyle = `hsl(${(eHue + 120) % 360}, 96%, 56%)`;
            ctx.beginPath();
            ctx.arc(ix, iy, Math.max(1, 3.8), 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#090612';
            ctx.beginPath();
            ctx.arc(ix, iy, Math.max(0.8, 1.7), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Rotating prismatic tunnel edge rings pushed cleanly to outer rim!
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-rot * 1.2);
      ctx.setLineDash([20, 14]);
      ctx.globalAlpha = clampAlpha(0.26 * tripPower);
      ctx.strokeStyle = `hsl(${(game.time * 240) % 360}, 95%, 62%)`;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(10, 264), 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(rot * 2.1);
      ctx.strokeStyle = `hsl(${(game.time * 240 + 180) % 360}, 95%, 64%)`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(10, 286), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Juicy Chromatic RGB-Split Border Aberration (#ff2e63 / #3ad7f2 / #46e83a / #ffe03d)
      const rushBoost = rushTimer > 0 ? 1.55 : 1;
      const splitOff = Math.sin(game.time * (isSpaceTrip ? 24 : 13)) * (isSpaceTrip ? 3.8 : 2.4) * rushBoost;
      const strobeA = clampAlpha((0.18 + Math.abs(Math.sin(game.time * 13)) * 0.18) * tripPower * rushBoost);
      ctx.globalAlpha = strobeA;
      ctx.lineWidth = isSpaceTrip || rushTimer > 0 ? 10 : 7;
      ctx.strokeStyle = '#ff2e63';
      ctx.strokeRect(splitOff, -splitOff * 0.5, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.strokeStyle = '#3ad7f2';
      ctx.strokeRect(-splitOff, splitOff * 0.5, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.globalAlpha = clampAlpha(strobeA * 0.72);
      ctx.strokeStyle = '#46e83a';
      ctx.lineWidth = 5;
      ctx.strokeRect(splitOff * 0.6, splitOff * 0.6, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.globalAlpha = clampAlpha(strobeA * 0.85);
      ctx.strokeStyle = '#ffe03d';
      ctx.lineWidth = isSpaceTrip ? 5 : 3.5;
      ctx.strokeRect(0, splitOff, ROOM_WIDTH, ROOM_HEIGHT);

      // Trippy starfield sparkles strictly in outer 14% border band!
      for (let i = 0; i < 16; i++) {
        const sAng = i * 2.39996 + game.time * 0.35;
        const bandR = 258 + (i % 4) * 18;
        const sx = cx + Math.cos(sAng) * bandR;
        const sy = cy + Math.sin(sAng) * bandR;
        const tw = Math.max(0, Math.sin(game.time * 7.5 + i * 1.9));
        if (tw < 0.2) continue;
        const sr = Math.max(1, (2.0 + (i % 3) * 0.9) * tw);
        ctx.globalAlpha = clampAlpha(tw * 0.52 * tripPower);
        ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : `hsl(${(game.time * 300 + i * 55) % 360}, 95%, 72%)`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx - sr * 1.5, sy);
        ctx.lineTo(sx + sr * 1.5, sy);
        ctx.moveTo(sx, sy - sr * 1.5);
        ctx.lineTo(sx, sy + sr * 1.5);
        ctx.stroke();
      }

      ctx.restore();
    }

    // Vivid Rainbow Shockwave Pulse when Trip-Rush triggers (substance pickup / dose spike)!
    if (rushTimer > 0) {
      const rushFrac = clampAlpha(rushTimer / 1.4);
      const prog = 1 - rushFrac;
      const shockScale = maxTrip ? 1 : 0.38;
      ctx.save();
      for (let wIdx = 0; wIdx < 3; wIdx++) {
        const waveR = Math.max(4, 24 + prog * 310 - wIdx * 26);
        const wHue = (game.time * 420 + wIdx * 110) % 360;
        ctx.globalAlpha = clampAlpha(rushFrac * (0.62 - wIdx * 0.14) * shockScale);
        ctx.strokeStyle = `hsl(${wHue}, 98%, 64%)`;
        ctx.lineWidth = Math.max(1, (8.5 - wIdx * 2.2) * rushFrac);
        ctx.beginPath();
        ctx.arc(game.player.x, game.player.y, waveR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = clampAlpha(rushFrac * 0.24 * shockScale);
      ctx.strokeStyle = `hsl(${(game.time * 480) % 360}, 98%, 65%)`;
      ctx.lineWidth = 22;
      ctx.strokeRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.restore();
    }

    // Vivid Golden-Rainbow Counter Shockwave Pulse on Elden-Ring Perfect Blink-Parry!
    if (parryFlash > 0) {
      const pFrac = clampAlpha(parryFlash / 0.45);
      const prog = 1 - pFrac;
      const ringR = Math.max(6, 18 + prog * 235);
      ctx.save();
      ctx.globalAlpha = clampAlpha(pFrac * 0.85);
      ctx.strokeStyle = '#ffe03d';
      ctx.lineWidth = Math.max(1.5, 9 * pFrac);
      ctx.beginPath();
      ctx.arc(game.player.x, game.player.y, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = clampAlpha(pFrac * 0.72);
      ctx.strokeStyle = `hsl(${(game.time * 520 + 170) % 360}, 98%, 68%)`;
      ctx.lineWidth = Math.max(1, 4.5 * pFrac);
      ctx.beginPath();
      ctx.arc(game.player.x, game.player.y, Math.max(4, ringR - 14), 0, Math.PI * 2);
      ctx.stroke();

      // Golden-white rim parry flash
      ctx.globalAlpha = clampAlpha(pFrac * 0.55);
      ctx.strokeStyle = '#fff199';
      ctx.lineWidth = 20;
      ctx.strokeRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.restore();
    }

    // ADHS-OVERDRIVE OR ANDRE Phase 2/3 Radial Comic Speedlines!
    const isOver = game.player.overdriveTimer > 0;
    const isAndreRage = game.room.enemies.some((e) => e.kind === 'boss_andre' && e.phase >= 2);
    if (isOver || isAndreRage) {
      ctx.save();
      const cx = ROOM_WIDTH * 0.5;
      const cy = ROOM_HEIGHT * 0.5;
      const count = 24;
      const tick = Math.floor(game.time * 18);
      for (let i = 0; i < count; i++) {
        const ang = (i * Math.PI * 2) / count + (tick % 3) * 0.045;
        const innerR = 235 + ((i * 37 + tick * 19) % 38);
        const outerR = 370;
        ctx.strokeStyle = isOver
          ? i % 2 === 0
            ? 'rgba(255, 71, 209, 0.48)'
            : 'rgba(210, 255, 77, 0.42)'
          : i % 2 === 0
            ? 'rgba(255, 46, 99, 0.48)'
            : 'rgba(255, 224, 61, 0.42)';
        ctx.lineWidth = i % 3 === 0 ? 3.2 : 1.8;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
        ctx.lineTo(cx + Math.cos(ang) * outerR, cy + Math.sin(ang) * outerR);
        ctx.stroke();
      }
      // Subtle neon border pulse
      const strobe = clampAlpha(0.14 + Math.abs(Math.sin(game.time * 14)) * 0.16);
      ctx.strokeStyle = isOver ? `rgba(255, 71, 209, ${strobe})` : `rgba(255, 46, 99, ${strobe})`;
      ctx.lineWidth = 14;
      ctx.strokeRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.restore();
    }

    // Low-HP Heartbeat Red Vignette Pulse (Agent 8)!
    if (game.player.redHearts + game.player.shieldHearts <= 2 && game.dyingPlayerTimer <= 0) {
      const pulse = clampAlpha(0.14 + Math.abs(Math.sin(game.time * 4.5)) * 0.22);
      ctx.strokeStyle = `rgba(239, 63, 81, ${pulse})`;
      ctx.lineWidth = 26;
      ctx.strokeRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
    }

    // Damage / Shield Edge Flash
    if (game.edgeFlashTimer > 0) {
      ctx.save();
      ctx.globalAlpha = clampAlpha((game.edgeFlashTimer / 0.28) * 0.55);
      ctx.strokeStyle = game.edgeFlashColor;
      ctx.lineWidth = 28;
      ctx.strokeRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.restore();
    }

    // Boss Death / Transformation White Flash
    if (game.whiteFlashTimer > 0) {
      ctx.save();
      ctx.globalAlpha = clampAlpha((game.whiteFlashTimer / 0.24) * 0.65);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.restore();
    }

    // Stasis Watch golden freeze tint
    if (game.stasisTimer > 0) {
      ctx.fillStyle = 'rgba(244, 204, 62, 0.12)';
      ctx.fillRect(TILE_SIZE, TILE_SIZE, ROOM_WIDTH - TILE_SIZE * 2, ROOM_HEIGHT - TILE_SIZE * 2);
    }

    // Green Portal Vortex Wipe when warping between dimensions!
    if (game.portalWarpTimer > 0) {
      const p = clampAlpha(1 - game.portalWarpTimer / 0.52);
      ctx.save();
      ctx.globalAlpha = clampAlpha(Math.min(0.95, p * 1.15));
      ctx.fillStyle = '#1b8a23';
      ctx.beginPath();
      ctx.arc(game.player.x, game.player.y, Math.max(1, p * 420), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
