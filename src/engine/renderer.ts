import { CHARACTERS } from '../content/characters';
import { CHAMPION_INFO, DIMENSION_THEMES, ENEMY_DEFS } from '../content/enemies';
import { ACTIVE_BY_ID, CHIP_BY_ID, PASSIVE_BY_ID, TRINKET_BY_ID } from '../content/items';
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

export class CartoonRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private wobbleTick = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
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

    ctx.save();
    try {
      // Seamless thematic surround instead of dead black letterbox bars!
      const theme = game.floor ? DIMENSION_THEMES[game.floor.dimension] : DIMENSION_THEMES[1];
      ctx.fillStyle = theme.wallFill;
      ctx.fillRect(0, 0, cw, ch);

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

    // Outer 2.5D Wall Backdrop
    ctx.fillStyle = isPact ? '#24121a' : isAllianz ? '#1d2f3b' : isSecret ? '#1c2529' : theme.wallFill;
    ctx.fillRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);

    // 2.5D Visible Top Wall Front & Bevel Trim
    ctx.fillStyle = isPact ? '#3e1a27' : isAllianz ? '#2e4e61' : theme.wallFront;
    ctx.fillRect(TILE_SIZE - 8, 12, ROOM_WIDTH - (TILE_SIZE - 8) * 2, TILE_SIZE - 12);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.strokeRect(3, 3, ROOM_WIDTH - 6, ROOM_HEIGHT - 6);

    ctx.fillStyle = isPact ? '#522232' : isAllianz ? '#5cb8d4' : theme.wallTrim;
    ctx.fillRect(TILE_SIZE - 6, TILE_SIZE - 6, ROOM_WIDTH - (TILE_SIZE - 6) * 2, ROOM_HEIGHT - (TILE_SIZE - 6) * 2);
    ctx.strokeRect(TILE_SIZE - 6, TILE_SIZE - 6, ROOM_WIDTH - (TILE_SIZE - 6) * 2, ROOM_HEIGHT - (TILE_SIZE - 6) * 2);

    // Dimension North-Wall Gags (Agent 5: Clone Tanks, Blinking Cronenberg Eyes, NR. 0815 Waiting Board!)
    if (!isPact && !isAllianz) {
      this.drawNorthWallGags(ctx, game, room);
    }

    // Interior Checkerboard Tiles
    for (let r = 1; r < ROOM_ROWS - 1; r++) {
      for (let c = 1; c < ROOM_COLS - 1; c++) {
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        const alt = (r + c) % 2 === 0;
        ctx.fillStyle = isPact
          ? alt ? '#331722' : '#2a121b'
          : isAllianz
            ? alt ? '#2e4a57' : '#263f4a'
            : isSecret
              ? alt ? '#2b383e' : '#253136'
              : alt
                ? theme.floorTileA
                : theme.floorTileB;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = 'rgba(12, 16, 18, 0.22)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);

        // Desaturated subtle floor details (NEVER confused with green acid puddles — Agent 2 fix!)
        if ((room.decorSeed + r * 7 + c * 13) % 13 === 0) {
          if (game.floor.dimension === 2) {
            const pulse = 0.22 + Math.sin(game.time * 2.5 + r + c) * 0.08;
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
            ctx.strokeStyle = 'rgba(12, 16, 18, 0.22)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x + 11, y + 11, 18, 18);
          }
        }
      }
    }

    // 2.5D Inner Wall Ambient-Occlusion Drop Shadow on Floor!
    const topGrad = ctx.createLinearGradient(0, TILE_SIZE, 0, TILE_SIZE + 22);
    topGrad.addColorStop(0, 'rgba(0,0,0,0.42)');
    topGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(TILE_SIZE, TILE_SIZE, ROOM_WIDTH - TILE_SIZE * 2, 22);

    // Distinct Special Room Environmental Storytelling!
    if (room.type === 'start') {
      this.drawStartRoomChalk(ctx, game);
    } else if (room.type === 'treasure') {
      this.drawTreasureSpotlight(ctx, game);
    } else if (room.type === 'shop') {
      this.drawShopScene(ctx, game);
    } else if (room.type === 'arcade') {
      this.drawArcadeRug(ctx);
    } else if (room.type === 'pact') {
      this.drawPactAltar(ctx, game);
    } else if (room.type === 'allianz') {
      this.drawAllianzSanctum(ctx, game);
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

    // Interior Solid / Destructible / Hazard Tiles
    for (let r = 1; r < ROOM_ROWS - 1; r++) {
      for (let c = 1; c < ROOM_COLS - 1; c++) {
        const t = room.tiles[r][c];
        if (t === 'floor') continue;
        this.drawTile(ctx, game, t, c * TILE_SIZE, r * TILE_SIZE, c * 17 + r * 31);
      }
    }

    this.drawDoors(ctx, game, room);
  }

  private drawNorthWallGags(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    const slots = [92, ROOM_WIDTH - 92];
    ctx.save();
    for (let i = 0; i < slots.length; i++) {
      const gx = slots[i];
      if (game.floor.dimension === 1) {
        // Bubbling Green Clone Tank with eyes tracking Prof. Vex!
        ctx.fillStyle = '#1b5e20';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(gx - 15, 7, 30, 24, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#46e83a';
        ctx.fillRect(gx - 12, 12, 24, 15);
        const look = Math.atan2(game.player.y - 19, game.player.x - gx);
        for (const ox of [-4, 4]) {
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(gx + ox, 19, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = INK;
          ctx.fillRect(gx + ox + Math.cos(look) - 1, 19 + Math.sin(look) - 1, 2, 2);
        }
      } else if (game.floor.dimension === 2) {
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
    ctx.fillStyle = 'rgba(246, 243, 227, 0.34)';
    ctx.textAlign = 'center';
    ctx.font = '700 11px "Chakra Petch", monospace';
    ctx.fillText(`DIMENSION ${game.floor.code} · ${game.floor.name.toUpperCase()}`, ROOM_WIDTH * 0.5, 92);
    ctx.font = '700 10px "Chakra Petch", monospace';
    ctx.fillText(`${side}: LAUFEN & AUSWEICHEN · AUTO-FEUER AKTIV`, ROOM_WIDTH * 0.5, 405);
    ctx.fillText('BLINK DURCH KUGELN = RISS-KONTER! · BOMBE = GEHEIMWÄNDE', ROOM_WIDTH * 0.5, 425);
    ctx.fillText(`SEED: ${game.seedText}${game.difficulty === 'chaos' ? ' · CHAOS-HARD' : ''}`, ROOM_WIDTH * 0.5, 446);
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
    ctx.arc(cx, cy, 62 + Math.sin(game.time * 2.5) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawShopScene(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    // Smuggler Rug under wares
    ctx.save();
    ctx.fillStyle = 'rgba(58, 215, 242, 0.14)';
    ctx.strokeStyle = 'rgba(58, 215, 242, 0.38)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(2.3 * TILE_SIZE, 5.4 * TILE_SIZE, 6.7 * TILE_SIZE, 2.3 * TILE_SIZE, 10);
    ctx.fill();
    ctx.stroke();

    // Blorg cleanly positioned behind his Smuggler Counter on the UPPER-LEFT (NEVER blocks North door!)
    const bx = 2.8 * TILE_SIZE;
    const by = 2.75 * TILE_SIZE;
    const bob = Math.sin(game.time * 3) * 2;

    // Blorg's alien body & 3 eyes
    ctx.fillStyle = '#57b887';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(bx, by + bob, 18, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (const ex of [-8, 0, 8]) {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(bx + ex, by - 4 + bob, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.fillRect(bx + ex - 1.3, by - 5.2 + bob, 2.6, 2.6);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by + 4 + bob, 6, 0.1, Math.PI - 0.1);
    ctx.stroke();

    // Real Wood/Metal Smuggler Counter in front of Blorg!
    ctx.fillStyle = '#6b4933';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(bx - 36, by + 11, 72, 18, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8f6548';
    ctx.fillRect(bx - 33, by + 13, 66, 5);
    ctx.fillStyle = '#f4cc3e';
    ctx.font = '700 8px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BLORGS SHOP', bx, by + 26);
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
      ctx.ellipse(cx + sx, cy + 3, 4.5, 6.5 + Math.sin(game.time * 14 + sx) * 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hooded Cosmic Broker
    const bob = Math.sin(game.time * 2.5) * 3;
    ctx.fillStyle = '#180912';
    ctx.strokeStyle = '#ef3f51';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 22 + bob);
    ctx.quadraticCurveTo(cx + 24, cy + 2 + bob, cx + 20, cy + 24 + bob);
    ctx.lineTo(cx - 20, cy + 24 + bob);
    ctx.quadraticCurveTo(cx - 24, cy + 2 + bob, cx, cy - 22 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#46e83a';
    ctx.beginPath();
    ctx.arc(cx - 6, cy - 2 + bob, 3.8, 0, Math.PI * 2);
    ctx.arc(cx + 6, cy - 2 + bob, 3.8, 0, Math.PI * 2);
    ctx.fill();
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

    // Federation Emblem at top
    const sy = 3.2 * TILE_SIZE + Math.sin(game.time * 2.8) * 3;
    ctx.fillStyle = '#ffe875';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? 20 : 9;
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, sy + Math.sin(a) * r);
      else ctx.lineTo(cx + Math.cos(a) * r, sy + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawDecals(ctx: CanvasRenderingContext2D, room: RoomData): void {
    for (const d of room.decals) {
      ctx.save();
      ctx.globalAlpha = d.alpha;
      ctx.fillStyle = d.color;
      if (d.kind === 'scorch') {
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#07090a';
        ctx.lineWidth = 2;
        ctx.stroke();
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

  private drawSingleMachine(ctx: CanvasRenderingContext2D, _game: GameEngine, m: RoomMachine): void {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;

    const bodyCol = m.broken
      ? '#414b4f'
      : m.kind === 'reroll'
        ? '#d94c57'
        : m.kind === 'blood'
          ? '#b82538'
          : '#d49e2a';

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(m.x, m.y + 18, 18, 7, 0, 0, Math.PI * 2);
    ctx.fill();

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

  private drawTile(ctx: CanvasRenderingContext2D, game: GameEngine, tile: string, x: number, y: number, seed: number): void {
    const theme = DIMENSION_THEMES[game.floor.dimension];
    const w = this.wob(seed, 0.7);
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;

    if (tile === 'rock' || tile === 'tinted_rock') {
      const tinted = tile === 'tinted_rock';
      const xray = game.player.synergy.xray;
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 7, TILE_SIZE - 6, TILE_SIZE - 7, 7);
      ctx.fill();

      ctx.fillStyle = tinted ? (xray ? '#47d9ff' : '#58788a') : theme.rockFill;
      ctx.beginPath();
      if (game.floor.dimension === 2) {
        // Organic bone/flesh mound
        ctx.ellipse(x + 20 + w, y + 21, 17, 15, 0, 0, Math.PI * 2);
      } else {
        ctx.roundRect(x + 3 + w, y + 3, TILE_SIZE - 6, TILE_SIZE - 7, 7);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = tinted ? '#8ce9ff' : theme.rockHighlight;
      ctx.beginPath();
      ctx.roundRect(x + 7 + w, y + 6, TILE_SIZE - 18, 8, 4);
      ctx.fill();

      if (tinted) {
        ctx.strokeStyle = xray ? '#ffffff' : 'rgba(12,16,18,0.68)';
        ctx.lineWidth = xray ? 2.5 : 1.9;
        ctx.beginPath();
        ctx.moveTo(x + 15, y + 17); ctx.lineTo(x + 25, y + 27);
        ctx.moveTo(x + 25, y + 17); ctx.lineTo(x + 15, y + 27);
        ctx.stroke();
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
      ctx.ellipse(x + 20, y + 20, 16 + w, 13 - w, 0.2, 0, Math.PI * 2);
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
      else if (door.targetType === 'pact') frameColor = '#d62849';
      else if (door.targetType === 'allianz') frameColor = '#fff199';
      else if (door.targetType === 'secret') frameColor = '#8aa3a8';

      ctx.fillStyle = frameColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-25, -17, 50, 34, [10, 10, 4, 4]);
      ctx.fill();
      ctx.stroke();

      // Dark opening interior
      ctx.fillStyle = door.targetType === 'pact' ? '#1c050d' : door.targetType === 'allianz' ? '#204d61' : '#090e10';
      ctx.beginPath();
      ctx.roundRect(-17, -10, 34, 26, [8, 8, 2, 2]);
      ctx.fill();
      ctx.stroke();

      // Animated sliding blast-door halves (door.animClose: 0=open, 1=slammed shut!)
      const shut = door.locked ? 1 : Math.max(0, Math.min(1, door.animClose));
      if (shut > 0.04) {
        const wHalf = 17 * shut;
        ctx.fillStyle = door.locked ? '#244b59' : '#314046';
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
      } else {
        // Subtle glowing invite bar when open
        ctx.fillStyle =
          door.targetType === 'boss'
            ? 'rgba(239, 63, 81, 0.45)'
            : door.targetType === 'allianz'
              ? 'rgba(255, 241, 153, 0.55)'
              : 'rgba(70, 232, 58, 0.28)';
        ctx.fillRect(-14, 7, 28, 7);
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
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.fillStyle = '#495a61';
    ctx.beginPath();
    ctx.roundRect(ped.x - 16, ped.y + 2, 32, 16, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#738b94';
    ctx.fillRect(ped.x - 18, ped.y - 2, 36, 7);
    ctx.strokeRect(ped.x - 18, ped.y - 2, 36, 7);

    if (!ped.taken) {
      const bob = Math.sin(game.time * 4.5 + ped.id) * 4;
      const itemDef = ped.itemKind === 'passive' ? PASSIVE_BY_ID[ped.itemId] : ACTIVE_BY_ID[ped.itemId];
      const color = itemDef?.color ?? '#46e83a';
      const q = itemDef?.quality ?? 2;

      // Q4 Golden Aura Glow!
      ctx.fillStyle = q === 4 ? 'rgba(255, 224, 82, 0.34)' : 'rgba(70, 232, 58, 0.22)';
      ctx.beginPath();
      ctx.arc(ped.x, ped.y - 17 + bob, q === 4 ? 19 : 15, 0, Math.PI * 2);
      ctx.fill();

      // Custom Cartoon Item Badge on Pedestal (NO missing/blank circles — Agent 3 fix!)
      this.drawCanvasItemGlyph(ctx, ped.x, ped.y - 17 + bob, itemDef?.iconKey ?? 'flask', color);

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

  private drawCanvasItemGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, iconKey: string, color: string): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner crisp cartoon vector symbol
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    if (iconKey === 'beam') {
      ctx.beginPath();
      ctx.moveTo(2, -7); ctx.lineTo(-5, 1); ctx.lineTo(0, 1); ctx.lineTo(-2, 7); ctx.lineTo(5, -1); ctx.lineTo(0, -1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (iconKey === 'heart') {
      ctx.fillStyle = '#fff0f2';
      ctx.beginPath();
      ctx.arc(-3, -2, 3.6, 0, Math.PI * 2);
      ctx.arc(3, -2, 3.6, 0, Math.PI * 2);
      ctx.lineTo(0, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (iconKey === 'ring') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.stroke();
    } else if (iconKey === 'saw') {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 7.5 : 4;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (iconKey === 'eye' || iconKey === 'glasses') {
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.5, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (iconKey === 'shield') {
      ctx.beginPath();
      ctx.moveTo(0, -7); ctx.lineTo(6, -4); ctx.lineTo(5, 3); ctx.lineTo(0, 7); ctx.lineTo(-5, 3); ctx.lineTo(-6, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (iconKey === 'clock') {
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -4); ctx.lineTo(0, 0); ctx.lineTo(3.5, 2);
      ctx.stroke();
    } else {
      // Flask / Starburst emblem
      ctx.beginPath();
      ctx.moveTo(0, -7); ctx.lineTo(2.4, -2.4); ctx.lineTo(7, 0); ctx.lineTo(2.4, 2.4);
      ctx.lineTo(0, 7); ctx.lineTo(-2.4, 2.4); ctx.lineTo(-7, 0); ctx.lineTo(-2.4, -2.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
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
    for (const ai of game.afterimages) {
      ctx.save();
      ctx.globalAlpha = ai.alpha * 0.55;
      ctx.fillStyle = '#46e83a';
      ctx.beginPath();
      ctx.ellipse(ai.x, ai.y - 2, 10, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, game: GameEngine, p: PlayerState): void {
    const cdef = CHARACTERS[p.charId];
    const moving = Math.hypot(p.vx, p.vy) > 15;
    const stride = moving ? Math.sin(p.animTime * 18) : 0;
    const walkBob = moving ? Math.abs(stride) * -2.2 : Math.sin(p.animTime * 3.5) * 0.8;
    const hoverOff = p.synergy.flying ? -6 + Math.sin(p.animTime * 6) * 2 : 0;
    const scaleMod = p.synergy.shrinkHitbox ? 0.84 : 1;
    const warpScale = game.portalWarpTimer > 0 ? Math.max(0.05, game.portalWarpTimer / 0.52) : 1;
    const deathScale = game.dyingPlayerTimer > 0 ? Math.max(0.2, game.dyingPlayerTimer / 0.78) : 1;
    const w = this.wob(7, 0.55);

    ctx.save();
    ctx.translate(p.x, p.y);

    // Visible 50%-opacity I-Frame flicker instead of completely vanishing (Agent 2 Fix)!
    if (p.invulnTimer > 0 && p.blinkActiveTimer <= 0 && Math.floor(game.time * 18) % 2 === 0) {
      ctx.globalAlpha = 0.52;
    }

    // Shadow on floor
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 11 * scaleMod, 5 * scaleMod, 0, 0, Math.PI * 2);
    ctx.fill();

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

    // ADHS-OVERDRIVE Blazing Neon Aura!
    if (p.overdriveTimer > 0) {
      const oFrac = Math.max(0, Math.min(1, p.overdriveTimer / 6.5));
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
      ctx.arc(0, 4, 17 + Math.sin(game.time * 8) * 2, 0, Math.PI * 2);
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

    // Animated Cartoon Legs & Shoes (Agent 5 Rig Upgrade!)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    if (!p.mutations.includes('hover_boots')) {
      ctx.fillStyle = '#2d3a42';
      ctx.beginPath();
      ctx.ellipse(-4.5, 12 + stride * 2.5, 3.6, 2.4, 0, 0, Math.PI * 2);
      ctx.ellipse(4.5, 12 - stride * 2.5, 3.6, 2.4, 0, 0, Math.PI * 2);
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
      // Lab Coat / Torso with inner cyan shirt for Prof. Vex!
      ctx.fillStyle = cdef.coatColor;
      ctx.beginPath();
      ctx.roundRect(-9, 1, 18, 12, 4);
      ctx.fill();
      ctx.stroke();
      if (p.charId === 'vex') {
        ctx.fillStyle = '#7ed9e8';
        ctx.fillRect(-3.5, 2, 7, 10);
      }

      if (p.mutations.includes('thorns')) {
        ctx.fillStyle = '#93de3c';
        ctx.beginPath();
        ctx.moveTo(-9, 5); ctx.lineTo(-15, 2); ctx.lineTo(-9, 9);
        ctx.moveTo(9, 5); ctx.lineTo(15, 2); ctx.lineTo(9, 9);
        ctx.fill();
        ctx.stroke();
      }

      // Asymmetric Spiky Rick-style Hair for Prof. Vex!
      if (p.charId === 'vex') {
        ctx.fillStyle = p.mutations.includes('slime_hair') ? '#7cff47' : cdef.hairColor;
        ctx.beginPath();
        ctx.moveTo(-11, -3); ctx.lineTo(-17, -7); ctx.lineTo(-12, -12); ctx.lineTo(-14, -19);
        ctx.lineTo(-5, -15); ctx.lineTo(0, -23); ctx.lineTo(6, -15); ctx.lineTo(14, -19);
        ctx.lineTo(12, -12); ctx.lineTo(17, -7); ctx.lineTo(11, -3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Head
      const headR = p.mutations.includes('big_head') ? 12 : 10.2;
      ctx.fillStyle = cdef.skinColor;
      ctx.beginPath();
      if (p.charId === 'drone09') ctx.roundRect(-10 + w, -16, 20, 18, 5);
      else ctx.ellipse(w, -6, headR, headR * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (p.charId === 'milo') {
        ctx.fillStyle = p.mutations.includes('slime_hair') ? '#7cff47' : cdef.hairColor;
        ctx.beginPath();
        ctx.arc(0, -10, 11, Math.PI * 1.05, Math.PI * 1.95);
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

    // Halo Ring Mutation (Allianz Vault!)
    if (p.mutations.includes('halo_ring')) {
      ctx.strokeStyle = '#ffe875';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, -21, 9, 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Horns Mutation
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

    // Expressive Cartoon Eyes & Mouth!
    const lookX = p.facingX * 1.8;
    const lookY = p.facingY * 1.4;
    if (p.mutations.includes('visor') || p.charId === 'drone09') {
      ctx.fillStyle = '#3ad7f2';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-8 + lookX * 0.5, -10 + lookY * 0.4, 16, 6.5, 3);
      ctx.fill();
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

    // Dynamic Mouth (grimace on hurt, panic O for Milo, smirk + drool for Vex!)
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
      ctx.quadraticCurveTo(0, p.charId === 'gurkvex' ? -2.5 : 0.8, 4, -0.5);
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
      // Gun barrel
      ctx.fillStyle = '#d9e3e6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-2, -3.5, 12, 7, 2.5);
      ctx.fill();
      ctx.stroke();
      // Glowing green portal fluid bulb on top!
      ctx.fillStyle = p.weaponOverrides.includes('ring') ? '#3ad7f2' : '#46e83a';
      ctx.beginPath();
      ctx.arc(3, -3.5, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 2-Frame Starburst Muzzle Flash!
      if (p.muzzleFlashTimer > 0) {
        ctx.fillStyle = '#e8ff80';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5;
          const r = i % 2 === 0 ? 8.5 : 3.5;
          if (i === 0) ctx.moveTo(11 + Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(11 + Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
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
      this.drawCanvasItemGlyph(ctx, 0, -28, pa.iconKey, pa.color);
    }

    // Beam Charge Orb
    if (p.weaponOverrides.includes('beam') && !p.weaponOverrides.includes('ring') && p.chargeRatio > 0.08) {
      const r = 3 + p.chargeRatio * 9;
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

  private drawOrbitalsAndDrones(ctx: CanvasRenderingContext2D, _game: GameEngine, p: PlayerState): void {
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

    // Portal Spawn Materialization Ring (clamped to [0.05, 1] so spawnGrace > 0.52 NEVER throws IndexSizeError!)
    if (e.spawnGrace > 0) {
      const denom = def.isBoss ? 0.85 : 0.65;
      const frac = Math.max(0.05, Math.min(1, 1 - e.spawnGrace / denom));
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(game.time * 6);
      ctx.strokeStyle = '#46e83a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2, e.radius * (0.5 + frac * 0.7)), 0, Math.PI * 1.5);
      ctx.stroke();
      ctx.globalAlpha = frac * 0.55;
      ctx.fillStyle = def.primaryColor;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1, e.radius * frac), 0, Math.PI * 2);
      ctx.fill();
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
        const len = e.telegraphType === 'charge' ? 180 : e.kind === 'bureaucrat_bug' ? 240 : 480;
        ctx.strokeStyle = 'rgba(255, 61, 77, 0.82)';
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(la) * len, e.y + Math.sin(la) * len);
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
    const shadowScale = Math.max(0.45, 1 - e.z / 110);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, e.radius * 0.85, e.radius * 0.9 * shadowScale, e.radius * 0.4 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Apply Z height offset for parabolic jumps!
    ctx.translate(0, -e.z);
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

    // === UNIQUE HAND-DRAWN SILHOUETTES FOR EVERY BOSS & EVERY ENEMY (Agent 5 Upgrade!) ===
    if (e.kind === 'boss_glibber' || e.kind === 'boss_glibber_half') {
      // Crowned Slime King with floating bone inside translucent body + big grin!
      ctx.beginPath();
      ctx.ellipse(w, 2, e.radius * 1.08, e.radius * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = 'rgba(246, 243, 227, 0.45)';
        ctx.fillRect(-10, 4, 14, 4);
      }
      // Crooked Golden Crown!
      ctx.fillStyle = flash ? '#ffffff' : '#f4cc3e';
      ctx.beginPath();
      ctx.moveTo(-12, -e.radius + 4); ctx.lineTo(-9, -e.radius - 10); ctx.lineTo(-2, -e.radius - 2);
      ctx.lineTo(4, -e.radius - 12); ctx.lineTo(10, -e.radius + 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      this.drawMonsterEyes(ctx, e.radius * 0.34, -3, e.radius * 0.24, e.facing);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 6, e.radius * 0.35, 0.15, Math.PI - 0.15);
      ctx.stroke();
    } else if (e.kind === 'boss_kraken') {
      // Domed Squid Boss with 6 curved tentacles!
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * 0.15 + (i / 5) * Math.PI * 0.7;
        const wave = Math.sin(game.time * 6 + i) * 6;
        ctx.strokeStyle = flash ? '#ffffff' : '#268579';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 14, 8);
        ctx.quadraticCurveTo(Math.cos(a) * 28 + wave, 22, Math.cos(a) * 34, 30);
        ctx.stroke();
      }
      ctx.fillStyle = fill;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w, -4, e.radius * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (e.phase === 1) {
        ctx.strokeStyle = 'rgba(180, 240, 255, 0.65)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, -4, e.radius + 3, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
      this.drawMonsterEyes(ctx, 9, -5, 6, e.facing);
    } else if (e.kind === 'boss_cronenberg') {
      // Curved quadratic tentacles with suckers + giant veined eyeball!
      for (let i = 0; i < 6; i++) {
        const a = game.time * 1.1 + (i * Math.PI * 2) / 6;
        const mx = Math.cos(a + 0.35) * 27;
        const my = Math.sin(a + 0.35) * 27;
        ctx.strokeStyle = flash ? '#ffffff' : '#9c314e';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
        ctx.quadraticCurveTo(mx, my, Math.cos(a) * 40, Math.sin(a) * 40);
        ctx.stroke();
      }
      ctx.fillStyle = fill;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(w, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = flash ? '#ffffff' : '#fffbe8';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#ef3f51';
        ctx.beginPath();
        ctx.arc(Math.cos(e.facing) * 4, Math.sin(e.facing) * 4, 8, 0, Math.PI * 2);
        ctx.fill();
        this.drawStarPupil(ctx, Math.cos(e.facing) * 4, Math.sin(e.facing) * 4, 3.6);
      }
    } else if (e.kind === 'boss_worm_king') {
      // Multi-segment Flesh Leviathan!
      for (let s = 2; s >= 1; s--) {
        const ox = -Math.cos(e.facing) * s * 15;
        const oy = -Math.sin(e.facing) * s * 15;
        ctx.fillStyle = flash ? '#ffffff' : '#94304a';
        ctx.beginPath();
        ctx.arc(ox, oy, e.radius * (0.85 - s * 0.1), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Toothed circular maw
      ctx.fillStyle = '#240b12';
      ctx.beginPath();
      ctx.arc(Math.cos(e.facing) * 8, Math.sin(e.facing) * 8, 9, 0, Math.PI * 2);
      ctx.fill();
      this.drawMonsterEyes(ctx, 8, -7, 4.5, e.facing);
    } else if (e.kind === 'boss_bureaucrat' || e.kind === 'boss_hydra') {
      // Glassed Hover-Mech Boss (flashes completely white on hit — Agent 8 fix!)
      ctx.fillStyle = flash ? '#ffffff' : '#2d4547';
      ctx.beginPath();
      ctx.roundRect(-28, -22, 56, 44, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(0, -4, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = flash ? '#ffffff' : '#ff4757';
      ctx.fillRect(-13, -9, 26, 7);
      ctx.strokeRect(-13, -9, 26, 7);
      ctx.fillStyle = flash ? '#ffffff' : '#f4cc3e';
      ctx.beginPath();
      ctx.moveTo(-14, -22); ctx.lineTo(-8, -32); ctx.lineTo(0, -24); ctx.lineTo(8, -32); ctx.lineTo(14, -22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (e.kind === 'boss_hydra' && e.shieldAngle !== undefined) {
        ctx.strokeStyle = '#3ad7f2';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 7, e.shieldAngle - 0.85, e.shieldAngle + 0.85);
        ctx.stroke();
      }
    } else if (e.kind === 'boss_andre') {
      // === ANDRE — DER ABSOLUTE ENDBOSS (Custom Hand-Drawn Cartoon Rig!) ===
      const hover = Math.sin(game.time * 5.2) * 3.5;
      const p2 = e.phase >= 2;
      const p3 = e.phase >= 3;

      // 1. Pulsing Crimson-Gold Super-Aura behind ANDRE
      ctx.save();
      const auraR = Math.max(20, e.radius + (p3 ? 16 : p2 ? 12 : 8) + Math.sin(game.time * (p3 ? 18 : 10)) * 3.5);
      ctx.fillStyle = p3 ? 'rgba(255, 224, 61, 0.24)' : 'rgba(255, 46, 99, 0.22)';
      ctx.beginPath();
      ctx.arc(0, hover, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p3 ? '#ffe03d' : '#ff2e63';
      ctx.lineWidth = p3 ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.arc(0, hover, Math.max(18, auraR - 3), 0, Math.PI * 2);
      ctx.stroke();

      // Phase 2/3 Crackling Chaos Lightning Bolts!
      if (p2) {
        ctx.strokeStyle = p3 ? '#ffe03d' : '#ff47d1';
        ctx.lineWidth = 2.4;
        const bolts = p3 ? 6 : 3;
        for (let b = 0; b < bolts; b++) {
          const ba = game.time * (p3 ? 6.5 : 4.2) + (b * Math.PI * 2) / bolts;
          const bx1 = Math.cos(ba) * (e.radius - 2);
          const by1 = hover + Math.sin(ba) * (e.radius - 2);
          const bmX = Math.cos(ba + 0.16) * (e.radius + 12);
          const bmY = hover + Math.sin(ba + 0.16) * (e.radius + 12);
          const bx2 = Math.cos(ba - 0.1) * (e.radius + 20);
          const by2 = hover + Math.sin(ba - 0.1) * (e.radius + 20);
          ctx.beginPath();
          ctx.moveTo(bx1, by1);
          ctx.lineTo(bmX, bmY);
          ctx.lineTo(bx2, by2);
          ctx.stroke();
        }
      }

      // 2. Two Orbiting Floating Portal-Cannons!
      const orbitSpd = p3 ? 4.0 : p2 ? 3.1 : 2.2;
      for (let c = 0; c < 2; c++) {
        const oa = game.time * orbitSpd + c * Math.PI;
        const cx = Math.cos(oa) * (e.radius + 17);
        const cy = hover + Math.sin(oa) * (e.radius + 13);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(e.facing);
        ctx.fillStyle = flash ? '#ffffff' : '#23162b';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(-8, -5.5, 16, 11, 4);
        ctx.fill();
        ctx.stroke();
        // Glowing cannon core
        ctx.fillStyle = c === 0 ? '#ff2e63' : '#ffe03d';
        ctx.beginPath();
        ctx.arc(6.5, 0, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.translate(0, hover);

      // 3. Popped Dark Villain Collar + Royal Cape Shoulders
      ctx.fillStyle = flash ? '#ffffff' : '#1b1026';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-25, 10);
      ctx.lineTo(-30, -6);
      ctx.lineTo(-14, 2);
      ctx.lineTo(14, 2);
      ctx.lineTo(30, -6);
      ctx.lineTo(25, 10);
      ctx.quadraticCurveTo(0, 29, -25, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crimson-Gold V-Chest Emblem
      if (!flash) {
        ctx.fillStyle = '#ff2e63';
        ctx.beginPath();
        ctx.moveTo(-10, 12);
        ctx.lineTo(0, 22);
        ctx.lineTo(10, 12);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffe03d';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // 4. Spiky Anime-Cartoon Hair
      ctx.fillStyle = flash ? '#ffffff' : '#1f1533';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-22, -6);
      ctx.lineTo(-30, -24);
      ctx.lineTo(-14, -17);
      ctx.lineTo(-16, -34);
      ctx.lineTo(-3, -21);
      ctx.lineTo(4, -36);
      ctx.lineTo(12, -20);
      ctx.lineTo(26, -30);
      ctx.lineTo(20, -14);
      ctx.lineTo(30, -16);
      ctx.lineTo(22, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 5. Boss Head (Cartoon Oval)
      ctx.fillStyle = flash ? '#ffffff' : '#ffd8b0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, -3, 21, 18.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 6. Signature Shades (Phase 1) -> Shattered Blazing Laser Eyes (Phase 2 & 3!)
      if (!flash) {
        if (!p2) {
          // Iconic Asymmetrical Cool Shades: Left Crimson, Right Cyan!
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = INK;
          ctx.fillStyle = '#ff2e63';
          ctx.beginPath();
          ctx.moveTo(-17, -10); ctx.lineTo(-2, -9); ctx.lineTo(-4, 0); ctx.lineTo(-15, -1); ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#3ad7f2';
          ctx.beginPath();
          ctx.moveTo(2, -9); ctx.lineTo(17, -10); ctx.lineTo(15, -1); ctx.lineTo(4, 0); ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Nose bridge & comic white shine slash
          ctx.beginPath();
          ctx.moveTo(-2, -7); ctx.lineTo(2, -7);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-13, -8); ctx.lineTo(-8, -3);
          ctx.moveTo(6, -8); ctx.lineTo(11, -3);
          ctx.stroke();
        } else {
          // Phase 2/3: Shades SHATTERED — Blazing Twin Laser Eyes!
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          for (const ex of [-8, 8]) {
            ctx.fillStyle = '#ffe03d';
            ctx.beginPath();
            ctx.ellipse(ex, -5, 5.5, 4.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ff2e63';
            ctx.beginPath();
            ctx.arc(ex + Math.cos(e.facing) * 1.8, -5 + Math.sin(e.facing) * 1.5, 2.3, 0, Math.PI * 2);
            ctx.fill();
            // Horizontal anime eye flare!
            ctx.strokeStyle = p3 ? '#ffe03d' : '#ff2e63';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(ex - 11, -5);
            ctx.lineTo(ex + 11, -5);
            ctx.stroke();
          }
          // Angry eyebrows
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-15, -12); ctx.lineTo(-3, -9);
          ctx.moveTo(15, -12); ctx.lineTo(3, -9);
          ctx.stroke();
        }

        // 7. Cocky Boss Smirk (Phase 1) -> Unhinged Laugh/Roar Mouth (Phase 2/3)
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        if (!p2) {
          ctx.beginPath();
          ctx.moveTo(-9, 6);
          ctx.quadraticCurveTo(0, 11, 11, 4);
          ctx.stroke();
          // Tooth glint
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(3, 7); ctx.lineTo(7, 6); ctx.lineTo(5, 10); ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = '#470a1d';
          ctx.beginPath();
          ctx.ellipse(0, 7, 10, 6.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-7, 2.5, 14, 3);
        }
      }

      // 8. Floating Crooked Royal Gold Crown!
      const crownBob = Math.sin(game.time * 8) * 2.5;
      ctx.save();
      ctx.translate(2, -37 + crownBob);
      ctx.rotate(0.12 + Math.sin(game.time * 4) * 0.06);
      ctx.fillStyle = flash ? '#ffffff' : '#ffe03d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-13, 6);
      ctx.lineTo(-15, -7);
      ctx.lineTo(-6, -1);
      ctx.lineTo(0, -11);
      ctx.lineTo(6, -1);
      ctx.lineTo(15, -7);
      ctx.lineTo(13, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#ff2e63';
        ctx.beginPath();
        ctx.arc(0, 1, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();
    } else if (e.kind === 'lab_slime' || e.kind === 'mini_slime') {
      ctx.beginPath();
      ctx.ellipse(w, 2, e.radius * 1.05, e.radius * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = def.accentColor;
        ctx.beginPath();
        ctx.arc(-e.radius * 0.35, -e.radius * 0.28, e.radius * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
      this.drawMonsterEyes(ctx, e.radius * 0.34, -2, e.radius * 0.24, e.facing);
    } else if (e.kind === 'acid_spitter') {
      // Lizard-blob with puffing orange throat sac!
      ctx.fillStyle = flash ? '#ffffff' : '#ff7e29';
      ctx.beginPath();
      ctx.arc(0, 5, e.telegraphTimer > 0 ? 11 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(w, -2, e.radius, e.radius * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawMonsterEyes(ctx, 5, -5, 3.6, e.facing);
    } else if (e.kind === 'beaker_lobber') {
      // Lab mutant holding an orange flask!
      ctx.beginPath();
      ctx.roundRect(-11, -11, 22, 22, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff7e29';
      ctx.beginPath();
      ctx.arc(12, -3, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawMonsterEyes(ctx, 4.5, -3, 3.4, e.facing);
    } else if (e.kind === 'slime_hive') {
      // Bubbling tall lab vat tank!
      ctx.beginPath();
      ctx.roundRect(-15, -18, 30, 34, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b7ff4a';
      ctx.beginPath();
      ctx.arc(-5, -5 + Math.sin(game.time * 5) * 3, 4, 0, Math.PI * 2);
      ctx.arc(6, 4 + Math.cos(game.time * 6) * 3, 3.2, 0, Math.PI * 2);
      ctx.fill();
      this.drawMonsterEyes(ctx, 5.5, -7, 3.5, e.facing);
    } else if (e.kind === 'head_crab') {
      // 6 twitching spider legs!
      const tw = Math.sin(game.time * 24 + e.animSeed) * 3;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      for (const side of [-1, 1]) {
        for (const ly of [-4, 1, 6]) {
          ctx.beginPath();
          ctx.moveTo(side * 7, ly);
          ctx.lineTo(side * 15, ly + 4 + side * tw * 0.4);
          ctx.stroke();
        }
      }
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(w, 0, e.radius, e.radius * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawMonsterEyes(ctx, 4, -2, 3.1, e.facing);
    } else if (e.kind === 'flesh_turret') {
      // Stationary flesh pedestal + giant cyclops eye!
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = flash ? '#ffffff' : '#fffbe8';
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#ef3f51';
        ctx.beginPath();
        ctx.arc(Math.cos(e.facing) * 2.5, Math.sin(e.facing) * 2.5, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.kind === 'flesh_charger') {
      // Horned bull-mutant charger!
      ctx.fillStyle = '#f6f3e3';
      ctx.beginPath();
      ctx.moveTo(-8, -8); ctx.lineTo(-15, -16); ctx.lineTo(-3, -11);
      ctx.moveTo(8, -8); ctx.lineTo(15, -16); ctx.lineTo(3, -11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(-13, -11, 26, 22, 8);
      ctx.fill();
      ctx.stroke();
      this.drawMonsterEyes(ctx, 5, -2, 3.4, e.facing);
    } else if (e.kind === 'file_drone' || e.kind === 'bureaucrat_bug' || e.kind === 'synapse_leech') {
      ctx.fillStyle = 'rgba(220, 245, 255, 0.72)';
      const flap = Math.sin(game.time * 28 + e.animSeed) * 5;
      ctx.beginPath();
      ctx.ellipse(-e.radius, -4 + flap * 0.4, 8, 4, -0.3, 0, Math.PI * 2);
      ctx.ellipse(e.radius, -4 - flap * 0.4, 8, 4, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill;
      if (e.kind === 'file_drone') {
        ctx.beginPath();
        ctx.roundRect(-11, -11, 22, 22, 4);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(w, 0, e.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      this.drawMonsterEyes(ctx, 4.5, -2, 3.4, e.facing);
    } else if (e.kind === 'shield_guard' || e.kind === 'shredder_bot') {
      ctx.beginPath();
      ctx.roundRect(-e.radius, -e.radius, e.radius * 2, e.radius * 2, 6);
      ctx.fill();
      ctx.stroke();
      this.drawMonsterEyes(ctx, 4.5, -3, 3.4, e.facing);
      if (e.kind === 'shield_guard') {
        const sa = e.shieldAngle ?? 0;
        const open = (e.shieldOpenTimer ?? 0) > 0;
        ctx.strokeStyle = open ? 'rgba(244, 204, 62, 0.4)' : '#3ad7f2';
        ctx.lineWidth = open ? 2.5 : 5.5;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 5, sa - 0.85, sa + 0.85);
        ctx.stroke();
      }
    } else if (e.kind === 'boom_blob') {
      ctx.fillStyle = e.dyingFuse !== undefined && Math.floor(game.time * 24) % 2 === 0 ? '#ffe052' : fill;
      ctx.beginPath();
      ctx.arc(w, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawMonsterEyes(ctx, 4, -2, 3.4, e.facing);
      ctx.strokeStyle = '#ffe052';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -e.radius);
      ctx.lineTo(5, -e.radius - 7);
      ctx.stroke();
    } else if (e.kind === 'clone_vex') {
      // Evil Clone Vex with spiky hair!
      ctx.fillStyle = '#8ad8eb';
      ctx.beginPath();
      ctx.moveTo(-10, -6); ctx.lineTo(-14, -18); ctx.lineTo(-4, -12); ctx.lineTo(0, -20);
      ctx.lineTo(5, -12); ctx.lineTo(14, -18); ctx.lineTo(10, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(w, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawMonsterEyes(ctx, 4.5, -2, 3.6, e.facing);
    } else {
      // Spore Puff / Tentacle Worm
      ctx.beginPath();
      ctx.arc(w, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawMonsterEyes(ctx, e.radius * 0.34, -2, Math.max(3, e.radius * 0.28), e.facing);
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

    // Auto-Aim Lock-On Brackets
    if (game.lockedTargetId === e.id) {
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
      ctx.strokeStyle = game.manualFocusId === e.id ? '#ffe052' : '#b7ff4a';
      ctx.lineWidth = 2;
      drawB();
      ctx.restore();
    }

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
    for (const pr of game.projectiles) {
      ctx.save();

      // Floor Shadow beneath Z-height tear / lobbed beaker (Agent 6 Upgrade)!
      if (!pr.isRing) {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.ellipse(pr.x, pr.y + 3, pr.radius * 0.85, pr.radius * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const py = pr.y - pr.z;

      if (pr.isRing && pr.ringRadius) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = pr.isBeamRing ? 9 : 7;
        ctx.beginPath();
        ctx.arc(pr.x, py, pr.ringRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = pr.isBeamRing ? 5.5 : 4;
        ctx.stroke();
        ctx.strokeStyle = pr.coreColor;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else {
        if (pr.spectral) ctx.globalAlpha = 0.78;
        // Comet trail for player shots
        if (pr.fromPlayer) {
          const ang = Math.atan2(pr.vy, pr.vx);
          ctx.fillStyle = pr.color;
          ctx.globalAlpha *= 0.45;
          ctx.beginPath();
          ctx.arc(pr.x - Math.cos(ang) * pr.radius * 1.2, py - Math.sin(ang) * pr.radius * 1.2, pr.radius * 0.62, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = pr.spectral ? 0.78 : 1;
        }

        ctx.fillStyle = pr.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = pr.fromPlayer ? 2.2 : 2.6;
        ctx.beginPath();
        ctx.arc(pr.x, py, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Extra bright core on enemy bullets for unmistakable mobile readability!
        ctx.fillStyle = pr.coreColor;
        ctx.beginPath();
        ctx.arc(pr.x - pr.radius * 0.2, py - pr.radius * 0.2, pr.radius * (pr.fromPlayer ? 0.42 : 0.52), 0, Math.PI * 2);
        ctx.fill();

        // Homing halo ring
        if (pr.homing && pr.fromPlayer) {
          ctx.strokeStyle = 'rgba(215, 255, 120, 0.7)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(pr.x, py, pr.radius + 2.5, 0, Math.PI * 2);
          ctx.stroke();
        }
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
      const alpha = Math.max(0, Math.min(0.68, (pd.ttl / Math.max(0.01, pd.maxTtl)) * 0.85));
      const rx = Math.max(2, pd.radius);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pd.color;
      ctx.beginPath();
      ctx.ellipse(pd.x, pd.y, rx, rx * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pd.fromPlayer ? '#1a5c14' : '#7a1919';
      ctx.lineWidth = 2;
      ctx.stroke();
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

  private drawSpeechBubbles(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    for (const sb of game.speechBubbles) {
      const a = Math.max(0, Math.min(1, (sb.ttl / Math.max(0.01, sb.maxTtl)) * 2.2));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = '700 10px "Fredoka", sans-serif';
      const w = Math.max(70, ctx.measureText(sb.text).width + 18);
      const bx = Math.max(46 + w * 0.5, Math.min(ROOM_WIDTH - 46 - w * 0.5, sb.x));
      const by = Math.max(54, sb.y);
      ctx.fillStyle = '#f6f3e3';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(bx - w * 0.5, by - 22, w, 20, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.fillText(sb.text, bx, by - 9);
      ctx.restore();
    }
  }

  private drawAtmosphereOverlays(ctx: CanvasRenderingContext2D, game: GameEngine): void {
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
      const strobe = 0.14 + Math.abs(Math.sin(game.time * 14)) * 0.16;
      ctx.strokeStyle = isOver ? `rgba(255, 71, 209, ${strobe})` : `rgba(255, 46, 99, ${strobe})`;
      ctx.lineWidth = 14;
      ctx.strokeRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.restore();
    }

    // Low-HP Heartbeat Red Vignette Pulse (Agent 8)!
    if (game.player.redHearts + game.player.shieldHearts <= 2 && game.dyingPlayerTimer <= 0) {
      const pulse = 0.14 + Math.abs(Math.sin(game.time * 4.5)) * 0.22;
      ctx.strokeStyle = `rgba(239, 63, 81, ${pulse})`;
      ctx.lineWidth = 26;
      ctx.strokeRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
    }

    // Damage / Shield Edge Flash
    if (game.edgeFlashTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (game.edgeFlashTimer / 0.28) * 0.55));
      ctx.strokeStyle = game.edgeFlashColor;
      ctx.lineWidth = 28;
      ctx.strokeRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.restore();
    }

    // Boss Death / Transformation White Flash
    if (game.whiteFlashTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (game.whiteFlashTimer / 0.24) * 0.65));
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
      const p = Math.max(0, Math.min(1, 1 - game.portalWarpTimer / 0.52));
      ctx.save();
      ctx.globalAlpha = Math.min(0.95, p * 1.15);
      ctx.fillStyle = '#1b8a23';
      ctx.beginPath();
      ctx.arc(game.player.x, game.player.y, Math.max(1, p * 420), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
