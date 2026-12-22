import { CHARACTERS } from '../content/characters';
import { DIMENSION_THEMES, ENEMY_DEFS } from '../content/enemies';
import { ACTIVE_BY_ID, CHIP_BY_ID, PASSIVE_BY_ID } from '../content/items';
import type { GameEngine } from './game';
import {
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
    ctx.fillStyle = '#0d1214';
    ctx.fillRect(0, 0, cw, ch);

    if (!game.floor || !game.player) {
      ctx.restore();
      return;
    }

    // Fit 440x440 square room crisply inside arena frame
    const scale = Math.min(cw / ROOM_WIDTH, ch / ROOM_HEIGHT);
    const ox = (cw - ROOM_WIDTH * scale) * 0.5;
    const oy = (ch - ROOM_HEIGHT * scale) * 0.5;

    let sx = 0;
    let sy = 0;
    if (game.shakeTimer > 0) {
      const mag = game.shakeMag * Math.min(1, game.shakeTimer * 4);
      sx = (Math.random() - 0.5) * 2 * mag;
      sy = (Math.random() - 0.5) * 2 * mag;
    }

    ctx.translate(ox + sx * scale, oy + sy * scale);
    ctx.scale(scale, scale);

    // Clip to room bounds during camera slide transitions
    ctx.beginPath();
    ctx.rect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
    ctx.clip();

    if (game.transition) {
      const t = this.easeOutCubic(Math.min(1, game.transition.progress));
      const d = game.transition.dir;
      const moveX = d === 'E' ? -ROOM_WIDTH : d === 'W' ? ROOM_WIDTH : 0;
      const moveY = d === 'S' ? -ROOM_HEIGHT : d === 'N' ? ROOM_HEIGHT : 0;

      ctx.save();
      ctx.translate(moveX * t, moveY * t);
      this.drawRoomStatic(ctx, game, game.transition.prevRoom);
      ctx.restore();

      ctx.save();
      ctx.translate(moveX * (t - 1), moveY * (t - 1));
      this.drawRoomStatic(ctx, game, game.room);
      this.drawPlayer(ctx, game, game.player);
      ctx.restore();
    } else {
      this.drawRoomStatic(ctx, game, game.room);
      this.drawPuddles(ctx, game);
      this.drawBlackHoles(ctx, game);
      this.drawPortalExit(ctx, game, game.room);
      this.drawPedestals(ctx, game, game.room);
      this.drawPickups(ctx, game, game.room);
      this.drawBombs(ctx, game);
      this.drawMinions(ctx, game);
      this.drawEnemies(ctx, game, game.room);
      this.drawPlayer(ctx, game, game.player);
      this.drawOrbitalsAndDrones(ctx, game, game.player);
      this.drawBeams(ctx, game);
      this.drawProjectiles(ctx, game);
      this.drawParticles(ctx, game);
      this.drawFloatingTexts(ctx, game);

      if (game.stasisTimer > 0) {
        ctx.fillStyle = 'rgba(244, 204, 62, 0.12)';
        ctx.fillRect(TILE_SIZE, TILE_SIZE, ROOM_WIDTH - TILE_SIZE * 2, ROOM_HEIGHT - TILE_SIZE * 2);
      }
    }

    ctx.restore();
  }

  private easeOutCubic(t: number): number {
    return 1 - Math.pow(1 - t, 3);
  }

  private wob(seed: number, amp = 0.9): number {
    if (this.wobbleTick === 0) return 0;
    const x = Math.sin(seed * 12.9898 + this.wobbleTick * 78.233) * 43758.5453;
    return ((x - Math.floor(x)) - 0.5) * 2 * amp;
  }

  private drawRoomStatic(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    const theme = DIMENSION_THEMES[game.floor.dimension];
    const isPact = room.type === 'pact';
    const isSecret = room.type === 'secret';

    // Wall backdrop
    ctx.fillStyle = isPact ? '#24141c' : isSecret ? '#1e272b' : theme.wallFill;
    ctx.fillRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);

    // Wall bevel trim & cartoon lab rivets
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(4, 4, ROOM_WIDTH - 8, ROOM_HEIGHT - 8);

    ctx.fillStyle = isPact ? '#47212d' : theme.wallTrim;
    ctx.fillRect(TILE_SIZE - 6, TILE_SIZE - 6, ROOM_WIDTH - (TILE_SIZE - 6) * 2, ROOM_HEIGHT - (TILE_SIZE - 6) * 2);
    ctx.strokeRect(TILE_SIZE - 6, TILE_SIZE - 6, ROOM_WIDTH - (TILE_SIZE - 6) * 2, ROOM_HEIGHT - (TILE_SIZE - 6) * 2);

    // Corner cartoon screws on walls
    const rivets: Array<[number, number]> = [
      [18, 18], [ROOM_WIDTH - 18, 18], [18, ROOM_HEIGHT - 18], [ROOM_WIDTH - 18, ROOM_HEIGHT - 18],
      [120, 18], [ROOM_WIDTH - 120, 18], [120, ROOM_HEIGHT - 18], [ROOM_WIDTH - 120, ROOM_HEIGHT - 18],
    ];
    for (const [rx, ry] of rivets) {
      ctx.fillStyle = '#4c5f66';
      ctx.beginPath();
      ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // Interior checkerboard cartoon tiles
    for (let r = 1; r < ROOM_ROWS - 1; r++) {
      for (let c = 1; c < ROOM_COLS - 1; c++) {
        const x = c * TILE_SIZE;
        const y = r * TILE_SIZE;
        const alt = (r + c) % 2 === 0;
        ctx.fillStyle = isPact
          ? alt ? '#361b26' : '#2e1620'
          : isSecret
            ? alt ? '#2e3c42' : '#28353b'
            : alt
              ? theme.floorTileA
              : theme.floorTileB;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        ctx.strokeStyle = 'rgba(12, 16, 18, 0.22)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);

        // Subtle organic veins in Dimension 2 or lab grates in Dimension 1
        if ((room.decorSeed + r * 7 + c * 13) % 11 === 0) {
          if (game.floor.dimension === 2) {
            ctx.strokeStyle = 'rgba(166, 46, 78, 0.32)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x + 6, y + 10);
            ctx.quadraticCurveTo(x + 20, y + 24, x + 34, y + 16);
            ctx.stroke();
          } else if (game.floor.dimension === 3) {
            ctx.fillStyle = 'rgba(244, 204, 62, 0.14)';
            ctx.fillRect(x + 4, y + 32, TILE_SIZE - 8, 4);
          } else {
            ctx.fillStyle = 'rgba(70, 232, 58, 0.12)';
            ctx.beginPath();
            ctx.arc(x + 20, y + 20, 6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Start room floor chalk markings (authentic Binding of Isaac intro floor!)
    if (room.type === 'start') {
      this.drawStartRoomChalk(ctx, game);
    } else if (room.type === 'shop') {
      this.drawShopKeeper(ctx, game, room);
    } else if (room.type === 'pact') {
      this.drawPactBroker(ctx, game);
    } else if (room.type === 'glitch') {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 126, 41, 0.28)';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(TILE_SIZE + 14, TILE_SIZE + 14, ROOM_WIDTH - TILE_SIZE * 2 - 28, ROOM_HEIGHT - TILE_SIZE * 2 - 28);
      ctx.restore();
    }

    // Interior solid/hazard tiles
    for (let r = 1; r < ROOM_ROWS - 1; r++) {
      for (let c = 1; c < ROOM_COLS - 1; c++) {
        const t = room.tiles[r][c];
        if (t === 'floor') continue;
        this.drawTile(ctx, game, t, c * TILE_SIZE, r * TILE_SIZE, c * 17 + r * 31);
      }
    }

    // Doors (and subtle cracks for hidden secret rooms)
    this.drawDoors(ctx, game, room);
  }

  private drawStartRoomChalk(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    ctx.save();
    ctx.fillStyle = 'rgba(246, 243, 227, 0.26)';
    ctx.strokeStyle = 'rgba(246, 243, 227, 0.26)';
    ctx.textAlign = 'center';
    ctx.font = '700 11px "Chakra Petch", monospace';
    ctx.fillText(`DIMENSION ${game.floor.code} · ${game.floor.name.toUpperCase()}`, ROOM_WIDTH * 0.5, 84);
    ctx.font = '700 10px "Chakra Petch", monospace';
    ctx.fillText('LINKS: LAUFEN & AUSWEICHEN   ·   AUTO-FEUER AKTIV', ROOM_WIDTH * 0.5, 344);
    ctx.fillText('🌀 BLINK = DASH   ·   💣 BOMBE = FELSEN & GEHEIMWÄNDE', ROOM_WIDTH * 0.5, 364);
    ctx.fillText(`SEED: ${game.seedText}`, ROOM_WIDTH * 0.5, 384);
    ctx.restore();
  }

  private drawShopKeeper(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    const cx = ROOM_WIDTH * 0.5;
    const cy = 2.6 * TILE_SIZE;
    // Blorg the 3-eyed smuggler alien behind counter
    ctx.save();
    const bob = Math.sin(game.time * 3) * 2;
    ctx.fillStyle = '#57b887';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy + bob, 20, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3 Cartoon eyes
    for (const ex of [-9, 0, 9]) {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(cx + ex, cy - 4 + bob, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.fillRect(cx + ex - 1.5, cy - 5.5 + bob, 3, 3);
    }
    // Smug grin
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy + 5 + bob, 7, 0.1, Math.PI - 0.1);
    ctx.stroke();

    // Shop sign
    ctx.fillStyle = '#151f22';
    ctx.fillRect(cx - 56, cy - 36, 112, 16);
    ctx.strokeRect(cx - 56, cy - 36, 112, 16);
    ctx.fillStyle = '#f4cc3e';
    ctx.font = '700 9px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BLORGS SCHMUGGEL', cx, cy - 25);

    // Reroll machine at (8.4, 3.2)
    if (room.hasRerollMachine) {
      const mx = 8.4 * TILE_SIZE;
      const my = 3.2 * TILE_SIZE;
      ctx.fillStyle = room.rerollBroken ? '#464d4f' : '#d64550';
      ctx.lineWidth = 2.6;
      ctx.fillRect(mx - 15, my - 17, 30, 34);
      ctx.strokeRect(mx - 15, my - 17, 30, 34);
      ctx.fillStyle = room.rerollBroken ? '#262b2c' : '#ffe36e';
      ctx.fillRect(mx - 10, my - 11, 20, 12);
      ctx.strokeRect(mx - 10, my - 11, 20, 12);
      ctx.fillStyle = INK;
      ctx.font = '700 9px "Chakra Petch", monospace';
      ctx.fillText(room.rerollBroken ? 'KAPUTT' : 'REROLL', mx, my - 2);
      if (!room.rerollBroken) {
        ctx.fillStyle = '#f4cc3e';
        ctx.fillText(`${room.rerollCost ?? 5}◉`, mx, my + 12);
      }
    }
    ctx.restore();
  }

  private drawPactBroker(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    const cx = ROOM_WIDTH * 0.5;
    const cy = 2.7 * TILE_SIZE + Math.sin(game.time * 2.6) * 3;
    ctx.save();
    ctx.fillStyle = '#1a0c14';
    ctx.strokeStyle = '#ef3f51';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 24);
    ctx.lineTo(cx + 22, cy + 20);
    ctx.lineTo(cx - 22, cy + 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing broker eyes
    ctx.fillStyle = '#46e83a';
    ctx.beginPath();
    ctx.arc(cx - 6, cy - 3, 4, 0, Math.PI * 2);
    ctx.arc(cx + 6, cy - 3, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff6b7a';
    ctx.font = '700 10px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('KOSMISCHER BROKER · ZAHLE MIT ❤', cx, cy + 36);
    ctx.restore();
  }

  private drawTile(
    ctx: CanvasRenderingContext2D,
    game: GameEngine,
    tile: string,
    x: number,
    y: number,
    seed: number
  ): void {
    const theme = DIMENSION_THEMES[game.floor.dimension];
    const w = this.wob(seed, 0.7);
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;

    if (tile === 'rock' || tile === 'tinted_rock') {
      const tinted = tile === 'tinted_rock';
      const xray = game.player.synergy.xray;
      ctx.fillStyle = tinted ? (xray ? '#47d9ff' : '#58788a') : theme.rockFill;
      ctx.beginPath();
      ctx.roundRect(x + 3 + w, y + 3, TILE_SIZE - 6, TILE_SIZE - 6, 8);
      ctx.fill();
      ctx.stroke();

      // Highlight facet
      ctx.fillStyle = tinted ? '#8ce9ff' : theme.rockHighlight;
      ctx.beginPath();
      ctx.roundRect(x + 7 + w, y + 6, TILE_SIZE - 18, 9, 4);
      ctx.fill();

      // Subtle X crack on tinted rock (Isaac classic!)
      if (tinted) {
        ctx.strokeStyle = xray ? '#ffffff' : 'rgba(12,16,18,0.62)';
        ctx.lineWidth = xray ? 2.4 : 1.7;
        ctx.beginPath();
        ctx.moveTo(x + 15, y + 17);
        ctx.lineTo(x + 25, y + 27);
        ctx.moveTo(x + 25, y + 17);
        ctx.lineTo(x + 15, y + 27);
        ctx.stroke();
      }
    } else if (tile === 'barrel') {
      ctx.fillStyle = '#d96926';
      ctx.beginPath();
      ctx.roundRect(x + 6, y + 4, TILE_SIZE - 12, TILE_SIZE - 8, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8ef026';
      ctx.fillRect(x + 8, y + 15, TILE_SIZE - 16, 10);
      ctx.strokeRect(x + 8, y + 15, TILE_SIZE - 16, 10);
      ctx.fillStyle = INK;
      ctx.font = '700 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('☢', x + TILE_SIZE * 0.5, y + 23.5);
    } else if (tile === 'pit') {
      ctx.fillStyle = theme.pitFill;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, TILE_SIZE - 4, TILE_SIZE - 4, 6);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 6, y + 6, TILE_SIZE - 12, TILE_SIZE - 12);
    } else if (tile === 'spikes') {
      ctx.fillStyle = '#2a3336';
      ctx.fillRect(x + 4, y + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      ctx.fillStyle = '#c9d7db';
      const pts: Array<[number, number]> = [
        [x + 12, y + 12], [x + 28, y + 12], [x + 12, y + 28], [x + 28, y + 28], [x + 20, y + 20],
      ];
      for (const [px, py] of pts) {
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
      ctx.fillStyle = 'rgba(116, 232, 46, 0.55)';
      ctx.beginPath();
      ctx.ellipse(x + 20, y + 20, 16 + w, 13 - w, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#1b5e18';
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawDoors(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    const dirs: Dir[] = ['N', 'S', 'W', 'E'];
    for (const dir of dirs) {
      const door = room.doors[dir];
      if (!door) continue;

      ctx.save();
      let cx = ROOM_WIDTH * 0.5;
      let cy = TILE_SIZE * 0.5;
      let rot = 0;
      if (dir === 'S') {
        cy = ROOM_HEIGHT - TILE_SIZE * 0.5;
        rot = Math.PI;
      } else if (dir === 'W') {
        cx = TILE_SIZE * 0.5;
        cy = ROOM_HEIGHT * 0.5;
        rot = -Math.PI * 0.5;
      } else if (dir === 'E') {
        cx = ROOM_WIDTH - TILE_SIZE * 0.5;
        cy = ROOM_HEIGHT * 0.5;
        rot = Math.PI * 0.5;
      }

      ctx.translate(cx, cy);
      ctx.rotate(rot);

      if (door.hidden) {
        // Subtle wall crack (or glowing green hint with X-Ray Specs!)
        ctx.strokeStyle = game.player.synergy.xray ? '#46e83a' : 'rgba(12, 16, 18, 0.55)';
        ctx.lineWidth = game.player.synergy.xray ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(-8, 12);
        ctx.lineTo(-2, 4);
        ctx.lineTo(5, 9);
        ctx.lineTo(9, 1);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      // Frame color by target room type
      let frameColor = '#5e757a';
      if (door.targetType === 'treasure') frameColor = '#f4cc3e';
      else if (door.targetType === 'shop') frameColor = '#3ad7f2';
      else if (door.targetType === 'boss') frameColor = '#ef3f51';
      else if (door.targetType === 'glitch') frameColor = '#ff7e29';
      else if (door.targetType === 'pact') frameColor = '#d62849';
      else if (door.targetType === 'secret') frameColor = '#8aa3a8';

      ctx.fillStyle = frameColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-24, -17, 48, 34, [10, 10, 4, 4]);
      ctx.fill();
      ctx.stroke();

      // Door opening vs locked blast shield
      if (door.open) {
        ctx.fillStyle = door.targetType === 'pact' ? '#1c050d' : '#090e10';
        ctx.beginPath();
        ctx.roundRect(-16, -10, 32, 26, [8, 8, 2, 2]);
        ctx.fill();
        ctx.stroke();
        // Subtle invite glow
        ctx.fillStyle =
          door.targetType === 'boss'
            ? 'rgba(239, 63, 81, 0.35)'
            : door.targetType === 'pact'
              ? 'rgba(70, 232, 58, 0.4)'
              : 'rgba(70, 232, 58, 0.22)';
        ctx.fillRect(-13, 6, 26, 8);
      } else {
        ctx.fillStyle = '#2d3b40';
        ctx.beginPath();
        ctx.roundRect(-16, -10, 32, 26, [6, 6, 2, 2]);
        ctx.fill();
        ctx.stroke();
        // Bars or padlock
        ctx.fillStyle = door.locked ? '#3ad7f2' : '#ff5e5e';
        ctx.font = '700 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(door.locked ? '⚡' : '✕', 0, 7);
      }

      // Boss skull badge
      if (door.targetType === 'boss') {
        ctx.fillStyle = '#fff';
        ctx.font = '700 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('💀', 0, -5);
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
    // Outer Rick & Morty swirling green portal!
    ctx.fillStyle = '#1b8a23';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26 + Math.sin(t * 5) * 1.5, 29 + Math.cos(t * 4) * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.rotate(t * 2.4);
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

  private drawPedestals(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    for (const ped of room.pedestals) {
      this.drawSinglePedestal(ctx, game, ped);
    }
  }

  private drawSinglePedestal(ctx: CanvasRenderingContext2D, game: GameEngine, ped: PedestalEntity): void {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    // Pedestal stone base
    ctx.fillStyle = '#495a61';
    ctx.beginPath();
    ctx.roundRect(ped.x - 16, ped.y + 2, 32, 16, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6f878f';
    ctx.fillRect(ped.x - 18, ped.y - 2, 36, 7);
    ctx.strokeRect(ped.x - 18, ped.y - 2, 36, 7);

    if (!ped.taken) {
      const bob = Math.sin(game.time * 4.5 + ped.id) * 4;
      const itemDef =
        ped.itemKind === 'passive' ? PASSIVE_BY_ID[ped.itemId] : ACTIVE_BY_ID[ped.itemId];
      const color = itemDef?.color ?? '#46e83a';
      const icon = itemDef?.icon ?? '★';

      // Glow aura
      ctx.fillStyle = 'rgba(70, 232, 58, 0.22)';
      ctx.beginPath();
      ctx.arc(ped.x, ped.y - 16 + bob, 16, 0, Math.PI * 2);
      ctx.fill();

      // Item bubble
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(ped.x, ped.y - 16 + bob, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(icon, ped.x, ped.y - 15 + bob);

      // Price tag if shop or pact
      ctx.textBaseline = 'alphabetic';
      ctx.font = '700 10px "Chakra Petch", monospace';
      if (ped.priceCoins) {
        const txt = game.player.shopVoucherActive ? 'GRATIS!' : `${ped.priceCoins}◉`;
        ctx.fillStyle = '#f4cc3e';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.strokeText(txt, ped.x, ped.y + 30);
        ctx.fillText(txt, ped.x, ped.y + 30);
      } else if (ped.priceHearts) {
        const txt = `${ped.priceHearts} ❤`;
        ctx.fillStyle = '#ff596b';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.strokeText(txt, ped.x, ped.y + 30);
        ctx.fillText(txt, ped.x, ped.y + 30);
      }

      // Show item name when player approaches!
      if (Math.hypot(game.player.x - ped.x, game.player.y - ped.y) < 95 && itemDef) {
        ctx.fillStyle = '#f6f3e3';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.font = '700 10px "Chakra Petch", monospace';
        ctx.strokeText(itemDef.name, ped.x, ped.y - 34 + bob);
        ctx.fillText(itemDef.name, ped.x, ped.y - 34 + bob);
      }
    }
    ctx.restore();
  }

  private drawPickups(ctx: CanvasRenderingContext2D, game: GameEngine, room: RoomData): void {
    for (const pk of room.pickups) {
      this.drawSinglePickup(ctx, game, pk);
    }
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
      ctx.fillStyle = pk.kind === 'shield_heart' ? '#3ad7f2' : '#ef3f51';
      ctx.beginPath();
      ctx.arc(pk.x - 4, pk.y - 2 + bob, 5, 0, Math.PI * 2);
      ctx.arc(pk.x + 4, pk.y - 2 + bob, 5, 0, Math.PI * 2);
      ctx.lineTo(pk.x, pk.y + 8 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (pk.kind === 'heart_half') {
        ctx.fillStyle = '#253136';
        ctx.fillRect(pk.x, pk.y - 7 + bob, 9, 15);
      }
    } else if (pk.kind === 'bomb') {
      ctx.fillStyle = '#2d373b';
      ctx.beginPath();
      ctx.arc(pk.x, pk.y + 2 + bob, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#46e83a';
      ctx.beginPath();
      ctx.arc(pk.x + 2, pk.y - 7 + bob, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (pk.kind === 'key') {
      ctx.fillStyle = '#3ad7f2';
      ctx.beginPath();
      ctx.roundRect(pk.x - 5, pk.y - 8 + bob, 10, 16, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f4cc3e';
      ctx.fillRect(pk.x - 2, pk.y - 4 + bob, 4, 8);
    } else if (pk.kind === 'chip') {
      const cdef = pk.chipId ? CHIP_BY_ID[pk.chipId] : null;
      ctx.fillStyle = cdef?.color ?? '#f4cc3e';
      ctx.beginPath();
      ctx.roundRect(pk.x - 9, pk.y - 9 + bob, 18, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cdef?.icon ?? '💉', pk.x, pk.y + bob);
      ctx.textBaseline = 'alphabetic';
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
      const txt = game.player.shopVoucherActive ? 'GRATIS' : `${pk.price}◉`;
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

  private drawPlayer(ctx: CanvasRenderingContext2D, game: GameEngine, p: PlayerState): void {
    // Blink flicker during invulnerability
    if (p.invulnTimer > 0 && Math.floor(game.time * 18) % 2 === 0 && p.blinkActiveTimer <= 0) {
      return;
    }

    const cdef = CHARACTERS[p.charId];
    const moving = Math.hypot(p.vx, p.vy) > 15;
    const walkBob = moving ? Math.sin(p.animTime * 16) * 2.2 : Math.sin(p.animTime * 3.5) * 0.8;
    const hoverOff = p.synergy.flying ? -5 + Math.sin(p.animTime * 6) * 2 : 0;
    const scaleMod = p.synergy.shrinkHitbox ? 0.82 : 1;
    const w = this.wob(7, 0.55);

    ctx.save();
    ctx.translate(p.x, p.y);

    // Shadow on floor
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 11 * scaleMod, 5 * scaleMod, 0, 0, Math.PI * 2);
    ctx.fill();

    // Acid Aura Mutation
    if (p.mutations.includes('acid_aura')) {
      ctx.strokeStyle = 'rgba(136, 240, 38, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 4, 17 + Math.sin(game.time * 8) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Flask Buff Aura
    if (p.flaskBuffTimer > 0) {
      ctx.fillStyle = 'rgba(70, 232, 58, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(0, walkBob + hoverOff);
    ctx.scale(scaleMod, scaleMod);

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

    // Hover Boots jet flame
    if (p.mutations.includes('hover_boots')) {
      ctx.fillStyle = '#3ad7f2';
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(-3, 21 + Math.random() * 4);
      ctx.lineTo(0, 12);
      ctx.moveTo(2, 12);
      ctx.lineTo(5, 21 + Math.random() * 4);
      ctx.lineTo(8, 12);
      ctx.fill();
    }

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;

    if (p.charId === 'gurkvex') {
      // Iconic cartoon pickle silhouette!
      ctx.fillStyle = '#5ec93c';
      ctx.beginPath();
      ctx.roundRect(-9 + w, -15, 18, 29, 9);
      ctx.fill();
      ctx.stroke();
      // Pickle bumps
      ctx.fillStyle = '#3c8f24';
      ctx.beginPath();
      ctx.arc(-5, -8, 2, 0, Math.PI * 2);
      ctx.arc(6, 5, 2.2, 0, Math.PI * 2);
      ctx.arc(-4, 8, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Coat / Torso
      ctx.fillStyle = cdef.coatColor;
      ctx.beginPath();
      ctx.roundRect(-9, 1, 18, 12, 4);
      ctx.fill();
      ctx.stroke();

      // Thorns Mutation spikes on coat
      if (p.mutations.includes('thorns')) {
        ctx.fillStyle = '#93de3c';
        ctx.beginPath();
        ctx.moveTo(-9, 5);
        ctx.lineTo(-15, 2);
        ctx.lineTo(-9, 9);
        ctx.moveTo(9, 5);
        ctx.lineTo(15, 2);
        ctx.lineTo(9, 9);
        ctx.fill();
        ctx.stroke();
      }

      // Spiky hair / Robot head
      if (p.charId === 'vex') {
        ctx.fillStyle = p.mutations.includes('slime_hair') ? '#7cff47' : cdef.hairColor;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = -Math.PI + (i / 7) * Math.PI;
          const rOut = i % 2 === 0 ? 17 : 13;
          const hx = Math.cos(ang) * rOut;
          const hy = -6 + Math.sin(ang) * rOut;
          if (i === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Head
      const headR = p.mutations.includes('big_head') ? 12.5 : 10.5;
      ctx.fillStyle = cdef.skinColor;
      ctx.beginPath();
      if (p.charId === 'drone09') {
        ctx.roundRect(-10 + w, -16, 20, 18, 5);
      } else {
        ctx.ellipse(w, -6, headR, headR * 1.05, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();

      if (p.charId === 'milo') {
        ctx.fillStyle = p.mutations.includes('slime_hair') ? '#7cff47' : cdef.hairColor;
        ctx.beginPath();
        ctx.arc(0, -10, 11, Math.PI * 1.05, Math.PI * 1.95);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Horns Mutation
    if (p.mutations.includes('horn_crown')) {
      ctx.fillStyle = '#ef3f51';
      ctx.beginPath();
      ctx.moveTo(-7, -14);
      ctx.lineTo(-13, -23);
      ctx.lineTo(-2, -16);
      ctx.moveTo(7, -14);
      ctx.lineTo(13, -23);
      ctx.lineTo(2, -16);
      ctx.fill();
      ctx.stroke();
    }

    // Eyes with iconic Rick & Morty squiggle star pupils!
    const lookX = p.facingX * 1.8;
    const lookY = p.facingY * 1.4;
    if (p.mutations.includes('visor') || p.charId === 'drone09') {
      ctx.fillStyle = '#3ad7f2';
      ctx.beginPath();
      ctx.roundRect(-8 + lookX * 0.5, -10 + lookY * 0.4, 16, 6.5, 3);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      for (const ex of [-4.2, 4.2]) {
        ctx.fillStyle = p.mutations.includes('xray_glasses') ? '#73ffba' : '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + lookX * 0.4, -7 + lookY * 0.3, 4.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.7;
        ctx.stroke();
        // Squiggle star pupil
        this.drawStarPupil(ctx, ex + lookX * 0.9, -7 + lookY * 0.8, 1.8);
      }
      // Vex's signature unibrow
      if (p.charId === 'vex') {
        ctx.strokeStyle = cdef.hairColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-8, -12.5);
        ctx.quadraticCurveTo(0, -10.5, 8, -12.5);
        ctx.stroke();
      }
    }

    // Third Eye Mutation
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

    // Vex's iconic green drool
    if (p.charId === 'vex') {
      ctx.fillStyle = '#8dff3d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(3.5, 0.2, 2.3, 3.2, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Spark Coil Mutation
    if (p.mutations.includes('spark_coil')) {
      ctx.strokeStyle = '#3ad7f2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, -16);
      ctx.lineTo(-7, -21);
      ctx.lineTo(0, -18);
      ctx.lineTo(8, -22);
      ctx.stroke();
    }

    // Beam Charge Orb in front of player
    if (p.weaponOverride === 'beam' && p.chargeRatio > 0.08) {
      const r = 3 + p.chargeRatio * 9;
      ctx.fillStyle = '#b8ff47';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.aimX * 15, -4 + p.aimY * 15, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Chainsaw Yo-Yo weapon override
    if (p.weaponOverride === 'saw') {
      ctx.save();
      ctx.strokeStyle = '#ff9c33';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.sawX, p.sawY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.translate(p.sawX, p.sawY);
      ctx.rotate(game.time * 16);
      ctx.fillStyle = '#ff7e29';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI * 2) / 16;
        const rad = i % 2 === 0 ? 17 : 11;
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
    // Orbitals (Clone Heads)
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

    // Mr. Fix Helper Drones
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
    for (const e of room.enemies) {
      this.drawSingleEnemy(ctx, game, e);
    }
  }

  private drawSingleEnemy(ctx: CanvasRenderingContext2D, game: GameEngine, e: EnemyEntity): void {
    const def = ENEMY_DEFS[e.kind];

    // Telegraph markers on floor BEFORE attack
    if (e.telegraphTimer > 0) {
      ctx.save();
      if ((e.telegraphType === 'jump' || e.telegraphType === 'burrow') && e.telegraphX !== undefined && e.telegraphY !== undefined) {
        ctx.strokeStyle = '#ff4757';
        ctx.fillStyle = 'rgba(255, 71, 87, 0.22)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(e.telegraphX, e.telegraphY, e.radius + 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (e.telegraphType === 'laser' && e.telegraphX !== undefined && e.telegraphY !== undefined) {
        const la = Math.atan2(e.telegraphY - e.y, e.telegraphX - e.x);
        ctx.strokeStyle = 'rgba(255, 61, 77, 0.78)';
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x + Math.cos(la) * 420, e.y + Math.sin(la) * 420);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    if (e.burrowed) return;

    const pulse = 1 + Math.sin(game.time * 7 + e.animSeed) * 0.06;
    const teleScale = e.telegraphTimer > 0 ? 1.15 : 1;
    const w = this.wob(e.id, 0.8);

    ctx.save();
    ctx.translate(e.x, e.y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.ellipse(0, e.radius * 0.85, e.radius * 0.9, e.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(pulse * teleScale, (2 - pulse) * teleScale);
    ctx.strokeStyle = INK;
    ctx.lineWidth = def.isBoss ? 3.2 : 2.5;

    const fill = e.hitFlash > 0 ? '#ffffff' : e.freezeTimer > 0 ? '#78ebff' : def.primaryColor;
    ctx.fillStyle = fill;

    if (e.kind === 'boss_cronenberg') {
      // Giant Cronenberg Pulsating Eye Boss + Tentacles
      for (let i = 0; i < 6; i++) {
        const a = game.time * 1.2 + (i * Math.PI * 2) / 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
        ctx.lineTo(Math.cos(a) * 38, Math.sin(a) * 38);
        ctx.strokeStyle = '#a33b56';
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(w, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3.2;
      ctx.stroke();
      // Giant central eyeball
      ctx.fillStyle = '#fffbe8';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef3f51';
      ctx.beginPath();
      ctx.arc(Math.cos(e.facing) * 4, Math.sin(e.facing) * 4, 8, 0, Math.PI * 2);
      ctx.fill();
      this.drawStarPupil(ctx, Math.cos(e.facing) * 4, Math.sin(e.facing) * 4, 3.6);
    } else if (e.kind === 'boss_bureaucrat') {
      // Bureaucratic Hover-Mech Boss with Portal Crown
      ctx.fillStyle = '#2d4547';
      ctx.beginPath();
      ctx.roundRect(-28, -22, 56, 44, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(0, -4, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Angry red visor + crown
      ctx.fillStyle = '#ff4757';
      ctx.fillRect(-13, -9, 26, 7);
      ctx.strokeRect(-13, -9, 26, 7);
      ctx.fillStyle = '#f4cc3e';
      ctx.beginPath();
      ctx.moveTo(-14, -22);
      ctx.lineTo(-8, -32);
      ctx.lineTo(0, -24);
      ctx.lineTo(8, -32);
      ctx.lineTo(14, -22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'boss_glibber' || e.kind === 'boss_glibber_half' || e.kind === 'lab_slime' || e.kind === 'mini_slime') {
      // Cartoon Slime Blob with goofy star eyes!
      ctx.beginPath();
      ctx.ellipse(w, 2, e.radius * 1.05, e.radius * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Inner bubble highlight
      ctx.fillStyle = def.accentColor;
      ctx.beginPath();
      ctx.arc(-e.radius * 0.35, -e.radius * 0.28, e.radius * 0.25, 0, Math.PI * 2);
      ctx.fill();
      this.drawMonsterEyes(ctx, e.radius * 0.34, -2, e.radius * 0.24, e.facing);
    } else if (e.kind === 'file_drone' || e.kind === 'bureaucrat_bug') {
      // Winged / Hovering Tech Bug
      ctx.fillStyle = 'rgba(220, 245, 255, 0.65)';
      const flap = Math.sin(game.time * 28 + e.animSeed) * 5;
      ctx.beginPath();
      ctx.ellipse(-e.radius, -4 + flap * 0.4, 8, 4, -0.3, 0, Math.PI * 2);
      ctx.ellipse(e.radius, -4 - flap * 0.4, 8, 4, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(w, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawMonsterEyes(ctx, 4.5, -2, 3.6, e.facing);
    } else if (e.kind === 'shield_guard') {
      ctx.beginPath();
      ctx.roundRect(-e.radius, -e.radius, e.radius * 2, e.radius * 2, 7);
      ctx.fill();
      ctx.stroke();
      this.drawMonsterEyes(ctx, 4.5, -3, 3.4, e.facing);
      // Directional glowing shield arc!
      const sa = e.shieldAngle ?? 0;
      ctx.strokeStyle = '#3ad7f2';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 5, sa - 0.85, sa + 0.85);
      ctx.stroke();
    } else if (e.kind === 'boom_blob') {
      // Ticking explosive orange monster
      ctx.fillStyle = Math.floor(game.time * 12) % 2 === 0 && e.hp < e.maxHp ? '#ffe052' : fill;
      ctx.beginPath();
      ctx.arc(w, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawMonsterEyes(ctx, 4, -2, 3.4, e.facing);
      // Burning fuse on top
      ctx.strokeStyle = '#ffe052';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -e.radius);
      ctx.lineTo(4, -e.radius - 7);
      ctx.stroke();
    } else {
      // General mutant cartoon body (acid_spitter, head_crab, flesh_turret, tentacle_worm, clone_vex)
      ctx.beginPath();
      ctx.arc(w, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (e.kind === 'clone_vex') {
        // Spiky evil clone hair
        ctx.fillStyle = '#8ad8eb';
        ctx.beginPath();
        ctx.moveTo(-10, -8);
        ctx.lineTo(-14, -18);
        ctx.lineTo(-4, -13);
        ctx.lineTo(0, -20);
        ctx.lineTo(5, -13);
        ctx.lineTo(14, -18);
        ctx.lineTo(10, -8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      this.drawMonsterEyes(ctx, e.radius * 0.34, -2, Math.max(3, e.radius * 0.28), e.facing);
    }

    // Status indicators (poison / stun / telegraph exclamation)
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

    // Non-boss mini HP bar when damaged
    if (!def.isBoss && e.hp < e.maxHp) {
      const bw = 24;
      ctx.fillStyle = INK;
      ctx.fillRect(-bw * 0.5, e.radius + 4, bw, 5);
      ctx.fillStyle = '#ef3f51';
      ctx.fillRect(-bw * 0.5 + 1, e.radius + 5, (bw - 2) * Math.max(0, e.hp / e.maxHp), 3);
    }

    // Auto-Aim Lock-On Reticle around currently targeted enemy
    if (game.lockedTargetId === e.id) {
      const rr = e.radius + 7 + Math.sin(game.time * 10) * 1.5;
      const arm = 6;
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      const drawBrackets = () => {
        ctx.beginPath();
        // Top-left
        ctx.moveTo(-rr, -rr + arm); ctx.lineTo(-rr, -rr); ctx.lineTo(-rr + arm, -rr);
        // Top-right
        ctx.moveTo(rr - arm, -rr); ctx.lineTo(rr, -rr); ctx.lineTo(rr, -rr + arm);
        // Bottom-right
        ctx.moveTo(rr, rr - arm); ctx.lineTo(rr, rr); ctx.lineTo(rr - arm, rr);
        // Bottom-left
        ctx.moveTo(-rr + arm, rr); ctx.lineTo(-rr, rr); ctx.lineTo(-rr, rr - arm);
        ctx.stroke();
      };
      drawBrackets();
      ctx.strokeStyle = '#b7ff4a';
      ctx.lineWidth = 2;
      drawBrackets();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawMonsterEyes(
    ctx: CanvasRenderingContext2D,
    sep: number,
    y: number,
    r: number,
    facing: number
  ): void {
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
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r);
    ctx.lineTo(x - r, y + r);
    ctx.moveTo(x, y - r * 1.15);
    ctx.lineTo(x, y + r * 1.15);
    ctx.stroke();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    for (const pr of game.projectiles) {
      ctx.save();
      if (pr.isRing && pr.ringRadius) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.ringRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.strokeStyle = pr.coreColor;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        ctx.fillStyle = pr.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = pr.coreColor;
        ctx.beginPath();
        ctx.arc(pr.x - pr.radius * 0.25, pr.y - pr.radius * 0.25, pr.radius * 0.42, 0, Math.PI * 2);
        ctx.fill();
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
        if (b.midX !== undefined && b.midY !== undefined) {
          ctx.quadraticCurveTo(b.midX, b.midY, b.x2, b.y2);
        } else {
          ctx.lineTo(b.x2, b.y2);
        }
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
      const ratio = b.fuse / b.maxFuse;
      const blinkFast = Math.floor(game.time * (ratio < 0.35 ? 24 : 10)) % 2 === 0;
      const scale = 1 + (1 - ratio) * 0.25;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(scale, scale);
      ctx.fillStyle = blinkFast ? '#ff595e' : '#263236';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Glowing portal fuse
      ctx.fillStyle = '#9aff4d';
      ctx.beginPath();
      ctx.arc(3, -11, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawPuddles(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    for (const pd of game.puddles) {
      const alpha = Math.min(0.65, (pd.ttl / pd.maxTtl) * 0.8);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pd.color;
      ctx.beginPath();
      ctx.ellipse(pd.x, pd.y, pd.radius, pd.radius * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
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
      ctx.fillStyle = m.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.kind === 'meeseek' ? 9.5 : 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (m.kind === 'meeseek') {
        this.drawMonsterEyes(ctx, 3, -1, 2.4, 0);
      }
      ctx.restore();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    for (const pt of game.particles) {
      const a = Math.max(0, pt.ttl / pt.maxTtl);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + a * 0.6), 0, Math.PI * 2);
      ctx.fill();
      if (pt.outline) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    for (const ft of game.floatingTexts) {
      const a = Math.min(1, (ft.ttl / ft.maxTtl) * 1.6);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `700 ${Math.round(11 * ft.scale)}px "Bungee", "Chakra Petch", sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}
