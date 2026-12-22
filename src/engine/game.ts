import { CHARACTERS } from '../content/characters';
import {
  GLITCH_START_QUOTES,
  PACT_GREETINGS,
  SECRET_FOUND_QUOTES,
  SHOP_GREETINGS,
  pickRandom,
} from '../content/dialogue';
import { DIMENSION_THEMES, ENEMY_DEFS } from '../content/enemies';
import { ACTIVE_BY_ID, CHIP_BY_ID, CHIPS, PASSIVE_BY_ID } from '../content/items';
import { AudioEngine } from './audio';
import {
  DIR_OFFSET,
  allocEntityId,
  attachPactRoomToBoss,
  createWaveEnemies,
  generateFloor,
  rerollRoomPedestals,
  rollItemFromPool,
  spawnEnemyEntity,
  spawnShopRestock,
} from './dungeon';
import type { InputState } from './input';
import { SeededRng, getDailyDateKey, hashSeedText } from './rng';
import {
  checkCharacterUnlocks,
  clearRunSnapshot,
  getUnlockLabel,
  recordSeenEnemy,
  recordSeenItem,
  saveMeta,
  saveRunSnapshot,
} from './storage';
import {
  ROOM_COLS,
  ROOM_HEIGHT,
  ROOM_ROWS,
  ROOM_WIDTH,
  TILE_SIZE,
  type BeamEffect,
  type BlackHoleEntity,
  type BombEntity,
  type CharacterId,
  type DimensionId,
  type Dir,
  type EnemyEntity,
  type FloatingText,
  type FloorData,
  type HazardPuddle,
  type HelperMinion,
  type MetaSaveData,
  type Particle,
  type PedestalEntity,
  type PickupEntity,
  type PlayerState,
  type ProjectileEntity,
  type RoomData,
  type SavedRunSnapshot,
  type SynergyFlags,
  type ToastPayload,
} from './types';

export interface RoomTransition {
  prevRoom: RoomData;
  dir: Dir;
  progress: number; // 0..1
}

export interface GameCallbacks {
  onToast: (toast: ToastPayload) => void;
  onBossIntro: (bossName: string) => void;
  onGameOver: (stats: RunEndSummary) => void;
  onVictory: (stats: RunEndSummary) => void;
  onStateDirty: () => void;
}

export interface RunEndSummary {
  won: boolean;
  seedText: string;
  isDaily: boolean;
  score: number;
  kills: number;
  elapsedSec: number;
  dimension: DimensionId;
  loopCount: number;
  itemsCount: number;
  charId: CharacterId;
  newUnlocks: CharacterId[];
}

function defaultSynergy(): SynergyFlags {
  return {
    homing: false,
    tripleShot: 0,
    bounce: 0,
    split: false,
    piercing: false,
    spectral: false,
    poison: false,
    explosive: false,
    chainLightning: false,
    stunChance: 0,
    vampire: false,
    timeLoopCrit: false,
    thorns: false,
    flying: false,
    xray: false,
    magnet: false,
    orbitals: 0,
    helperDrones: 0,
    blinkSlime: false,
    acidTrail: false,
    shrinkHitbox: false,
  };
}

export class GameEngine {
  meta: MetaSaveData;
  audio: AudioEngine;
  callbacks: GameCallbacks;

  rng = new SeededRng(1337);
  seedText = 'VEX404';
  isDaily = false;
  usedItemIds = new Set<string>();

  floor!: FloorData;
  currentRoomKey = '0,0';
  player!: PlayerState;

  projectiles: ProjectileEntity[] = [];
  beams: BeamEffect[] = [];
  bombs: BombEntity[] = [];
  puddles: HazardPuddle[] = [];
  particles: Particle[] = [];
  floatingTexts: FloatingText[] = [];
  minions: HelperMinion[] = [];
  blackHoles: BlackHoleEntity[] = [];

  running = false;
  paused = false;
  bossIntroTimer = 0;
  hitStopTimer = 0;
  shakeTimer = 0;
  shakeMag = 0;
  stasisTimer = 0;
  time = 0;
  elapsedSec = 0;
  score = 0;
  kills = 0;

  transition: RoomTransition | null = null;
  lockedTargetId: number | null = null;
  private doorCooldown = 0;
  private sawTickTimer = 0;
  private shopGreetingShown = new Set<string>();

  constructor(meta: MetaSaveData, audio: AudioEngine, callbacks: GameCallbacks) {
    this.meta = meta;
    this.audio = audio;
    this.callbacks = callbacks;
  }

  get room(): RoomData {
    return this.floor.rooms[this.currentRoomKey];
  }

  startNewRun(charId: CharacterId, seedText: string, isDaily = false): void {
    this.seedText = seedText.trim().toUpperCase() || 'VEX404';
    this.isDaily = isDaily;
    this.rng = new SeededRng(hashSeedText(this.seedText));
    this.usedItemIds = new Set<string>();
    this.score = 0;
    this.elapsedSec = 0;
    this.kills = 0;
    this.shopGreetingShown.clear();

    const cdef = CHARACTERS[charId];
    this.player = {
      charId,
      x: ROOM_WIDTH * 0.5,
      y: ROOM_HEIGHT * 0.5,
      vx: 0,
      vy: 0,
      aimX: 0,
      aimY: 1,
      facingX: 0,
      facingY: 1,
      radius: cdef.hitboxRadius,
      maxRedHearts: cdef.redHeartContainers * 2,
      redHearts: cdef.redHeartContainers * 2,
      shieldHearts: cdef.shieldHearts * 2,
      onlyShieldHearts: Boolean(cdef.onlyShieldHearts),
      damage: cdef.damage,
      fireRate: cdef.fireRate,
      shotSpeed: cdef.shotSpeed,
      range: cdef.range,
      moveSpeed: cdef.moveSpeed,
      luck: cdef.luck,
      projectileSize: 6.5,
      coins: cdef.startCoins,
      bombs: cdef.startBombs,
      keys: cdef.startKeys,
      activeItemId: cdef.startActiveId,
      activeCharge: cdef.startActiveId ? ACTIVE_BY_ID[cdef.startActiveId].maxCharge : 0,
      chipId: null,
      passiveIds: [],
      mutations: [],
      weaponOverride: 'none',
      synergy: defaultSynergy(),
      fireCooldown: 0,
      chargeRatio: 0,
      shotCounter: 0,
      killsForVamp: 0,
      invulnTimer: 0,
      blinkCooldown: 0,
      blinkMaxCooldown: cdef.blinkCooldown,
      blinkActiveTimer: 0,
      blinkDirX: 0,
      blinkDirY: 1,
      flaskBuffTimer: 0,
      roomDamageBoost: 0,
      hitSpeedBoost: 0,
      shopVoucherActive: false,
      sawX: ROOM_WIDTH * 0.5,
      sawY: ROOM_HEIGHT * 0.5,
      orbitalAngle: 0,
      droneFireTimer: 0,
      animTime: 0,
    };

    if (cdef.startActiveId) {
      this.usedItemIds.add(cdef.startActiveId);
      recordSeenItem(this.meta, cdef.startActiveId);
    }
    for (const pid of cdef.startPassiveIds) {
      this.applyPassiveItem(pid, true);
    }

    this.meta.totalRuns++;
    saveMeta(this.meta);

    this.buildFloor(1, 0);
    this.running = true;
    this.paused = false;
    this.audio.setMusicState(true, false);
    this.saveAutoSnapshot();
    this.callbacks.onStateDirty();
    this.callbacks.onToast({
      title: `DIMENSION ${this.floor.code}`,
      subtitle: this.floor.name,
      quote: cdef.quote,
      duration: 3.1,
    });
  }

  resumeFromSnapshot(snap: SavedRunSnapshot): void {
    this.seedText = snap.seedText;
    this.isDaily = snap.isDaily;
    this.rng = new SeededRng(snap.rngState);
    this.score = snap.score;
    this.elapsedSec = snap.elapsedSec;
    this.kills = snap.kills;
    this.player = snap.player;
    this.floor = snap.floor;
    this.currentRoomKey = snap.currentRoomKey;
    this.usedItemIds = new Set(snap.usedItemIds);
    this.clearTransientRoomEntities();
    this.running = true;
    this.paused = false;
    this.audio.setMusicState(true, this.room.type === 'boss' && !this.room.cleared);
    this.callbacks.onStateDirty();
  }

  continueEndlessLoop(): void {
    const nextLoop = this.floor.loopCount + 1;
    if (nextLoop > this.meta.bestLoopReached) {
      this.meta.bestLoopReached = nextLoop;
      saveMeta(this.meta);
    }
    this.buildFloor(1, nextLoop);
    this.running = true;
    this.paused = false;
    this.audio.setMusicState(true, false);
    this.saveAutoSnapshot();
    this.callbacks.onStateDirty();
    this.callbacks.onToast({
      title: `INSTABILER RISS +${nextLoop}`,
      subtitle: 'Gegner sind stärker · Behalte alle Synergien!',
      quote: '„Realität bricht auseinander? Perfekt, genau mein Wetter!“',
      duration: 3.4,
    });
  }

  private buildFloor(dimension: DimensionId, loopCount: number): void {
    this.floor = generateFloor(dimension, loopCount, this.rng, this.usedItemIds);
    this.currentRoomKey = this.floor.startKey;
    this.player.x = ROOM_WIDTH * 0.5;
    this.player.y = ROOM_HEIGHT * 0.5;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.sawX = this.player.x;
    this.player.sawY = this.player.y;
    this.player.roomDamageBoost = 0;
    this.clearTransientRoomEntities();
    if (dimension > this.meta.bestFloorReached) {
      this.meta.bestFloorReached = dimension;
      this.handlePossibleUnlocks();
      saveMeta(this.meta);
    }
  }

  private clearTransientRoomEntities(): void {
    this.projectiles = [];
    this.beams = [];
    this.bombs = [];
    this.puddles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.minions = [];
    this.blackHoles = [];
    this.stasisTimer = 0;
  }

  saveAutoSnapshot(): void {
    if (!this.running || !this.player || !this.floor) return;
    const snap: SavedRunSnapshot = {
      version: 1,
      seedText: this.seedText,
      isDaily: this.isDaily,
      rngState: this.rng.getState(),
      score: this.score,
      elapsedSec: this.elapsedSec,
      kills: this.kills,
      currentRoomKey: this.currentRoomKey,
      player: this.player,
      floor: this.floor,
      usedItemIds: Array.from(this.usedItemIds),
    };
    saveRunSnapshot(snap);
  }

  skipBossIntro(): void {
    if (this.bossIntroTimer > 0) {
      this.bossIntroTimer = 0;
    }
  }

  triggerBlink(): void {
    if (!this.running || this.paused || this.transition || this.bossIntroTimer > 0) return;
    const p = this.player;
    if (p.blinkCooldown > 0) return;

    let dx = p.vx;
    let dy = p.vy;
    const len = Math.hypot(dx, dy);
    if (len > 12) {
      dx /= len;
      dy /= len;
    } else {
      dx = p.facingX;
      dy = p.facingY;
    }

    p.blinkDirX = dx;
    p.blinkDirY = dy;
    p.blinkActiveTimer = 0.14;
    p.blinkCooldown = p.blinkMaxCooldown;
    p.invulnTimer = Math.max(p.invulnTimer, 0.24);
    this.audio.playBlink();
    this.spawnBurst(p.x, p.y, '#46e83a', 12, 110);

    if (p.synergy.blinkSlime) {
      this.puddles.push({
        x: p.x,
        y: p.y,
        radius: 24,
        ttl: 4.5,
        maxTtl: 4.5,
        fromPlayer: true,
        color: '#52e8ff',
        dps: 7,
      });
    }
  }

  triggerBomb(): void {
    if (!this.running || this.paused || this.transition || this.bossIntroTimer > 0) return;
    const p = this.player;
    if (p.bombs <= 0) {
      this.audio.playError();
      return;
    }
    p.bombs--;
    this.bombs.push({
      id: allocEntityId(),
      x: p.x,
      y: p.y,
      vx: p.vx * 0.25,
      vy: p.vy * 0.25,
      fuse: 1.55,
      maxFuse: 1.55,
      radius: 68,
      damage: 42 + this.floor.dimension * 8,
      fromPlayer: true,
    });
    this.audio.playBombPlace();
    this.callbacks.onStateDirty();
  }

