import { CHARACTERS } from '../content/characters';
import {
  ALLIANZ_GREETINGS,
  ANDRE_PHASE1_QUOTES,
  ANDRE_PHASE2_QUOTES,
  ANDRE_PHASE3_QUOTES,
  ANDRE_RADIO_DIM2,
  ANDRE_RADIO_DIM3,
  ANDRE_SLAM_QUOTES,
  ARCADE_GREETINGS,
  ARMIN_DEATH_QUOTES,
  ARMIN_INTRO_QUOTES,
  ARMIN_PHASE2_QUOTES,
  ARMIN_PHASE3_QUOTES,
  ARMIN_PRAISE_QUOTES,
  BLORG_BROKE_QUOTES,
  BLORG_BUY_QUOTES,
  BLORG_SAMPLER_BAD_QUOTES,
  BLORG_SAMPLER_GOOD_QUOTES,
  COMIC_ONOMA,
  CURSED_PICKUP_QUOTES,
  DEATH_QUOTES,
  DRUG_RUSH_QUOTES,
  ENEMY_BARK_QUOTES,
  FERRIS_RUST_BARKS,
  GLITCH_START_QUOTES,
  MUTATOR_INFO,
  OVERDRIVE_QUOTES,
  PACT_GREETINGS,
  PARRY_BLINK_QUOTES,
  ROOM_CLEAR_QUOTES,
  SARCASM_BOT_QUOTES,
  SECRET_FOUND_QUOTES,
  SHOP_GREETINGS,
  SPACE_TRIP_QUOTES,
  pickRandom,
} from '../content/dialogue';
import { CHAMPION_INFO, DIMENSION_THEMES, ENEMY_DEFS } from '../content/enemies';
import {
  ACTIVE_BY_ID,
  CHIP_BY_ID,
  CHIPS,
  CURSED_PASSIVE_IDS,
  PASSIVE_BY_ID,
  SYRINGE_COLORS,
  SYRINGE_EFFECT_INFO,
  TRANSFORMATIONS,
  TRINKET_BY_ID,
  TRINKETS,
} from '../content/items';
import { AudioEngine, type MusicMode } from './audio';
import {
  DIR_OFFSET,
  allocEntityId,
  attachSpecialDealRoomToBoss,
  createWaveEnemies,
  generateFloor,
  rerollRoomPedestals,
  rollItemFromPool,
  spawnEnemyEntity,
  spawnRoomReward,
  syncEntityIdCounter,
} from './dungeon';
import type { InputState } from './input';
import { SeededRng, getDailyDateKey, hashSeedText } from './rng';
import {
  checkCharacterUnlocks,
  clearRunSnapshot,
  getUnlockLabel,
  pushRunHistory,
  recordSeenEnemy,
  recordSeenItem,
  saveMeta,
  saveRunSnapshot,
  unlockAchievement,
} from './storage';
import {
  DOOR_COL,
  DOOR_ROW,
  ROOM_COLS,
  ROOM_HEIGHT,
  ROOM_ROWS,
  ROOM_WIDTH,
  TILE_SIZE,
  type BeamEffect,
  type BlackHoleEntity,
  type BombEntity,
  type CharacterId,
  type DifficultyMode,
  type DimensionId,
  type Dir,
  type EnemyEntity,
  type EnemyKind,
  type FloatingText,
  type FloorData,
  type FloorDecal,
  type HazardPuddle,
  type HelperMinion,
  type InspectPrompt,
  type MetaSaveData,
  type Particle,
  type ParticleShape,
  type PedestalEntity,
  type PickupEntity,
  type PlayerState,
  type ProjectileEntity,
  type ProjectileVisualStyle,
  type RivalChallenge,
  type RoomData,
  type RoomMachine,
  type SavedRunSnapshot,
  type SpeechBubbleWorld,
  type SynergyFlags,
  type SyringeColorId,
  type SyringeEffectId,
  type ToastPayload,
  type TransformationId,
  type WallPortalVisual,
} from './types';

export interface RoomTransition {
  prevRoom: RoomData;
  dir: Dir;
  progress: number;
}

export interface DyingBossState {
  entity: EnemyEntity;
  timer: number;
  nextPop: number;
}

export interface RunEndSummary {
  won: boolean;
  seedText: string;
  isDaily: boolean;
  difficulty: DifficultyMode;
  rival: RivalChallenge | null;
  score: number;
  kills: number;
  elapsedSec: number;
  dimension: DimensionId;
  loopCount: number;
  itemsCount: number;
  passiveIds: string[];
  charId: CharacterId;
  killerName?: string;
  deathQuote?: string;
  newUnlocks: CharacterId[];
}

export interface GameCallbacks {
  onToast: (toast: ToastPayload) => void;
  onBossIntro: (bossName: string, bossKind: EnemyEntity['kind']) => void;
  onGameOver: (stats: RunEndSummary) => void;
  onVictory: (stats: RunEndSummary) => void;
  onStateDirty: () => void;
  onInspectChange: (prompt: InspectPrompt | null) => void;
  onHudPulse: (kind: 'hit' | 'coin' | 'bomb' | 'key') => void;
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
    holyMantle: false,
    phdSyringes: false,
    doubleBattery: false,
    shopDiscount: false,
    glassGod: false,
    adhsDrip: false,
    blackHoleGut: false,
    bloodTax: false,
    mirrorBrain: false,
    vomitCannon: false,
    greedCrown: false,
    rustBorrow: false,
    discoOrbital: false,
    poopMortar: false,
    quantumClone: false,
    warpBoots: false,
    sineLsd: false,
    twinClaws: false,
    blinkShockRing: false,
    egoDeath: false,
    acidBlotter: false,
    shroomSpores: false,
    cosmicLean: false,
    pinealBurst: false,
    stardustRush: false,
  };
}

export class GameEngine {
  meta: MetaSaveData;
  audio: AudioEngine;
  callbacks: GameCallbacks;

  rng = new SeededRng(1337);
  seedText = 'VEX404';
  isDaily = false;
  difficulty: DifficultyMode = 'normal';
  rival: RivalChallenge | null = null;
  usedItemIds = new Set<string>();
  declinedPactFloors = 0;

  floor!: FloorData;
  currentRoomKey = '0,0';
  player!: PlayerState;

  projectiles: ProjectileEntity[] = [];
  beams: BeamEffect[] = [];
  wallPortals: WallPortalVisual[] = [];
  bombs: BombEntity[] = [];
  puddles: HazardPuddle[] = [];
  particles: Particle[] = [];
  floatingTexts: FloatingText[] = [];
  speechBubbles: SpeechBubbleWorld[] = [];
  minions: HelperMinion[] = [];
  blackHoles: BlackHoleEntity[] = [];
  afterimages: Array<{ x: number; y: number; alpha: number }> = [];

  running = false;
  paused = false;
  bossIntroTimer = 0;
  hitStopTimer = 0;
  shakeTimer = 0;
  shakeMag = 0;
  camKickX = 0;
  camKickY = 0;
  edgeFlashTimer = 0;
  edgeFlashColor = '#ef3f51';
  whiteFlashTimer = 0;
  hypeDrainFlashTimer = 0;
  stasisTimer = 0;
  time = 0;
  elapsedSec = 0;
  score = 0;
  kills = 0;
  comboCount = 0;
  comboTimer = 0;

  // v5.0 Cinematic & Psychedelic Engine Fields (read by renderer.ts & hud.ts!)
  public tripRushTimer = 0;
  public parryFlashTimer = 0;
  public zoomPunch = 0;
  public eldenBannerTimer = 0;
  public eldenBannerText = '';
  public eldenBannerSub = '';
  public eldenBannerKind: 'death' | 'boss_win' | 'andre_win' = 'death';

  // Dramatic sequences & interactive state
  transition: RoomTransition | null = null;
  dyingBoss: DyingBossState | null = null;
  dyingPlayerTimer = 0;
  portalWarpTimer = 0;
  lockedTargetId: number | null = null;
  manualFocusId: number | null = null;
  activeInspect: InspectPrompt | null = null;
  tutorialStep = 0; // 0: move, 1: blink, 2: enter door, 3: done
  tutorialMoveAcc = 0;

  private killerName = 'Dimensions-Anomalie';
  private lastBossKind?: EnemyKind;
  private tookDamageInBossRoom = false;
  private doorCooldown = 0;
  private portalEntryCooldown = 0;
  private sawTickTimer = 0;
  private holdConfirmId: number | null = null;
  private holdConfirmTimer = 0;
  private shopGreetingShown = new Set<string>();
  private lastInspectSig = '';
  private tripCharge = 0;
  private hypeGraceTimer = 0;
  private vortexBlinkGrace = 0;
  private lastEnemyBark = '';
  private lastDeathQuote = '';
  private lastPlayerBark = '';
  private discoFireTimer = 0;
  private vomitSfxTimer = 0;
  private rustBorrowWarnTimer = 0;
  private monsoonTimer = 2.4;
  private pendingCloneShots: Array<{
    delay: number;
    angle: number;
    speed: number;
    damage: number;
    color: string;
    coreColor: string;
    visualStyle?: ProjectileVisualStyle;
    radius: number;
    bouncesLeft: number;
  }> = [];

  constructor(meta: MetaSaveData, audio: AudioEngine, callbacks: GameCallbacks) {
    this.meta = meta;
    this.audio = audio;
    this.callbacks = callbacks;
  }

  get room(): RoomData {
    return this.floor.rooms[this.currentRoomKey];
  }

  private resetRuntimeTimers(): void {
    this.transition = null;
    this.dyingBoss = null;
    this.dyingPlayerTimer = 0;
    this.portalWarpTimer = 0;
    this.bossIntroTimer = 0;
    this.hitStopTimer = 0;
    this.shakeTimer = 0;
    this.shakeMag = 0;
    this.camKickX = 0;
    this.camKickY = 0;
    this.edgeFlashTimer = 0;
    this.whiteFlashTimer = 0;
    this.hypeDrainFlashTimer = 0;
    this.tripRushTimer = 0;
    this.parryFlashTimer = 0;
    this.zoomPunch = 0;
    this.eldenBannerTimer = 0;
    this.eldenBannerText = '';
    this.eldenBannerSub = '';
    this.eldenBannerKind = 'death';
    this.doorCooldown = 0;
    this.portalEntryCooldown = 0;
    this.sawTickTimer = 0;
    this.tripCharge = 0;
    this.hypeGraceTimer = 0;
    this.vortexBlinkGrace = 0;
    this.discoFireTimer = 0;
    this.vomitSfxTimer = 0;
    this.rustBorrowWarnTimer = 0;
    this.monsoonTimer = 2.4;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.pendingCloneShots = [];
    this.lockedTargetId = null;
    this.manualFocusId = null;
    this.activeInspect = null;
    this.holdConfirmId = null;
    this.holdConfirmTimer = 0;
    this.lastInspectSig = '';
    this.callbacks.onInspectChange(null);
  }

  private buildSyringeMap(): Record<SyringeColorId, SyringeEffectId> {
    const colors: SyringeColorId[] = ['neon', 'crimson', 'amber', 'cyan', 'violet', 'lime'];
    const effects: SyringeEffectId[] = this.rng.shuffle([
      'dmg_up',
      'tears_up',
      'speed_up',
      'full_heal',
      'shield_up',
      'spiders',
      'map_scan',
      'tele_rift',
      'bad_trip',
      'tears_down',
    ]);
    const map = {} as Record<SyringeColorId, SyringeEffectId>;
    colors.forEach((c, i) => {
      map[c] = effects[i % effects.length];
    });
    return map;
  }

  startNewRun(
    charId: CharacterId,
    seedText: string,
    isDaily = false,
    difficulty: DifficultyMode = 'normal',
    rival: RivalChallenge | null = null
  ): void {
    this.resetRuntimeTimers();
    this.seedText = seedText.trim().toUpperCase().replace(/[^A-Z0-9\-_]/g, '') || 'VEX404';
    this.isDaily = isDaily;
    this.difficulty = difficulty;
    this.rival = rival ? { ...rival, beaten: false } : null;
    this.rng = new SeededRng(hashSeedText(`${this.seedText}:${difficulty}`));
    this.usedItemIds = new Set<string>();
    this.declinedPactFloors = 0;
    this.score = 0;
    this.elapsedSec = 0;
    this.kills = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.killerName = 'Dimensions-Anomalie';
    this.lastBossKind = undefined;
    this.shopGreetingShown.clear();
    this.tutorialStep = this.meta.tutorialDone ? 3 : 0;
    this.tutorialMoveAcc = 0;

    const cdef = CHARACTERS[charId];
    const safe = { x: ROOM_WIDTH * 0.5, y: ROOM_HEIGHT * 0.5 };
    this.player = {
      charId,
      x: safe.x,
      y: safe.y,
      lastSafeX: safe.x,
      lastSafeY: safe.y,
      vx: 0,
      vy: 0,
      aimX: 0,
      aimY: 1,
      facingX: 0,
      facingY: 1,
      radius: cdef.hitboxRadius,
      maxRedHearts: Math.round(cdef.redHeartContainers * 2),
      redHearts: Math.round(cdef.redHeartContainers * 2),
      shieldHearts: Math.round(cdef.shieldHearts * 2),
      onlyShieldHearts: Boolean(cdef.onlyShieldHearts),
      holyMantleReady: false,
      damage: cdef.damage,
      fireRate: cdef.fireRate,
      shotSpeed: cdef.shotSpeed,
      range: cdef.range,
      moveSpeed: cdef.moveSpeed,
      luck: cdef.luck,
      projectileSize: 6.5,
      knockback: 115,
      coins: cdef.startCoins,
      bombs: cdef.startBombs,
      keys: cdef.startKeys,
      activeItemId: cdef.startActiveId,
      activeCharge: cdef.startActiveId ? ACTIVE_BY_ID[cdef.startActiveId].maxCharge : 0,
      chipId: null,
      trinketId: null,
      passiveIds: [],
      mutations: [],
      transformations: [],
      weaponOverrides: [],
      synergy: defaultSynergy(),
      syringeMap: this.buildSyringeMap(),
      identifiedSyringes: {
        neon: false,
        crimson: false,
        amber: false,
        cyan: false,
        violet: false,
        lime: false,
      },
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
      blinkCounteredThisDash: false,
      blinkBuffTimer: 0,
      flaskBuffTimer: 0,
      hypeMeter: 0,
      overdriveTimer: 0,
      spaceTripTimer: 0,
      tripDoseUg: charId === 'cosmo_klaus' ? 300 : 150,
      parryBuffTimer: 0,
      roomDamageBoost: 0,
      hitSpeedBoost: 0,
      shopVoucherActive: false,
      pedestalCooldown: 0,
      sawX: safe.x,
      sawY: safe.y,
      orbitalAngle: 0,
      droneFireTimer: 0,
      cloneX: safe.x - 18,
      cloneY: safe.y + 10,
      recoilTimer: 0,
      muzzleFlashTimer: 0,
      squashX: 1,
      squashY: 1,
      pickupAnim: null,
      animTime: 0,
    };

    if (charId === 'cosmo_klaus') {
      this.player.synergy.sineLsd = true;
    } else if (charId === 'ferris_9000') {
      this.player.synergy.twinClaws = true;
      this.player.synergy.blinkShockRing = true;
      this.player.synergy.piercing = true;
    }

    if (cdef.startActiveId) {
      this.usedItemIds.add(cdef.startActiveId);
      recordSeenItem(this.meta, cdef.startActiveId);
    }
    for (const pid of cdef.startPassiveIds) {
      this.usedItemIds.add(pid);
      recordSeenItem(this.meta, pid);
      this.applyPassiveItem(pid, true);
    }

    // Track daily streak
    if (isDaily) {
      const today = getDailyDateKey();
      if (this.meta.dailyLastPlayedDate !== today) {
        const yest = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
        this.meta.dailyStreak = this.meta.dailyLastPlayedDate === yest ? this.meta.dailyStreak + 1 : 1;
        this.meta.dailyLastPlayedDate = today;
      }
    }

    this.meta.totalRuns++;
    saveMeta(this.meta);

    this.buildFloor(1, 0);
    this.running = true;
    this.paused = false;
    this.audio.setTripDose(this.player.tripDoseUg ?? 150);
    this.syncRoomMusic();
    this.saveAutoSnapshot();
    this.callbacks.onStateDirty();
    this.callbacks.onToast({
      title: `DIMENSION ${this.floor.code}${difficulty === 'chaos' ? ' · SOFORT ELDEN' : ' · STUFE 1/3'}`,
      subtitle:
        difficulty === 'chaos'
          ? `${this.floor.name} · ALBTRAUM 2000µg ab Raum 1!`
          : `${this.floor.name} · Normaler Einstieg — rüste dich für ANDRE!`,
      quote: cdef.quote,
      duration: 2.8,
    });
    this.addSpeechBubble(
      this.player.x,
      this.player.y - 26,
      charId === 'ferris_9000' ? this.pickPlayerBark(FERRIS_RUST_BARKS) : 'Rein ins Portal!',
      true,
      'vex'
    );
  }

  resumeFromSnapshot(snap: SavedRunSnapshot): void {
    this.resetRuntimeTimers();
    this.shopGreetingShown.clear();
    this.seedText = snap.seedText;
    this.isDaily = snap.isDaily;
    this.difficulty = snap.difficulty ?? 'normal';
    this.rival = snap.rival ?? null;
    this.declinedPactFloors = snap.declinedPactFloors ?? 0;
    this.tookDamageInBossRoom = Boolean(snap.tookDamageInBossRoom);
    this.rng = new SeededRng(snap.rngState);
    this.score = snap.score;
    this.elapsedSec = snap.elapsedSec;
    this.kills = snap.kills;
    this.player = snap.player;
    this.player.synergy = { ...defaultSynergy(), ...this.player.synergy };
    this.floor = snap.floor;
    this.currentRoomKey = snap.currentRoomKey;
    this.usedItemIds = new Set(snap.usedItemIds);
    this.tutorialStep = 3;

    // Crucial Agent 10 fix: sync entity ID counter above all persisted entities!
    syncEntityIdCounter(this.floor);
    this.clearTransientRoomEntities();
    // Safe resume grace period + unstuck sanitization so restored runs never start wedged!
    this.player.blinkActiveTimer = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.hypeMeter = Number.isFinite(this.player.hypeMeter) ? this.player.hypeMeter : 0;
    this.player.overdriveTimer = Number.isFinite(this.player.overdriveTimer) ? this.player.overdriveTimer : 0;
    this.player.spaceTripTimer = Number.isFinite(this.player.spaceTripTimer) ? this.player.spaceTripTimer : 0;
    this.player.tripDoseUg = Number.isFinite(this.player.tripDoseUg) ? this.player.tripDoseUg : 150;
    this.player.parryBuffTimer = Number.isFinite(this.player.parryBuffTimer) ? this.player.parryBuffTimer : 0;
    if (this.player.onlyShieldHearts && this.player.synergy.glassGod) {
      this.player.shieldHearts = Math.min(this.player.shieldHearts, 4);
    }
    if (!Number.isFinite(this.player.x) || !Number.isFinite(this.player.y) || this.collidesTile(this.player.x, this.player.y, this.player.radius, this.player.synergy.flying)) {
      const safe = this.findSafeFloorPos(
        Number.isFinite(this.player.x) ? this.player.x : ROOM_WIDTH * 0.5,
        Number.isFinite(this.player.y) ? this.player.y : ROOM_HEIGHT * 0.5,
        this.player.radius,
        this.player.synergy.flying
      );
      this.player.x = safe.x;
      this.player.y = safe.y;
      this.player.lastSafeX = safe.x;
      this.player.lastSafeY = safe.y;
    }
    if (!Number.isFinite(this.player.cloneX)) this.player.cloneX = this.player.x - 18;
    if (!Number.isFinite(this.player.cloneY)) this.player.cloneY = this.player.y + 10;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.8);
    this.running = true;
    this.paused = false;
    this.audio.setTripDose(this.player.tripDoseUg ?? 150);
    this.syncRoomMusic();
    this.callbacks.onStateDirty();
  }

  continueEndlessLoop(): void {
    this.resetRuntimeTimers();
    const nextLoop = this.floor.loopCount + 1;
    if (nextLoop > this.meta.bestLoopReached) {
      this.meta.bestLoopReached = nextLoop;
      saveMeta(this.meta);
    }
    this.grantAchievement('ach_loop');
    this.buildFloor(1, nextLoop);
    this.running = true;
    this.paused = false;
    this.audio.setTripDose(this.player.tripDoseUg ?? 150);
    this.syncRoomMusic();
    this.saveAutoSnapshot();
    this.callbacks.onStateDirty();
    this.callbacks.onToast({
      title: `INSTABILER RISS +${nextLoop}`,
      subtitle: 'Gegner skalieren exponentiell · Behalte alle Synergien!',
      quote: '„Realität bricht auseinander? Perfekt, genau mein Wetter!“',
      duration: 3.0,
    });
  }

  private buildFloor(dimension: DimensionId, loopCount: number): void {
    const allianzChance = this.declinedPactFloors > 0 ? 0.85 : 0.25;
    this.floor = generateFloor(
      dimension,
      loopCount,
      this.rng,
      this.usedItemIds,
      this.difficulty,
      this.meta.unlockedAchievements,
      this.effectiveLuck(),
      allianzChance,
      this.lastBossKind
    );
    this.lastBossKind = this.floor.bossKind;
    this.currentRoomKey = this.floor.startKey;
    this.player.x = ROOM_WIDTH * 0.5;
    this.player.y = ROOM_HEIGHT * 0.5;
    this.player.lastSafeX = this.player.x;
    this.player.lastSafeY = this.player.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.sawX = this.player.x;
    this.player.sawY = this.player.y;
    this.player.cloneX = this.player.x - 18;
    this.player.cloneY = this.player.y + 10;
    this.player.roomDamageBoost = 0;
    this.player.holyMantleReady = this.player.synergy.holyMantle;
    this.clearTransientRoomEntities();

    if (dimension > this.meta.bestFloorReached) {
      this.meta.bestFloorReached = dimension;
      if (dimension >= 2) this.grantAchievement('ach_first_clear');
      this.handlePossibleUnlocks();
      saveMeta(this.meta);
    }
  }

  private clearTransientRoomEntities(): void {
    this.projectiles = [];
    this.beams = [];
    this.wallPortals = [];
    this.bombs = [];
    this.puddles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.speechBubbles = [];
    this.minions = [];
    this.blackHoles = [];
    this.afterimages = [];
    this.pendingCloneShots = [];
    this.monsoonTimer = 2.2;
    this.stasisTimer = 0;
    this.lockedTargetId = null;
    this.manualFocusId = null;
  }

  syncRoomMusic(): void {
    if (!this.running || this.paused) {
      this.audio.setMusicContext('off');
      return;
    }
    const r = this.room;
    let mode: MusicMode = 'explore';
    let bossP2 = false;
    let isAndre = false;
    if (r.type === 'boss' && !r.cleared) {
      mode = 'boss';
      bossP2 = r.enemies.some((e) => e.phase >= 2 || e.kind === 'boss_glibber_half');
      isAndre = r.enemies.some((e) => e.kind === 'boss_andre');
    } else if (r.type === 'shop' || r.type === 'flea_market') {
      mode = 'shop';
    } else if (r.type === 'pact') {
      mode = 'pact';
    } else if (r.type === 'allianz') {
      mode = 'allianz';
    } else if (!r.cleared && r.enemies.length > 0) {
      mode = 'combat';
    }
    const over = (this.player?.overdriveTimer ?? 0) > 0;
    const trip = (this.player?.spaceTripTimer ?? 0) > 0;
    this.audio.setMusicContext(mode, this.floor.dimension, bossP2, over, isAndre, trip);
  }

  private pickNonRepeating(pool: readonly string[], prev: string): string {
    if (pool.length <= 1) return pool[0] ?? '';
    let chosen = pickRandom(pool);
    for (let tries = 0; tries < 5 && chosen === prev; tries++) {
      chosen = pickRandom(pool);
    }
    return chosen;
  }

  private pickEnemyBark(pool: readonly string[] = ENEMY_BARK_QUOTES): string {
    const quote = this.pickNonRepeating(pool, this.lastEnemyBark);
    this.lastEnemyBark = quote;
    return quote;
  }

  private pickPlayerBark(pool: readonly string[]): string {
    const quote = this.pickNonRepeating(pool, this.lastPlayerBark);
    this.lastPlayerBark = quote;
    return quote;
  }

  pickDeathQuote(pool: readonly string[] = DEATH_QUOTES): string {
    const quote = this.pickNonRepeating(pool, this.lastDeathQuote);
    this.lastDeathQuote = quote;
    return quote;
  }

  saveAutoSnapshot(): void {
    if (
      !this.running ||
      !this.player ||
      !this.floor ||
      this.dyingPlayerTimer > 0 ||
      this.player.redHearts + this.player.shieldHearts <= 0
    ) {
      return;
    }
    // Also persist meta kills so closing tab never loses unlock progress (Agent 10 fix)!
    saveMeta(this.meta);
    const snap: SavedRunSnapshot = {
      version: 2,
      seedText: this.seedText,
      isDaily: this.isDaily,
      difficulty: this.difficulty,
      rival: this.rival,
      rngState: this.rng.getState(),
      score: this.score,
      elapsedSec: this.elapsedSec,
      kills: this.kills,
      currentRoomKey: this.currentRoomKey,
      player: this.player,
      floor: this.floor,
      usedItemIds: Array.from(this.usedItemIds),
      declinedPactFloors: this.declinedPactFloors,
      tookDamageInBossRoom: this.tookDamageInBossRoom,
    };
    saveRunSnapshot(snap);
  }

  skipBossIntro(): void {
    if (this.bossIntroTimer > 0) this.bossIntroTimer = 0;
  }

  /**
   * Tap-to-Focus-Target on Arena Canvas (Agent 2 & 9): lets player prioritize a specific enemy!
   */
  handleArenaTap(normX: number, normY: number): void {
    if (!this.running || this.paused || this.transition || this.bossIntroTimer > 0) return;
    const wx = normX * ROOM_WIDTH;
    const wy = normY * ROOM_HEIGHT;
    let best: EnemyEntity | null = null;
    let bestD = Infinity;
    for (const e of this.room.enemies) {
      if (e.burrowed || e.dyingFuse || e.z > 24) continue;
      const d = Math.hypot(e.x - wx, e.y - e.z - wy);
      if (d <= e.radius + 32 && d < bestD) {
        bestD = d;
        best = e;
      }
    }
    if (best) {
      this.manualFocusId = best.id;
      this.lockedTargetId = best.id;
      this.addFloatingText(best.x, best.y - best.radius - 10, 'FOKUS!', '#3ad7f2', 0.95);
      this.audio.playFocusLock();
      this.spawnBurst(best.x, best.y, '#3ad7f2', 8, 120, 'spark');
      this.spawnBurst(best.x, best.y, '#ff47d1', 6, 105, 'spark');
      this.particles.push({
        x: best.x,
        y: best.y,
        vx: 0,
        vy: 0,
        size: best.radius + 4,
        color: '#3ad7f2',
        shape: 'ring',
        ttl: 0.22,
        maxTtl: 0.22,
      });
      if (Math.random() < 0.22) {
        if (best.kind === 'boss_armin') {
          this.addSpeechBubble(best.x, best.y - 54, pickRandom(ARMIN_PRAISE_QUOTES), false, 'armin');
        } else if (best.kind === 'boss_andre') {
          this.addSpeechBubble(best.x, best.y - 46, pickRandom(ANDRE_PHASE1_QUOTES), false, 'andre');
        } else {
          this.addSpeechBubble(best.x, best.y - 24, this.pickEnemyBark(ENEMY_BARK_QUOTES), false, 'enemy');
        }
      }
    }
  }

  /**
   * Confirm the currently highlighted shop/pact/machine prompt via 1-tap Inspect Card button!
   */
  confirmActiveInspect(): void {
    if (!this.activeInspect || !this.running || this.paused) return;
    const prompt = this.activeInspect;
    this.holdConfirmTimer = 0;
    this.holdConfirmId = null;

    if (prompt.targetKind === 'pedestal') {
      const ped = this.room.pedestals.find((x) => x.id === prompt.targetId && !x.taken);
      if (ped) this.tryCollectPedestal(ped, true);
    } else if (prompt.targetKind === 'pickup') {
      const idx = this.room.pickups.findIndex((x) => x.id === prompt.targetId);
      if (idx >= 0) {
        if (this.tryCollectPickup(this.room.pickups[idx], true)) {
          this.room.pickups.splice(idx, 1);
          this.callbacks.onStateDirty();
        }
      }
    } else if (prompt.targetKind === 'machine') {
      const m = this.room.machines.find((x) => x.id === prompt.targetId && !x.broken);
      if (m) this.interactMachine(m);
    }
  }

  triggerBlink(): void {
    if (!this.running || this.paused || this.transition || this.bossIntroTimer > 0 || this.dyingPlayerTimer > 0 || this.portalWarpTimer > 0) return;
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
    p.blinkActiveTimer = 0.15;
    p.blinkCounteredThisDash = false;
    this.vortexBlinkGrace = 0.3;
    const cdMult =
      (p.trinketId === 'tr_portal_feather' ? 0.75 : 1) *
      (p.synergy.stardustRush ? 0.75 : 1) *
      (p.overdriveTimer > 0 ? 0.65 : 1) *
      (p.synergy.mirrorBrain ? 1.65 : 1);
    p.blinkCooldown = p.blinkMaxCooldown * cdMult;
    p.invulnTimer = Math.max(p.invulnTimer, 0.28);
    p.squashX = 1.32;
    p.squashY = 0.74;

    if (this.tutorialStep === 1) {
      this.tutorialStep = 2;
      this.addFloatingText(p.x, p.y - 24, 'SUPER BLINK!', '#9aff4d', 1.05);
    }

    this.audio.playBlink();
    this.wallPortals.push({ x: p.x, y: p.y, ttl: 0.34, maxTtl: 0.34, color: p.synergy.blinkShockRing ? '#3ad7f2' : '#46e83a' });
    this.spawnBurst(p.x, p.y, p.synergy.blinkShockRing ? '#3ad7f2' : '#46e83a', 12, 120, 'spark');

    if (p.spaceTripTimer > 0) {
      const novaCols = ['#ff47d1', '#3ad7f2', '#ffe03d', '#9aff4d', '#c46bff', '#ff7e29'];
      const baseAng = Math.atan2(p.blinkDirY, p.blinkDirX);
      const novaPiercing = Boolean(p.synergy.piercing || p.synergy.rustBorrow || p.synergy.twinClaws);
      for (let i = 0; i < 6; i++) {
        const a = baseAng + (i * Math.PI * 2) / 6;
        this.projectiles.push({
          id: allocEntityId(),
          fromPlayer: true,
          x: p.x + Math.cos(a) * 12,
          y: p.y + Math.sin(a) * 12,
          z: 11,
          vz: 24,
          vx: Math.cos(a) * 305,
          vy: Math.sin(a) * 305,
          radius: 6.5,
          damage: this.effectiveDamage() * 0.9,
          knockback: p.knockback * 0.9,
          rangeLeft: 240,
          initialRange: 240,
          color: novaCols[i % novaCols.length],
          coreColor: '#ffffff',
          visualStyle: 'rainbow',
          homing: true,
          bouncesLeft: 1,
          piercing: novaPiercing,
          hitIds: [],
          hitBarrels: [],
          age: 0,
        });
      }
      this.particles.push({
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        size: 16,
        color: '#ff47d1',
        shape: 'ring',
        ttl: 0.34,
        maxTtl: 0.34,
      });
      this.spawnBurst(p.x, p.y, '#ffe03d', 14, 155, 'spark');
      this.addFloatingText(p.x, p.y - 34, 'TRIP-NOVA!!', '#ffe03d', 1.25);
    }

    if (p.synergy.warpBoots) {
      this.blackHoles.push({
        x: p.x,
        y: p.y,
        ttl: 1.4,
        maxTtl: 1.4,
        radius: 95,
      });
      this.spawnBurst(p.x, p.y, '#c46bff', 14, 130, 'spark');
      for (const e of this.room.enemies) {
        if (!e.burrowed && e.spawnGrace <= 0 && Math.hypot(e.x - p.x, e.y - p.y) < 95 + e.radius) {
          e.stunTimer = Math.max(e.stunTimer, 0.75);
        }
      }
    }

    if (p.synergy.blinkShockRing) {
      this.particles.push({
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        size: 16,
        color: '#3ad7f2',
        shape: 'ring',
        ttl: 0.32,
        maxTtl: 0.32,
      });
      this.spawnBurst(p.x, p.y, '#3ad7f2', 14, 150, 'spark');
      let hitAny = false;
      for (const e of [...this.room.enemies]) {
        if (!e.burrowed && e.spawnGrace <= 0 && Math.hypot(e.x - p.x, e.y - p.y) < 85 + e.radius) {
          const ea = Math.atan2(e.y - p.y, e.x - p.x);
          this.applyPlayerHitToEnemy(
            e,
            this.effectiveDamage() * 1.5,
            Math.cos(ea) * 160,
            Math.sin(ea) * 160,
            false,
            false,
            false
          );
          e.stunTimer = Math.max(e.stunTimer, 0.85);
          hitAny = true;
        }
      }
      if (hitAny) {
        this.addFloatingText(p.x, p.y - 30, 'BORROW CHECK!', '#3ad7f2', 1.15);
        if (p.charId === 'ferris_9000') {
          this.addSpeechBubble(p.x, p.y - 36, this.pickPlayerBark(FERRIS_RUST_BARKS), true, 'vex');
        }
        this.triggerShake(0.14, 4);
      }
    }

    if (p.synergy.blinkSlime) {
      p.blinkBuffTimer = 2.2;
      this.puddles.push({
        x: p.x,
        y: p.y,
        radius: 26,
        ttl: 4.5,
        maxTtl: 4.5,
        fromPlayer: true,
        color: '#52e8ff',
        dps: 8,
      });
    }
  }

  private maxShieldHearts(): number {
    return this.player.onlyShieldHearts && this.player.synergy.glassGod ? 4 : 12;
  }

  private applyEnemyCC(e: EnemyEntity, kind: 'stun' | 'freeze', duration: number): boolean {
    const isBoss = Boolean(ENEMY_DEFS[e.kind].isBoss);
    if (isBoss) {
      if ((e.ccImmuneTimer ?? 0) > 0) return false;
      const bossDur = duration * 0.35;
      if (kind === 'stun') e.stunTimer = Math.max(e.stunTimer, bossDur);
      else e.freezeTimer = Math.max(e.freezeTimer, bossDur);
      e.ccImmuneTimer = 4.0;
      return true;
    }
    if (kind === 'stun') e.stunTimer = Math.max(e.stunTimer, duration);
    else e.freezeTimer = Math.max(e.freezeTimer, duration);
    return true;
  }

  triggerBomb(): void {
    if (!this.running || this.paused || this.transition || this.bossIntroTimer > 0 || this.dyingPlayerTimer > 0 || this.portalWarpTimer > 0) return;
    const p = this.player;
    if (p.bombs <= 0) {
      this.audio.playError();
      this.addFloatingText(p.x, p.y - 18, 'KEINE BOMBEN!', '#ff7e29', 0.9);
      return;
    }
    p.bombs--;
    const fuseMult = p.trinketId === 'tr_bomb_fuse' ? 1.4 : 1;
    this.bombs.push({
      id: allocEntityId(),
      x: p.x,
      y: p.y,
      vx: p.vx * 0.28,
      vy: p.vy * 0.28,
      fuse: 1.5,
      maxFuse: 1.5,
      radius: 70,
      damage: Math.round((46 + this.floor.dimension * 10) * fuseMult),
      fromPlayer: true,
      poison: p.synergy.poison || p.synergy.acidTrail,
      homing: p.synergy.homing,
      chainLightning: p.synergy.chainLightning,
      split: p.synergy.split || p.trinketId === 'tr_bomb_fuse',
    });
    this.audio.playBombPlace();
    this.callbacks.onHudPulse('bomb');
    this.callbacks.onStateDirty();
  }

  triggerActiveItem(): void {
    if (!this.running || this.paused || this.transition || this.bossIntroTimer > 0 || this.dyingPlayerTimer > 0 || this.portalWarpTimer > 0) return;
    const p = this.player;
    if (!p.activeItemId) {
      this.audio.playError();
      return;
    }
    const def = ACTIVE_BY_ID[p.activeItemId];
    if (!def || p.activeCharge < def.maxCharge) {
      this.audio.playError();
      const missing = (def?.maxCharge ?? 0) - p.activeCharge;
      this.addFloatingText(p.x, p.y - 20, `NOCH ${missing} RÄUME`, '#3ad7f2', 0.85);
      return;
    }

    let consumed = true;
    switch (def.id) {
      case 'vex_flask':
        p.flaskBuffTimer = 5.2;
        this.addFloatingText(p.x, p.y - 18, 'PROST! *BURP*', '#9aff4d', 1.15);
        this.addSpeechBubble(p.x, p.y - 28, '*BURP*! Vollgas!', true, 'vex');
        this.spawnBurst(p.x, p.y, '#46e83a', 16, 130, 'droplet');
        this.audio.playBurp();
        break;
      case 'reroll_dice': {
        const ok = rerollRoomPedestals(
          this.room,
          this.rng,
          this.usedItemIds,
          this.meta.unlockedAchievements,
          this.effectiveLuck()
        );
        if (!ok) {
          consumed = false;
          this.addFloatingText(p.x, p.y - 18, 'KEIN PODEST!', '#ff7e29', 1);
          this.audio.playError();
        } else {
          this.addFloatingText(p.x, p.y - 20, 'D-666 REROLL!', '#ff6b7a', 1.2);
          this.spawnBurst(ROOM_WIDTH * 0.5, ROOM_HEIGHT * 0.5, '#ff5c6c', 22, 160, 'spark');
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
        this.addSpeechBubble(p.x, p.y - 28, 'SCHAU MICH AN!', true, 'vex');
        this.audio.playPickup('item');
        break;
      case 'mini_blackhole':
        this.blackHoles.push({
          x: Math.max(64, Math.min(ROOM_WIDTH - 64, p.x + p.facingX * 70)),
          y: Math.max(64, Math.min(ROOM_HEIGHT - 64, p.y + p.facingY * 70)),
          ttl: 4.2,
          maxTtl: 4.2,
          radius: 135,
        });
        this.audio.playPortalWarp();
        break;
      case 'shock_defib': {
        const zappable = this.room.enemies.filter((e) => e.spawnGrace <= 0 && !e.burrowed && !e.dyingFuse);
        if (zappable.length === 0) {
          consumed = false;
          this.audio.playError();
          this.spawnBurst(p.x, p.y, '#3ad7f2', 10, 110, 'spark');
          this.addFloatingText(p.x, p.y - 26, 'KEIN ZIEL!', '#3ad7f2', 0.95);
          break;
        }
        p.shieldHearts = Math.min(this.maxShieldHearts(), p.shieldHearts + 2);
        for (const e of zappable) {
          this.beams.push({
            x1: p.x,
            y1: p.y,
            x2: e.x,
            y2: e.y,
            color: '#57e3ff',
            width: 6,
            ttl: 0.22,
            maxTtl: 0.22,
            fromPlayer: true,
          });
          this.spawnBurst(e.x, e.y, '#57e3ff', 8, 125, 'spark');
          this.applyPlayerHitToEnemy(e, 20 + this.effectiveDamage() * 2.2, 0, 0, false, false, false);
          if (e.hp > 0) this.applyEnemyCC(e, 'stun', 1.15);
        }
        this.triggerShake(0.24, 6);
        this.addFloatingText(
          p.x,
          p.y - 18,
          p.charId === 'ferris_9000' ? 'unsafe { zap() }' : '10.000 VOLT!',
          '#57e3ff',
          1.2
        );
        if (p.charId === 'ferris_9000') {
          this.addSpeechBubble(p.x, p.y - 34, this.pickPlayerBark(FERRIS_RUST_BARKS), true, 'vex');
        }
        this.audio.playBeam();
        break;
      }
      case 'scrap_magnet': {
        const beforeShield = p.shieldHearts;
        p.shieldHearts = Math.min(this.maxShieldHearts(), p.shieldHearts + 1);
        for (const pk of this.room.pickups) {
          if (!pk.price && pk.kind !== 'chest_normal' && pk.kind !== 'chest_gold' && this.canCollectPickup(pk)) {
            pk.x = p.x + this.rng.float(-10, 10);
            pk.y = p.y + this.rng.float(-10, 10);
          }
        }
        this.addFloatingText(
          p.x,
          p.y - 18,
          p.shieldHearts > beforeShield ? '+½ SCHILD' : 'MAGNET-IMPULS!',
          '#3ad7f2',
          1.1
        );
        this.audio.playPickup('heart');
        break;
      }
      case 'stasis_watch':
        this.stasisTimer = 4.2;
        this.addFloatingText(p.x, p.y - 18, 'ZEIT-STOPP!', '#f4cc3e', 1.25);
        this.audio.playSecretFound();
        break;
      case 'pocket_nuke':
        this.detonateExplosion(ROOM_WIDTH * 0.5, ROOM_HEIGHT * 0.5, 360, 95 + this.floor.dimension * 25, true, false);
        this.addFloatingText(p.x, p.y - 22, 'ATOM-BUMM!', '#ff7e29', 1.35);
        break;
    }

    if (consumed) {
      p.activeCharge = 0;
      this.callbacks.onStateDirty();
    }
  }

  triggerChip(): void {
    if (!this.running || this.paused || this.transition || this.bossIntroTimer > 0 || this.dyingPlayerTimer > 0 || this.portalWarpTimer > 0) return;
    const p = this.player;
    if (!p.chipId) {
      this.audio.playError();
      this.addFloatingText(p.x, p.y - 18, 'KEIN CHIP!', '#98adb3', 0.85);
      return;
    }
    const chip = CHIP_BY_ID[p.chipId];
    p.chipId = null;
    if (!chip) return;

    // Authentic Unidentified Syringe System (Agent 6)!
    if (chip.isSyringe && chip.syringeColor) {
      const col = chip.syringeColor;
      let eff = p.syringeMap[col];
      p.identifiedSyringes[col] = true;
      // PhD Spectrometer turns bad syringes into positive upgrades!
      if (p.synergy.phdSyringes && !SYRINGE_EFFECT_INFO[eff].positive) {
        eff = eff === 'bad_trip' ? 'full_heal' : 'tears_up';
      }
      const info = SYRINGE_EFFECT_INFO[eff];
      this.applySyringeEffect(eff);
      this.callbacks.onToast({
        title: `${SYRINGE_COLORS[col].label.toUpperCase()}: ${info.name}`,
        subtitle: info.desc,
        quote: chip.quote,
        duration: 2.5,
      });
      this.callbacks.onStateDirty();
      return;
    }

    switch (chip.id) {
      case 'chip_teleport': {
        this.currentRoomKey = this.floor.startKey;
        const startR = this.floor.rooms[this.floor.startKey];
        for (const d of Object.values(startR.doors)) {
          if (d && !d.hidden) {
            d.locked = false;
            d.open = true;
          }
        }
        const safe = this.findSafeFloorPos(ROOM_WIDTH * 0.5, ROOM_HEIGHT * 0.5, p.radius, p.synergy.flying);
        p.x = safe.x;
        p.y = safe.y;
        p.lastSafeX = safe.x;
        p.lastSafeY = safe.y;
        p.vx = 0;
        p.vy = 0;
        p.blinkActiveTimer = 0;
        p.roomDamageBoost = 0;
        p.sawX = safe.x;
        p.sawY = safe.y;
        p.cloneX = safe.x - 18;
        p.cloneY = safe.y + 10;
        this.transition = null;
        this.activeInspect = null;
        this.lastInspectSig = '';
        this.callbacks.onInspectChange(null);
        this.clearTransientRoomEntities();
        this.syncRoomMusic();
        this.audio.playPortalWarp();
        this.saveAutoSnapshot();
        break;
      }
      case 'chip_voucher':
        p.shopVoucherActive = true;
        this.addFloatingText(p.x, p.y - 18, 'NÄCHSTER KAUF GRATIS!', '#f4cc3e', 1.1);
        this.audio.playKaChing();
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
        p.shieldHearts = Math.min(this.maxShieldHearts(), p.shieldHearts + 2);
        this.addFloatingText(p.x, p.y - 18, '+1 PLASMA-SCHILD!', '#3ad7f2', 1.2);
        this.audio.playPickup('heart');
        break;
      case 'chip_scan':
        // Uses r.mapped = true instead of destroying r.visited (Agent 10 fix)!
        for (const r of Object.values(this.floor.rooms)) {
          r.mapped = true;
        }
        this.addFloatingText(p.x, p.y - 18, 'KARTE GESCANNT!', '#7aff78', 1.15);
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
          const f = 0.75 + i * 0.2;
          this.bombs.push({
            id: allocEntityId(),
            x: bx,
            y: by,
            vx: 0,
            vy: 0,
            fuse: f,
            maxFuse: f,
            radius: 66,
            damage: 42 + this.floor.dimension * 10,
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
      duration: 2.2,
    });
    this.callbacks.onStateDirty();
  }

  private applySyringeEffect(eff: SyringeEffectId): void {
    const p = this.player;
    switch (eff) {
      case 'dmg_up':
        p.damage += 0.9;
        this.addFloatingText(p.x, p.y - 18, '+0.9 DMG!', '#f4cc3e', 1.15);
        this.audio.playPickup('item');
        break;
      case 'tears_up':
        p.fireRate += 0.65;
        this.addFloatingText(p.x, p.y - 18, '+0.65 TEARS!', '#9aff4d', 1.15);
        this.audio.playPickup('item');
        break;
      case 'speed_up':
        p.moveSpeed = Math.min(235, p.moveSpeed + 16);
        this.addFloatingText(p.x, p.y - 18, '+16 SPEED!', '#3ad7f2', 1.15);
        this.audio.playPickup('item');
        break;
      case 'full_heal':
        if (p.onlyShieldHearts) p.shieldHearts = Math.min(this.maxShieldHearts(), p.shieldHearts + 2);
        else p.redHearts = p.maxRedHearts;
        this.addFloatingText(p.x, p.y - 18, 'VOLLHEILUNG!', '#ef3f51', 1.2);
        this.audio.playPickup('heart');
        break;
      case 'shield_up':
        p.shieldHearts = Math.min(this.maxShieldHearts(), p.shieldHearts + 2);
        this.addFloatingText(p.x, p.y - 18, '+1 SCHILD!', '#3ad7f2', 1.15);
        this.audio.playPickup('heart');
        break;
      case 'spiders':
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
      case 'map_scan':
        for (const r of Object.values(this.floor.rooms)) r.mapped = true;
        this.audio.playSecretFound();
        break;
      case 'tele_rift': {
        const treasure = Object.values(this.floor.rooms).find((r) => r.type === 'treasure');
        const dest = treasure && !treasure.visited ? treasure.key : this.floor.startKey;
        const destRoom = this.floor.rooms[dest] ?? this.floor.rooms[this.floor.startKey];
        this.currentRoomKey = destRoom.key;
        destRoom.visited = true;
        if (destRoom.cleared) {
          for (const d of Object.values(destRoom.doors)) {
            if (d && !d.hidden) {
              d.locked = false;
              d.open = true;
              const nb = this.floor.rooms[d.targetKey];
              const opp = nb?.doors[DIR_OFFSET[d.dir].opp];
              if (opp) {
                opp.locked = false;
                if (nb.cleared && !opp.hidden) opp.open = true;
              }
            }
          }
        }
        const safe = this.findSafeFloorPos(ROOM_WIDTH * 0.5, ROOM_HEIGHT * 0.5 + 34, p.radius, p.synergy.flying);
        p.x = safe.x;
        p.y = safe.y;
        p.lastSafeX = safe.x;
        p.lastSafeY = safe.y;
        p.vx = 0;
        p.vy = 0;
        p.blinkActiveTimer = 0;
        p.roomDamageBoost = 0;
        p.sawX = safe.x;
        p.sawY = safe.y;
        p.cloneX = safe.x - 18;
        p.cloneY = safe.y + 10;
        this.transition = null;
        this.activeInspect = null;
        this.lastInspectSig = '';
        this.callbacks.onInspectChange(null);
        this.clearTransientRoomEntities();
        this.syncRoomMusic();
        this.audio.playPortalWarp();
        this.saveAutoSnapshot();
        break;
      }
      case 'bad_trip':
        if (p.redHearts + p.shieldHearts <= 2) {
          // Authentic Isaac Bad Trip mercy: heals to full when at 1 heart!
          if (p.onlyShieldHearts) p.shieldHearts = Math.min(this.maxShieldHearts(), p.shieldHearts + 4);
          else p.redHearts = p.maxRedHearts;
          this.addFloatingText(p.x, p.y - 18, 'NOT-HEILUNG!', '#46e83a', 1.2);
          this.audio.playPickup('heart');
        } else {
          this.damagePlayer(1, 'Verpfuschte Mutagen-Spritze');
        }
        break;
      case 'tears_down':
        p.fireRate = Math.max(1.2, p.fireRate - 0.3);
        p.damage += 0.3;
        this.addFloatingText(p.x, p.y - 18, 'TEARS - · DMG +', '#ff7e29', 1.0);
        this.audio.playError();
        break;
    }
  }

  getActiveItemDescription(): ToastPayload | null {
    const p = this.player;
    if (!p?.activeItemId) return null;
    const def = ACTIVE_BY_ID[p.activeItemId];
    return def ? { title: def.name, subtitle: `${def.subtitle} (${p.activeCharge}/${def.maxCharge})`, quote: def.quote, duration: 2.6 } : null;
  }

  getChipDescription(): ToastPayload | null {
    const p = this.player;
    if (!p?.chipId) return null;
    const def = CHIP_BY_ID[p.chipId];
    if (!def) return null;
    if (def.isSyringe && def.syringeColor) {
      const known = p.identifiedSyringes[def.syringeColor] || p.synergy.phdSyringes;
      let eff = p.syringeMap[def.syringeColor];
      if (p.synergy.phdSyringes && !SYRINGE_EFFECT_INFO[eff].positive) {
        eff = eff === 'bad_trip' ? 'full_heal' : 'tears_up';
      }
      const info = SYRINGE_EFFECT_INFO[eff];
      return {
        title: known ? `${SYRINGE_COLORS[def.syringeColor].label}: ${info.name}` : def.name,
        subtitle: known ? info.desc : def.subtitle,
        quote: def.quote,
        duration: 2.5,
      };
    }
    return { title: def.name, subtitle: def.subtitle, quote: def.quote, duration: 2.5 };
  }

  update(dtRaw: number, input: InputState): void {
    if (!this.running || this.paused) return;
    const dt = Math.min(dtRaw, 0.045);
    this.time += dt;

    // v5.0 Cinematic & Psychedelic timers tick smoothly even during slow-mo death & boss finales!
    if (this.tripRushTimer > 0) this.tripRushTimer = Math.max(0, this.tripRushTimer - dt);
    if (this.parryFlashTimer > 0) this.parryFlashTimer = Math.max(0, this.parryFlashTimer - dt);
    if (this.eldenBannerTimer > 0) this.eldenBannerTimer = Math.max(0, this.eldenBannerTimer - dt);
    if (this.zoomPunch > 0) {
      this.zoomPunch *= Math.pow(0.004, dt);
      if (this.zoomPunch < 0.0005) this.zoomPunch = 0;
    }

    // Dramatic player death slow-mo sequence before Game Over dossier (Agents 2, 5, 8)!
    if (this.dyingPlayerTimer > 0) {
      this.dyingPlayerTimer -= dt;
      this.updateEffects(dt * 0.45);
      if (this.dyingPlayerTimer <= 0) {
        this.finishRunEnd(false);
      }
      return;
    }

    // Dramatic Portal Warp transition into next dimension (Agents 5 & 8)!
    if (this.portalWarpTimer > 0) {
      this.portalWarpTimer -= dt;
      this.updateEffects(dt);
      if (this.portalWarpTimer <= 0) {
        this.completeDimensionWarp();
      }
      return;
    }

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
    if (this.edgeFlashTimer > 0) this.edgeFlashTimer = Math.max(0, this.edgeFlashTimer - dt);
    if (this.whiteFlashTimer > 0) this.whiteFlashTimer = Math.max(0, this.whiteFlashTimer - dt);
    if (this.doorCooldown > 0) this.doorCooldown = Math.max(0, this.doorCooldown - dt);
    if (this.portalEntryCooldown > 0) this.portalEntryCooldown = Math.max(0, this.portalEntryCooldown - dt);
    if (this.stasisTimer > 0) this.stasisTimer = Math.max(0, this.stasisTimer - dt);
    if (this.vomitSfxTimer > 0) this.vomitSfxTimer = Math.max(0, this.vomitSfxTimer - dt);
    if (this.rustBorrowWarnTimer > 0) this.rustBorrowWarnTimer = Math.max(0, this.rustBorrowWarnTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }
    this.camKickX *= Math.pow(0.004, dt);
    this.camKickY *= Math.pow(0.004, dt);

    // Door slam smooth animation
    for (const d of Object.values(this.room.doors)) {
      if (!d) continue;
      const target = d.open ? 0 : 1;
      d.animClose += (target - d.animClose) * Math.min(1, dt * 16);
    }

    // Low-HP Heartbeat Audio!
    if (this.player.redHearts + this.player.shieldHearts <= 2 && this.dyingPlayerTimer <= 0) {
      this.audio.playHeartbeat();
    }

    // Multi-Stage Boss Death Sequence (Agents 5 & 8)!
    if (this.dyingBoss) {
      this.updateDyingBoss(dt);
      this.updateEffects(dt);
      return;
    }

    const combatDt = this.room.mutator === 'hyper_speed' ? dt * 1.22 : dt;

    this.updatePlayer(dt, input);
    if (!this.running || this.dyingPlayerTimer > 0 || this.portalWarpTimer > 0) return;

    if (this.room.vortexCenter && !this.room.cleared) {
      this.updateWarpVortex(dt);
    }
    if (this.room.mutator === 'puke_monsoon' && !this.room.cleared && this.room.enemies.length > 0 && this.stasisTimer <= 0) {
      this.monsoonTimer -= dt;
      if (this.monsoonTimer <= 0) {
        this.monsoonTimer = 3.6;
        this.spawnMonsoonPuddleDrop();
      }
    }

    this.updateOrbitalsAndDrones(dt);
    this.updateMinions(dt);
    this.updateBlackHoles(dt);
    this.updateEnemies(combatDt);
    if (!this.running || this.dyingPlayerTimer > 0) return;

    this.updateProjectiles(combatDt);
    if (!this.running || this.dyingPlayerTimer > 0) return;

    this.updateBombs(dt);
    if (!this.running || this.dyingPlayerTimer > 0) return;

    this.updatePuddles(dt);
    if (!this.running || this.dyingPlayerTimer > 0) return;

    this.updatePickupsPedestalsAndMachines(dt);
    this.updateEffects(dt);
    this.checkRoomClearAndDoors();
  }

  private updateWarpVortex(dt: number): void {
    const vc = this.room.vortexCenter;
    if (!vc) return;
    const p = this.player;
    // Gentle controllable pull on player when not blinking (and outside Blink escape grace window)
    if (p.blinkActiveTimer <= 0 && this.vortexBlinkGrace <= 0) {
      const pdx = vc.x - p.x;
      const pdy = vc.y - p.y;
      const pd = Math.hypot(pdx, pdy);
      if (pd < vc.radius && pd > 12) {
        const pPull = 34 * (1 - pd / (vc.radius * 1.35));
        this.movePlayerWithCornerSlide((pdx / pd) * pPull * dt, (pdy / pd) * pPull * dt, p.synergy.flying);
      }
    }
    // Pull enemies toward the warp center, orbiting cleanly within 52px so they never stack 3-deep
    for (const e of this.room.enemies) {
      if (e.burrowed || e.spawnGrace > 0) continue;
      const edx = vc.x - e.x;
      const edy = vc.y - e.y;
      const ed = Math.hypot(edx, edy);
      const isBoss = Boolean(ENEMY_DEFS[e.kind].isBoss);
      const canFly = Boolean(ENEMY_DEFS[e.kind].flying);
      if (ed < 52) {
        const rx = ed > 0.01 ? edx / ed : Math.cos(e.animSeed);
        const ry = ed > 0.01 ? edy / ed : Math.sin(e.animSeed);
        const tx = -ry;
        const ty = rx;
        const orbitSpd = isBoss ? 36 : 74;
        const outPush = (isBoss ? 18 : 48) * (1 - ed / 52);
        this.moveEnemyWithTiles(e, (tx * orbitSpd - rx * outPush) * dt, (ty * orbitSpd - ry * outPush) * dt, canFly);
      } else if (ed < vc.radius) {
        const ePull = isBoss ? 24 : 58;
        this.moveEnemyWithTiles(e, (edx / ed) * ePull * dt, (edy / ed) * ePull * dt, canFly);
      }
    }
    // Pull floor pickups toward the center
    for (const pk of this.room.pickups) {
      if (pk.price) continue;
      const kdx = vc.x - pk.x;
      const kdy = vc.y - pk.y;
      const kd = Math.hypot(kdx, kdy);
      if (kd < vc.radius && kd > 10) {
        pk.x += (kdx / kd) * 62 * dt;
        pk.y += (kdy / kd) * 62 * dt;
      }
    }
    // Gently curve active projectiles toward the gravity well
    for (const pr of this.projectiles) {
      if (pr.isLob) continue;
      const rdx = vc.x - pr.x;
      const rdy = vc.y - pr.y;
      const rd = Math.hypot(rdx, rdy);
      if (rd < vc.radius && rd > 12) {
        pr.vx += (rdx / rd) * 95 * dt;
        pr.vy += (rdy / rd) * 95 * dt;
      }
    }
  }

  private spawnMonsoonPuddleDrop(): void {
    let mx = ROOM_WIDTH * 0.5;
    let my = ROOM_HEIGHT * 0.5;
    for (let tries = 0; tries < 10; tries++) {
      const cx = this.rng.float(TILE_SIZE + 34, ROOM_WIDTH - TILE_SIZE - 34);
      const cy = this.rng.float(TILE_SIZE + 34, ROOM_HEIGHT - TILE_SIZE - 34);
      if (Math.hypot(cx - this.player.x, cy - this.player.y) >= 85 && !this.collidesTile(cx, cy, 18, false)) {
        mx = cx;
        my = cy;
        break;
      }
    }
    const rainColors = ['#ff47d1', '#9aff4d', '#3ad7f2', '#ffe03d', '#c46bff'];
    const col = this.rng.pick(rainColors);
    this.projectiles.push({
      id: allocEntityId(),
      fromPlayer: false,
      x: mx,
      y: my,
      z: 135,
      vz: -18,
      vx: 0,
      vy: 0,
      radius: 8,
      damage: 1,
      knockback: 0,
      rangeLeft: 180,
      initialRange: 180,
      color: col,
      coreColor: '#ffffff',
      visualStyle: 'vomit',
      spectral: true,
      isLob: true,
      lobTargetX: mx,
      lobTargetY: my,
      age: 0,
    });
    this.addFloatingText(mx, my - 16, 'KOTZ-REGEN!', col, 0.85);
  }

  private updateDyingBoss(dt: number): void {
    const db = this.dyingBoss!;
    const isAndre = db.entity.kind === 'boss_andre';
    const isArmin = db.entity.kind === 'boss_armin';
    db.timer -= dt;
    db.nextPop -= dt;
    db.entity.hitFlash = Math.floor(this.time * (isAndre ? 32 : 24)) % 2 === 0 ? 0.1 : 0;

    if (db.nextPop <= 0) {
      db.nextPop = isAndre ? 0.085 : isArmin ? 0.11 : 0.16;
      const ox = db.entity.x + (Math.random() - 0.5) * db.entity.radius * (isAndre || isArmin ? 2.0 : 1.5);
      const oy = db.entity.y + (Math.random() - 0.5) * db.entity.radius * (isAndre || isArmin ? 2.0 : 1.5);
      this.spawnBurst(ox, oy, isAndre ? '#ff2e63' : isArmin ? '#ffe03d' : '#ff7e29', isAndre ? 13 : 9, isAndre ? 165 : 130, 'shard');
      this.spawnBurst(ox, oy, isAndre ? '#ffe03d' : isArmin ? '#ff7be5' : '#ffe052', isAndre ? 8 : 6, isAndre ? 125 : 105, 'spark');
      if (isAndre || isArmin) {
        this.spawnBurst(ox, oy, '#3ad7f2', 5, 110, 'spark');
      }
      this.triggerShake(isAndre ? 0.18 : 0.14, isAndre ? 7.5 : 5);
      this.audio.playExplosion();
    }

    if (db.timer <= 0) {
      const e = db.entity;
      const def = ENEMY_DEFS[e.kind];
      this.dyingBoss = null;
      this.hitStopTimer = isAndre ? 0.15 : 0.11;
      this.whiteFlashTimer = isAndre ? 0.36 : isArmin ? 0.3 : 0.24;
      this.triggerShake(isAndre ? 0.55 : 0.4, isAndre ? 13 : 10);
      this.addDecal(e.x, e.y, isAndre ? 58 : 44, def.primaryColor, 'splat', 0.52);
      this.spawnBurst(e.x, e.y, def.primaryColor, isAndre ? 52 : 36, isAndre ? 260 : 210, 'droplet');
      this.spawnBurst(e.x, e.y, '#ffe03d', isAndre ? 30 : isArmin ? 28 : 18, isAndre ? 225 : 190, 'shard');
      if (isAndre) {
        this.spawnBurst(e.x, e.y, '#3ad7f2', 20, 200, 'spark');
        this.addFloatingText(e.x, e.y - 36, 'ANDRE AUSGELÖSCHT!!', '#ffe03d', 1.55);
      } else if (isArmin) {
        this.spawnBurst(e.x, e.y, '#ff7be5', 18, 195, 'spark');
        this.spawnBurst(e.x, e.y, '#5cf2ff', 14, 180, 'spark');
        this.addFloatingText(e.x, e.y - 36, 'ARMIN IM NIRVANA!! ☮✨', '#ffe03d', 1.48);
      }
      this.particles.push({
        x: e.x,
        y: e.y,
        vx: 0,
        vy: 0,
        size: isAndre ? 22 : isArmin ? 20 : 16,
        color: isAndre ? '#ff2e63' : isArmin ? '#ffe03d' : '#b7ff4a',
        shape: 'ring',
        ttl: isAndre ? 0.48 : 0.35,
        maxTtl: isAndre ? 0.48 : 0.35,
      });
      if (isAndre) {
        this.particles.push({
          x: e.x,
          y: e.y,
          vx: 0,
          vy: 0,
          size: 14,
          color: '#ffe03d',
          shape: 'ring',
          ttl: 0.36,
          maxTtl: 0.36,
        });
      }
      this.audio.playExplosion();
      this.audio.playVictory();
      this.checkRoomClearAndDoors();
    }
  }

  effectiveDamage(): number {
    const p = this.player;
    let d = p.damage + (p.trinketId === 'tr_acid_coil' ? 1.1 : 0);
    if (p.transformations.includes('cronenberg')) d *= 1.25;
    d *= 1 + p.roomDamageBoost;
    if (p.flaskBuffTimer > 0) d *= 1.32;
    if (p.parryBuffTimer && p.parryBuffTimer > 0) d *= 1.5;
    if (p.spaceTripTimer > 0) d *= 1.28;
    else if (p.overdriveTimer > 0) d *= 1.18;
    if (p.synergy.greedCrown) {
      d *= 1 + Math.min(0.9, Math.floor(p.coins / 10) * 0.22);
    }
    // Monotonic soft diminishing returns on extreme stacked multipliers (strictly <= d, never inflating!)
    if (d > 14) {
      d = 14 + Math.pow(d - 14, 0.8);
    }
    return d;
  }

  effectiveFireRate(): number {
    const p = this.player;
    let fr = p.fireRate + (p.trinketId === 'tr_crab_claw' ? 0.85 : 0);
    if (p.flaskBuffTimer > 0) fr *= 1.28;
    if (p.blinkBuffTimer > 0) fr *= 1.16;
    if (p.spaceTripTimer > 0) fr *= 1.35;
    else if (p.overdriveTimer > 0) fr *= 1.24;
    if (fr > 8.5) {
      fr = 8.5 + Math.pow(fr - 8.5, 0.76);
    }
    return Math.max(0.9, Math.min(11.5, fr));
  }

  /**
   * Measures permanent build strength (items + synergies + weapon overrides, excluding transient bursts)
   * so rooms & bosses adaptively escalate with your powerups instead of evaporating in 0.2s!
   */
  public computePlayerBuildPower(): number {
    const p = this.player;
    if (!p) return 1;
    let baseDmg = p.damage + (p.trinketId === 'tr_acid_coil' ? 1.1 : 0);
    if (p.transformations.includes('cronenberg')) baseDmg *= 1.25;
    if (p.synergy.greedCrown) baseDmg *= 1 + Math.min(0.9, Math.floor(p.coins / 10) * 0.22);
    if (baseDmg > 14) baseDmg = 14 + Math.pow(baseDmg - 14, 0.8);
    let baseFr = p.fireRate + (p.trinketId === 'tr_crab_claw' ? 0.85 : 0);
    if (baseFr > 8.5) baseFr = 8.5 + Math.pow(baseFr - 8.5, 0.76);
    baseFr = Math.max(0.9, Math.min(11.5, baseFr));

    const hasWeaponOverride = p.weaponOverrides.length > 0;
    let synMult = 1;
    if (p.synergy.tripleShot > 0) synMult += Math.min(2.2, p.synergy.tripleShot * 0.65);
    if (p.synergy.vomitCannon) synMult += 0.75;
    if (p.synergy.twinClaws && !hasWeaponOverride) synMult += 0.35;
    if (p.synergy.split) synMult *= 1.32;
    if (p.synergy.explosive) synMult *= 1.28;
    if (p.synergy.chainLightning) synMult *= 1.22;
    if (p.synergy.pinealBurst) synMult *= 1.22;
    if (p.synergy.shroomSpores) synMult *= 1.18;
    if (p.synergy.acidBlotter) synMult *= 1.15;
    if (p.synergy.timeLoopCrit) synMult *= 1.25;
    if (p.synergy.quantumClone) synMult *= 1.3;
    if (p.synergy.discoOrbital) synMult *= 1.15;
    if (p.synergy.helperDrones > 0) synMult *= 1 + Math.min(0.6, p.synergy.helperDrones * 0.22);
    if (p.weaponOverrides.includes('beam')) synMult *= 1.45;
    if (p.weaponOverrides.includes('ring')) synMult *= 1.28;
    if (p.weaponOverrides.includes('saw')) synMult *= 1.25;

    const estDps = baseDmg * baseFr * synMult;
    const dpsRatio = Math.max(1, estDps / 12.5);
    // Gentle floor ignoring innate starter passives so utility builds & Milo Room 1 aren't unfairly taxed!
    const startCount = CHARACTERS[p.charId]?.startPassiveIds.length ?? 0;
    const collectedPassives = Math.max(0, p.passiveIds.length - startCount);
    const itemFloor = 1 + collectedPassives * 0.08;
    return Math.max(dpsRatio, itemFloor);
  }

  effectiveMoveSpeed(): number {
    const p = this.player;
    const base =
      p.moveSpeed +
      (p.trinketId === 'tr_portal_feather' ? 12 : 0) +
      (p.spaceTripTimer > 0 ? 34 : p.overdriveTimer > 0 ? 24 : 0);
    return base * (this.room.mutator === 'hyper_speed' ? 1.22 : 1);
  }

  effectiveLuck(): number {
    return this.player.luck + (this.player.trinketId === 'tr_crooked_dice' ? 3 : 0);
  }

  /**
   * ADHS-OVERDRIVE (Tier 1) & SPACE-TRIP 9000! (Tier 2) Hype Gauge:
   * rapid kills & Riss-Konter Blinks trigger neon hyper-chaos and escalate into full LSD hyperspace!
   */
  private addHype(amount: number): void {
    const p = this.player;
    this.hypeGraceTimer = 1.8;
    let scaled = amount;
    if (p.charId === 'cosmo_klaus' || p.synergy.adhsDrip) scaled *= 2;
    if (this.room.mutator === 'blood_chaos') scaled *= 1.4;

    if (p.spaceTripTimer > 0) {
      p.spaceTripTimer = Math.min(8.5, p.spaceTripTimer + Math.min(0.4, scaled * 0.012));
      p.overdriveTimer = Math.max(p.overdriveTimer, p.spaceTripTimer);
      return;
    }

    if (p.overdriveTimer > 0) {
      p.overdriveTimer = Math.min(7.5, p.overdriveTimer + Math.min(0.65, scaled * 0.02));
      this.tripCharge += scaled * 1.4;
      if (this.tripCharge >= 100) {
        p.spaceTripTimer = 7.5;
        p.overdriveTimer = Math.max(p.overdriveTimer, 7.5);
        this.tripCharge = 0;
        this.whiteFlashTimer = 0.06;
        this.edgeFlashColor = '#3ad7f2';
        this.edgeFlashTimer = 0.42;
        this.triggerShake(0.45, 11);
        let reflectedCount = 0;
        for (const pr of this.projectiles) {
          if (!pr.fromPlayer && Math.hypot(pr.x - p.x, pr.y - p.y) < 185) {
            pr.fromPlayer = true;
            if (pr.isLob) {
              pr.isLob = false;
            }
            pr.z = Math.max(pr.z, 11);
            pr.vz = Math.max(pr.vz, 24);
            if (Math.hypot(pr.vx, pr.vy) < 40) {
              const outAng = Math.atan2(pr.y - p.y, pr.x - p.x);
              pr.vx = Math.cos(outAng) * 280;
              pr.vy = Math.sin(outAng) * 280;
            } else {
              pr.vx = -pr.vx * 1.45;
              pr.vy = -pr.vy * 1.45;
            }
            pr.damage = this.effectiveDamage() * 1.4;
            pr.knockback = p.knockback;
            pr.visualStyle = 'rainbow';
            pr.color = '#ff47d1';
            pr.coreColor = '#ffe03d';
            pr.rangeLeft = 360;
            pr.initialRange = 360;
            pr.homing = true;
            pr.hitIds = [];
            pr.hitBarrels = [];
            this.spawnBurst(pr.x, pr.y, '#3ad7f2', 5, 95, 'spark');
            reflectedCount++;
          }
        }
        if (reflectedCount >= 1) {
          this.addFloatingText(p.x, p.y - 66, 'BULLET-REFLEKT!!', '#ff47d1', 1.35);
        }
        this.particles.push(
          {
            x: p.x,
            y: p.y,
            vx: 0,
            vy: 0,
            size: 18,
            color: '#3ad7f2',
            shape: 'ring',
            ttl: 0.42,
            maxTtl: 0.42,
          },
          {
            x: p.x,
            y: p.y,
            vx: 0,
            vy: 0,
            size: 12,
            color: '#ffe03d',
            shape: 'ring',
            ttl: 0.34,
            maxTtl: 0.34,
          }
        );
        this.spawnBurst(p.x, p.y, '#3ad7f2', 24, 200, 'spark');
        this.spawnBurst(p.x, p.y, '#ffe03d', 18, 180, 'shard');
        this.spawnBurst(p.x, p.y, '#ff47d1', 16, 175, 'spark');
        this.addFloatingText(p.x, p.y - 48, '🌀 SPACE-TRIP 9000!!', '#ffe03d', 1.55);
        this.addSpeechBubble(p.x, p.y - 38, pickRandom(SPACE_TRIP_QUOTES), true, 'vex');
        this.audio.playSpaceTrip();
        this.syncRoomMusic();
        this.callbacks.onStateDirty();
      }
      return;
    }

    p.hypeMeter = Math.min(100, p.hypeMeter + scaled);
    if (p.hypeMeter >= 100) {
      p.hypeMeter = 100;
      p.overdriveTimer = 6.5;
      this.tripCharge = 0;
      this.whiteFlashTimer = 0.22;
      this.edgeFlashColor = '#ff47d1';
      this.edgeFlashTimer = 0.34;
      this.triggerShake(0.32, 8.5);
      // Clear close enemy bullets in a hyper shockwave!
      for (let pi = this.projectiles.length - 1; pi >= 0; pi--) {
        const pr = this.projectiles[pi];
        if (!pr.fromPlayer && Math.hypot(pr.x - p.x, pr.y - p.y) < 125) {
          this.spawnBurst(pr.x, pr.y, '#ff47d1', 4, 80, 'spark');
          this.projectiles.splice(pi, 1);
        }
      }
      this.particles.push({
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        size: 16,
        color: '#ff47d1',
        shape: 'ring',
        ttl: 0.36,
        maxTtl: 0.36,
      });
      this.spawnBurst(p.x, p.y, '#ff47d1', 20, 170, 'spark');
      this.spawnBurst(p.x, p.y, '#b7ff4a', 14, 150, 'shard');
      this.addFloatingText(p.x, p.y - 44, 'ADHS-OVERDRIVE!!', '#ff47d1', 1.42);
      this.addSpeechBubble(p.x, p.y - 36, pickRandom(OVERDRIVE_QUOTES), true, 'vex');
      this.audio.playOverdrive();
      this.syncRoomMusic();
      this.callbacks.onStateDirty();
    }
  }

  private updatePlayer(dt: number, input: InputState): void {
    const p = this.player;
    p.animTime += dt;

    // Hard NaN/Infinity guard so player can NEVER vanish off-screen!
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      const fx = Number.isFinite(p.lastSafeX) ? p.lastSafeX : ROOM_WIDTH * 0.5;
      const fy = Number.isFinite(p.lastSafeY) ? p.lastSafeY : ROOM_HEIGHT * 0.5;
      const safe = this.findSafeFloorPos(fx, fy, p.radius, p.synergy.flying);
      p.x = safe.x;
      p.y = safe.y;
      p.vx = 0;
      p.vy = 0;
      p.blinkActiveTimer = 0;
    }
    if (!Number.isFinite(p.vx)) p.vx = 0;
    if (!Number.isFinite(p.vy)) p.vy = 0;
    if (!Number.isFinite(p.facingX) || !Number.isFinite(p.facingY) || Math.hypot(p.facingX, p.facingY) < 0.01) {
      p.facingX = 0;
      p.facingY = 1;
    }
    if (!Number.isFinite(p.aimX) || !Number.isFinite(p.aimY) || Math.hypot(p.aimX, p.aimY) < 0.01) {
      p.aimX = p.facingX;
      p.aimY = p.facingY;
    }

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.blinkCooldown > 0) p.blinkCooldown = Math.max(0, p.blinkCooldown - dt);
    if (p.flaskBuffTimer > 0) p.flaskBuffTimer = Math.max(0, p.flaskBuffTimer - dt);
    if (p.blinkBuffTimer > 0) p.blinkBuffTimer = Math.max(0, p.blinkBuffTimer - dt);
    if (p.parryBuffTimer && p.parryBuffTimer > 0) p.parryBuffTimer = Math.max(0, p.parryBuffTimer - dt);
    if (this.hypeGraceTimer > 0) this.hypeGraceTimer = Math.max(0, this.hypeGraceTimer - dt);
    if (this.hypeDrainFlashTimer > 0) this.hypeDrainFlashTimer = Math.max(0, this.hypeDrainFlashTimer - dt);
    if (this.vortexBlinkGrace > 0) this.vortexBlinkGrace = Math.max(0, this.vortexBlinkGrace - dt);
    if (p.spaceTripTimer > 0) {
      p.spaceTripTimer = Math.max(0, p.spaceTripTimer - dt);
      if (Math.random() < dt * 22) {
        const tripCols = ['#ff47d1', '#3ad7f2', '#ffe03d', '#9aff4d', '#c46bff'];
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 18,
          y: p.y + (Math.random() - 0.5) * 18,
          vx: -p.vx * 0.25 + (Math.random() - 0.5) * 35,
          vy: -p.vy * 0.25 + (Math.random() - 0.5) * 35,
          size: 4,
          color: tripCols[Math.floor(Math.random() * tripCols.length)],
          shape: 'spark',
          ttl: 0.26,
          maxTtl: 0.26,
        });
      }
      if (p.spaceTripTimer <= 0) {
        this.syncRoomMusic();
      }
    }
    if (p.overdriveTimer > 0) {
      p.overdriveTimer = Math.max(0, p.overdriveTimer - dt);
      p.hypeMeter =
        p.spaceTripTimer > 0
          ? Math.min(100, (p.spaceTripTimer / 7.5) * 100)
          : Math.min(100, (p.overdriveTimer / 6.5) * 100);
      if (Math.random() < dt * 16) {
        this.particles.push({
          x: p.x + (Math.random() - 0.5) * 14,
          y: p.y + (Math.random() - 0.5) * 14,
          vx: -p.vx * 0.25,
          vy: -p.vy * 0.25,
          size: 3.5,
          color: Math.random() < 0.5 ? '#ff47d1' : '#b7ff4a',
          shape: 'spark',
          ttl: 0.22,
          maxTtl: 0.22,
        });
      }
      if (p.overdriveTimer <= 0) {
        p.hypeMeter = 0;
        p.spaceTripTimer = 0;
        this.tripCharge = 0;
        this.syncRoomMusic();
      }
    } else if (p.hypeMeter > 0 && this.comboTimer <= 0 && this.hypeGraceTimer <= 0) {
      const decayRate = (this.room.enemies.length === 0 ? 3.2 : 1.8) * (p.synergy.stardustRush ? 2 : 1);
      p.hypeMeter = Math.max(0, p.hypeMeter - decayRate * dt);
    }
    if (p.hitSpeedBoost > 0) p.hitSpeedBoost = Math.max(0, p.hitSpeedBoost - dt);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.pedestalCooldown > 0) p.pedestalCooldown = Math.max(0, p.pedestalCooldown - dt);
    if (p.recoilTimer > 0) p.recoilTimer = Math.max(0, p.recoilTimer - dt);
    if (p.muzzleFlashTimer > 0) p.muzzleFlashTimer = Math.max(0, p.muzzleFlashTimer - dt);
    if (p.pickupAnim) {
      p.pickupAnim.timer -= dt;
      if (p.pickupAnim.timer <= 0) p.pickupAnim = null;
    }

    // Spring squash & stretch back to (1, 1)
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

    // Track last safe ground tile + automatic stuck-in-tile recovery so player can NEVER get wedged!
    if (!this.collidesTile(p.x, p.y, p.radius, false)) {
      p.lastSafeX = p.x;
      p.lastSafeY = p.y;
    } else if (!p.synergy.flying && p.blinkActiveTimer <= 0) {
      const safe = this.findSafeFloorPos(p.x, p.y, p.radius, false, p.lastSafeX, p.lastSafeY);
      p.x = safe.x;
      p.y = safe.y;
    }

    const wasBlinking = p.blinkActiveTimer > 0;
    if (p.blinkActiveTimer > 0) {
      p.blinkActiveTimer = Math.max(0, p.blinkActiveTimer - dt);
      p.vx = p.blinkDirX * 470;
      p.vy = p.blinkDirY * 470;
      this.afterimages.push({ x: p.x, y: p.y, alpha: 0.6 });

      // v5.3 ELDEN-RING PERFECT BLINK PARRY: near enemy bullet, dashing charger, OR inside danger zone of final 0.26s boss telegraph!
      if (!p.blinkCounteredThisDash) {
        let triggered = false;
        for (let pi = this.projectiles.length - 1; pi >= 0; pi--) {
          const pr = this.projectiles[pi];
          if (!pr.fromPlayer && Math.hypot(pr.x - p.x, pr.y - p.y) <= p.radius + pr.radius + 22) {
            triggered = true;
            break;
          }
        }
        if (!triggered) {
          triggered = this.room.enemies.some((e) => {
            if (e.spawnGrace > 0 || e.dyingFuse) return false;
            const distToEnemy = Math.hypot(e.x - p.x, e.y - p.y);
            // Active melee charge/dash parry!
            if ((e.dashTimer ?? 0) > 0 && distToEnemy <= e.radius + p.radius + 54) {
              return true;
            }
            if (e.telegraphTimer <= 0 || e.telegraphTimer > 0.26) return false;
            const t = e.telegraphType;
            if (t === 'andre_slam') {
              return distToEnemy <= 165;
            }
            if (t === 'nova_ring') {
              return distToEnemy <= 155;
            }
            if (t === 'jump' || t === 'burrow') {
              const tx = e.telegraphX ?? e.x;
              const ty = e.telegraphY ?? e.y;
              return Math.hypot(tx - p.x, ty - p.y) <= e.radius + 95;
            }
            if (t === 'charge') {
              const tx = e.telegraphX ?? p.x;
              const ty = e.telegraphY ?? p.y;
              return distToEnemy <= 145 || this.pointToSegmentDist(p.x, p.y, e.x, e.y, tx, ty) <= 68;
            }
            if (t === 'laser' || t === 'sweeping_laser') {
              const tx = e.telegraphX ?? p.x;
              const ty = e.telegraphY ?? p.y;
              const la = t === 'sweeping_laser' ? (e.sweepStartAngle ?? e.facing) : Math.atan2(ty - e.y, tx - e.x);
              const ex = e.x + Math.cos(la) * 500;
              const ey = e.y + Math.sin(la) * 500;
              return this.pointToSegmentDist(p.x, p.y, e.x, e.y, ex, ey) <= (t === 'sweeping_laser' ? 115 : 64);
            }
            if (t === 'grid' || t === 'andre_cross') {
              const gx = e.telegraphX ?? ROOM_WIDTH * 0.5;
              const gy = e.telegraphY ?? ROOM_HEIGHT * 0.5;
              const nearAxis = Math.abs(p.x - gx) <= 56 || Math.abs(p.y - gy) <= 56;
              const nearDiag =
                t === 'andre_cross' &&
                (Math.abs((p.x - gx) - (p.y - gy)) <= 68 || Math.abs((p.x - gx) + (p.y - gy)) <= 68);
              return nearAxis || nearDiag;
            }
            if (t === 'praise_lord' && e.praiseSpots && e.praiseSpots.length > 0) {
              return e.praiseSpots.some((spot) => Math.hypot(spot.x - p.x, spot.y - p.y) <= 68);
            }
            return false;
          });
        }
        if (triggered) {
          p.blinkCounteredThisDash = true;
          this.triggerBlinkCounter();
        }
      }
    } else {
      const tile = this.tileAtWorld(p.x, p.y);
      const slimeImmune = p.synergy.flying || p.transformations.includes('cronenberg');
      const slimeMult = !slimeImmune && tile === 'slime' ? 0.65 : 1;
      const speedBoost = p.hitSpeedBoost > 0 ? 1.32 : 1;
      const targetVx = input.moveX * this.effectiveMoveSpeed() * slimeMult * speedBoost;
      const targetVy = input.moveY * this.effectiveMoveSpeed() * slimeMult * speedBoost;
      const accel = this.room.mutator === 'low_grav' ? 3.8 : 16;
      p.vx += (targetVx - p.vx) * Math.min(1, accel * dt);
      p.vy += (targetVy - p.vy) * Math.min(1, accel * dt);

      if (Math.hypot(input.moveX, input.moveY) > 0.15) {
        const len = Math.hypot(input.moveX, input.moveY);
        p.facingX = input.moveX / len;
        p.facingY = input.moveY / len;
        if (this.tutorialStep === 0) {
          this.tutorialMoveAcc += dt;
          if (this.tutorialMoveAcc >= 0.75) this.tutorialStep = 1;
        }
      }
    }

    const canHover = p.synergy.flying || p.blinkActiveTimer > 0;
    this.movePlayerWithCornerSlide(p.vx * dt, p.vy * dt, canHover);

    // Smoothly trail Quantum Clone behind Vex!
    const targetCloneX = Math.max(TILE_SIZE + 12, Math.min(ROOM_WIDTH - TILE_SIZE - 12, p.x - p.facingX * 26));
    const targetCloneY = Math.max(TILE_SIZE + 12, Math.min(ROOM_HEIGHT - TILE_SIZE - 12, p.y - p.facingY * 26));
    const curCloneX = Number.isFinite(p.cloneX) ? (p.cloneX as number) : targetCloneX;
    const curCloneY = Number.isFinite(p.cloneY) ? (p.cloneY as number) : targetCloneY;
    const cloneLerp = Math.min(1, dt * 8.5);
    p.cloneX = curCloneX + (targetCloneX - curCloneX) * cloneLerp;
    p.cloneY = curCloneY + (targetCloneY - curCloneY) * cloneLerp;

    // Blink end: Unstuck guard + exit portal visual + Milo landing puddle!
    if (wasBlinking && p.blinkActiveTimer <= 0) {
      this.wallPortals.push({ x: p.x, y: p.y, ttl: 0.34, maxTtl: 0.34, color: p.synergy.blinkShockRing ? '#3ad7f2' : '#46e83a' });
      if (!p.synergy.flying && this.collidesTile(p.x, p.y, p.radius, false)) {
        const safe = this.findSafeFloorPos(p.x, p.y, p.radius, false, p.lastSafeX, p.lastSafeY);
        p.x = safe.x;
        p.y = safe.y;
      }
      if (p.synergy.blinkSlime) {
        this.puddles.push({
          x: p.x,
          y: p.y,
          radius: 26,
          ttl: 4.5,
          maxTtl: 4.5,
          fromPlayer: true,
          color: '#52e8ff',
          dps: 8,
        });
      }
    }

    // Bump-kick own bombs smoothly even in cleared rooms (Agent 6 & 7)!
    for (const b of this.bombs) {
      if (b.fromPlayer && b.fuse < b.maxFuse - 0.25) {
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d < p.radius + 12 && Math.hypot(p.vx, p.vy) > 40) {
          const ang = Math.atan2(b.y - p.y, b.x - p.x);
          b.vx = Math.cos(ang) * 230;
          b.vy = Math.sin(ang) * 230;
        }
      }
    }

    // Spike tile damage
    if (!canHover && this.tileAtWorld(p.x, p.y) === 'spikes') {
      this.damagePlayer(1, 'Stachelfalle');
      if (!this.running || this.dyingPlayerTimer > 0) return;
    }

    // SMART AUTO-AIM 2.0 (LOS + Sticky Hysteresis + Range + Barrel Self-Protection + Priority!)
    const target = this.pickSmartAutoAimTarget();
    let wantFire = false;
    const hasBeam = p.weaponOverrides.includes('beam');
    const hasRing = p.weaponOverrides.includes('ring');
    const hasSaw = p.weaponOverrides.includes('saw');

    if (target) {
      this.lockedTargetId = target.id;
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01) {
        p.aimX = dx / d;
        p.aimY = dy / d;
        p.facingX = p.aimX;
        p.facingY = p.aimY;
      }

      const inRange = hasBeam || d <= p.range * 1.18;
      const barrelHazard = !hasBeam && !hasRing && !p.synergy.spectral && this.hasDangerousBarrelOnLine(p.x, p.y, target.x, target.y);
      wantFire = inRange && !barrelHazard;
    } else {
      this.lockedTargetId = null;
      if (this.room.enemies.length === 0) this.manualFocusId = null;
    }

    // Combinable Weapon Overrides (Agent 6 & 7)!
    if (hasSaw) {
      this.updateSawbladeWeapon(dt, target);
    }

    if (hasBeam && !hasRing) {
      const chargeSpeed = 1.25 * (this.effectiveFireRate() / 3.2);
      if (wantFire) {
        p.chargeRatio = Math.min(1, p.chargeRatio + dt * chargeSpeed);
        if (p.chargeRatio >= 1 && p.fireCooldown <= 0) {
          this.firePortalBeam();
          p.chargeRatio = 0;
          p.fireCooldown = 0.24;
        }
      } else {
        p.chargeRatio = Math.max(0, p.chargeRatio - dt * 2.5);
      }
    } else if (wantFire && p.fireCooldown <= 0) {
      if (hasRing) {
        this.firePlasmaRing(hasBeam); // Beam + Ring = MEGA LASER RINGS!
      } else if (!hasSaw || p.weaponOverrides.length > 1) {
        this.fireStandardShot();
      } else {
        // Sole chainsaw_yoyo still fires secondary proc synergies (vomitCannon, poopMortar, pinealBurst, quantumClone)!
        this.fireSawSecondaryProcs();
      }
      p.fireCooldown = 1 / this.effectiveFireRate();
    }

    // Check Dimension Portal Exit (respects brief cooldown after boss kill so player isn't insta-sucked before loot!)
    if (this.room.portalExit?.active && this.room.cleared && this.portalWarpTimer <= 0 && this.portalEntryCooldown <= 0) {
      const d = Math.hypot(p.x - this.room.portalExit.x, p.y - this.room.portalExit.y);
      if (d < 24) {
        this.startDimensionWarp();
      }
    }
  }

  private fireSawSecondaryProcs(): void {
    const p = this.player;
    const baseAngle = Math.atan2(p.aimY, p.aimX);
    const isTrip = p.spaceTripTimer > 0;
    const baseBounces =
      (p.synergy.mirrorBrain ? Math.max(2, p.synergy.bounce) : p.synergy.bounce) +
      (this.room.mutator === 'lsd_prism' ? 1 : 0);
    p.shotCounter++;
    if (p.synergy.vomitCannon) {
      for (let v = 0; v < 3; v++) {
        const vAng = baseAngle + (v - 1) * 0.24 + (this.rng.next() - 0.5) * 0.16;
        const vSpd = p.shotSpeed * (0.72 + v * 0.14);
        this.projectiles.push({
          id: allocEntityId(),
          fromPlayer: true,
          x: p.x + Math.cos(vAng) * 12,
          y: p.y + Math.sin(vAng) * 12,
          z: 10,
          vz: 28 + v * 10,
          vx: Math.cos(vAng) * vSpd + p.vx * 0.18,
          vy: Math.sin(vAng) * vSpd + p.vy * 0.18,
          radius: Math.max(4.5, p.projectileSize * 0.85),
          damage: this.effectiveDamage() * 0.55,
          knockback: p.knockback * 0.65,
          rangeLeft: p.range * 0.85,
          initialRange: p.range * 0.85,
          color: '#9aff2e',
          coreColor: '#f2ff80',
          visualStyle: 'vomit',
          homing: p.synergy.homing || isTrip,
          bouncesLeft: baseBounces,
          piercing: p.synergy.piercing,
          spectral: p.synergy.spectral,
          poison: true,
          explosive: p.synergy.explosive,
          chainLightning: p.synergy.chainLightning,
          stunChance: p.synergy.stunChance,
          isSubShot: true,
          hitIds: [],
          hitBarrels: [],
          age: 0,
        });
      }
    }
    if (p.synergy.poopMortar && p.shotCounter % 5 === 0) {
      this.projectiles.push({
        id: allocEntityId(),
        fromPlayer: true,
        x: p.x + Math.cos(baseAngle) * 14,
        y: p.y + Math.sin(baseAngle) * 14,
        z: 14,
        vz: 48,
        vx: Math.cos(baseAngle) * (p.shotSpeed * 0.85) + p.vx * 0.18,
        vy: Math.sin(baseAngle) * (p.shotSpeed * 0.85) + p.vy * 0.18,
        radius: 10,
        damage: this.effectiveDamage() * 1.65,
        knockback: p.knockback * 1.4,
        rangeLeft: p.range * 1.05,
        initialRange: p.range * 1.05,
        color: '#8c5327',
        coreColor: '#ffe03d',
        visualStyle: 'poop',
        homing: p.synergy.homing || isTrip,
        poison: true,
        explosive: true,
        isSubShot: true,
        hitIds: [],
        hitBarrels: [],
        age: 0,
      });
      this.audio.playPoopSplat();
    }
    if (p.synergy.pinealBurst && p.shotCounter % 4 === 0) {
      this.firePinealTripNova(baseAngle);
    }
    this.queueQuantumCloneShot(
      baseAngle,
      p.shotSpeed,
      this.effectiveDamage() * 0.6,
      '#ff9c33',
      '#ffffff',
      undefined,
      Math.max(4.5, p.projectileSize * 0.82),
      baseBounces
    );
  }

  private triggerBlinkCounter(): void {
    const p = this.player;
    p.parryBuffTimer = 2.6;
    // Refresh invuln i-frames so the parried slam/laser can NEVER hit 0.25s later!
    p.invulnTimer = Math.max(p.invulnTimer, 0.58);
    this.parryFlashTimer = 0.45;
    this.zoomPunch = 0.055;
    this.hitStopTimer = 0.075;
    this.edgeFlashColor = '#ffe03d';
    this.edgeFlashTimer = 0.3;

    // Delete enemy bullets within 78px into rainbow sparks!
    const rainbowCols = ['#ff47d1', '#3ad7f2', '#ffe03d', '#9aff4d', '#c46bff'];
    let sparkIdx = 0;
    for (let pi = this.projectiles.length - 1; pi >= 0; pi--) {
      const pr = this.projectiles[pi];
      if (!pr.fromPlayer && Math.hypot(pr.x - p.x, pr.y - p.y) <= 78) {
        this.spawnBurst(pr.x, pr.y, rainbowCols[sparkIdx % rainbowCols.length], 7, 135, 'spark');
        sparkIdx++;
        this.projectiles.splice(pi, 1);
      }
    }

    p.tripDoseUg = (p.tripDoseUg ?? 150) + 50;
    this.audio.setTripDose(p.tripDoseUg);
    this.audio.playParryBlink();
    this.triggerShake(0.22, 6);
    this.particles.push({
      x: p.x,
      y: p.y,
      vx: 0,
      vy: 0,
      size: 16,
      color: '#ffe03d',
      shape: 'ring',
      ttl: 0.34,
      maxTtl: 0.34,
    });
    this.addFloatingText(p.x, p.y - 26, '⚡ ELDEN-KONTER!! +50% DMG', '#ffe03d', 1.32);
    this.addSpeechBubble(p.x, p.y - 34, pickRandom(PARRY_BLINK_QUOTES), true, 'vex');
    this.spawnBurst(p.x, p.y, '#ffe03d', 16, 175, 'spark');
    this.spawnBurst(p.x, p.y, '#ff47d1', 12, 155, 'spark');
    this.grantAchievement('ach_counter_blink');
    this.addHype(28);

    if (p.activeItemId) {
      const adef = ACTIVE_BY_ID[p.activeItemId];
      if (adef && p.activeCharge < adef.maxCharge) p.activeCharge++;
    }
    // 5-way rainbow homing counter burst!
    const base = Math.atan2(p.aimY, p.aimX);
    for (let i = -2; i <= 2; i++) {
      const a = base + i * 0.25;
      this.projectiles.push({
        id: allocEntityId(),
        fromPlayer: true,
        x: p.x,
        y: p.y,
        z: 11,
        vz: 20,
        vx: Math.cos(a) * 340,
        vy: Math.sin(a) * 340,
        radius: 6.2,
        damage: this.effectiveDamage() * 1.15,
        knockback: p.knockback,
        rangeLeft: p.range,
        initialRange: p.range,
        color: rainbowCols[(i + 2) % rainbowCols.length],
        coreColor: '#ffffff',
        visualStyle: 'rainbow',
        homing: true,
        piercing: true,
        isSubShot: true,
        hitIds: [],
        age: 0,
      });
    }
    this.callbacks.onStateDirty();
  }

  private pickSmartAutoAimTarget(): EnemyEntity | null {
    const p = this.player;
    if (
      this.manualFocusId !== null &&
      !this.room.enemies.some((e) => e.id === this.manualFocusId && !e.dyingFuse)
    ) {
      this.manualFocusId = null;
    }

    const active = this.room.enemies.filter((e) => !e.burrowed && !e.dyingFuse && e.spawnGrace <= 0);
    if (active.length === 0) return null;
    const grounded = active.filter((e) => e.z <= 24);
    const enemies = grounded.length > 0 ? grounded : active;

    const ignoresRocks = p.synergy.spectral || p.weaponOverrides.includes('beam') || p.weaponOverrides.includes('ring');
    let best: EnemyEntity | null = null;
    let bestScore = -Infinity;

    for (const e of enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      const losClear = ignoresRocks || this.hasLineOfSight(p.x, p.y, e.x, e.y);
      let score = -d;
      if (!losClear) score -= 260;
      if (this.manualFocusId !== null && e.id === this.manualFocusId) score += 420;
      if (e.id === this.lockedTargetId) score += 48; // Sticky hysteresis prevents target flickering!
      if (e.kind === 'synapse_leech' || e.kind === 'slime_hive') score += 90; // Priority threats
      if (ENEMY_DEFS[e.kind].isBoss) score += 60;

      // Deprioritize frontally blocking Shield Guard when player lacks piercing
      if (e.kind === 'shield_guard' && !p.synergy.piercing && (e.shieldOpenTimer ?? 0) <= 0 && e.shieldAngle !== undefined) {
        const toPlayer = Math.atan2(p.y - e.y, p.x - e.x);
        const diff = this.angleDiff(toPlayer, e.shieldAngle);
        if (Math.abs(diff) < 0.8) score -= 240;
      }

      if (score > bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private hasLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(2, Math.ceil(dist / 18));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const tile = this.tileAtWorld(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t);
      if (tile === 'rock' || tile === 'tinted_rock' || tile === 'wall') return false;
    }
    return true;
  }

  private hasDangerousBarrelOnLine(x1: number, y1: number, x2: number, y2: number): boolean {
    const dist = Math.min(76, Math.hypot(x2 - x1, y2 - y1));
    const steps = Math.max(2, Math.ceil(dist / 14));
    const ang = Math.atan2(y2 - y1, x2 - x1);
    for (let i = 1; i <= steps; i++) {
      const sx = x1 + Math.cos(ang) * (i * 14);
      const sy = y1 + Math.sin(ang) * (i * 14);
      if (this.tileAtWorld(sx, sy) === 'barrel') return true;
    }
    return false;
  }

  private findNearestEnemy(x: number, y: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestDist = Infinity;
    let fallback: EnemyEntity | null = null;
    let fallbackDist = Infinity;
    for (const e of this.room.enemies) {
      if (e.burrowed || e.dyingFuse || e.spawnGrace > 0) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (e.z <= 24) {
        if (d < bestDist) {
          bestDist = d;
          best = e;
        }
      } else if (d < fallbackDist) {
        fallbackDist = d;
        fallback = e;
      }
    }
    return best ?? fallback;
  }

  private queueQuantumCloneShot(
    angle: number,
    speed: number,
    damage: number,
    color: string,
    coreColor: string,
    visualStyle: ProjectileVisualStyle | undefined,
    radius: number,
    bouncesLeft: number
  ): void {
    if (!this.player.synergy.quantumClone || this.pendingCloneShots.length >= 12) return;
    this.pendingCloneShots.push({
      delay: 0.14,
      angle,
      speed,
      damage,
      color,
      coreColor,
      visualStyle,
      radius,
      bouncesLeft,
    });
  }

  private fireStandardShot(): void {
    const p = this.player;
    p.shotCounter++;
    p.recoilTimer = 0.09;
    p.muzzleFlashTimer = 0.055;
    p.squashX = 1.11;
    p.squashY = 0.91;

    const isTimeCrit = p.synergy.timeLoopCrit && p.shotCounter % 5 === 0;
    const isTrip = p.spaceTripTimer > 0;
    const isOver = p.overdriveTimer > 0;
    const cyborgExtra = p.transformations.includes('cyborg') ? 2 : 0;
    const hypeExtra = isTrip ? 2 : isOver ? 1 : 0;
    const count = 1 + p.synergy.tripleShot + cyborgExtra + hypeExtra;
    const baseAngle = Math.atan2(p.aimY, p.aimX);
    const spread = count > 1 ? 0.17 : p.flaskBuffTimer > 0 ? (this.rng.next() - 0.5) * 0.14 : 0;
    const sizeMult = (p.trinketId === 'tr_acid_coil' ? 1.2 : 1) * (isTrip ? 1.18 : isOver ? 1.12 : 1);
    const rawBounces =
      (p.synergy.mirrorBrain ? Math.max(2, p.synergy.bounce) : p.synergy.bounce) +
      (this.room.mutator === 'lsd_prism' ? 1 : 0);
    const baseBounces = isTrip ? Math.max(rawBounces, 1) : rawBounces;
    const rangeScaled = p.range * (this.room.mutator === 'low_grav' ? 1.2 : 1);
    const rainbowCols = ['#ff47d1', '#3ad7f2', '#ffe03d', '#9aff4d', '#c46bff'];

    let visualStyle: ProjectileVisualStyle = 'plasma';
    if (isTrip || p.synergy.mirrorBrain || this.room.mutator === 'lsd_prism') {
      visualStyle = 'rainbow';
    } else if (p.synergy.twinClaws || p.synergy.rustBorrow) {
      visualStyle = 'claw';
    } else if (p.synergy.sineLsd) {
      visualStyle = 'lsd_orb';
    }

    const effectivePiercing = Boolean(p.synergy.piercing || p.synergy.rustBorrow || p.synergy.twinClaws);
    let cloneColor = '#46e83a';
    let cloneCore = '#d6ff75';

    for (let i = 0; i < count; i++) {
      const offset = count > 1 ? (i - (count - 1) / 2) * spread : spread;
      const adhsJitter = p.synergy.adhsDrip ? (this.rng.next() * 2 - 1) * 0.42 : 0;
      const ang = baseAngle + offset + adhsJitter;
      const speed = p.shotSpeed * (isTrip ? 1.18 : isOver ? 1.12 : 1);
      const vx = Math.cos(ang) * speed + p.vx * 0.22;
      const vy = Math.sin(ang) * speed + p.vy * 0.22;

      let color = '#46e83a';
      let core = '#d6ff75';
      if (visualStyle === 'rainbow') {
        color = rainbowCols[(Math.floor(this.time * 8) + i) % rainbowCols.length];
        core = '#ffffff';
      } else if (visualStyle === 'claw') {
        color = p.synergy.rustBorrow && !p.synergy.twinClaws ? '#ff7e29' : '#3ad7f2';
        core = '#ffe03d';
      } else if (visualStyle === 'lsd_orb') {
        color = i % 2 === 0 ? '#ff47d1' : '#3ad7f2';
        core = '#ffe03d';
      } else if (isOver && i % 2 === 1) {
        color = '#ff47d1';
        core = '#fff7ad';
      } else if (isTimeCrit) {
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
      if (i === 0) {
        cloneColor = color;
        cloneCore = core;
      }

      const dmg = this.effectiveDamage() * (isTimeCrit ? 3 : 1);
      const perpOffsets = p.synergy.twinClaws ? [-9, 9] : [0];
      const clawMult = p.synergy.twinClaws ? 0.62 : 1;
      const perpX = -Math.sin(ang);
      const perpY = Math.cos(ang);

      for (let pi = 0; pi < perpOffsets.length; pi++) {
        const po = perpOffsets[pi];
        this.projectiles.push({
          id: allocEntityId(),
          fromPlayer: true,
          x: p.x + Math.cos(ang) * 14 + perpX * po,
          y: p.y + Math.sin(ang) * 14 + perpY * po,
          z: 11,
          vz: 24,
          vx,
          vy,
          radius: (p.projectileSize + (isTimeCrit ? 2.5 : 0)) * sizeMult,
          damage: dmg * clawMult,
          knockback: p.knockback * (isTrip ? 1.35 : isOver ? 1.25 : 1),
          rangeLeft: rangeScaled,
          initialRange: rangeScaled,
          color,
          coreColor: core,
          visualStyle,
          sineWave: Boolean(p.synergy.sineLsd),
          sinePhase: this.time * 4 + i * 1.1 + (po > 0 ? Math.PI : 0),
          gravityPull: Boolean(p.synergy.blackHoleGut),
          homing: p.synergy.homing || isTrip,
          bouncesLeft: baseBounces,
          piercing: effectivePiercing,
          spectral: p.synergy.spectral,
          poison: p.synergy.poison || p.synergy.acidTrail,
          explosive: p.synergy.explosive,
          split: p.synergy.split,
          chainLightning: p.synergy.chainLightning,
          stunChance: p.synergy.stunChance,
          isCrit: isTimeCrit,
          isFreeze: isTimeCrit,
          isSubShot: i > 0 || pi > 0,
          hitIds: [],
          hitBarrels: [],
          age: 0,
        });
      }
    }

    // Cursed Vomit Cannon: +3 staggered neon-green splash projectiles with acid puddles!
    if (p.synergy.vomitCannon) {
      for (let v = 0; v < 3; v++) {
        const vAng = baseAngle + (v - 1) * 0.24 + (this.rng.next() - 0.5) * 0.18;
        const vSpd = p.shotSpeed * (0.72 + v * 0.14);
        const vRange = rangeScaled * (0.78 + v * 0.12);
        this.projectiles.push({
          id: allocEntityId(),
          fromPlayer: true,
          x: p.x + Math.cos(vAng) * 12,
          y: p.y + Math.sin(vAng) * 12,
          z: 10,
          vz: 28 + v * 12,
          vx: Math.cos(vAng) * vSpd + p.vx * 0.2,
          vy: Math.sin(vAng) * vSpd + p.vy * 0.2,
          radius: Math.max(4.5, p.projectileSize * 0.85),
          damage: this.effectiveDamage() * 0.55,
          knockback: p.knockback * 0.65,
          rangeLeft: vRange,
          initialRange: vRange,
          color: '#9aff2e',
          coreColor: '#f2ff80',
          visualStyle: 'vomit',
          sineWave: Boolean(p.synergy.sineLsd),
          sinePhase: this.time * 4 + v,
          gravityPull: Boolean(p.synergy.blackHoleGut),
          homing: p.synergy.homing || isTrip,
          bouncesLeft: baseBounces,
          piercing: effectivePiercing,
          spectral: p.synergy.spectral,
          poison: true,
          explosive: p.synergy.explosive,
          chainLightning: p.synergy.chainLightning,
          stunChance: p.synergy.stunChance,
          isSubShot: true,
          hitIds: [],
          hitBarrels: [],
          age: 0,
        });
      }
      if (this.vomitSfxTimer <= 0) {
        this.vomitSfxTimer = 0.36;
        this.audio.playVomit();
      }
    }

    // Hyper Poop Mortar: every 5th shot launches a big explosive cartoon poop!
    if (p.synergy.poopMortar && p.shotCounter % 5 === 0) {
      this.projectiles.push({
        id: allocEntityId(),
        fromPlayer: true,
        x: p.x + Math.cos(baseAngle) * 14,
        y: p.y + Math.sin(baseAngle) * 14,
        z: 14,
        vz: 48,
        vx: Math.cos(baseAngle) * (p.shotSpeed * 0.85) + p.vx * 0.18,
        vy: Math.sin(baseAngle) * (p.shotSpeed * 0.85) + p.vy * 0.18,
        radius: 10,
        damage: this.effectiveDamage() * 1.65,
        knockback: p.knockback * 1.4,
        rangeLeft: rangeScaled * 1.05,
        initialRange: rangeScaled * 1.05,
        color: '#8c5327',
        coreColor: '#ffe03d',
        visualStyle: 'poop',
        gravityPull: Boolean(p.synergy.blackHoleGut),
        homing: p.synergy.homing || isTrip,
        bouncesLeft: isTrip ? Math.max(baseBounces, 1) : undefined,
        poison: true,
        explosive: true,
        isSubShot: true,
        hitIds: [],
        hitBarrels: [],
        age: 0,
      });
      this.audio.playPoopSplat();
    }

    // v5.0 Pineal Burst: every 4th shot explodes a 6-way rainbow trip-nova!
    if (p.synergy.pinealBurst && p.shotCounter % 4 === 0) {
      this.firePinealTripNova(baseAngle);
    }

    // Hyper Quantum Clone: delayed 60%-damage echo shot from trailing clone!
    this.queueQuantumCloneShot(
      baseAngle,
      p.shotSpeed * (isTrip ? 1.15 : 1),
      this.effectiveDamage() * 0.6,
      cloneColor,
      cloneCore,
      visualStyle,
      Math.max(4.5, p.projectileSize * 0.82),
      baseBounces
    );

    this.addCameraKick(-p.aimX * (isTrip ? 2.2 : isOver ? 1.8 : 0.85), -p.aimY * (isTrip ? 2.2 : isOver ? 1.8 : 0.85));
    this.audio.playShot(isTimeCrit ? 1.32 : isTrip ? 1.24 : isOver ? 1.15 : 1, p.projectileSize >= 9.5 || isOver);
  }

  private firePinealTripNova(baseAngle: number): void {
    const p = this.player;
    const novaCols = ['#ff47d1', '#3ad7f2', '#ffe03d', '#9aff4d', '#c46bff', '#ff7e29'];
    const piercing = Boolean(p.synergy.piercing || p.synergy.rustBorrow || p.synergy.twinClaws);
    for (let k = 0; k < 6; k++) {
      const a = baseAngle + (k * Math.PI * 2) / 6;
      this.projectiles.push({
        id: allocEntityId(),
        fromPlayer: true,
        x: p.x + Math.cos(a) * 14,
        y: p.y + Math.sin(a) * 14,
        z: 11,
        vz: 22,
        vx: Math.cos(a) * 290,
        vy: Math.sin(a) * 290,
        radius: 6,
        damage: this.effectiveDamage() * 0.8,
        knockback: p.knockback * 0.75,
        rangeLeft: 215,
        initialRange: 215,
        color: novaCols[k % novaCols.length],
        coreColor: '#ffffff',
        visualStyle: 'rainbow',
        homing: p.synergy.homing || p.spaceTripTimer > 0,
        bouncesLeft: 1,
        piercing,
        isSubShot: true,
        hitIds: [],
        hitBarrels: [],
        age: 0,
      });
    }
    this.particles.push({
      x: p.x,
      y: p.y,
      vx: 0,
      vy: 0,
      size: 14,
      color: '#c46bff',
      shape: 'ring',
      ttl: 0.28,
      maxTtl: 0.28,
    });
    this.spawnBurst(p.x, p.y, '#ff47d1', 10, 130, 'spark');
  }

  private firePlasmaRing(withBeamCombo: boolean): void {
    const p = this.player;
    p.shotCounter++;
    p.recoilTimer = 0.1;
    p.muzzleFlashTimer = 0.06;
    const isTimeCrit = p.synergy.timeLoopCrit && p.shotCounter % 5 === 0;
    const isTrip = p.spaceTripTimer > 0;
    const isOver = p.overdriveTimer > 0;
    const cyborgBonus = p.transformations.includes('cyborg') ? 2 : 0;
    const count = Math.min(
      5,
      1 + p.synergy.tripleShot * 2 + cyborgBonus + (isTrip ? 2 : isOver ? 1 : 0)
    );
    const baseAngle = Math.atan2(p.aimY, p.aimX);
    const startR = 14 + p.projectileSize * 0.6;
    const rawBounces =
      (p.synergy.mirrorBrain ? Math.max(2, p.synergy.bounce) : p.synergy.bounce) +
      (this.room.mutator === 'lsd_prism' ? 1 : 0);
    const baseBounces = isTrip ? Math.max(rawBounces, 1) : rawBounces;
    const ringStyle: ProjectileVisualStyle | undefined =
      isTrip || p.synergy.mirrorBrain || this.room.mutator === 'lsd_prism' ? 'rainbow' : undefined;

    for (let i = 0; i < count; i++) {
      const off = count > 1 ? (i - (count - 1) / 2) * 0.22 : 0;
      const ang = baseAngle + off;
      this.projectiles.push({
        id: allocEntityId(),
        fromPlayer: true,
        x: p.x + Math.cos(ang) * 14,
        y: p.y + Math.sin(ang) * 14,
        z: 10,
        vz: 0,
        vx: Math.cos(ang) * (p.shotSpeed * 0.65) + p.vx * 0.16,
        vy: Math.sin(ang) * (p.shotSpeed * 0.65) + p.vy * 0.16,
        radius: startR,
        ringRadius: startR,
        isRing: true,
        isBeamRing: withBeamCombo,
        damage: this.effectiveDamage() * (withBeamCombo ? 1.05 : 0.62) * (isTimeCrit ? 2.5 : 1),
        knockback: p.knockback * 0.65,
        rangeLeft: p.range * 1.22,
        initialRange: p.range * 1.22,
        color: ringStyle === 'rainbow' ? '#ff47d1' : withBeamCombo ? '#46e83a' : '#3ad7f2',
        coreColor: withBeamCombo ? '#e3ff78' : '#a8ff61',
        visualStyle: ringStyle,
        gravityPull: Boolean(p.synergy.blackHoleGut),
        homing: p.synergy.homing || isTrip,
        bouncesLeft: baseBounces,
        piercing: true,
        spectral: true,
        poison: p.synergy.poison || p.synergy.acidTrail,
        explosive: p.synergy.explosive,
        split: p.synergy.split,
        chainLightning: p.synergy.chainLightning,
        stunChance: p.synergy.stunChance,
        isCrit: isTimeCrit,
        isFreeze: isTimeCrit,
        isSubShot: i > 0,
        hitIds: [],
        hitCooldowns: {},
        hitBarrels: [],
        age: 0,
      });
    }
    if (p.synergy.pinealBurst && p.shotCounter % 4 === 0) {
      this.firePinealTripNova(baseAngle);
    }
    this.queueQuantumCloneShot(
      baseAngle,
      p.shotSpeed * 0.9,
      this.effectiveDamage() * 0.6,
      withBeamCombo ? '#46e83a' : '#3ad7f2',
      '#ffffff',
      ringStyle ?? 'plasma',
      Math.max(5, p.projectileSize * 0.85),
      baseBounces
    );
    if (withBeamCombo) this.audio.playBeam();
    else this.audio.playShot(0.75);
  }

  private firePortalBeam(): void {
    const p = this.player;
    p.shotCounter++;
    p.recoilTimer = 0.16;
    p.muzzleFlashTimer = 0.12;
    p.squashX = 1.22;
    p.squashY = 0.82;

    const isTimeCrit = p.synergy.timeLoopCrit && p.shotCounter % 3 === 0;
    const isTrip = p.spaceTripTimer > 0;
    const isOver = p.overdriveTimer > 0;
    const cyborgBonus = p.transformations.includes('cyborg') ? 2 : 0;
    const count = Math.min(
      5,
      1 + p.synergy.tripleShot * 2 + cyborgBonus + (isTrip ? 2 : isOver ? 1 : 0)
    );
    const baseAngle = Math.atan2(p.aimY, p.aimX);
    // Fixed DPS (Agent 7): 3.6x damage makes the legendary 2-heart beam truly legendary!
    const beamDmg = this.effectiveDamage() * 3.6 * (isTimeCrit ? 2.2 : 1);
    const beamW = Math.min(26, 13 + p.projectileSize * 0.7);
    const hitBarrels = new Set<string>();
    const rainbowCols = ['#ff47d1', '#3ad7f2', '#ffe03d', '#9aff4d', '#c46bff'];

    for (let i = 0; i < count; i++) {
      const off = count > 1 ? (i - (count - 1) / 2) * 0.22 : 0;
      const ang = baseAngle + off;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);

      let endX = p.x + dx * 520;
      let endY = p.y + dy * 520;
      for (let dist = 16; dist <= 540; dist += 10) {
        const sx = p.x + dx * dist;
        const sy = p.y + dy * dist;
        const t = this.tileAtWorld(sx, sy);
        if (t === 'wall') {
          endX = sx;
          endY = sy;
          break;
        }
        if (t === 'barrel' || t === 'crate' || t === 'slime_pile') {
          const bk = `${Math.floor(sx / TILE_SIZE)},${Math.floor(sy / TILE_SIZE)}`;
          if (!hitBarrels.has(bk)) {
            hitBarrels.add(bk);
            this.hitDestructibleAtWorld(sx, sy, beamDmg);
          }
        }
      }

      let midX: number | undefined;
      let midY: number | undefined;
      if (p.synergy.homing) {
        const nearest = this.findNearestEnemy(p.x + dx * 120, p.y + dy * 120);
        if (nearest) {
          midX = nearest.x;
          midY = nearest.y;
        }
      }

      const beamColor =
        isTrip || this.room.mutator === 'lsd_prism' || p.synergy.mirrorBrain
          ? rainbowCols[(Math.floor(this.time * 8) + i) % rainbowCols.length]
          : isTimeCrit
            ? '#3ad7f2'
            : p.synergy.poison
              ? '#b8ff38'
              : '#46e83a';

      this.beams.push({
        x1: p.x + dx * 12,
        y1: p.y + dy * 12,
        x2: endX,
        y2: endY,
        midX,
        midY,
        color: beamColor,
        width: beamW,
        ttl: 0.26,
        maxTtl: 0.26,
        fromPlayer: true,
      });

      // Bounce beam segment if rubber_kinetics / mirrorBrain / lsd_prism!
      if (p.synergy.bounce > 0 || p.synergy.mirrorBrain || this.room.mutator === 'lsd_prism') {
        const refAng = endX <= TILE_SIZE + 14 || endX >= ROOM_WIDTH - TILE_SIZE - 14 ? Math.PI - ang : -ang;
        const rx2 = Math.max(TILE_SIZE, Math.min(ROOM_WIDTH - TILE_SIZE, endX + Math.cos(refAng) * 260));
        const ry2 = Math.max(TILE_SIZE, Math.min(ROOM_HEIGHT - TILE_SIZE, endY + Math.sin(refAng) * 260));
        this.beams.push({
          x1: endX,
          y1: endY,
          x2: rx2,
          y2: ry2,
          color: '#6cecff',
          width: beamW * 0.72,
          ttl: 0.22,
          maxTtl: 0.22,
          fromPlayer: true,
        });
        for (const e of [...this.room.enemies]) {
          if (!e.burrowed && e.spawnGrace <= 0 && this.pointToSegmentDist(e.x, e.y, endX, endY, rx2, ry2) < e.radius + 11) {
            this.applyPlayerHitToEnemy(e, beamDmg * 0.65, Math.cos(refAng) * p.knockback, Math.sin(refAng) * p.knockback, isTimeCrit, isTimeCrit, false);
          }
        }
      }

      for (const e of [...this.room.enemies]) {
        if (e.burrowed || e.spawnGrace > 0) continue;
        const distToLine = this.pointToSegmentDist(e.x, e.y, p.x, p.y, endX, endY);
        const distToMid = midX !== undefined && midY !== undefined ? Math.hypot(e.x - midX, e.y - midY) : 999;
        if (distToLine < e.radius + beamW * 0.85 || distToMid < e.radius + 28) {
          this.applyPlayerHitToEnemy(e, beamDmg, dx * p.knockback * 1.4, dy * p.knockback * 1.4, isTimeCrit, isTimeCrit, true);
        }
      }
    }

    if (p.synergy.pinealBurst && p.shotCounter % 4 === 0) {
      this.firePinealTripNova(baseAngle);
    }

    this.queueQuantumCloneShot(
      baseAngle,
      p.shotSpeed * 1.1,
      this.effectiveDamage() * 1.2,
      '#46e83a',
      '#ffffff',
      isTrip || this.room.mutator === 'lsd_prism' ? 'rainbow' : 'plasma',
      Math.max(5.5, p.projectileSize * 0.9),
      p.synergy.bounce + (this.room.mutator === 'lsd_prism' ? 1 : 0)
    );

    this.addCameraKick(-p.aimX * 4.5, -p.aimY * 4.5);
    this.triggerShake(0.16, 4.5);
    this.audio.playBeam();
  }

  private updateSawbladeWeapon(dt: number, target: EnemyEntity | null): void {
    const p = this.player;
    const maxReach = Math.min(240, p.range * 0.82);
    let targetX = p.x + Math.cos(this.time * 3.4) * 32;
    let targetY = p.y + Math.sin(this.time * 3.4) * 32;
    if (target) {
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const reach = Math.min(d, maxReach);
      targetX = Math.max(TILE_SIZE + 8, Math.min(ROOM_WIDTH - TILE_SIZE - 8, p.x + (dx / d) * reach));
      targetY = Math.max(TILE_SIZE + 8, Math.min(ROOM_HEIGHT - TILE_SIZE - 8, p.y + (dy / d) * reach));
    }
    p.sawX += (targetX - p.sawX) * Math.min(1, 12 * dt);
    p.sawY += (targetY - p.sawY) * Math.min(1, 12 * dt);

    // Saw now scales cleanly with FireRate, ProjectileSize & ALL synergies (Agent 6 & 10)!
    const sawR = 16 + p.projectileSize * 0.6;
    this.sawTickTimer -= dt;
    if (this.sawTickTimer <= 0) {
      this.sawTickTimer = Math.max(0.06, 0.48 / this.effectiveFireRate());
      // Cut crates/barrels/slime piles
      const t = this.tileAtWorld(p.sawX, p.sawY);
      if (t === 'crate' || t === 'slime_pile' || t === 'barrel') {
        this.hitDestructibleAtWorld(p.sawX, p.sawY, this.effectiveDamage() * 0.6);
      }
      for (const e of [...this.room.enemies]) {
        if (e.burrowed || e.spawnGrace > 0) continue;
        if (Math.hypot(e.x - p.sawX, e.y - p.sawY) < e.radius + sawR) {
          p.shotCounter++;
          const crit = p.synergy.timeLoopCrit && p.shotCounter % 5 === 0;
          const mult = p.synergy.tripleShot > 0 ? 1.35 : 1;
          this.applyPlayerHitToEnemy(
            e,
            this.effectiveDamage() * 0.58 * mult * (crit ? 2.5 : 1),
            (e.x - p.sawX) * 3.2,
            (e.y - p.sawY) * 3.2,
            crit,
            crit,
            false
          );
          this.spawnBurst(p.sawX, p.sawY, '#ff9c33', 4, 90, 'spark');
        }
      }
    }
  }

  /**
   * Unified Synergy Hit Pipeline (Agent 6): EVERY weapon applies poison, stun, chain-lightning,
   * explosive, split, freeze, acidBlotter crits, and Swarm-Transformation spiders consistently!
   */
  private applyPlayerHitToEnemy(
    e: EnemyEntity,
    dmg: number,
    kbX: number,
    kbY: number,
    isCrit: boolean,
    isFreeze: boolean,
    allowSplit: boolean
  ): void {
    const p = this.player;
    let finalDmg = dmg;
    let finalCrit = isCrit;
    // v5.0 Acid Blotter: 20% crit chance with rainbow spark bursts!
    if (p.synergy.acidBlotter && this.rng.chance(0.2)) {
      if (!finalCrit) finalDmg *= 2.0;
      finalCrit = true;
      const rb = ['#ff47d1', '#3ad7f2', '#ffe03d', '#9aff4d', '#c46bff'];
      const cIdx = Math.floor(this.time * 12) % rb.length;
      this.spawnBurst(e.x, e.y, rb[cIdx], 8, 145, 'spark');
      this.spawnBurst(e.x, e.y, rb[(cIdx + 2) % rb.length], 6, 125, 'spark');
    }
    this.damageEnemy(e, finalDmg, kbX, kbY, finalCrit);

    // Swarm Transformation (3x Swarm items = Guppy equivalent!): 25% chance to spawn homing spider!
    if (p.transformations.includes('swarm') && this.minions.length < 8 && this.rng.chance(0.25)) {
      this.minions.push({
        id: allocEntityId(),
        kind: 'spider',
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        hp: 8,
        ttl: 12,
        color: '#3ad7f2',
      });
    }

    if (p.synergy.poison || p.synergy.acidTrail) {
      e.poisonTimer = 3.5;
      if (this.puddles.length < 22) {
        this.puddles.push({
          x: e.x,
          y: e.y,
          radius: 18,
          ttl: 2.5,
          maxTtl: 2.5,
          fromPlayer: true,
          color: '#88f026',
          dps: 5.5,
        });
      }
    }
    if (isFreeze && e.hp > 0) {
      this.applyEnemyCC(e, 'freeze', 0.9);
    }
    if (p.synergy.stunChance > 0 && e.hp > 0 && this.rng.chance(p.synergy.stunChance)) {
      if (this.applyEnemyCC(e, 'stun', 0.78)) {
        this.addFloatingText(e.x, e.y - 18, 'ABGELEHNT!', '#ff9b42', 0.85);
      }
    }
    if (p.synergy.chainLightning) {
      this.triggerChainLightning(e, dmg * 0.52);
    }
    if (p.synergy.explosive && (p.synergy.piercing || p.weaponOverrides.length > 0 || p.synergy.discoOrbital)) {
      // Fixes piercing + explosive AND Plasma Ring / Portal Beam / Sawblade / Disco Orbital + explosive!
      this.detonateExplosion(e.x, e.y, 40, dmg * 0.55, true, false);
    }
    if (allowSplit && p.synergy.split) {
      const base = Math.atan2(kbY || p.aimY, kbX || p.aimX);
      const splitBounces =
        (p.synergy.mirrorBrain ? Math.max(2, p.synergy.bounce) : p.synergy.bounce) +
        (this.room.mutator === 'lsd_prism' ? 1 : 0);
      const splitStyle: ProjectileVisualStyle | undefined =
        p.spaceTripTimer > 0 || p.synergy.mirrorBrain || this.room.mutator === 'lsd_prism' ? 'rainbow' : undefined;
      for (const sAng of [-0.75, 0.75]) {
        const a = base + sAng;
        // Split sub-shots now inherit ALL synergies (except split to prevent infinite recursion)!
        this.projectiles.push({
          id: allocEntityId(),
          fromPlayer: true,
          x: e.x,
          y: e.y,
          z: 9,
          vz: 16,
          vx: Math.cos(a) * 245,
          vy: Math.sin(a) * 245,
          radius: Math.max(3.8, p.projectileSize * 0.65),
          damage: dmg * 0.52,
          knockback: p.knockback * 0.5,
          rangeLeft: 135,
          initialRange: 135,
          color: '#7cff57',
          coreColor: '#ffffff',
          visualStyle: splitStyle,
          gravityPull: Boolean(p.synergy.blackHoleGut),
          homing: p.synergy.homing,
          bouncesLeft: splitBounces,
          piercing: p.synergy.piercing,
          spectral: p.synergy.spectral,
          poison: p.synergy.poison || p.synergy.acidTrail,
          chainLightning: p.synergy.chainLightning,
          stunChance: p.synergy.stunChance,
          isSubShot: true,
          hitIds: [e.id],
          hitBarrels: [],
          age: 0,
        });
      }
    }
  }

  private updateOrbitalsAndDrones(dt: number): void {
    const p = this.player;
    p.orbitalAngle += dt * 3.6;

    if (p.synergy.orbitals > 0) {
      for (let i = 0; i < p.synergy.orbitals; i++) {
        const ang = p.orbitalAngle + (i * Math.PI * 2) / p.synergy.orbitals;
        const ox = p.x + Math.cos(ang) * 30;
        const oy = p.y + Math.sin(ang) * 30;
        for (let pi = this.projectiles.length - 1; pi >= 0; pi--) {
          const pr = this.projectiles[pi];
          if (!pr.fromPlayer && Math.hypot(pr.x - ox, pr.y - oy) < pr.radius + 11) {
            this.spawnBurst(pr.x, pr.y, '#7bd8ee', 5, 75, 'spark');
            this.projectiles.splice(pi, 1);
          }
        }
        for (const e of [...this.room.enemies]) {
          if (!e.burrowed && e.spawnGrace <= 0 && Math.hypot(e.x - ox, e.y - oy) < e.radius + 10) {
            this.damageEnemy(e, 16 * dt, 0, 0, false);
          }
        }
      }
    }

    // Hyper Disco Ball Orbital: rotating rainbow laser turret (every 0.75s within 165px)!
    if (p.synergy.discoOrbital) {
      if (this.discoFireTimer > 0) this.discoFireTimer = Math.max(0, this.discoFireTimer - dt);
      if (this.discoFireTimer <= 0 && this.room.enemies.length > 0) {
        const ang = p.orbitalAngle * 1.4;
        const ox = p.x + Math.cos(ang) * 36;
        const oy = p.y + Math.sin(ang) * 36;
        const target = this.findNearestEnemy(ox, oy);
        if (target && Math.hypot(target.x - ox, target.y - oy) <= 165) {
          this.discoFireTimer = 0.75;
          const discoColors = ['#ff47d1', '#3ad7f2', '#ffe03d', '#9aff4d', '#c46bff', '#ff7e29'];
          const col = discoColors[Math.floor(this.time * 6) % discoColors.length];
          this.beams.push({
            x1: ox,
            y1: oy,
            x2: target.x,
            y2: target.y,
            color: col,
            width: 6,
            ttl: 0.16,
            maxTtl: 0.16,
            fromPlayer: true,
          });
          const la = Math.atan2(target.y - oy, target.x - ox);
          this.applyPlayerHitToEnemy(
            target,
            this.effectiveDamage() * 0.65,
            Math.cos(la) * 45,
            Math.sin(la) * 45,
            false,
            false,
            false
          );
          this.spawnBurst(target.x, target.y, col, 5, 95, 'spark');
          this.audio.playShot(1.45, false);
        }
      }
    }

    // Hyper Quantum Clone delayed 60%-damage shots!
    if (this.pendingCloneShots.length > 0) {
      const cx = Number.isFinite(p.cloneX) ? (p.cloneX as number) : p.x - 18;
      const cy = Number.isFinite(p.cloneY) ? (p.cloneY as number) : p.y + 10;
      for (let i = this.pendingCloneShots.length - 1; i >= 0; i--) {
        const shot = this.pendingCloneShots[i];
        shot.delay -= dt;
        if (shot.delay <= 0) {
          this.pendingCloneShots.splice(i, 1);
          const t = this.findNearestEnemy(cx, cy);
          const ang = t ? Math.atan2(t.y - cy, t.x - cx) : shot.angle;
          this.projectiles.push({
            id: allocEntityId(),
            fromPlayer: true,
            x: cx,
            y: cy,
            z: 10,
            vz: 18,
            vx: Math.cos(ang) * shot.speed,
            vy: Math.sin(ang) * shot.speed,
            radius: shot.radius,
            damage: shot.damage,
            knockback: p.knockback * 0.6,
            rangeLeft: p.range * 0.95,
            initialRange: p.range * 0.95,
            color: shot.color,
            coreColor: shot.coreColor,
            visualStyle: shot.visualStyle,
            sineWave: Boolean(p.synergy.sineLsd),
            sinePhase: this.time * 4 + 1.5,
            gravityPull: Boolean(p.synergy.blackHoleGut),
            homing: p.synergy.homing,
            bouncesLeft: shot.bouncesLeft,
            piercing: Boolean(p.synergy.piercing || p.synergy.rustBorrow || p.synergy.twinClaws),
            spectral: p.synergy.spectral,
            poison: p.synergy.poison || p.synergy.acidTrail,
            chainLightning: p.synergy.chainLightning,
            stunChance: p.synergy.stunChance,
            isSubShot: true,
            hitIds: [],
            hitBarrels: [],
            age: 0,
          });
        }
      }
    }

    if (p.synergy.helperDrones > 0) {
      p.droneFireTimer -= dt;
      if (p.droneFireTimer <= 0 && this.room.enemies.length > 0) {
        const target = this.findNearestEnemy(p.x, p.y);
        if (target) {
          p.droneFireTimer = Math.max(0.28, 1.85 / this.effectiveFireRate());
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
              z: 10,
              vz: 14,
              vx: Math.cos(toAng) * 290,
              vy: Math.sin(toAng) * 290,
              radius: 4.5,
              damage: Math.max(2.2, this.effectiveDamage() * 0.48),
              knockback: 45,
              rangeLeft: 255,
              initialRange: 255,
              color: '#3ad7f2',
              coreColor: '#ffffff',
              homing: p.synergy.homing,
              bouncesLeft: p.synergy.bounce,
              piercing: p.synergy.piercing,
              spectral: p.synergy.spectral,
              poison: p.synergy.poison,
              explosive: p.synergy.explosive,
              chainLightning: p.synergy.chainLightning,
              stunChance: p.synergy.stunChance,
              isSubShot: true,
              hitIds: [],
              hitBarrels: [],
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
      const target = this.findNearestEnemy(m.x, m.y);
      if (target) {
        const ang = Math.atan2(target.y - m.y, target.x - m.x);
        const spd = m.kind === 'meeseek' ? 172 : 155;
        m.vx = Math.cos(ang) * spd;
        m.vy = Math.sin(ang) * spd;
      } else {
        m.vx *= 0.9;
        m.vy *= 0.9;
      }
      m.x = Math.max(TILE_SIZE + 8, Math.min(ROOM_WIDTH - TILE_SIZE - 8, m.x + m.vx * dt));
      m.y = Math.max(TILE_SIZE + 8, Math.min(ROOM_HEIGHT - TILE_SIZE - 8, m.y + m.vy * dt));

      for (const e of [...this.room.enemies]) {
        if (!e.burrowed && e.spawnGrace <= 0 && Math.hypot(e.x - m.x, e.y - m.y) < e.radius + 11) {
          if (m.kind === 'meeseek') {
            this.detonateExplosion(m.x, m.y, 60, 30 + this.effectiveDamage() * 3, true, false);
          } else {
            this.damageEnemy(e, 10 + this.effectiveDamage() * 1.5, 0, 0, false);
            this.spawnBurst(m.x, m.y, '#46e83a', 8, 95, 'droplet');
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
        if (e.burrowed || e.spawnGrace > 0) continue;
        const dx = bh.x - e.x;
        const dy = bh.y - e.y;
        const d = Math.hypot(dx, dy);
        if (d < bh.radius && d > 4) {
          const pull = ENEMY_DEFS[e.kind].isBoss ? 55 : 155;
          // Uses moveEnemyWithTiles so Black Holes NEVER pull enemies inside rocks (Agent 10 fix)!
          this.moveEnemyWithTiles(e, (dx / d) * pull * dt, (dy / d) * pull * dt, Boolean(ENEMY_DEFS[e.kind].flying));
          if (d < 28) this.damageEnemy(e, 24 * dt, 0, 0, false);
        }
      }
      for (let pi = this.projectiles.length - 1; pi >= 0; pi--) {
        const pr = this.projectiles[pi];
        if (!pr.fromPlayer && Math.hypot(pr.x - bh.x, pr.y - bh.y) < bh.radius * 0.78) {
          this.projectiles.splice(pi, 1);
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const frozenWorld = this.stasisTimer > 0;
    const p = this.player;

    // Pairwise Soft-Separation so enemies never stack on 1 pixel (Agent 7)!
    for (let i = 0; i < this.room.enemies.length; i++) {
      const a = this.room.enemies[i];
      if (a.burrowed || a.spawnGrace > 0) continue;
      for (let j = i + 1; j < this.room.enemies.length; j++) {
        const b = this.room.enemies[j];
        if (b.burrowed || b.spawnGrace > 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.1;
        const minD = a.radius + b.radius + 4;
        if (d < minD) {
          const push = (minD - d) * 3.5 * dt;
          const ux = dx / d;
          const uy = dy / d;
          if (!ENEMY_DEFS[a.kind].isBoss) this.moveEnemyWithTiles(a, -ux * push, -uy * push, Boolean(ENEMY_DEFS[a.kind].flying));
          if (!ENEMY_DEFS[b.kind].isBoss) this.moveEnemyWithTiles(b, ux * push, uy * push, Boolean(ENEMY_DEFS[b.kind].flying));
        }
      }
    }

    for (const e of [...this.room.enemies]) {
      const def = ENEMY_DEFS[e.kind];
      recordSeenEnemy(this.meta, e.kind);

      // Spawn materialization grace (0.52s portal rift — ZERO cheap spawn hits!)
      if (e.spawnGrace > 0) {
        e.spawnGrace = Math.max(0, e.spawnGrace - dt);
        continue;
      }

      // Fair boom_blob 0.65s dying fuse countdown (Agent 7)!
      if (e.dyingFuse !== undefined) {
        e.dyingFuse -= dt;
        this.moveEnemyWithTiles(e, e.kbVx * dt, e.kbVy * dt, false);
        e.kbVx *= Math.pow(0.02, dt);
        e.kbVy *= Math.pow(0.02, dt);
        if (e.dyingFuse <= 0) {
          const idx = this.room.enemies.findIndex((x) => x.id === e.id);
          if (idx >= 0) this.room.enemies.splice(idx, 1);
          this.detonateExplosion(e.x, e.y, 60, 26, false, true);
        }
        continue;
      }

      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.hitSquash > 0) e.hitSquash = Math.max(0, e.hitSquash - dt * 6);
      if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
      if (e.freezeTimer > 0) e.freezeTimer = Math.max(0, e.freezeTimer - dt);
      if (e.dashTimer && e.dashTimer > 0) e.dashTimer = Math.max(0, e.dashTimer - dt);
      if (e.ccImmuneTimer && e.ccImmuneTimer > 0) e.ccImmuneTimer = Math.max(0, e.ccImmuneTimer - dt);
      if (e.phaseInvulnTimer && e.phaseInvulnTimer > 0) e.phaseInvulnTimer = Math.max(0, e.phaseInvulnTimer - dt);
      if (e.goldDropCooldown && e.goldDropCooldown > 0) e.goldDropCooldown = Math.max(0, e.goldDropCooldown - dt);
      if (e.shieldOpenTimer && e.shieldOpenTimer > 0) e.shieldOpenTimer = Math.max(0, e.shieldOpenTimer - dt);
      if (e.vomitMouthTimer && e.vomitMouthTimer > 0) e.vomitMouthTimer = Math.max(0, e.vomitMouthTimer - dt);
      if (e.slamSweepTimer && e.slamSweepTimer > 0) e.slamSweepTimer = Math.max(0, e.slamSweepTimer - dt);
      if (e.praiseBeamTimer && e.praiseBeamTimer > 0) e.praiseBeamTimer = Math.max(0, e.praiseBeamTimer - dt);
      if (e.recentDamage && e.recentDamage > 0) e.recentDamage = Math.max(0, e.recentDamage - e.maxHp * 0.18 * dt);

      // Always verify boss phase thresholds even while stunned/frozen/telegraphing so phases are NEVER skipped!
      if (def.isBoss) {
        this.checkBossPhaseTransition(e);
      }

      // Parabolic jump Z-axis physics (Glibber-Rex, Slimes & Head-Crab — ironclad ceiling prevents Z-orbit!)
      const maxZ = def.isBoss ? 56 : 20;
      if (e.z > 0 || e.vz !== 0) {
        e.z += e.vz * dt;
        e.vz -= 520 * dt;
        if (e.z > maxZ) {
          e.z = maxZ;
          if (e.vz > 0) e.vz = 0;
        }
        if (e.z <= 0) {
          e.z = 0;
          e.vz = 0;
          if (!def.flying && this.collidesTile(e.x, e.y, e.radius, false)) {
            const safe = this.findSafeFloorPos(e.x, e.y, e.radius, false);
            e.x = safe.x;
            e.y = safe.y;
          }
          if (e.kind === 'boss_glibber' || e.kind === 'boss_glibber_half') {
            this.onGlibberLanding(e);
          }
        }
      }

      // Poison DoT
      if (e.poisonTimer > 0) {
        e.poisonTimer -= dt;
        e.poisonTick -= dt;
        if (e.poisonTick <= 0) {
          e.poisonTick = 0.45;
          this.damageEnemy(e, Math.max(1.3, this.effectiveDamage() * 0.45), 0, 0, false);
          this.spawnBurst(e.x, e.y, '#99ff33', 3, 45, 'droplet');
          if (e.hp <= 0) continue;
        }
      }

      // Apply DEDICATED Knockback even while stunned/frozen (Agent 8 1-Frame Knockback Fix!)
      const canFly = Boolean(def.flying || e.burrowed || e.z > 0.5);
      // Ground-enemy unsticking safety net (fixes large Champions like poop_golem r=22 getting wedged!)
      if (!canFly && !e.burrowed && this.collidesTile(e.x, e.y, e.radius, false)) {
        const safe = this.findSafeFloorPos(e.x, e.y, e.radius, false);
        e.x = safe.x;
        e.y = safe.y;
      }
      if (Math.hypot(e.kbVx, e.kbVy) > 4) {
        this.moveEnemyWithTiles(e, e.kbVx * dt, e.kbVy * dt, canFly);
        const kbDamp = this.room.mutator === 'low_grav' ? 0.14 : 0.012;
        e.kbVx *= Math.pow(kbDamp, dt);
        e.kbVy *= Math.pow(kbDamp, dt);

        // Tactical environmental bonus: knocking enemies into spikes deals bonus damage (Agent 2)!
        if (!canFly && this.tileAtWorld(e.x, e.y) === 'spikes' && Math.hypot(e.kbVx, e.kbVy) > 45) {
          this.damageEnemy(e, 4, 0, 0, false);
          if (e.hp <= 0) continue;
        }
      }

      if (frozenWorld || e.stunTimer > 0 || e.freezeTimer > 0) continue;

      // Green Toxic Champion leaves damaging acid trail (seeded RNG for full seed determinism!)
      if (e.champion === 'green' && this.rng.chance(Math.min(1, dt * 2.2))) {
        this.puddles.push({
          x: e.x,
          y: e.y,
          radius: 16,
          ttl: 2.8,
          maxTtl: 2.8,
          fromPlayer: false,
          color: '#a3ff26',
          dps: 1,
        });
      }

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const toPlayerAngle = Math.atan2(dy, dx);
      e.facing = toPlayerAngle;

      const step = this.getStepScale();
      const loopSpeedBoost =
        step.speed +
        Math.min(0.45, this.floor.loopCount * 0.13) +
        (this.difficulty === 'chaos' ? 0.18 : 0) +
        (e.champion === 'red' ? 0.25 : 0);
      const glassSpeedMult = p.synergy.glassGod ? 1.25 : 1;

      const isBossLeaping = (e.kind === 'boss_glibber' || e.kind === 'boss_glibber_half') && e.z > 0;
      const isDashing = (e.dashTimer ?? 0) > 0;

      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        if (e.telegraphTimer <= 0) {
          this.executeEnemyTelegraphedAction(e, toPlayerAngle);
        }
      } else if (!isBossLeaping && !isDashing) {
        e.attackCooldown -= dt * loopSpeedBoost;
        e.stateTimer -= dt;
        this.runEnemyAI(e, def.speed * loopSpeedBoost * glassSpeedMult, dx, dy, dist, toPlayerAngle, dt);
      }

      this.moveEnemyWithTiles(e, e.vx * dt, e.vy * dt, canFly);
      if (isBossLeaping) {
        // Zero horizontal drag during parabolic boss leap so Glibber-Rex lands cleanly on its red telegraph!
      } else if (isDashing) {
        const dashDrag = Math.pow(0.32, dt);
        e.vx *= dashDrag;
        e.vy *= dashDrag;
      } else if (e.z > 0) {
        const airDrag = Math.pow(0.24, dt);
        e.vx *= airDrag;
        e.vy *= airDrag;
      } else {
        e.vx *= Math.pow(0.06, dt);
        e.vy *= Math.pow(0.06, dt);
      }

      // v5.1 Step-by-Step Contact Damage: Dim 1 Normal = fair 1 half-heart (bosses 2) -> Dim 2 Escalation -> Dim 3/Chaos Full Elden Ring!
      if (!e.burrowed && e.z < 14 && p.invulnTimer <= 0 && Math.hypot(p.x - e.x, p.y - e.y) < p.radius + e.radius - 2) {
        const isHeavyEnemy =
          e.kind === 'poop_golem' ||
          e.kind === 'puke_hydra' ||
          e.kind === 'flesh_charger' ||
          e.kind === 'shredder_bot' ||
          e.kind === 'clone_vex';
        let dmg: number;
        if (step.tier === 1) {
          // Dim 1 Normal: bosses deal 2 on direct body slam, all normal enemies & champions deal 1!
          dmg = def.isBoss && e.kind !== 'boss_glibber_half' ? 2 : 1;
        } else if (step.tier === 2) {
          // Dim 2 Escalation: bosses, red champions & heavy brutes deal 2; standard mobs deal 1!
          dmg = def.isBoss || e.champion === 'red' || isHeavyEnemy ? 2 : 1;
        } else {
          // Dim 3 / Chaos / Loop+: full Elden-Ring brutality!
          const isLethalChamp = Boolean(e.champion);
          dmg = def.isBoss || isLethalChamp || isHeavyEnemy ? 2 : def.contactDamage;
        }
        this.damagePlayer(dmg, def.name);
        if (!this.running || this.dyingPlayerTimer > 0) return;
      }
    }
  }

  private getStepScale(): {
    tier: 1 | 2 | 3;
    speed: number;
    bullet: number;
    lead: number;
    invuln: number;
    grace: number;
  } {
    const power = this.computePlayerBuildPower();
    // Adaptive Multiverse Pushback: stronger powerup builds make enemies faster & deadlier too!
    const pSpd = Math.min(0.24, Math.max(0, (power - 1.35) * 0.032));
    const pBul = Math.min(0.26, Math.max(0, (power - 1.35) * 0.036));
    const pLead = Math.min(0.08, Math.max(0, (power - 1.5) * 0.014));

    if (this.difficulty === 'chaos' || this.floor.loopCount > 0 || this.floor.dimension === 3) {
      return {
        tier: 3,
        speed: 1.32 + pSpd,
        bullet: 1.44 + pBul,
        lead: Math.min(0.28, 0.22 + pLead),
        invuln: 0.6,
        grace: 0.34,
      };
    }
    if (this.floor.dimension === 2) {
      return {
        tier: 2,
        speed: 1.2 + pSpd,
        bullet: 1.28 + pBul,
        lead: Math.min(0.24, 0.16 + pLead),
        invuln: 0.72,
        grace: 0.42,
      };
    }
    // Dim 1 Normal: fair Room 1 opening, then ramps smoothly with room depth & picked-up powerups!
    const roomDist = Math.abs(this.room.gx) + Math.abs(this.room.gy);
    const isOpening = roomDist <= 1 && this.room.type !== 'boss' && power < 1.5;
    return {
      tier: 1,
      speed: (isOpening ? 1.02 : 1.1) + pSpd,
      bullet: (isOpening ? 1.1 : 1.18) + pBul,
      lead: Math.min(0.18, (isOpening ? 0.06 : 0.1) + pLead),
      invuln: power >= 2.2 ? 0.78 : 0.88,
      grace: 0.5,
    };
  }

  private leadAimPoint(leadSec?: number): { x: number; y: number } {
    const p = this.player;
    const stepLead = this.getStepScale().lead;
    const sec = leadSec !== undefined ? Math.min(leadSec, stepLead) : stepLead;
    return {
      x: Math.max(TILE_SIZE + 14, Math.min(ROOM_WIDTH - TILE_SIZE - 14, p.x + p.vx * sec)),
      y: Math.max(TILE_SIZE + 14, Math.min(ROOM_HEIGHT - TILE_SIZE - 14, p.y + p.vy * sec)),
    };
  }

  private leadAimAngle(e: EnemyEntity, leadSec?: number): number {
    const pt = this.leadAimPoint(leadSec);
    return Math.atan2(pt.y - e.y, pt.x - e.x);
  }

  private triggerBossPhaseTransition(e: EnemyEntity, newPhase: number, bannerText: string, color: string): void {
    e.phase = newPhase;
    e.comboStep = 0;
    // Brief phase-transition shield prevents same-frame multi-hits from skipping straight to Phase 3 or death!
    e.phaseInvulnTimer = 0.52;
    e.stunTimer = 0;
    e.freezeTimer = 0;
    this.audio.playBossPhaseRoar();
    this.zoomPunch = 0.05;
    this.triggerShake(0.42, 9);
    this.whiteFlashTimer = Math.max(this.whiteFlashTimer, 0.22);
    this.addFloatingText(e.x, e.y - 42, bannerText, color, 1.42);
    this.spawnBurst(e.x, e.y, color, 28, 190, 'spark');
    this.spawnBurst(e.x, e.y, '#ffe03d', 20, 160, 'shard');
    this.particles.push(
      { x: e.x, y: e.y, vx: 0, vy: 0, size: 18, color, shape: 'ring', ttl: 0.4, maxTtl: 0.4 },
      { x: e.x, y: e.y, vx: 0, vy: 0, size: 10, color: '#ffe03d', shape: 'ring', ttl: 0.3, maxTtl: 0.3 }
    );
    const ringN = newPhase >= 3 ? 14 : 10;
    const spin = this.time * 1.4;
    const dmg = this.getStepScale().tier === 1 || e.kind === 'boss_glibber_half' ? 1 : 2;
    for (let i = 0; i < ringN; i++) {
      this.spawnEnemyBullet(e.x, e.y, spin + (i * Math.PI * 2) / ringN, 142, 6, color, { damage: dmg });
    }
    this.syncRoomMusic();
  }

  /**
   * Centralized boss phase transition trigger (runs on hit AND before CC early-returns in updateEnemies)
   * so stuns, freezes, telegraphs, or multi-hits can NEVER skip Phase 2 or Phase 3!
   */
  private checkBossPhaseTransition(e: EnemyEntity): void {
    if (e.maxHp <= 0 || e.hp <= 0) return;
    const ratio = e.hp / e.maxHp;
    switch (e.kind) {
      case 'boss_glibber':
        if (ratio <= 0.66 && e.phase === 1) {
          this.triggerBossPhaseTransition(e, 2, 'PHASE 2: SÄURE-RASEREI!', '#9aff4d');
        }
        break;
      case 'boss_glibber_half':
        if (ratio <= 0.33 && e.phase < 3) {
          this.triggerBossPhaseTransition(e, 3, 'PHASE 3: LETZTE ZELL-WUT!', '#d2ff4d');
        }
        break;
      case 'boss_kraken':
        if (ratio <= 0.66 && e.phase === 1) {
          this.triggerBossPhaseTransition(e, 2, 'PHASE 2: GLAS ZERBROCHEN!', '#ff8a33');
        } else if (ratio <= 0.33 && e.phase === 2) {
          this.triggerBossPhaseTransition(e, 3, 'PHASE 3: TINTEN-APOKALYPSE!', '#ff47d1');
        }
        break;
      case 'boss_cronenberg':
        if (ratio <= 0.66 && e.phase === 1) {
          this.triggerBossPhaseTransition(e, 2, 'PHASE 2: MUTATION!', '#ffe361');
        } else if (ratio <= 0.33 && e.phase === 2) {
          this.triggerBossPhaseTransition(e, 3, 'PHASE 3: FLEISCH-GOTT!', '#ff2e63');
        }
        break;
      case 'boss_worm_king':
        if (ratio <= 0.66 && e.phase === 1) {
          this.triggerBossPhaseTransition(e, 2, 'PHASE 2: LEVIATHAN-WUT!', '#b7ff4a');
        } else if (ratio <= 0.33 && e.phase === 2) {
          this.triggerBossPhaseTransition(e, 3, 'PHASE 3: ERDBEBEN-BESTIE!', '#ff4d6d');
        }
        break;
      case 'boss_bureaucrat':
        if (ratio <= 0.66 && e.phase === 1) {
          this.triggerBossPhaseTransition(e, 2, 'PHASE 2: WAND-PORTALE!', '#ff47d1');
        } else if (ratio <= 0.33 && e.phase === 2) {
          this.triggerBossPhaseTransition(e, 3, 'PHASE 3: RAT DER VEXE!', '#f4cc3e');
          for (const ox of [-55, 55]) {
            const safe = this.findSafeFloorPos(e.x + ox, e.y + 30, 13, false);
            this.room.enemies.push(spawnEnemyEntity('clone_vex', safe.x, safe.y, this.floor.loopCount, this.rng, this.difficulty, undefined, 0.55));
          }
        }
        break;
      case 'boss_hydra':
        if (ratio <= 0.66 && e.phase === 1) {
          this.triggerBossPhaseTransition(e, 2, 'PHASE 2: OVERCLOCK 404!', '#ff5c6c');
        } else if (ratio <= 0.33 && e.phase === 2) {
          this.triggerBossPhaseTransition(e, 3, 'PHASE 3: SYSTEM-KOLLAPS!', '#ffe03d');
          for (const ox of [-52, 52]) {
            const safe = this.findSafeFloorPos(e.x + ox, e.y + 38, 12, true);
            this.room.enemies.push(spawnEnemyEntity('file_drone', safe.x, safe.y, this.floor.loopCount, this.rng, this.difficulty, undefined, 0.55));
          }
        }
        break;
      case 'boss_armin':
        if (ratio <= 0.66 && e.phase === 1) {
          this.triggerBossPhaseTransition(e, 2, 'PHASE 2: HÖHERE SCHWINGUNG!!', '#ffe03d');
          this.addSpeechBubble(e.x, e.y - 40, pickRandom(ARMIN_PHASE2_QUOTES), false, 'armin');
          this.audio.playPraiseChoir();
        } else if (ratio <= 0.33 && e.phase === 2) {
          this.triggerBossPhaseTransition(e, 3, 'PHASE 3: 1000µg ERLEUCHTUNG!!', '#ff47d1');
          this.addSpeechBubble(e.x, e.y - 42, pickRandom(ARMIN_PHASE3_QUOTES), false, 'armin');
          this.audio.playPraiseChoir();
          if (this.room.enemies.length < 3) {
            const s1 = this.findSafeFloorPos(e.x - 58, e.y + 30, 14, true);
            const s2 = this.findSafeFloorPos(e.x + 58, e.y + 30, 14, true);
            this.room.enemies.push(
              spawnEnemyEntity('lsd_eyeball', s1.x, s1.y, this.floor.loopCount, this.rng, this.difficulty, undefined, 0.55),
              spawnEnemyEntity('lsd_eyeball', s2.x, s2.y, this.floor.loopCount, this.rng, this.difficulty, undefined, 0.55)
            );
          }
        }
        break;
      case 'boss_andre':
        if (ratio <= 0.66 && e.phase === 1) {
          this.triggerBossPhaseTransition(e, 2, 'ANDRE PHASE 2: ANABOLIKA-PUMP!!', '#ff5a1f');
          this.addSpeechBubble(e.x, e.y - 46, pickRandom(ANDRE_PHASE2_QUOTES), false, 'andre');
          this.audio.playAndreRoar();
        } else if (ratio <= 0.33 && e.phase === 2) {
          this.triggerBossPhaseTransition(e, 3, 'PHASE 3: TRENBOLON-OVERDRIVE!!', '#ffe03d');
          this.addSpeechBubble(e.x, e.y - 48, pickRandom(ANDRE_PHASE3_QUOTES), false, 'andre');
          this.audio.playAndreRoar();
          if (this.room.enemies.length < 3) {
            const s1 = this.findSafeFloorPos(e.x - 56, e.y + 32, 13, false);
            const s2 = this.findSafeFloorPos(e.x + 56, e.y + 32, 15, true);
            this.room.enemies.push(
              spawnEnemyEntity('clone_vex', s1.x, s1.y, this.floor.loopCount, this.rng, this.difficulty, undefined, 0.55),
              spawnEnemyEntity('sarcasm_bot', s2.x, s2.y, this.floor.loopCount, this.rng, this.difficulty, undefined, 0.55)
            );
          }
        }
        break;
    }
  }

  /**
   * 8-Direction Context Steering so ground enemies navigate cleanly around rocks & pits (Agent 7)!
   */
  private steerAroundObstacles(e: EnemyEntity, targetAng: number, spd: number): { vx: number; vy: number } {
    const offsets = [0, 0.65, -0.65, 1.3, -1.3, 1.9, -1.9];
    for (const off of offsets) {
      const a = targetAng + off;
      const tx = e.x + Math.cos(a) * (e.radius + 14);
      const ty = e.y + Math.sin(a) * (e.radius + 14);
      if (!this.collidesTile(tx, ty, e.radius * 0.8, false)) {
        return { vx: Math.cos(a) * spd, vy: Math.sin(a) * spd };
      }
    }
    return { vx: Math.cos(targetAng) * spd, vy: Math.sin(targetAng) * spd };
  }

  private runEnemyAI(
    e: EnemyEntity,
    spd: number,
    dx: number,
    dy: number,
    dist: number,
    ang: number,
    dt: number
  ): void {
    // Gold Smuggler Champion prefers keeping distance so you chase the coin piñata!
    if (e.champion === 'gold' && dist < 110 && !ENEMY_DEFS[e.kind].isBoss) {
      const flee = this.steerAroundObstacles(e, ang + Math.PI, spd * 1.15);
      e.vx = flee.vx;
      e.vy = flee.vy;
      return;
    }

    switch (e.kind) {
      case 'lab_slime':
      case 'mini_slime':
        // P0 Fix: REQUIRE e.z <= 0 so mini_slime NEVER double-jumps in mid-air into the stratosphere!
        if (e.stateTimer <= 0 && e.z <= 0) {
          e.stateTimer = e.kind === 'mini_slime' ? 0.46 : 0.62;
          const s = this.steerAroundObstacles(e, ang + this.rng.float(-0.24, 0.24), spd * 2.35);
          e.vx = s.vx;
          e.vy = s.vy;
          e.vz = e.kind === 'mini_slime' ? 92 : 108;
          this.audio.playSquelch(e.kind === 'mini_slime' ? 1.5 : 1.0);
        }
        break;

      case 'acid_spitter': {
        const s = this.steerAroundObstacles(e, dist < 85 ? ang + Math.PI : ang, dist > 135 || dist < 85 ? spd : 0);
        e.vx = s.vx;
        e.vy = s.vy;
        if (e.attackCooldown <= 0) {
          const lead = this.leadAimPoint(0.22);
          e.telegraphType = 'vomit_fan';
          e.telegraphX = Math.max(58, Math.min(ROOM_WIDTH - 58, lead.x));
          e.telegraphY = Math.max(58, Math.min(ROOM_HEIGHT - 58, lead.y));
          e.telegraphTimer = 0.38;
          e.attackCooldown = 1.2;
        }
        break;
      }

      case 'beaker_lobber': {
        const s = this.steerAroundObstacles(e, dist < 85 ? ang + Math.PI : ang, dist > 135 || dist < 85 ? spd : 0);
        e.vx = s.vx;
        e.vy = s.vy;
        if (e.attackCooldown <= 0) {
          const lead = this.leadAimPoint(0.22);
          e.telegraphType = 'lob';
          e.telegraphX = Math.max(58, Math.min(ROOM_WIDTH - 58, lead.x));
          e.telegraphY = Math.max(58, Math.min(ROOM_HEIGHT - 58, lead.y));
          e.telegraphTimer = 0.4;
          e.attackCooldown = 1.25;
        }
        break;
      }

      case 'puke_hydra': {
        // Regenbogen-Kotzer: erratic strafing + 7-shot LSD rainbow vomit fan!
        const jitterAng = ang + Math.sin(this.time * 5.2 + e.animSeed) * 0.95 + (dist < 105 ? Math.PI * 0.75 : 0);
        const s = this.steerAroundObstacles(e, jitterAng, spd * 1.08);
        e.vx = s.vx;
        e.vy = s.vy;
        if (e.attackCooldown <= 0) {
          e.telegraphType = 'vomit_fan';
          e.telegraphTimer = 0.42;
          e.attackCooldown = 1.32;
        }
        break;
      }

      case 'poop_golem': {
        // Fäkal-Brocken: lumbers menacingly and lobs 2 arcing cartoon poop globs!
        const s = this.steerAroundObstacles(e, ang, spd * 0.9);
        e.vx = s.vx;
        e.vy = s.vy;
        if (e.attackCooldown <= 0) {
          const lead = this.leadAimPoint(0.2);
          e.telegraphType = 'lob';
          e.telegraphX = Math.max(58, Math.min(ROOM_WIDTH - 58, lead.x));
          e.telegraphY = Math.max(58, Math.min(ROOM_HEIGHT - 58, lead.y));
          e.telegraphTimer = 0.46;
          e.attackCooldown = 1.48;
        }
        break;
      }

      case 'lsd_eyeball': {
        // Astral-Glotzer: trippy figure-8 flight, periodic portal blink, 4 waving LSD orbs!
        const t = this.time * 2.3 + e.animSeed;
        e.vx = Math.cos(t) * spd * 1.18 + (dx / dist) * spd * 0.25;
        e.vy = Math.sin(t * 2) * spd * 0.98 + (dy / dist) * spd * 0.25;
        if (e.stateTimer <= 0) {
          e.stateTimer = 2.4;
          const candX = this.rng.float(TILE_SIZE + 44, ROOM_WIDTH - TILE_SIZE - 44);
          const candY = this.rng.float(TILE_SIZE + 44, ROOM_HEIGHT - TILE_SIZE - 44);
          if (Math.hypot(candX - this.player.x, candY - this.player.y) >= 110) {
            const safe = this.findSafeFloorPos(candX, candY, e.radius, true);
            this.wallPortals.push({ x: e.x, y: e.y, ttl: 0.4, maxTtl: 0.4, color: '#c46bff' });
            e.x = safe.x;
            e.y = safe.y;
            this.wallPortals.push({ x: e.x, y: e.y, ttl: 0.4, maxTtl: 0.4, color: '#3ad7f2' });
            this.audio.playBlink();
          }
        }
        if (e.attackCooldown <= 0) {
          e.telegraphType = 'shot';
          e.telegraphTimer = 0.36;
          e.attackCooldown = 1.24;
        }
        break;
      }

      case 'sarcasm_bot': {
        // Zyniker-Drohne: mid-range orbit + sarcastic barks before lead-aimed laser or 3-way neon fan!
        const orbitDir = e.animSeed > 50 ? 1 : -1;
        const radial = dist > 155 ? 0.65 : dist < 105 ? -0.6 : 0;
        e.vx = (dx / dist) * spd * radial + Math.cos(ang + orbitDir * Math.PI * 0.5) * spd * 0.95;
        e.vy = (dy / dist) * spd * radial + Math.sin(ang + orbitDir * Math.PI * 0.5) * spd * 0.95;
        if (e.attackCooldown <= 0) {
          if (this.rng.chance(0.65)) {
            this.addSpeechBubble(e.x, e.y - 24, this.pickEnemyBark(SARCASM_BOT_QUOTES), false, 'enemy');
          }
          if (this.rng.chance(0.5)) {
            const lead = this.leadAimPoint(0.22);
            e.telegraphType = 'laser';
            e.telegraphX = lead.x;
            e.telegraphY = lead.y;
            e.telegraphTimer = 0.45;
          } else {
            e.telegraphType = 'shot';
            e.telegraphTimer = 0.32;
          }
          e.attackCooldown = 1.24;
        }
        break;
      }

      case 'slime_hive': {
        const s = this.steerAroundObstacles(e, ang, spd);
        e.vx = s.vx;
        e.vy = s.vy;
        if (e.attackCooldown <= 0) {
          e.attackCooldown = 2.15;
          if (this.room.enemies.length < 9) {
            const safe = this.findSafeFloorPos(e.x + 20, e.y + 10, 9, false);
            this.room.enemies.push(spawnEnemyEntity('mini_slime', safe.x, safe.y, this.floor.loopCount, this.rng, this.difficulty));
            this.spawnBurst(safe.x, safe.y, '#ffe03d', 8, 80, 'droplet');
            this.audio.playSquelch(1.3);
          }
        }
        break;
      }

      case 'head_crab':
        if (e.stateTimer <= 0 && e.z <= 0 && dist < 210) {
          // Real lunge jump (grounded check + dashTimer so velocity carries across the lunge!)
          e.stateTimer = 0.88;
          const s = this.steerAroundObstacles(e, ang, spd * 2.5);
          e.vx = s.vx;
          e.vy = s.vy;
          e.vz = 122;
          e.dashTimer = 0.26;
        } else if (e.z <= 0) {
          const s = this.steerAroundObstacles(e, ang + Math.sin(this.time * 6.5 + e.animSeed) * 0.45, spd * 0.95);
          e.vx = s.vx;
          e.vy = s.vy;
        }
        break;

      case 'flesh_turret':
        if (e.attackCooldown <= 0) {
          e.telegraphType = 'shot';
          e.telegraphTimer = 0.34;
          e.attackCooldown = 1.1;
        }
        break;

      case 'tentacle_worm':
        if (e.burrowed) {
          if (e.stateTimer <= 0) {
            const lead = this.leadAimPoint(0.18);
            const safe = this.findSafeFloorPos(lead.x, lead.y, e.radius, false);
            e.telegraphType = 'burrow';
            e.telegraphX = safe.x;
            e.telegraphY = safe.y;
            e.telegraphTimer = 0.52;
          }
        } else if (e.attackCooldown <= 0) {
          e.burrowed = true;
          e.stateTimer = 0.48;
          e.attackCooldown = 1.68;
          this.spawnBurst(e.x, e.y, '#c95c78', 8, 70, 'droplet');
        }
        break;

      case 'flesh_charger':
      case 'shredder_bot': {
        // Classic Isaac linear charger when aligned on X or Y axis!
        const alignedX = Math.abs(dx) < 34 && dist < 275;
        const alignedY = Math.abs(dy) < 34 && dist < 275;
        if (e.attackCooldown <= 0 && (alignedX || alignedY)) {
          e.telegraphType = 'charge';
          e.telegraphX = alignedX ? e.x : e.x + Math.sign(dx) * 215;
          e.telegraphY = alignedY ? e.y : e.y + Math.sign(dy) * 215;
          e.telegraphTimer = 0.32;
          e.attackCooldown = 1.3;
        } else {
          const s = this.steerAroundObstacles(e, ang, spd);
          e.vx = s.vx;
          e.vy = s.vy;
        }
        break;
      }

      case 'synapse_leech': {
        // Flies toward most wounded ally and heals them with a visible green tether!
        let ally: EnemyEntity | null = null;
        let lowestRatio = 0.99;
        for (const other of this.room.enemies) {
          if (other.id === e.id || other.burrowed || other.spawnGrace > 0) continue;
          const r = other.hp / other.maxHp;
          if (r < lowestRatio) {
            lowestRatio = r;
            ally = other;
          }
        }
        e.healTargetId = ally?.id;
        if (ally) {
          const ax = ally.x - e.x;
          const ay = ally.y - e.y;
          const ad = Math.hypot(ax, ay) || 1;
          if (ad > 68) {
            e.vx = (ax / ad) * spd;
            e.vy = (ay / ad) * spd;
          }
          if (ad < 130 && e.attackCooldown <= 0) {
            e.attackCooldown = 1.05;
            ally.hp = Math.min(ally.maxHp, ally.hp + Math.max(3, ally.maxHp * 0.14));
            this.addFloatingText(ally.x, ally.y - 16, '+HP', '#73ffba', 0.85);
          }
        } else {
          e.vx = Math.cos(ang + Math.PI * 0.5) * spd;
          e.vy = Math.sin(ang + Math.PI * 0.5) * spd;
        }
        break;
      }

      case 'spore_puff':
      case 'boom_blob': {
        const s = this.steerAroundObstacles(e, ang, spd);
        e.vx = s.vx;
        e.vy = s.vy;
        break;
      }

      case 'bureaucrat_bug':
        e.vx = (dx / dist) * spd * 0.76 + Math.cos(ang + Math.PI / 2) * 48;
        e.vy = (dy / dist) * spd * 0.76 + Math.sin(ang + Math.PI / 2) * 48;
        if (e.attackCooldown <= 0) {
          // Real short-range red laser beam with subtle predictive lead-aim!
          const lead = this.leadAimPoint(0.22);
          e.telegraphType = 'laser';
          e.telegraphX = lead.x;
          e.telegraphY = lead.y;
          e.telegraphTimer = 0.44;
          e.attackCooldown = 1.32;
        }
        break;

      case 'file_drone': {
        const orbitDir = e.animSeed > 50 ? 1 : -1;
        const desired = dist > 130 ? 0.62 : dist < 85 ? -0.55 : 0;
        e.vx = (dx / dist) * spd * desired + Math.cos(ang + orbitDir * Math.PI * 0.5) * spd;
        e.vy = (dy / dist) * spd * desired + Math.sin(ang + orbitDir * Math.PI * 0.5) * spd;
        if (e.attackCooldown <= 0) {
          e.telegraphType = 'shot';
          e.telegraphTimer = 0.3;
          e.attackCooldown = 1.02;
        }
        break;
      }

      case 'clone_vex': {
        const s = this.steerAroundObstacles(e, ang + Math.sin(this.time * 4.5 + e.animSeed) * 0.48, spd);
        e.vx = s.vx;
        e.vy = s.vy;
        if (e.attackCooldown <= 0) {
          e.telegraphType = 'shot';
          e.telegraphTimer = 0.3;
          e.attackCooldown = 0.96;
        }
        break;
      }

      case 'shield_guard': {
        // LIMITED shield turn rate (1.9 rad/s) so Blink-flanking works with Pure Auto-Aim (Agents 7 & 10)!
        if ((e.shieldOpenTimer ?? 0) <= 0) {
          const cur = e.shieldAngle ?? ang;
          const diff = this.angleDiff(ang, cur);
          e.shieldAngle = cur + Math.max(-1.9 * dt, Math.min(1.9 * dt, diff));
        }
        const s = this.steerAroundObstacles(e, ang, spd);
        e.vx = s.vx;
        e.vy = s.vy;
        if (e.attackCooldown <= 0 && dist < 220) {
          e.telegraphType = 'shot';
          e.telegraphTimer = 0.36;
          e.attackCooldown = 1.4;
        }
        break;
      }

      // === v5.0 TRUE MULTI-PHASE ELDEN-RING BOSSES (ALL 7 OVERHAULED!) ===
      case 'boss_glibber':
      case 'boss_glibber_half': {
        if (e.kind === 'boss_glibber' && e.hp < e.maxHp * 0.66 && e.phase === 1) {
          this.triggerBossPhaseTransition(e, 2, 'PHASE 2: SÄURE-RASEREI!', '#9aff4d');
        } else if (e.kind === 'boss_glibber_half' && e.hp < e.maxHp * 0.33 && e.phase < 3) {
          this.triggerBossPhaseTransition(e, 3, 'PHASE 3: LETZTE ZELL-WUT!', '#d2ff4d');
        }
        const s = this.steerAroundObstacles(e, ang, spd * (e.phase >= 2 ? 1.02 : 0.9));
        e.vx = s.vx;
        e.vy = s.vy;
        if (e.attackCooldown <= 0 && e.z <= 0) {
          const r = this.rng.next();
          if (r < 0.45) {
            e.comboStep = 0;
            const lead = this.leadAimPoint(0.24);
            const safe = this.findSafeFloorPos(lead.x, lead.y, e.radius, false);
            e.telegraphType = 'jump';
            e.telegraphX = safe.x;
            e.telegraphY = safe.y;
            e.telegraphTimer = 0.44;
          } else if (r < 0.74) {
            e.telegraphType = 'vomit_fan';
            e.telegraphX = this.player.x;
            e.telegraphY = this.player.y;
            e.telegraphTimer = 0.42;
          } else {
            e.telegraphType = 'nova_ring';
            e.telegraphTimer = 0.48;
          }
          e.attackCooldown = e.kind === 'boss_glibber_half' ? 1.2 + (e.animSeed % 0.35) : e.phase >= 2 ? 1.15 : 1.32;
        }
        break;
      }

      case 'boss_kraken': {
        if (e.hp < e.maxHp * 0.66 && e.phase === 1) {
          this.triggerBossPhaseTransition(e, 2, 'PHASE 2: GLAS ZERBROCHEN!', '#ff8a33');
        } else if (e.hp < e.maxHp * 0.33 && e.phase === 2) {
          this.triggerBossPhaseTransition(e, 3, 'PHASE 3: TINTEN-APOKALYPSE!', '#ff47d1');
        }
        const s = this.steerAroundObstacles(e, ang, spd * (e.phase === 3 ? 1.08 : e.phase === 2 ? 0.96 : 0.85));
        e.vx = s.vx;
        e.vy = s.vy;
        if (e.attackCooldown <= 0) {
          const r = this.rng.next();
          if (e.phase >= 2 && r < 0.38) {
            e.telegraphType = 'sweeping_laser';
            e.sweepStartAngle = ang;
            e.telegraphX = this.player.x;
            e.telegraphY = this.player.y;
            e.telegraphTimer = 0.56;
          } else if (r < 0.72) {
            e.telegraphType = 'lob';
            e.telegraphX = this.player.x;
            e.telegraphY = this.player.y;
            e.telegraphTimer = 0.44;
          } else {
            e.telegraphType = 'shot';
            e.telegraphTimer = 0.38;
          }
          e.attackCooldown = e.phase === 3 ? 0.95 : e.phase === 2 ? 1.12 : 1.34;
        }
        break;
      }

      case 'boss_cronenberg':
        if (e.hp < e.maxHp * 0.66 && e.phase === 1) {
          this.triggerBossPhaseTransition(e, 2, 'PHASE 2: MUTATION!', '#ffe361');
        } else if (e.hp < e.maxHp * 0.33 && e.phase === 2) {
          this.triggerBossPhaseTransition(e, 3, 'PHASE 3: FLEISCH-GOTT!', '#ff2e63');
        }
        e.vx = (dx / dist) * spd * (e.phase === 3 ? 1.32 : e.phase === 2 ? 1.14 : 0.86);
        e.vy = (dy / dist) * spd * (e.phase === 3 ? 1.32 : e.phase === 2 ? 1.14 : 0.86);
        if (e.attackCooldown <= 0) {
          const r = this.rng.next();
          if (r < 0.38) {
            e.telegraphType = 'shot';
            e.telegraphTimer = 0.36;
          } else if (r < 0.66) {
            e.telegraphType = 'laser';
            e.telegraphX = this.player.x;
            e.telegraphY = this.player.y;
            e.telegraphTimer = 0.54;
          } else if (r < 0.86 || this.room.enemies.length >= 4) {
            e.telegraphType = 'nova_ring';
            e.telegraphTimer = 0.5;
          } else {
            const count = e.phase >= 3 ? 2 : 1;
            for (let k = 0; k < count; k++) {
              const safe = this.findSafeFloorPos(e.x + (k === 0 ? -32 : 32), e.y + 20, 11, false);
              this.room.enemies.push(spawnEnemyEntity('head_crab', safe.x, safe.y, this.floor.loopCount, this.rng, this.difficulty));
              this.spawnBurst(safe.x, safe.y, '#e87898', 10, 90, 'droplet');
            }
          }
          e.attackCooldown = e.phase === 3 ? 0.9 : e.phase === 2 ? 1.06 : 1.28;
        }
        break;

      case 'boss_worm_king':
        if (e.hp < e.maxHp * 0.66 && e.phase === 1) {
          this.triggerBossPhaseTransition(e, 2, 'PHASE 2: LEVIATHAN-WUT!', '#b7ff4a');
        } else if (e.hp < e.maxHp * 0.33 && e.phase === 2) {
          this.triggerBossPhaseTransition(e, 3, 'PHASE 3: ERDBEBEN-BESTIE!', '#ff4d6d');
        }
        if (e.burrowed) {
          if (e.stateTimer <= 0) {
            const lead = this.leadAimPoint(0.2);
            const safe = this.findSafeFloorPos(lead.x, lead.y, e.radius, false);
            e.telegraphType = 'burrow';
            e.telegraphX = safe.x;
            e.telegraphY = safe.y;
            e.telegraphTimer = (e.comboStep ?? 0) > 0 ? 0.46 : 0.56;
          }
        } else {
          const s = this.steerAroundObstacles(e, ang, spd * (e.phase === 3 ? 1.18 : 1.0));
          e.vx = s.vx;
          e.vy = s.vy;
          if (e.attackCooldown <= 0) {
            const r = this.rng.next();
            if (r < 0.46) {
              e.comboStep = 0;
              e.burrowed = true;
              e.stateTimer = 0.48;
              this.spawnBurst(e.x, e.y, '#b84260', 14, 110, 'shard');
            } else if (r < 0.74) {
              e.telegraphType = 'charge';
              e.telegraphX = this.player.x;
              e.telegraphY = this.player.y;
              e.telegraphTimer = 0.38;
            } else {
              e.telegraphType = 'shot';
              e.telegraphTimer = 0.38;
            }
            e.attackCooldown = e.phase === 3 ? 0.96 : e.phase === 2 ? 1.12 : 1.38;
          }
        }
        break;

      case 'boss_bureaucrat':
        e.vx = Math.cos(this.time * (1.55 + e.phase * 0.25)) * spd + (dx / dist) * spd * 0.4;
        e.vy = Math.sin(this.time * (1.85 + e.phase * 0.25)) * spd + (dy / dist) * spd * 0.4;
        if (e.attackCooldown <= 0) {
          const r = this.rng.next();
          const wantCross = e.phase === 3 && r < 0.34;
          const wantPortal = e.phase === 3 ? r < 0.64 : e.phase === 2 && r < 0.38;
          const wantGrid = e.phase === 3 ? r < 0.84 : e.phase === 2 ? r < 0.72 : r < 0.56;
          if (wantCross) {
            e.telegraphType = 'andre_cross';
            e.telegraphX = Math.max(TILE_SIZE + 28, Math.min(ROOM_WIDTH - TILE_SIZE - 28, this.player.x));
            e.telegraphY = Math.max(TILE_SIZE + 28, Math.min(ROOM_HEIGHT - TILE_SIZE - 28, this.player.y));
            e.telegraphTimer = 0.72;
          } else if (wantPortal) {
            // 4-Wall Portal Crossfire (3 bullets per portal)!
            e.portalSpots = [
              { x: TILE_SIZE + 8, y: this.rng.float(100, ROOM_HEIGHT - 100) },
              { x: ROOM_WIDTH - TILE_SIZE - 8, y: this.rng.float(100, ROOM_HEIGHT - 100) },
              { x: this.rng.float(100, ROOM_WIDTH - 100), y: TILE_SIZE + 8 },
              { x: this.rng.float(100, ROOM_WIDTH - 100), y: ROOM_HEIGHT - TILE_SIZE - 8 },
            ];
            for (const ps of e.portalSpots) {
              this.wallPortals.push({ x: ps.x, y: ps.y, ttl: 1.2, maxTtl: 1.2, color: '#ff47d1' });
            }
            e.telegraphType = 'portal';
            e.telegraphTimer = 0.66;
          } else if (wantGrid) {
            e.comboStep = 0;
            e.telegraphType = 'grid';
            e.telegraphX = Math.max(TILE_SIZE + 28, Math.min(ROOM_WIDTH - TILE_SIZE - 28, this.player.x));
            e.telegraphY = Math.max(TILE_SIZE + 28, Math.min(ROOM_HEIGHT - TILE_SIZE - 28, this.player.y));
            e.telegraphTimer = 0.64;
          } else {
            e.telegraphType = 'shot';
            e.telegraphTimer = 0.36;
          }
          e.attackCooldown = e.phase === 3 ? 0.94 : e.phase === 2 ? 1.1 : 1.32;
        }
        break;

      case 'boss_hydra':
        e.shieldAngle = (e.shieldAngle ?? 0) + dt * (e.phase === 3 ? 2.9 : e.phase === 2 ? 2.2 : 1.5);
        e.vx = Math.cos(this.time * (1.25 + e.phase * 0.25)) * spd;
        e.vy = Math.sin(this.time * (1.55 + e.phase * 0.25)) * spd;
        if (e.attackCooldown <= 0) {
          const r = this.rng.next();
          const wantCross = e.phase === 3 && r < 0.32;
          const wantPortal = e.phase === 3 ? r < 0.56 : e.phase === 2 && r < 0.34;
          const wantDrone = this.room.enemies.length < 4 && (e.phase === 3 ? r < 0.72 : e.phase === 2 ? r < 0.54 : r < 0.26);
          const wantGrid = e.phase === 3 ? r < 0.88 : e.phase === 2 ? r < 0.78 : r < 0.62;
          if (wantCross) {
            e.telegraphType = 'andre_cross';
            e.telegraphX = Math.max(TILE_SIZE + 28, Math.min(ROOM_WIDTH - TILE_SIZE - 28, this.player.x));
            e.telegraphY = Math.max(TILE_SIZE + 28, Math.min(ROOM_HEIGHT - TILE_SIZE - 28, this.player.y));
            e.telegraphTimer = 0.72;
          } else if (wantPortal) {
            e.portalSpots = [
              { x: TILE_SIZE + 8, y: this.rng.float(100, ROOM_HEIGHT - 100) },
              { x: ROOM_WIDTH - TILE_SIZE - 8, y: this.rng.float(100, ROOM_HEIGHT - 100) },
              { x: this.rng.float(100, ROOM_WIDTH - 100), y: TILE_SIZE + 8 },
              { x: this.rng.float(100, ROOM_WIDTH - 100), y: ROOM_HEIGHT - TILE_SIZE - 8 },
            ];
            for (const ps of e.portalSpots) {
              this.wallPortals.push({ x: ps.x, y: ps.y, ttl: 1.2, maxTtl: 1.2, color: '#3ad7f2' });
            }
            e.telegraphType = 'portal';
            e.telegraphTimer = 0.66;
          } else if (wantDrone) {
            const safe = this.findSafeFloorPos(e.x, e.y + 42, 12, true);
            this.room.enemies.push(spawnEnemyEntity('file_drone', safe.x, safe.y, this.floor.loopCount, this.rng, this.difficulty, undefined, 0.5));
          } else if (wantGrid) {
            e.comboStep = 0;
            e.telegraphType = 'grid';
            e.telegraphX = Math.max(TILE_SIZE + 28, Math.min(ROOM_WIDTH - TILE_SIZE - 28, this.player.x));
            e.telegraphY = Math.max(TILE_SIZE + 28, Math.min(ROOM_HEIGHT - TILE_SIZE - 28, this.player.y));
            e.telegraphTimer = 0.64;
          } else {
            e.telegraphType = 'shot';
            e.telegraphTimer = 0.36;
          }
          e.attackCooldown = e.phase === 3 ? 0.92 : e.phase === 2 ? 1.08 : 1.32;
        }
        break;

      case 'boss_armin': {
        // === COSMIC HIPPIE PREACHER BOSS ARMIN („PRAISE THE LORD!!“) ===
        const hoverMult = e.phase === 3 ? 1.3 : e.phase === 2 ? 1.12 : 0.94;
        const orbitFreq = e.phase === 3 ? 2.1 : e.phase === 2 ? 1.65 : 1.25;
        const desiredDist = 148;
        const radial = dist < desiredDist - 26 ? -0.55 : dist > desiredDist + 36 ? 0.52 : 0.08;
        e.vx = Math.cos(this.time * orbitFreq + e.animSeed) * spd * hoverMult + (dx / dist) * spd * radial;
        e.vy = Math.sin(this.time * (orbitFreq * 1.14) + e.animSeed) * spd * hoverMult + (dy / dist) * spd * radial;

        const schedulePraiseTheLord = (pillarCount: number, windup: number) => {
          const minX = TILE_SIZE + 38;
          const maxX = ROOM_WIDTH - TILE_SIZE - 38;
          const minY = TILE_SIZE + 38;
          const maxY = ROOM_HEIGHT - TILE_SIZE - 38;
          const spots: Array<{ x: number; y: number }> = [];
          // First pillar leads player gently so walking/blinking cleanly dodges or Elden-Parries!
          const lead = this.leadAimPoint(0.24);
          spots.push({
            x: Math.max(minX, Math.min(maxX, lead.x)),
            y: Math.max(minY, Math.min(maxY, lead.y)),
          });
          // Remaining pillars spread harmonically around the arena with guaranteed dodge lanes!
          let attempts = 0;
          while (spots.length < pillarCount && attempts < 45) {
            attempts++;
            const cx = this.rng.float(minX, maxX);
            const cy = this.rng.float(minY, maxY);
            if (spots.every((s) => Math.hypot(s.x - cx, s.y - cy) >= 66)) {
              spots.push({ x: cx, y: cy });
            }
          }
          e.praiseSpots = spots;
          e.telegraphType = 'praise_lord';
          e.telegraphTimer = windup;
          this.addFloatingText(e.x, e.y - 52, 'PRAISE THE LORD!! ✝', '#ffe03d', 1.38);
          this.addSpeechBubble(e.x, e.y - 54, pickRandom(ARMIN_PRAISE_QUOTES), false, 'armin');
          this.audio.playPraiseChoir();
        };

        if (e.attackCooldown <= 0) {
          const r = this.rng.next();
          if (e.phase === 3) {
            if (r < 0.42) {
              schedulePraiseTheLord(7, 0.6);
            } else if (r < 0.66) {
              // Holy Golden-Rainbow 8-Way Light Cross!
              e.telegraphType = 'andre_cross';
              e.telegraphX = Math.max(TILE_SIZE + 28, Math.min(ROOM_WIDTH - TILE_SIZE - 28, this.player.x));
              e.telegraphY = Math.max(TILE_SIZE + 28, Math.min(ROOM_HEIGHT - TILE_SIZE - 28, this.player.y));
              e.telegraphTimer = 0.68;
              this.addFloatingText(e.x, e.y - 40, 'HEILIGES LICHTKREUZ!!', '#ffe03d', 1.28);
            } else if (r < 0.84) {
              e.telegraphType = 'sweeping_laser';
              e.sweepStartAngle = ang;
              e.telegraphX = this.player.x;
              e.telegraphY = this.player.y;
              e.telegraphTimer = 0.52;
              this.addFloatingText(e.x, e.y - 40, 'ERLEUCHTUNGS-STRAHL!!', '#ffe03d', 1.22);
            } else {
              e.telegraphType = 'shot';
              e.telegraphTimer = 0.34;
            }
          } else if (e.phase === 2) {
            if (r < 0.42) {
              schedulePraiseTheLord(5, 0.64);
            } else if (r < 0.66) {
              e.telegraphType = 'sweeping_laser';
              e.sweepStartAngle = ang;
              e.telegraphX = this.player.x;
              e.telegraphY = this.player.y;
              e.telegraphTimer = 0.56;
              this.addFloatingText(e.x, e.y - 40, 'ERLEUCHTUNGS-STRAHL!!', '#ffe03d', 1.2);
            } else if (r < 0.84) {
              e.telegraphType = 'shot';
              e.telegraphTimer = 0.36;
            } else {
              // Astral Incense Teleport across the arena -> immediate Praise-the-Lord blessing!
              this.spawnBurst(e.x, e.y, '#d8b4ff', 14, 120, 'smoke');
              const tx = this.player.x > ROOM_WIDTH * 0.5 ? 108 : ROOM_WIDTH - 108;
              const ty = this.player.y > ROOM_HEIGHT * 0.5 ? 128 : ROOM_HEIGHT - 128;
              const safe = this.findSafeFloorPos(tx, ty, e.radius, true);
              e.x = safe.x;
              e.y = safe.y;
              this.spawnBurst(e.x, e.y, '#ffe03d', 16, 130, 'spark');
              this.audio.playPortalWarp();
              schedulePraiseTheLord(4, 0.66);
            }
          } else {
            if (r < 0.48) {
              schedulePraiseTheLord(3, 0.68);
            } else if (r < 0.8) {
              e.telegraphType = 'shot';
              e.telegraphTimer = 0.38;
            } else {
              e.telegraphType = 'nova_ring';
              e.telegraphTimer = 0.56;
              this.addFloatingText(e.x, e.y - 40, 'PEACE-AURA!! ☮', '#ffe03d', 1.18);
            }
          }
          e.attackCooldown = e.phase === 3 ? 0.92 : e.phase === 2 ? 1.12 : 1.32;
        }
        break;
      }

      case 'boss_andre': {
        // === FINAL BOSS ANDRE („GOTT DER PEPTIDE & ANABOLIKA · FSK 99“) ===
        // Fast aggressive hover strafing that escalates per phase
        const hoverMult = e.phase === 3 ? 1.48 : e.phase === 2 ? 1.26 : 1.05;
        const strafeFreq = e.phase === 3 ? 2.9 : e.phase === 2 ? 2.35 : 1.85;
        e.vx = Math.cos(this.time * strafeFreq) * spd * hoverMult + (dx / dist) * spd * 0.55;
        e.vy = Math.sin(this.time * (strafeFreq * 1.18)) * spd * hoverMult + (dy / dist) * spd * 0.55;

        if (e.attackCooldown <= 0) {
          const slamRoll = this.rng.next();
          // Hauptwaffe: sein mächtiges [ZENSIERT]-Glied bleibt die Signature-Hauptattacke in allen 3 Phasen!
          const wantSlam = (dist <= 245 && slamRoll < 0.42) || (dist > 245 && slamRoll < 0.24);
          if (wantSlam) {
            e.comboStep = 0;
            e.telegraphType = 'andre_slam';
            e.slamAngle = ang;
            e.telegraphTimer = e.phase === 3 ? 0.56 : 0.6;
            this.addFloatingText(e.x, e.y - 48, pickRandom(ANDRE_SLAM_QUOTES), '#ffe03d', 1.38);
            this.addSpeechBubble(
              e.x,
              e.y - 48,
              e.phase === 3 ? 'TREN-OVER-MEGA [ZENSIERT]!!' : 'ANABOLIKA-[ZENSIERT] — AUS DEM WEG!!',
              false,
              'andre'
            );
          } else {
            const r = this.rng.next();
            if (e.phase === 3) {
              if (r < 0.28) {
                // Phase 3: 8-Way Star-Laser followed immediately by a Blitz-Dash!
                e.telegraphType = 'andre_cross';
                e.telegraphX = Math.max(TILE_SIZE + 28, Math.min(ROOM_WIDTH - TILE_SIZE - 28, this.player.x));
                e.telegraphY = Math.max(TILE_SIZE + 28, Math.min(ROOM_HEIGHT - TILE_SIZE - 28, this.player.y));
                e.telegraphTimer = 0.74;
              } else if (r < 0.5) {
                // Phase 3: Twin Sweeping Lasers!
                e.telegraphType = 'sweeping_laser';
                e.sweepStartAngle = ang;
                e.telegraphX = this.player.x;
                e.telegraphY = this.player.y;
                e.telegraphTimer = 0.54;
              } else if (r < 0.72) {
                // ANDRE-BLITZ-KOMBO (Waterfowl 3-Dash Chain!)
                e.comboStep = 0;
                e.telegraphType = 'charge';
                e.telegraphX = this.player.x;
                e.telegraphY = this.player.y;
                e.telegraphTimer = 0.38;
                this.addFloatingText(e.x, e.y - 40, 'ANDRE-BLITZ-KOMBO!!', '#ff2e63', 1.35);
              } else if (r < 0.88) {
                // 4-Wall Portal Ambush (5 bolts per portal!)
                e.portalSpots = [
                  { x: TILE_SIZE + 8, y: this.rng.float(105, ROOM_HEIGHT - 105) },
                  { x: ROOM_WIDTH - TILE_SIZE - 8, y: this.rng.float(105, ROOM_HEIGHT - 105) },
                  { x: this.rng.float(105, ROOM_WIDTH - 105), y: TILE_SIZE + 8 },
                  { x: this.rng.float(105, ROOM_WIDTH - 105), y: ROOM_HEIGHT - TILE_SIZE - 8 },
                ];
                for (const ps of e.portalSpots) {
                  this.wallPortals.push({ x: ps.x, y: ps.y, ttl: 1.25, maxTtl: 1.25, color: '#ff2e63' });
                }
                e.telegraphType = 'portal';
                e.telegraphTimer = 0.68;
              } else {
                e.telegraphType = 'shot';
                e.telegraphTimer = 0.34;
              }
            } else if (e.phase === 2) {
              // Balanced Phase 2 kit (fixes 61.5% charge fall-through!)
              if (r < 0.3) {
                e.comboStep = 0;
                e.telegraphType = 'charge';
                e.telegraphX = this.player.x;
                e.telegraphY = this.player.y;
                e.telegraphTimer = 0.38;
                this.addFloatingText(e.x, e.y - 40, 'ANDRE-BLITZ-KOMBO!!', '#ff2e63', 1.35);
              } else if (r < 0.54) {
                e.portalSpots = [
                  { x: TILE_SIZE + 8, y: this.rng.float(105, ROOM_HEIGHT - 105) },
                  { x: ROOM_WIDTH - TILE_SIZE - 8, y: this.rng.float(105, ROOM_HEIGHT - 105) },
                  { x: this.rng.float(105, ROOM_WIDTH - 105), y: TILE_SIZE + 8 },
                  { x: this.rng.float(105, ROOM_WIDTH - 105), y: ROOM_HEIGHT - TILE_SIZE - 8 },
                ];
                for (const ps of e.portalSpots) {
                  this.wallPortals.push({ x: ps.x, y: ps.y, ttl: 1.25, maxTtl: 1.25, color: '#ff2e63' });
                }
                e.telegraphType = 'portal';
                e.telegraphTimer = 0.68;
              } else if (r < 0.72) {
                e.comboStep = 0;
                e.telegraphType = 'grid';
                e.telegraphX = Math.max(TILE_SIZE + 28, Math.min(ROOM_WIDTH - TILE_SIZE - 28, this.player.x));
                e.telegraphY = Math.max(TILE_SIZE + 28, Math.min(ROOM_HEIGHT - TILE_SIZE - 28, this.player.y));
                e.telegraphTimer = 0.64;
              } else if (this.room.enemies.length < 3 && r < 0.84) {
                const minionKind: EnemyKind = this.rng.chance(0.5) ? 'clone_vex' : 'sarcasm_bot';
                const safe = this.findSafeFloorPos(e.x + this.rng.float(-55, 55), e.y + 40, 14, minionKind === 'sarcasm_bot');
                this.room.enemies.push(spawnEnemyEntity(minionKind, safe.x, safe.y, this.floor.loopCount, this.rng, this.difficulty, undefined, 0.55));
                this.wallPortals.push({ x: safe.x, y: safe.y, ttl: 0.65, maxTtl: 0.65, color: '#ffe03d' });
                this.spawnBurst(safe.x, safe.y, '#ffe03d', 12, 110, 'spark');
                this.audio.playPortalWarp();
              } else {
                // Signature Dual-Cannon Aimed Fan + Bullet-Hell Spiral!
                e.telegraphType = 'shot';
                e.telegraphTimer = 0.34;
              }
            } else {
              // Phase 1: Cross-Laser Grid vs Dual-Cannon Fan
              if (r < 0.44) {
                e.comboStep = 0;
                e.telegraphType = 'grid';
                e.telegraphX = Math.max(TILE_SIZE + 28, Math.min(ROOM_WIDTH - TILE_SIZE - 28, this.player.x));
                e.telegraphY = Math.max(TILE_SIZE + 28, Math.min(ROOM_HEIGHT - TILE_SIZE - 28, this.player.y));
                e.telegraphTimer = 0.64;
              } else {
                e.telegraphType = 'shot';
                e.telegraphTimer = 0.34;
              }
            }
          }
          e.attackCooldown = e.phase === 3 ? 0.86 : e.phase === 2 ? 1.0 : 1.18;
        }
        break;
      }
    }
  }

  private onGlibberLanding(e: EnemyEntity): void {
    const isFull = e.kind === 'boss_glibber';
    this.triggerShake(0.24, 6.5);
    this.addDecal(e.x, e.y, 28, '#5ee838', 'acid_stain', 0.38);
    this.puddles.push({
      x: e.x,
      y: e.y,
      radius: 28,
      ttl: 4.2,
      maxTtl: 4.2,
      fromPlayer: false,
      color: '#ff6b4a', // Warm hazard tint so NEVER confused with player green!
      dps: 1,
    });
    const ringN = isFull ? 12 : 8;
    const dmg = isFull ? 2 : 1;
    for (let i = 0; i < ringN; i++) {
      this.spawnEnemyBullet(e.x, e.y, (i * Math.PI * 2) / ringN, 152, 6, '#ff6347', { damage: dmg });
    }
    this.spawnBurst(e.x, e.y, '#5ee838', 16, 140, 'droplet');
    this.audio.playSquelch(0.65);

    // Chained Double-Leap Slam: lands -> immediately chains a second fast leap if comboStep < 1!
    if ((e.comboStep ?? 0) < 1 && (isFull || e.phase >= 2)) {
      e.comboStep = (e.comboStep ?? 0) + 1;
      const lead = this.leadAimPoint(0.24);
      const safe = this.findSafeFloorPos(lead.x, lead.y, e.radius, false);
      e.telegraphType = 'jump';
      e.telegraphX = safe.x;
      e.telegraphY = safe.y;
      e.telegraphTimer = 0.34;
      e.attackCooldown = 1.2;
      this.addFloatingText(e.x, e.y - 32, 'DOPPEL-SPRUNG!!', '#d2ff4d', 1.15);
    } else {
      e.comboStep = 0;
    }
  }

  private clipRayToArena(cx: number, cy: number, dx: number, dy: number): [number, number, number, number] {
    const minX = TILE_SIZE;
    const maxX = ROOM_WIDTH - TILE_SIZE;
    const minY = TILE_SIZE;
    const maxY = ROOM_HEIGHT - TILE_SIZE;
    const intersect = (sx: number, sy: number): { x: number; y: number } => {
      let tMin = 10000;
      if (sx > 0.0001) tMin = Math.min(tMin, (maxX - cx) / sx);
      else if (sx < -0.0001) tMin = Math.min(tMin, (minX - cx) / sx);
      if (sy > 0.0001) tMin = Math.min(tMin, (maxY - cy) / sy);
      else if (sy < -0.0001) tMin = Math.min(tMin, (minY - cy) / sy);
      return { x: cx + sx * tMin, y: cy + sy * tMin };
    };
    const p1 = intersect(-dx, -dy);
    const p2 = intersect(dx, dy);
    return [p1.x, p1.y, p2.x, p2.y];
  }

  private executeEnemyTelegraphedAction(e: EnemyEntity, ang: number): void {
    const t = e.telegraphType;
    e.telegraphType = undefined;
    const extraRed = e.champion === 'red' ? 1 : 0;
    const isBoss = Boolean(ENEMY_DEFS[e.kind].isBoss);
    const stepTier = this.getStepScale().tier;
    const isLethalChamp =
      stepTier === 1
        ? false
        : stepTier === 2
          ? e.champion === 'red'
          : Boolean(e.champion);
    const heavyBulletDmg =
      stepTier === 1
        ? 1
        : isBoss
          ? e.kind === 'boss_glibber_half'
            ? 1
            : 2
          : isLethalChamp || e.kind === 'poop_golem' || e.kind === 'puke_hydra' || e.kind === 'clone_vex'
            ? 2
            : 1;

    // Warm high-contrast enemy bullet palette (#ff4d5a, #ff7e29, #ff47d1, #ffe03d) — NEVER player green!
    if (t === 'shot') {
      if (e.kind === 'acid_spitter') {
        const aim = this.leadAimAngle(e, 0.22);
        for (let i = -1 - extraRed; i <= 1 + extraRed; i++) {
          this.spawnEnemyBullet(e.x, e.y, aim + i * 0.21, 178, 5.5, '#ff8a29', { damage: isLethalChamp ? 2 : 1 });
        }
      } else if (e.kind === 'lsd_eyeball') {
        const aim = this.leadAimAngle(e, 0.22);
        const lsdCols = ['#ff47d1', '#3ad7f2', '#ffe03d', '#c46bff'];
        const total = 4 + extraRed;
        for (let i = 0; i < total; i++) {
          const a = aim + (i - (total - 1) / 2) * 0.3;
          this.spawnEnemyBullet(e.x, e.y, a, 158, 6, lsdCols[i % lsdCols.length], {
            visualStyle: 'lsd_orb',
            sineWave: true,
            sinePhase: this.time * 4 + i * 1.4,
            damage: isLethalChamp ? 2 : 1,
          });
        }
      } else if (e.kind === 'sarcasm_bot') {
        const aim = this.leadAimAngle(e, 0.22);
        for (let i = -1; i <= 1; i++) {
          this.spawnEnemyBullet(e.x, e.y, aim + i * 0.22, 198, 5.5, i === 0 ? '#ff3d4d' : '#ff47d1', {
            damage: isLethalChamp ? 2 : 1,
          });
        }
      } else if (e.kind === 'flesh_turret') {
        const offset = e.phase % 2 === 0 ? Math.PI / 4 : 0;
        e.phase++;
        for (let i = 0; i < 4 + extraRed * 2; i++) {
          this.spawnEnemyBullet(e.x, e.y, offset + (i * Math.PI * 2) / (4 + extraRed * 2), 168, 6, '#ff4d6d', {
            damage: isLethalChamp ? 2 : 1,
          });
        }
      } else if (e.kind === 'shield_guard') {
        // Opens shield for 0.85s after firing so player gets a clear counter window (Agent 7)!
        e.shieldOpenTimer = 0.85;
        this.spawnEnemyBullet(e.x, e.y, ang, 215, 5.5, '#ff4d5a', { damage: isLethalChamp ? 2 : 1 });
      } else if (e.kind === 'file_drone') {
        const aim = this.leadAimAngle(e, 0.22);
        for (let i = -1; i <= 1; i++) {
          this.spawnEnemyBullet(e.x, e.y, aim + i * 0.2, 190, 5, '#ff9f29', { damage: isLethalChamp ? 2 : 1 });
        }
      } else if (e.kind === 'clone_vex') {
        const aim = this.leadAimAngle(e, 0.22);
        for (let i = -1; i <= 1; i++) {
          this.spawnEnemyBullet(e.x, e.y, aim + i * 0.18, 204, 5.5, '#ff47d1', { damage: heavyBulletDmg });
        }
        // Quick lateral juke impulse (preserved via dashTimer!)
        const side = e.animSeed % 2 > 1 ? 1 : -1;
        e.vx = Math.cos(ang + side * Math.PI * 0.5) * 205;
        e.vy = Math.sin(ang + side * Math.PI * 0.5) * 205;
        e.dashTimer = 0.22;
      } else if (e.kind === 'boss_glibber' || e.kind === 'boss_glibber_half') {
        const n = e.kind === 'boss_glibber' ? 10 : 6;
        for (let i = 0; i < n; i++) {
          this.spawnEnemyBullet(e.x, e.y, ang + (i * Math.PI * 2) / n, 162, 6.5, '#ff7340', { damage: heavyBulletDmg });
        }
      } else if (e.kind === 'boss_kraken') {
        // 12-arm ink spiral bursts!
        const n = 12;
        const spin = this.time * 2.3;
        for (let i = 0; i < n; i++) {
          this.spawnEnemyBullet(e.x, e.y, spin + (i * Math.PI * 2) / n, 156, 6, i % 2 === 0 ? '#ff8a33' : '#ff47d1', {
            damage: heavyBulletDmg,
          });
          if (e.phase >= 3) {
            this.spawnEnemyBullet(e.x, e.y, -spin + (i * Math.PI * 2) / n + 0.22, 122, 5.5, '#ffe03d', { damage: heavyBulletDmg });
          }
        }
      } else if (e.kind === 'boss_cronenberg') {
        // 14-arm counter-rotating bullet-hell spirals!
        const n = e.phase >= 2 ? 14 : 10;
        const spin = this.time * 2.4;
        for (let i = 0; i < n; i++) {
          this.spawnEnemyBullet(e.x, e.y, spin + (i * Math.PI * 2) / n, 160, 6, '#ff4d6d', { damage: 2 });
          if (e.phase >= 2) {
            this.spawnEnemyBullet(e.x, e.y, -spin + (i * Math.PI * 2) / n + 0.24, 124, 5.5, '#ff944d', { damage: 2 });
          }
        }
      } else if (e.kind === 'boss_worm_king') {
        const n = e.phase >= 2 ? 12 : 8;
        const spin = this.time * 2.2;
        for (let i = 0; i < n; i++) {
          this.spawnEnemyBullet(e.x, e.y, spin + (i * Math.PI * 2) / n, 158, 6, '#ff4d6d', { damage: 2 });
          if (e.phase >= 2) {
            this.spawnEnemyBullet(e.x, e.y, -spin + (i * Math.PI * 2) / n + 0.25, 126, 5.5, '#b7ff4a', { damage: 2 });
          }
        }
      } else if (e.kind === 'boss_bureaucrat' || e.kind === 'boss_hydra') {
        const half = e.phase >= 2 ? 3 : 2;
        for (let i = -half; i <= half; i++) {
          this.spawnEnemyBullet(e.x, e.y, ang + i * 0.16, 202, 6, i === 0 ? '#ffe03d' : '#ff4757', { damage: 2 });
        }
      } else if (e.kind === 'boss_armin') {
        // ARMIN Peace-Mandala Spiral: radiant golden-rainbow cosmic blessings!
        const spin = this.time * 2.1;
        const cols = ['#ffe03d', '#fff5b8', '#ff7be5', '#5cf2ff'];
        const count = e.phase === 3 ? 16 : e.phase === 2 ? 12 : 10;
        for (let i = 0; i < count; i++) {
          const a = spin + (i * Math.PI * 2) / count;
          this.spawnEnemyBullet(e.x, e.y, a, e.phase === 3 ? 164 : 148, 6, cols[i % cols.length], {
            visualStyle: 'rainbow',
            sineWave: e.phase >= 3,
            damage: heavyBulletDmg,
          });
        }
        if (e.phase >= 2) {
          for (let k = -2; k <= 2; k++) {
            this.spawnEnemyBullet(e.x, e.y, ang + k * 0.17, 188, 5.8, k === 0 ? '#ffe03d' : '#ff7be5', {
              visualStyle: 'rainbow',
              damage: heavyBulletDmg,
            });
          }
        }
      } else if (e.kind === 'boss_andre') {
        // ANDRE Peptide-Syringe Dual-Cannon: fiery anabolic-orange (#ff5a1f) + peptide-lime + crimson-gold!
        const spin = this.time * 2.7;
        if (e.phase === 1) {
          for (let i = -3; i <= 3; i++) {
            this.spawnEnemyBullet(e.x, e.y, ang + i * 0.14, 202, 6, i === 0 ? '#ffe03d' : i % 2 === 0 ? '#ff5a1f' : '#ff2e63', { damage: 2 });
          }
          for (let i = 0; i < 10; i++) {
            this.spawnEnemyBullet(e.x, e.y, spin + (i * Math.PI * 2) / 10, 144, 5.5, i % 2 === 0 ? '#7aff3d' : '#ff5a1f', { damage: 2 });
          }
        } else if (e.phase === 2) {
          for (let i = -3; i <= 3; i++) {
            this.spawnEnemyBullet(e.x, e.y, ang + i * 0.14, 214, 6, i % 2 === 0 ? '#ff5a1f' : '#ffe03d', { damage: 2 });
          }
          for (let i = 0; i < 12; i++) {
            this.spawnEnemyBullet(e.x, e.y, spin + (i * Math.PI * 2) / 12, 154, 5.5, i % 2 === 0 ? '#ff2e63' : '#7aff3d', { damage: 2 });
          }
        } else {
          // Phase 3: 16-arm counter-rotating Trenbolon-rainbow bullet-hell!
          const rb = ['#ff5a1f', '#ffe03d', '#ff2e63', '#7aff3d'];
          for (let i = 0; i < 16; i++) {
            this.spawnEnemyBullet(e.x, e.y, spin + (i * Math.PI * 2) / 16, 166, 6, rb[i % rb.length], {
              visualStyle: 'rainbow',
              damage: 2,
            });
            this.spawnEnemyBullet(e.x, e.y, -spin + (i * Math.PI * 2) / 16 + 0.2, 130, 5.5, '#ff5a1f', { damage: 2 });
          }
        }
      }
      this.audio.playEnemyShot();
    } else if (t === 'vomit_fan') {
      if (e.kind === 'boss_glibber' || e.kind === 'boss_glibber_half') {
        e.vomitMouthTimer = 0.65;
        const aim = this.leadAimAngle(e, 0.2);
        const half = e.kind === 'boss_glibber' ? 3 : 2; // 7-shot aimed vomit fan for Glibber-Rex!
        let idx = 0;
        for (let i = -half; i <= half; i++) {
          const spd = 152 + (idx % 3) * 24;
          this.spawnEnemyBullet(e.x, e.y, aim + i * 0.15, spd, 6.2, idx % 2 === 0 ? '#9aff2e' : '#ff7340', {
            visualStyle: 'vomit',
            coreColor: '#f2ff80',
            damage: heavyBulletDmg,
          });
          idx++;
        }
        this.spawnBurst(e.x + Math.cos(aim) * 16, e.y + Math.sin(aim) * 16, '#9aff2e', 12, 120, 'droplet');
      } else if (e.kind === 'puke_hydra') {
        e.vomitMouthTimer = 0.65;
        const rainbow = ['#ff47d1', '#9aff4d', '#3ad7f2', '#ffe03d'];
        const half = 3 + extraRed;
        let idx = 0;
        for (let i = -half; i <= half; i++) {
          const col = rainbow[idx % rainbow.length];
          const spd = 152 + (idx % 3) * 24;
          this.spawnEnemyBullet(e.x, e.y, ang + i * 0.16, spd, 6.2, col, {
            visualStyle: 'vomit',
            coreColor: '#ffffff',
            damage: heavyBulletDmg,
          });
          idx++;
        }
        if (this.puddles.length < 24) {
          this.puddles.push({
            x: e.x + Math.cos(ang) * 18,
            y: e.y + Math.sin(ang) * 18,
            radius: 22,
            ttl: 3.6,
            maxTtl: 3.6,
            fromPlayer: false,
            color: '#ff47d1',
            dps: 1,
          });
        }
        this.spawnBurst(e.x + Math.cos(ang) * 12, e.y + Math.sin(ang) * 12, '#ff47d1', 10, 110, 'droplet');
      } else {
        // acid_spitter („Kotz-Echse“): 5 staggered acid-green vomit globules with subtle lead-aim + puddle!
        e.vomitMouthTimer = 0.55;
        const aim = this.leadAimAngle(e, 0.22);
        const half = 2 + extraRed;
        let idx = 0;
        for (let i = -half; i <= half; i++) {
          const spd = 146 + (idx % 3) * 26;
          this.spawnEnemyBullet(e.x, e.y, aim + i * 0.18, spd, 5.8 + (idx % 2) * 0.8, '#9aff2e', {
            visualStyle: 'vomit',
            coreColor: '#f2ff80',
            damage: isLethalChamp ? 2 : 1,
          });
          idx++;
        }
        if (this.puddles.length < 24) {
          this.puddles.push({
            x: e.x + Math.cos(aim) * 18,
            y: e.y + Math.sin(aim) * 18,
            radius: 20,
            ttl: 3.4,
            maxTtl: 3.4,
            fromPlayer: false,
            color: '#b8e826',
            dps: 1,
          });
        }
        this.spawnBurst(e.x + Math.cos(aim) * 10, e.y + Math.sin(aim) * 10, '#9aff2e', 8, 95, 'droplet');
      }
      this.audio.playVomit();
    } else if (t === 'nova_ring') {
      // v5.0 Boss Nova Ring: 16-way alternating fast/slow ring with shockwave ring particles!
      const isGlibber = e.kind === 'boss_glibber' || e.kind === 'boss_glibber_half';
      const novaCols = isGlibber
        ? ['#9aff4d', '#ff7340', '#ffe03d', '#ff47d1']
        : ['#ff47d1', '#ff2e63', '#ffe03d', '#3ad7f2'];
      const ringN = 16;
      const spin = this.time * 1.6;
      for (let i = 0; i < ringN; i++) {
        const a = spin + (i * Math.PI * 2) / ringN;
        const fast = i % 2 === 0;
        this.spawnEnemyBullet(e.x, e.y, a, fast ? 186 : 122, fast ? 6.2 : 5.5, novaCols[i % novaCols.length], {
          visualStyle: isGlibber ? 'vomit' : 'rainbow',
          damage: heavyBulletDmg,
        });
      }
      this.particles.push(
        { x: e.x, y: e.y, vx: 0, vy: 0, size: 18, color: novaCols[0], shape: 'ring', ttl: 0.36, maxTtl: 0.36 },
        { x: e.x, y: e.y, vx: 0, vy: 0, size: 10, color: '#ffe03d', shape: 'ring', ttl: 0.28, maxTtl: 0.28 }
      );
      this.spawnBurst(e.x, e.y, novaCols[0], 18, 165, 'spark');
      this.triggerShake(0.24, 6.5);
      this.audio.playEnemyShot();
    } else if (t === 'lob') {
      const tx = e.telegraphX ?? this.player.x;
      const ty = e.telegraphY ?? this.player.y;
      const isPoopLob = e.kind === 'beaker_lobber' || e.kind === 'poop_golem';
      const count =
        e.kind === 'boss_kraken'
          ? 4 // 4-beaker carpet-bombing!
          : e.kind === 'poop_golem'
            ? 2
            : e.kind === 'beaker_lobber' && this.floor.dimension >= 2
              ? 2
              : 1;
      for (let i = 0; i < count; i++) {
        const spreadX = e.kind === 'boss_kraken' ? (i - 1.5) * 48 : (i - (count - 1) / 2) * 52;
        const spreadY = e.kind === 'boss_kraken' ? (i % 2 === 0 ? -24 : 24) : i === 1 ? -22 : 12;
        const lx = Math.max(58, Math.min(ROOM_WIDTH - 58, tx + spreadX));
        const ly = Math.max(58, Math.min(ROOM_HEIGHT - 58, ty + spreadY));
        const d = Math.hypot(lx - e.x, ly - e.y) || 1;
        const flightTime = 0.64;
        this.projectiles.push({
          id: allocEntityId(),
          fromPlayer: false,
          x: e.x,
          y: e.y,
          z: 14,
          vz: 185,
          vx: (lx - e.x) / flightTime,
          vy: (ly - e.y) / flightTime,
          radius: e.kind === 'poop_golem' ? 9 : isPoopLob ? 8 : 7.5,
          damage: e.kind === 'boss_kraken' || e.kind === 'poop_golem' || isLethalChamp ? heavyBulletDmg : 1,
          knockback: 0,
          rangeLeft: d + 30,
          initialRange: d + 30,
          color: isPoopLob ? '#8c5327' : '#ff7e29',
          coreColor: isPoopLob ? '#ffe03d' : '#ffe875',
          visualStyle: isPoopLob ? 'poop' : undefined,
          spectral: true,
          isLob: true,
          lobTargetX: lx,
          lobTargetY: ly,
          age: 0,
        });
      }
      if (isPoopLob) this.audio.playPoopSplat();
      else this.audio.playEnemyShot();
    } else if (t === 'andre_slam') {
      // ENDBOSS ANDRE: Giant Swinging [ZENSIERT] Mega-Bar Slam (exact visual match: 135px reach, ±1.15 rad!)
      const slamAng = e.slamAngle ?? ang;
      e.slamAngle = slamAng;
      e.slamSweepTimer = 0.44;
      this.audio.playCensorBleep();
      this.triggerShake(0.38, 10);
      this.zoomPunch = 0.04;
      this.spawnBurst(e.x + Math.cos(slamAng) * 56, e.y + Math.sin(slamAng) * 56, '#ffe03d', 22, 185, 'spark');
      this.particles.push({
        x: e.x,
        y: e.y,
        vx: 0,
        vy: 0,
        size: 26,
        color: '#ffe03d',
        shape: 'ring',
        ttl: 0.36,
        maxTtl: 0.36,
      });

      const toPlayerDist = Math.hypot(this.player.x - e.x, this.player.y - e.y);
      const toPlayerAng = Math.atan2(this.player.y - e.y, this.player.x - e.x);
      if (toPlayerDist <= 135 && Math.abs(this.angleDiff(toPlayerAng, slamAng)) < 1.15) {
        this.damagePlayer(2, 'ANDRE [ZENSIERT]-Slam');
      }

      if (e.phase >= 3) {
        // Phase 3 OVER-MEGA [ZENSIERT]-Slam: 14 bouncing rainbow/vomit projectiles!
        const rb = ['#ff47d1', '#9aff2e', '#ffe03d', '#3ad7f2', '#ff2e63'];
        for (let i = 0; i < 14; i++) {
          const a = slamAng + ((i - 6.5) / 6.5) * 1.32;
          const isVomit = i % 2 === 0;
          this.spawnEnemyBullet(e.x, e.y, a, isVomit ? 168 : 194, 6.4, rb[i % rb.length], {
            visualStyle: isVomit ? 'vomit' : 'rainbow',
            coreColor: '#ffffff',
            bouncesLeft: 1,
            damage: 2,
          });
        }
      } else {
        // Phase 1 & 2: 12-shot wave!
        for (let i = 0; i < 12; i++) {
          const a = slamAng + ((i - 5.5) / 5.5) * 1.22;
          const isVomit = i % 2 === 0;
          this.spawnEnemyBullet(e.x, e.y, a, isVomit ? 170 : 198, isVomit ? 6.5 : 6, isVomit ? '#9aff2e' : '#ffe03d', {
            visualStyle: isVomit ? 'vomit' : 'plasma',
            coreColor: isVomit ? '#f2ff80' : '#ffffff',
            damage: 2,
          });
        }
        // Phase 2 Double [ZENSIERT]-Slam!
        if (e.phase === 2 && (e.comboStep ?? 0) < 1) {
          e.comboStep = 1;
          e.telegraphType = 'andre_slam';
          e.slamAngle = ang;
          e.telegraphTimer = 0.44;
          this.addFloatingText(e.x, e.y - 44, 'DOPPEL-[ZENSIERT]!!', '#ffe03d', 1.3);
        } else {
          e.comboStep = 0;
        }
      }
    } else if (t === 'charge') {
      const tx = e.telegraphX ?? this.player.x;
      const ty = e.telegraphY ?? this.player.y;
      const ca = Math.atan2(ty - e.y, tx - e.x);
      const chargeSpeed = e.kind === 'boss_andre' ? 480 : e.kind === 'boss_worm_king' ? 420 : 400;
      e.vx = Math.cos(ca) * chargeSpeed;
      e.vy = Math.sin(ca) * chargeSpeed;
      e.dashTimer = e.kind === 'boss_andre' ? 0.32 : e.kind === 'boss_worm_king' ? 0.36 : 0.44;
      if (e.kind === 'shredder_bot') {
        this.spawnEnemyBullet(e.x, e.y, ca + Math.PI * 0.5, 155, 5.5, '#ff7e29', { damage: 2 });
        this.spawnEnemyBullet(e.x, e.y, ca - Math.PI * 0.5, 155, 5.5, '#ff7e29', { damage: 2 });
      } else if (e.kind === 'boss_worm_king') {
        this.spawnBurst(e.x, e.y, '#b84260', 12, 130, 'droplet');
        for (const off of [-1.2, -0.7, 0.7, 1.2, Math.PI - 0.35, Math.PI + 0.35]) {
          this.spawnEnemyBullet(e.x, e.y, ca + off, 155, 5.8, '#ff4d6d', { damage: 2 });
        }
      } else if (e.kind === 'boss_andre') {
        // ANDRE-BLITZ-KOMBO (Waterfowl 3-Dash Chain!): 480 px/s dash spraying 8 gold/crimson bolts!
        this.spawnBurst(e.x, e.y, '#ffe03d', 16, 165, 'spark');
        this.triggerShake(0.2, 6);
        for (let k = 0; k < 8; k++) {
          const a = ca + (k * Math.PI * 2) / 8 + 0.2;
          this.spawnEnemyBullet(e.x, e.y, a, 174, 5.8, k % 2 === 0 ? '#ffe03d' : '#ff2e63', { damage: 2 });
        }
        if (e.phase >= 2 && (e.comboStep ?? 0) < 2) {
          e.comboStep = (e.comboStep ?? 0) + 1;
          const lead = this.leadAimPoint(0.18);
          e.telegraphType = 'charge';
          e.telegraphX = lead.x;
          e.telegraphY = lead.y;
          e.telegraphTimer = 0.26;
          this.addFloatingText(e.x, e.y - 38, `BLITZ-KOMBO ${e.comboStep + 1}/3!!`, '#ff2e63', 1.22);
        } else {
          e.comboStep = 0;
        }
      }
      this.audio.playBlink();
    } else if (t === 'jump') {
      // Real parabolic leap across the arena (Agent 7)!
      const tx = e.telegraphX ?? this.player.x;
      const ty = e.telegraphY ?? this.player.y;
      const airTime = (e.comboStep ?? 0) > 0 ? 0.44 : 0.52;
      e.vx = (tx - e.x) / airTime;
      e.vy = (ty - e.y) / airTime;
      e.vz = 0.5 * 520 * airTime;
      this.audio.playSquelch(0.75);
    } else if (t === 'burrow') {
      e.burrowed = false;
      e.x = e.telegraphX ?? e.x;
      e.y = e.telegraphY ?? e.y;
      this.addDecal(e.x, e.y, 22, '#361b22', 'rubble', 0.55);
      this.spawnBurst(e.x, e.y, '#d96c7e', 14, 125, 'shard');
      const isWormBoss = e.kind === 'boss_worm_king';
      const n = isWormBoss ? 14 : 6;
      for (let i = 0; i < n; i++) {
        this.spawnEnemyBullet(e.x, e.y, (i * Math.PI * 2) / n + Math.PI / 4, 158, 5.8, '#ff4d6d', {
          damage: isWormBoss ? 2 : isLethalChamp ? 2 : 1,
        });
      }
      if (isWormBoss) {
        if (this.puddles.length < 24) {
          this.puddles.push({
            x: e.x,
            y: e.y,
            radius: 26,
            ttl: 4.2,
            maxTtl: 4.2,
            fromPlayer: false,
            color: '#d9486a',
            dps: 1,
          });
        }
        // Chain-Burrow Ambush: comboStep 0 -> 1 -> 2 rapid eruptions under player!
        const maxChain = e.phase >= 2 ? 2 : 1;
        if ((e.comboStep ?? 0) < maxChain) {
          e.comboStep = (e.comboStep ?? 0) + 1;
          e.burrowed = true;
          e.stateTimer = 0.28;
          this.addFloatingText(e.x, e.y - 30, `KETTEN-GRABEN ${e.comboStep + 1}/${maxChain + 1}!`, '#b7ff4a', 1.12);
        } else {
          e.comboStep = 0;
        }
      }
      this.audio.playEnemyDie();
    } else if (t === 'laser') {
      const tx = e.telegraphX ?? this.player.x;
      const ty = e.telegraphY ?? this.player.y;
      const la = Math.atan2(ty - e.y, tx - e.x);
      const isDroneLaser = e.kind === 'bureaucrat_bug' || e.kind === 'sarcasm_bot';
      const len = e.kind === 'sarcasm_bot' ? 280 : e.kind === 'bureaucrat_bug' ? 265 : 490;
      // Cronenberg fires triple aimed lasers!
      const angles =
        e.kind === 'boss_cronenberg'
          ? [la - 0.28, la, la + 0.28]
          : e.kind === 'boss_kraken' && e.phase >= 2
            ? [la - 0.22, la + 0.22]
            : [la];
      const laserDmg = isBoss || isLethalChamp ? heavyBulletDmg : 1;
      for (const a of angles) {
        const x2 = e.x + Math.cos(a) * len;
        const y2 = e.y + Math.sin(a) * len;
        this.beams.push({
          x1: e.x,
          y1: e.y,
          x2,
          y2,
          color: '#ff3d4d',
          width: isDroneLaser ? 9 : 14,
          ttl: 0.26,
          maxTtl: 0.26,
          fromPlayer: false,
        });
        if (this.pointToSegmentDist(this.player.x, this.player.y, e.x, e.y, x2, y2) < this.player.radius + 8) {
          this.damagePlayer(laserDmg, ENEMY_DEFS[e.kind].name);
        }
      }
      this.audio.playBeam();
    } else if (t === 'sweeping_laser') {
      // v5.0 Boss Sweeping Laser: 5 staggered angled beams spanning ±0.55 rad around sweepStartAngle!
      const centerAng = e.sweepStartAngle ?? ang;
      const isAndre = e.kind === 'boss_andre';
      const isArmin = e.kind === 'boss_armin';
      const sweepCols = isAndre
        ? ['#ff2e63', '#ffe03d', '#ff47d1', '#3ad7f2', '#ff2e63']
        : isArmin
          ? ['#ffe03d', '#fff5a6', '#ff7be5', '#5cf2ff', '#ffe03d']
          : ['#ff3d4d', '#ff8a33', '#ffe03d', '#ff8a33', '#ff3d4d'];
      const len = 500;
      let hitPlayer = false;
      for (let i = 0; i < 5; i++) {
        const frac = (i - 2) / 2; // -1, -0.5, 0, 0.5, 1 -> spans -0.55..+0.55 rad
        const a = centerAng + frac * 0.55;
        const x2 = e.x + Math.cos(a) * len;
        const y2 = e.y + Math.sin(a) * len;
        const ttl = 0.22 + i * 0.045;
        this.beams.push({
          x1: e.x,
          y1: e.y,
          x2,
          y2,
          color: sweepCols[i % sweepCols.length],
          width: 13,
          ttl,
          maxTtl: ttl,
          fromPlayer: false,
        });
        if (!hitPlayer && this.pointToSegmentDist(this.player.x, this.player.y, e.x, e.y, x2, y2) < this.player.radius + 7) {
          hitPlayer = true;
        }
      }
      if (hitPlayer) {
        this.damagePlayer(heavyBulletDmg, ENEMY_DEFS[e.kind].name);
      }
      this.triggerShake(0.24, 6.5);
      this.audio.playBeam();
    } else if (t === 'grid') {
      // Real Stamp-Laser Grid for Bosses (Double Laser-Grid chain in Phase 2+ for Bureaucrat & Hydra!)
      const gx = e.telegraphX ?? ROOM_WIDTH * 0.5;
      const gy = e.telegraphY ?? ROOM_HEIGHT * 0.5;
      const lines: Array<[number, number, number, number]> = [
        [TILE_SIZE, gy, ROOM_WIDTH - TILE_SIZE, gy],
        [gx, TILE_SIZE, gx, ROOM_HEIGHT - TILE_SIZE],
      ];
      for (const [x1, y1, x2, y2] of lines) {
        this.beams.push({
          x1,
          y1,
          x2,
          y2,
          color: e.kind === 'boss_andre' ? '#ff2e63' : '#ff3d4d',
          width: 13,
          ttl: 0.3,
          maxTtl: 0.3,
          fromPlayer: false,
        });
        if (this.pointToSegmentDist(this.player.x, this.player.y, x1, y1, x2, y2) < this.player.radius + 7) {
          this.damagePlayer(2, ENEMY_DEFS[e.kind].name);
        }
      }
      this.triggerShake(0.18, 5);
      this.audio.playBeam();
      if ((e.kind === 'boss_bureaucrat' || e.kind === 'boss_hydra') && e.phase >= 2 && (e.comboStep ?? 0) < 1) {
        e.comboStep = 1;
        e.telegraphType = 'grid';
        e.telegraphX = Math.max(TILE_SIZE + 28, Math.min(ROOM_WIDTH - TILE_SIZE - 28, this.player.x));
        e.telegraphY = Math.max(TILE_SIZE + 28, Math.min(ROOM_HEIGHT - TILE_SIZE - 28, this.player.y));
        e.telegraphTimer = 0.54;
      } else {
        e.comboStep = 0;
      }
    } else if (t === 'andre_cross') {
      // 8-Way Star-Laser (+ AND × Diagonals!) — Andre follows immediately with a Blitz-Dash; Armin fires Holy Light Cross!
      const gx = e.telegraphX ?? ROOM_WIDTH * 0.5;
      const gy = e.telegraphY ?? ROOM_HEIGHT * 0.5;
      const isArmin = e.kind === 'boss_armin';
      const lines: Array<[number, number, number, number]> = [
        [TILE_SIZE, gy, ROOM_WIDTH - TILE_SIZE, gy],
        [gx, TILE_SIZE, gx, ROOM_HEIGHT - TILE_SIZE],
        this.clipRayToArena(gx, gy, 1, 1),
        this.clipRayToArena(gx, gy, 1, -1),
      ];
      for (let li = 0; li < lines.length; li++) {
        const [x1, y1, x2, y2] = lines[li];
        this.beams.push({
          x1,
          y1,
          x2,
          y2,
          color: isArmin ? (li < 2 ? '#ffe03d' : '#ff7be5') : li < 2 ? '#ff2e63' : '#ffe03d',
          width: 13,
          ttl: 0.32,
          maxTtl: 0.32,
          fromPlayer: false,
        });
        if (this.pointToSegmentDist(this.player.x, this.player.y, x1, y1, x2, y2) < this.player.radius + 7) {
          this.damagePlayer(2, ENEMY_DEFS[e.kind].name);
        }
      }
      this.triggerShake(0.28, 7.5);
      this.audio.playBeam();
      if (e.kind === 'boss_andre') {
        // Immediately follow Star-Laser with a Blitz-Dash!
        e.comboStep = 2;
        const lead = this.leadAimPoint(0.2);
        e.telegraphType = 'charge';
        e.telegraphX = lead.x;
        e.telegraphY = lead.y;
        e.telegraphTimer = 0.34;
      }
    } else if (t === 'praise_lord') {
      // === ARMIN'S SIGNATURE „PRAISE THE LORD!!“ HEAVENLY SKY-PILLAR STRIKES ===
      const spots = e.praiseSpots ?? [];
      e.praiseBeamTimer = 0.44;
      const orbCount = e.phase >= 2 ? 6 : 4;
      const orbCols = ['#ffe03d', '#fff4b0', '#ff7be5', '#5cf2ff'];
      let hitPlayer = false;
      for (let si = 0; si < spots.length; si++) {
        const spot = spots[si];
        // Pillar impact damage (exact visual radius 34px + generous player inner overlap)
        if (!hitPlayer && Math.hypot(this.player.x - spot.x, this.player.y - spot.y) <= 34 + this.player.radius * 0.45) {
          hitPlayer = true;
        }
        // Radiating golden-rainbow blessing orbs bursting out from each heavenly pillar!
        const offset = (si * Math.PI) / 4 + this.time * 0.6;
        for (let k = 0; k < orbCount; k++) {
          const a = offset + (k * Math.PI * 2) / orbCount;
          this.spawnEnemyBullet(spot.x, spot.y, a, e.phase === 3 ? 148 : 132, 5.6, orbCols[(si + k) % orbCols.length], {
            visualStyle: 'rainbow',
            damage: heavyBulletDmg,
          });
        }
        this.particles.push({
          x: spot.x,
          y: spot.y,
          vx: 0,
          vy: 0,
          size: 16,
          color: '#ffe03d',
          shape: 'ring',
          ttl: 0.36,
          maxTtl: 0.36,
        });
        this.spawnBurst(spot.x, spot.y, '#ffe03d', 10, 145, 'spark');
        this.spawnBurst(spot.x, spot.y, '#ff7be5', 5, 110, 'spark');
        this.addDecal(spot.x, spot.y, 20, '#ffe03d', 'scorch', 0.24);
      }
      if (hitPlayer) {
        this.damagePlayer(heavyBulletDmg, 'ARMIN (PRAISE THE LORD)');
      }
      this.whiteFlashTimer = Math.max(this.whiteFlashTimer, 0.14);
      this.triggerShake(0.26, 7.2);
      this.audio.playPraiseChoir();
    } else if (t === 'portal') {
      // Telegraphed 4-wall portals fire high-contrast MAGENTA/CRIMSON volleys (5 bolts/portal for Andre, 3 for Bureaucrat/Hydra)!
      const spots = e.portalSpots ?? [];
      e.portalSpots = undefined;
      const isAndre = e.kind === 'boss_andre';
      for (const ps of spots) {
        this.spawnBurst(ps.x, ps.y, isAndre ? '#ff2e63' : '#ff47d1', 12, 115, 'spark');
        const pa = Math.atan2(this.player.y - ps.y, this.player.x - ps.x);
        if (isAndre) {
          for (let k = -2; k <= 2; k++) {
            this.spawnEnemyBullet(ps.x, ps.y, pa + k * 0.14, k === 0 ? 208 : 192, 6, k % 2 === 0 ? '#ffe03d' : '#ff2e63', {
              damage: 2,
            });
          }
        } else {
          for (let k = -1; k <= 1; k++) {
            this.spawnEnemyBullet(ps.x, ps.y, pa + k * 0.16, k === 0 ? 196 : 182, 6, k === 0 ? '#ffe03d' : '#ff47d1', {
              damage: 2,
            });
          }
        }
      }
      const safe = this.findSafeFloorPos(
        this.player.x > ROOM_WIDTH * 0.5 ? 110 : ROOM_WIDTH - 110,
        this.player.y > ROOM_HEIGHT * 0.5 ? 130 : ROOM_HEIGHT - 130,
        e.radius,
        true
      );
      e.x = safe.x;
      e.y = safe.y;
      this.audio.playPortalWarp();
    }
  }

  private spawnEnemyBullet(
    x: number,
    y: number,
    angle: number,
    speed: number,
    radius: number,
    color: string,
    opts?: {
      visualStyle?: ProjectileVisualStyle;
      coreColor?: string;
      sineWave?: boolean;
      sinePhase?: number;
      bouncesLeft?: number;
      damage?: number;
    }
  ): void {
    // v5.1 Step-by-step projectile speed: Normal Dim 1 (1.00-1.08x) -> Dim 2 (1.24x) -> Dim 3/Chaos (1.42x+); egoDeath +20%!
    const step = this.getStepScale();
    const chaosMult = this.difficulty === 'chaos' ? 1.15 : 1;
    const egoMult = this.player.synergy.egoDeath ? 1.2 : 1;
    const loopSpd = (step.bullet + Math.min(0.45, this.floor.loopCount * 0.13)) * chaosMult * egoMult;
    const defaultBossDmg = this.room.type === 'boss' && step.tier >= 2 ? 2 : 1;
    this.projectiles.push({
      id: allocEntityId(),
      fromPlayer: false,
      x,
      y,
      z: 9,
      vz: 0,
      vx: Math.cos(angle) * speed * loopSpd,
      vy: Math.sin(angle) * speed * loopSpd,
      radius,
      damage: opts?.damage ?? defaultBossDmg,
      knockback: 0,
      rangeLeft: 460,
      initialRange: 460,
      color,
      coreColor: opts?.coreColor ?? '#fff8db',
      visualStyle: opts?.visualStyle,
      sineWave: opts?.sineWave,
      sinePhase: opts?.sinePhase,
      bouncesLeft: opts?.bouncesLeft,
      age: 0,
    });
  }

  private updateProjectiles(dt: number): void {
    const frozenEnemies = this.stasisTimer > 0;
    const p = this.player;
    const removeProjectile = (target: ProjectileEntity): void => {
      const idx = this.projectiles.indexOf(target);
      if (idx >= 0) this.projectiles.splice(idx, 1);
    };

    for (const pr of [...this.projectiles]) {
      if (!this.projectiles.includes(pr)) continue;
      if (!pr.fromPlayer && frozenEnemies) continue;

      pr.age += dt;
      if (pr.fromPlayer && pr.piercing && !pr.hitIds) {
        pr.hitIds = [];
      }

      // Update pause-safe dt cooldowns for Plasma Rings (Agent 10 fix — ZERO setTimeout leaks!)
      if (pr.hitCooldowns) {
        for (const key of Object.keys(pr.hitCooldowns)) {
          const id = Number(key);
          pr.hitCooldowns[id] -= dt;
          if (pr.hitCooldowns[id] <= 0) delete pr.hitCooldowns[id];
        }
      }

      // Lobbed beaker potion / steaming cartoon poop / monsoon acid drop arc!
      if (pr.isLob) {
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        pr.z += pr.vz * dt;
        pr.vz -= 520 * dt;
        if (pr.z <= 0) {
          // Direct landing splash hit (respects Blink invuln!)
          if (!pr.fromPlayer && p.invulnTimer <= 0 && Math.hypot(p.x - pr.x, p.y - pr.y) < p.radius + 20) {
            this.damagePlayer(pr.damage, pr.visualStyle === 'poop' ? 'Fäkal-Treffer' : 'Chemie-Phiole');
          }
          if (pr.visualStyle === 'poop') {
            this.addDecal(pr.x, pr.y, 20, '#6e3f1c', 'splat', 0.48);
            this.puddles.push({
              x: pr.x,
              y: pr.y,
              radius: 24,
              ttl: 3.8,
              maxTtl: 3.8,
              fromPlayer: false,
              color: '#8c5327',
              dps: 1,
            });
            this.spawnBurst(pr.x, pr.y, '#8c5327', 12, 105, 'droplet');
            // Swarming cartoon flies around poop splat!
            for (let f = 0; f < 5; f++) {
              const fa = Math.random() * Math.PI * 2;
              this.particles.push({
                x: pr.x + Math.cos(fa) * 6,
                y: pr.y + Math.sin(fa) * 6,
                vx: Math.cos(fa) * 65,
                vy: Math.sin(fa) * 65 - 25,
                size: 2.4,
                color: '#1b1e1c',
                shape: 'circle',
                ttl: 0.55,
                maxTtl: 0.55,
              });
            }
            this.audio.playPoopSplat();
          } else if (pr.visualStyle === 'vomit') {
            this.addDecal(pr.x, pr.y, 20, pr.color, 'acid_stain', 0.42);
            this.puddles.push({
              x: pr.x,
              y: pr.y,
              radius: 24,
              ttl: 4.0,
              maxTtl: 4.0,
              fromPlayer: false,
              color: pr.color,
              dps: 1,
            });
            this.spawnBurst(pr.x, pr.y, pr.color, 10, 95, 'droplet');
            this.audio.playVomit();
          } else {
            this.puddles.push({
              x: pr.x,
              y: pr.y,
              radius: 26,
              ttl: 4.0,
              maxTtl: 4.0,
              fromPlayer: false,
              color: '#ff7e29',
              dps: 1,
            });
            this.spawnBurst(pr.x, pr.y, '#ff7e29', 10, 95, 'droplet');
            this.audio.playSquelch(1.1);
          }
          removeProjectile(pr);
        }
        continue;
      }

      // Authentic Isaac Z-Height tear arc (drops sharply in last 28% of range!)
      if (pr.fromPlayer && !pr.isRing) {
        const ratioLeft = pr.rangeLeft / Math.max(1, pr.initialRange);
        const grav = ratioLeft < 0.28 ? 460 : 75;
        pr.vz -= grav * dt;
        pr.z += pr.vz * dt;
        if (pr.z <= 0) {
          this.onProjectileExpire(pr);
          removeProjectile(pr);
          continue;
        }
      }

      // Homing steering
      if (pr.fromPlayer && pr.homing) {
        const target = this.findNearestEnemy(pr.x, pr.y);
        if (target) {
          const curSpd = Math.hypot(pr.vx, pr.vy) || 260;
          const desiredAng = Math.atan2(target.y - pr.y, target.x - pr.x);
          const curAng = Math.atan2(pr.vy, pr.vx);
          const diff = this.angleDiff(desiredAng, curAng);
          const newAng = curAng + Math.max(-5.6 * dt, Math.min(5.6 * dt, diff));
          pr.vx = Math.cos(newAng) * curSpd;
          pr.vy = Math.sin(newAng) * curSpd;
        }
      }

      // Cursed Black Hole Gut: player bullets gently pull enemies within 78px!
      if (pr.fromPlayer && pr.gravityPull) {
        for (const e of this.room.enemies) {
          if (e.burrowed || e.dyingFuse || e.spawnGrace > 0) continue;
          const gdx = pr.x - e.x;
          const gdy = pr.y - e.y;
          const gd = Math.hypot(gdx, gdy);
          if (gd < 78 && gd > 6) {
            const pullSpd = ENEMY_DEFS[e.kind].isBoss ? 36 : 95;
            this.moveEnemyWithTiles(e, (gdx / gd) * pullSpd * dt, (gdy / gd) * pullSpd * dt, Boolean(ENEMY_DEFS[e.kind].flying));
          }
        }
      }

      if (pr.isRing && pr.ringRadius !== undefined) {
        const maxR = 32 + p.projectileSize * 0.9;
        pr.ringRadius = Math.min(maxR, pr.ringRadius + dt * 24);
        pr.radius = pr.ringRadius;
      }

      // Cosmo-Klaus sine-wave LSD shot magnetism + damped sway near enemies so Auto-Aim hits small/fast foes reliably!
      let sineDamp = 1;
      if (pr.fromPlayer && pr.sineWave) {
        let magTarget: EnemyEntity | null = null;
        let targetDist = Infinity;
        for (const e of this.room.enemies) {
          if (e.burrowed || e.dyingFuse || e.spawnGrace > 0 || e.z > 24) continue;
          if (!pr.isRing && pr.hitIds && pr.hitIds.includes(e.id)) continue;
          const d = Math.hypot(e.x - pr.x, e.y - pr.y);
          if (d < targetDist) {
            targetDist = d;
            magTarget = e;
          }
        }
        sineDamp = targetDist < 90 ? Math.max(0.15, targetDist / 90) : 0.72;
        if (magTarget && targetDist < 64) {
          const curSpd = Math.hypot(pr.vx, pr.vy) || 260;
          const desiredAng = Math.atan2(magTarget.y - pr.y, magTarget.x - pr.x);
          const curAng = Math.atan2(pr.vy, pr.vx);
          const diff = this.angleDiff(desiredAng, curAng);
          const magTurn = (6.5 + (1 - targetDist / 64) * 5.5) * dt;
          const newAng = curAng + Math.max(-magTurn, Math.min(magTurn, diff));
          pr.vx = Math.cos(newAng) * curSpd;
          pr.vy = Math.sin(newAng) * curSpd;
        }
      }

      // v5.0 Cosmic Lean Synergy: enemy bullets within 115px of player slow to 62% speed!
      const leanSlow = !pr.fromPlayer && p.synergy.cosmicLean && Math.hypot(pr.x - p.x, pr.y - p.y) <= 115 ? 0.62 : 1;
      const moveDt = dt * leanSlow;

      let stepX = pr.vx * moveDt;
      let stepY = pr.vy * moveDt;
      // Cosmo-Klaus & LSD Eyeball psychedelic sine-wave perpendicular weave!
      if (pr.sineWave) {
        const spd = Math.hypot(pr.vx, pr.vy) || 1;
        const perpX = -pr.vy / spd;
        const perpY = pr.vx / spd;
        const waveVel = Math.cos(pr.age * 14 + (pr.sinePhase ?? 0)) * 125 * sineDamp;
        stepX += perpX * waveVel * moveDt;
        stepY += perpY * waveVel * moveDt;
      }
      pr.x += stepX;
      pr.y += stepY;
      pr.rangeLeft -= Math.hypot(pr.vx * moveDt, pr.vy * moveDt);

      // Deterministic RNG for acidTrail (Agent 10 fix!)
      if (pr.fromPlayer && (p.synergy.acidTrail || p.transformations.includes('cronenberg')) && pr.age > 0.08 && this.rng.chance(0.08)) {
        if (this.puddles.length < 22) {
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
      }

      if (pr.rangeLeft <= 0) {
        this.onProjectileExpire(pr);
        removeProjectile(pr);
        continue;
      }

      // Tile collision (walls, rocks, destructible barrels/crates/slime_piles)
      const tile = this.tileAtWorld(pr.x, pr.y);
      const hitsRock = !pr.spectral && (tile === 'rock' || tile === 'tinted_rock');
      const hitsProp = tile === 'barrel' || tile === 'crate' || tile === 'slime_pile';

      if (hitsProp && pr.fromPlayer) {
        const bc = Math.floor(pr.x / TILE_SIZE);
        const br = Math.floor(pr.y / TILE_SIZE);
        const barrelCenterX = bc * TILE_SIZE + TILE_SIZE * 0.5;
        const barrelCenterY = br * TILE_SIZE + TILE_SIZE * 0.5;
        const skipCloseBarrel =
          tile === 'barrel' &&
          Boolean(pr.piercing) &&
          Boolean(pr.hitIds && pr.hitIds.length > 0) &&
          Math.hypot(barrelCenterX - p.x, barrelCenterY - p.y) <= 76;
        if (!skipCloseBarrel) {
          const pk = `${bc},${br}`;
          if (!pr.hitBarrels?.includes(pk)) {
            pr.hitBarrels?.push(pk);
            this.hitDestructibleAtWorld(pr.x, pr.y, pr.damage);
          }
        }
      }

      const stopOnProp = hitsProp && !pr.isRing && !pr.piercing && !pr.spectral;
      if (tile === 'wall' || hitsRock || stopOnProp) {
        if (pr.bouncesLeft && pr.bouncesLeft > 0 && !stopOnProp) {
          pr.bouncesLeft--;
          const prevTileX = this.tileAtWorld(pr.x - stepX, pr.y);
          const solidPrevX = prevTileX === 'wall' || (!pr.spectral && (prevTileX === 'rock' || prevTileX === 'tinted_rock'));
          if (solidPrevX) {
            pr.vy = -pr.vy;
            pr.y -= stepY * 1.5;
          } else {
            pr.vx = -pr.vx;
            pr.x -= stepX * 1.5;
          }
          this.spawnBurst(pr.x, pr.y, pr.color, 3, 55, 'spark');
          continue;
        } else {
          // Cursed Rust Borrow-Checker: true primary wall miss (never hit any enemy) drains ADHS!
          if (pr.fromPlayer && !pr.isSubShot && p.synergy.rustBorrow && tile === 'wall' && (!pr.hitIds || pr.hitIds.length === 0)) {
            p.hypeMeter = Math.max(0, p.hypeMeter - 8);
            this.hypeDrainFlashTimer = 0.45;
            if (this.rustBorrowWarnTimer <= 0) {
              this.rustBorrowWarnTimer = 0.8;
              this.addFloatingText(
                Math.max(TILE_SIZE + 34, Math.min(ROOM_WIDTH - TILE_SIZE - 34, pr.x)),
                Math.max(TILE_SIZE + 18, Math.min(ROOM_HEIGHT - TILE_SIZE - 18, pr.y - 12)),
                'LIFETIME ERROR!',
                '#ff7e29',
                0.95
              );
            }
          }
          this.onProjectileExpire(pr);
          removeProjectile(pr);
          continue;
        }
      }

      // Entity collisions
      if (pr.fromPlayer) {
        let consumed = false;
        let blockedByShield = false;

        for (const e of [...this.room.enemies]) {
          if (e.burrowed || e.dyingFuse || e.spawnGrace > 0 || e.z > 24) continue;
          if (pr.isRing && pr.hitCooldowns && pr.hitCooldowns[e.id] > 0) continue;
          if (!pr.isRing && pr.hitIds && pr.hitIds.includes(e.id)) continue;

          if (Math.hypot(e.x - pr.x, e.y - pr.y) < e.radius + pr.radius) {
            // Shield Guard & Boss Hydra directional shield check using FLIGHT DIRECTION (fixes 180° tunneling bug!)
            let blocked = false;
            if ((e.kind === 'shield_guard' || e.kind === 'boss_hydra') && e.shieldAngle !== undefined && !pr.piercing && (e.shieldOpenTimer ?? 0) <= 0) {
              const incoming = Math.atan2(-pr.vy, -pr.vx);
              if (Math.abs(this.angleDiff(incoming, e.shieldAngle)) < 0.85) blocked = true;
            }

            if (blocked) {
              e.shieldBlockHits = (e.shieldBlockHits ?? 0) + 1;
              if (e.shieldBlockHits >= 5) {
                e.shieldBlockHits = 0;
                e.shieldOpenTimer = 2.4;
                e.stunTimer = 0.8;
                this.addFloatingText(e.x, e.y - 18, 'SCHILD-BRUCH!', '#ffe052', 1.0);
                this.audio.playShieldBreak();
              } else {
                this.addFloatingText(e.x, e.y - 16, 'BLOCK!', '#3ad7f2', 0.85);
                this.audio.playRicochet();
              }
              this.spawnBurst(pr.x, pr.y, '#3ad7f2', 6, 95, 'spark');
              blockedByShield = true;
              consumed = true;
              break;
            }

            const len = Math.hypot(pr.vx, pr.vy) || 1;
            const kb = pr.knockback + pr.radius * 5;
            this.applyPlayerHitToEnemy(
              e,
              pr.damage,
              (pr.vx / len) * kb,
              (pr.vy / len) * kb,
              Boolean(pr.isCrit),
              Boolean(pr.isFreeze),
              Boolean(pr.split)
            );
            // Directional impact splash droplets!
            this.spawnDirectionalBurst(e.x, e.y, Math.atan2(pr.vy, pr.vx), ENEMY_DEFS[e.kind].primaryColor, 4, 110);

            if (pr.isRing && pr.hitCooldowns) {
              pr.hitCooldowns[e.id] = 0.21;
              if (!pr.hitIds) pr.hitIds = [];
              if (!pr.hitIds.includes(e.id)) pr.hitIds.push(e.id);
            } else if (pr.piercing) {
              if (!pr.hitIds) pr.hitIds = [];
              pr.hitIds.push(e.id);
            } else {
              consumed = true;
              break;
            }
          }
        }

        // Kick own bombs slightly when shot
        for (const b of this.bombs) {
          if (Math.hypot(b.x - pr.x, b.y - pr.y) < 15) {
            b.vx += pr.vx * 0.35;
            b.vy += pr.vy * 0.35;
          }
        }

        if (consumed) {
          if (!blockedByShield) this.onProjectileExpire(pr);
          removeProjectile(pr);
        }
      } else {
        if (p.invulnTimer <= 0 && Math.hypot(p.x - pr.x, p.y - pr.y) < p.radius + pr.radius - 1) {
          this.damagePlayer(pr.damage, pr.visualStyle === 'poop' ? 'Dampfender Kack-Treffer' : 'Feindliches Projektil');
          this.spawnBurst(pr.x, pr.y, pr.color, 6, 80, 'spark');
          if (pr.visualStyle === 'poop') this.audio.playPoopSplat();
          removeProjectile(pr);
          if (!this.running || this.dyingPlayerTimer > 0) return;
        }
      }
    }
  }

  private onProjectileExpire(pr: ProjectileEntity): void {
    this.spawnBurst(pr.x, pr.y, pr.color, 5, 65, 'droplet');
    if (pr.visualStyle === 'poop') {
      this.addDecal(pr.x, pr.y, 16, '#6e3f1c', 'splat', 0.48);
      this.spawnBurst(pr.x, pr.y, '#8c5327', 10, 105, 'droplet');
      this.audio.playPoopSplat();
      if (this.puddles.length < 24) {
        this.puddles.push({
          x: pr.x,
          y: pr.y,
          radius: pr.fromPlayer ? 22 : 18,
          ttl: 3.2,
          maxTtl: 3.2,
          fromPlayer: pr.fromPlayer,
          color: '#8c5327',
          dps: pr.fromPlayer ? Math.max(6, this.effectiveDamage() * 1.4) : 1,
        });
      }
      if (pr.fromPlayer) {
        for (let k = 0; k < 2 && this.minions.length < 10; k++) {
          this.minions.push({
            id: allocEntityId(),
            kind: 'spider',
            x: pr.x + (k === 0 ? -10 : 10),
            y: pr.y,
            vx: 0,
            vy: 0,
            hp: 8,
            ttl: 11,
            color: '#c78c44',
          });
        }
      }
    }
    if (pr.fromPlayer) {
      if (pr.visualStyle !== 'poop') {
        this.addDecal(pr.x, pr.y, Math.min(10, pr.radius * 0.9), pr.color, 'splat', 0.2);
      }
      if (pr.visualStyle === 'vomit' && this.puddles.length < 24) {
        this.puddles.push({
          x: pr.x,
          y: pr.y,
          radius: 17,
          ttl: 2.6,
          maxTtl: 2.6,
          fromPlayer: true,
          color: '#9aff2e',
          dps: Math.max(5.5, this.effectiveDamage() * 1.4),
        });
      }
      if (pr.explosive && !pr.piercing) {
        this.detonateExplosion(pr.x, pr.y, 44, pr.damage * 0.85, true, false);
      }
    }
  }

  private triggerChainLightning(source: EnemyEntity, dmg: number): void {
    let best: EnemyEntity | null = null;
    let bestD = 130;
    for (const other of this.room.enemies) {
      if (other.id === source.id || other.burrowed || other.dyingFuse || other.spawnGrace > 0) continue;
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

  private damageEnemy(e: EnemyEntity, rawDmg: number, kbX: number, kbY: number, isCrit: boolean): void {
    const idx = this.room.enemies.findIndex((x) => x.id === e.id);
    if (idx < 0 || e.spawnGrace > 0) return;

    // Cyan Champion absorbs first 3 hits with Plasma Shield!
    if (e.shieldHits && e.shieldHits > 0) {
      e.shieldHits--;
      e.hitFlash = 0.12;
      this.spawnBurst(e.x, e.y, '#3ad7f2', 7, 100, 'shard');
      this.addFloatingText(e.x, e.y - 16, 'SCHILD!', '#3ad7f2', 0.88);
      if (e.shieldHits === 0) this.audio.playShieldBreak();
      else this.audio.playRicochet();
      return;
    }

    const def = ENEMY_DEFS[e.kind];
    // v5.2 Anti-Instamelt Armor:
    // - Bosses get strong Soft-Boss-Armor (floor 0.18x) + Phase-Gate Clamping at 66%/33% so OP combos NEVER skip boss phases!
    // - Champions & Heavy Brutes get lighter Elite Armor (floor 0.36x) so point-blank shotgun bursts don't 1-frame delete them!
    let dmg = rawDmg;
    const isHeavyElite =
      Boolean(e.champion) ||
      e.kind === 'poop_golem' ||
      e.kind === 'puke_hydra' ||
      e.kind === 'shield_guard' ||
      e.kind === 'shredder_bot' ||
      e.kind === 'clone_vex' ||
      e.kind === 'lsd_eyeball' ||
      e.kind === 'sarcasm_bot';
    if (def.isBoss && e.maxHp > 0) {
      const rec = e.recentDamage ?? 0;
      const armorMult = Math.max(0.18, 1 / (1 + rec / (e.maxHp * 0.14)));
      dmg *= armorMult;
      e.recentDamage = rec + dmg;
    } else if (isHeavyElite && e.maxHp > 0) {
      const rec = e.recentDamage ?? 0;
      const armorMult = Math.max(0.36, 1 / (1 + rec / (e.maxHp * 0.35)));
      dmg *= armorMult;
      e.recentDamage = rec + dmg;
    }

    if ((e.phaseInvulnTimer ?? 0) > 0) {
      e.hitFlash = 0.08;
      return;
    }

    const prevHp = e.hp;
    e.hp -= dmg;
    // Unbreakable Boss Phase-Gate Clamping: clamp ANY hit crossing/at gate and trigger phase transition immediately!
    if (def.isBoss && e.kind !== 'boss_glibber' && e.kind !== 'boss_glibber_half' && e.maxHp > 0) {
      const p2Gate = e.maxHp * 0.65;
      const p3Gate = e.maxHp * 0.32;
      if (e.phase === 1 && e.hp <= p2Gate) {
        e.hp = p2Gate;
        this.checkBossPhaseTransition(e);
      } else if (e.phase === 2 && e.hp <= p3Gate) {
        e.hp = p3Gate;
        this.checkBossPhaseTransition(e);
      }
    }
    if (def.isBoss && e.maxHp > 0 && dmg > 0) {
      const prevChunk = Math.floor(((e.maxHp - Math.max(0, prevHp)) / e.maxHp) * 10);
      const nextChunk = Math.floor(((e.maxHp - Math.max(0, e.hp)) / e.maxHp) * 10);
      if (nextChunk > prevChunk) {
        this.addHype((nextChunk - prevChunk) * 6);
      }
    }
    e.hitFlash = 0.11;
    e.hitSquash = 1;

    // Gold Smuggler Champion drops coins on hit (throttled & capped so 60Hz acid puddles can't print 500 coins!)
    if (e.champion === 'gold') {
      if (e.goldDropsLeft === undefined) e.goldDropsLeft = 4;
      if (e.goldDropsLeft > 0 && (e.goldDropCooldown ?? 0) <= 0 && dmg >= 0.8 && this.rng.chance(0.35)) {
        e.goldDropsLeft--;
        e.goldDropCooldown = 0.28;
        const safeCoin = this.findSafeFloorPos(e.x, e.y, 10, false);
        this.room.pickups.push({
          id: allocEntityId(),
          kind: 'coin',
          x: safeCoin.x,
          y: safeCoin.y,
          vx: this.rng.float(-65, 65),
          vy: this.rng.float(-65, 65),
          bobPhase: 0,
        });
      }
    }

    // Violet Warp Champion teleports briefly when hurt!
    if (e.champion === 'violet' && e.hp > 0 && this.rng.chance(0.18)) {
      const safe = this.findSafeFloorPos(this.rng.float(80, ROOM_WIDTH - 80), this.rng.float(80, ROOM_HEIGHT - 80), e.radius, Boolean(def.flying));
      this.wallPortals.push({ x: e.x, y: e.y, ttl: 0.35, maxTtl: 0.35, color: '#c46bff' });
      e.x = safe.x;
      e.y = safe.y;
      this.wallPortals.push({ x: e.x, y: e.y, ttl: 0.35, maxTtl: 0.35, color: '#c46bff' });
    }

    // Dedicated Knockback vector (Agent 8 Fix)!
    const kbResist = def.isBoss ? 0.16 : 1;
    const lowGravKb = this.room.mutator === 'low_grav' ? 1.6 : 1;
    e.kbVx += kbX * kbResist * lowGravKb;
    e.kbVy += kbY * kbResist * lowGravKb;

    if (isCrit) {
      this.addFloatingText(e.x, e.y - 16, `KRIT! ${Math.round(dmg)}`, '#3ad7f2', 1.15);
    } else if (dmg >= 3.5) {
      this.addFloatingText(e.x + this.rng.float(-8, 8), e.y - 12, `${Math.round(dmg)}`, '#fff7d1', 0.85);
    }

    // Boss 1 Split check BEFORE death check so overkill NEVER bypasses Phase 2 (Agent 10 fix)!
    if (e.kind === 'boss_glibber' && e.hp <= e.maxHp * 0.5) {
      this.room.enemies.splice(idx, 1);
      if (this.manualFocusId === e.id) this.manualFocusId = null;
      this.spawnBurst(e.x, e.y, '#46e83a', 28, 180, 'droplet');
      this.addDecal(e.x, e.y, 34, '#46e83a', 'splat', 0.45);
      this.addFloatingText(e.x, e.y - 28, 'ZELLTEILUNG!!', '#d2ff4d', 1.38);
      this.particles.push({ x: e.x, y: e.y, vx: 0, vy: 0, size: 18, color: '#9aff4d', shape: 'ring', ttl: 0.38, maxTtl: 0.38 });
      this.zoomPunch = 0.05;
      this.triggerShake(0.42, 9);
      this.audio.playBossPhaseRoar();
      this.audio.playBurp();
      const splitTier = this.getStepScale().tier;
      for (let i = 0; i < 10; i++) {
        this.spawnEnemyBullet(e.x, e.y, (i * Math.PI * 2) / 10, 140, 6, '#9aff4d', { damage: splitTier === 1 ? 1 : 2 });
      }
      const s1 = this.findSafeFloorPos(e.x - 28, e.y, 19, false);
      const s2 = this.findSafeFloorPos(e.x + 28, e.y, 19, false);
      // Exact 25% + 25% = 50% remaining Boss HP so the Boss HP bar NEVER jumps upward on split!
      const halfHp = Math.max(60, Math.round(e.maxHp * 0.25));
      const h1 = spawnEnemyEntity('boss_glibber_half', s1.x, s1.y, this.floor.loopCount, this.rng, this.difficulty, undefined, 0.45, 1);
      const h2 = spawnEnemyEntity('boss_glibber_half', s2.x, s2.y, this.floor.loopCount, this.rng, this.difficulty, undefined, 0.45, 1);
      h1.maxHp = halfHp;
      h1.hp = halfHp;
      h2.maxHp = halfHp;
      h2.hp = halfHp;
      h1.phase = 2;
      h2.phase = 2;
      this.room.enemies.push(h1, h2);
      this.syncRoomMusic();
      return;
    }

    if (e.hp > 0) {
      this.audio.playEnemyHit();
      return;
    }

    // Fair boom_blob enters 0.65s glowing fuse state before detonating (Agent 7)!
    if (e.kind === 'boom_blob' && e.dyingFuse === undefined) {
      e.hp = 1;
      e.dyingFuse = 0.65;
      if (this.manualFocusId === e.id) this.manualFocusId = null;
      this.addFloatingText(e.x, e.y - 16, 'ZISCH!!', '#ffe052', 1.0);
      this.audio.playFuseTick(true);
      return;
    }

    // Enemy died!
    this.room.enemies.splice(idx, 1);
    if (this.manualFocusId === e.id) this.manualFocusId = null;
    this.kills++;
    this.meta.totalKills++;
    if (this.meta.totalKills >= 50) this.grantAchievement('ach_kills_50');

    // Feed ADHS-Overdrive Hype Meter!
    this.addHype(e.champion ? 36 : def.isBoss ? 60 : 24);

    // Kill Combo Momentum & ADHS Multi-Kill Callouts!
    this.comboCount++;
    this.comboTimer = 2.7;
    if (this.comboCount >= 2) this.audio.playComboChime(this.comboCount);
    if (this.comboCount === 3) this.addFloatingText(this.player.x, this.player.y - 28, '3× RAMPAGE!', '#ff7e29', 1.22);
    else if (this.comboCount === 5) this.addFloatingText(this.player.x, this.player.y - 30, '5× ADHS-KICK!', '#ff47d1', 1.32);
    else if (this.comboCount === 8) this.addFloatingText(this.player.x, this.player.y - 32, '8× REALITÄTS-BRUCH!', '#ffe03d', 1.44);

    // Comic Sound-Word Popups (BÄM! ZAP! SPLORTCH! WUBBA!)
    if (!def.isBoss && (isCrit || e.champion || this.player.overdriveTimer > 0 || this.rng.chance(0.46))) {
      const onomaColor =
        this.player.spaceTripTimer > 0
          ? '#3ad7f2'
          : this.player.overdriveTimer > 0
            ? '#ff47d1'
            : e.champion
              ? '#ffe03d'
              : isCrit
                ? '#3ad7f2'
                : '#d2ff4d';
      this.addFloatingText(e.x + this.rng.float(-10, 10), e.y - 20, pickRandom(COMIC_ONOMA), onomaColor, e.champion ? 1.32 : 1.2);
    }

    const scoreMult =
      (this.difficulty === 'chaos' ? 1.5 : 1) *
      (this.player.spaceTripTimer > 0 ? 2 : this.player.overdriveTimer > 0 ? 1.5 : 1) *
      (this.room.mutator === 'hyper_speed' ? 1.35 : 1);
    if (!def.isBoss) {
      this.score += Math.round(35 * this.floor.dimension * scoreMult);
    }
    this.checkRivalBeaten();

    // Persistent directional splat decal!
    this.addDecal(e.x, e.y, def.isBoss ? 34 : Math.max(13, e.radius * 1.15), def.primaryColor, 'splat', 0.42);

    // v5.0 Shroom Spores Synergy: killing an enemy bursts 5 glowing toxic spore shots + acid puddle!
    if (this.player.synergy.shroomSpores) {
      const p = this.player;
      const sporeCols = ['#9aff4d', '#c46bff', '#3ad7f2', '#ffe03d', '#ff47d1'];
      for (let k = 0; k < 5; k++) {
        const sa = (k * Math.PI * 2) / 5 + this.rng.float(-0.2, 0.2);
        this.projectiles.push({
          id: allocEntityId(),
          fromPlayer: true,
          x: e.x + Math.cos(sa) * 8,
          y: e.y + Math.sin(sa) * 8,
          z: 10,
          vz: 22,
          vx: Math.cos(sa) * 265,
          vy: Math.sin(sa) * 265,
          radius: 5.5,
          damage: this.effectiveDamage() * 0.72,
          knockback: p.knockback * 0.65,
          rangeLeft: 175,
          initialRange: 175,
          color: sporeCols[k % sporeCols.length],
          coreColor: '#ffffff',
          visualStyle: 'lsd_orb',
          homing: true,
          poison: true,
          isSubShot: true,
          hitIds: [],
          hitBarrels: [],
          age: 0,
        });
      }
      if (this.puddles.length < 24) {
        this.puddles.push({
          x: e.x,
          y: e.y,
          radius: 24,
          ttl: 3.4,
          maxTtl: 3.4,
          fromPlayer: true,
          color: '#9aff4d',
          dps: Math.max(6, this.effectiveDamage() * 1.5),
        });
      }
      this.spawnBurst(e.x, e.y, '#9aff4d', 12, 130, 'droplet');
    }

    // Vampire heal (works for Drone 09 too: +½ shield every 10 kills, matching item tooltip!)
    if (this.player.synergy.vampire) {
      this.player.killsForVamp++;
      if (this.player.killsForVamp >= 10) {
        this.player.killsForVamp = 0;
        if (this.player.onlyShieldHearts) {
          const cap = this.maxShieldHearts();
          if (this.player.shieldHearts < cap) {
            this.player.shieldHearts = Math.min(cap, this.player.shieldHearts + 1);
            this.addFloatingText(this.player.x, this.player.y - 18, '+½ SCHILD', '#3ad7f2', 1.0);
          }
        } else if (this.player.redHearts < this.player.maxRedHearts) {
          this.player.redHearts = Math.min(this.player.maxRedHearts, this.player.redHearts + 1);
          this.addFloatingText(this.player.x, this.player.y - 18, '+½ ❤', '#ef3f51', 1.0);
        }
      }
    }

    // Last boss in room triggers Elden-Ring Victory Banner + Multi-Stage Dramatic Boss Death Sequence!
    const remainingBosses = this.room.enemies.filter((x) => ENEMY_DEFS[x.kind].isBoss);
    if (def.isBoss && remainingBosses.length === 0) {
      // Clear all enemy projectiles AND vaporize surviving summoned boss minions so room ALWAYS clears!
      this.projectiles = this.projectiles.filter((pr) => pr.fromPlayer);
      for (const minion of this.room.enemies) {
        this.spawnBurst(minion.x, minion.y, ENEMY_DEFS[minion.kind].primaryColor, 14, 150, 'spark');
        this.addDecal(minion.x, minion.y, 14, ENEMY_DEFS[minion.kind].primaryColor, 'splat', 0.35);
      }
      this.room.enemies = [];
      // Clean transient boss visuals (no invisible burrowed dyingBoss or frozen danger telegraphs!)
      e.burrowed = false;
      e.telegraphTimer = 0;
      e.slamSweepTimer = 0;
      e.praiseBeamTimer = 0;
      e.praiseSpots = undefined;
      e.z = 0;
      e.vz = 0;

      const isAndre = e.kind === 'boss_andre';
      const isArmin = e.kind === 'boss_armin';
      this.eldenBannerKind = isAndre ? 'andre_win' : 'boss_win';
      this.eldenBannerText = isAndre
        ? 'PEPTID-GOTT ANDRE GESTÜRZT!'
        : isArmin
          ? 'ARMIN ERLEUCHTET! ☮'
          : 'GROSSER GEGNER ERLEGT';
      this.eldenBannerSub =
        def.title ?? (e.kind === 'boss_glibber_half' ? ENEMY_DEFS.boss_glibber.title : undefined) ?? def.name;
      this.eldenBannerTimer = 2.8;
      this.zoomPunch = 0.06;
      this.score += Math.round((isAndre ? 1500 : 600 * this.floor.dimension) * scoreMult);
      this.checkRivalBeaten();
      this.dyingBoss = { entity: e, timer: isAndre ? 2.0 : isArmin ? 1.55 : 1.35, nextPop: isAndre ? 0.08 : 0.05 };
      if (isAndre) {
        this.addSpeechBubble(e.x, e.y - 46, 'NEIIIIN!! MEINE GAINS UND MEIN [ZENSIERT]!!', false, 'andre');
        this.audio.playAndreRoar();
      } else if (isArmin) {
        this.addSpeechBubble(e.x, e.y - 40, pickRandom(ARMIN_DEATH_QUOTES), false, 'armin');
        this.audio.playPraiseChoir();
      }
      this.audio.setMusicContext('off');
      this.handlePossibleUnlocks();
      return;
    }

    this.hitStopTimer = def.isBoss ? 0.08 : e.champion ? 0.052 : 0.032;
    this.triggerShake(def.isBoss ? 0.32 : e.champion ? 0.16 : 0.11, def.isBoss ? 7.5 : e.champion ? 4.8 : 3.4);
    this.spawnBurst(e.x, e.y, def.primaryColor, def.isBoss ? 28 : 15, def.isBoss ? 185 : 140, 'droplet');
    this.spawnBurst(e.x, e.y, this.player.overdriveTimer > 0 ? '#ff47d1' : '#ffe03d', e.champion ? 10 : 5, 130, 'spark');
    if (this.room.mutator === 'puke_monsoon') {
      this.spawnBurst(e.x, e.y, '#9aff4d', 8, 120, 'droplet');
    }
    this.audio.playEnemyDie();

    // Special enemy deaths
    if (e.kind === 'lab_slime' || e.champion === 'green') {
      const s1 = this.findSafeFloorPos(e.x - 12, e.y, 9, false);
      const s2 = this.findSafeFloorPos(e.x + 12, e.y, 9, false);
      this.room.enemies.push(
        spawnEnemyEntity('mini_slime', s1.x, s1.y, this.floor.loopCount, this.rng, this.difficulty, undefined, 0.25),
        spawnEnemyEntity('mini_slime', s2.x, s2.y, this.floor.loopCount, this.rng, this.difficulty, undefined, 0.25)
      );
    } else if (e.kind === 'spore_puff') {
      for (let k = 0; k < 10; k++) {
        this.spawnEnemyBullet(e.x, e.y, (k * Math.PI * 2) / 10, 146, 5.5, '#ff6378');
      }
    } else if (e.kind === 'poop_golem') {
      this.addDecal(e.x, e.y, 34, '#6e3f1c', 'splat', 0.55);
      this.puddles.push({
        x: e.x,
        y: e.y,
        radius: 30,
        ttl: 4.2,
        maxTtl: 4.2,
        fromPlayer: false,
        color: '#8c5327',
        dps: 1,
      });
      const poopDeathDmg = this.getStepScale().tier === 1 ? 1 : 2;
      for (let k = 0; k < 6; k++) {
        this.spawnEnemyBullet(e.x, e.y, (k * Math.PI * 2) / 6 + 0.2, 148, 7, '#8c5327', {
          visualStyle: 'poop',
          coreColor: '#ffe03d',
          bouncesLeft: 1,
          damage: poopDeathDmg,
        });
      }
      this.addFloatingText(e.x, e.y - 22, 'PFUI!!', '#c78c44', 1.35);
      this.audio.playPoopSplat();
    }

    // v5.1 Step-by-step Champion & Enemy Drops (forgiving hearts in Dim 1 -> Souls-scarce in Dim 3!)
    const safeDrop = this.findSafeFloorPos(e.x, e.y, 10, false);
    const stepTier = this.getStepScale().tier;
    if (e.champion) {
      const champDropMap: Record<NonNullable<EnemyEntity['champion']>, PickupEntity['kind']> = {
        red: stepTier === 1 ? 'heart_full' : this.rng.chance(0.55) ? 'heart_half' : 'coin_5',
        cyan: 'shield_heart',
        green: this.rng.chance(0.5) ? 'bomb' : 'chip',
        gold: 'coin_5',
        violet: 'key',
        shadow: 'battery',
      };
      const dk = champDropMap[e.champion];
      this.room.pickups.push({
        id: allocEntityId(),
        kind: dk,
        x: safeDrop.x,
        y: safeDrop.y,
        vx: this.rng.float(-35, 35),
        vy: this.rng.float(-35, 35),
        chipId: dk === 'chip' ? this.rng.pick(CHIPS).id : undefined,
        bobPhase: 0,
      });
    } else if (!def.isBoss && this.rng.chance((stepTier === 1 ? 0.24 : 0.18) + this.effectiveLuck() * 0.03)) {
      const r = this.rng.next();
      const heartCut = stepTier === 1 ? 0.8 : stepTier === 2 ? 0.74 : 0.7;
      const kind: PickupEntity['kind'] =
        r < 0.48 ? 'coin' : r < 0.56 ? 'coin_5' : r < heartCut ? 'heart_half' : r < 0.88 ? 'bomb' : 'key';
      this.room.pickups.push({
        id: allocEntityId(),
        kind,
        x: safeDrop.x,
        y: safeDrop.y,
        vx: this.rng.float(-35, 35),
        vy: this.rng.float(-35, 35),
        bobPhase: this.rng.float(0, 6),
      });
    }

    this.handlePossibleUnlocks();
  }

  private damagePlayer(halfHearts: number, sourceName = 'Dimensions-Anomalie'): void {
    const p = this.player;
    if (p.invulnTimer > 0 || this.dyingPlayerTimer > 0) return;
    const step = this.getStepScale();

    // Allianz Quantum Mantle (Holy Mantle): absorbs first hit per room FREE!
    if (p.holyMantleReady) {
      p.holyMantleReady = false;
      p.invulnTimer = Math.max(0.65, step.invuln * 0.9);
      this.edgeFlashColor = '#fff199';
      this.edgeFlashTimer = 0.25;
      this.spawnBurst(p.x, p.y, '#fff199', 14, 130, 'shard');
      this.addFloatingText(p.x, p.y - 20, 'MANTEL-SCHUTZ!', '#fff199', 1.05);
      this.audio.playShieldBreak();
      this.callbacks.onStateDirty();
      return;
    }

    p.invulnTimer = step.invuln;
    p.squashX = 1.25;
    p.squashY = 0.78;
    // Taking a hit drains ADHS / Space-Trip momentum!
    const hadHype = p.spaceTripTimer > 0 || p.overdriveTimer > 0 || p.hypeMeter > 0;
    if (p.spaceTripTimer > 0) {
      p.spaceTripTimer = Math.max(0, p.spaceTripTimer - 0.8);
      if (p.spaceTripTimer <= 0) this.syncRoomMusic();
    }
    if (p.overdriveTimer > 0) {
      p.overdriveTimer = Math.max(0, p.overdriveTimer - 1.0);
      p.hypeMeter =
        p.spaceTripTimer > 0
          ? Math.min(100, (p.spaceTripTimer / 7.5) * 100)
          : Math.min(100, (p.overdriveTimer / 6.5) * 100);
    } else {
      p.hypeMeter = Math.max(0, p.hypeMeter - 15);
    }
    if (hadHype) {
      this.hypeDrainFlashTimer = 0.45;
    }
    this.tookDamageInBossRoom = true;
    this.killerName = sourceName;
    if (p.synergy.blinkSlime) p.hitSpeedBoost = 1.6;

    // Cursed Greed Crown: scatter up to 5 coins onto safe floor tiles when hit!
    if (p.synergy.greedCrown && p.coins > 0) {
      const lost = Math.min(5, p.coins);
      p.coins -= lost;
      for (let k = 0; k < lost; k++) {
        const ca = (k * Math.PI * 2) / Math.max(1, lost) + this.rng.float(-0.3, 0.3);
        const safeCoin = this.findSafeFloorPos(p.x + Math.cos(ca) * 14, p.y + Math.sin(ca) * 14, 10, false);
        this.room.pickups.push({
          id: allocEntityId(),
          kind: 'coin',
          x: safeCoin.x,
          y: safeCoin.y,
          vx: Math.cos(ca) * 95,
          vy: Math.sin(ca) * 95,
          pickupDelay: 0.75,
          bobPhase: k,
        });
      }
      this.callbacks.onHudPulse('coin');
      this.addFloatingText(p.x, p.y - 34, `-${lost}◉ KRONEN-SCHULDEN!`, '#f4cc3e', 1.05);
    }

    // Swallowed Coin Trinket drops 1-2 Smeckles when hit!
    if (p.trinketId === 'tr_swallowed_coin') {
      const cnt = this.rng.chance(0.45) ? 2 : 1;
      for (let k = 0; k < cnt; k++) {
        this.room.pickups.push({
          id: allocEntityId(),
          kind: 'coin',
          x: p.x,
          y: p.y,
          vx: this.rng.float(-70, 70),
          vy: this.rng.float(-70, 70),
          bobPhase: k,
        });
      }
    }

    let rem = halfHearts;
    let shieldBroken = false;
    if (p.shieldHearts > 0) {
      const absorbed = Math.min(p.shieldHearts, rem);
      p.shieldHearts -= absorbed;
      rem -= absorbed;
      shieldBroken = absorbed > 0;
    }
    if (rem > 0) {
      p.redHearts = Math.max(0, p.redHearts - rem);
      this.floor.tookRedDamageOnFloor = true;
    }

    this.triggerShake(0.24, 7);
    this.hitStopTimer = 0.048;
    this.edgeFlashColor = shieldBroken && rem === 0 ? '#3ad7f2' : '#ef3f51';
    this.edgeFlashTimer = 0.28;
    this.spawnBurst(p.x, p.y, this.edgeFlashColor, 14, 130, shieldBroken && rem === 0 ? 'shard' : 'droplet');
    this.addFloatingText(p.x, p.y - 18, shieldBroken && rem === 0 ? 'SCHILD!' : 'AUTSCH!', this.edgeFlashColor, 1.1);

    if (shieldBroken && rem === 0) this.audio.playShieldBreak();
    else this.audio.playPlayerHit();

    if (p.synergy.thorns) {
      for (const e of [...this.room.enemies]) {
        if (!e.burrowed && e.spawnGrace <= 0 && Math.hypot(e.x - p.x, e.y - p.y) < 110) {
          this.damageEnemy(e, 16 + this.effectiveDamage() * 2, (e.x - p.x) * 3, (e.y - p.y) * 3, false);
        }
      }
      this.spawnBurst(p.x, p.y, '#b7ff4a', 14, 150, 'spark');
    }

    this.callbacks.onHudPulse('hit');
    this.callbacks.onStateDirty();

    if (p.redHearts + p.shieldHearts <= 0) {
      // Dramatic Elden-Ring Death Banner & Slow-Mo before showing Death Dossier!
      this.eldenBannerKind = 'death';
      this.eldenBannerText = 'DU BIST VERGLITCHT';
      this.eldenBannerSub = 'ERLEGT VON: ' + sourceName.toUpperCase();
      this.eldenBannerTimer = 2.2;
      this.dyingPlayerTimer = 1.45;
      clearRunSnapshot();
      this.audio.setMusicContext('off');
      this.audio.playEldenDeath();
      this.spawnBurst(p.x, p.y, '#ef3f51', 24, 160, 'droplet');
      this.spawnBurst(p.x, p.y, '#46e83a', 26, 150, 'shard');
    }
  }

  private updateBombs(dt: number): void {
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      const prevBucket = Math.floor(b.fuse * 4);
      b.fuse -= dt;
      if (Math.floor(b.fuse * 4) < prevBucket && b.fuse > 0) {
        this.audio.playFuseTick(b.fuse < 0.55);
      }

      // Homing bomb creeps smoothly toward nearest enemy!
      if (b.homing && b.fromPlayer) {
        const t = this.findNearestEnemy(b.x, b.y);
        if (t) {
          const ang = Math.atan2(t.y - b.y, t.x - b.x);
          b.vx += Math.cos(ang) * 180 * dt;
          b.vy += Math.sin(ang) * 180 * dt;
        }
      }

      const moved = this.slideCircle(b.x, b.y, 10, b.vx * dt, b.vy * dt, false);
      b.x = moved.x;
      b.y = moved.y;
      b.vx *= Math.pow(0.05, dt);
      b.vy *= Math.pow(0.05, dt);

      if (b.fuse <= 0) {
        this.bombs.splice(i, 1);
        this.detonateExplosion(b.x, b.y, b.radius, b.damage, b.fromPlayer, true, b);
      }
    }
  }

  private detonateExplosion(
    x: number,
    y: number,
    radius: number,
    damage: number,
    fromPlayer: boolean,
    canHurtPlayer: boolean,
    bombMeta?: BombEntity,
    chainDepth = 0
  ): void {
    this.triggerShake(0.28, 8);
    this.addDecal(x, y, Math.min(36, radius * 0.52), '#141718', 'scorch', 0.55);
    this.spawnBurst(x, y, '#ff7e29', 20, 175, 'shard');
    this.spawnBurst(x, y, '#ffe052', 10, 115, 'spark');
    this.particles.push({ x, y, vx: 0, vy: 0, size: radius * 0.35, color: '#ffe052', shape: 'ring', ttl: 0.24, maxTtl: 0.24 });
    this.addFloatingText(x, y - 14, 'BUMM!', '#ffe052', 1.25);
    this.audio.playExplosion();

    // Bomb Synergies (Agent 6)!
    if (bombMeta?.poison) {
      this.puddles.push({ x, y, radius: 42, ttl: 5.5, maxTtl: 5.5, fromPlayer: true, color: '#88f026', dps: 10 });
    }
    if (bombMeta?.chainLightning) {
      const near = this.room.enemies.filter((e) => !e.burrowed && e.spawnGrace <= 0 && Math.hypot(e.x - x, e.y - y) < 170).slice(0, 3);
      for (const ne of near) {
        this.beams.push({ x1: x, y1: y, x2: ne.x, y2: ne.y, color: '#3ad7f2', width: 6, ttl: 0.18, maxTtl: 0.18, fromPlayer: true });
        this.damageEnemy(ne, 18, 0, 0, false);
      }
    }
    if (bombMeta?.split && chainDepth === 0) {
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI * 2) / 3 + this.rng.float(0, 0.4);
        this.bombs.push({
          id: allocEntityId(),
          x: x + Math.cos(a) * 14,
          y: y + Math.sin(a) * 14,
          vx: Math.cos(a) * 160,
          vy: Math.sin(a) * 160,
          fuse: 0.55,
          maxFuse: 0.55,
          radius: 42,
          damage: damage * 0.45,
          fromPlayer: true,
        });
      }
    }

    // Damage enemies in blast
    for (const e of [...this.room.enemies]) {
      if (e.burrowed || e.spawnGrace > 0) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < radius + e.radius) {
        const ang = Math.atan2(e.y - y, e.x - x);
        this.damageEnemy(e, damage, Math.cos(ang) * 240, Math.sin(ang) * 240, false);
      }
    }

    // Hurt player if close (barrels deal fair 1 half-heart, bombs deal 2)
    if (canHurtPlayer && Math.hypot(this.player.x - x, this.player.y - y) < radius * 0.68) {
      this.damagePlayer(fromPlayer && chainDepth > 0 ? 1 : 2, 'Explosion');
    }

    // Destroy rocks, tinted rocks, crates, slime piles & REAL barrel chain explosions (Agent 10 fix)!
    const chainBarrels: Array<{ bx: number; by: number }> = [];
    for (let r = 1; r < ROOM_ROWS - 1; r++) {
      for (let c = 1; c < ROOM_COLS - 1; c++) {
        const tx = c * TILE_SIZE + TILE_SIZE * 0.5;
        const ty = r * TILE_SIZE + TILE_SIZE * 0.5;
        if (Math.hypot(tx - x, ty - y) <= radius + 16) {
          const tile = this.room.tiles[r][c];
          if (tile === 'rock' || tile === 'tinted_rock') {
            this.room.tiles[r][c] = 'floor';
            this.addDecal(tx, ty, 18, '#6e7e7a', 'rubble', 0.5);
            this.spawnBurst(tx, ty, tile === 'tinted_rock' ? '#57e3ff' : '#8da398', 11, 120, 'shard');
            if (tile === 'tinted_rock') {
              this.room.pickups.push(
                { id: allocEntityId(), kind: 'shield_heart', x: tx - 8, y: ty, vx: -30, vy: 0, bobPhase: 0 },
                { id: allocEntityId(), kind: this.rng.chance(0.5) ? 'key' : 'bomb', x: tx + 8, y: ty, vx: 30, vy: 0, bobPhase: 1 }
              );
            }
          } else if (tile === 'crate' || tile === 'slime_pile') {
            this.breakPropTile(c, r, tile);
          } else if (tile === 'barrel') {
            this.room.tiles[r][c] = 'floor';
            delete this.room.propHp[`${c},${r}`];
            this.addHype(14);
            chainBarrels.push({ bx: tx, by: ty });
          }
        }
      }
    }

    if (chainDepth < 3) {
      for (const cb of chainBarrels) {
        this.puddles.push({ x: cb.bx, y: cb.by, radius: 28, ttl: 4.5, maxTtl: 4.5, fromPlayer: true, color: '#88f026', dps: 8 });
        this.detonateExplosion(cb.bx, cb.by, 60, 28, true, true, undefined, chainDepth + 1);
      }
    }

    // Bombing machines (Reroll / Slot / Blood) drops free loot & breaks them cleanly!
    for (const m of this.room.machines) {
      if (!m.broken && Math.hypot(m.x - x, m.y - y) <= radius + 18) {
        m.broken = true;
        this.spawnBurst(m.x, m.y, '#f4cc3e', 14, 130, 'shard');
        if (m.kind === 'reroll') {
          const did = rerollRoomPedestals(this.room, this.rng, this.usedItemIds, this.meta.unlockedAchievements, this.effectiveLuck());
          if (did) this.addFloatingText(m.x, m.y - 14, 'GRATIS REROLL!', '#f4cc3e', 1.1);
        } else if (m.kind === 'mutator_pod' && this.room.type === 'mutation_lab') {
          for (const ped of this.room.pedestals) {
            if (!ped.taken) {
              ped.taken = true;
              this.spawnBurst(ped.x, ped.y, '#c46bff', 12, 110, 'spark');
            }
          }
        }
        const safeCoin = this.findSafeFloorPos(m.x, m.y, 10, false);
        for (let k = 0; k < 3; k++) {
          this.room.pickups.push({
            id: allocEntityId(),
            kind: 'coin',
            x: safeCoin.x,
            y: safeCoin.y,
            vx: this.rng.float(-70, 70),
            vy: this.rng.float(-70, 70),
            bobPhase: k,
          });
        }
      }
    }

    // Secret Wall Detection!
    const doorCenters: Record<Dir, { x: number; y: number }> = {
      N: { x: DOOR_COL * TILE_SIZE + 20, y: TILE_SIZE * 0.6 },
      S: { x: DOOR_COL * TILE_SIZE + 20, y: ROOM_HEIGHT - TILE_SIZE * 0.6 },
      W: { x: TILE_SIZE * 0.6, y: DOOR_ROW * TILE_SIZE + 20 },
      E: { x: ROOM_WIDTH - TILE_SIZE * 0.6, y: DOOR_ROW * TILE_SIZE + 20 },
    };
    for (const dir of ['N', 'S', 'W', 'E'] as Dir[]) {
      const door = this.room.doors[dir];
      if (door && door.hidden) {
        const dc = doorCenters[dir];
        if (Math.hypot(dc.x - x, dc.y - y) <= radius + 36) {
          door.hidden = false;
          door.open = this.room.cleared;
          const neighbor = this.floor.rooms[door.targetKey];
          const opp = neighbor?.doors[DIR_OFFSET[dir].opp];
          if (opp) {
            opp.hidden = false;
            opp.open = true;
          }
          this.meta.secretsBombed++;
          if (this.meta.secretsBombed >= 3) this.grantAchievement('ach_secrets_3');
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

  private hitDestructibleAtWorld(x: number, y: number, dmg: number): void {
    const c = Math.floor(x / TILE_SIZE);
    const r = Math.floor(y / TILE_SIZE);
    const tile = this.room.tiles[r]?.[c];
    if (tile !== 'barrel' && tile !== 'crate' && tile !== 'slime_pile') return;
    const key = `${c},${r}`;
    this.room.propHp[key] = (this.room.propHp[key] ?? 7) - dmg;
    const col = tile === 'barrel' ? '#99f227' : tile === 'crate' ? '#b08b5c' : '#73f238';
    this.spawnBurst(c * TILE_SIZE + 20, r * TILE_SIZE + 20, col, 4, 65, 'shard');

    if (this.room.propHp[key] <= 0) {
      if (tile === 'barrel') {
        this.room.tiles[r][c] = 'floor';
        delete this.room.propHp[key];
        this.addHype(14);
        const bx = c * TILE_SIZE + 20;
        const by = r * TILE_SIZE + 20;
        this.detonateExplosion(bx, by, 60, 28, true, true, undefined, 1);
        this.puddles.push({ x: bx, y: by, radius: 28, ttl: 4.5, maxTtl: 4.5, fromPlayer: true, color: '#88f026', dps: 8 });
      } else {
        this.breakPropTile(c, r, tile);
      }
    }
  }

  private breakPropTile(c: number, r: number, tile: 'crate' | 'slime_pile'): void {
    this.room.tiles[r][c] = 'floor';
    delete this.room.propHp[`${c},${r}`];
    const tx = c * TILE_SIZE + 20;
    const ty = r * TILE_SIZE + 20;
    this.addDecal(tx, ty, 15, tile === 'crate' ? '#70583c' : '#4fa331', 'rubble', 0.42);
    this.spawnBurst(tx, ty, tile === 'crate' ? '#b08b5c' : '#73f238', 10, 100, 'shard');
    this.audio.playSquelch(tile === 'crate' ? 0.65 : 1.25);

    // Destructible Crates & Slime Piles drop secret loot (Agent 6)!
    if (this.rng.chance(0.28 + this.effectiveLuck() * 0.03)) {
      const roll = this.rng.next();
      const kind: PickupEntity['kind'] =
        roll < 0.54 ? 'coin' : roll < 0.66 ? 'heart_half' : roll < 0.79 ? 'bomb' : roll < 0.9 ? 'chip' : 'trinket';
      this.room.pickups.push({
        id: allocEntityId(),
        kind,
        x: tx,
        y: ty,
        vx: this.rng.float(-30, 30),
        vy: this.rng.float(-30, 30),
        chipId: kind === 'chip' ? this.rng.pick(CHIPS).id : undefined,
        trinketId: kind === 'trinket' ? this.rng.pick(TRINKETS).id : undefined,
        bobPhase: 0,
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
          if (!e.burrowed && e.spawnGrace <= 0 && !ENEMY_DEFS[e.kind].flying && Math.hypot(e.x - pd.x, e.y - pd.y) < pd.radius + e.radius) {
            this.damageEnemy(e, pd.dps * dt, 0, 0, false);
          }
        }
      } else {
        const immune = p.synergy.flying || p.blinkActiveTimer > 0 || p.transformations.includes('cronenberg');
        if (!immune && Math.hypot(p.x - pd.x, p.y - pd.y) < pd.radius) {
          this.damagePlayer(1, 'Ätzende Säurepfütze');
          if (!this.running || this.dyingPlayerTimer > 0) return;
        }
      }
    }
  }

  private effectiveShopPrice(base: number): number {
    if (this.player.shopVoucherActive) return 0;
    return this.player.synergy.shopDiscount ? Math.max(1, Math.round(base * 0.7)) : base;
  }

  private updatePickupsPedestalsAndMachines(dt: number): void {
    const p = this.player;
    let nearestPrompt: InspectPrompt | null = null;
    let nearestPromptDist = 74;

    // Machines (Reroll, Blood Donation, Slot, Smelter, Mutator Pod) — NEVER drain accidentally on brush-by!
    for (const m of this.room.machines) {
      if (m.cooldown > 0) m.cooldown = Math.max(0, m.cooldown - dt);
      if (m.broken) continue;
      const d = Math.hypot(p.x - m.x, p.y - m.y);
      if (d < nearestPromptDist) {
        nearestPromptDist = d;
        if (m.kind === 'smelter') {
          nearestPrompt = {
            title: 'Schrott-Schmelzofen',
            tag: 'FLOHMARKT',
            subtitle: `Schmilzt ${m.cost}◉ zu Fluch-Item, Relikt/Chip oder Dauer-Upgrade (${3 - m.uses}× übrig)!`,
            priceText: `${m.cost} ◉`,
            canAfford: p.coins >= m.cost && m.uses < 3,
            actionLabel: 'SCHMELZEN',
            accentColor: '#ff7e29',
            targetId: m.id,
            targetKind: 'machine',
          };
        } else if (m.kind === 'mutator_pod') {
          nearestPrompt = {
            title: 'Mutagen-Kapsel',
            tag: 'MUTATIONS-LABOR',
            subtitle: 'Zerschmettern: vernichtet alle Fluch-Podeste für +45 ADHS & +7◉!',
            priceText: undefined,
            canAfford: true,
            actionLabel: 'KAPSEL ZERSCHMETTERN',
            accentColor: '#c46bff',
            targetId: m.id,
            targetKind: 'machine',
          };
        } else if (m.kind === 'drug_sampler') {
          nearestPrompt = {
            title: 'Blorgs Gratis-Probe',
            tag: 'RISIKO · 0◉',
            subtitle: 'Gratis 250µg Mystery-Pille: 65 % fetter Boost / 35 % Bad-Trip-Ambush!',
            priceText: 'GRATIS!',
            canAfford: true,
            actionLabel: 'SCHLUCKEN!',
            accentColor: '#ff47d1',
            doseUg: 250,
            targetId: m.id,
            targetKind: 'machine',
          };
        } else {
          const can =
            m.kind === 'reroll'
              ? p.coins >= m.cost &&
                (this.room.pedestals.some((x) => !x.taken) ||
                  (this.room.type === 'shop' && this.room.pickups.some((pk) => Boolean(pk.price && pk.price > 0))))
              : m.kind === 'slot'
                ? p.coins >= m.cost
                : p.redHearts + p.shieldHearts > 1;
          nearestPrompt = {
            title: m.kind === 'reroll' ? 'Reroll-Maschine' : m.kind === 'blood' ? 'Blutspende-Automat' : 'Blorgs Slot-Automat',
            tag: 'AUTOMAT',
            subtitle:
              m.kind === 'reroll'
                ? 'Würfelt alle Shop-Podeste & Waren neu'
                : m.kind === 'blood'
                  ? p.onlyShieldHearts
                    ? '½ Schild gegen 2–4 Smeckles (Chance auf Item!)'
                    : '½ Herz gegen 2–4 Smeckles (Chance auf Item!)'
                  : '1 Smeckle für zufälligen Jackpot-Loot!',
            priceText: m.kind === 'blood' ? (p.onlyShieldHearts ? '½ 🛡' : '½ ❤') : `${m.cost} ◉`,
            canAfford: can,
            actionLabel: m.kind === 'reroll' ? 'REROLLEN' : m.kind === 'blood' ? 'SPENDEN' : 'DREHEN',
            accentColor: m.kind === 'blood' ? '#ef3f51' : '#f4cc3e',
            targetId: m.id,
            targetKind: 'machine',
          };
        }
      }
    }

    // Pickups
    for (let i = this.room.pickups.length - 1; i >= 0; i--) {
      const pk = this.room.pickups[i];
      pk.bobPhase += dt * 4;
      if (pk.pickupDelay && pk.pickupDelay > 0) pk.pickupDelay = Math.max(0, pk.pickupDelay - dt);

      const moved = this.slideCircle(pk.x, pk.y, 9, pk.vx * dt, pk.vy * dt, false);
      pk.x = moved.x;
      pk.y = moved.y;
      pk.vx *= Math.pow(0.05, dt);
      pk.vy *= Math.pow(0.05, dt);

      if (p.synergy.magnet && !pk.price && pk.kind !== 'chest_normal' && pk.kind !== 'chest_gold' && !pk.pickupDelay && this.canCollectPickup(pk)) {
        const dx = p.x - pk.x;
        const dy = p.y - pk.y;
        const d = Math.hypot(dx, dy);
        if (d < 140 && d > 4) {
          const magMoved = this.slideCircle(pk.x, pk.y, 9, (dx / d) * 155 * dt, (dy / d) * 155 * dt, false);
          pk.x = magMoved.x;
          pk.y = magMoved.y;
        }
      }

      const d = Math.hypot(p.x - pk.x, p.y - pk.y);

      // Paid Shop pickups show Pre-Buy Inspector Card and MUST ONLY be bought via KAUFEN tap!
      if (pk.price && pk.price > 0) {
        if (d < nearestPromptDist) {
          nearestPromptDist = d;
          const cost = this.effectiveShopPrice(pk.price);
          const info = this.describePickup(pk);
          const shieldOnlyRedHeart = p.onlyShieldHearts && (pk.kind === 'heart_full' || pk.kind === 'heart_half');
          nearestPrompt = {
            title: info.title,
            tag: 'SHOP',
            subtitle: shieldOnlyRedHeart ? 'Klon-09 nutzt nur Plasma-Schilde (keine roten Herzen).' : info.desc,
            priceText: cost === 0 ? 'GRATIS!' : `${cost} ◉`,
            canAfford: p.coins >= cost && this.canCollectPickup(pk),
            actionLabel: shieldOnlyRedHeart ? 'NUR SCHILDE' : cost === 0 ? 'NEHMEN' : 'KAUFEN',
            accentColor: '#3ad7f2',
            targetId: pk.id,
            targetKind: 'pickup',
          };
        }
        continue;
      }

      if (!pk.price && !pk.pickupDelay && d < p.radius + 14) {
        if (this.tryCollectPickup(pk, false)) {
          this.room.pickups.splice(i, 1);
          this.callbacks.onStateDirty();
        }
      }
    }

    // Pedestals
    for (const ped of this.room.pedestals) {
      if (ped.taken) continue;
      const d = Math.hypot(p.x - ped.x, p.y - ped.y);
      const isPaid = Boolean((ped.priceCoins && ped.priceCoins > 0) || (ped.priceHearts && ped.priceHearts > 0));
      const isSwapActive = ped.itemKind === 'active' && Boolean(p.activeItemId);
      const passiveDef = ped.itemKind === 'passive' ? PASSIVE_BY_ID[ped.itemId] : undefined;
      const isCursed = Boolean(passiveDef?.cursedTradeoff);

      if (d < nearestPromptDist) {
        nearestPromptDist = d;
        const def = passiveDef ?? ACTIVE_BY_ID[ped.itemId];
        if (def) {
          const costCoins = ped.priceCoins ? this.effectiveShopPrice(ped.priceCoins) : 0;
          const shieldCost = ped.priceHearts ? (ped.priceHearts === 1 ? 4 : 6) : 0;
          const useShields = p.onlyShieldHearts || (ped.priceHearts !== undefined && p.maxRedHearts < ped.priceHearts * 2);
          const canAfford = ped.priceCoins
            ? p.coins >= costCoins
            : ped.priceHearts
              ? useShields
                ? p.shieldHearts > shieldCost
                : p.maxRedHearts >= ped.priceHearts * 2 &&
                  Math.min(p.redHearts, p.maxRedHearts - ped.priceHearts * 2) + p.shieldHearts > 0
              : true;

          nearestPrompt = {
            title: def.name,
            tag:
              ped.priceHearts
                ? this.room.type === 'shop'
                  ? 'BLUT-DEAL'
                  : 'PAKT-DEAL'
                : isCursed
                  ? ped.choiceGroup
                    ? 'FLUCH · WÄHLE 1'
                    : 'FLUCH-DEAL'
                  : ped.choiceGroup
                    ? 'WÄHLE 1'
                    : ped.itemKind === 'active'
                      ? 'AKTIV'
                      : `PASSIV · Q${def.quality}`,
            subtitle: def.subtitle,
            statHint: ped.itemKind === 'passive' ? this.buildPassiveInspectHint(ped.itemId) : undefined,
            priceText: ped.priceCoins
              ? costCoins === 0
                ? 'GRATIS!'
                : `${costCoins} ◉`
              : ped.priceHearts
                ? useShields
                  ? `${shieldCost / 2} 🛡`
                  : `${ped.priceHearts} ❤`
                : 'GRATIS',
            canAfford,
            actionLabel: ped.priceCoins
              ? costCoins === 0
                ? 'NEHMEN'
                : 'KAUFEN'
              : ped.priceHearts
                ? 'PAKT'
                : isSwapActive
                  ? 'TAUSCHEN'
                  : 'NEHMEN',
            accentColor: ped.priceHearts ? '#ef3f51' : isCursed ? '#c46bff' : def.color,
            isCursed: isCursed || undefined,
            proText: passiveDef?.proText,
            conText: passiveDef?.conText,
            doseUg: passiveDef?.doseUg ?? 180,
            targetId: ped.id,
            targetKind: 'pedestal',
          };
        }
      }

      // Free non-cursed passive pedestals pick up immediately on touch; paid & cursed items ALWAYS require explicit confirm!
      if (!isPaid && !isSwapActive && !ped.choiceGroup && !isCursed && p.pedestalCooldown <= 0 && d < p.radius + 16) {
        this.tryCollectPedestal(ped, false);
        break;
      }
    }

    // Smooth stand-close auto-confirm (0.6s hold) ONLY for free non-paid, non-cursed pedestals!
    const allowHoldAutoConfirm =
      nearestPrompt?.targetKind === 'pedestal' &&
      !nearestPrompt.isCursed &&
      this.room.pedestals.some(
        (ped) =>
          ped.id === nearestPrompt!.targetId &&
          !ped.taken &&
          !(ped.priceCoins && ped.priceCoins > 0) &&
          !(ped.priceHearts && ped.priceHearts > 0)
      );
    if (nearestPrompt && nearestPrompt.canAfford && allowHoldAutoConfirm) {
      const targetPos = this.getInspectTargetPos(nearestPrompt);
      if (targetPos && Math.hypot(p.x - targetPos.x, p.y - targetPos.y) < 30 && Math.hypot(p.vx, p.vy) < 42) {
        if (this.holdConfirmId !== nearestPrompt.targetId) {
          this.holdConfirmId = nearestPrompt.targetId;
          this.holdConfirmTimer = 0;
        }
        this.holdConfirmTimer += dt;
        nearestPrompt.holdProgress = Math.min(1, this.holdConfirmTimer / 0.58);
        if (this.holdConfirmTimer >= 0.58) {
          this.activeInspect = nearestPrompt;
          this.confirmActiveInspect();
          nearestPrompt = null;
        }
      } else {
        this.holdConfirmId = null;
        this.holdConfirmTimer = 0;
      }
    } else {
      this.holdConfirmId = null;
      this.holdConfirmTimer = 0;
    }

    this.activeInspect = nearestPrompt;
    let machineSig = '';
    if (nearestPrompt?.targetKind === 'machine') {
      const m = this.room.machines.find((x) => x.id === nearestPrompt.targetId);
      if (m) machineSig = `${m.uses}:${m.broken ? 1 : 0}`;
    }
    const sig = nearestPrompt
      ? `${nearestPrompt.targetKind}:${nearestPrompt.targetId}:${nearestPrompt.canAfford}:${nearestPrompt.priceText ?? ''}:${nearestPrompt.subtitle}:${nearestPrompt.statHint ?? ''}:${nearestPrompt.isCursed ? 1 : 0}:${machineSig}:${Math.round((nearestPrompt.holdProgress ?? 0) * 10)}`
      : '';
    if (sig !== this.lastInspectSig) {
      this.lastInspectSig = sig;
      this.callbacks.onInspectChange(nearestPrompt);
      if (nearestPrompt && !nearestPrompt.canAfford && this.room.type === 'shop') {
        this.addSpeechBubble(2.8 * TILE_SIZE, 2.75 * TILE_SIZE - 26, pickRandom(BLORG_BROKE_QUOTES), false, 'blorg');
      }
    }
  }

  private formatTransformationProgress(tags: TransformationId[] | undefined, offset: number): string {
    if (!tags || tags.length === 0) return '';
    const counts: Record<TransformationId, number> = { cronenberg: 0, swarm: 0, cyborg: 0, cosmic: 0 };
    for (const id of this.player.passiveIds) {
      const pdef = PASSIVE_BY_ID[id];
      if (!pdef?.tags) continue;
      for (const t of pdef.tags) counts[t]++;
    }
    const labels: Record<TransformationId, string> = {
      cronenberg: 'CRONENBERG',
      swarm: 'SCHWARM',
      cyborg: 'CYBORG',
      cosmic: 'KOSMOS',
    };
    const parts: string[] = [];
    for (const tag of tags) {
      if (!(tag in TRANSFORMATIONS)) continue;
      const cur = Math.min(3, counts[tag] + offset);
      parts.push(`${labels[tag]} ${cur}/3`);
    }
    return parts.join(' · ');
  }

  private buildPassiveInspectHint(itemId: string): string | undefined {
    const def = PASSIVE_BY_ID[itemId];
    if (!def) return undefined;
    const subUp = def.subtitle.toUpperCase();
    const parts: string[] = [];
    const st = def.stats;
    if (st) {
      if (st.damage && !subUp.includes('DMG')) parts.push(`${st.damage > 0 ? '+' : ''}${st.damage.toFixed(1)} DMG`);
      if (st.damageMult && !subUp.includes('DMG') && !subUp.includes('×')) parts.push(`×${Number(st.damageMult.toFixed(2))} DMG`);
      if (st.fireRate && !subUp.includes('FEUER')) parts.push(`${st.fireRate > 0 ? '+' : ''}${st.fireRate.toFixed(1)} FEUER`);
      if (st.moveSpeed && !subUp.includes('SPD') && !subUp.includes('TEMPO')) parts.push(`${st.moveSpeed > 0 ? '+' : ''}${st.moveSpeed} SPD`);
      if (st.maxRedHearts && !subUp.includes('HERZ') && !subUp.includes('❤')) {
        parts.push(this.player.onlyShieldHearts ? `+${st.maxRedHearts / 2} SCHILD` : `+${st.maxRedHearts / 2} ❤`);
      }
      if (st.shieldHearts && !subUp.includes('SCHILD')) parts.push(`+${st.shieldHearts / 2} SCHILD`);
      if (st.range && !subUp.includes('REICHWEITE')) parts.push(`${st.range > 0 ? '+' : ''}${st.range} RNG`);
      if (st.luck && !subUp.includes('GLÜCK')) parts.push(`${st.luck > 0 ? '+' : ''}${st.luck} GLÜCK`);
    }
    const setProgress = this.formatTransformationProgress(def.tags, 1);
    if (setProgress) parts.push(`SET: ${setProgress}`);
    return parts.length > 0 ? parts.join(' · ') : undefined;
  }

  private getInspectTargetPos(prompt: InspectPrompt): { x: number; y: number } | null {
    if (prompt.targetKind === 'pedestal') {
      const p = this.room.pedestals.find((x) => x.id === prompt.targetId);
      return p ? { x: p.x, y: p.y } : null;
    }
    if (prompt.targetKind === 'pickup') {
      const p = this.room.pickups.find((x) => x.id === prompt.targetId);
      return p ? { x: p.x, y: p.y } : null;
    }
    const m = this.room.machines.find((x) => x.id === prompt.targetId);
    return m ? { x: m.x, y: m.y } : null;
  }

  private describePickup(pk: PickupEntity): { title: string; desc: string } {
    if (pk.kind === 'heart_full') return { title: 'Volles Herz', desc: 'Heilt 1 ganzes rotes Herz' };
    if (pk.kind === 'heart_half') return { title: 'Halbes Herz', desc: 'Heilt ½ rotes Herz' };
    if (pk.kind === 'shield_heart') return { title: 'Plasma-Schildherz', desc: '+1 volles Schildherz (schützt Pakt-Chance!)' };
    if (pk.kind === 'bomb') return { title: 'Portal-Bombe', desc: 'Sprengt Felsen, X-Felsen, Geheimwände & Bosse' };
    if (pk.kind === 'key') return { title: 'Energie-Zelle', desc: 'Öffnet verschlossene Schatzräume & goldene Truhen' };
    if (pk.kind === 'battery') return { title: 'Akku-Zelle', desc: 'Lädt dein aktives Item sofort voll auf!' };
    if (pk.kind === 'chip' && pk.chipId) {
      const c = CHIP_BY_ID[pk.chipId];
      if (c?.isSyringe && c.syringeColor) {
        const known = this.player.identifiedSyringes[c.syringeColor] || this.player.synergy.phdSyringes;
        const eff = SYRINGE_EFFECT_INFO[this.player.syringeMap[c.syringeColor]];
        return { title: known ? `${SYRINGE_COLORS[c.syringeColor].label}: ${eff.name}` : c.name, desc: known ? eff.desc : c.subtitle };
      }
      return { title: c?.name ?? 'Chip', desc: c?.subtitle ?? 'Einweg-Verbrauchsgut' };
    }
    if (pk.kind === 'trinket' && pk.trinketId) {
      const t = TRINKET_BY_ID[pk.trinketId];
      return { title: `Relikt: ${t?.name ?? ''}`, desc: t?.subtitle ?? 'Passiver Relikt-Bonus' };
    }
    return { title: 'Pickup', desc: '' };
  }

  private interactMachine(m: RoomMachine): void {
    if (m.broken || m.cooldown > 0) return;
    const p = this.player;
    m.cooldown = 0.7;

    if (m.kind === 'reroll') {
      if (p.coins < m.cost) {
        this.audio.playError();
        if (this.room.type === 'shop') {
          this.addSpeechBubble(2.8 * TILE_SIZE, 2.75 * TILE_SIZE - 26, pickRandom(BLORG_BROKE_QUOTES), false, 'blorg');
        }
        return;
      }
      if (rerollRoomPedestals(this.room, this.rng, this.usedItemIds, this.meta.unlockedAchievements, this.effectiveLuck())) {
        p.coins -= m.cost;
        m.cost += 2;
        m.uses++;
        this.addFloatingText(m.x, m.y - 18, 'SHOP REROLL!', '#f4cc3e', 1.1);
        this.audio.playKaChing();
        this.callbacks.onStateDirty();
      }
    } else if (m.kind === 'blood') {
      if (p.redHearts + p.shieldHearts <= 1) {
        this.audio.playError();
        return;
      }
      if (p.redHearts > 0) p.redHearts--;
      else p.shieldHearts--;
      m.uses++;
      const coinsOut = this.rng.int(2, 4);
      for (let i = 0; i < coinsOut; i++) {
        this.room.pickups.push({
          id: allocEntityId(),
          kind: 'coin',
          x: m.x,
          y: m.y + 18,
          vx: this.rng.float(-65, 65),
          vy: this.rng.float(25, 75),
          bobPhase: i,
        });
      }
      this.audio.playPlayerHit();
      this.addFloatingText(m.x, m.y - 18, `+${coinsOut} ◉`, '#f4cc3e', 1.05);
      if (m.uses >= 5 && this.rng.chance(0.45)) {
        m.broken = true;
        this.spawnBurst(m.x, m.y, '#ef3f51', 16, 130, 'shard');
        this.usedItemIds.add('protein_sludge');
        this.room.pedestals.push({
          id: allocEntityId(),
          x: m.x,
          y: m.y,
          itemKind: 'passive',
          itemId: 'protein_sludge',
          taken: false,
        });
        this.addFloatingText(m.x, m.y - 22, 'JACKPOT-ITEM!', '#46e83a', 1.2);
      }
      this.callbacks.onStateDirty();
    } else if (m.kind === 'slot') {
      if (p.coins < m.cost) {
        this.audio.playError();
        return;
      }
      p.coins -= m.cost;
      m.uses++;
      this.audio.playKaChing();
      const r = this.rng.next();
      if (r < 0.25) {
        this.addFloatingText(m.x, m.y - 18, 'NIETE!', '#98adb3', 0.95);
      } else if (r < 0.5) {
        this.room.pickups.push({ id: allocEntityId(), kind: 'coin_5', x: m.x, y: m.y + 20, vx: this.rng.float(-40, 40), vy: 55, bobPhase: 0 });
        this.addFloatingText(m.x, m.y - 18, '+5 ◉!', '#f4cc3e', 1.15);
      } else if (r < 0.72) {
        this.room.pickups.push({ id: allocEntityId(), kind: this.rng.chance(0.5) ? 'bomb' : 'heart_full', x: m.x, y: m.y + 20, vx: this.rng.float(-40, 40), vy: 55, bobPhase: 0 });
      } else if (r < 0.9) {
        this.room.pickups.push({ id: allocEntityId(), kind: 'chip', chipId: this.rng.pick(CHIPS).id, x: m.x, y: m.y + 20, vx: 0, vy: 55, bobPhase: 0 });
      } else {
        m.broken = true;
        this.spawnBurst(m.x, m.y, '#f4cc3e', 18, 140, 'spark');
        this.room.pickups.push({ id: allocEntityId(), kind: 'trinket', trinketId: this.rng.pick(TRINKETS).id, x: m.x, y: m.y + 10, vx: 0, vy: 30, bobPhase: 0 });
        this.addFloatingText(m.x, m.y - 22, 'RELIKT-JACKPOT!', '#b7ff4a', 1.2);
      }
      this.callbacks.onStateDirty();
    } else if (m.kind === 'smelter') {
      if (m.uses >= 3) {
        m.broken = true;
        return;
      }
      if (p.coins < m.cost) {
        this.audio.playError();
        this.addFloatingText(m.x, m.y - 20, 'ZU WENIG ◉!', '#ff7e29', 0.95);
        return;
      }
      p.coins -= m.cost;
      m.uses++;
      this.callbacks.onHudPulse('coin');
      this.audio.playKaChing();
      this.spawnBurst(m.x, m.y, '#ff7e29', 16, 135, 'spark');
      this.triggerShake(0.18, 4.5);

      const roll = this.rng.next();
      if (roll < 0.34) {
        const unusedCursed = CURSED_PASSIVE_IDS.filter((id) => !this.usedItemIds.has(id) && Boolean(PASSIVE_BY_ID[id]));
        const fallbackCursed = CURSED_PASSIVE_IDS.filter((id) => Boolean(PASSIVE_BY_ID[id]));
        let itemKind: 'passive' | 'active' = 'passive';
        let itemId: string;
        if (unusedCursed.length > 0) {
          itemId = this.rng.pick(unusedCursed);
          this.usedItemIds.add(itemId);
        } else if (fallbackCursed.length > 0) {
          itemId = this.rng.pick(fallbackCursed);
        } else {
          const rolled = rollItemFromPool('pact', this.rng, this.usedItemIds, false, this.meta.unlockedAchievements, this.effectiveLuck());
          itemKind = rolled.itemKind;
          itemId = rolled.itemId;
        }
        const offsetX = (m.uses - 2) * 34;
        const safe = this.findSafeFloorPos(m.x + offsetX, m.y + 44, 14, false);
        this.room.pedestals.push({
          id: allocEntityId(),
          x: safe.x,
          y: safe.y,
          itemKind,
          itemId,
          taken: false,
        });
        const spawnedName =
          itemKind === 'passive'
            ? (PASSIVE_BY_ID[itemId]?.name ?? 'Fluch-Artefakt')
            : (ACTIVE_BY_ID[itemId]?.name ?? 'Spezial-Artefakt');
        this.spawnBurst(safe.x, safe.y, '#c46bff', 14, 110, 'spark');
        this.addFloatingText(m.x, m.y - 22, 'FLUCH-BEUTE!', '#c46bff', 1.2);
        this.callbacks.onToast({
          title: 'SCHROTT-SCHMELZE!',
          subtitle: `Fluch-Podest geschmiedet: ${spawnedName}`,
          duration: 2.2,
        });
      } else if (roll < 0.67) {
        if (this.rng.chance(0.5)) {
          const trinket = this.rng.pick(TRINKETS);
          this.room.pickups.push({
            id: allocEntityId(),
            kind: 'trinket',
            trinketId: trinket.id,
            x: m.x,
            y: m.y + 22,
            vx: this.rng.float(-42, 42),
            vy: 56,
            pickupDelay: 0.25,
            bobPhase: 0,
          });
          this.addFloatingText(m.x, m.y - 22, 'SCHROTT-FUND!', '#b7ff4a', 1.15);
          this.callbacks.onToast({
            title: 'SCHROTT-SCHMELZE!',
            subtitle: `Relikt geschmolzen: ${trinket.name} (${trinket.subtitle})`,
            duration: 2.2,
          });
        } else {
          const chip = this.rng.pick(CHIPS);
          this.room.pickups.push({
            id: allocEntityId(),
            kind: 'chip',
            chipId: chip.id,
            x: m.x,
            y: m.y + 22,
            vx: this.rng.float(-42, 42),
            vy: 56,
            pickupDelay: 0.25,
            bobPhase: 0,
          });
          this.addFloatingText(m.x, m.y - 22, 'SCHROTT-FUND!', '#f4cc3e', 1.15);
          this.callbacks.onToast({
            title: 'SCHROTT-SCHMELZE!',
            subtitle: `Chip geschmolzen: ${chip.name} (${chip.subtitle})`,
            duration: 2.2,
          });
        }
      } else {
        this.audio.playPickup('item');
        if (this.rng.chance(0.5)) {
          p.damage += 0.8;
          this.addFloatingText(m.x, m.y - 22, '+0,8 DMG GESCHMOLZEN!', '#ffe03d', 1.2);
          this.callbacks.onToast({
            title: 'SCHROTT-SCHMELZE!',
            subtitle: 'Dauerhaft +0,8 Schaden geschmiedet!',
            duration: 2.2,
          });
        } else {
          p.fireRate += 0.6;
          this.addFloatingText(m.x, m.y - 22, '+0,6/s FEUER GESCHMOLZEN!', '#9aff4d', 1.2);
          this.callbacks.onToast({
            title: 'SCHROTT-SCHMELZE!',
            subtitle: 'Dauerhaft +0,6/s Feuerrate geschmiedet!',
            duration: 2.2,
          });
        }
      }

      if (m.uses >= 3) {
        m.broken = true;
        this.spawnBurst(m.x, m.y, '#ff5266', 18, 140, 'shard');
        this.addFloatingText(m.x, m.y - 38, 'OFEN ÜBERHITZT!', '#ff5266', 1.02);
      }
      this.callbacks.onStateDirty();
    } else if (m.kind === 'mutator_pod') {
      m.broken = true;
      m.uses++;
      for (const ped of this.room.pedestals) {
        if (!ped.taken) {
          ped.taken = true;
          this.spawnBurst(ped.x, ped.y, '#c46bff', 16, 130, 'shard');
        }
      }
      for (let i = 0; i < 7; i++) {
        const ang = (Math.PI * 2 * i) / 7 + this.rng.float(-0.22, 0.22);
        const spd = this.rng.float(55, 95);
        this.room.pickups.push({
          id: allocEntityId(),
          kind: 'coin',
          x: m.x,
          y: m.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          pickupDelay: 0.24,
          bobPhase: i,
        });
      }
      this.addHype(45);
      this.audio.playExplosion();
      this.triggerShake(0.26, 6.5);
      this.spawnBurst(m.x, m.y, '#c46bff', 22, 160, 'spark');
      this.addFloatingText(m.x, m.y - 24, '+45 ADHS · +7◉!', '#f4cc3e', 1.25);
      this.addSpeechBubble(p.x, p.y - 34, '„Feige, aber klug!“', true, 'vex');
      this.callbacks.onStateDirty();
    } else if (m.kind === 'drug_sampler') {
      m.broken = true;
      m.uses++;
      p.tripDoseUg = (p.tripDoseUg ?? 150) + 250;
      this.tripRushTimer = Math.max(this.tripRushTimer, 1.6);
      this.zoomPunch = Math.max(this.zoomPunch, 0.045);
      this.audio.playDrugRush();
      this.audio.setTripDose(p.tripDoseUg);
      this.spawnBurst(m.x, m.y, '#ff47d1', 22, 155, 'spark');

      if (this.rng.chance(0.65)) {
        const boostRoll = this.rng.int(0, 3);
        let boostTitle = '';
        let boostSub = '';
        if (boostRoll === 0) {
          p.damage += 0.8;
          boostTitle = '+0,8 DMG · +250µg!';
          boostSub = 'Dauerhaft +0,8 Schaden durch Blorgs Premium-Pille!';
        } else if (boostRoll === 1) {
          p.fireRate += 0.6;
          boostTitle = '+0,6/s FEUER · +250µg!';
          boostSub = 'Dauerhaft +0,6/s Feuerrate durch Blorgs Premium-Pille!';
        } else if (boostRoll === 2) {
          p.shieldHearts = Math.min(this.maxShieldHearts(), p.shieldHearts + 2);
          boostTitle = '+1 SCHILD · +250µg!';
          boostSub = '+1 volles Plasma-Schildherz aus dem Hinterzimmer!';
        } else {
          p.spaceTripTimer = Math.max(p.spaceTripTimer, 5.0);
          p.overdriveTimer = Math.max(p.overdriveTimer, 5.0);
          p.hypeMeter = 100;
          this.syncRoomMusic();
          boostTitle = '5s SPACE-TRIP-TEST!!';
          boostSub = '5 Sekunden voller 1000µg SPACE-TRIP & ADHS-OVERDRIVE!';
        }
        this.addFloatingText(m.x, m.y - 24, boostTitle, '#ff47d1', 1.24);
        const blorgQuote = pickRandom(BLORG_SAMPLER_GOOD_QUOTES);
        this.addSpeechBubble(2.8 * TILE_SIZE, 2.75 * TILE_SIZE - 26, blorgQuote, false, 'blorg');
        this.callbacks.onToast({
          title: 'BLORGS GRATIS-PROBE: TOP CHARGE!',
          subtitle: `${boostSub} (+250µg)`,
          quote: blorgQuote,
          duration: 2.8,
        });
      } else {
        // 35% Bad Trip Ambush: 2 mini_slimes with 0.6s spawnGrace + lock Shop cleanly until defeated!
        for (let i = 0; i < 2; i++) {
          const offsetX = i === 0 ? -74 : 74;
          const offsetY = m.y > ROOM_HEIGHT * 0.5 ? -58 : 58;
          const safe = this.findSafeFloorPos(m.x + offsetX, m.y + offsetY, ENEMY_DEFS.mini_slime.radius, false);
          this.room.enemies.push(
            spawnEnemyEntity('mini_slime', safe.x, safe.y, this.floor.loopCount, this.rng, this.difficulty, undefined, 0.6)
          );
          this.wallPortals.push({ x: safe.x, y: safe.y, ttl: 0.6, maxTtl: 0.6, color: '#ff47d1' });
          this.spawnBurst(safe.x, safe.y, '#9aff4d', 12, 115, 'droplet');
        }
        this.room.cleared = false;
        this.room.shopAmbushActive = true;
        this.lockRoomDoors();
        this.syncRoomMusic();
        if (p.redHearts + p.shieldHearts > 1) {
          const lostShield = p.shieldHearts > 0;
          if (lostShield) p.shieldHearts--;
          else p.redHearts--;
          this.edgeFlashColor = '#ff2e63';
          this.edgeFlashTimer = 0.28;
          this.audio.playPlayerHit();
          this.callbacks.onHudPulse('hit');
          this.addFloatingText(p.x, p.y - 26, lostShield ? 'BAD TRIP! -½ 🛡' : 'BAD TRIP! -½ ❤', '#ff2e63', 1.2);
        } else {
          p.hypeMeter = 0;
          p.overdriveTimer = 0;
          p.spaceTripTimer = 0;
          this.hypeDrainFlashTimer = 0.55;
          this.audio.playError();
          this.addFloatingText(p.x, p.y - 26, 'BAD TRIP! ADHS WEG!', '#ff2e63', 1.2);
        }
        this.triggerShake(0.28, 6.5);
        const badQuote = pickRandom(BLORG_SAMPLER_BAD_QUOTES);
        this.addSpeechBubble(2.8 * TILE_SIZE, 2.75 * TILE_SIZE - 26, badQuote, false, 'blorg');
        this.callbacks.onToast({
          title: 'BAD TRIP! ABGELAUFENE CHARGE!',
          subtitle: '2 Schleim-Halluzinationen + Nebenwirkung! (+250µg)',
          quote: badQuote,
          duration: 2.8,
        });
      }
      this.callbacks.onStateDirty();
    }
  }

  private canCollectPickup(pk: PickupEntity): boolean {
    const p = this.player;
    if (pk.kind === 'heart_full' || pk.kind === 'heart_half') {
      return !p.onlyShieldHearts && p.redHearts < p.maxRedHearts;
    }
    if (pk.kind === 'shield_heart') return p.shieldHearts < this.maxShieldHearts();
    if (pk.kind === 'battery') {
      if (!p.activeItemId) return false;
      const def = ACTIVE_BY_ID[p.activeItemId];
      return Boolean(def && p.activeCharge < def.maxCharge);
    }
    if (pk.kind === 'chip' && pk.chipId && p.chipId === pk.chipId) return false;
    if (pk.kind === 'trinket' && pk.trinketId && p.trinketId === pk.trinketId) return false;
    return true;
  }

  private tryCollectPickup(pk: PickupEntity, fromConfirm: boolean): boolean {
    const p = this.player;
    if (pk.price && pk.price > 0) {
      if (!fromConfirm) return false;
      const cost = this.effectiveShopPrice(pk.price);
      if (cost > 0 && p.coins < cost) {
        this.audio.playError();
        this.addFloatingText(pk.x, pk.y - 20, 'ZU WENIG ◉!', '#ff7e29', 0.95);
        if (this.room.type === 'shop') {
          this.addSpeechBubble(2.8 * TILE_SIZE, 2.75 * TILE_SIZE - 26, pickRandom(BLORG_BROKE_QUOTES), false, 'blorg');
        }
        return false;
      }
    }
    if (!this.canCollectPickup(pk)) {
      if (fromConfirm) this.audio.playError();
      return false;
    }

    // Voucher & Coin deduction ONLY AFTER confirming player can actually pick it up (Agent 10 Fix)!
    if (pk.price && pk.price > 0) {
      const cost = this.effectiveShopPrice(pk.price);
      if (cost === 0 && p.shopVoucherActive) {
        p.shopVoucherActive = false;
        this.addFloatingText(pk.x, pk.y - 18, 'GRATIS!', '#f4cc3e', 1.1);
      } else {
        p.coins -= cost;
        this.audio.playKaChing();
      }
      if (this.room.type === 'shop') {
        this.addSpeechBubble(2.8 * TILE_SIZE, 2.75 * TILE_SIZE - 26, pickRandom(BLORG_BUY_QUOTES), false, 'blorg');
      }
    }

    switch (pk.kind) {
      case 'coin': {
        const gain = p.synergy.bloodTax ? 2 : 1;
        p.coins += gain;
        this.score += 10 * gain;
        this.audio.playPickup('coin');
        this.callbacks.onHudPulse('coin');
        this.addFloatingText(pk.x, pk.y - 12, `+${gain} ◉`, '#f4cc3e', gain > 1 ? 1.0 : 0.9);
        return true;
      }
      case 'coin_5': {
        const gain = p.synergy.bloodTax ? 10 : 5;
        p.coins += gain;
        this.score += 45 * (p.synergy.bloodTax ? 2 : 1);
        this.audio.playPickup('coin');
        this.callbacks.onHudPulse('coin');
        this.addFloatingText(pk.x, pk.y - 12, `+${gain} ◉`, '#ff9f29', 1.15);
        return true;
      }
      case 'bomb':
        p.bombs += 1;
        this.audio.playPickup('key');
        this.callbacks.onHudPulse('bomb');
        this.addFloatingText(pk.x, pk.y - 12, '+1 BOMBE', '#ff7e29', 0.92);
        return true;
      case 'key':
        p.keys += 1;
        this.audio.playPickup('key');
        this.callbacks.onHudPulse('key');
        this.addFloatingText(pk.x, pk.y - 12, '+1 ZELLE', '#3ad7f2', 0.92);
        return true;
      case 'battery':
        if (p.activeItemId && ACTIVE_BY_ID[p.activeItemId]) {
          p.activeCharge = ACTIVE_BY_ID[p.activeItemId].maxCharge;
          this.audio.playPickup('key');
          this.addFloatingText(pk.x, pk.y - 12, 'VOLL GELADEN!', '#46e83a', 1.0);
        }
        return true;
      case 'heart_full':
      case 'heart_half': {
        const amt = pk.kind === 'heart_full' ? 2 : 1;
        p.redHearts = Math.min(p.maxRedHearts, p.redHearts + amt);
        this.audio.playPickup('heart');
        this.addFloatingText(pk.x, pk.y - 12, amt === 2 ? '+1 ❤' : '+½ ❤', '#ef3f51', 0.95);
        return true;
      }
      case 'shield_heart':
        p.shieldHearts = Math.min(this.maxShieldHearts(), p.shieldHearts + 2);
        this.audio.playPickup('heart');
        this.addFloatingText(pk.x, pk.y - 12, '+1 SCHILD', '#3ad7f2', 1.0);
        return true;
      case 'chip': {
        const cid = pk.chipId ?? this.rng.pick(CHIPS).id;
        const old = p.chipId;
        p.chipId = cid;
        const cdef = CHIP_BY_ID[cid];
        this.audio.playPickup('key');
        this.addFloatingText(pk.x, pk.y - 14, cdef?.shortName ?? 'CHIP', '#f4cc3e', 1.0);
        if (old && old !== cid) {
          const safe = this.findSafeFloorPos(pk.x, pk.y + 20, 10, false);
          this.room.pickups.push({
            id: allocEntityId(),
            kind: 'chip',
            chipId: old,
            x: safe.x,
            y: safe.y,
            vx: 0,
            vy: 30,
            pickupDelay: 0.75,
            bobPhase: 0,
          });
        }
        return true;
      }
      case 'trinket': {
        const tid = pk.trinketId ?? this.rng.pick(TRINKETS).id;
        const old = p.trinketId;
        p.trinketId = tid;
        const tdef = TRINKET_BY_ID[tid];
        this.audio.playPickup('item');
        this.callbacks.onToast({
          title: `RELIKT: ${tdef.name}`,
          subtitle: tdef.subtitle,
          quote: tdef.quote,
          duration: 2.6,
        });
        if (old && old !== tid) {
          const safe = this.findSafeFloorPos(pk.x, pk.y + 20, 10, false);
          this.room.pickups.push({
            id: allocEntityId(),
            kind: 'trinket',
            trinketId: old,
            x: safe.x,
            y: safe.y,
            vx: 0,
            vy: 30,
            pickupDelay: 0.75,
            bobPhase: 0,
          });
        }
        return true;
      }
      case 'chest_normal':
      case 'chest_gold': {
        if (this.room.type === 'glitch' && this.room.glitchWave === 0) {
          this.room.glitchWave = 1;
          this.room.cleared = false;
          this.lockRoomDoors();
          const wave1 = createWaveEnemies(this.floor.dimension, this.floor.loopCount, 1, p.x, p.y, this.difficulty, this.rng);
          for (const we of wave1) {
            this.scaleSpawnedEnemyToBuild(we);
            we.spawnGrace = 1.0;
            this.wallPortals.push({ x: we.x, y: we.y, ttl: 1.0, maxTtl: 1.0, color: '#ff7e29' });
          }
          this.room.enemies.push(...wave1);
          this.syncRoomMusic();
          this.callbacks.onToast({
            title: 'GLITCH-ARENA AKTIV!',
            subtitle: 'Welle 1 / 2 — Besiege alle Anomalien!',
            quote: pickRandom(GLITCH_START_QUOTES),
            duration: 2.6,
          });
          this.audio.playBossIntro();
          return true;
        }
        if (pk.kind === 'chest_gold' && !pk.opened) {
          if (p.keys <= 0) {
            if (this.doorCooldown <= 0) {
              this.doorCooldown = 0.7;
              this.addFloatingText(pk.x, pk.y - 14, 'BRAUCHT 1 ZELLE', '#3ad7f2', 0.95);
              this.audio.playError();
            }
            return false;
          }
          p.keys--;
          this.callbacks.onHudPulse('key');
        }
        this.spawnBurst(pk.x, pk.y, '#f4cc3e', 16, 125, 'spark');
        this.audio.playPickup('item');
        if (pk.kind === 'chest_gold' && this.rng.chance(0.55)) {
          const rolled = rollItemFromPool('treasure', this.rng, this.usedItemIds, true, this.meta.unlockedAchievements, this.effectiveLuck());
          this.room.pedestals.push({
            id: allocEntityId(),
            x: pk.x,
            y: pk.y,
            itemKind: rolled.itemKind,
            itemId: rolled.itemId,
            taken: false,
          });
        } else {
          for (let k = 0; k < 3; k++) spawnRoomReward(this.room, this.rng, this.effectiveLuck(), pk.x, pk.y, this.floor.dimension);
        }
        return true;
      }
    }
  }

  private tryCollectPedestal(ped: PedestalEntity, fromConfirm: boolean): void {
    const p = this.player;
    if (ped.taken || p.pedestalCooldown > 0) return;

    // Paid pedestal handling (Shop & Pact)
    if (ped.priceCoins && ped.priceCoins > 0) {
      if (!fromConfirm) return;
      const cost = this.effectiveShopPrice(ped.priceCoins);
      if (cost === 0 && p.shopVoucherActive) {
        p.shopVoucherActive = false;
        this.addFloatingText(ped.x, ped.y - 18, 'GRATIS!', '#f4cc3e', 1.1);
      } else if (p.coins >= cost) {
        p.coins -= cost;
        this.audio.playKaChing();
      } else {
        this.audio.playError();
        this.addFloatingText(ped.x, ped.y - 20, 'ZU WENIG ◉!', '#ff7e29', 0.95);
        if (this.room.type === 'shop') {
          this.addSpeechBubble(2.8 * TILE_SIZE, 2.75 * TILE_SIZE - 26, pickRandom(BLORG_BROKE_QUOTES), false, 'blorg');
        }
        return;
      }
      if (this.room.type === 'shop') {
        this.addSpeechBubble(2.8 * TILE_SIZE, 2.75 * TILE_SIZE - 26, pickRandom(BLORG_BUY_QUOTES), false, 'blorg');
      }
    }

    if (ped.priceHearts && ped.priceHearts > 0) {
      if (!fromConfirm) return;
      const useShields = p.onlyShieldHearts || p.maxRedHearts < ped.priceHearts * 2;
      if (useShields) {
        const shieldCost = ped.priceHearts === 1 ? 4 : 6; // Fair 2 or 3 full shields (Agent 7 & 10)!
        if (p.shieldHearts <= shieldCost) {
          this.audio.playError();
          this.addFloatingText(ped.x, ped.y - 20, 'ZU WENIG SCHILD!', '#3ad7f2', 0.95);
          return;
        }
        p.shieldHearts -= shieldCost;
      } else {
        const redCost = ped.priceHearts * 2;
        // Prevents Mercy-Shield Exploit (must have >= 1 half-heart/shield left after deal!)
        const redAfter = Math.min(p.redHearts, p.maxRedHearts - redCost);
        if (redAfter + p.shieldHearts <= 0) {
          this.audio.playError();
          this.addFloatingText(ped.x, ped.y - 20, 'WÄRE TÖDLICH!', '#ef3f51', 0.95);
          return;
        }
        p.maxRedHearts -= redCost;
        p.redHearts = redAfter;
      }
      if (this.room.type === 'pact') {
        this.floor.pactUsed = true;
      }
      this.triggerShake(0.22, 6);
      this.spawnBurst(ped.x, ped.y, '#ef3f51', 18, 130, 'droplet');
    }

    // Choice Pedestals (Choice Treasure / Allianz Vault / Mutation Lab): vanish sibling pedestals!
    if (ped.choiceGroup !== undefined) {
      for (const other of this.room.pedestals) {
        if (other.id !== ped.id && other.choiceGroup === ped.choiceGroup && !other.taken) {
          other.taken = true;
          this.spawnBurst(other.x, other.y, '#46e83a', 14, 110, 'spark');
        }
      }
      if (this.room.type === 'mutation_lab') {
        for (const m of this.room.machines) {
          if (m.kind === 'mutator_pod' && !m.broken) {
            m.broken = true;
            this.spawnBurst(m.x, m.y, '#c46bff', 12, 100, 'shard');
          }
        }
      }
    }

    p.pedestalCooldown = 0.85;
    const isFreshPedestal = !ped.alreadyScored;
    const pickedPassiveDef = ped.itemKind === 'passive' ? PASSIVE_BY_ID[ped.itemId] : undefined;
    if (isFreshPedestal) {
      this.score += 120;
      this.checkRivalBeaten();
    }
    recordSeenItem(this.meta, ped.itemId);
    this.audio.playPickup('item');
    this.spawnBurst(ped.x, ped.y, '#46e83a', 20, 145, 'spark');

    if (isFreshPedestal) {
      const addedUg = pickedPassiveDef?.doseUg ?? 180;
      p.tripDoseUg = (p.tripDoseUg ?? 150) + addedUg;
      this.tripRushTimer = Math.max(this.tripRushTimer, 1.8);
      this.zoomPunch = Math.max(this.zoomPunch, 0.045);
      this.audio.playDrugRush();
      this.audio.setTripDose(p.tripDoseUg);
      this.spawnBurst(ped.x, ped.y, '#ff47d1', 14, 155, 'spark');
      this.addFloatingText(ped.x, ped.y - 36, `💊 BALLERT REIN!! +${addedUg}µg!`, '#ff47d1', 1.28);
      if (!pickedPassiveDef?.cursedTradeoff && this.rng.chance(0.65)) {
        this.addSpeechBubble(p.x, p.y - 34, pickRandom(DRUG_RUSH_QUOTES), true, 'vex');
      }
    }

    if (ped.itemKind === 'passive') {
      ped.taken = true;
      const def = pickedPassiveDef;
      if (def) {
        p.pickupAnim = { iconKey: def.iconKey, color: def.color, quality: def.quality, timer: 0.72, maxTimer: 0.72 };
      }
      this.applyPassiveItem(ped.itemId, false);
    } else {
      const def = ACTIVE_BY_ID[ped.itemId];
      const oldActive = p.activeItemId;
      const oldCharge = p.activeCharge;
      const newCharge = ped.storedCharge !== undefined ? ped.storedCharge : def.maxCharge;

      p.activeItemId = ped.itemId;
      p.activeCharge = newCharge;
      p.pickupAnim = { iconKey: def.iconKey, color: def.color, quality: def.quality, timer: 0.72, maxTimer: 0.72 };

      // IN-PLACE Active Item Swap (Agent 3 & 10 Fix — ZERO pedestal staircase, ZERO infinite charge/score or free Shop reroll!)
      if (oldActive && oldActive !== ped.itemId) {
        ped.itemId = oldActive;
        ped.storedCharge = oldCharge;
        ped.priceCoins = undefined;
        ped.priceHearts = undefined;
        ped.choiceGroup = undefined;
        ped.alreadyScored = true;
        ped.isDroppedActive = true;
        ped.isCursedSlot = false;
        ped.taken = false;
      } else {
        ped.taken = true;
      }

      this.callbacks.onToast({
        title: def.name,
        subtitle: def.subtitle,
        quote: def.quote,
        quality: def.quality,
        duration: 3.1,
      });
    }
    this.callbacks.onStateDirty();
  }

  private applyPassiveItem(itemId: string, silent: boolean): void {
    const def = PASSIVE_BY_ID[itemId];
    if (!def) return;
    const p = this.player;
    p.passiveIds.push(itemId);
    recordSeenItem(this.meta, itemId);
    if (p.passiveIds.length >= 6) this.grantAchievement('ach_synergy_6');

    if (def.mutation && !p.mutations.includes(def.mutation)) {
      p.mutations.push(def.mutation);
    }
    // Combinable Weapon Overrides (Agent 6): adds instead of overwriting!
    if (def.weaponOverride && !p.weaponOverrides.includes(def.weaponOverride)) {
      p.weaponOverrides.push(def.weaponOverride);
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
      if (s.holyMantle) {
        p.synergy.holyMantle = true;
        p.holyMantleReady = true;
      }
      if (s.phdSyringes) {
        p.synergy.phdSyringes = true;
        (Object.keys(p.identifiedSyringes) as SyringeColorId[]).forEach((c) => {
          p.identifiedSyringes[c] = true;
        });
      }
      if (s.doubleBattery) p.synergy.doubleBattery = true;
      if (s.shopDiscount) p.synergy.shopDiscount = true;
      if (s.shrinkHitbox) {
        p.synergy.shrinkHitbox = true;
        p.radius = Math.max(7, p.radius - 2.2);
      }
      // v4.0 Cursed Tradeoffs, Hyper Items & New Character Gimmicks
      if (s.glassGod) p.synergy.glassGod = true;
      if (s.adhsDrip) p.synergy.adhsDrip = true;
      if (s.blackHoleGut) p.synergy.blackHoleGut = true;
      if (s.bloodTax) p.synergy.bloodTax = true;
      if (s.mirrorBrain) p.synergy.mirrorBrain = true;
      if (s.vomitCannon) p.synergy.vomitCannon = true;
      if (s.greedCrown) p.synergy.greedCrown = true;
      if (s.rustBorrow) {
        p.synergy.rustBorrow = true;
        p.synergy.piercing = true;
      }
      if (s.discoOrbital) p.synergy.discoOrbital = true;
      if (s.poopMortar) p.synergy.poopMortar = true;
      if (s.quantumClone) {
        p.synergy.quantumClone = true;
        p.cloneX = p.x - p.facingX * 22;
        p.cloneY = p.y - p.facingY * 22;
      }
      if (s.warpBoots) p.synergy.warpBoots = true;
      if (s.sineLsd) p.synergy.sineLsd = true;
      if (s.twinClaws) p.synergy.twinClaws = true;
      if (s.blinkShockRing) p.synergy.blinkShockRing = true;
      // v5.0 1000µg Psychedelic Substances
      if (s.egoDeath) p.synergy.egoDeath = true;
      if (s.acidBlotter) p.synergy.acidBlotter = true;
      if (s.shroomSpores) p.synergy.shroomSpores = true;
      if (s.cosmicLean) p.synergy.cosmicLean = true;
      if (s.pinealBurst) p.synergy.pinealBurst = true;
      if (s.stardustRush) p.synergy.stardustRush = true;
    }

    const deltas: Array<{ text: string; color: string }> = [];
    if (def.stats) {
      const st = def.stats;
      if (st.maxRedHearts) {
        if (p.onlyShieldHearts) p.shieldHearts = Math.min(this.maxShieldHearts(), p.shieldHearts + st.maxRedHearts);
        else {
          p.maxRedHearts = Math.min(16, p.maxRedHearts + st.maxRedHearts);
          p.redHearts = Math.min(p.maxRedHearts, p.redHearts + st.maxRedHearts);
        }
        deltas.push({
          text: p.onlyShieldHearts ? `+${st.maxRedHearts / 2} SCHILD` : `+${st.maxRedHearts / 2} ❤`,
          color: p.onlyShieldHearts ? '#3ad7f2' : '#ef3f51',
        });
      }
      if (st.healRed && !p.onlyShieldHearts) p.redHearts = Math.min(p.maxRedHearts, p.redHearts + st.healRed);
      if (st.shieldHearts) {
        p.shieldHearts = Math.min(this.maxShieldHearts(), p.shieldHearts + st.shieldHearts);
        deltas.push({ text: `+${st.shieldHearts / 2} SCHILD`, color: '#3ad7f2' });
      }
      if (st.damage) {
        p.damage = Math.max(0.8, p.damage + st.damage);
        deltas.push({ text: `${st.damage > 0 ? '+' : ''}${st.damage.toFixed(1)} DMG`, color: st.damage > 0 ? '#ffe03d' : '#ff7e29' });
      }
      if (st.damageMult) {
        p.damage = Math.max(0.8, p.damage * st.damageMult);
        deltas.push({
          text: `×${Number(st.damageMult.toFixed(2))} DMG`,
          color: st.damageMult >= 1 ? '#ffe03d' : '#ff7e29',
        });
      }
      if (st.fireRate) {
        p.fireRate = Math.max(1.1, p.fireRate + st.fireRate);
        deltas.push({ text: `${st.fireRate > 0 ? '+' : ''}${st.fireRate.toFixed(1)} FEUER`, color: st.fireRate > 0 ? '#9aff4d' : '#ff7e29' });
      }
      if (st.shotSpeed) {
        p.shotSpeed = Math.max(185, p.shotSpeed + st.shotSpeed);
        deltas.push({ text: `${st.shotSpeed > 0 ? '+' : ''}${st.shotSpeed} SHOT`, color: st.shotSpeed > 0 ? '#b7ff4a' : '#ff7e29' });
      }
      if (st.range) {
        p.range = Math.max(110, p.range + st.range);
        deltas.push({ text: `${st.range > 0 ? '+' : ''}${st.range} RNG`, color: st.range > 0 ? '#b7ff4a' : '#ff7e29' });
      }
      if (st.moveSpeed) {
        p.moveSpeed = Math.max(92, Math.min(235, p.moveSpeed + st.moveSpeed));
        deltas.push({ text: `${st.moveSpeed > 0 ? '+' : ''}${st.moveSpeed} SPD`, color: st.moveSpeed > 0 ? '#6beeff' : '#ff7e29' });
      }
      if (st.luck) {
        p.luck += st.luck;
        deltas.push({ text: `${st.luck > 0 ? '+' : ''}${st.luck} GLÜCK`, color: st.luck > 0 ? '#9aff4d' : '#ff7e29' });
      }
      if (st.projectileSize) p.projectileSize = Math.min(14, p.projectileSize + st.projectileSize);
      if (st.knockback) p.knockback += st.knockback;
      if (st.coins) {
        p.coins += st.coins;
        deltas.push({ text: `+${st.coins} ◉`, color: '#f4cc3e' });
      }
      if (st.bombs) {
        p.bombs += st.bombs;
        deltas.push({ text: `+${st.bombs} BOMBE${st.bombs > 1 ? 'N' : ''}`, color: '#ff7e29' });
      }
      if (st.keys) {
        p.keys += st.keys;
        deltas.push({ text: `+${st.keys} ZELLE${st.keys > 1 ? 'N' : ''}`, color: '#3ad7f2' });
      }
    }

    // Enforce Cursed Glass God 2-Heart/2-Shield cap (applies to Klon-Drohne 09 too!)
    if (p.synergy.glassGod) {
      if (p.onlyShieldHearts) {
        p.shieldHearts = Math.min(p.shieldHearts, 4);
      } else {
        p.maxRedHearts = Math.min(p.maxRedHearts, 4);
        p.redHearts = Math.min(p.redHearts, p.maxRedHearts);
      }
    }

    if (!silent) {
      deltas.slice(0, 3).forEach((d, idx) => {
        this.addFloatingText(p.x, p.y - 30 - idx * 18, d.text, d.color, 1.0);
      });
      if (def.cursedTradeoff) {
        this.edgeFlashColor = '#c46bff';
        this.edgeFlashTimer = 0.36;
        this.spawnBurst(p.x, p.y, '#c46bff', 22, 155, 'spark');
        this.addSpeechBubble(p.x, p.y - 34, pickRandom(CURSED_PICKUP_QUOTES), true, 'vex');
      }
      const setHint = this.formatTransformationProgress(def.tags, 0);
      const toastSubtitle = setHint ? `${def.subtitle} · ${setHint}` : def.subtitle;
      this.callbacks.onToast({
        title: def.name,
        subtitle: toastSubtitle,
        quote: def.quote,
        quality: def.quality,
        duration: 3.1,
      });
    }

    // Check 3-Item Transformations (Agent 6)!
    this.checkTransformations();
  }

  private checkTransformations(): void {
    const p = this.player;
    const tagCounts: Record<TransformationId, number> = { cronenberg: 0, swarm: 0, cyborg: 0, cosmic: 0 };
    for (const id of p.passiveIds) {
      const def = PASSIVE_BY_ID[id];
      if (!def?.tags) continue;
      for (const t of def.tags) tagCounts[t]++;
    }

    for (const tid of ['cronenberg', 'swarm', 'cyborg', 'cosmic'] as TransformationId[]) {
      if (tagCounts[tid] >= 3 && !p.transformations.includes(tid)) {
        p.transformations.push(tid);
        const info = TRANSFORMATIONS[tid];
        if (tid === 'cosmic') {
          p.synergy.flying = true;
          p.shieldHearts = Math.min(this.maxShieldHearts(), p.shieldHearts + 4);
        } else if (tid === 'cyborg') {
          p.synergy.xray = true;
        }
        this.grantAchievement('ach_transform');
        this.whiteFlashTimer = 0.2;
        this.spawnBurst(p.x, p.y, info.color, 26, 170, 'spark');
        this.addSpeechBubble(p.x, p.y - 30, info.name, true, 'vex');
        this.audio.playSecretFound();
        this.callbacks.onToast({
          title: info.name,
          subtitle: info.subtitle,
          quote: info.quote,
          quality: 4,
          duration: 3.8,
        });
      }
    }
  }

  private lockRoomDoors(): void {
    for (const d of Object.values(this.room.doors)) {
      if (d) d.open = false;
    }
    this.triggerShake(0.1, 3);
    this.audio.playDoorSlam();
  }

  private checkRoomClearAndDoors(): void {
    if (!this.running || this.dyingPlayerTimer > 0 || this.dyingBoss) return;
    const r = this.room;

    // Surprise Mid-Fight Portal Rift Reinforcements for pure Rick & Morty ADHS action!
    if (r.reinforcementPending && !r.cleared && r.type === 'combat' && r.enemies.length > 0 && r.enemies.length <= 2) {
      r.reinforcementPending = false;
      const pool = DIMENSION_THEMES[this.floor.dimension].enemyPool;
      const count = this.floor.dimension === 1 ? 2 : 3;
      for (let i = 0; i < count; i++) {
        const kind = this.rng.pick(pool);
        const def = ENEMY_DEFS[kind];
        let sx = ROOM_WIDTH * 0.5;
        let sy = ROOM_HEIGHT * 0.5;
        let found = false;
        for (let tries = 0; tries < 14; tries++) {
          const cx = this.rng.float(TILE_SIZE + 28, ROOM_WIDTH - TILE_SIZE - 28);
          const cy = this.rng.float(TILE_SIZE + 28, ROOM_HEIGHT - TILE_SIZE - 28);
          if (Math.hypot(cx - this.player.x, cy - this.player.y) < 115) continue;
          if (!this.collidesTile(cx, cy, def.radius, Boolean(def.flying))) {
            sx = cx;
            sy = cy;
            found = true;
            break;
          }
        }
        const safe = found ? { x: sx, y: sy } : this.findSafeFloorPos(sx, sy, def.radius, Boolean(def.flying));
        const riftEnemy = spawnEnemyEntity(kind, safe.x, safe.y, this.floor.loopCount, this.rng, this.difficulty, undefined, 0.85);
        this.scaleSpawnedEnemyToBuild(riftEnemy);
        r.enemies.push(riftEnemy);
        this.wallPortals.push({ x: safe.x, y: safe.y, ttl: 0.85, maxTtl: 0.85, color: '#8eff4a' });
        this.spawnBurst(safe.x, safe.y, '#8eff4a', 12, 115, 'spark');
      }
      this.addFloatingText(ROOM_WIDTH * 0.5, 115, 'RISS-VERSTÄRKUNG!', '#8eff4a', 1.35);
      this.triggerShake(0.22, 5.5);
      this.audio.playPortalWarp();
      return;
    }

    if (r.type === 'glitch' && r.glitchWave === 1 && r.enemies.length === 0) {
      r.glitchWave = 2;
      const wave2 = createWaveEnemies(this.floor.dimension, this.floor.loopCount, 2, this.player.x, this.player.y, this.difficulty, this.rng);
      for (const we of wave2) this.scaleSpawnedEnemyToBuild(we);
      r.enemies.push(...wave2);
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
      this.syncRoomMusic();

      // Blorg drug_sampler ambush clears cleanly without double-granting room rewards/charges/blood-tax!
      if (r.shopAmbushActive) {
        r.shopAmbushActive = false;
        this.addFloatingText(this.player.x, this.player.y - 24, 'BAD TRIP ÜBERLEBT!', '#46e83a', 1.15);
        if (this.dyingPlayerTimer <= 0) this.saveAutoSnapshot();
        this.callbacks.onStateDirty();
        return;
      }

      const clearChance = this.player.charId === 'ferris_9000' ? 0.55 : 0.35;
      if ((r.type === 'combat' || r.type === 'warp_arena') && this.rng.chance(clearChance)) {
        const barkPool = this.player.charId === 'ferris_9000' ? FERRIS_RUST_BARKS : ROOM_CLEAR_QUOTES;
        this.addSpeechBubble(this.player.x, this.player.y - 30, this.pickPlayerBark(barkPool), true, 'vex');
      }

      // Recharge Active Item (+1, plus chance for +2 with Dual Battery / Rusty Cell!)
      if (this.player.activeItemId) {
        const adef = ACTIVE_BY_ID[this.player.activeItemId];
        if (adef && this.player.activeCharge < adef.maxCharge) {
          let add = 1;
          if (this.player.synergy.doubleBattery && this.rng.chance(0.5)) add++;
          else if (this.player.trinketId === 'tr_rusty_cell' && this.rng.chance(0.35)) add++;
          this.player.activeCharge = Math.min(adef.maxCharge, this.player.activeCharge + add);
        }
      }

      // Cursed Blood Tax: deduct 2 Smeckles on clearing combat/warp/glitch rooms (or 1 half-heart seizure!)
      if (this.player.synergy.bloodTax && (r.type === 'combat' || r.type === 'warp_arena' || r.type === 'glitch')) {
        if (this.player.coins >= 2) {
          this.player.coins -= 2;
          this.callbacks.onHudPulse('coin');
          this.addFloatingText(this.player.x, this.player.y - 26, '-2◉ STEUER!', '#ffe03d', 1.05);
        } else {
          this.player.invulnTimer = 0;
          this.addFloatingText(this.player.x, this.player.y - 34, 'FINANZAMT-PFÄNDUNG!', '#ef3f51', 1.15);
          this.damagePlayer(1, 'Finanzamt-Blutsteuer');
        }
      }

      if (r.type === 'glitch') {
        r.glitchWave = 3;
        const prize = rollItemFromPool('treasure', this.rng, this.usedItemIds, true, this.meta.unlockedAchievements, this.effectiveLuck());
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
          duration: 2.6,
        });
      } else if (r.type === 'warp_arena') {
        this.addHype(50);
        const prize = rollItemFromPool('treasure', this.rng, this.usedItemIds, true, this.meta.unlockedAchievements, this.effectiveLuck());
        const cx = r.vortexCenter?.x ?? ROOM_WIDTH * 0.5;
        const cy = r.vortexCenter?.y ?? ROOM_HEIGHT * 0.5;
        r.pedestals.push({
          id: allocEntityId(),
          x: cx,
          y: cy,
          itemKind: prize.itemKind,
          itemId: prize.itemId,
          taken: false,
        });
        this.spawnBurst(cx, cy, '#c46bff', 22, 155, 'spark');
        this.addFloatingText(cx, cy - 28, '+50 ADHS · WARP-BEUTE!', '#ffe03d', 1.2);
        this.callbacks.onToast({
          title: 'WARP-ARENA GEMEISTERT!',
          subtitle: '+50 ADHS & garantiertes Dimensions-Artefakt freigeschaltet!',
          quote: '„Vortex gezähmt — Zeit für den Hauptgewinn!“',
          duration: 2.7,
        });
      } else if (r.type === 'boss') {
        this.onBossRoomCleared();
      } else if (this.rng.chance(0.75 + this.effectiveLuck() * 0.04)) {
        spawnRoomReward(r, this.rng, this.effectiveLuck(), 5.5 * TILE_SIZE, 6.5 * TILE_SIZE, this.floor.dimension);
      }

      // Blood Chaos Mutator: guaranteed bonus pickup drop on room clear!
      if (r.mutator === 'blood_chaos') {
        spawnRoomReward(r, this.rng, this.effectiveLuck() + 2, ROOM_WIDTH * 0.5 + 26, ROOM_HEIGHT * 0.5 + 14, this.floor.dimension);
        this.addFloatingText(ROOM_WIDTH * 0.5, ROOM_HEIGHT * 0.5 - 24, 'CHAOS-BONUS-LOOT!', '#ff2e63', 1.05);
      }

      if (this.dyingPlayerTimer <= 0) {
        this.saveAutoSnapshot();
      }
      this.callbacks.onStateDirty();
    }

    // Generous Doorway Trigger (Agent 10 Fix — completely eliminates 3.5px deadzone!)
    if (this.doorCooldown > 0) return;
    const p = this.player;
    const doorX = DOOR_COL * TILE_SIZE + 20;
    const doorY = DOOR_ROW * TILE_SIZE + 20;
    const trig = TILE_SIZE + p.radius + 7;

    const checks: Array<{ dir: Dir; cond: boolean }> = [
      { dir: 'N', cond: p.y <= trig && Math.abs(p.x - doorX) < 26 },
      { dir: 'S', cond: p.y >= ROOM_HEIGHT - trig && Math.abs(p.x - doorX) < 26 },
      { dir: 'W', cond: p.x <= trig && Math.abs(p.y - doorY) < 26 },
      { dir: 'E', cond: p.x >= ROOM_WIDTH - trig && Math.abs(p.y - doorY) < 26 },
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
          this.callbacks.onHudPulse('key');
          this.audio.playPickup('key');
          this.addFloatingText(p.x, p.y - 16, 'ENTRIEGELT!', '#3ad7f2', 1.0);
          this.callbacks.onStateDirty();
        } else {
          this.doorCooldown = 0.65;
          this.addFloatingText(p.x, p.y - 16, 'BRAUCHT 1 ZELLE', '#3ad7f2', 0.95);
          this.audio.playError();
          return;
        }
      }

      if (door.open) {
        if (this.tutorialStep < 3) {
          this.tutorialStep = 3;
          this.meta.tutorialDone = true;
          saveMeta(this.meta);
        }
        this.enterAdjacentRoom(c.dir, door.targetKey);
        return;
      }
    }
  }

  private onBossRoomCleared(): void {
    const r = this.room;
    if (!this.tookDamageInBossRoom) {
      this.grantAchievement('ach_flawless_boss');
    }

    const bossDrop = rollItemFromPool('boss', this.rng, this.usedItemIds, false, this.meta.unlockedAchievements, this.effectiveLuck());
    r.pedestals.push({
      id: allocEntityId(),
      x: ROOM_WIDTH * 0.5,
      y: ROOM_HEIGHT * 0.64,
      itemKind: bossDrop.itemKind,
      itemId: bossDrop.itemId,
      taken: false,
    });

    r.portalExit = {
      x: ROOM_WIDTH * 0.5,
      y: ROOM_HEIGHT * 0.36,
      active: true,
      isLoopPortal: this.floor.dimension === 3,
    };
    this.portalEntryCooldown = 1.1;

    // Pact Room OR Allianz Vault (Angel counter-room if previous Pact was declined!)
    const brokerBonus = this.player.trinketId === 'tr_blood_cork' ? 0.2 : 0;
    const baseChance = this.floor.tookRedDamageOnFloor ? 0.32 : 0.9;
    if (this.rng.chance(Math.min(0.98, baseChance + brokerBonus))) {
      const wantAllianz = this.rng.chance(this.floor.allianzChance);
      const kind: 'pact' | 'allianz' = wantAllianz ? 'allianz' : 'pact';
      const dir = attachSpecialDealRoomToBoss(
        this.floor,
        kind,
        this.rng,
        this.usedItemIds,
        this.meta.unlockedAchievements,
        this.effectiveLuck()
      );
      if (dir) {
        this.audio.playSecretFound();
        this.addFloatingText(
          ROOM_WIDTH * 0.5,
          ROOM_HEIGHT * 0.24,
          kind === 'allianz' ? 'ALLIANZ-TRESOR OFFEN!' : 'PAKT-RAUM OFFEN!',
          kind === 'allianz' ? '#3ad7f2' : '#ff47d1',
          1.25
        );
        this.callbacks.onToast({
          title: kind === 'allianz' ? 'ALLIANZ-TRESOR GEÖFFNET!' : 'PAKT-RAUM GEÖFFNET!',
          subtitle:
            kind === 'allianz'
              ? 'Gratis Föderations-Tech! Wähle 1 von 2 Spitzen-Items'
              : 'Kosmischer Broker: Verbotene Tech gegen Herz-Container',
          quote: pickRandom(kind === 'allianz' ? ALLIANZ_GREETINGS : PACT_GREETINGS),
          duration: 3.4,
        });
      }
    }

    // Dimension 1 Boss Clear: intercepted [ZENSIERT] ANDRE radio teaser!
    if (this.floor.dimension === 1) {
      this.audio.playRadioStatic();
      this.callbacks.onToast({
        title: 'ABGEHÖRTER FUNK: ANDRE',
        subtitle: 'Dimension ANDRE-01 · Sicherheitsstufe [ZENSIERT]',
        quote: '„Netter Versuch im Keller, Vex — mein [ZENSIERT] wartet oben auf dich!“',
        duration: 3.8,
      });
    }
  }

  /**
   * Scales an enemy's HP cleanly against the player's accumulated permanent build power
   * so stacking 3-10 powerups still feels faster & flashier without 0.2s instamelts!
   */
  private scaleSpawnedEnemyToBuild(e: EnemyEntity): number {
    const power = this.computePlayerBuildPower();
    if (power <= 1.05) return 1;
    const def = ENEMY_DEFS[e.kind];
    // Balanced adaptive ceiling: trash mobs stay punchy (<=4.2x) while bosses & ANDRE stay genuinely epic (<=5.2x)!
    const mult = def.isBoss
      ? Math.min(5.2, Math.pow(power, 0.52))
      : Math.min(4.2, Math.pow(power, 0.62));
    const scaledMax = Math.max(e.maxHp, Math.round(e.maxHp * mult));
    const ratio = e.maxHp > 0 ? e.hp / e.maxHp : 1;
    e.maxHp = scaledMax;
    e.hp = Math.max(1, Math.round(scaledMax * ratio));
    return mult;
  }

  private scaleRoomToPlayerBuild(room: RoomData): void {
    if (room.cleared || room.enemies.length === 0) return;
    const power = this.computePlayerBuildPower();
    if (power <= 1.08) return;

    let maxAppliedMult = 1;
    for (const e of room.enemies) {
      const m = this.scaleSpawnedEnemyToBuild(e);
      if (m > maxAppliedMult) maxAppliedMult = m;
    }

    // Dynamic Champion promotions when player build power climbs (safely unstuck after radius bump!)
    if (room.type !== 'boss' && power >= 2.0) {
      const promoteBudget = power >= 4.5 ? 2 : 1;
      const nonChamps = room.enemies.filter((e) => !e.champion && !ENEMY_DEFS[e.kind].isBoss);
      const champPool: NonNullable<EnemyEntity['champion']>[] = ['red', 'cyan', 'green', 'violet', 'shadow'];
      let promoted = 0;
      for (const cand of nonChamps) {
        if (promoted >= promoteBudget) break;
        const champ = this.rng.pick(champPool);
        cand.champion = champ;
        const cMult = CHAMPION_INFO[champ].hpMult;
        // Blend champion bonus cleanly so promoted mobs never bloat into 11x HP sponges!
        const effectiveBonus = Math.min(cMult, 1.45);
        cand.maxHp = Math.round(cand.maxHp * effectiveBonus);
        cand.hp = cand.maxHp;
        cand.radius = Math.round(ENEMY_DEFS[cand.kind].radius * 1.15);
        if (champ === 'cyan') cand.shieldHits = 3;
        const canFly = Boolean(ENEMY_DEFS[cand.kind].flying);
        if (!canFly && this.collidesTile(cand.x, cand.y, cand.radius, false)) {
          const safe = this.findSafeFloorPos(cand.x, cand.y, cand.radius, false);
          cand.x = safe.x;
          cand.y = safe.y;
        }
        promoted++;
      }
    }

    // Keep Boss HP bar totalMaxHp cleanly synchronized with adaptively scaled boss HP!
    if (room.type === 'boss') {
      room.bossTotalMaxHp = room.enemies.reduce((sum, b) => sum + (ENEMY_DEFS[b.kind].isBoss ? b.maxHp : 0), 0);
    }

    if (maxAppliedMult >= 1.55) {
      this.addFloatingText(
        ROOM_WIDTH * 0.5,
        104,
        `⚡ MULTIVERSUM KONTERT ×${maxAppliedMult.toFixed(1).replace('.', ',')}!`,
        '#ff47d1',
        1.08
      );
    }
  }

  private enterAdjacentRoom(dir: Dir, targetKey: string): void {
    const prevRoom = this.room;
    const nextRoom = this.floor.rooms[targetKey];
    if (!nextRoom) return;

    // Symmetrically unlock & unhide return door (Agent 3 & 10 Fix — zero one-way secret/treasure traps!)
    const oppDir = DIR_OFFSET[dir].opp;
    const backDoor = nextRoom.doors[oppDir];
    if (backDoor) {
      backDoor.hidden = false;
      backDoor.locked = false;
      if (nextRoom.cleared) backDoor.open = true;
    }

    const wasVisited = nextRoom.visited;
    this.currentRoomKey = targetKey;
    nextRoom.visited = true;
    if (!wasVisited && !nextRoom.cleared && nextRoom.enemies.length > 0) {
      this.scaleRoomToPlayerBuild(nextRoom);
    }
    this.player.roomDamageBoost = 0;
    this.player.blinkActiveTimer = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.holyMantleReady = this.player.synergy.holyMantle;
    this.activeInspect = null;
    this.lastInspectSig = '';
    this.callbacks.onInspectChange(null);
    this.clearTransientRoomEntities();

    const doorX = DOOR_COL * TILE_SIZE + 20;
    const doorY = DOOR_ROW * TILE_SIZE + 20;
    let spawnX = doorX;
    let spawnY = doorY;
    if (dir === 'N') {
      spawnX = doorX;
      spawnY = ROOM_HEIGHT - TILE_SIZE - 30;
    } else if (dir === 'S') {
      spawnX = doorX;
      spawnY = TILE_SIZE + 30;
    } else if (dir === 'W') {
      spawnX = ROOM_WIDTH - TILE_SIZE - 30;
      spawnY = doorY;
    } else {
      spawnX = TILE_SIZE + 30;
      spawnY = doorY;
    }
    const safeSpawn = this.findSafeFloorPos(spawnX, spawnY, this.player.radius, this.player.synergy.flying);
    this.player.x = safeSpawn.x;
    this.player.y = safeSpawn.y;
    this.player.lastSafeX = safeSpawn.x;
    this.player.lastSafeY = safeSpawn.y;
    this.player.sawX = safeSpawn.x;
    this.player.sawY = safeSpawn.y;
    this.player.cloneX = safeSpawn.x - 18;
    this.player.cloneY = safeSpawn.y + 10;

    this.transition = { prevRoom, dir, progress: 0 };
    this.doorCooldown = 0.34;

    if (nextRoom.enemies.length > 0) {
      if (!nextRoom.cleared) this.lockRoomDoors();
      // Reset spawn grace on entry & ensure no enemy starts embedded or ambushes the player's doorway!
      for (const e of nextRoom.enemies) {
        const def = ENEMY_DEFS[e.kind];
        const canFly = Boolean(def.flying);
        e.spawnGrace = def.isBoss ? 0.85 : this.getStepScale().grace;
        if (!canFly && this.collidesTile(e.x, e.y, e.radius, false)) {
          const safe = this.findSafeFloorPos(e.x, e.y, e.radius, false);
          e.x = safe.x;
          e.y = safe.y;
        }
        if (!def.isBoss && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 115) {
          const distNow = Math.hypot(e.x - this.player.x, e.y - this.player.y);
          const awayAng =
            distNow > 1
              ? Math.atan2(e.y - this.player.y, e.x - this.player.x)
              : Math.atan2(ROOM_HEIGHT * 0.5 - this.player.y, ROOM_WIDTH * 0.5 - this.player.x);
          const candidates: Array<{ x: number; y: number }> = [
            { x: this.player.x + Math.cos(awayAng) * 145, y: this.player.y + Math.sin(awayAng) * 145 },
            { x: ROOM_WIDTH - this.player.x, y: ROOM_HEIGHT - this.player.y },
            { x: ROOM_WIDTH * 0.5, y: ROOM_HEIGHT * 0.5 },
            { x: TILE_SIZE + 60, y: ROOM_HEIGHT - TILE_SIZE - 60 },
            { x: ROOM_WIDTH - TILE_SIZE - 60, y: TILE_SIZE + 60 },
            { x: TILE_SIZE + 60, y: TILE_SIZE + 60 },
            { x: ROOM_WIDTH - TILE_SIZE - 60, y: ROOM_HEIGHT - TILE_SIZE - 60 },
          ];
          let relocated = false;
          for (const cand of candidates) {
            const safe = this.findSafeFloorPos(cand.x, cand.y, e.radius, canFly);
            if (Math.hypot(safe.x - this.player.x, safe.y - this.player.y) >= 125) {
              e.x = safe.x;
              e.y = safe.y;
              relocated = true;
              break;
            }
          }
          if (!relocated) {
            let bestPos = this.findSafeFloorPos(ROOM_WIDTH * 0.5, ROOM_HEIGHT * 0.5, e.radius, canFly);
            let bestDist = Math.hypot(bestPos.x - this.player.x, bestPos.y - this.player.y);
            for (let row = 2; row < ROOM_ROWS - 2; row++) {
              for (let col = 2; col < ROOM_COLS - 2; col++) {
                const tx = col * TILE_SIZE + TILE_SIZE * 0.5;
                const ty = row * TILE_SIZE + TILE_SIZE * 0.5;
                const d = Math.hypot(tx - this.player.x, ty - this.player.y);
                if (d > bestDist && !this.collidesTile(tx, ty, e.radius, canFly)) {
                  bestDist = d;
                  bestPos = { x: tx, y: ty };
                }
              }
            }
            e.x = bestPos.x;
            e.y = bestPos.y;
          }
        }
      }
      if (nextRoom.type === 'boss') {
        this.tookDamageInBossRoom = false;
        const bKind = this.floor.bossKind;
        const isAndre = bKind === 'boss_andre';
        const isArmin = bKind === 'boss_armin';
        const bName = isAndre
          ? 'ANDRE — GOTT DER PEPTIDE & ANABOLIKA'
          : isArmin
            ? 'ARMIN — DER HIPPIE-PREDIGER'
            : ENEMY_DEFS[bKind].name;
        this.bossIntroTimer = isAndre ? 1.75 : isArmin ? 1.6 : 1.3;
        if (isAndre) {
          this.audio.playAndreRoar();
          this.triggerShake(0.45, 9);
          this.addSpeechBubble(ROOM_WIDTH * 0.5, 145, pickRandom(ANDRE_PHASE1_QUOTES), false, 'andre');
        } else if (isArmin) {
          this.audio.playPraiseChoir();
          this.triggerShake(0.32, 6.5);
          this.addSpeechBubble(ROOM_WIDTH * 0.5, 145, pickRandom(ARMIN_INTRO_QUOTES), false, 'armin');
        } else {
          this.audio.playBossIntro();
        }
        this.callbacks.onBossIntro(bName, bKind);
      } else if (nextRoom.type === 'warp_arena') {
        if (!this.shopGreetingShown.has(nextRoom.key)) {
          this.shopGreetingShown.add(nextRoom.key);
          const mutInfo = nextRoom.mutator ? MUTATOR_INFO[nextRoom.mutator] : null;
          this.callbacks.onToast({
            title: mutInfo ? `WARP-ARENA · ${mutInfo.name}` : 'WARP-ARENA!',
            subtitle: mutInfo
              ? `Zentraler Gravity-Vortex aktiv! ${mutInfo.desc}`
              : 'Zentraler Gravity-Vortex! Überlebe für +50 ADHS & ein Bonus-Artefakt!',
            quote: '„Schwerkraft im Mixer — bloß nicht reinziehen lassen!“',
            duration: 2.9,
          });
        }
        if (Math.random() < 0.55) {
          const barker = nextRoom.enemies[Math.floor(Math.random() * nextRoom.enemies.length)];
          if (barker) {
            this.addSpeechBubble(barker.x, barker.y - 24, this.pickEnemyBark(ENEMY_BARK_QUOTES), false, 'enemy');
          }
        }
      } else {
        if (nextRoom.mutator && !this.shopGreetingShown.has(`mut_${nextRoom.key}`)) {
          this.shopGreetingShown.add(`mut_${nextRoom.key}`);
          const mutInfo = MUTATOR_INFO[nextRoom.mutator];
          this.callbacks.onToast({
            title: `MUTATOR: ${mutInfo.name}`,
            subtitle: mutInfo.desc,
            duration: 2.5,
          });
        }
        if (nextRoom.type === 'combat' && Math.random() < 0.55) {
          const barker = nextRoom.enemies[Math.floor(Math.random() * nextRoom.enemies.length)];
          if (barker) {
            this.addSpeechBubble(barker.x, barker.y - 24, this.pickEnemyBark(ENEMY_BARK_QUOTES), false, 'enemy');
          }
        }
      }
    } else {
      if (nextRoom.type === 'shop') {
        this.addSpeechBubble(2.8 * TILE_SIZE, 2.75 * TILE_SIZE - 26, pickRandom(SHOP_GREETINGS), false, 'blorg');
        if (!this.shopGreetingShown.has(nextRoom.key)) {
          this.shopGreetingShown.add(nextRoom.key);
          this.callbacks.onToast({
            title: 'BLORGS SCHMUGGEL-SHOP',
            subtitle: 'Nähere dich Waren für Infos & Kauf-Button',
            quote: pickRandom(SHOP_GREETINGS),
            duration: 2.6,
          });
        }
      } else if (nextRoom.type === 'arcade' && !this.shopGreetingShown.has(nextRoom.key)) {
        this.shopGreetingShown.add(nextRoom.key);
        this.callbacks.onToast({
          title: 'MULTIVERSUMS-SPIELHALLE',
          subtitle: 'Blutspende-Automat & Blorgs Slot-Automat!',
          quote: pickRandom(ARCADE_GREETINGS),
          duration: 2.6,
        });
      } else if (nextRoom.type === 'mutation_lab' && !this.shopGreetingShown.has(nextRoom.key)) {
        this.shopGreetingShown.add(nextRoom.key);
        this.callbacks.onToast({
          title: 'MUTATIONS-LABOR',
          subtitle: 'Wähle 1 von 2 VERFLUCHTEN Items — oder zerschmettere die Kapsel für +45 ADHS & +7◉!',
          quote: '„Zweimal überlegen? Pff, erst schlucken, dann mutieren!“',
          duration: 3.0,
        });
      } else if (nextRoom.type === 'flea_market' && !this.shopGreetingShown.has(nextRoom.key)) {
        this.shopGreetingShown.add(nextRoom.key);
        this.callbacks.onToast({
          title: 'GALAKTISCHER FLOHMARKT',
          subtitle: 'Schrott-Schmelzofen (6◉) & billige Chaos-Deals!',
          quote: '„Alles leicht radioaktiv, dafür unschlagbar günstig!“',
          duration: 2.8,
        });
      } else if (nextRoom.type === 'pact' && !this.shopGreetingShown.has(nextRoom.key)) {
        this.shopGreetingShown.add(nextRoom.key);
        this.callbacks.onToast({
          title: 'DER KOSMISCHE BROKER',
          subtitle: 'Lehnst du ab, steigt die Chance auf den kostenlosen Allianz-Tresor!',
          quote: pickRandom(PACT_GREETINGS),
          duration: 3.0,
        });
      } else if (nextRoom.type === 'allianz' && !this.shopGreetingShown.has(nextRoom.key)) {
        this.shopGreetingShown.add(nextRoom.key);
        this.callbacks.onToast({
          title: 'ALLIANZ-TRESOR',
          subtitle: 'Wähle 1 von 2 Spitzen-Items — komplett kostenlos!',
          quote: pickRandom(ALLIANZ_GREETINGS),
          duration: 2.8,
        });
      } else if (nextRoom.type === 'treasure' && !this.shopGreetingShown.has(nextRoom.key)) {
        this.shopGreetingShown.add(nextRoom.key);
        this.callbacks.onToast({
          title: 'SCHATZKAMMER',
          subtitle: nextRoom.pedestals.length > 1 ? 'Wahl-Kammer: Nimm 1 von 2 Items!' : 'Gratis Dimensions-Artefakt',
          duration: 2.0,
        });
      } else if (nextRoom.type === 'glitch' && nextRoom.glitchWave === 0 && !this.shopGreetingShown.has(nextRoom.key)) {
        this.shopGreetingShown.add(nextRoom.key);
        this.callbacks.onToast({
          title: 'GLITCH-ARENA',
          subtitle: 'Vorsicht: Die Truhe startet 2 Gegnerwellen für ein Bonus-Item!',
          duration: 2.6,
        });
      }
    }

    this.audio.setTripDose(this.player.tripDoseUg ?? 150);
    this.syncRoomMusic();
    this.saveAutoSnapshot();
    this.callbacks.onStateDirty();
  }

  private startDimensionWarp(): void {
    this.portalWarpTimer = 0.52;
    this.audio.playPortalWarp();
    this.spawnBurst(this.player.x, this.player.y, '#46e83a', 20, 140, 'spark');
  }

  private completeDimensionWarp(): void {
    if (!this.running) return;
    // Track declined Pact for next floor's Allianz Vault!
    if (this.floor.pactSpawned && !this.floor.pactUsed) {
      this.declinedPactFloors++;
    }
    if (this.floor.dimension < 3) {
      const nextDim = (this.floor.dimension + 1) as DimensionId;
      this.score += Math.round(350 * (this.difficulty === 'chaos' ? 1.5 : 1));
      this.checkRivalBeaten();
      this.buildFloor(nextDim, this.floor.loopCount);
      this.audio.setTripDose(this.player.tripDoseUg ?? 150);
      this.syncRoomMusic();
      this.saveAutoSnapshot();
      this.callbacks.onStateDirty();
      this.audio.playRadioStatic();
      if (nextDim === 2) {
        this.callbacks.onToast({
          title: 'STUFE 2/3 · ESKALATION!',
          subtitle: `DIMENSION ${this.floor.code} · Härtere Gegner, mehr Champions & 1❤-Bosse!`,
          quote: pickRandom(ANDRE_RADIO_DIM2),
          duration: 3.6,
        });
      } else {
        this.callbacks.onToast({
          title: 'STUFE 3/3 · ELDEN-RING-HÄRTE!',
          subtitle: `DIMENSION ${this.floor.code} · 45 % Champions, 1❤-Treffer & PEPTID-GOTT ANDRE!`,
          quote: pickRandom(ANDRE_RADIO_DIM3),
          duration: 3.8,
        });
      }
    } else {
      this.finishRunEnd(true);
    }
  }

  private finishRunEnd(won: boolean): void {
    this.running = false;
    this.audio.setMusicContext('off');
    // Crucial Agent 10 fix: ALWAYS clear snapshot on run end (eliminates Infinite-Victory Exploit)!
    clearRunSnapshot();
    this.callbacks.onInspectChange(null);

    if (won) {
      this.score += Math.round(1000 * (this.floor.loopCount + 1) * (this.difficulty === 'chaos' ? 1.5 : 1));
      this.meta.totalWins++;
      this.grantAchievement('ach_win');
      if (this.difficulty === 'chaos') this.grantAchievement('ach_chaos_win');
      this.audio.playVictory();
    }

    this.checkRivalBeaten();

    if (this.isDaily) {
      const today = getDailyDateKey();
      if (this.meta.dailyBestDate !== today || this.score > this.meta.dailyBestScore) {
        this.meta.dailyBestDate = today;
        this.meta.dailyBestScore = this.score;
      }
    }

    const newUnlocks = checkCharacterUnlocks(this.meta);
    pushRunHistory(this.meta, {
      date: getDailyDateKey(),
      charId: this.player.charId,
      won,
      score: this.score,
      kills: this.kills,
      elapsedSec: Math.round(this.elapsedSec),
      dimension: this.floor.dimension,
      loopCount: this.floor.loopCount,
      seedText: this.seedText,
      difficulty: this.difficulty,
      killerName: won ? undefined : this.killerName,
      passiveIds: [...this.player.passiveIds],
    });

    const summary: RunEndSummary = {
      won,
      seedText: this.seedText,
      isDaily: this.isDaily,
      difficulty: this.difficulty,
      rival: this.rival,
      score: this.score,
      kills: this.kills,
      elapsedSec: Math.round(this.elapsedSec),
      dimension: this.floor.dimension,
      loopCount: this.floor.loopCount,
      itemsCount: this.player.passiveIds.length + (this.player.activeItemId ? 1 : 0),
      passiveIds: [...this.player.passiveIds],
      charId: this.player.charId,
      killerName: won ? undefined : this.killerName,
      deathQuote: won ? undefined : this.pickDeathQuote(DEATH_QUOTES),
      newUnlocks,
    };

    if (won) this.callbacks.onVictory(summary);
    else this.callbacks.onGameOver(summary);
  }

  private checkRivalBeaten(): void {
    if (this.rival && !this.rival.beaten && this.score > this.rival.rivalScore) {
      this.rival.beaten = true;
      this.audio.playSecretFound();
      this.callbacks.onToast({
        title: `REKORD GEKNACKT!`,
        subtitle: `Du hast ${this.rival.rivalName} (${this.rival.rivalScore} Pkt.) überholt!`,
        duration: 3.2,
      });
    }
  }

  private grantAchievement(id: string): void {
    const name = unlockAchievement(this.meta, id);
    if (name) {
      this.callbacks.onToast({
        title: `ERFOLG: ${name}`,
        subtitle: 'Neuer Meilenstein im Kompendium freigeschaltet!',
        duration: 3.0,
      });
    }
  }

  private handlePossibleUnlocks(): void {
    const newly = checkCharacterUnlocks(this.meta);
    for (const id of newly) {
      this.callbacks.onToast({
        title: 'NEUER CHARAKTER!',
        subtitle: getUnlockLabel(id),
        quote: CHARACTERS[id].quote,
        duration: 3.6,
      });
      this.audio.playPickup('item');
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].ttl -= dt;
      if (this.beams[i].ttl <= 0) this.beams.splice(i, 1);
    }
    const holdPortals = this.room.enemies.some(
      (e) =>
        e.telegraphType === 'portal' &&
        e.telegraphTimer > 0 &&
        (this.stasisTimer > 0 || e.stunTimer > 0 || e.freezeTimer > 0)
    );
    for (let i = this.wallPortals.length - 1; i >= 0; i--) {
      if (!holdPortals) this.wallPortals[i].ttl -= dt;
      if (this.wallPortals[i].ttl <= 0) this.wallPortals.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 3.8;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.ttl -= dt;
      if (pt.ttl <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (pt.shape === 'ring') {
        pt.size += dt * 165;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.gravity && pt.z !== undefined && pt.vz !== undefined) {
        pt.vz -= pt.gravity * dt;
        pt.z += pt.vz * dt;
        if (pt.z < 0) {
          pt.z = 0;
          pt.vz = -pt.vz * 0.42;
          pt.vx *= 0.65;
          pt.vy *= 0.65;
        }
      }
      if (pt.rot !== undefined && pt.vRot !== undefined) pt.rot += pt.vRot * dt;
      pt.vx *= Math.pow(0.18, dt);
      pt.vy *= Math.pow(0.18, dt);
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
    for (let i = this.speechBubbles.length - 1; i >= 0; i--) {
      const sb = this.speechBubbles[i];
      sb.ttl -= dt;
      if (sb.ttl <= 0) {
        this.speechBubbles.splice(i, 1);
        continue;
      }
      if (sb.followPlayer) {
        sb.x = this.player.x;
        sb.y = this.player.y - 30;
      }
    }
  }

  private addDecal(
    x: number,
    y: number,
    radius: number,
    color: string,
    kind: FloorDecal['kind'],
    alpha = 0.36
  ): void {
    const r = this.room;
    r.decals.push({ x, y, radius, color, kind, seed: Math.random() * 1000, alpha });
    if (r.decals.length > 55) r.decals.shift();
  }

  private addSpeechBubble(
    x: number,
    y: number,
    text: string,
    followPlayer = false,
    speaker: SpeechBubbleWorld['speaker'] = 'vex'
  ): void {
    this.speechBubbles.push({ x, y, text, ttl: 1.75, maxTtl: 1.75, followPlayer, speaker });
    if (this.speechBubbles.length > 2) this.speechBubbles.shift();
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number,
    shape: ParticleShape = 'circle'
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.7) * speed;
      const hasGrav = shape === 'shard' || shape === 'droplet';
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        z: hasGrav ? 6 : undefined,
        vz: hasGrav ? 60 + Math.random() * 85 : undefined,
        gravity: hasGrav ? 340 : undefined,
        size: shape === 'shard' ? 3.5 + Math.random() * 4 : 2.8 + Math.random() * 3.5,
        color,
        shape,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
        outline: shape !== 'spark',
        ttl: 0.24 + Math.random() * 0.24,
        maxTtl: 0.48,
      });
    }
  }

  private spawnDirectionalBurst(x: number, y: number, dirAng: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = dirAng + (Math.random() - 0.5) * 0.9;
      const s = (0.45 + Math.random() * 0.65) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        z: 8,
        vz: 45 + Math.random() * 60,
        gravity: 340,
        size: 3 + Math.random() * 2.8,
        color,
        shape: 'droplet',
        outline: true,
        ttl: 0.26,
        maxTtl: 0.26,
      });
    }
  }

  private addFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    const p = this.player;
    let fy = y;
    if (p && Math.hypot(x - p.x, fy - p.y) < 28) {
      fy = p.y - 30;
    }
    for (let attempt = 0; attempt < 4; attempt++) {
      const overlaps = this.floatingTexts.some(
        (ft) => Math.abs(ft.x - x) < 62 && Math.abs(ft.y - fy) < 20
      );
      if (!overlaps) break;
      fy = Math.max(TILE_SIZE + 14, fy - 18);
    }
    fy = Math.max(TILE_SIZE + 14, fy);

    if (this.floatingTexts.length >= 7) {
      const smallIdx = this.floatingTexts.findIndex((ft) => ft.scale < 1.0);
      if (smallIdx >= 0) {
        this.floatingTexts.splice(smallIdx, 1);
      } else {
        this.floatingTexts.shift();
      }
    }

    this.floatingTexts.push({ x, y: fy, vy: -34, text, color, scale, ttl: 0.78, maxTtl: 0.78 });
  }

  private addCameraKick(kx: number, ky: number): void {
    this.camKickX = Math.max(-7, Math.min(7, this.camKickX + kx));
    this.camKickY = Math.max(-7, Math.min(7, this.camKickY + ky));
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
    return t === 'rock' || t === 'tinted_rock' || t === 'barrel' || t === 'crate' || t === 'slime_pile' || t === 'pit';
  }

  private collidesTile(x: number, y: number, r: number, canFly: boolean): boolean {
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

  /**
   * Binary-substep exact slide + Corner-Sliding + Doorway Funnel Magnet (Agents 1, 2, 3, 4 & 10 Fix!)
   */
  private movePlayerWithCornerSlide(dx: number, dy: number, canFly: boolean): void {
    const p = this.player;
    const r = p.radius;

    // Gentle Doorway Funnel Magnet when approaching an open door!
    const doorX = DOOR_COL * TILE_SIZE + 20;
    const doorY = DOOR_ROW * TILE_SIZE + 20;
    if (dy < -0.5 && p.y < TILE_SIZE + 44 && Math.abs(p.x - doorX) < 34 && this.room.doors.N?.open) {
      dx += Math.sign(doorX - p.x) * Math.min(Math.abs(doorX - p.x), 2.2);
    } else if (dy > 0.5 && p.y > ROOM_HEIGHT - TILE_SIZE - 44 && Math.abs(p.x - doorX) < 34 && this.room.doors.S?.open) {
      dx += Math.sign(doorX - p.x) * Math.min(Math.abs(doorX - p.x), 2.2);
    }
    if (dx < -0.5 && p.x < TILE_SIZE + 44 && Math.abs(p.y - doorY) < 34 && this.room.doors.W?.open) {
      dy += Math.sign(doorY - p.y) * Math.min(Math.abs(doorY - p.y), 2.2);
    } else if (dx > 0.5 && p.x > ROOM_WIDTH - TILE_SIZE - 44 && Math.abs(p.y - doorY) < 34 && this.room.doors.E?.open) {
      dy += Math.sign(doorY - p.y) * Math.min(Math.abs(doorY - p.y), 2.2);
    }

    const res = this.slideCircle(p.x, p.y, r, dx, dy, canFly, true);
    p.x = res.x;
    p.y = res.y;
  }

  private moveEnemyWithTiles(e: EnemyEntity, dx: number, dy: number, canFly: boolean): void {
    const res = this.slideCircle(e.x, e.y, e.radius, dx, dy, canFly, false);
    e.x = res.x;
    e.y = res.y;
  }

  private slideCircle(
    x: number,
    y: number,
    r: number,
    dx: number,
    dy: number,
    canFly: boolean,
    cornerNudge = false
  ): { x: number; y: number } {
    let nx = Number.isFinite(x) ? x : ROOM_WIDTH * 0.5;
    let ny = Number.isFinite(y) ? y : ROOM_HEIGHT * 0.5;
    const sdx = Number.isFinite(dx) ? dx : 0;
    const sdy = Number.isFinite(dy) ? dy : 0;

    // X axis with 5-step binary substep slide to exact contact point
    if (sdx !== 0) {
      if (!this.collidesTile(nx + sdx, ny, r, canFly)) {
        nx += sdx;
      } else {
        let lo = 0;
        let hi = sdx;
        for (let k = 0; k < 5; k++) {
          const mid = (lo + hi) * 0.5;
          if (!this.collidesTile(nx + mid, ny, r, canFly)) lo = mid;
          else hi = mid;
        }
        nx += lo;
        // Safe corner nudge: ONLY nudge if the ACTUAL destination (nx, ny +/- 1.6) is free!
        if (cornerNudge && Math.abs(sdy) < 0.8) {
          if (!this.collidesTile(nx, ny - 1.6, r, canFly) && !this.collidesTile(nx + Math.sign(sdx) * 3, ny - 6, r, canFly)) {
            ny -= 1.6;
          } else if (!this.collidesTile(nx, ny + 1.6, r, canFly) && !this.collidesTile(nx + Math.sign(sdx) * 3, ny + 6, r, canFly)) {
            ny += 1.6;
          }
        }
      }
    }

    // Y axis with 5-step binary substep slide
    if (sdy !== 0) {
      if (!this.collidesTile(nx, ny + sdy, r, canFly)) {
        ny += sdy;
      } else {
        let lo = 0;
        let hi = sdy;
        for (let k = 0; k < 5; k++) {
          const mid = (lo + hi) * 0.5;
          if (!this.collidesTile(nx, ny + mid, r, canFly)) lo = mid;
          else hi = mid;
        }
        ny += lo;
        if (cornerNudge && Math.abs(sdx) < 0.8) {
          if (!this.collidesTile(nx - 1.6, ny, r, canFly) && !this.collidesTile(nx - 6, ny + Math.sign(sdy) * 3, r, canFly)) {
            nx -= 1.6;
          } else if (!this.collidesTile(nx + 1.6, ny, r, canFly) && !this.collidesTile(nx + 6, ny + Math.sign(sdy) * 3, r, canFly)) {
            nx += 1.6;
          }
        }
      }
    }

    // Pad MUST be >= TILE_SIZE + r so clamping NEVER embeds entity inside outer walls!
    const pad = TILE_SIZE + r;
    nx = Math.max(pad, Math.min(ROOM_WIDTH - pad, nx));
    ny = Math.max(pad, Math.min(ROOM_HEIGHT - pad, ny));
    return { x: nx, y: ny };
  }

  private findSafeFloorPos(
    x: number,
    y: number,
    r: number,
    canFly: boolean,
    fallbackX = ROOM_WIDTH * 0.5,
    fallbackY = ROOM_HEIGHT * 0.5
  ): { x: number; y: number } {
    const pad = TILE_SIZE + r + 2;
    const cx = Math.max(pad, Math.min(ROOM_WIDTH - pad, x));
    const cy = Math.max(pad, Math.min(ROOM_HEIGHT - pad, y));
    if (!this.collidesTile(cx, cy, r, canFly)) return { x: cx, y: cy };

    for (let rad = 16; rad <= 120; rad += 16) {
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI * 2) / 12;
        const tx = Math.max(pad, Math.min(ROOM_WIDTH - pad, cx + Math.cos(a) * rad));
        const ty = Math.max(pad, Math.min(ROOM_HEIGHT - pad, cy + Math.sin(a) * rad));
        if (!this.collidesTile(tx, ty, r, canFly)) return { x: tx, y: ty };
      }
    }
    return { x: fallbackX, y: fallbackY };
  }

  private angleDiff(target: number, current: number): number {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  private pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const lenSq = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
    return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
  }
}
