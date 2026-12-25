export const ROOM_COLS = 11;
export const ROOM_ROWS = 13; // Native mobile portrait 11x13 (9x11 walkable) — eliminates black letterbox bars!
export const TILE_SIZE = 40;
export const ROOM_WIDTH = ROOM_COLS * TILE_SIZE; // 440
export const ROOM_HEIGHT = ROOM_ROWS * TILE_SIZE; // 520
export const DOOR_COL = 5;
export const DOOR_ROW = 6;

export type Dir = 'N' | 'S' | 'W' | 'E';

export type TileType =
  | 'floor'
  | 'wall'
  | 'rock'
  | 'tinted_rock'
  | 'barrel'
  | 'crate'
  | 'slime_pile'
  | 'pit'
  | 'spikes'
  | 'slime';

export type RoomType =
  | 'start'
  | 'combat'
  | 'treasure'
  | 'shop'
  | 'secret'
  | 'glitch'
  | 'arcade'
  | 'boss'
  | 'pact'
  | 'allianz'
  | 'mutation_lab'
  | 'warp_arena'
  | 'flea_market';

export type RoomMutator = 'low_grav' | 'hyper_speed' | 'lsd_prism' | 'puke_monsoon' | 'blood_chaos';

export type ProjectileVisualStyle = 'plasma' | 'vomit' | 'poop' | 'lsd_orb' | 'rainbow' | 'claw';

export type DimensionId = 1 | 2 | 3;
export type CharacterId = 'vex' | 'cosmo_klaus' | 'ferris_9000' | 'milo' | 'drone09' | 'gurkvex';
export type DifficultyMode = 'normal' | 'chaos';
export type WeaponOverride = 'beam' | 'ring' | 'saw';
export type ItemQuality = 1 | 2 | 3 | 4;
export type ItemPool = 'treasure' | 'shop' | 'boss' | 'pact' | 'allianz' | 'secret';
export type ItemTag = 'cronenberg' | 'swarm' | 'cyborg' | 'cosmic';
export type TransformationId = ItemTag;

export type MutationTag =
  | 'third_eye'
  | 'visor'
  | 'slime_hair'
  | 'tentacles'
  | 'horn_crown'
  | 'acid_aura'
  | 'hover_boots'
  | 'iron_jaw'
  | 'spark_coil'
  | 'big_head'
  | 'mini_size'
  | 'thorns'
  | 'xray_glasses'
  | 'drunk_blush'
  | 'halo_ring';

export interface StatDeltas {
  maxRedHearts?: number; // half-hearts (2 = 1 full container)
  healRed?: number;
  shieldHearts?: number; // half-hearts
  damage?: number;
  damageMult?: number;
  fireRate?: number;
  shotSpeed?: number;
  range?: number;
  moveSpeed?: number;
  luck?: number;
  projectileSize?: number;
  knockback?: number;
  coins?: number;
  bombs?: number;
  keys?: number;
}

export interface PassiveItemDef {
  id: string;
  name: string;
  subtitle: string;
  quote: string;
  iconKey: string;
  color: string;
  quality: ItemQuality;
  pools: ItemPool[];
  tags?: ItemTag[];
  stats?: StatDeltas;
  weaponOverride?: WeaponOverride;
  mutation?: MutationTag;
  synergy?: Partial<SynergyFlags>;
  pactCostHearts?: number; // 1 or 2 full containers
  unlockAchievementId?: string;
  cursedTradeoff?: boolean; // "2x überlegen" high-risk / high-reward item!
  proText?: string;
  conText?: string;
  doseUg?: number; // v5.0 psychedelic substance dose (µg) added on pickup!
}

export interface ActiveItemDef {
  id: string;
  name: string;
  shortName: string;
  subtitle: string;
  quote: string;
  iconKey: string;
  color: string;
  quality: ItemQuality;
  maxCharge: number;
  pools: ItemPool[];
}

export interface TrinketDef {
  id: string;
  name: string;
  shortName: string;
  subtitle: string;
  quote: string;
  color: string;
  iconKey: string;
}

export type SyringeColorId = 'neon' | 'crimson' | 'amber' | 'cyan' | 'violet' | 'lime';

export type SyringeEffectId =
  | 'dmg_up'
  | 'tears_up'
  | 'speed_up'
  | 'full_heal'
  | 'shield_up'
  | 'spiders'
  | 'bad_trip'
  | 'tears_down'
  | 'tele_rift'
  | 'map_scan';