  triggerActiveItem(): void {
    if (!this.running || this.paused || this.transition || this.bossIntroTimer > 0) return;
    const p = this.player;
    if (!p.activeItemId) return;
    const def = ACTIVE_BY_ID[p.activeItemId];
    if (!def || p.activeCharge < def.maxCharge) {
      this.audio.playError();
      return;
    }

    let consumed = true;
    switch (def.id) {
      case 'vex_flask':
        p.flaskBuffTimer = 6.5;
        this.addFloatingText(p.x, p.y - 16, 'PROST! +DMG', '#9aff4d', 1.15);
        this.spawnBurst(p.x, p.y, '#46e83a', 16, 130);
        this.audio.playPickup('item');
        break;
      case 'reroll_dice': {
        const ok = rerollRoomPedestals(this.room, this.rng, this.usedItemIds);
        if (!ok) {
          consumed = false;
          this.addFloatingText(p.x, p.y - 16, 'KEIN PODEST!', '#ff7e29', 1);
          this.audio.playError();
        } else {
          this.addFloatingText(p.x, p.y - 18, 'D-666 REROLL!', '#ff6b7a', 1.2);
          this.spawnBurst(ROOM_WIDTH * 0.5, ROOM_HEIGHT * 0.5, '#ff5c6c', 20, 150);
          this.audio.playSecretFound();
        }
        break;
      }
      case 'helper_box':
        for (let i = 0; i < 2; i++) {
          this.minions.push({
            id: allocEntityId(),
            kind: 'meeseek',
            x: p.x + (i === 0 ? -18 : 18),
            y: p.y,
            vx: 0,
            vy: 0,
            hp: 10,
            ttl: 12,
            color: '#4de4ff',
          });
        }
        this.addFloatingText(p.x, p.y - 18, 'SCHAU MICH AN!', '#3ad7f2', 1.1);
        this.audio.playPickup('item');
        break;
      case 'mini_blackhole':
        this.blackHoles.push({
          x: Math.max(60, Math.min(ROOM_WIDTH - 60, p.x + p.facingX * 70)),
          y: Math.max(60, Math.min(ROOM_HEIGHT - 60, p.y + p.facingY * 70)),
          ttl: 4.2,
          maxTtl: 4.2,
          radius: 135,
        });
        this.audio.playBlink();
        break;
      case 'shock_defib':
        p.shieldHearts = Math.min(12, p.shieldHearts + 2);
        for (const e of this.room.enemies) {
          this.damageEnemy(e, 18 + p.damage * 2, 0, 0, false);
          e.stunTimer = Math.max(e.stunTimer, 1.1);
        }
        this.triggerShake(0.22, 6);
        this.addFloatingText(p.x, p.y - 18, '10.000 VOLT!', '#57e3ff', 1.2);
        this.audio.playBeam();
        break;
      case 'scrap_magnet':
        p.shieldHearts = Math.min(12, p.shieldHearts + 1);
        for (const pk of this.room.pickups) {
          if (!pk.price && pk.kind !== 'chest_normal' && pk.kind !== 'chest_gold') {
            pk.x = p.x + this.rng.float(-10, 10);
            pk.y = p.y + this.rng.float(-10, 10);
          }
        }
        this.addFloatingText(p.x, p.y - 16, '+½ SCHILD', '#3ad7f2', 1.1);
        this.audio.playPickup('heart');
        break;
      case 'stasis_watch':
        this.stasisTimer = 4.2;
        this.addFloatingText(p.x, p.y - 18, 'ZEIT-STOPP!', '#f4cc3e', 1.25);
        this.audio.playSecretFound();
        break;
      case 'pocket_nuke':
        this.detonateExplosion(ROOM_WIDTH * 0.5, ROOM_HEIGHT * 0.5, 340, 85 + this.floor.dimension * 25, true, false);
        this.addFloatingText(p.x, p.y - 20, 'ATOM-BUMM!', '#ff7e29', 1.35);
        break;
    }

    if (consumed) {
      p.activeCharge = 0;
      this.callbacks.onStateDirty();
    }
  }

  triggerChip(): void {
    if (!this.running || this.paused || this.transition || this.bossIntroTimer > 0) return;
    const p = this.player;
    if (!p.chipId) {
      this.audio.playError();
      return;
    }
    const chip = CHIP_BY_ID[p.chipId];
    p.chipId = null;
    if (!chip) return;

    switch (chip.id) {
      case 'chip_teleport':
        this.currentRoomKey = this.floor.startKey;
        p.x = ROOM_WIDTH * 0.5;
        p.y = ROOM_HEIGHT * 0.5;
        this.clearTransientRoomEntities();
        this.audio.setMusicState(true, false);
        this.audio.playBlink();
        break;
      case 'chip_mutagen': {
        const roll = this.rng.int(0, 3);
        if (roll === 0) {
          if (p.onlyShieldHearts) p.shieldHearts += 2;
          else {
            p.maxRedHearts += 2;
            p.redHearts = Math.min(p.maxRedHearts, p.redHearts + 2);
          }
          this.addFloatingText(p.x, p.y - 18, 'MUTAGEN: +1 HERZ!', '#ef3f51', 1.2);
        } else if (roll === 1) {
          p.fireRate += 0.7;
          this.addFloatingText(p.x, p.y - 18, 'MUTAGEN: +FEUERRATE!', '#9aff4d', 1.2);
        } else if (roll === 2) {
          p.damage += 0.9;
          this.addFloatingText(p.x, p.y - 18, 'MUTAGEN: +SCHADEN!', '#f4cc3e', 1.2);
        } else {
          p.moveSpeed += 16;
          this.addFloatingText(p.x, p.y - 18, 'MUTAGEN: +SPEED!', '#3ad7f2', 1.2);
        }
        this.audio.playPickup('item');
        break;
      }
      case 'chip_voucher':
        p.shopVoucherActive = true;
        this.addFloatingText(p.x, p.y - 18, 'NÄCHSTER KAUF GRATIS!', '#f4cc3e', 1.1);
        this.audio.playPickup('coin');
        break;
      case 'chip_clones':
        for (let i = 0; i < 3; i++) {
          this.minions.push({
            id: allocEntityId(),
            kind: 'spider',
            x: p.x + Math.cos(i * 2.1) * 18,
            y: p.y + Math.sin(i * 2.1) * 18,
            vx: 0,
            vy: 0,
            hp: 8,
            ttl: 15,
            color: '#46e83a',
          });
        }
        this.audio.playPickup('item');
        break;
      case 'chip_shield':
        p.shieldHearts = Math.min(12, p.shieldHearts + 2);
        this.addFloatingText(p.x, p.y - 18, '+1 PLASMA-SCHILD!', '#3ad7f2', 1.2);
        this.audio.playPickup('heart');
        break;
      case 'chip_scan':
        for (const r of Object.values(this.floor.rooms)) {
          r.visited = true;
        }
        this.addFloatingText(p.x, p.y - 18, 'KARTE AUFGEDECKT!', '#7aff78', 1.15);
        this.audio.playSecretFound();
        break;
      case 'chip_rage':
        p.roomDamageBoost += 0.8;
        this.addFloatingText(p.x, p.y - 18, 'ZORN-SERUM! +80%', '#ff5266', 1.2);
        this.audio.playBeam();
        break;
      case 'chip_bombrain': {
        const targets = this.room.enemies.slice(0, 3);
        for (let i = 0; i < 3; i++) {
          const t = targets[i];
          const bx = t ? t.x : this.rng.float(80, ROOM_WIDTH - 80);
          const by = t ? t.y : this.rng.float(80, ROOM_HEIGHT - 80);
          this.bombs.push({
            id: allocEntityId(),
            x: bx,
            y: by,
            vx: 0,
            vy: 0,
            fuse: 0.75 + i * 0.2,
            maxFuse: 1.0,
            radius: 66,
            damage: 38 + this.floor.dimension * 10,
            fromPlayer: true,
          });
        }
        this.audio.playBombPlace();
        break;
      }
    }
    this.callbacks.onToast({
      title: chip.name,
      subtitle: chip.subtitle,
      quote: chip.quote,
      duration: 2.4,
    });
    this.callbacks.onStateDirty();
  }

  update(dtRaw: number, input: InputState): void {
    if (!this.running || this.paused) return;
    const dt = Math.min(dtRaw, 0.05);
    this.time += dt;

    if (this.bossIntroTimer > 0) {
      this.bossIntroTimer = Math.max(0, this.bossIntroTimer - dt);
      return;
    }

    if (this.transition) {
      this.transition.progress += dt / 0.22;
      if (this.transition.progress >= 1) {
        this.transition = null;
      }
      return;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    this.elapsedSec += dt;
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.doorCooldown > 0) this.doorCooldown = Math.max(0, this.doorCooldown - dt);
    if (this.stasisTimer > 0) this.stasisTimer = Math.max(0, this.stasisTimer - dt);

    this.updatePlayer(dt, input);
    this.updateOrbitalsAndDrones(dt);
    this.updateMinions(dt);
    this.updateBlackHoles(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateBombs(dt);
    this.updatePuddles(dt);
    this.updatePickupsAndPedestals(dt);
    this.updateEffects(dt);
    this.checkRoomClearAndDoors();
  }

  private effectiveDamage(): number {
    const p = this.player;
    let d = p.damage * (1 + p.roomDamageBoost);
    if (p.flaskBuffTimer > 0) d *= 1.65;
    return d;
  }

  private effectiveFireRate(): number {
    const p = this.player;
    let fr = p.fireRate;
    if (p.flaskBuffTimer > 0) fr *= 1.75;
    return Math.max(0.8, Math.min(12, fr));
  }

  private updatePlayer(dt: number, input: InputState): void {
    const p = this.player;
    p.animTime += dt;
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.blinkCooldown > 0) p.blinkCooldown = Math.max(0, p.blinkCooldown - dt);
    if (p.flaskBuffTimer > 0) p.flaskBuffTimer = Math.max(0, p.flaskBuffTimer - dt);
    if (p.hitSpeedBoost > 0) p.hitSpeedBoost = Math.max(0, p.hitSpeedBoost - dt);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);

    // Movement
    if (p.blinkActiveTimer > 0) {
      p.blinkActiveTimer = Math.max(0, p.blinkActiveTimer - dt);
      p.vx = p.blinkDirX * 480;
      p.vy = p.blinkDirY * 480;
      if (Math.random() < 0.7) {
        this.particles.push({
          x: p.x,
          y: p.y,
          vx: (Math.random() - 0.5) * 40,
          vy: (Math.random() - 0.5) * 40,
          size: 5,
          color: '#7cff57',
          ttl: 0.22,
          maxTtl: 0.22,
        });
      }
    } else {
      const tile = this.tileAtWorld(p.x, p.y);
      const slimeMult = !p.synergy.flying && tile === 'slime' ? 0.62 : 1;
      const speedBoost = p.hitSpeedBoost > 0 ? 1.32 : 1;
      const targetVx = input.moveX * p.moveSpeed * slimeMult * speedBoost;
      const targetVy = input.moveY * p.moveSpeed * slimeMult * speedBoost;
      const accel = 16;
      p.vx += (targetVx - p.vx) * Math.min(1, accel * dt);
      p.vy += (targetVy - p.vy) * Math.min(1, accel * dt);
      if (Math.hypot(input.moveX, input.moveY) > 0.15) {
        const len = Math.hypot(input.moveX, input.moveY);
        p.facingX = input.moveX / len;
        p.facingY = input.moveY / len;
      }
    }

    const canHover = p.synergy.flying || p.blinkActiveTimer > 0;
    this.moveCircleWithTiles(p, p.vx * dt, p.vy * dt, canHover, true);

    // Spike tile damage
    if (!canHover && this.tileAtWorld(p.x, p.y) === 'spikes') {
      this.damagePlayer(1);
    }

    // Pure Auto-Aim: automatically locks onto nearest visible enemy and fires!
    const target = this.findNearestEnemy(p.x, p.y);
    let wantFire = false;
    if (target) {
      this.lockedTargetId = target.id;
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      p.aimX = dx / d;
      p.aimY = dy / d;
      p.facingX = p.aimX;
      p.facingY = p.aimY;
      wantFire = true;
    } else {
      this.lockedTargetId = null;
    }

    // Weapon override behaviors (all seamless with pure Auto-Aim!)
    if (p.weaponOverride === 'saw') {
      this.updateSawbladeWeapon(dt, target);
    } else if (p.weaponOverride === 'beam') {
      const chargeSpeed = 1.15 * (this.effectiveFireRate() / 3.2);
      if (wantFire) {
        p.chargeRatio = Math.min(1, p.chargeRatio + dt * chargeSpeed);
        if (p.chargeRatio >= 1 && p.fireCooldown <= 0) {
          this.firePortalBeam();
          p.chargeRatio = 0;
          p.fireCooldown = 0.28;
        }
      } else {
        p.chargeRatio = Math.max(0, p.chargeRatio - dt * 2.5);
      }
    } else if (wantFire && p.fireCooldown <= 0) {
      if (p.weaponOverride === 'ring') {
        this.firePlasmaRing();
      } else {
        this.fireStandardShot();
      }
      p.fireCooldown = 1 / this.effectiveFireRate();
    }

