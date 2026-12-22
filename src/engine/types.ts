export const ROOM_COLS = 11;
export const ROOM_ROWS = 11;
export const TILE_SIZE = 40;
export const ROOM_WIDTH = ROOM_COLS * TILE_SIZE; // 440
export const ROOM_HEIGHT = ROOM_ROWS * TILE_SIZE; // 440

export type Dir = 'N' | 'S' | 'W' | 'E';

export type TileType =
  | 'floor'
  | 'wall'
  | 'rock'
  | 'tinted_rock'
  | 'barrel'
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
  | 'boss'
  | 'pact';

export type DimensionId = 1 | 2 | 3;

export type CharacterId = 'vex' | 'milo' | 'drone09' | 'gurkvex';

export type WeaponOverride = 'none' | 'beam' | 'ring' | 'saw';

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
  | 'drunk_blush';

export type ItemPool = 'treasure' | 'shop' | 'boss' | 'pact' | 'secret';

export interface StatDeltas {
  maxRedHearts?: number; // in half-hearts (2 = 1 full heart)
  healRed?: number;
  shieldHearts?: number; // in half-hearts (2 = 1 full shield heart)
  damage?: number;
  damageMult?: number;
  fireRate?: number; // shots/sec delta
  shotSpeed?: number;
  range?: number;
  moveSpeed?: number;
  luck?: number;
  projectileSize?: number;
  coins?: number;
  bombs?: number;
  keys?: number;
}

export interface PassiveItemDef {
  id: string;
  name: string;
  subtitle: string;
  quote: string;
  icon: string;
  color: string;
  pools: ItemPool[];
  stats?: StatDeltas;
  weaponOverride?: WeaponOverride;
  mutation?: MutationTag;
  synergy?: Partial<SynergyFlags>;
  pactCostHearts?: number; // in full red heart containers (1 or 2)
  unlockRequirement?: string;
}

export interface ActiveItemDef {
  id: string;
  name: string;
  shortName: string;
  subtitle: string;
  quote: string;
  icon: string;
  color: string;
  maxCharge: number;
  pools: ItemPool[];
}

export interface ChipDef {
  id: string;
  name: string;
  shortName: string;
  subtitle: string;
  quote: string;
  icon: string;
  color: string;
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
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  badge: string;
  role: string;
  description: string;
  quote: string;
  redHeartContainers: number; // full containers (e.g. 3 => 6 half-hearts)
  shieldHearts: number; // full shield hearts (e.g. 1 => 2 half-hearts)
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

export type EnemyKind =
  | 'lab_slime'
  | 'mini_slime'
  | 'acid_spitter'
  | 'head_crab'
  | 'flesh_turret'
  | 'tentacle_worm'
  | 'bureaucrat_bug'
  | 'file_drone'
  | 'clone_vex'
  | 'shield_guard'
  | 'boom_blob'
  | 'boss_glibber'
  | 'boss_glibber_half'
  | 'boss_cronenberg'
  | 'boss_bureaucrat';

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  desc: string;
  icon: string;
  hp: number;
  speed: number;
  radius: number;
  contactDamage: number; // in half-hearts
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
  | 'chest_normal'
  | 'chest_gold'
  | 'chip';

export interface PickupEntity {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  chipId?: string;
  price?: number; // for shop items
  opened?: boolean;
  bobPhase: number;
}

export interface PedestalEntity {
  id: number;
  x: number;
  y: number;
  itemKind: 'passive' | 'active';
  itemId: string;
  priceCoins?: number;
  priceHearts?: number; // full red containers for pact room
  taken: boolean;
}

export interface DoorState {
  dir: Dir;
  targetKey: string;
  targetType: RoomType;
  locked: boolean;
  hidden: boolean;
  open: boolean;
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  facing: number;
  stateTimer: number;
  attackCooldown: number;
  telegraphTimer: number;
  telegraphType?: 'shot' | 'jump' | 'laser' | 'burrow' | 'portal';
  telegraphX?: number;
  telegraphY?: number;
  burrowed?: boolean;
  phase: number;
  hitFlash: number;
  poisonTimer: number;
  poisonTick: number;
  stunTimer: number;
  freezeTimer: number;
  animSeed: number;
  shieldAngle?: number;
  portalAngles?: number[];
}

export interface ProjectileEntity {
  id: number;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  rangeLeft: number;
  color: string;
  coreColor: string;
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
  ringRadius?: number;
  hitIds?: number[];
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

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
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
  tiles: TileType[][];
  barrelHp: Record<string, number>;
  doors: Partial<Record<Dir, DoorState>>;
  visited: boolean;
  cleared: boolean;
  glitchWave: number; // 0 = not started, 1..2 = active waves, 3 = done
  enemies: EnemyEntity[];
  pickups: PickupEntity[];
  pedestals: PedestalEntity[];
  hasRerollMachine?: boolean;
  rerollCost?: number;
  rerollBroken?: boolean;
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
  tookRedDamageOnFloor: boolean;
  pactSpawned: boolean;
}

export interface PlayerState {
  charId: CharacterId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimX: number;
  aimY: number;
  facingX: number;
  facingY: number;
  radius: number;

  maxRedHearts: number; // half-hearts (6 = 3 full)
  redHearts: number; // half-hearts
  shieldHearts: number; // half-hearts
  onlyShieldHearts: boolean;

  damage: number;
  fireRate: number;
  shotSpeed: number;
  range: number;
  moveSpeed: number;
  luck: number;
  projectileSize: number;

  coins: number;
  bombs: number;
  keys: number;

  activeItemId: string | null;
  activeCharge: number;
  chipId: string | null;
  passiveIds: string[];
  mutations: MutationTag[];
  weaponOverride: WeaponOverride;
  synergy: SynergyFlags;

  fireCooldown: number;
  chargeRatio: number; // for beam/ring charge
  shotCounter: number;
  killsForVamp: number;
  invulnTimer: number;
  blinkCooldown: number;
  blinkMaxCooldown: number;
  blinkActiveTimer: number;
  blinkDirX: number;
  blinkDirY: number;
  flaskBuffTimer: number;
  roomDamageBoost: number;
  hitSpeedBoost: number;
  shopVoucherActive: boolean;
  sawX: number;
  sawY: number;
  orbitalAngle: number;
  droneFireTimer: number;
  animTime: number;
}

export interface GameSettings {
  leftHanded: boolean;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  hapticsEnabled: boolean;
  wobbleEnabled: boolean;
}

export interface MetaSaveData {
  version: number;
  unlockedChars: CharacterId[];
  seenItems: string[];
  seenEnemies: EnemyKind[];
  totalKills: number;
  totalRuns: number;
  totalWins: number;
  secretsBombed: number;
  bestFloorReached: number;
  bestLoopReached: number;
  dailyBestDate: string;
  dailyBestScore: number;
  settings: GameSettings;
}

export interface SavedRunSnapshot {
  version: number;
  seedText: string;
  isDaily: boolean;
  rngState: number;
  score: number;
  elapsedSec: number;
  kills: number;
  currentRoomKey: string;
  player: PlayerState;
  floor: FloorData;
  usedItemIds: string[];
}

export interface ToastPayload {
  title: string;
  subtitle: string;
  quote: string;
  duration?: number;
}