export interface ChipDef {
  id: string;
  name: string;
  shortName: string;
  subtitle: string;
  quote: string;
  iconKey: string;
  color: string;
  isSyringe?: boolean;
  syringeColor?: SyringeColorId;
}

export interface SynergyFlags {
  homing: boolean;
  tripleShot: number;
  bounce: number;
  split: boolean;
  piercing: boolean;
  spectral: boolean;
  poison: boolean;
  explosive: boolean;
  chainLightning: boolean;
  stunChance: number;
  vampire: boolean;
  timeLoopCrit: boolean;
  thorns: boolean;
  flying: boolean;
  xray: boolean;
  magnet: boolean;
  orbitals: number;
  helperDrones: number;
  blinkSlime: boolean;
  acidTrail: boolean;
  shrinkHitbox: boolean;
  holyMantle: boolean; // 1 free shield absorb per room!
  phdSyringes: boolean; // identifies all syringes & converts bad -> good!
  doubleBattery: boolean; // chance for +1 extra active charge!
  shopDiscount: boolean; // 30% off shop items
  // v4.0 Cursed Tradeoffs & Hyper Synergies
  glassGod?: boolean;
  adhsDrip?: boolean;
  blackHoleGut?: boolean;
  bloodTax?: boolean;
  mirrorBrain?: boolean;
  vomitCannon?: boolean;
  greedCrown?: boolean;
  rustBorrow?: boolean;
  discoOrbital?: boolean;
  poopMortar?: boolean;
  quantumClone?: boolean;
  warpBoots?: boolean;
  sineLsd?: boolean;
  twinClaws?: boolean;
  blinkShockRing?: boolean;
  // v5.0 Psychedelic Space-Substance Synergies
  egoDeath?: boolean;
  acidBlotter?: boolean;
  shroomSpores?: boolean;
  cosmicLean?: boolean;
  pinealBurst?: boolean;
  stardustRush?: boolean;
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  badge: string;
  role: string;
  description: string;
  quote: string;
  redHeartContainers: number;
  shieldHearts: number;
  onlyShieldHearts?: boolean;
  damage: number;
  fireRate: number;
  shotSpeed: number;
  range: number;
  moveSpeed: number;
  luck: number;
  hitboxRadius: number;
  blinkCooldown: number;
  startBombs: number;
  startKeys: number;
  startCoins: number;
  startActiveId: string | null;
  startPassiveIds: string[];
  unlockText: string;
  hairColor: string;
  coatColor: string;
  skinColor: string;
  accentColor: string;
}

export type ChampionKind = 'red' | 'cyan' | 'green' | 'gold' | 'violet' | 'shadow';

export type EnemyKind =
  | 'lab_slime'
  | 'mini_slime'
  | 'acid_spitter'
  | 'beaker_lobber'
  | 'slime_hive'
  | 'head_crab'
  | 'flesh_turret'
  | 'tentacle_worm'
  | 'flesh_charger'
  | 'synapse_leech'
  | 'spore_puff'
  | 'bureaucrat_bug'
  | 'file_drone'
  | 'clone_vex'
  | 'shield_guard'
  | 'boom_blob'
  | 'shredder_bot'
  | 'puke_hydra'
  | 'poop_golem'
  | 'lsd_eyeball'
  | 'sarcasm_bot'
  | 'boss_glibber'
  | 'boss_glibber_half'
  | 'boss_kraken'
  | 'boss_cronenberg'
  | 'boss_worm_king'
  | 'boss_bureaucrat'
  | 'boss_hydra'
  | 'boss_armin'
  | 'boss_andre';

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  title?: string; // v5.0 Elden-Ring boss epithet subtitle!
  desc: string;
  teaserDesc?: string;
  hp: number;
  speed: number;
  radius: number;
  contactDamage: number; // half-hearts
  dangerCost: number; // for fair encounter budgets
  flying?: boolean;
  isBoss?: boolean;
  dimensions: DimensionId[];
  primaryColor: string;
  accentColor: string;
}

export type PickupKind =
  | 'heart_full'
  | 'heart_half'
  | 'shield_heart'
  | 'coin'
  | 'coin_5'
  | 'bomb'
  | 'key'
  | 'battery'
  | 'chest_normal'
  | 'chest_gold'
  | 'chip'
  | 'trinket';

export interface PickupEntity {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  chipId?: string;
  trinketId?: string;
  price?: number;
  opened?: boolean;
  pickupDelay?: number;
  bobPhase: number;
}