    // Check dimension portal exit in cleared boss room
    if (this.room.portalExit?.active && this.room.cleared) {
      const d = Math.hypot(p.x - this.room.portalExit.x, p.y - this.room.portalExit.y);
      if (d < 24) {
        this.enterDimensionPortal();
      }
    }
  }

  private findNearestEnemy(x: number, y: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestDist = Infinity;
    for (const e of this.room.enemies) {
      if (e.burrowed) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private findNearestTarget(x: number, y: number): { x: number; y: number } | null {
    const e = this.findNearestEnemy(x, y);
    return e ? { x: e.x, y: e.y } : null;
  }

  private fireStandardShot(): void {
    const p = this.player;
    p.shotCounter++;
    const isTimeCrit = p.synergy.timeLoopCrit && p.shotCounter % 5 === 0;
    const count = 1 + p.synergy.tripleShot;
    const baseAngle = Math.atan2(p.aimY, p.aimX);
    const spread = count > 1 ? 0.21 : p.flaskBuffTimer > 0 ? (this.rng.next() - 0.5) * 0.16 : 0;

    for (let i = 0; i < count; i++) {
      const offset = count > 1 ? (i - (count - 1) / 2) * spread : spread;
      const ang = baseAngle + offset;
      const speed = p.shotSpeed;
      // Classic Binding of Isaac shot momentum!
      const vx = Math.cos(ang) * speed + p.vx * 0.26;
      const vy = Math.sin(ang) * speed + p.vy * 0.26;

      let color = '#46e83a';
      let core = '#d6ff75';
      if (isTimeCrit) {
        color = '#3ad7f2';
        core = '#ffffff';
      } else if (p.synergy.explosive) {
        color = '#ff7e29';
        core = '#ffe875';
      } else if (p.synergy.homing) {
        color = '#b2ff47';
        core = '#ffffff';
      } else if (p.synergy.poison || p.synergy.acidTrail) {
        color = '#9bf227';
        core = '#f2ff80';
      }

      const dmg = this.effectiveDamage() * (isTimeCrit ? 3 : 1);
      this.projectiles.push({
        id: allocEntityId(),
        fromPlayer: true,
        x: p.x + Math.cos(ang) * 11,
        y: p.y + Math.sin(ang) * 11,
        vx,
        vy,
        radius: p.projectileSize + (isTimeCrit ? 2.5 : 0),
        damage: dmg,
        rangeLeft: p.range,
        color,
        coreColor: core,
        homing: p.synergy.homing,
        bouncesLeft: p.synergy.bounce,
        piercing: p.synergy.piercing,
        spectral: p.synergy.spectral,
        poison: p.synergy.poison || p.synergy.acidTrail,
        explosive: p.synergy.explosive,
        split: p.synergy.split,
        chainLightning: p.synergy.chainLightning,
        stunChance: p.synergy.stunChance,
        isCrit: isTimeCrit,
        isFreeze: isTimeCrit,
        hitIds: [],
        age: 0,
      });
    }
    this.audio.playShot(isTimeCrit ? 1.35 : 0.94 + Math.random() * 0.14);
  }

  private firePlasmaRing(): void {
    const p = this.player;
    const count = 1 + (p.synergy.tripleShot > 0 ? 2 : 0);
    const baseAngle = Math.atan2(p.aimY, p.aimX);
    for (let i = 0; i < count; i++) {
      const off = count > 1 ? (i - 1) * 0.28 : 0;
      const ang = baseAngle + off;
      this.projectiles.push({
        id: allocEntityId(),
        fromPlayer: true,
        x: p.x + Math.cos(ang) * 12,
        y: p.y + Math.sin(ang) * 12,
        vx: Math.cos(ang) * (p.shotSpeed * 0.65) + p.vx * 0.18,
        vy: Math.sin(ang) * (p.shotSpeed * 0.65) + p.vy * 0.18,
        radius: 16,
        ringRadius: 16,
        isRing: true,
        damage: this.effectiveDamage() * 0.55,
        rangeLeft: p.range * 1.18,
        color: '#3ad7f2',
        coreColor: '#a8ff61',
        homing: p.synergy.homing,
        bouncesLeft: p.synergy.bounce,
        piercing: true,
        spectral: true,
        poison: p.synergy.poison || p.synergy.acidTrail,
        chainLightning: p.synergy.chainLightning,
        stunChance: p.synergy.stunChance,
        hitIds: [],
        age: 0,
      });
    }
    this.audio.playShot(0.75);
  }

  private firePortalBeam(): void {
    const p = this.player;
    const count = 1 + (p.synergy.tripleShot > 0 ? 2 : 0);
    const baseAngle = Math.atan2(p.aimY, p.aimX);
    const beamDmg = this.effectiveDamage() * 2.4;

    for (let i = 0; i < count; i++) {
      const off = count > 1 ? (i - 1) * 0.24 : 0;
      const ang = baseAngle + off;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);

      let endX = p.x + dx * 440;
      let endY = p.y + dy * 440;
      // Raycast to wall boundary
      for (let dist = 16; dist <= 460; dist += 10) {
        const sx = p.x + dx * dist;
        const sy = p.y + dy * dist;
        const t = this.tileAtWorld(sx, sy);
        if (t === 'wall') {
          endX = sx;
          endY = sy;
          break;
        }
        if (t === 'barrel') {
          this.hitBarrelAtWorld(sx, sy, beamDmg);
        }
      }

      // Optional homing bend toward nearest enemy near beam ray
      let midX: number | undefined;
      let midY: number | undefined;
      if (p.synergy.homing) {
        const nearest = this.findNearestTarget(p.x + dx * 110, p.y + dy * 110);
        if (nearest) {
          midX = nearest.x;
          midY = nearest.y;
        }
      }

      this.beams.push({
        x1: p.x + dx * 10,
        y1: p.y + dy * 10,
        x2: endX,
        y2: endY,
        midX,
        midY,
        color: p.synergy.poison ? '#b8ff38' : '#46e83a',
        width: 15,
        ttl: 0.24,
        maxTtl: 0.24,
        fromPlayer: true,
      });

      // Hit all enemies along the beam (or near homing bend)
      for (const e of [...this.room.enemies]) {
        if (e.burrowed) continue;
        const distToLine = this.pointToSegmentDist(e.x, e.y, p.x, p.y, endX, endY);
        const distToMid = midX !== undefined && midY !== undefined ? Math.hypot(e.x - midX, e.y - midY) : 999;
        if (distToLine < e.radius + 13 || distToMid < e.radius + 26) {
          this.damageEnemy(e, beamDmg, dx * 140, dy * 140, true);
          if (p.synergy.poison || p.synergy.acidTrail) e.poisonTimer = 3.5;
          if (p.synergy.explosive) {
            this.detonateExplosion(e.x, e.y, 44, beamDmg * 0.5, true, false);
          }
        }
      }
    }

    this.triggerShake(0.14, 4.5);
    this.audio.playBeam();
  }

  private updateSawbladeWeapon(dt: number, target: EnemyEntity | null): void {
    const p = this.player;
    let targetX = p.x + Math.cos(this.time * 3) * 30;
    let targetY = p.y + Math.sin(this.time * 3) * 30;
    if (target) {
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const reach = Math.min(d, 165);
      targetX = Math.max(TILE_SIZE + 8, Math.min(ROOM_WIDTH - TILE_SIZE - 8, p.x + (dx / d) * reach));
      targetY = Math.max(TILE_SIZE + 8, Math.min(ROOM_HEIGHT - TILE_SIZE - 8, p.y + (dy / d) * reach));
    }
    p.sawX += (targetX - p.sawX) * Math.min(1, 11 * dt);
    p.sawY += (targetY - p.sawY) * Math.min(1, 11 * dt);

    this.sawTickTimer -= dt;
    if (this.sawTickTimer <= 0) {
      this.sawTickTimer = 0.14;
      for (const e of [...this.room.enemies]) {
        if (e.burrowed) continue;
        if (Math.hypot(e.x - p.sawX, e.y - p.sawY) < e.radius + 18) {
          this.damageEnemy(e, this.effectiveDamage() * 0.65, (e.x - p.sawX) * 4, (e.y - p.sawY) * 4, false);
          if (p.synergy.poison || p.synergy.acidTrail) e.poisonTimer = 3;
          this.spawnBurst(p.sawX, p.sawY, '#ff9c33', 4, 80);
        }
      }
    }
  }

  private updateOrbitalsAndDrones(dt: number): void {
    const p = this.player;
    p.orbitalAngle += dt * 3.6;

    // Clone Head Orbitals block enemy projectiles and bite enemies!
    if (p.synergy.orbitals > 0) {
      for (let i = 0; i < p.synergy.orbitals; i++) {
        const ang = p.orbitalAngle + (i * Math.PI * 2) / p.synergy.orbitals;
        const ox = p.x + Math.cos(ang) * 30;
        const oy = p.y + Math.sin(ang) * 30;
        for (let pi = this.projectiles.length - 1; pi >= 0; pi--) {
          const pr = this.projectiles[pi];
          if (!pr.fromPlayer && Math.hypot(pr.x - ox, pr.y - oy) < pr.radius + 11) {
            this.spawnBurst(pr.x, pr.y, '#7bd8ee', 5, 70);
            this.projectiles.splice(pi, 1);
          }
        }
        for (const e of [...this.room.enemies]) {
          if (!e.burrowed && Math.hypot(e.x - ox, e.y - oy) < e.radius + 10) {
            this.damageEnemy(e, 14 * dt, 0, 0, false);
          }
        }
      }
    }

    // Mr. Fix Helper Drones fire at nearest enemy!
    if (p.synergy.helperDrones > 0) {
      p.droneFireTimer -= dt;
      if (p.droneFireTimer <= 0 && this.room.enemies.length > 0) {
        const target = this.findNearestTarget(p.x, p.y);
        if (target) {
          p.droneFireTimer = 0.62;
          for (let i = 0; i < p.synergy.helperDrones; i++) {
            const ang = -p.orbitalAngle * 0.7 + i * 2.4;
            const dx0 = p.x + Math.cos(ang) * 38;
            const dy0 = p.y + Math.sin(ang) * 38;
            const toAng = Math.atan2(target.y - dy0, target.x - dx0);
            this.projectiles.push({
              id: allocEntityId(),
              fromPlayer: true,
              x: dx0,
              y: dy0,
              vx: Math.cos(toAng) * 280,
              vy: Math.sin(toAng) * 280,
              radius: 4.5,
              damage: Math.max(2, this.effectiveDamage() * 0.45),
              rangeLeft: 240,
              color: '#3ad7f2',
              coreColor: '#ffffff',
              homing: p.synergy.homing,
              age: 0,
            });
          }
        }
      }
    }
  }

  private updateMinions(dt: number): void {
    for (let i = this.minions.length - 1; i >= 0; i--) {
      const m = this.minions[i];
      m.ttl -= dt;
      if (m.ttl <= 0) {
        this.minions.splice(i, 1);
        continue;
      }
      const target = this.findNearestTarget(m.x, m.y);
      if (target) {
        const ang = Math.atan2(target.y - m.y, target.x - m.x);
        const spd = m.kind === 'meeseek' ? 165 : 145;
        m.vx = Math.cos(ang) * spd;
        m.vy = Math.sin(ang) * spd;
      } else {
        m.vx *= 0.9;
        m.vy *= 0.9;
      }
      m.x = Math.max(TILE_SIZE + 8, Math.min(ROOM_WIDTH - TILE_SIZE - 8, m.x + m.vx * dt));
      m.y = Math.max(TILE_SIZE + 8, Math.min(ROOM_HEIGHT - TILE_SIZE - 8, m.y + m.vy * dt));

      for (const e of [...this.room.enemies]) {
        if (!e.burrowed && Math.hypot(e.x - m.x, e.y - m.y) < e.radius + 11) {
          if (m.kind === 'meeseek') {
            this.detonateExplosion(m.x, m.y, 58, 28 + this.player.damage * 3, true, false);
          } else {
            this.damageEnemy(e, 10 + this.player.damage * 1.5, 0, 0, false);
            this.spawnBurst(m.x, m.y, '#46e83a', 8, 90);
          }
          this.minions.splice(i, 1);
          break;
        }
      }
    }
  }

  private updateBlackHoles(dt: number): void {
    for (let i = this.blackHoles.length - 1; i >= 0; i--) {
      const bh = this.blackHoles[i];
      bh.ttl -= dt;
      if (bh.ttl <= 0) {
        this.blackHoles.splice(i, 1);
        continue;
      }
      for (const e of [...this.room.enemies]) {
        if (e.burrowed) continue;
        const dx = bh.x - e.x;
        const dy = bh.y - e.y;
        const d = Math.hypot(dx, dy);
        if (d < bh.radius && d > 4) {
          const pull = ENEMY_DEFS[e.kind].isBoss ? 55 : 155;
          e.x += (dx / d) * pull * dt;
          e.y += (dy / d) * pull * dt;
          if (d < 28) {
            this.damageEnemy(e, 22 * dt, 0, 0, false);
          }
        }
      }
      for (let pi = this.projectiles.length - 1; pi >= 0; pi--) {
        const pr = this.projectiles[pi];
        if (!pr.fromPlayer && Math.hypot(pr.x - bh.x, pr.y - bh.y) < bh.radius * 0.75) {
          this.projectiles.splice(pi, 1);
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const frozenWorld = this.stasisTimer > 0;
    const p = this.player;

    for (const e of [...this.room.enemies]) {
      const def = ENEMY_DEFS[e.kind];
      recordSeenEnemy(this.meta, e.kind);

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
      if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);

      // Poison DoT
      if (e.poisonTimer > 0) {
        e.poisonTimer -= dt;
        e.poisonTick -= dt;
        if (e.poisonTick <= 0) {
          e.poisonTick = 0.45;
          this.damageEnemy(e, Math.max(1.2, p.damage * 0.45), 0, 0, false);
          this.spawnBurst(e.x, e.y, '#99ff33', 3, 45);
          if (e.hp <= 0) continue;
        }
      }

      if (frozenWorld || e.stunTimer > 0 || e.freezeTimer > 0) {
        continue;
      }

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const toPlayerAngle = Math.atan2(dy, dx);
      e.facing = toPlayerAngle;

      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        if (e.telegraphTimer <= 0) {
          this.executeEnemyTelegraphedAction(e, toPlayerAngle);
        }
      } else {
        e.attackCooldown -= dt;
        e.stateTimer -= dt;
        this.runEnemyMovementAndDecision(e, def.speed, dx, dy, dist, toPlayerAngle, dt);
      }

      // Move enemy with tile collision
      const canFly = Boolean(def.flying || e.burrowed);
      this.moveCircleWithTiles(e, e.vx * dt, e.vy * dt, canFly, false);
      e.vx *= Math.pow(0.08, dt);
      e.vy *= Math.pow(0.08, dt);

      // Contact damage with player
      if (!e.burrowed && p.invulnTimer <= 0 && Math.hypot(p.x - e.x, p.y - e.y) < p.radius + e.radius - 2) {
        this.damagePlayer(def.contactDamage);
      }
    }
  }

  private runEnemyMovementAndDecision(
    e: EnemyEntity,
    spd: number,
    dx: number,
    dy: number,
    dist: number,
    ang: number,
    _dt: number
  ): void {
    switch (e.kind) {
      case 'lab_slime':
      case 'mini_slime':
        if (e.stateTimer <= 0) {
          e.stateTimer = e.kind === 'mini_slime' ? 0.55 : 0.9;
          const jitter = this.rng.float(-0.35, 0.35);
          e.vx = Math.cos(ang + jitter) * spd * 2.1;
          e.vy = Math.sin(ang + jitter) * spd * 2.1;
        }
        break;

      case 'acid_spitter':
        if (dist > 130) {
          e.vx = (dx / dist) * spd;
          e.vy = (dy / dist) * spd;
        } else if (dist < 75) {
          e.vx = -(dx / dist) * spd * 0.8;
          e.vy = -(dy / dist) * spd * 0.8;
        }
        if (e.attackCooldown <= 0) {
          e.telegraphType = 'shot';
          e.telegraphTimer = 0.42;
          e.attackCooldown = 2.0;
        }
        break;

      case 'head_crab':
        e.vx = (dx / dist) * spd * 0.85 + Math.cos(this.time * 7 + e.animSeed) * 42;
        e.vy = (dy / dist) * spd * 0.85 + Math.sin(this.time * 7 + e.animSeed) * 42;
        break;

      case 'flesh_turret':
        if (e.attackCooldown <= 0) {
          e.telegraphType = 'shot';
          e.telegraphTimer = 0.4;
          e.attackCooldown = 1.75;
        }
        break;

      case 'tentacle_worm':
        if (e.burrowed) {
          if (e.stateTimer <= 0) {
            e.telegraphType = 'burrow';
            e.telegraphX = Math.max(56, Math.min(ROOM_WIDTH - 56, this.player.x));
            e.telegraphY = Math.max(56, Math.min(ROOM_HEIGHT - 56, this.player.y));
            e.telegraphTimer = 0.65;
          }
        } else {
          if (e.attackCooldown <= 0) {
            e.burrowed = true;
            e.stateTimer = 0.7;
            e.attackCooldown = 2.6;
            this.spawnBurst(e.x, e.y, '#c95c78', 8, 70);
          }
        }
        break;

      case 'bureaucrat_bug':
        e.vx = (dx / dist) * spd * 0.7 + Math.cos(ang + Math.PI / 2) * 35;
        e.vy = (dy / dist) * spd * 0.7 + Math.sin(ang + Math.PI / 2) * 35;
        if (e.attackCooldown <= 0) {
          e.telegraphType = 'shot';
          e.telegraphTimer = 0.45;
          e.attackCooldown = 1.9;
        }
        break;

      case 'file_drone': {
        const orbitDir = e.animSeed > 50 ? 1 : -1;
        const desired = dist > 125 ? 0.55 : dist < 85 ? -0.55 : 0;
        e.vx = (dx / dist) * spd * desired + Math.cos(ang + orbitDir * Math.PI * 0.5) * spd;
        e.vy = (dy / dist) * spd * desired + Math.sin(ang + orbitDir * Math.PI * 0.5) * spd;
        if (e.attackCooldown <= 0) {
          e.telegraphType = 'shot';
          e.telegraphTimer = 0.36;
          e.attackCooldown = 1.7;
        }
        break;
      }

      case 'clone_vex':
        e.vx = (dx / dist) * spd * 0.72 + Math.sin(this.time * 4 + e.animSeed) * 44;
        e.vy = (dy / dist) * spd * 0.72 + Math.cos(this.time * 4 + e.animSeed) * 44;
        if (e.attackCooldown <= 0) {
          e.telegraphType = 'shot';
          e.telegraphTimer = 0.38;
          e.attackCooldown = 1.55;
        }
        break;

      case 'shield_guard':
        e.shieldAngle = ang;
        e.vx = (dx / dist) * spd;
        e.vy = (dy / dist) * spd;
        if (e.attackCooldown <= 0 && dist < 170) {
          e.telegraphType = 'shot';
          e.telegraphTimer = 0.42;
          e.attackCooldown = 2.2;
        }
        break;

      case 'boom_blob':
        e.vx = (dx / dist) * spd;
        e.vy = (dy / dist) * spd;
        break;

      // === BOSS 1: GLIBBER-REX 3000 & HALVES ===
      case 'boss_glibber':
      case 'boss_glibber_half':
        e.vx = (dx / dist) * spd * 0.85;
        e.vy = (dy / dist) * spd * 0.85;
        if (e.attackCooldown <= 0) {
          if (this.rng.chance(0.55)) {
            e.telegraphType = 'jump';
            e.telegraphX = Math.max(66, Math.min(ROOM_WIDTH - 66, this.player.x));
            e.telegraphY = Math.max(66, Math.min(ROOM_HEIGHT - 66, this.player.y));
            e.telegraphTimer = 0.55;
          } else {
            e.telegraphType = 'shot';
            e.telegraphTimer = 0.42;
          }
          e.attackCooldown = e.kind === 'boss_glibber_half' ? 1.55 : 1.85;
        }
        break;

      // === BOSS 2: MUTTER-CRONENBERG ===
      case 'boss_cronenberg':
        if (e.hp < e.maxHp * 0.55 && e.phase === 1) {
          e.phase = 2;
          this.addFloatingText(e.x, e.y - 34, 'PHASE 2: MUTATION!', '#ffe361', 1.25);
          this.triggerShake(0.25, 6);
        }
        e.vx = (dx / dist) * spd * (e.phase === 2 ? 1.15 : 0.75);
        e.vy = (dy / dist) * spd * (e.phase === 2 ? 1.15 : 0.75);
        if (e.attackCooldown <= 0) {
          const r = this.rng.next();
          if (r < 0.45) {
            e.telegraphType = 'shot';
            e.telegraphTimer = 0.45;
          } else if (r < 0.8) {
            e.telegraphType = 'laser';
            e.telegraphX = this.player.x;
            e.telegraphY = this.player.y;
            e.telegraphTimer = 0.65;
          } else {
            // Spawn a head_crab minion if < 4 enemies
            if (this.room.enemies.length < 4) {
              this.room.enemies.push(
                spawnEnemyEntity('head_crab', e.x + 24, e.y + 12, this.floor.loopCount, this.rng)
              );
              this.spawnBurst(e.x, e.y, '#e87898', 10, 90);
            }
          }
          e.attackCooldown = e.phase === 2 ? 1.35 : 1.75;
        }
        break;

      // === BOSS 3: OBER-BÜROKRAT & RAT DER VEXE ===
      case 'boss_bureaucrat':
        if (e.hp < e.maxHp * 0.55 && e.phase === 1) {
          e.phase = 2;
          this.addFloatingText(e.x, e.y - 34, 'PHASE 2: PORTAL-RAT!', '#46e83a', 1.3);
          this.triggerShake(0.3, 7);
          this.audio.playBossIntro();
        }
        e.vx = Math.cos(this.time * 1.4) * spd + (dx / dist) * spd * 0.35;
        e.vy = Math.sin(this.time * 1.7) * spd + (dy / dist) * spd * 0.35;
        if (e.attackCooldown <= 0) {
          if (e.phase === 2 && this.rng.chance(0.5)) {
            e.telegraphType = 'portal';
            e.telegraphTimer = 0.65;
          } else if (this.rng.chance(0.5)) {
            e.telegraphType = 'laser';
            e.telegraphX = this.player.x;
            e.telegraphY = this.player.y;
            e.telegraphTimer = 0.6;
          } else {
            e.telegraphType = 'shot';
            e.telegraphTimer = 0.42;
          }
          e.attackCooldown = e.phase === 2 ? 1.35 : 1.65;
        }
        break;
    }
  }

  private executeEnemyTelegraphedAction(e: EnemyEntity, ang: number): void {
    const t = e.telegraphType;
    e.telegraphType = undefined;

    if (t === 'shot') {
      if (e.kind === 'acid_spitter') {
        for (let i = -1; i <= 1; i++) {
          this.spawnEnemyBullet(e.x, e.y, ang + i * 0.24, 168, 5.5, '#b8f22c');
        }
      } else if (e.kind === 'flesh_turret') {
        const offset = e.phase % 2 === 0 ? Math.PI / 4 : 0;
        e.phase++;
        for (let i = 0; i < 4; i++) {
          this.spawnEnemyBullet(e.x, e.y, offset + (i * Math.PI) / 2, 155, 6, '#ff6378');
        }
      } else if (e.kind === 'bureaucrat_bug' || e.kind === 'shield_guard') {
        this.spawnEnemyBullet(e.x, e.y, ang, 210, 5.5, '#ff4d5a');
      } else if (e.kind === 'file_drone') {
        this.spawnEnemyBullet(e.x, e.y, ang - 0.14, 175, 5, '#f4cc3e');
        this.spawnEnemyBullet(e.x, e.y, ang + 0.14, 175, 5, '#f4cc3e');
      } else if (e.kind === 'clone_vex') {
        for (let i = -1; i <= 1; i++) {
          this.spawnEnemyBullet(e.x, e.y, ang + i * 0.18, 195, 5.5, '#46e83a');
        }
      } else if (e.kind === 'boss_glibber' || e.kind === 'boss_glibber_half') {
        const n = e.kind === 'boss_glibber' ? 8 : 6;
        for (let i = 0; i < n; i++) {
          this.spawnEnemyBullet(e.x, e.y, ang + (i * Math.PI * 2) / n, 155, 6.5, '#7cff47');
        }
      } else if (e.kind === 'boss_cronenberg') {
        const n = e.phase === 2 ? 12 : 8;
        const spin = this.time * 1.3;
        for (let i = 0; i < n; i++) {
          this.spawnEnemyBullet(e.x, e.y, spin + (i * Math.PI * 2) / n, 152, 6, '#ff5978');
        }
      } else if (e.kind === 'boss_bureaucrat') {
        for (let i = -2; i <= 2; i++) {
          this.spawnEnemyBullet(e.x, e.y, ang + i * 0.18, 195, 6, '#ff4d5a');
        }
      }
      this.audio.playShot(0.62);
    } else if (t === 'jump') {
      const tx = e.telegraphX ?? this.player.x;
      const ty = e.telegraphY ?? this.player.y;
      e.x = tx;
      e.y = ty;
      this.triggerShake(0.18, 5);
      this.puddles.push({
        x: e.x,
        y: e.y,
        radius: 26,
        ttl: 4.5,
        maxTtl: 4.5,
        fromPlayer: false,
        color: '#63e838',
        dps: 1,
      });
      const ringN = e.kind === 'boss_glibber' ? 10 : 6;
      for (let i = 0; i < ringN; i++) {
        this.spawnEnemyBullet(e.x, e.y, (i * Math.PI * 2) / ringN, 145, 6, '#94ff42');
      }
      this.spawnBurst(e.x, e.y, '#5ee838', 14, 130);
      this.audio.playExplosion();
    } else if (t === 'burrow') {
      e.burrowed = false;
      e.x = e.telegraphX ?? e.x;
      e.y = e.telegraphY ?? e.y;
      this.spawnBurst(e.x, e.y, '#d96c7e', 10, 100);
      for (let i = 0; i < 4; i++) {
        this.spawnEnemyBullet(e.x, e.y, (i * Math.PI) / 2 + Math.PI / 4, 150, 5.5, '#ff738f');
      }
      this.audio.playEnemyDie();
    } else if (t === 'laser') {
      const tx = e.telegraphX ?? this.player.x;
      const ty = e.telegraphY ?? this.player.y;
      const la = Math.atan2(ty - e.y, tx - e.x);
      const x2 = e.x + Math.cos(la) * 420;
      const y2 = e.y + Math.sin(la) * 420;
      this.beams.push({
        x1: e.x,
        y1: e.y,
        x2,
        y2,
        color: e.kind === 'boss_cronenberg' ? '#ff5978' : '#ff3d4d',
        width: 14,
        ttl: 0.28,
        maxTtl: 0.28,
        fromPlayer: false,
      });
      if (this.pointToSegmentDist(this.player.x, this.player.y, e.x, e.y, x2, y2) < this.player.radius + 9) {
        this.damagePlayer(1);
      }
      this.audio.playBeam();
    } else if (t === 'portal') {
      // Boss 3 Phase 2: 3 swirling green wall portals shoot inward across arena + boss teleports!
      const spots: Array<[number, number]> = [
        [52, this.rng.float(80, ROOM_HEIGHT - 80)],
        [ROOM_WIDTH - 52, this.rng.float(80, ROOM_HEIGHT - 80)],
        [this.rng.float(80, ROOM_WIDTH - 80), 52],
      ];
      for (const [px, py] of spots) {
        this.spawnBurst(px, py, '#46e83a', 12, 100);
        const pa = Math.atan2(this.player.y - py, this.player.x - px);
        this.spawnEnemyBullet(px, py, pa - 0.14, 185, 6, '#46e83a');
        this.spawnEnemyBullet(px, py, pa + 0.14, 185, 6, '#46e83a');
      }
      // Teleport boss away from player
      e.x = this.player.x > ROOM_WIDTH * 0.5 ? 110 : ROOM_WIDTH - 110;
      e.y = this.player.y > ROOM_HEIGHT * 0.5 ? 110 : ROOM_HEIGHT - 110;
      this.spawnBurst(e.x, e.y, '#46e83a', 14, 120);
      this.audio.playBlink();
    }
  }

  private spawnEnemyBullet(
    x: number,
    y: number,
    angle: number,
    speed: number,
    radius: number,
    color: string
  ): void {
    this.projectiles.push({
      id: allocEntityId(),
      fromPlayer: false,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius,
      damage: 1,
      rangeLeft: 380,
      color,
      coreColor: '#fff8db',
      age: 0,
    });
  }

  private updateProjectiles(dt: number): void {
    const frozenEnemies = this.stasisTimer > 0;
    const p = this.player;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      if (!pr.fromPlayer && frozenEnemies) continue;

      pr.age += dt;

      // Homing steering
      if (pr.fromPlayer && pr.homing) {
        const target = this.findNearestTarget(pr.x, pr.y);
        if (target) {
          const curSpd = Math.hypot(pr.vx, pr.vy) || 260;
          const desiredAng = Math.atan2(target.y - pr.y, target.x - pr.x);
          const curAng = Math.atan2(pr.vy, pr.vx);
          let diff = desiredAng - curAng;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const newAng = curAng + Math.max(-5.2 * dt, Math.min(5.2 * dt, diff));
          pr.vx = Math.cos(newAng) * curSpd;
          pr.vy = Math.sin(newAng) * curSpd;
        }
      }

      if (pr.isRing && pr.ringRadius !== undefined) {
        pr.ringRadius = Math.min(34, pr.ringRadius + dt * 22);
        pr.radius = pr.ringRadius;
      }

      const stepX = pr.vx * dt;
      const stepY = pr.vy * dt;
      pr.x += stepX;
      pr.y += stepY;
      pr.rangeLeft -= Math.hypot(stepX, stepY);

      // Acid trail synergy leaves mini puddles
      if (pr.fromPlayer && p.synergy.acidTrail && pr.age > 0.08 && Math.random() < 0.08) {
        this.puddles.push({
          x: pr.x,
          y: pr.y,
          radius: 14,
          ttl: 2.2,
          maxTtl: 2.2,
          fromPlayer: true,
          color: '#73f238',
          dps: 5,
        });
      }

      if (pr.rangeLeft <= 0) {
        this.onProjectileExpire(pr);
        this.projectiles.splice(i, 1);
        continue;
      }

      // Tile collision (walls, rocks, barrels)
      const tile = this.tileAtWorld(pr.x, pr.y);
      const hitsRock = !pr.spectral && (tile === 'rock' || tile === 'tinted_rock');
      const hitsBarrel = tile === 'barrel';

      if (hitsBarrel && pr.fromPlayer) {
        this.hitBarrelAtWorld(pr.x, pr.y, pr.damage);
      }

      if (tile === 'wall' || hitsRock || hitsBarrel) {
        if (pr.bouncesLeft && pr.bouncesLeft > 0 && tile !== 'barrel') {
          pr.bouncesLeft--;
          // Reflect axis based on previous position
          const prevTileX = this.tileAtWorld(pr.x - stepX, pr.y);
          if (prevTileX === 'wall' || prevTileX === 'rock' || prevTileX === 'tinted_rock') {
            pr.vy = -pr.vy;
            pr.y -= stepY * 1.5;
          } else {
            pr.vx = -pr.vx;
            pr.x -= stepX * 1.5;
          }
          this.spawnBurst(pr.x, pr.y, pr.color, 3, 55);
          continue;
        } else {
          this.onProjectileExpire(pr);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      // Entity collisions
      if (pr.fromPlayer) {
        let consumed = false;
        for (const e of [...this.room.enemies]) {
          if (e.burrowed) continue;
          if (pr.hitIds && pr.hitIds.includes(e.id)) continue;
          if (Math.hypot(e.x - pr.x, e.y - pr.y) < e.radius + pr.radius) {
            // Shield Guard frontal block check
            let blocked = false;
            if (e.kind === 'shield_guard' && e.shieldAngle !== undefined && !pr.piercing) {
              const incoming = Math.atan2(pr.y - e.y, pr.x - e.x);
              let diff = incoming - e.shieldAngle;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              if (Math.abs(diff) < 0.85) blocked = true;
            }

            if (blocked) {
              this.addFloatingText(e.x, e.y - 16, 'BLOCK!', '#3ad7f2', 0.9);
              this.spawnBurst(pr.x, pr.y, '#3ad7f2', 5, 80);
              this.audio.playUiClick();
              consumed = true;
              break;
            }

            const kb = 95 + pr.radius * 6;
            const len = Math.hypot(pr.vx, pr.vy) || 1;
            this.damageEnemy(e, pr.damage, (pr.vx / len) * kb, (pr.vy / len) * kb, Boolean(pr.isCrit));

            if (pr.poison) {
              e.poisonTimer = 3.5;
              this.puddles.push({
                x: e.x,
                y: e.y,
                radius: 19,
                ttl: 2.6,
                maxTtl: 2.6,
                fromPlayer: true,
                color: '#88f026',
                dps: 5,
              });
            }
            if (pr.isFreeze) {
              e.freezeTimer = Math.max(e.freezeTimer, 0.85);
            }
            if (pr.stunChance && Math.random() < pr.stunChance) {
              e.stunTimer = Math.max(e.stunTimer, 0.75);
              this.addFloatingText(e.x, e.y - 18, 'ABGELEHNT!', '#ff9b42', 0.85);
            }
            if (pr.chainLightning) {
              this.triggerChainLightning(e, pr.damage * 0.55);
            }
            if (pr.split) {
              for (const sAng of [-0.75, 0.75]) {
                const a = Math.atan2(pr.vy, pr.vx) + sAng;
                this.projectiles.push({
                  id: allocEntityId(),
                  fromPlayer: true,
                  x: pr.x,
                  y: pr.y,
                  vx: Math.cos(a) * 240,
                  vy: Math.sin(a) * 240,
                  radius: Math.max(3.5, pr.radius * 0.65),
                  damage: pr.damage * 0.5,
                  rangeLeft: 120,
                  color: pr.color,
                  coreColor: pr.coreColor,
                  hitIds: [e.id],
                  age: 0,
                });
              }
            }

            if (pr.isRing) {
              // Rings tick periodically instead of vanishing
              pr.hitIds?.push(e.id);
              window.setTimeout(() => {
                if (pr.hitIds) {
                  const idx = pr.hitIds.indexOf(e.id);
                  if (idx >= 0) pr.hitIds.splice(idx, 1);
                }
              }, 210);
            } else if (pr.piercing) {
              pr.hitIds?.push(e.id);
            } else {
              consumed = true;
              break;
            }
          }
        }
        // Knock bombs slightly if shot (authentic Isaac detail!)
        for (const b of this.bombs) {
          if (Math.hypot(b.x - pr.x, b.y - pr.y) < 15) {
            b.vx += pr.vx * 0.35;
            b.vy += pr.vy * 0.35;
          }
        }

        if (consumed) {
          this.onProjectileExpire(pr);
          this.projectiles.splice(i, 1);
        }
      } else {
        // Enemy bullet vs player
        if (p.invulnTimer <= 0 && Math.hypot(p.x - pr.x, p.y - pr.y) < p.radius + pr.radius - 1) {
          this.damagePlayer(1);
          this.spawnBurst(pr.x, pr.y, pr.color, 6, 80);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  private onProjectileExpire(pr: ProjectileEntity): void {
    this.spawnBurst(pr.x, pr.y, pr.color, 5, 65);
    if (pr.fromPlayer && pr.explosive) {
      this.detonateExplosion(pr.x, pr.y, 44, pr.damage * 0.85, true, false);
    }
  }

  private triggerChainLightning(source: EnemyEntity, dmg: number): void {
    let best: EnemyEntity | null = null;
    let bestD = 125;
    for (const other of this.room.enemies) {
      if (other.id === source.id || other.burrowed) continue;
      const d = Math.hypot(other.x - source.x, other.y - source.y);
      if (d < bestD) {
        bestD = d;
        best = other;
      }
    }
    if (best) {
      this.beams.push({
        x1: source.x,
        y1: source.y,
        x2: best.x,
        y2: best.y,
        color: '#3ad7f2',
        width: 5,
        ttl: 0.14,
        maxTtl: 0.14,
        fromPlayer: true,
      });
      this.damageEnemy(best, dmg, 0, 0, false);
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    dmg: number,
    kbX: number,
    kbY: number,
    isCrit: boolean
  ): void {
    const idx = this.room.enemies.findIndex((x) => x.id === e.id);
    if (idx < 0) return;

    const def = ENEMY_DEFS[e.kind];
    e.hp -= dmg;
    e.hitFlash = 0.11;
    const kbResist = def.isBoss ? 0.12 : 1;
    e.vx += kbX * kbResist;
    e.vy += kbY * kbResist;

    if (isCrit) {
      this.addFloatingText(e.x, e.y - 16, `KRIT! ${Math.round(dmg)}`, '#3ad7f2', 1.12);
    } else if (dmg >= 4) {
      this.addFloatingText(e.x + this.rng.float(-8, 8), e.y - 12, `${Math.round(dmg)}`, '#fff7d1', 0.86);
    }

    if (e.hp > 0) {
      // Boss 1 splits into TWO Glibber-Zwillinge at 50% HP!
      if (e.kind === 'boss_glibber' && e.hp <= e.maxHp * 0.5) {
        this.room.enemies.splice(idx, 1);
        this.spawnBurst(e.x, e.y, '#46e83a', 22, 160);
        this.addFloatingText(e.x, e.y - 24, 'ZELLTEILUNG!', '#d2ff4d', 1.3);
        this.triggerShake(0.24, 6);
        this.audio.playExplosion();
        this.room.enemies.push(
          spawnEnemyEntity('boss_glibber_half', e.x - 24, e.y, this.floor.loopCount, this.rng),
          spawnEnemyEntity('boss_glibber_half', e.x + 24, e.y, this.floor.loopCount, this.rng)
        );
        return;
      }
      this.audio.playEnemyHit();
      return;
    }

    // Enemy died!
    this.room.enemies.splice(idx, 1);
    this.kills++;
    this.meta.totalKills++;
    this.score += def.isBoss ? 500 * this.floor.dimension : 35 * this.floor.dimension;
    this.hitStopTimer = def.isBoss ? 0.08 : 0.025;
    this.triggerShake(def.isBoss ? 0.35 : 0.08, def.isBoss ? 8 : 2.5);
    this.spawnBurst(e.x, e.y, def.primaryColor, def.isBoss ? 30 : 12, def.isBoss ? 180 : 115);
    this.audio.playEnemyDie();

    // Vampire parasite heal
    if (this.player.synergy.vampire) {
      this.player.killsForVamp++;
      if (this.player.killsForVamp >= 10) {
        this.player.killsForVamp = 0;
        if (!this.player.onlyShieldHearts && this.player.redHearts < this.player.maxRedHearts) {
          this.player.redHearts = Math.min(this.player.maxRedHearts, this.player.redHearts + 1);
          this.addFloatingText(this.player.x, this.player.y - 16, '+½ ❤', '#ef3f51', 1.0);
        }
      }
    }

    // Special death behaviors
    if (e.kind === 'lab_slime') {
      this.room.enemies.push(
        spawnEnemyEntity('mini_slime', e.x - 10, e.y, this.floor.loopCount, this.rng),
        spawnEnemyEntity('mini_slime', e.x + 10, e.y, this.floor.loopCount, this.rng)
      );
    } else if (e.kind === 'boom_blob') {
      this.detonateExplosion(e.x, e.y, 58, 22, false, true);
    }

    // Small drop chance on normal enemies
    if (!def.isBoss && this.rng.chance(0.14 + this.player.luck * 0.03)) {
      const r = this.rng.next();
      const kind: PickupEntity['kind'] =
        r < 0.55 ? 'coin' : r < 0.78 ? 'heart_half' : r < 0.9 ? 'bomb' : 'key';
      this.room.pickups.push({
        id: allocEntityId(),
        kind,
        x: e.x,
        y: e.y,
        vx: this.rng.float(-35, 35),
        vy: this.rng.float(-35, 35),
        bobPhase: this.rng.float(0, 6),
      });
    }

    this.handlePossibleUnlocks();
  }

  private damagePlayer(halfHearts: number): void {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    p.invulnTimer = 1.05;
    if (p.synergy.blinkSlime) p.hitSpeedBoost = 1.6;

    let rem = halfHearts;
    if (p.shieldHearts > 0) {
      const absorbed = Math.min(p.shieldHearts, rem);
      p.shieldHearts -= absorbed;
      rem -= absorbed;
    }
    if (rem > 0) {
      p.redHearts = Math.max(0, p.redHearts - rem);
      this.floor.tookRedDamageOnFloor = true;
    }

    this.triggerShake(0.24, 7);
    this.hitStopTimer = 0.05;
    this.spawnBurst(p.x, p.y, '#ef3f51', 14, 120);
    this.addFloatingText(p.x, p.y - 18, 'AUTSCH!', '#ef3f51', 1.15);
    this.audio.playPlayerHit();

    if (p.synergy.thorns) {
      for (const e of [...this.room.enemies]) {
        if (!e.burrowed && Math.hypot(e.x - p.x, e.y - p.y) < 105) {
          this.damageEnemy(e, 14 + p.damage * 2, (e.x - p.x) * 3, (e.y - p.y) * 3, false);
        }
      }
      this.spawnBurst(p.x, p.y, '#b7ff4a', 14, 150);
    }

    this.callbacks.onStateDirty();

    if (p.redHearts + p.shieldHearts <= 0) {
      this.endRun(false);
    }
  }

  private updateBombs(dt: number): void {
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.fuse -= dt;
      this.moveCircleWithTiles(
        { x: b.x, y: b.y, radius: 10 },
        b.vx * dt,
        b.vy * dt,
        false,
        false,
        (nx, ny) => {
          b.x = nx;
          b.y = ny;
        }
      );
      b.vx *= Math.pow(0.05, dt);
      b.vy *= Math.pow(0.05, dt);

      if (b.fuse <= 0) {
        this.bombs.splice(i, 1);
        this.detonateExplosion(b.x, b.y, b.radius, b.damage, b.fromPlayer, true);
      }
    }
  }

  private detonateExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    _fromPlayer: boolean,
    canHurtPlayer: boolean
  ): void {
    this.triggerShake(0.28, 8);
    this.spawnBurst(x, y, '#ff7e29', 24, 175);
    this.spawnBurst(x, y, '#ffe052', 12, 110);
    this.addFloatingText(x, y - 14, 'BUMM!', '#ffe052', 1.25);
    this.audio.playExplosion();

    // Damage enemies in radius
    for (const e of [...this.room.enemies]) {
      if (e.burrowed) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < radius + e.radius) {
        const ang = Math.atan2(e.y - y, e.x - x);
        this.damageEnemy(e, damage, Math.cos(ang) * 200, Math.sin(ang) * 200, false);
      }
    }

    // Hurt player if close
    if (canHurtPlayer && Math.hypot(this.player.x - x, this.player.y - y) < radius * 0.72) {
      this.damagePlayer(2);
    }

    // Destroy rocks, tinted rocks & chain-explode barrels
    for (let r = 1; r < ROOM_ROWS - 1; r++) {
      for (let c = 1; c < ROOM_COLS - 1; c++) {
        const tx = c * TILE_SIZE + TILE_SIZE * 0.5;
        const ty = r * TILE_SIZE + TILE_SIZE * 0.5;
        if (Math.hypot(tx - x, ty - y) <= radius + 16) {
          const tile = this.room.tiles[r][c];
          if (tile === 'rock' || tile === 'tinted_rock') {
            this.room.tiles[r][c] = 'floor';
            this.spawnBurst(tx, ty, tile === 'tinted_rock' ? '#57e3ff' : '#8da398', 10, 100);
            if (tile === 'tinted_rock') {
              this.room.pickups.push(
                { id: allocEntityId(), kind: 'shield_heart', x: tx - 8, y: ty, vx: -30, vy: 0, bobPhase: 0 },
                {
                  id: allocEntityId(),
                  kind: this.rng.chance(0.5) ? 'key' : 'bomb',
                  x: tx + 8,
                  y: ty,
                  vx: 30,
                  vy: 0,
                  bobPhase: 1,
                }
              );
            }
          } else if (tile === 'barrel') {
            this.room.tiles[r][c] = 'floor';
            delete this.room.barrelHp[`${c},${r}`];
            this.puddles.push({
              x: tx,
              y: ty,
              radius: 30,
              ttl: 5,
              maxTtl: 5,
              fromPlayer: true,
              color: '#88f026',
              dps: 8,
            });
          }
        }
      }
    }

    // Blow up Shop Reroll Machine for free reroll + coins!
    if (this.room.hasRerollMachine && !this.room.rerollBroken) {
      const mx = 8.4 * TILE_SIZE;
      const my = 3.2 * TILE_SIZE;
      if (Math.hypot(mx - x, my - y) <= radius + 18) {
        this.room.rerollBroken = true;
        rerollRoomPedestals(this.room, this.rng, this.usedItemIds);
        for (let k = 0; k < 3; k++) {
          this.room.pickups.push({
            id: allocEntityId(),
            kind: 'coin',
            x: mx,
            y: my,
            vx: this.rng.float(-70, 70),
            vy: this.rng.float(-70, 70),
            bobPhase: k,
          });
        }
        this.addFloatingText(mx, my - 12, 'GRATIS REROLL!', '#f4cc3e', 1.1);
      }
    }

    // Check hidden secret doors along walls!
    const doorCenters: Record<Dir, { x: number; y: number }> = {
      N: { x: ROOM_WIDTH * 0.5, y: TILE_SIZE * 0.6 },
      S: { x: ROOM_WIDTH * 0.5, y: ROOM_HEIGHT - TILE_SIZE * 0.6 },
      W: { x: TILE_SIZE * 0.6, y: ROOM_HEIGHT * 0.5 },
      E: { x: ROOM_WIDTH - TILE_SIZE * 0.6, y: ROOM_HEIGHT * 0.5 },
    };
    for (const dir of ['N', 'S', 'W', 'E'] as Dir[]) {
      const door = this.room.doors[dir];
      if (door && door.hidden) {
        const dc = doorCenters[dir];
        if (Math.hypot(dc.x - x, dc.y - y) <= radius + 34) {
          door.hidden = false;
          door.open = this.room.cleared;
          const neighbor = this.floor.rooms[door.targetKey];
          const opp = neighbor?.doors[DIR_OFFSET[dir].opp];
          if (opp) {
            opp.hidden = false;
            opp.open = true;
          }
          this.meta.secretsBombed++;
          saveMeta(this.meta);
          this.audio.playSecretFound();
          this.callbacks.onToast({
            title: 'GEHEIMRAUM ENTDECKT!',
            subtitle: 'Die Wand bröckelt ins nächste Zwischen-Universum',
            quote: pickRandom(SECRET_FOUND_QUOTES),
            duration: 2.8,
          });
          this.callbacks.onStateDirty();
        }
      }
    }
  }

  private hitBarrelAtWorld(x: number, y: number, dmg: number): void {
    const c = Math.floor(x / TILE_SIZE);
    const r = Math.floor(y / TILE_SIZE);
    const key = `${c},${r}`;
    if (this.room.tiles[r]?.[c] !== 'barrel') return;
    this.room.barrelHp[key] = (this.room.barrelHp[key] ?? 8) - dmg;
    this.spawnBurst(c * TILE_SIZE + 20, r * TILE_SIZE + 20, '#99f227', 4, 60);
    if (this.room.barrelHp[key] <= 0) {
      this.room.tiles[r][c] = 'floor';
      delete this.room.barrelHp[key];
      const bx = c * TILE_SIZE + 20;
      const by = r * TILE_SIZE + 20;
      this.detonateExplosion(bx, by, 62, 26, true, true);
      this.puddles.push({
        x: bx,
        y: by,
        radius: 30,
        ttl: 5,
        maxTtl: 5,
        fromPlayer: true,
        color: '#88f026',
        dps: 8,
      });
    }
  }

  private updatePuddles(dt: number): void {
    const p = this.player;
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const pd = this.puddles[i];
      pd.ttl -= dt;
      if (pd.ttl <= 0) {
        this.puddles.splice(i, 1);
        continue;
      }
      if (pd.fromPlayer) {
        for (const e of [...this.room.enemies]) {
          if (!e.burrowed && !ENEMY_DEFS[e.kind].flying && Math.hypot(e.x - pd.x, e.y - pd.y) < pd.radius + e.radius) {
            this.damageEnemy(e, pd.dps * dt, 0, 0, false);
          }
        }
      } else {
        if (!p.synergy.flying && p.blinkActiveTimer <= 0 && Math.hypot(p.x - pd.x, p.y - pd.y) < pd.radius) {
          this.damagePlayer(1);
        }
      }
    }
  }

  private updatePickupsAndPedestals(dt: number): void {
    const p = this.player;

    // Shop Reroll Machine interaction by walking up to it
    if (this.room.hasRerollMachine && !this.room.rerollBroken) {
      const mx = 8.4 * TILE_SIZE;
      const my = 3.2 * TILE_SIZE;
      const cost = this.room.rerollCost ?? 5;
      if (Math.hypot(p.x - mx, p.y - my) < 22 && p.coins >= cost && this.doorCooldown <= 0) {
        if (rerollRoomPedestals(this.room, this.rng, this.usedItemIds)) {
          p.coins -= cost;
          this.room.rerollCost = cost + 2;
          this.doorCooldown = 0.8;
          this.addFloatingText(mx, my - 16, 'SHOP REROLL!', '#f4cc3e', 1.1);
          this.audio.playPickup('coin');
          this.callbacks.onStateDirty();
        }
      }
    }

    // Pickups
    for (let i = this.room.pickups.length - 1; i >= 0; i--) {
      const pk = this.room.pickups[i];
      pk.bobPhase += dt * 4;
      pk.x = Math.max(TILE_SIZE + 12, Math.min(ROOM_WIDTH - TILE_SIZE - 12, pk.x + pk.vx * dt));
      pk.y = Math.max(TILE_SIZE + 12, Math.min(ROOM_HEIGHT - TILE_SIZE - 12, pk.y + pk.vy * dt));
      pk.vx *= Math.pow(0.05, dt);
      pk.vy *= Math.pow(0.05, dt);

      if (p.synergy.magnet && !pk.price && pk.kind !== 'chest_normal' && pk.kind !== 'chest_gold') {
        const dx = p.x - pk.x;
        const dy = p.y - pk.y;
        const d = Math.hypot(dx, dy);
        if (d < 130 && d > 4) {
          pk.x += (dx / d) * 145 * dt;
          pk.y += (dy / d) * 145 * dt;
        }
      }

      if (Math.hypot(p.x - pk.x, p.y - pk.y) < p.radius + 13) {
        if (this.tryCollectPickup(pk)) {
          this.room.pickups.splice(i, 1);
          this.callbacks.onStateDirty();
        }
      }
    }

    // Pedestals
    for (const ped of this.room.pedestals) {
      if (ped.taken) continue;
      if (Math.hypot(p.x - ped.x, p.y - ped.y) < p.radius + 16) {
        this.tryCollectPedestal(ped);
      }
    }
  }

  private tryCollectPickup(pk: PickupEntity): boolean {
    const p = this.player;

    // Shop price check
    if (pk.price && pk.price > 0) {
      if (p.shopVoucherActive) {
        p.shopVoucherActive = false;
        this.addFloatingText(pk.x, pk.y - 16, 'GRATIS!', '#f4cc3e', 1.1);
      } else if (p.coins >= pk.price) {
        p.coins -= pk.price;
      } else {
        return false;
      }
    }

    switch (pk.kind) {
      case 'coin':
        p.coins += 1;
        this.score += 10;
        this.audio.playPickup('coin');
        this.addFloatingText(pk.x, pk.y - 10, '+1 ◉', '#f4cc3e', 0.9);
        return true;
      case 'coin_5':
        p.coins += 5;
        this.score += 45;
        this.audio.playPickup('coin');
        this.addFloatingText(pk.x, pk.y - 10, '+5 ◉', '#f4cc3e', 1.1);
        return true;
      case 'bomb':
        p.bombs += 1;
        this.audio.playPickup('key');
        this.addFloatingText(pk.x, pk.y - 10, '+1 BOMBE', '#ff7e29', 0.9);
        return true;
      case 'key':
        p.keys += 1;
        this.audio.playPickup('key');
        this.addFloatingText(pk.x, pk.y - 10, '+1 ZELLE', '#3ad7f2', 0.9);
        return true;
      case 'heart_full':
      case 'heart_half': {
        if (p.onlyShieldHearts || p.redHearts >= p.maxRedHearts) {
          // Refund shop coins if we couldn't heal
          if (pk.price) p.coins += pk.price;
          return false;
        }
        const amt = pk.kind === 'heart_full' ? 2 : 1;
        p.redHearts = Math.min(p.maxRedHearts, p.redHearts + amt);
        this.audio.playPickup('heart');
        this.addFloatingText(pk.x, pk.y - 10, amt === 2 ? '+1 ❤' : '+½ ❤', '#ef3f51', 0.95);
        return true;
      }
      case 'shield_heart':
        if (p.shieldHearts >= 12) {
          if (pk.price) p.coins += pk.price;
          return false;
        }
        p.shieldHearts = Math.min(12, p.shieldHearts + 2);
        this.audio.playPickup('heart');
        this.addFloatingText(pk.x, pk.y - 10, '+1 SCHILD', '#3ad7f2', 1.0);
        return true;
      case 'chip': {
        const cid = pk.chipId ?? this.rng.pick(CHIPS).id;
        const old = p.chipId;
        p.chipId = cid;
        const cdef = CHIP_BY_ID[cid];
        this.audio.playPickup('key');
        this.addFloatingText(pk.x, pk.y - 12, cdef.shortName, '#f4cc3e', 1.0);
        if (old && old !== cid) {
          // Drop previous chip nearby
          this.room.pickups.push({
            id: allocEntityId(),
            kind: 'chip',
            chipId: old,
            x: pk.x + 26,
            y: pk.y,
            vx: 45,
            vy: 0,
            bobPhase: 0,
          });
        }
        return true;
      }
      case 'chest_normal':
      case 'chest_gold': {
        // Glitch room center chest triggers 2 waves!
        if (this.room.type === 'glitch' && this.room.glitchWave === 0) {
          this.room.glitchWave = 1;
          this.room.cleared = false;
          this.lockRoomDoors();
          this.room.enemies.push(
            ...createWaveEnemies(this.floor.dimension, this.floor.loopCount, 1, this.rng)
          );
          this.callbacks.onToast({
            title: 'GLITCH-ARENA AKTIV!',
            subtitle: 'Welle 1 / 2 — Besiege alle Anomalien!',
            quote: pickRandom(GLITCH_START_QUOTES),
            duration: 2.8,
          });
          this.audio.playBossIntro();
          return true;
        }
        if (pk.kind === 'chest_gold' && !pk.opened) {
          if (p.keys <= 0) {
            if (this.doorCooldown <= 0) {
              this.doorCooldown = 0.7;
              this.addFloatingText(pk.x, pk.y - 14, 'BRAUCHT 1 ⚡', '#3ad7f2', 0.95);
              this.audio.playError();
            }
            return false;
          }
          p.keys--;
        }
        this.spawnBurst(pk.x, pk.y, '#f4cc3e', 16, 120);
        this.audio.playPickup('item');
        if (pk.kind === 'chest_gold' && this.rng.chance(0.55)) {
          const rolled = rollItemFromPool('treasure', this.rng, this.usedItemIds, true);
          this.room.pedestals.push({
            id: allocEntityId(),
            x: pk.x,
            y: pk.y,
            itemKind: rolled.itemKind,
            itemId: rolled.itemId,
            taken: false,
          });
        } else {
          for (let k = 0; k < 3; k++) spawnShopRestock(this.room, this.rng);
        }
        return true;
      }
    }
  }

  private tryCollectPedestal(ped: PedestalEntity): void {
    const p = this.player;

    if (ped.priceCoins && ped.priceCoins > 0) {
      if (p.shopVoucherActive) {
        p.shopVoucherActive = false;
      } else if (p.coins >= ped.priceCoins) {
        p.coins -= ped.priceCoins;
      } else {
        return;
      }
    }

    if (ped.priceHearts && ped.priceHearts > 0) {
      if (p.onlyShieldHearts) {
        const shieldCost = ped.priceHearts * 4; // 2 shield hearts per container
        if (p.shieldHearts <= shieldCost) return;
        p.shieldHearts -= shieldCost;
      } else {
        const redCost = ped.priceHearts * 2;
        if (p.maxRedHearts < redCost) return;
        p.maxRedHearts -= redCost;
        p.redHearts = Math.min(p.redHearts, p.maxRedHearts);
        if (p.redHearts + p.shieldHearts <= 0) {
          p.shieldHearts = 2; // Mercy 1 shield heart on pact so you can survive bold plays
        }
      }
      this.triggerShake(0.22, 6);
      this.spawnBurst(ped.x, ped.y, '#ef3f51', 18, 130);
    }

    ped.taken = true;
    this.score += 120;
    recordSeenItem(this.meta, ped.itemId);
    this.audio.playPickup('item');
    this.spawnBurst(ped.x, ped.y, '#46e83a', 20, 140);

    if (ped.itemKind === 'passive') {
      this.applyPassiveItem(ped.itemId, false);
    } else {
      const def = ACTIVE_BY_ID[ped.itemId];
      const oldActive = p.activeItemId;
      p.activeItemId = ped.itemId;
      p.activeCharge = def.maxCharge;
      this.callbacks.onToast({
        title: `${def.icon} ${def.name}`,
        subtitle: def.subtitle,
        quote: def.quote,
        duration: 3.4,
      });
      if (oldActive && oldActive !== ped.itemId) {
        // Put old active back on pedestal shifted slightly so you can swap back
        this.room.pedestals.push({
          id: allocEntityId(),
          x: ped.x + 34,
          y: ped.y + 24,
          itemKind: 'active',
          itemId: oldActive,
          taken: false,
        });
      }
    }
    this.callbacks.onStateDirty();
  }

  private applyPassiveItem(itemId: string, silent: boolean): void {
    const def = PASSIVE_BY_ID[itemId];
    if (!def) return;
    const p = this.player;
    p.passiveIds.push(itemId);
    recordSeenItem(this.meta, itemId);

    if (def.mutation && !p.mutations.includes(def.mutation)) {
      p.mutations.push(def.mutation);
    }
    if (def.weaponOverride) {
      p.weaponOverride = def.weaponOverride;
    }
    if (def.synergy) {
      const s = def.synergy;
      if (s.homing) p.synergy.homing = true;
      if (s.tripleShot) p.synergy.tripleShot += s.tripleShot;
      if (s.bounce) p.synergy.bounce += s.bounce;
      if (s.split) p.synergy.split = true;
      if (s.piercing) p.synergy.piercing = true;
      if (s.spectral) p.synergy.spectral = true;
      if (s.poison) p.synergy.poison = true;
      if (s.explosive) p.synergy.explosive = true;
      if (s.chainLightning) p.synergy.chainLightning = true;
      if (s.stunChance) p.synergy.stunChance = Math.min(0.65, p.synergy.stunChance + s.stunChance);
      if (s.vampire) p.synergy.vampire = true;
      if (s.timeLoopCrit) p.synergy.timeLoopCrit = true;
      if (s.thorns) p.synergy.thorns = true;
      if (s.flying) p.synergy.flying = true;
      if (s.xray) p.synergy.xray = true;
      if (s.magnet) p.synergy.magnet = true;
      if (s.orbitals) p.synergy.orbitals += s.orbitals;
      if (s.helperDrones) p.synergy.helperDrones += s.helperDrones;
      if (s.blinkSlime) p.synergy.blinkSlime = true;
      if (s.acidTrail) p.synergy.acidTrail = true;
      if (s.shrinkHitbox) {
        p.synergy.shrinkHitbox = true;
        p.radius = Math.max(7, p.radius - 2.5);
      }
    }
    if (def.stats) {
      const st = def.stats;
      if (st.maxRedHearts) {
        if (p.onlyShieldHearts) {
          p.shieldHearts = Math.min(12, p.shieldHearts + st.maxRedHearts);
        } else {
          p.maxRedHearts = Math.min(16, p.maxRedHearts + st.maxRedHearts);
          p.redHearts = Math.min(p.maxRedHearts, p.redHearts + st.maxRedHearts);
        }
      }
      if (st.healRed && !p.onlyShieldHearts) {
        p.redHearts = Math.min(p.maxRedHearts, p.redHearts + st.healRed);
      }
      if (st.shieldHearts) p.shieldHearts = Math.min(12, p.shieldHearts + st.shieldHearts);
      if (st.damage) p.damage += st.damage;
      if (st.damageMult) p.damage *= st.damageMult;
      if (st.fireRate) p.fireRate = Math.max(1.1, p.fireRate + st.fireRate);
      if (st.shotSpeed) p.shotSpeed = Math.max(180, p.shotSpeed + st.shotSpeed);
      if (st.range) p.range += st.range;
      if (st.moveSpeed) p.moveSpeed = Math.min(230, p.moveSpeed + st.moveSpeed);
      if (st.luck) p.luck += st.luck;
      if (st.projectileSize) p.projectileSize = Math.min(14, p.projectileSize + st.projectileSize);
      if (st.coins) p.coins += st.coins;
      if (st.bombs) p.bombs += st.bombs;
      if (st.keys) p.keys += st.keys;
    }

    if (!silent) {
      this.callbacks.onToast({
        title: `${def.icon} ${def.name}`,
        subtitle: def.subtitle,
        quote: def.quote,
        duration: 3.4,
      });
    }
  }

  private lockRoomDoors(): void {
    for (const d of Object.values(this.room.doors)) {
      if (d) d.open = false;
    }
  }

  private checkRoomClearAndDoors(): void {
    const r = this.room;

    // Glitch Arena wave 2 trigger
    if (r.type === 'glitch' && r.glitchWave === 1 && r.enemies.length === 0) {
      r.glitchWave = 2;
      r.enemies.push(...createWaveEnemies(this.floor.dimension, this.floor.loopCount, 2, this.rng));
      this.addFloatingText(ROOM_WIDTH * 0.5, 110, 'WELLE 2 / 2!', '#ff7e29', 1.3);
      this.audio.playDoorOpen();
      return;
    }

    if (!r.cleared && r.enemies.length === 0) {
      r.cleared = true;
      for (const d of Object.values(r.doors)) {
        if (d && !d.locked && !d.hidden) d.open = true;
      }
      this.audio.playDoorOpen();

      // Recharge active item +1
      if (this.player.activeItemId) {
        const adef = ACTIVE_BY_ID[this.player.activeItemId];
        if (adef && this.player.activeCharge < adef.maxCharge) {
          this.player.activeCharge++;
        }
      }

      if (r.type === 'glitch') {
        r.glitchWave = 3;
        const prize = rollItemFromPool('treasure', this.rng, this.usedItemIds, true);
        r.pedestals.push({
          id: allocEntityId(),
          x: ROOM_WIDTH * 0.5,
          y: ROOM_HEIGHT * 0.5,
          itemKind: prize.itemKind,
          itemId: prize.itemId,
          taken: false,
        });
        this.callbacks.onToast({
          title: 'GLITCH ÜBERLEBT!',
          subtitle: 'Bonus-Item auf dem Podest freigeschaltet',
          quote: '„Realität stabilisiert. Zeit für Beute!“',
          duration: 2.8,
        });
      } else if (r.type === 'boss') {
        this.onBossRoomCleared();
      } else if (this.rng.chance(0.62 + this.player.luck * 0.04)) {
        spawnShopRestock(r, this.rng);
      }

      this.saveAutoSnapshot();
      this.callbacks.onStateDirty();
    }

    // Door walking transitions
    if (this.doorCooldown > 0) return;
    const p = this.player;
    const checks: Array<{ dir: Dir; cond: boolean }> = [
      { dir: 'N', cond: p.y < TILE_SIZE + 14 && Math.abs(p.x - ROOM_WIDTH * 0.5) < 24 },
      { dir: 'S', cond: p.y > ROOM_HEIGHT - TILE_SIZE - 14 && Math.abs(p.x - ROOM_WIDTH * 0.5) < 24 },
      { dir: 'W', cond: p.x < TILE_SIZE + 14 && Math.abs(p.y - ROOM_HEIGHT * 0.5) < 24 },
      { dir: 'E', cond: p.x > ROOM_WIDTH - TILE_SIZE - 14 && Math.abs(p.y - ROOM_HEIGHT * 0.5) < 24 },
    ];

    for (const c of checks) {
      if (!c.cond) continue;
      const door = r.doors[c.dir];
      if (!door || door.hidden) continue;

      if (door.locked && r.cleared) {
        if (p.keys > 0) {
          p.keys--;
          door.locked = false;
          door.open = true;
          this.audio.playPickup('key');
          this.addFloatingText(p.x, p.y - 16, 'ENTRIEGELT!', '#3ad7f2', 1.0);
          this.callbacks.onStateDirty();
        } else {
          this.doorCooldown = 0.65;
          this.addFloatingText(p.x, p.y - 16, 'BRAUCHT 1 ⚡', '#3ad7f2', 0.95);
          this.audio.playError();
          return;
        }
      }

      if (door.open) {
        this.enterAdjacentRoom(c.dir, door.targetKey);
        return;
      }
    }
  }

  private onBossRoomCleared(): void {
    const r = this.room;
    this.audio.setMusicState(true, false);

    // Guaranteed Boss Pedestal Item
    const bossDrop = rollItemFromPool('boss', this.rng, this.usedItemIds, false);
    r.pedestals.push({
      id: allocEntityId(),
      x: ROOM_WIDTH * 0.5,
      y: ROOM_HEIGHT * 0.62,
      itemKind: bossDrop.itemKind,
      itemId: bossDrop.itemId,
      taken: false,
    });

    // Shimmering Dimension Portal in upper center
    r.portalExit = {
      x: ROOM_WIDTH * 0.5,
      y: ROOM_HEIGHT * 0.34,
      active: true,
      isLoopPortal: this.floor.dimension === 3,
    };

    // Pact Room („Kosmischer Broker“): 90% chance if no red damage taken on floor, else 30%
    const pactChance = this.floor.tookRedDamageOnFloor ? 0.3 : 0.9;
    if (this.rng.chance(pactChance)) {
      const pactDir = attachPactRoomToBoss(this.floor, this.rng, this.usedItemIds);
      if (pactDir) {
        this.audio.playSecretFound();
        this.callbacks.onToast({
          title: 'PAKT-RAUM GEÖFFNET!',
          subtitle: 'Der Kosmische Broker bietet Verbotene Tech gegen Herz-Container',
          quote: pickRandom(PACT_GREETINGS),
          duration: 3.6,
        });
      }
    }
  }

  private enterAdjacentRoom(dir: Dir, targetKey: string): void {
    const prevRoom = this.room;
    const nextRoom = this.floor.rooms[targetKey];
    if (!nextRoom) return;

    this.currentRoomKey = targetKey;
    nextRoom.visited = true;
    this.player.roomDamageBoost = 0;
    this.clearTransientRoomEntities();

    // Place player safely inside opposite doorway
    if (dir === 'N') {
      this.player.x = ROOM_WIDTH * 0.5;
      this.player.y = ROOM_HEIGHT - TILE_SIZE - 26;
    } else if (dir === 'S') {
      this.player.x = ROOM_WIDTH * 0.5;
      this.player.y = TILE_SIZE + 26;
    } else if (dir === 'W') {
      this.player.x = ROOM_WIDTH - TILE_SIZE - 26;
      this.player.y = ROOM_HEIGHT * 0.5;
    } else {
      this.player.x = TILE_SIZE + 26;
      this.player.y = ROOM_HEIGHT * 0.5;
    }
    this.player.sawX = this.player.x;
    this.player.sawY = this.player.y;

    this.transition = { prevRoom, dir, progress: 0 };
    this.doorCooldown = 0.36;

    if (!nextRoom.cleared && nextRoom.enemies.length > 0) {
      this.lockRoomDoors();
      if (nextRoom.type === 'boss') {
        const bName = ENEMY_DEFS[DIMENSION_THEMES[this.floor.dimension].bossKind].name;
        this.bossIntroTimer = 1.25;
        this.audio.playBossIntro();
        this.audio.setMusicState(true, true);
        this.callbacks.onBossIntro(bName);
      }
    } else {
      this.audio.setMusicState(true, false);
      if (nextRoom.type === 'shop' && !this.shopGreetingShown.has(nextRoom.key)) {
        this.shopGreetingShown.add(nextRoom.key);
        this.callbacks.onToast({
          title: 'BLORGS SCHMUGGEL-SHOP',
          subtitle: 'Laufe über Ware zum Kaufen · Reroll-Maschine rechts oben',
          quote: pickRandom(SHOP_GREETINGS),
          duration: 3.0,
        });
      } else if (nextRoom.type === 'pact' && !this.shopGreetingShown.has(nextRoom.key)) {
        this.shopGreetingShown.add(nextRoom.key);
        this.callbacks.onToast({
          title: 'DER KOSMISCHE BROKER',
          subtitle: 'Verbotene Tech im Tausch gegen maximale Herz-Container',
          quote: pickRandom(PACT_GREETINGS),
          duration: 3.2,
        });
      }
    }

    this.saveAutoSnapshot();
    this.callbacks.onStateDirty();
  }

  private enterDimensionPortal(): void {
    this.audio.playBlink();
    if (this.floor.dimension < 3) {
      const nextDim = (this.floor.dimension + 1) as DimensionId;
      this.score += 350;
      this.buildFloor(nextDim, this.floor.loopCount);
      this.saveAutoSnapshot();
      this.callbacks.onStateDirty();
      this.callbacks.onToast({
        title: `DIMENSION ${this.floor.code}`,
        subtitle: this.floor.name,
        quote:
          nextDim === 2
            ? '„Igitt, alles pulsiert hier! Typisch Cronenberg-Sektor.“'
            : '„Willkommen im Galaktischen Amt. Bitte Nummer ziehen und ballern!“',
        duration: 3.2,
      });
    } else {
      this.endRun(true);
    }
  }

  private endRun(won: boolean): void {
    this.running = false;
    this.audio.setMusicState(false, false);
    if (!won) {
      clearRunSnapshot();
    }
    if (won) {
      this.score += 1000 * (this.floor.loopCount + 1);
      this.meta.totalWins++;
    }
    if (this.isDaily) {
      const today = getDailyDateKey();
      if (this.meta.dailyBestDate !== today || this.score > this.meta.dailyBestScore) {
        this.meta.dailyBestDate = today;
        this.meta.dailyBestScore = this.score;
      }
    }
    const newUnlocks = checkCharacterUnlocks(this.meta);
    saveMeta(this.meta);

    const summary: RunEndSummary = {
      won,
      seedText: this.seedText,
      isDaily: this.isDaily,
      score: this.score,
      kills: this.kills,
      elapsedSec: Math.round(this.elapsedSec),
      dimension: this.floor.dimension,
      loopCount: this.floor.loopCount,
      itemsCount: this.player.passiveIds.length + (this.player.activeItemId ? 1 : 0),
      charId: this.player.charId,
      newUnlocks,
    };

    if (won) this.callbacks.onVictory(summary);
    else this.callbacks.onGameOver(summary);
  }

  private handlePossibleUnlocks(): void {
    const newly = checkCharacterUnlocks(this.meta);
    for (const id of newly) {
      this.callbacks.onToast({
        title: 'NEUER CHARAKTER!',
        subtitle: getUnlockLabel(id),
        quote: CHARACTERS[id].quote,
        duration: 3.8,
      });
      this.audio.playPickup('item');
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].ttl -= dt;
      if (this.beams[i].ttl <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.ttl -= dt;
      if (pt.ttl <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.15, dt);
      pt.vy *= Math.pow(0.15, dt);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.ttl -= dt;
      if (ft.ttl <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.7) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        size: 3 + Math.random() * 4,
        color,
        outline: true,
        ttl: 0.22 + Math.random() * 0.24,
        maxTtl: 0.46,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -34,
      text,
      color,
      scale,
      ttl: 0.75,
      maxTtl: 0.75,
    });
  }

  private triggerShake(duration: number, magnitude: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeMag = Math.max(this.shakeMag, magnitude);
  }

  tileAtWorld(x: number, y: number) {
    const c = Math.floor(x / TILE_SIZE);
    const r = Math.floor(y / TILE_SIZE);
    if (r < 0 || r >= ROOM_ROWS || c < 0 || c >= ROOM_COLS) return 'wall' as const;
    return this.room.tiles[r][c];
  }

  private isSolidTile(c: number, r: number, canFly: boolean): boolean {
    if (r <= 0 || r >= ROOM_ROWS - 1 || c <= 0 || c >= ROOM_COLS - 1) return true;
    const t = this.room.tiles[r][c];
    if (t === 'wall') return true;
    if (canFly) return false;
    return t === 'rock' || t === 'tinted_rock' || t === 'barrel' || t === 'pit';
  }

  private moveCircleWithTiles(
    ent: { x: number; y: number; radius: number },
    dx: number,
    dy: number,
    canFly: boolean,
    isPlayer: boolean,
    apply?: (nx: number, ny: number) => void
  ): void {
    let nx = ent.x + dx;
    let ny = ent.y;
    if (this.collidesTile(nx, ny, ent.radius, canFly, isPlayer)) {
      nx = ent.x;
    }
    ny = ent.y + dy;
    if (this.collidesTile(nx, ny, ent.radius, canFly, isPlayer)) {
      ny = ent.y;
    }
    // Keep strictly inside arena inner bounds
    const pad = TILE_SIZE + ent.radius * 0.75;
    nx = Math.max(pad, Math.min(ROOM_WIDTH - pad, nx));
    ny = Math.max(pad, Math.min(ROOM_HEIGHT - pad, ny));
    if (apply) {
      apply(nx, ny);
    } else {
      ent.x = nx;
      ent.y = ny;
    }
  }

  private collidesTile(x: number, y: number, r: number, canFly: boolean, _isPlayer: boolean): boolean {
    const minC = Math.floor((x - r) / TILE_SIZE);
    const maxC = Math.floor((x + r) / TILE_SIZE);
    const minR = Math.floor((y - r) / TILE_SIZE);
    const maxR = Math.floor((y + r) / TILE_SIZE);

    for (let row = minR; row <= maxR; row++) {
      for (let col = minC; col <= maxC; col++) {
        if (this.isSolidTile(col, row, canFly)) {
          const rx = Math.max(col * TILE_SIZE, Math.min(x, (col + 1) * TILE_SIZE));
          const ry = Math.max(row * TILE_SIZE, Math.min(y, (row + 1) * TILE_SIZE));
          if (Math.hypot(x - rx, y - ry) < r - 0.5) return true;
        }
      }
    }
    return false;
  }

  private pointToSegmentDist(
    px: number,
    py: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): number {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const lenSq = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
    return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
  }
}
