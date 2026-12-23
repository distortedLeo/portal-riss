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

        // Dim 1: Bolted steel deck bevels & industrial lab seams!
        if (game.floor.dimension === 1 && !isPact && !isAllianz && !isSecret) {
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
            const pulse = Math.max(0, Math.min(1, 0.22 + Math.sin(game.time * 2.5 + r + c) * 0.08));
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
        } else if (game.floor.dimension === 1 && !isPact && !isAllianz && !isSecret && decorHash % 19 === 0) {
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
    ctx.arc(cx, cy, Math.max(4, 62 + Math.sin(game.time * 2.5) * 3), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawShopScene(ctx: CanvasRenderingContext2D, game: GameEngine): void {
    ctx.save();
    const neonPulse = 0.72 + Math.sin(game.time * 6.5) * 0.18;

    // Ambient Cyan Neon Sign Floor Wash radiating from Blorg's Shop!
    const bx = 2.8 * TILE_SIZE;
    const by = 2.75 * TILE_SIZE;
    const signGlow = ctx.createRadialGradient(bx, by + 6, 12, bx, by + 6, 125);
    signGlow.addColorStop(0, `rgba(58, 215, 242, ${Math.max(0, Math.min(1, 0.28 * neonPulse))})`);
    signGlow.addColorStop(1, 'rgba(58, 215, 242, 0)');
    ctx.fillStyle = signGlow;
    ctx.beginPath();
    ctx.arc(bx, by + 6, 125, 0, Math.PI * 2);
    ctx.fill();

    // Smuggler Rug under wares with cyan neon trim
    ctx.fillStyle = 'rgba(58, 215, 242, 0.16)';
    ctx.strokeStyle = 'rgba(58, 215, 242, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(2.3 * TILE_SIZE, 5.4 * TILE_SIZE, 6.7 * TILE_SIZE, 2.3 * TILE_SIZE, 10);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(244, 204, 62, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.roundRect(2.45 * TILE_SIZE, 5.55 * TILE_SIZE, 6.4 * TILE_SIZE, 2.0 * TILE_SIZE, 8);
    ctx.stroke();
    ctx.setLineDash([]);

    // Neon-Lit Contraband Crates in Upper-Right Shop Corner!
    const crateGlow = ctx.createRadialGradient(342, 84, 8, 342, 84, 68);
    crateGlow.addColorStop(0, `rgba(58, 215, 242, ${Math.max(0, Math.min(1, 0.26 * neonPulse))})`);
    crateGlow.addColorStop(1, 'rgba(58, 215, 242, 0)');
    ctx.fillStyle = crateGlow;
    ctx.beginPath();
    ctx.arc(342, 84, 68, 0, Math.PI * 2);
    ctx.fill();

    const drawContrabandCrate = (cx: number, cy: number, cw: number, ch: number, glowCol: string) => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.fillRect(cx + 3, cy + 5, cw, ch);
      ctx.fillStyle = '#2d4047';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cw, ch, 4);
      ctx.fill();
      ctx.stroke();
      // Glowing neon contraband seam slits
      ctx.fillStyle = glowCol;
      ctx.fillRect(cx + 5, cy + ch * 0.44, cw - 10, 4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx + 5, cy + ch * 0.44, cw - 10, 4);
      // Corner rivets
      ctx.fillStyle = '#738e96';
      ctx.fillRect(cx + 3, cy + 3, 4, 4);
      ctx.fillRect(cx + cw - 7, cy + 3, 4, 4);
    };
    drawContrabandCrate(304, 58, 38, 30, '#3ad7f2');
    drawContrabandCrate(346, 62, 34, 28, '#46e83a');
    drawContrabandCrate(324, 46, 32, 22, '#ff47d1');

    // Hanging Neon "SCHMUGGELWARE" Sign mounted cleanly on North Wall clear of Reroll Machine!
    ctx.fillStyle = '#0c1c24';
    ctx.strokeStyle = '#3ad7f2';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(246, 40, 74, 15, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8ef5ff';
    ctx.font = '700 7.2px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SCHMUGGELWARE', 283, 50.5);

    // Blorg cleanly positioned behind his Smuggler Counter on the UPPER-LEFT (NEVER blocks North door!)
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

    // Real Wood/Metal Smuggler Counter in front of Blorg + Cyan Neon Strip!
    ctx.fillStyle = '#6b4933';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(bx - 38, by + 11, 76, 20, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#8f6548';
    ctx.fillRect(bx - 35, by + 13, 70, 5);
    // Glowing cyan neon under-bar on counter
    ctx.strokeStyle = '#3ad7f2';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(bx - 34, by + 29);
    ctx.lineTo(bx + 34, by + 29);
    ctx.stroke();
    ctx.fillStyle = '#8ef5ff';
    ctx.font = '700 8px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BLORGS SHOP', bx, by + 26);

    // Side contraband crate tucked next to Blorg's counter
    drawContrabandCrate(48, 96, 24, 24, '#3ad7f2');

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
      const passiveDef = ped.itemKind === 'passive' ? PASSIVE_BY_ID[ped.itemId] : undefined;
      const itemDef = passiveDef ?? ACTIVE_BY_ID[ped.itemId];
      const color = itemDef?.color ?? '#46e83a';
      const q = itemDef?.quality ?? 2;
      const isCursed = Boolean(passiveDef?.cursedTradeoff);

      if (isCursed) {
        // Pulsing Violet-Gold Danger Aura + Tiny Floating "⚠" Hazard Sparks for Risk/Reward Cursed Tradeoff Items!
        const pulse = Math.sin(game.time * 7.5 + ped.id);
        const auraR = Math.max(12, 25 + pulse * 3.5);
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
        ctx.arc(0, 0, Math.max(8, 18.5 + pulse * 1.4), 0, Math.PI * 2);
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
          ctx.globalAlpha = Math.max(0, Math.min(1, Math.sin(ph * Math.PI) * 0.95));
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.strokeText('⚠', sx, sy);
          ctx.fillStyle = k % 2 === 0 ? '#ffe03d' : '#e0a3ff';
          ctx.fillText('⚠', sx, sy);
        }
        ctx.restore();
      } else {
        // Q4 Golden Aura Glow!
        ctx.fillStyle = q === 4 ? 'rgba(255, 224, 82, 0.34)' : 'rgba(70, 232, 58, 0.22)';
        ctx.beginPath();
        ctx.arc(ped.x, ped.y - 17 + bob, q === 4 ? 19 : 15, 0, Math.PI * 2);
        ctx.fill();
      }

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
    } else if (iconKey === 'poop') {
      ctx.fillStyle = '#8c5327';
      ctx.beginPath();
      ctx.ellipse(0, 4, 6.2, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0.5, 4.6, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-2.6, -1); ctx.quadraticCurveTo(0, -6.5, 2.8, -1); ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (iconKey === 'crown') {
      ctx.fillStyle = '#ffe03d';
      ctx.beginPath();
      ctx.moveTo(-6.5, 4.5); ctx.lineTo(-5.5, -4); ctx.lineTo(-2, 0); ctx.lineTo(0, -5.5); ctx.lineTo(2, 0); ctx.lineTo(5.5, -4); ctx.lineTo(6.5, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (iconKey === 'vortex') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 6.2, 0, Math.PI * 1.4);
      ctx.stroke();
      ctx.strokeStyle = '#ffe03d';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, Math.PI * 0.6, Math.PI * 2.1);
      ctx.stroke();
    } else if (iconKey === 'prism') {
      ctx.fillStyle = '#d8fbff';
      ctx.beginPath();
      ctx.moveTo(0, -6.5); ctx.lineTo(6.5, 5.2); ctx.lineTo(-6.5, 5.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (iconKey === 'boots') {
      ctx.fillStyle = '#ffe03d';
      ctx.beginPath();
      ctx.moveTo(-4, -6); ctx.lineTo(1, -6); ctx.lineTo(1, 1); ctx.lineTo(6, 2.5); ctx.lineTo(6, 6); ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (iconKey === 'clone') {
      ctx.fillStyle = '#7bf0ff';
      ctx.beginPath();
      ctx.arc(-2.5, -1, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(2.8, 1, 4.2, 0, Math.PI * 2);
      ctx.fill();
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
    const hairBounce = moving ? Math.abs(stride) * -1.8 : Math.sin(p.animTime * 4) * 0.5;
    const armSwing = moving ? stride * 3.4 : Math.sin(p.animTime * 3.5) * 0.6;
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
    ctx.ellipse(0, 14, Math.max(1, (p.charId === 'ferris_9000' ? 13 : 11) * scaleMod), Math.max(1, 5 * scaleMod), 0, 0, Math.PI * 2);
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

    // Tier-2 SPACE-TRIP 9000! Prismatic Rainbow Hyperspace Aura!
    if (p.spaceTripTimer > 0) {
      const tFrac = Math.max(0, Math.min(1, p.spaceTripTimer / 7.5));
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
      this.drawCanvasItemGlyph(ctx, 0, -28, pa.iconKey, pa.color);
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
      const r = Math.max(4, e.radius);
      // Dripping slime tendrils oozing beneath body
      ctx.fillStyle = fill;
      for (let d = 0; d < 3; d++) {
        const dx = (d - 1) * r * 0.56;
        const dripLen = r * 0.52 + Math.sin(game.time * 7 + e.animSeed + d * 2.1) * 2.4;
        ctx.beginPath();
        ctx.ellipse(dx + w * 0.5, r * 0.58 + dripLen * 0.35, Math.max(1.5, r * 0.19), Math.max(1.8, dripLen * 0.5), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Lumpy slime body
      ctx.beginPath();
      ctx.ellipse(w, 1.5, Math.max(2, r * 1.08), Math.max(2, r * 0.86), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = def.accentColor;
        ctx.beginPath();
        ctx.ellipse(-r * 0.38, -r * 0.34, Math.max(1.5, r * 0.28), Math.max(1.2, r * 0.17), -0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      // Asymmetrical mismatched eye sizes!
      const bigR = Math.max(2.2, r * 0.33);
      const smallR = Math.max(1.6, r * 0.21);
      const lx = Math.cos(e.facing);
      const ly = Math.sin(e.facing);
      const eyes: Array<[number, number, number]> = [
        [-r * 0.36, -r * 0.14, bigR],
        [r * 0.38, -r * 0.24, smallR],
      ];
      for (const [ex, ey, er] of eyes) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        this.drawStarPupil(ctx, ex + lx * er * 0.34, ey + ly * er * 0.34, Math.max(1.1, er * 0.4));
      }
      // Crooked jagged toothy grin!
      if (!flash) {
        ctx.fillStyle = '#1d1216';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-r * 0.48, r * 0.26);
        ctx.quadraticCurveTo(0, r * 0.62, r * 0.5, r * 0.18);
        ctx.quadraticCurveTo(0, r * 0.36, -r * 0.48, r * 0.26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Jagged uneven cartoon teeth
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-r * 0.28, r * 0.28); ctx.lineTo(-r * 0.16, r * 0.46); ctx.lineTo(-r * 0.06, r * 0.3);
        ctx.moveTo(r * 0.1, r * 0.28); ctx.lineTo(r * 0.24, r * 0.44); ctx.lineTo(r * 0.34, r * 0.24);
        ctx.closePath();
        ctx.fill();
      }
    } else if (e.kind === 'acid_spitter') {
      // Puffing orange throat sac + dripping acid cheeks!
      ctx.fillStyle = flash ? '#ffffff' : '#ff7e29';
      ctx.beginPath();
      ctx.arc(0, 6, Math.max(2, e.telegraphTimer > 0 ? 11.5 : 7.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Main mutant body
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(w, -2, Math.max(2, e.radius * 1.04), Math.max(2, e.radius * 0.84), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        // Bulging toxic pustules on back/brow
        ctx.fillStyle = '#ffe052';
        ctx.lineWidth = 1.5;
        for (const [px, py, pr] of [[-9, -9, 3.2], [7, -10, 2.7], [11, -3, 2.4]]) {
          ctx.beginPath();
          ctx.arc(px + w * 0.4, py, Math.max(1.5, pr + Math.sin(game.time * 9 + px) * 0.35), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Dripping orange acid cheeks + hanging drool drops
        const drip = Math.sin(game.time * 9 + e.animSeed) * 1.8;
        ctx.fillStyle = '#ff7e29';
        ctx.beginPath();
        ctx.arc(-8.5, 2.5, 3.8, 0, Math.PI * 2);
        ctx.arc(8.5, 2.5, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffb833';
        ctx.beginPath();
        ctx.ellipse(-7, 8.5 + drip * 0.5, 2, Math.max(1.5, 3.3 + drip * 0.3), 0, 0, Math.PI * 2);
        ctx.ellipse(7.5, 7.5 - drip * 0.4, 1.8, Math.max(1.5, 2.8 - drip * 0.25), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Asymmetrical googly eyes!
      const lx = Math.cos(e.facing);
      const ly = Math.sin(e.facing);
      const spitterEyes: Array<[number, number, number]> = [
        [-5.2, -5.8, 4.5],
        [5.4, -3.6, 2.8],
      ];
      for (const [ex, ey, er] of spitterEyes) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        this.drawStarPupil(ctx, ex + lx * er * 0.36, ey + ly * er * 0.36, Math.max(1.1, er * 0.36));
      }
      if ((e.vomitMouthTimer ?? 0) > 0) {
        this.drawGapingVomitMouth(ctx, game, 0, 5.2, 1.0, false);
      }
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
      // Glowing Bio-Violet Containment Vat with floating mutant embryos & cracked glass!
      ctx.fillStyle = flash ? '#ffffff' : '#4a1b78';
      ctx.beginPath();
      ctx.roundRect(-15, -18, 30, 35, 8);
      ctx.fill();
      ctx.stroke();

      if (!flash) {
        // Bio-violet glowing containment fluid core
        ctx.fillStyle = '#8b3de0';
        ctx.beginPath();
        ctx.roundRect(-12, -13, 24, 25, 5);
        ctx.fill();
        ctx.fillStyle = 'rgba(218, 130, 255, 0.32)';
        ctx.fillRect(-9, -11, 8, 21);

        // Two floating grotesque mutant embryos inside the vat!
        const bob1 = Math.sin(game.time * 3.8 + e.animSeed) * 2.5;
        const bob2 = Math.cos(game.time * 4.4 + e.animSeed) * 2.5;
        // Embryo 1 (upper-left curled lime fetus)
        ctx.fillStyle = '#8dff4d';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(-4.5, -4 + bob1, 4.4, 3.4, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(-6, -4.5 + bob1, 1.1, 0, Math.PI * 2);
        ctx.fill();
        // Embryo 2 (lower-right curled pink/lime mutant)
        ctx.fillStyle = '#ff85b3';
        ctx.beginPath();
        ctx.ellipse(5, 4.5 + bob2, 3.8, 3, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(6, 4 + bob2, 1.1, 0, Math.PI * 2);
        ctx.fill();

        // Rising bio-violet containment bubbles
        const bPhase = (game.time * 1.1 + e.animSeed) % 1;
        ctx.fillStyle = '#f2d6ff';
        ctx.beginPath();
        ctx.arc(1, 9 - bPhase * 18, Math.max(1.5, 2.2 - bPhase * 0.5), 0, Math.PI * 2);
        ctx.fill();

        // Cracked glass fracture lines!
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(11, -11);
        ctx.lineTo(3, -3);
        ctx.lineTo(7, 4);
        ctx.moveTo(3, -3);
        ctx.lineTo(-4, 1);
        ctx.stroke();
      }

      // Riveted top & bottom steel pressure caps
      ctx.fillStyle = flash ? '#ffffff' : '#3a4a4f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-16.5, -20, 33, 7, 3);
      ctx.roundRect(-16.5, 11, 33, 7, 3);
      ctx.fill();
      ctx.stroke();
      this.drawMonsterEyes(ctx, 5, -7, 3.1, e.facing);
    } else if (e.kind === 'head_crab') {
      // 6 twitching segmented spider legs!
      const tw = Math.sin(game.time * 24 + e.animSeed) * 3;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        for (const ly of [-4, 1, 6]) {
          ctx.beginPath();
          ctx.moveTo(side * 6, ly);
          ctx.lineTo(side * 12, ly - 1.5 + side * tw * 0.25);
          ctx.lineTo(side * 16.5, ly + 5 + side * tw * 0.45);
          ctx.stroke();
        }
      }
      // Dripping segmented antennae sprouting from brow!
      const antWag = Math.sin(game.time * 12 + e.animSeed) * 2;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      for (const side of [-1, 1]) {
        const tipX = side * 11 + antWag * 0.5;
        const tipY = -14 - side * 1.5;
        ctx.beginPath();
        ctx.moveTo(side * 4, -7);
        ctx.lineTo(side * 7.5, -11.5);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();
        if (!flash) {
          ctx.fillStyle = '#8dff3d';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(tipX, tipY + 1.5, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.lineWidth = 2.2;
        }
      }
      // Fleshy crab carapace
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(w, 0, Math.max(2, e.radius * 1.04), Math.max(2, e.radius * 0.86), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 3 asymmetrical manic eyes!
      const lx = Math.cos(e.facing);
      const ly = Math.sin(e.facing);
      const crabEyes: Array<[number, number, number]> = [
        [-4.2, -1.8, 3.6],
        [4.5, -4.6, 2.1],
        [3.6, 1.4, 2.7],
      ];
      for (const [ex, ey, er] of crabEyes) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        this.drawStarPupil(ctx, ex + lx * er * 0.35, ey + ly * er * 0.35, Math.max(1.1, er * 0.4));
      }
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
    } else if (e.kind === 'bureaucrat_bug') {
      // Stressed Gromflomite-style Bureaucrat Bug with bulging bug eyes & tiny crooked red necktie!
      ctx.fillStyle = 'rgba(220, 245, 255, 0.72)';
      const flap = Math.sin(game.time * 28 + e.animSeed) * 5;
      ctx.beginPath();
      ctx.ellipse(-e.radius, -4 + flap * 0.4, 8, 4, -0.3, 0, Math.PI * 2);
      ctx.ellipse(e.radius, -4 - flap * 0.4, 8, 4, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bug head/body
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(w, -0.5, Math.max(2, e.radius * 0.96), Math.max(2, e.radius * 1.05), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (!flash) {
        // White shirt collar + tiny crooked red necktie!
        ctx.fillStyle = '#f6f3e3';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-5, 5.5); ctx.lineTo(0, 8.5); ctx.lineTo(5, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.translate(0.5, 7);
        ctx.rotate(0.24);
        ctx.fillStyle = '#ef3f51';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-2.2, 0);
        ctx.lineTo(2.2, 0);
        ctx.lineTo(3.2, 7.5);
        ctx.lineTo(0, 10.2);
        ctx.lineTo(-3.2, 7.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Stress sweat drop!
        ctx.fillStyle = '#57e3ff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(e.radius * 0.78, -e.radius * 0.65, 1.8, 2.8, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Stressed Gromflomite-style bulging bug eyes + tired under-eye bags!
      const lx = Math.cos(e.facing);
      const ly = Math.sin(e.facing);
      const bugEyes: Array<[number, number, number, number]> = [
        [-4.8, -3.2, 4.1, 4.9],
        [4.8, -2.6, 3.5, 4.3],
      ];
      for (const [ex, ey, rx, ry] of bugEyes) {
        ctx.fillStyle = '#fff9df';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        this.drawStarPupil(ctx, ex + lx * 1.4, ey + ly * 1.4, 1.3);
      }
      // Dark stressed under-eye bags & furrowed brow
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-4.8, -1.6, 3.4, 0.35, Math.PI - 0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(4.8, -1.2, 3.0, 0.35, Math.PI - 0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-8.5, -7.8); ctx.lineTo(-2, -6.2);
      ctx.moveTo(8.5, -7.2); ctx.lineTo(2, -5.8);
      ctx.stroke();
    } else if (e.kind === 'file_drone' || e.kind === 'synapse_leech') {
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
      // Pressurized unstable bomb body + wide panicking asymmetrical eyes + crackling multi-spark fuse!
      ctx.fillStyle = e.dyingFuse !== undefined && Math.floor(game.time * 24) % 2 === 0 ? '#ffe052' : fill;
      ctx.beginPath();
      ctx.arc(w, 0, Math.max(2, e.radius), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Fuse collar cap on top
      ctx.fillStyle = '#3a474d';
      ctx.beginPath();
      ctx.roundRect(-4.5, -e.radius - 3, 9, 5, 2);
      ctx.fill();
      ctx.stroke();

      // Curved cartoon hemp fuse
      const fuseTipX = 7;
      const fuseTipY = -e.radius - 9.5;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -e.radius - 2);
      ctx.quadraticCurveTo(2, -e.radius - 9, fuseTipX, fuseTipY);
      ctx.stroke();
      ctx.strokeStyle = '#d9b56c';
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Crackling multi-spark cartoon fuse burst!
      ctx.save();
      ctx.translate(fuseTipX, fuseTipY);
      ctx.rotate(game.time * 22 + e.animSeed);
      const sparkCount = 8;
      ctx.fillStyle = Math.floor(game.time * 20) % 2 === 0 ? '#ffe03d' : '#ff7e29';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < sparkCount; i++) {
        const a = (i * Math.PI * 2) / sparkCount;
        const sr = i % 2 === 0 ? 6.2 + Math.sin(game.time * 32 + i) * 1.4 : 2.3;
        if (i === 0) ctx.moveTo(Math.cos(a) * sr, Math.sin(a) * sr);
        else ctx.lineTo(Math.cos(a) * sr, Math.sin(a) * sr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 2.0, 0, Math.PI * 2);
      ctx.fill();
      // Flying spark specks
      ctx.fillStyle = '#ffe03d';
      ctx.beginPath();
      ctx.arc(6.5, -3.5, 1.3, 0, Math.PI * 2);
      ctx.arc(-5.5, -5.2, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Wide panicking asymmetrical eyes!
      const jitterX = Math.sin(game.time * 40 + e.animSeed) * 0.7;
      const jitterY = Math.cos(game.time * 36 + e.animSeed) * 0.7;
      const lx = Math.cos(e.facing);
      const ly = Math.sin(e.facing);
      const panicEyes: Array<[number, number, number]> = [
        [-4.4, -2.5, 4.7],
        [4.8, -1.2, 3.2],
      ];
      for (const [ex, ey, er] of panicEyes) {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ex + lx * 1.1 + jitterX, ey + ly * 1.1 + jitterY, Math.max(1, er * 0.25), 0, Math.PI * 2);
        ctx.fill();
      }
      // Quivering panic "O" mouth
      if (!flash) {
        ctx.fillStyle = '#240b10';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0.5, 4.8, 3.2, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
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
    } else if (e.kind === 'puke_hydra') {
      // "Regenbogen-Kotzer": 3 bobbing neon mutant heads on wriggling necks with mismatched bulging eyes & rainbow drool!
      const r = Math.max(8, e.radius);
      const isSpewing = (e.vomitMouthTimer ?? 0) > 0;
      const headColors = ['#7cff47', '#ff52c8', '#3ad7f2'];
      const neckSpecs: Array<[number, number, number, number]> = [
        [-r * 0.78, -r * 0.65, -r * 0.45, 0],
        [0, -r * 0.98, 0, 2.1],
        [r * 0.78, -r * 0.65, r * 0.45, 4.2],
      ];

      // Plump toxic mutant base body
      ctx.fillStyle = fill;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(w * 0.6, r * 0.32, Math.max(4, r * 0.92), Math.max(3, r * 0.62), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 3 wriggling necks & bobbing neon heads!
      const lx = Math.cos(e.facing);
      const ly = Math.sin(e.facing);
      for (let h = 0; h < 3; h++) {
        const [tx, ty, bx, phaseOff] = neckSpecs[h];
        const bobX = Math.sin(game.time * 6.5 + e.animSeed + phaseOff) * 3.2;
        const bobY = Math.cos(game.time * 7.8 + e.animSeed + phaseOff) * 2.8;
        const hx = tx + bobX;
        const hy = ty + bobY;
        const ctrlX = (bx + hx) * 0.5 + Math.cos(game.time * 8 + phaseOff) * 4.5;
        const ctrlY = (r * 0.2 + hy) * 0.5;

        // Thick INK neck outline + neon fill stroke
        ctx.lineCap = 'round';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 7.4;
        ctx.beginPath();
        ctx.moveTo(bx, r * 0.2);
        ctx.quadraticCurveTo(ctrlX, ctrlY, hx, hy);
        ctx.stroke();
        ctx.strokeStyle = flash ? '#ffffff' : headColors[h];
        ctx.lineWidth = 3.8;
        ctx.stroke();

        // Mutant head bulb
        const hr = Math.max(4.5, h === 1 ? r * 0.5 : r * 0.44);
        ctx.fillStyle = flash ? '#ffffff' : headColors[h];
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.arc(hx, hy, hr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Mismatched bulging googly eyes on each head!
        const bigE = Math.max(1.8, hr * 0.42);
        const smallE = Math.max(1.3, hr * 0.27);
        const eyePairs: Array<[number, number, number]> =
          h % 2 === 0
            ? [[hx - hr * 0.36, hy - hr * 0.16, bigE], [hx + hr * 0.38, hy - hr * 0.22, smallE]]
            : [[hx - hr * 0.38, hy - hr * 0.22, smallE], [hx + hr * 0.36, hy - hr * 0.16, bigE]];
        for (const [ex, ey, er] of eyePairs) {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(ex, ey, er, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          this.drawStarPupil(ctx, ex + lx * er * 0.32, ey + ly * er * 0.32, Math.max(1, er * 0.36));
        }

        // Gaping rainbow vomit mouth OR dripping rainbow drool!
        if (isSpewing) {
          this.drawGapingVomitMouth(ctx, game, hx, hy + hr * 0.42, 0.72, true);
        } else if (!flash) {
          const droolHue = (game.time * 260 + h * 115 + e.id * 29) % 360;
          const droolLen = 3.2 + Math.sin(game.time * 9 + h * 2) * 1.4;
          ctx.fillStyle = `hsl(${droolHue}, 95%, 60%)`;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(hx + (h - 1) * 1.2, hy + hr * 0.65 + droolLen * 0.35, 1.8, Math.max(1.5, droolLen), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    } else if (e.kind === 'poop_golem') {
      // "Fäkal-Brocken": Huge angry 3-tier cartoon poop monster (#8c5327) with glowing yellow eyes, jagged brows, stink waves & crown of 3 flies!
      const r = Math.max(10, e.radius);
      const poopCol = flash ? '#ffffff' : '#8c5327';
      const stomp = Math.sin(game.time * 9 + e.animSeed) * 2.2;

      // Wavy neon-olive stink waves rising above crown
      if (!flash) {
        ctx.strokeStyle = 'rgba(168, 217, 38, 0.85)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        for (const sx of [-r * 0.55, 0, r * 0.55]) {
          const sway = Math.sin(game.time * 8 + sx + e.animSeed) * 2.8;
          ctx.beginPath();
          ctx.moveTo(sx, -r * 0.85);
          ctx.quadraticCurveTo(sx + sway, -r * 1.25, sx - sway * 0.6, -r * 1.62);
          ctx.stroke();
        }
      }

      // Stompy side mud-fists
      ctx.fillStyle = poopCol;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(-r * 1.05, r * 0.15 + stomp, Math.max(3, r * 0.34), 0, Math.PI * 2);
      ctx.arc(r * 1.05, r * 0.15 - stomp, Math.max(3, r * 0.34), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 3-tier chunky poop tower body!
      ctx.fillStyle = poopCol;
      ctx.beginPath();
      ctx.ellipse(w, r * 0.44, Math.max(4, r * 1.12), Math.max(3, r * 0.52), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(w * 0.6, -r * 0.06, Math.max(4, r * 0.86), Math.max(3, r * 0.46), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.54, -r * 0.34);
      ctx.quadraticCurveTo(-r * 0.42, -r * 0.94, r * 0.14, -r * 1.14);
      ctx.quadraticCurveTo(r * 0.32, -r * 0.72, r * 0.56, -r * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!flash) {
        // Caramel highlights on tiers
        ctx.fillStyle = '#c4814b';
        ctx.beginPath();
        ctx.ellipse(-r * 0.42, r * 0.32, Math.max(1.5, r * 0.28), Math.max(1, r * 0.12), -0.1, 0, Math.PI * 2);
        ctx.ellipse(-r * 0.28, -r * 0.22, Math.max(1.2, r * 0.2), Math.max(1, r * 0.1), -0.1, 0, Math.PI * 2);
        ctx.fill();

        // Glowing yellow angry eyes!
        const lx = Math.cos(e.facing) * 1.4;
        const ly = Math.sin(e.facing) * 1.2;
        for (const sx of [-r * 0.34, r * 0.34]) {
          ctx.fillStyle = '#ffe03d';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(sx, -r * 0.06, Math.max(2.5, r * 0.22), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = INK;
          ctx.beginPath();
          ctx.arc(sx + lx, -r * 0.06 + ly, Math.max(1.2, r * 0.09), 0, Math.PI * 2);
          ctx.fill();
        }

        // Heavy jagged angry V-brows!
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.64, -r * 0.36);
        ctx.lineTo(-r * 0.12, -r * 0.18);
        ctx.moveTo(r * 0.64, -r * 0.36);
        ctx.lineTo(r * 0.12, -r * 0.18);
        ctx.stroke();

        // Jagged angry scowl mouth
        ctx.fillStyle = '#291408';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-r * 0.42, r * 0.44);
        ctx.lineTo(-r * 0.22, r * 0.28);
        ctx.lineTo(0, r * 0.4);
        ctx.lineTo(r * 0.22, r * 0.28);
        ctx.lineTo(r * 0.42, r * 0.44);
        ctx.quadraticCurveTo(0, r * 0.56, -r * 0.42, r * 0.44);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Crown of 3 orbiting buzzing cartoon flies!
      for (let f = 0; f < 3; f++) {
        const fa = game.time * 5.2 + e.animSeed + (f * Math.PI * 2) / 3;
        const fx = Math.cos(fa) * (r * 0.96);
        const fy = -r * 0.96 + Math.sin(fa) * (r * 0.36);
        const wing = Math.sin(game.time * 46 + f * 2) * 1.1;
        ctx.fillStyle = '#d9f6ff';
        ctx.beginPath();
        ctx.ellipse(fx - 1.8, fy - 1.4 + wing * 0.4, 2, 1.1, -0.35, 0, Math.PI * 2);
        ctx.ellipse(fx + 1.8, fy - 1.4 - wing * 0.4, 2, 1.1, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(fx, fy, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.kind === 'lsd_eyeball') {
      // "Astral-Glotzer": Giant floating bloodshot eyeball with rapidly cycling psychedelic rainbow iris & twitching optic-nerve tentacles!
      const r = Math.max(8, e.radius);
      const hover = Math.sin(game.time * 5.4 + e.animSeed) * 2.8;
      const backAng = e.facing + Math.PI;
      const perpX = -Math.sin(backAng);
      const perpY = Math.cos(backAng);

      // 5 twitching fleshy-magenta/violet optic-nerve tentacles trailing behind!
      ctx.lineCap = 'round';
      for (let t = 0; t < 5; t++) {
        const off = (t - 2) * (r * 0.32);
        const sway = Math.sin(game.time * 12 + t * 1.6 + e.animSeed) * 6;
        const sx = Math.cos(backAng) * (r * 0.55) + perpX * off;
        const sy = hover + Math.sin(backAng) * (r * 0.55) + perpY * off;
        const mx = Math.cos(backAng) * (r * 1.25) + perpX * (off + sway * 0.6);
        const my = hover + Math.sin(backAng) * (r * 1.25) + perpY * (off + sway * 0.6);
        const ex = Math.cos(backAng) * (r * 1.85) + perpX * (off - sway * 0.8);
        const ey = hover + Math.sin(backAng) * (r * 1.85) + perpY * (off - sway * 0.8);

        ctx.strokeStyle = INK;
        ctx.lineWidth = 4.8;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(mx, my, ex, ey);
        ctx.stroke();
        ctx.strokeStyle = flash ? '#ffffff' : t % 2 === 0 ? '#ff5299' : '#c46bff';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      // Main floating bloodshot eyeball sclera!
      ctx.fillStyle = flash ? '#ffffff' : '#fffaf0';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(w * 0.4, hover, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (!flash) {
        // Jagged crimson bloodshot veins around sclera rim
        ctx.strokeStyle = '#ef3f51';
        ctx.lineWidth = 1.4;
        for (let v = 0; v < 6; v++) {
          const va = (v * Math.PI * 2) / 6 + 0.3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(va) * (r * 0.94), hover + Math.sin(va) * (r * 0.94));
          ctx.lineTo(Math.cos(va + 0.14) * (r * 0.66), hover + Math.sin(va + 0.14) * (r * 0.66));
          ctx.lineTo(Math.cos(va - 0.08) * (r * 0.52), hover + Math.sin(va - 0.08) * (r * 0.52));
          ctx.stroke();
        }

        // Rapidly cycling psychedelic rainbow iris!
        const ix = Math.cos(e.facing) * (r * 0.28);
        const iy = hover + Math.sin(e.facing) * (r * 0.28);
        const baseHue = (game.time * 420 + e.animSeed * 45) % 360;
        const irisR = Math.max(4, r * 0.56);

        ctx.fillStyle = `hsl(${baseHue}, 96%, 56%)`;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(ix, iy, irisR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = `hsl(${(baseHue + 120) % 360}, 96%, 60%)`;
        ctx.beginPath();
        ctx.arc(ix, iy, Math.max(2.5, irisR * 0.72), 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `hsl(${(baseHue + 240) % 360}, 96%, 62%)`;
        ctx.beginPath();
        ctx.arc(ix, iy, Math.max(1.8, irisR * 0.46), 0, Math.PI * 2);
        ctx.fill();

        // Dilating black pupil + glossy catchlight!
        const pupR = Math.max(1.3, irisR * (0.24 + Math.sin(game.time * 10) * 0.06));
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.arc(ix, iy, pupR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ix - irisR * 0.34, iy - irisR * 0.34, Math.max(1.2, irisR * 0.22), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.kind === 'sarcasm_bot') {
      // "Zyniker-Drohne": Retro cracked CRT TV head on tiny legs with smug scrolling pixel eyes (-_- / >_<), bent antenna & scanlines!
      const r = Math.max(9, e.radius);
      const legStride = Math.sin(game.time * 16 + e.animSeed) * 2.8;

      // Tiny scuttling cartoon robot legs below CRT
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, r * 0.62);
      ctx.lineTo(-r * 0.48, r * 0.98 + legStride * 0.5);
      ctx.lineTo(-r * 0.72, r * 0.98 + legStride * 0.5);
      ctx.moveTo(r * 0.42, r * 0.62);
      ctx.lineTo(r * 0.48, r * 0.98 - legStride * 0.5);
      ctx.lineTo(r * 0.72, r * 0.98 - legStride * 0.5);
      ctx.stroke();

      // Bent crooked retro antenna on top + blinking LED tip!
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.75);
      ctx.lineTo(-4, -r * 1.15);
      ctx.lineTo(5, -r * 1.38);
      ctx.stroke();
      ctx.fillStyle = Math.floor(game.time * 6 + e.id) % 2 === 0 ? '#ff4757' : '#3ad7f2';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(5, -r * 1.38, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Chunky retro CRT TV chassis
      ctx.fillStyle = flash ? '#ffffff' : (fill || '#70828a');
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-r * 1.05 + w * 0.4, -r * 0.78, r * 2.1, r * 1.48, 5);
      ctx.fill();
      ctx.stroke();

      if (!flash) {
        // Side tuning knobs
        ctx.fillStyle = '#f4cc3e';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(r * 0.82, -r * 0.25, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ef3f51';
        ctx.beginPath();
        ctx.arc(r * 0.82, r * 0.22, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Dark glowing phosphor CRT glass screen
        const sx = -r * 0.84;
        const sy = -r * 0.56;
        const sw = r * 1.42;
        const sh = r * 1.04;
        ctx.fillStyle = '#102429';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(sx, sy, sw, sh, 2.5);
        ctx.fill();
        ctx.stroke();

        // Flickering CRT horizontal scanlines
        const scanOff = (game.time * 14) % 3;
        ctx.fillStyle = 'rgba(58, 215, 242, 0.14)';
        for (let y = sy + 1 + scanOff; y < sy + sh - 1; y += 3.2) {
          ctx.fillRect(sx + 1, y, sw - 2, 1);
        }

        // Smug scrolling pixel eyes: "-_-" vs annoyed ">_<"
        const annoyed = e.telegraphTimer > 0 || Math.floor(game.time * 0.8 + e.animSeed) % 4 === 0;
        const scrollX = Math.sin(game.time * 3.1 + e.animSeed) * 1.6;
        const cxS = sx + sw * 0.5 + scrollX;
        const cyS = sy + sh * 0.46;
        ctx.strokeStyle = annoyed ? '#ffe03d' : '#73ffba';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        if (annoyed) {
          // ">_<" expression
          ctx.moveTo(cxS - 6.2, cyS - 2.2); ctx.lineTo(cxS - 2.6, cyS); ctx.lineTo(cxS - 6.2, cyS + 2.2);
          ctx.moveTo(cxS + 6.2, cyS - 2.2); ctx.lineTo(cxS + 2.6, cyS); ctx.lineTo(cxS + 6.2, cyS + 2.2);
          ctx.moveTo(cxS - 2.2, cyS + 3.8); ctx.lineTo(cxS + 2.2, cyS + 3.8);
        } else {
          // Smug "-_-" expression
          ctx.moveTo(cxS - 6.2, cyS - 0.5); ctx.lineTo(cxS - 2.2, cyS - 0.5);
          ctx.moveTo(cxS + 2.2, cyS - 0.5); ctx.lineTo(cxS + 6.2, cyS - 0.5);
          ctx.moveTo(cxS - 2.6, cyS + 3.4); ctx.lineTo(cxS + 2.6, cyS + 3.4);
        }
        ctx.stroke();

        // Cracked CRT glass corner lines!
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(sx + sw - 1, sy + 1);
        ctx.lineTo(sx + sw - 5.5, sy + 5.5);
        ctx.lineTo(sx + sw - 3, sy + 8.5);
        ctx.moveTo(sx + sw - 5.5, sy + 5.5);
        ctx.lineTo(sx + sw - 8.5, sy + 4.5);
        ctx.stroke();
      }
    } else {
      // Spore Puff / Tentacle Worm
      ctx.beginPath();
      ctx.arc(w, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.drawMonsterEyes(ctx, e.radius * 0.34, -2, Math.max(3, e.radius * 0.28), e.facing);
    }

    // Fallback gaping gross-out vomit mouth animation if triggered on any non-spitter/hydra enemy
    if ((e.vomitMouthTimer ?? 0) > 0 && e.kind !== 'acid_spitter' && e.kind !== 'puke_hydra') {
      this.drawGapingVomitMouth(ctx, game, 0, e.radius * 0.3, 0.9, false);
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
      this.drawAndreCensorSlam(ctx, game, e);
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

  private drawAndreCensorSlam(ctx: CanvasRenderingContext2D, game: GameEngine, e: EnemyEntity): void {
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
    const oy = e.y - e.z;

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
    for (const pr of game.projectiles) {
      const prR = Math.max(1, pr.radius);
      const baseAlpha = Math.max(0, Math.min(1, pr.spectral ? 0.78 : 1));
      ctx.save();

      // Floor Shadow beneath Z-height tear / lobbed beaker (Agent 6 Upgrade)!
      if (!pr.isRing) {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.ellipse(pr.x, pr.y + 3, Math.max(1, prR * 0.85), Math.max(1, prR * 0.4), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const py = pr.y - pr.z;

      if (pr.isRing && pr.ringRadius) {
        const ringR = Math.max(2, pr.ringRadius);
        if (!pr.fromPlayer) {
          ctx.strokeStyle = 'rgba(255, 46, 99, 0.45)';
          ctx.lineWidth = 11;
          ctx.beginPath();
          ctx.arc(pr.x, py, ringR, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = INK;
        ctx.lineWidth = pr.isBeamRing ? 9 : 7;
        ctx.beginPath();
        ctx.arc(pr.x, py, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = pr.isBeamRing ? 5.5 : 4;
        ctx.stroke();
        ctx.strokeStyle = pr.fromPlayer ? pr.coreColor : '#fff9b0';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      } else if (pr.visualStyle === 'vomit') {
        // Lumpy organic multi-blob cartoon vomit globs + wavy lime/rainbow goo trail!
        const ang = Math.atan2(pr.vy, pr.vx);
        const spd = Math.hypot(pr.vx, pr.vy);
        const rainbowGoo = game.player.spaceTripTimer > 0 || pr.color.toLowerCase().includes('ff');
        const gooCol = rainbowGoo ? `hsl(${(game.time * 320 + pr.id * 45) % 360}, 92%, 56%)` : (pr.color || '#88f026');
        const hiCol = rainbowGoo ? `hsl(${(game.time * 320 + pr.id * 45 + 65) % 360}, 95%, 74%)` : '#d8ff66';

        if (!pr.fromPlayer) {
          ctx.save();
          ctx.globalAlpha = 0.34;
          ctx.fillStyle = '#ff2e63';
          ctx.beginPath();
          ctx.arc(pr.x, py, Math.max(2, prR + 4.2), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Wavy lime/rainbow goo trail behind velocity
        if (spd > 15 && !pr.isLob) {
          const trailLen = Math.min(34, Math.max(12, spd * 0.048 + prR * 1.8));
          ctx.save();
          ctx.translate(pr.x, py);
          ctx.rotate(ang);
          ctx.globalAlpha = Math.max(0, Math.min(1, baseAlpha * 0.72));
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
        ctx.fillStyle = INK;
        for (const [bx, by, br] of blobs) {
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(1, br + 2.1), 0, Math.PI * 2);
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
        if (!pr.fromPlayer) {
          ctx.save();
          ctx.globalAlpha = 0.34;
          ctx.fillStyle = '#ff7e29';
          ctx.beginPath();
          ctx.arc(pr.x, py, Math.max(2, prR + 4.4), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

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
            ctx.globalAlpha = Math.max(0, Math.min(1, baseAlpha * (0.42 - t * 0.08)));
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
        // Outer psychedelic halo (stronger danger rim for enemy orbs)
        ctx.globalAlpha = Math.max(0, Math.min(1, pr.fromPlayer ? 0.36 : 0.48));
        ctx.fillStyle = pr.fromPlayer ? altCol : '#ff2e63';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(2, prR + (pr.fromPlayer ? 3.5 : 4.6)), 0, Math.PI * 2);
        ctx.fill();

        // Main rainbow orb body with crisp INK outline
        ctx.globalAlpha = baseAlpha;
        ctx.fillStyle = mainCol;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.3;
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
          ctx.globalAlpha = Math.max(0, Math.min(1, baseAlpha * 0.48));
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
            ctx.globalAlpha = Math.max(0, Math.min(1, baseAlpha * 0.44));
            ctx.fillStyle = pr.color;
            ctx.beginPath();
            ctx.moveTo(0, -prR * 0.85);
            ctx.quadraticCurveTo(-trailLen * 0.55, -prR * 0.48, -trailLen, 0);
            ctx.quadraticCurveTo(-trailLen * 0.55, prR * 0.48, 0, prR * 0.85);
            ctx.closePath();
            ctx.fill();

            // Inner blazing plasma core streak
            ctx.globalAlpha = Math.max(0, Math.min(1, baseAlpha * 0.78));
            ctx.fillStyle = pr.coreColor || '#f2ffba';
            ctx.beginPath();
            ctx.moveTo(0, -prR * 0.42);
            ctx.lineTo(-trailLen * 0.72, 0);
            ctx.lineTo(0, prR * 0.42);
            ctx.closePath();
            ctx.fill();

            // Trailing plasma/drool satellite specks
            ctx.globalAlpha = Math.max(0, Math.min(1, baseAlpha * 0.62));
            ctx.fillStyle = pr.color;
            ctx.beginPath();
            ctx.arc(-trailLen * 0.74, prR * 0.32, Math.max(1, prR * 0.26), 0, Math.PI * 2);
            ctx.arc(-trailLen * 1.02, -prR * 0.2, Math.max(1, prR * 0.19), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        if (!pr.fromPlayer) {
          // High-Contrast Enemy Projectile: Vibrant Outer Halo + Crisp Dark INK Ring + Blazing White-Yellow Core!
          const colLow = pr.color.toLowerCase();
          const haloCol =
            colLow.includes('ff7') || colLow.includes('ff8') || colLow.includes('ff9') || colLow.includes('f4c')
              ? '#ff7e29'
              : colLow.includes('c46') || colLow.includes('ff47d') || colLow.includes('d94') || colLow.includes('b55')
                ? '#ff47d1'
                : '#ff2e63';

          // Soft vibrant outer halo glow
          ctx.save();
          ctx.globalAlpha = 0.36;
          ctx.fillStyle = haloCol;
          ctx.beginPath();
          ctx.arc(pr.x, py, Math.max(2, prR + 4.4), 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.86;
          ctx.strokeStyle = haloCol;
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          ctx.arc(pr.x, py, Math.max(1.5, prR + 2.2), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // Main bullet orb with crisp dark INK outer ring (lineWidth 2.4)
          ctx.globalAlpha = baseAlpha;
          ctx.fillStyle = pr.color;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(pr.x, py, prR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Blazing bright white-yellow inner core!
          ctx.fillStyle = '#fff59e';
          ctx.beginPath();
          ctx.arc(pr.x, py, Math.max(1, prR * 0.64), 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(pr.x - prR * 0.14, py - prR * 0.14, Math.max(1, prR * 0.38), 0, Math.PI * 2);
          ctx.fill();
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

      // High-contrast pulsing bright white outer danger halo on enemy bullets during SPACE-TRIP!
      if (!pr.fromPlayer && game.player.spaceTripTimer > 0) {
        const tripPulse = 0.78 + 0.22 * Math.sin(game.time * 18 + pr.id);
        const haloRadius =
          pr.isRing && pr.ringRadius ? Math.max(2, pr.ringRadius + 4) : Math.max(2, pr.radius + 3);
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, baseAlpha * tripPulse));
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.0;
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
      const isBlorg = speaker === 'blorg';
      const isEnemy = speaker === 'enemy';

      const fillCol = isAndre
        ? '#360a1c'
        : isBlorg
          ? '#d6fbff'
          : isEnemy
            ? '#ffe6d6'
            : '#f6f3e3';
      const borderCol = isAndre ? '#ffe03d' : INK;
      const innerAccent = isBlorg ? '#18b7d4' : isEnemy ? '#ff4d5a' : null;
      const textCol = isAndre ? '#ffe03d' : INK;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = isAndre ? '800 10.5px "Chakra Petch", "Fredoka", sans-serif' : '700 10px "Fredoka", sans-serif';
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

      // Outer dark ink halo behind Andre's gold-bordered bubble for ultra readability
      if (isAndre) {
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
    const clampAlpha = (v: number): number => Math.max(0, Math.min(1, v));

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

    // Tier-2 SPACE-TRIP 9000! / LSD Prism / Mirror Brain Rim-Constrained Psychedelic Rainbow Warp!
    const isSpaceTrip = game.player.spaceTripTimer > 0;
    const isTrippy = isSpaceTrip || mut === 'lsd_prism' || Boolean(game.player.synergy.mirrorBrain);
    if (isTrippy) {
      const tripPower = isSpaceTrip ? 1.0 : mut === 'lsd_prism' ? 0.85 : 0.56;
      const cx = ROOM_WIDTH * 0.5;
      const cy = ROOM_HEIGHT * 0.5;
      const rot = game.time * (isSpaceTrip ? 2.1 : 0.95);
      const tick = Math.max(0, Math.floor(game.time * 18));
      const count = 28;

      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < count; i++) {
        const ang = (i * Math.PI * 2) / count + rot;
        const hue = (game.time * (isSpaceTrip ? 280 : 130) + i * (360 / count)) % 360;
        const innerR = 252 + ((i * 37 + tick * 19) % 24);
        const outerR = 370;
        const midAng = ang + (isSpaceTrip ? 0.1 : 0.06);
        const midR = (innerR + outerR) * 0.52;

        // Rim-constrained HSV neon warp-ribbon (outer 14% rim only, opacity 0.34..0.44!)
        const rayAlpha = i % 3 === 0 ? 0.44 : i % 2 === 0 ? 0.39 : 0.34;
        ctx.globalAlpha = clampAlpha(rayAlpha * tripPower);
        ctx.strokeStyle = `hsl(${hue}, 96%, 60%)`;
        ctx.lineWidth = i % 3 === 0 ? 3.8 : 2.1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
        ctx.quadraticCurveTo(
          cx + Math.cos(midAng) * midR,
          cy + Math.sin(midAng) * midR,
          cx + Math.cos(ang + 0.16) * outerR,
          cy + Math.sin(ang + 0.16) * outerR
        );
        ctx.stroke();

        // Subtle rim-only star-streak every 4th ribbon (never competes with enemy bullet halos!)
        if (i % 4 === 0) {
          const streakShift = (game.time * 1.8 + i * 0.17) % 1;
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

      // Rotating prismatic tunnel edge rings pushed cleanly to outer rim!
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-rot * 1.2);
      ctx.setLineDash([20, 14]);
      ctx.globalAlpha = clampAlpha(0.24 * tripPower);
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

      // Subtle chromatic RGB-split edge strobe (#ff2e63 / #3ad7f2 / #ffe03d)
      const splitOff = Math.sin(game.time * (isSpaceTrip ? 24 : 11)) * (isSpaceTrip ? 3.2 : 1.8);
      const strobeA = clampAlpha((0.15 + Math.abs(Math.sin(game.time * 13)) * 0.16) * tripPower);
      ctx.globalAlpha = strobeA;
      ctx.lineWidth = isSpaceTrip ? 9 : 6;
      ctx.strokeStyle = '#ff2e63';
      ctx.strokeRect(splitOff, -splitOff * 0.5, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.strokeStyle = '#3ad7f2';
      ctx.strokeRect(-splitOff, splitOff * 0.5, ROOM_WIDTH, ROOM_HEIGHT);
      ctx.globalAlpha = clampAlpha(strobeA * 0.8);
      ctx.strokeStyle = '#ffe03d';
      ctx.lineWidth = isSpaceTrip ? 5 : 3.5;
      ctx.strokeRect(0, splitOff, ROOM_WIDTH, ROOM_HEIGHT);

      // Subtle trippy starfield sparkles strictly in outer 14% border band!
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