export interface PedestalEntity {
  id: number;
  x: number;
  y: number;
  itemKind: 'passive' | 'active';
  itemId: string;
  priceCoins?: number;
  priceHearts?: number; // full red containers
  storedCharge?: number;
  alreadyScored?: boolean;
  isCursedSlot?: boolean; // Blorg shop dedicated cursed/blood pedestal slot
  isDroppedActive?: boolean; // player's swapped-out active item (never rerolled into free shop loot!)
  choiceGroup?: number; // picking one vanishes siblings in same choiceGroup!
  taken: boolean;
}

export interface RoomMachine {
  id: number;
  kind: 'reroll' | 'blood' | 'slot' | 'smelter' | 'mutator_pod' | 'drug_sampler';
  x: number;
  y: number;
  cost: number;
  uses: number;
  broken: boolean;
  cooldown: number;
}

export interface FloorDecal {
  x: number;
  y: number;
  radius: number;
  color: string;
  kind: 'splat' | 'scorch' | 'rubble' | 'acid_stain';
  seed: number;
  alpha: number;
}

export interface DoorState {
  dir: Dir;
  targetKey: string;
  targetType: RoomType;
  locked: boolean;
  hidden: boolean;
  open: boolean;
  animClose: number; // 0 = open, 1 = slammed shut
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  champion?: ChampionKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kbVx: number; // dedicated knockback velocity (never overwritten by AI!)
  kbVy: number;
  z: number; // height for parabolic jumps (Glibber-Rex, Head-Crab)
  vz: number;
  hp: number;
  maxHp: number;
  shieldHits?: number; // for cyan champion or boss hydra
  radius: number;
  facing: number;
  spawnGrace: number; // 0.55s portal materialization grace!
  stateTimer: number;
  attackCooldown: number;
  telegraphTimer: number;
  telegraphType?:
    | 'shot'
    | 'jump'
    | 'laser'
    | 'burrow'
    | 'portal'
    | 'charge'
    | 'lob'
    | 'grid'
    | 'andre_cross'
    | 'andre_slam'
    | 'vomit_fan'
    | 'nova_ring'
    | 'sweeping_laser'
    | 'praise_lord';
  telegraphX?: number;
  telegraphY?: number;
  portalSpots?: Array<{ x: number; y: number }>;
  praiseSpots?: Array<{ x: number; y: number }>; // Armin PRAISE THE LORD sky-pillar strike targets!
  praiseBeamTimer?: number; // active golden-rainbow sky-pillar beam explosion duration
  burrowed?: boolean;
  dyingFuse?: number; // for fair boom_blob 0.65s fuse before exploding!
  phase: number;
  comboStep?: number; // v5.0 chained Elden-Ring boss combo counter!
  sweepStartAngle?: number; // v5.0 rotating boss laser sweep start angle
  hitFlash: number;
  hitSquash: number;
  poisonTimer: number;
  poisonTick: number;
  stunTimer: number;
  freezeTimer: number;
  shieldAngle?: number;
  shieldOpenTimer?: number;
  shieldBlockHits?: number;
  healTargetId?: number;
  recentDamage?: number; // for Soft-Boss-Armor
  dashTimer?: number; // v5.3 preserves charge/lunge velocity without 1-frame AI overwrite
  ccImmuneTimer?: number; // v5.3 boss CC immunity cooldown (prevents perma-stunlock!)
  phaseInvulnTimer?: number; // v5.3 brief phase-transition protection so multi-hits can't skip phases
  goldDropsLeft?: number; // v5.3 caps Gold Champion puddle coin drops per enemy
  goldDropCooldown?: number; // v5.3 throttles Gold Champion hit-drop cadence
  slamAngle?: number; // ANDRE [ZENSIERT] mega-bar sweep angle
  slamSweepTimer?: number; // active sweep animation duration
  vomitMouthTimer?: number; // gaping gross-out vomit mouth animation!
  animSeed: number;
}

export interface ProjectileEntity {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vz: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  knockback: number;
  rangeLeft: number;
  initialRange: number;
  color: string;
  coreColor: string;
  visualStyle?: ProjectileVisualStyle;
  sineWave?: boolean;
  sinePhase?: number;
  gravityPull?: boolean;
  homing?: boolean;
  bouncesLeft?: number;
  piercing?: boolean;
  spectral?: boolean;
  poison?: boolean;
  explosive?: boolean;
  split?: boolean;
  chainLightning?: boolean;
  stunChance?: number;
  isCrit?: boolean;
  isFreeze?: boolean;
  isRing?: boolean;
  isBeamRing?: boolean; // Beam + Ring mega combo!
  ringRadius?: number;
  isLob?: boolean; // arc potion/poop
  lobTargetX?: number;
  lobTargetY?: number;
  isSubShot?: boolean; // secondary/helper/proc projectile (exempt from rustBorrow wall-miss penalty)
  hitIds?: number[];
  hitCooldowns?: Record<number, number>; // dt-based ring tick cooldowns (no setTimeout!)
  hitBarrels?: string[];
  age: number;
}

export interface BeamEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  midX?: number;
  midY?: number;
  color: string;
  width: number;
  ttl: number;
  maxTtl: number;
  fromPlayer: boolean;
}

export interface WallPortalVisual {
  x: number;
  y: number;
  ttl: number;
  maxTtl: number;
  color: string;
}

export interface BombEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuse: number;
  maxFuse: number;
  radius: number;
  damage: number;
  fromPlayer: boolean;
  poison?: boolean;
  homing?: boolean;
  chainLightning?: boolean;
  split?: boolean;
}

export interface HazardPuddle {
  x: number;
  y: number;
  radius: number;
  ttl: number;
  maxTtl: number;
  fromPlayer: boolean;
  color: string;
  dps: number;
}

export type ParticleShape = 'circle' | 'shard' | 'spark' | 'ring' | 'smoke' | 'droplet';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z?: number;
  vz?: number;
  size: number;
  color: string;
  shape?: ParticleShape;
  rot?: number;
  vRot?: number;
  outline?: boolean;
  ttl: number;
  maxTtl: number;
  gravity?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  ttl: number;
  maxTtl: number;
}

export interface SpeechBubbleWorld {
  x: number;
  y: number;
  text: string;
  ttl: number;
  maxTtl: number;
  followPlayer?: boolean;
  speaker?: 'vex' | 'blorg' | 'enemy' | 'andre' | 'armin';
}

export interface HelperMinion {
  id: number;
  kind: 'meeseek' | 'spider';
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  ttl: number;
  color: string;
}

export interface BlackHoleEntity {
  x: number;
  y: number;
  ttl: number;
  maxTtl: number;
  radius: number;
}

export interface RoomData {
  key: string;
  gx: number;
  gy: number;
  type: RoomType;
  mutator?: RoomMutator; // v4.0 active interdimensional room chaos modifier!
  vortexCenter?: { x: number; y: number; radius: number }; // warp_arena gravity well!
  tiles: TileType[][];
  propHp: Record<string, number>; // barrels, crates, slime_piles
  doors: Partial<Record<Dir, DoorState>>;
  visited: boolean;
  mapped?: boolean; // revealed by scanner without marking visited!
  cleared: boolean;
  shopAmbushActive?: boolean; // v5.3 Blorg drug_sampler Bad-Trip ambush locks shop cleanly without room-clear rewards
  reinforcementPending?: boolean; // surprise mid-fight Portal Rift ambush!
  glitchWave: number;
  bossTotalMaxHp?: number;
  bossName?: string;
  enemies: EnemyEntity[];
  pickups: PickupEntity[];
  pedestals: PedestalEntity[];
  machines: RoomMachine[];
  decals: FloorDecal[];
  portalExit?: { x: number; y: number; active: boolean; isLoopPortal?: boolean };
  decorSeed: number;
}

export interface FloorData {
  dimension: DimensionId;
  loopCount: number;
  name: string;
  code: string;
  rooms: Record<string, RoomData>;
  startKey: string;
  bossKey: string;
  bossKind: EnemyKind;
  tookRedDamageOnFloor: boolean;
  pactSpawned: boolean;
  pactUsed: boolean;
  allianzChance: number;
}

export interface PickupHoldAnim {
  iconKey: string;
  color: string;
  quality: ItemQuality;
  timer: number;
  maxTimer: number;
}

export interface PlayerState {
  charId: CharacterId;
  x: number;
  y: number;
  lastSafeX: number;
  lastSafeY: number;
  vx: number;
  vy: number;
  aimX: number;
  aimY: number;
  facingX: number;
  facingY: number;
  radius: number;

  maxRedHearts: number;
  redHearts: number;
  shieldHearts: number;
  onlyShieldHearts: boolean;
  holyMantleReady: boolean;

  damage: number;
  fireRate: number;
  shotSpeed: number;
  range: number;
  moveSpeed: number;
  luck: number;
  projectileSize: number;
  knockback: number;

  coins: number;
  bombs: number;
  keys: number;

  activeItemId: string | null;
  activeCharge: number;
  chipId: string | null;
  trinketId: string | null;
  passiveIds: string[];
  mutations: MutationTag[];
  transformations: TransformationId[];
  weaponOverrides: WeaponOverride[];
  synergy: SynergyFlags;

  syringeMap: Record<SyringeColorId, SyringeEffectId>;
  identifiedSyringes: Record<SyringeColorId, boolean>;

  fireCooldown: number;
  chargeRatio: number;
  shotCounter: number;
  killsForVamp: number;
  invulnTimer: number;
  blinkCooldown: number;
  blinkMaxCooldown: number;
  blinkActiveTimer: number;
  blinkDirX: number;
  blinkDirY: number;
  blinkCounteredThisDash: boolean;
  blinkBuffTimer: number;
  flaskBuffTimer: number;
  hypeMeter: number; // 0..100 ADHS-Overdrive gauge!
  overdriveTimer: number; // Tier 1 active hyper-chaos duration
  spaceTripTimer: number; // Tier 2 LSD SPACE-TRIP 9000! hyperspace duration!
  tripDoseUg?: number; // v5.0 cumulative psychedelic trip dose (µg, scales visual & audio insanity!)
  parryBuffTimer?: number; // v5.0 Elden-Ring Perfect Blink-Parry +50% counter-damage timer!
  roomDamageBoost: number;
  hitSpeedBoost: number;
  shopVoucherActive: boolean;
  pedestalCooldown: number;
  sawX: number;
  sawY: number;
  orbitalAngle: number;
  droneFireTimer: number;
  cloneX?: number;
  cloneY?: number;
  recoilTimer: number;
  muzzleFlashTimer: number;
  squashX: number;
  squashY: number;
  pickupAnim: PickupHoldAnim | null;
  animTime: number;
}

export interface GameSettings {
  leftHanded: boolean;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  hapticsEnabled: boolean;
  wobbleEnabled: boolean;
  showLiveStats: boolean;
  psychedelicMax?: boolean; // v5.0 1000µg full psychedelic warp (true by default!)
}

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  iconKey: string;
  unlockItemId?: string;
}

export interface RunHistoryEntry {
  date: string;
  charId: CharacterId;
  won: boolean;
  score: number;
  kills: number;
  elapsedSec: number;
  dimension: DimensionId;
  loopCount: number;
  seedText: string;
  difficulty: DifficultyMode;
  killerName?: string;
  passiveIds: string[];
}

export interface RivalChallenge {
  seedText: string;
  rivalScore: number;
  rivalName: string;
  charId?: CharacterId;
  difficulty?: DifficultyMode;
  beaten?: boolean;
}

export interface MetaSaveData {
  version: number;
  unlockedChars: CharacterId[];
  unlockedAchievements: string[];
  seenItems: string[];
  seenEnemies: EnemyKind[];
  seenTips: string[];
  tutorialDone: boolean;
  totalKills: number;
  totalRuns: number;
  totalWins: number;
  secretsBombed: number;
  bestScore: number;
  bestFloorReached: number;
  bestLoopReached: number;
  dailyBestDate: string;
  dailyBestScore: number;
  dailyStreak: number;
  dailyLastPlayedDate: string;
  runHistory: RunHistoryEntry[];
  settings: GameSettings;
}

export interface SavedRunSnapshot {
  version: number;
  seedText: string;
  isDaily: boolean;
  difficulty: DifficultyMode;
  rival: RivalChallenge | null;
  rngState: number;
  score: number;
  elapsedSec: number;
  kills: number;
  currentRoomKey: string;
  player: PlayerState;
  floor: FloorData;
  usedItemIds: string[];
  declinedPactFloors: number;
  tookDamageInBossRoom?: boolean;
}

export interface ToastPayload {
  title: string;
  subtitle: string;
  quote?: string;
  quality?: ItemQuality;
  duration?: number;
}

export interface InspectPrompt {
  title: string;
  tag: string;
  subtitle: string;
  statHint?: string;
  priceText?: string;
  canAfford: boolean;
  actionLabel: string;
  accentColor: string;
  isCursed?: boolean;
  proText?: string;
  conText?: string;
  doseUg?: number;
  holdProgress?: number; // 0..1 when standing near to auto-confirm or tap button
  targetId: number;
  targetKind: 'pedestal' | 'pickup' | 'machine';
}
