import { CHAMPION_INFO, DIMENSION_THEMES, ENEMY_DEFS } from '../content/enemies';
import { ACTIVE_ITEMS, CHIPS, CURSED_PASSIVE_IDS, PASSIVE_ITEMS, TRINKETS } from '../content/items';
import { SeededRng } from './rng';
import {
  DOOR_COL,
  DOOR_ROW,
  ROOM_COLS,
  ROOM_HEIGHT,
  ROOM_ROWS,
  ROOM_WIDTH,
  TILE_SIZE,
  type ChampionKind,
  type DifficultyMode,
  type DimensionId,
  type Dir,
  type EnemyEntity,
  type EnemyKind,
  type FloorData,
  type ItemPool,
  type PickupEntity,
  type RoomData,
  type RoomMutator,
  type RoomType,
  type TileType,
} from './types';

let nextEntityId = 1000;
export function allocEntityId(): number {
  return ++nextEntityId;
}

/**
 * Crucial reload fix (Agent 10): synchronizes nextEntityId above every persisted ID in the loaded floor!
 */
export function syncEntityIdCounter(floor: FloorData): void {
  let maxId = nextEntityId;
  for (const room of Object.values(floor.rooms)) {
    for (const e of room.enemies) if (e.id > maxId) maxId = e.id;
    for (const p of room.pickups) if (p.id > maxId) maxId = p.id;
    for (const ped of room.pedestals) if (ped.id > maxId) maxId = ped.id;
    for (const m of room.machines) if (m.id > maxId) maxId = m.id;
  }
  nextEntityId = maxId + 10;
}

export function roomKey(gx: number, gy: number): string {
  return `${gx},${gy}`;
}

export const DIR_OFFSET: Record<Dir, { dx: number; dy: number; opp: Dir }> = {
  N: { dx: 0, dy: -1, opp: 'S' },
  S: { dx: 0, dy: 1, opp: 'N' },
  W: { dx: -1, dy: 0, opp: 'E' },
  E: { dx: 1, dy: 0, opp: 'W' },
};

const DIRS: Dir[] = ['N', 'S', 'W', 'E'];
const CHAMPIONS: ChampionKind[] = ['red', 'cyan', 'green', 'gold', 'violet', 'shadow'];
const ALL_MUTATORS: RoomMutator[] = ['low_grav', 'hyper_speed', 'lsd_prism', 'puke_monsoon', 'blood_chaos'];
const WARP_ARENA_MUTATORS: readonly RoomMutator[] = ['lsd_prism', 'hyper_speed', 'low_grav', 'blood_chaos'];

// 18 handcrafted 9x11 portrait interior templates (legend: . floor, R rock, B barrel, C crate, M slime_pile, P pit, ^ spikes, S slime)
const COMBAT_TEMPLATES: string[][] = [
  [
    '.........',
    '.R..M..R.',
    '..B...B..',
    '.........',
    '...C.C...',
    '....R....',
    '...C.C...',
    '.........',
    '..B...B..',
    '.R..M..R.',
    '.........',
  ],
  [
    '.........',
    '..RR.RR..',
    '..R...R..',
    '....S....',
    '...SSS...',
    '..C.S.C..',
    '...SSS...',
    '....S....',
    '..R...R..',
    '..RR.RR..',
    '.........',
  ],
  [
    '.........',
    '.PP...PP.',
    '.P..B..P.',
    '.........',
    '..R.M.R..',
    '.........',
    '..R.M.R..',
    '.........',
    '.P..B..P.',
    '.PP...PP.',
    '.........',
  ],
  [
    '.........',
    '....C....',
    '..R.B.R..',
    '..^...^..',
    '....R....',
    '..M...M..',
    '....R....',
    '..^...^..',
    '..R.B.R..',
    '....C....',
    '.........',
  ],
  [
    '.........',
    '..S...S..',
    '.SR...RS.',
    '....C....',
    '...P.P...',
    '....M....',
    '...P.P...',
    '....C....',
    '.SR...RS.',
    '..S...S..',
    '.........',
  ],
  [
    '.........',
    '.R.C.C.R.',
    '.........',
    '.B.....B.',
    '....^....',
    '..R.M.R..',
    '....^....',
    '.B.....B.',
    '.........',
    '.R.C.C.R.',
    '.........',
  ],
  [
    '.........',
    '..PP.PP..',
    '..P.C.P..',
    '....B....',
    '.........',
    '..M...M..',
    '.........',
    '....B....',
    '..P.C.P..',
    '..PP.PP..',
    '.........',
  ],
  [
    '.........',
    '.B..M..B.',
    '..R...R..',
    '...S.S...',
    '....R....',
    '.C.....C.',
    '....R....',
    '...S.S...',
    '..R...R..',
    '.B..M..B.',
    '.........',
  ],
  [
    '.........',
    '.........',
    '..RRR....',
    '..R.B..C.',
    '....^....',
    '....M....',
    '....^....',
    '.C..B.R..',
    '....RRR..',
    '.........',
    '.........',
  ],
  [
    '.........',
    '.^..C..^.',
    '..R.B.R..',
    '.........',
    '.R.SSS.R.',
    '....M....',
    '.R.SSS.R.',
    '.........',
    '..R.B.R..',
    '.^..C..^.',
    '.........',
  ],
  [
    '.........',
    '..R...R..',
    '.R..P..R.',
    '....P....',
    '..B.C.B..',
    '....M....',
    '..B.C.B..',
    '....P....',
    '.R..P..R.',
    '..R...R..',
    '.........',
  ],
  [
    '.........',
    '.S.M.M.S.',
    '....R....',
    '..R.B.R..',
    '.........',
    '..C...C..',
    '.........',
    '..R.B.R..',
    '....R....',
    '.S.M.M.S.',
    '.........',
  ],
  [
    '.........',
    '..B...B..',
    '...R.R...',
    '.R..C..R.',
    '....P....',
    '....P....',
    '....P....',
    '.R..C..R.',
    '...R.R...',
    '..B...B..',
    '.........',
  ],
  [
    '.........',
    '.RR...RR.',
    '.R..^..R.',
    '....M....',
    '..B.R.B..',
    '.........',
    '..B.R.B..',
    '....M....',
    '.R..^..R.',
    '.RR...RR.',
    '.........',
  ],
  [
    '.........',
    '....B....',
    '..S.R.S..',
    '.S..C..S.',
    '..R.^.R..',
    '....M....',
    '..R.^.R..',
    '.S..C..S.',
    '..S.R.S..',
    '....B....',
    '.........',
  ],
  [
    '.........',
    '.P.R.R.P.',
    '.........',
    '..B...B..',
    '...C.C...',
    '...R.R...',
    '...C.C...',
    '..B...B..',
    '.........',
    '.P.R.R.P.',
    '.........',
  ],
  // Loot island template: central treasure behind pit corners!
  [
    '.........',
    '.........',
    '..PPPPP..',
    '..P...P..',
    '..P.C.P..',
    '....M....',
    '..P.C.P..',
    '..P...P..',
    '..PPPPP..',
    '.........',
    '.........',
  ],
  [
    '.........',
    '.R..S..R.',
    '...R.R...',
    '.B..^..B.',
    '....C....',
    '..M...M..',
    '....C....',
    '.B..^..B.',
    '...R.R...',
    '.R..S..R.',
    '.........',
  ],
];

function createEmptyGrid(): TileType[][] {
  const tiles: TileType[][] = [];
  for (let r = 0; r < ROOM_ROWS; r++) {
    const row: TileType[] = [];
    for (let c = 0; c < ROOM_COLS; c++) {
      if (r === 0 || r === ROOM_ROWS - 1 || c === 0 || c === ROOM_COLS - 1) {
        row.push('wall');
      } else {
        row.push('floor');
      }
    }
    tiles.push(row);
  }
  return tiles;
}

/**
 * Strict 2-tile doorway hazard-free buffer covering all 4 cardinal door entrances:
 * - N: col ∈ [DOOR_COL-1..DOOR_COL+1], row ∈ [1..2]
 * - S: col ∈ [DOOR_COL-1..DOOR_COL+1], row ∈ [ROOM_ROWS-3..ROOM_ROWS-2]
 * - W: col ∈ [1..2], row ∈ [DOOR_ROW-1..DOOR_ROW+1]
 * - E: col ∈ [ROOM_COLS-3..ROOM_COLS-2], row ∈ [DOOR_ROW-1..DOOR_ROW+1]
 */
export function isDoorBufferTile(col: number, row: number): boolean {
  const north = col >= DOOR_COL - 1 && col <= DOOR_COL + 1 && row >= 1 && row <= 2;
  const south = col >= DOOR_COL - 1 && col <= DOOR_COL + 1 && row >= ROOM_ROWS - 3 && row <= ROOM_ROWS - 2;
  const west = col >= 1 && col <= 2 && row >= DOOR_ROW - 1 && row <= DOOR_ROW + 1;
  const east = col >= ROOM_COLS - 3 && col <= ROOM_COLS - 2 && row >= DOOR_ROW - 1 && row <= DOOR_ROW + 1;
  return north || south || west || east;
}

/**
 * Direct N↔S and W↔E portal sprint axes (3 tiles deep from each door) kept free of
 * spikes in standard combat rooms so high-SPD characters never eat doorway-axis hits.
 */
function isDoorAxisSprintTile(col: number, row: number): boolean {
  const northSouth = col === DOOR_COL && (row <= 3 || row >= ROOM_ROWS - 4);
  const westEast = row === DOOR_ROW && (col <= 3 || col >= ROOM_COLS - 4);
  return northSouth || westEast;
}

/**
 * True for tiles inside the 2-tile doorway buffer OR orthogonally adjacent to it
 * (including tile 3 directly in front of each door), keeping combat-room barrels
 * at least 1 tile clear of every doorway buffer.
 */
function isBarrelNearDoorBuffer(col: number, row: number): boolean {
  return (
    isDoorBufferTile(col, row) ||
    isDoorBufferTile(col - 1, row) ||
    isDoorBufferTile(col + 1, row) ||
    isDoorBufferTile(col, row - 1) ||
    isDoorBufferTile(col, row + 1)
  );
}

const DOOR_BUFFER_BLOCKED_TILES: ReadonlySet<TileType> = new Set<TileType>([
  'spikes',
  'pit',
  'rock',
  'tinted_rock',
  'barrel',
  'crate',
  'slime_pile',
  'slime',
]);

function clearDoorCorridors(tiles: TileType[][], propHp: Record<string, number>): void {
  for (let r = 1; r <= ROOM_ROWS - 2; r++) {
    for (let c = 1; c <= ROOM_COLS - 2; c++) {
      if (isDoorBufferTile(c, r) || (c === DOOR_COL && r === DOOR_ROW)) {
        if (DOOR_BUFFER_BLOCKED_TILES.has(tiles[r][c])) {
          tiles[r][c] = 'floor';
          delete propHp[`${c},${r}`];
        }
      }
    }
  }
}

const SOLID_GROUND_TILES: ReadonlySet<TileType> = new Set<TileType>([
  'wall',
  'rock',
  'tinted_rock',
  'barrel',
  'crate',
  'slime_pile',
  'pit',
]);

function isSolidGroundTile(tiles: TileType[][], col: number, row: number): boolean {
  if (row <= 0 || row >= ROOM_ROWS - 1 || col <= 0 || col >= ROOM_COLS - 1) return true;
  return SOLID_GROUND_TILES.has(tiles[row][col]);
}

function isSpotClearForRadius(tiles: TileType[][], x: number, y: number, r: number): boolean {
  const minC = Math.floor((x - r) / TILE_SIZE);
  const maxC = Math.floor((x + r) / TILE_SIZE);
  const minR = Math.floor((y - r) / TILE_SIZE);
  const maxR = Math.floor((y + r) / TILE_SIZE);
  for (let row = minR; row <= maxR; row++) {
    for (let col = minC; col <= maxC; col++) {
      if (isSolidGroundTile(tiles, col, row)) {
        const rx = Math.max(col * TILE_SIZE, Math.min(x, (col + 1) * TILE_SIZE));
        const ry = Math.max(row * TILE_SIZE, Math.min(y, (row + 1) * TILE_SIZE));
        if (Math.hypot(x - rx, y - ry) < r) return false;
      }
    }
  }
  return true;
}

function minSolidTileDist(tiles: TileType[][], x: number, y: number): number {
  let minDist = Infinity;
  const cx = Math.floor(x / TILE_SIZE);
  const cy = Math.floor(y / TILE_SIZE);
  for (let row = Math.max(0, cy - 2); row <= Math.min(ROOM_ROWS - 1, cy + 2); row++) {
    for (let col = Math.max(0, cx - 2); col <= Math.min(ROOM_COLS - 1, cx + 2); col++) {
      if (isSolidGroundTile(tiles, col, row)) {
        const rx = Math.max(col * TILE_SIZE, Math.min(x, (col + 1) * TILE_SIZE));
        const ry = Math.max(row * TILE_SIZE, Math.min(y, (row + 1) * TILE_SIZE));
        const d = Math.hypot(x - rx, y - ry);
        if (d < minDist) minDist = d;
      }
    }
  }
  return minDist;
}

const SPAWN_NUDGE_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [0, -6],
  [0, 6],
  [-6, 0],
  [6, 0],
  [-6, -6],
  [6, -6],
  [-6, 6],
  [6, 6],
];

function pickClearSpawnSpot(
  tiles: TileType[][],
  spots: Array<{ x: number; y: number }>,
  spotIdx: number,
  radius: number,
  flying: boolean
): { x: number; y: number } {
  if (flying) return spots[spotIdx];

  // Prefer the first remaining spot that fits the full spawned radius without touching any solid ground tile.
  for (let i = spotIdx; i < spots.length; i++) {
    if (isSpotClearForRadius(tiles, spots[i].x, spots[i].y, radius)) {
      if (i !== spotIdx) {
        const tmp = spots[spotIdx];
        spots[spotIdx] = spots[i];
        spots[i] = tmp;
      }
      return spots[spotIdx];
    }
  }

  // Fallback 1: try slight off-center nudges on remaining candidate spots (keeps doorway & vortex exclusions intact).
  const pad = TILE_SIZE + radius + 1;
  for (let i = spotIdx; i < spots.length; i++) {
    for (const [ox, oy] of SPAWN_NUDGE_OFFSETS) {
      const tx = Math.max(pad, Math.min(ROOM_WIDTH - pad, spots[i].x + ox));
      const ty = Math.max(pad, Math.min(ROOM_HEIGHT - pad, spots[i].y + oy));
      if (isSpotClearForRadius(tiles, tx, ty, radius)) {
        if (i !== spotIdx) {
          const tmp = spots[spotIdx];
          spots[spotIdx] = spots[i];
          spots[i] = tmp;
        }
        return { x: tx, y: ty };
      }
    }
  }

  // Fallback 2: room center if completely clear for radius.
  const centerX = ROOM_WIDTH * 0.5;
  const centerY = ROOM_HEIGHT * 0.5;
  if (isSpotClearForRadius(tiles, centerX, centerY, radius)) {
    return { x: centerX, y: centerY };
  }

  // Fallback 3: pick the remaining spot with maximum clearance to any solid ground tile.
  let bestIdx = spotIdx;
  let bestDist = -1;
  for (let i = spotIdx; i < spots.length; i++) {
    const d = minSolidTileDist(tiles, spots[i].x, spots[i].y);
    if (d > bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  if (bestIdx !== spotIdx) {
    const tmp = spots[spotIdx];
    spots[spotIdx] = spots[bestIdx];
    spots[bestIdx] = tmp;
  }
  return spots[spotIdx];
}

function findSafePickupPos(tiles: TileType[][], x: number, y: number, r = 10): { x: number; y: number } {
  const pad = TILE_SIZE + r + 2;
  const cx = Math.max(pad, Math.min(ROOM_WIDTH - pad, x));
  const cy = Math.max(pad, Math.min(ROOM_HEIGHT - pad, y));
  if (isSpotClearForRadius(tiles, cx, cy, r)) return { x: cx, y: cy };

  // Concentric spiral/ring search around desired position
  for (let rad = 12; rad <= 160; rad += 12) {
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI * 2) / 12;
      const tx = Math.max(pad, Math.min(ROOM_WIDTH - pad, cx + Math.cos(a) * rad));
      const ty = Math.max(pad, Math.min(ROOM_HEIGHT - pad, cy + Math.sin(a) * rad));
      if (isSpotClearForRadius(tiles, tx, ty, r)) return { x: tx, y: ty };
    }
  }

  // Fallback: nearest clear walkable interior tile center in the room
  let bestClear: { x: number; y: number; dist: number } | null = null;
  let bestWalkable: { x: number; y: number; dist: number } | null = null;
  for (let row = 1; row <= ROOM_ROWS - 2; row++) {
    for (let col = 1; col <= ROOM_COLS - 2; col++) {
      if (isSolidGroundTile(tiles, col, row)) continue;
      const tx = col * TILE_SIZE + TILE_SIZE * 0.5;
      const ty = row * TILE_SIZE + TILE_SIZE * 0.5;
      const dist = Math.hypot(tx - cx, ty - cy);
      if (isSpotClearForRadius(tiles, tx, ty, r)) {
        if (!bestClear || dist < bestClear.dist) bestClear = { x: tx, y: ty, dist };
      } else if (!bestWalkable || dist < bestWalkable.dist) {
        bestWalkable = { x: tx, y: ty, dist };
      }
    }
  }
  if (bestClear) return { x: bestClear.x, y: bestClear.y };
  if (bestWalkable) return { x: bestWalkable.x, y: bestWalkable.y };
  return { x: ROOM_WIDTH * 0.5, y: ROOM_HEIGHT * 0.5 };
}

export function spawnEnemyEntity(
  kind: EnemyKind,
  x: number,
  y: number,
  loopCount: number,
  rng: SeededRng,
  difficulty: DifficultyMode = 'normal',
  champion?: ChampionKind,
  spawnGrace?: number,
  hpMult = 1
): EnemyEntity {
  const def = ENEMY_DEFS[kind];
  // Exponential endless scaling (Agent 7) + v5.1 step-by-step dimension ramp!
  const loopScale = Math.pow(1.58, loopCount);
  const diffScale = difficulty === 'chaos' ? 1.25 : 1;
  const champMult = champion ? CHAMPION_INFO[champion].hpMult : 1;
  const maxHp = Math.max(6, Math.round(def.hp * loopScale * diffScale * champMult * hpMult));

  return {
    id: allocEntityId(),
    kind,
    champion,
    x,
    y,
    vx: 0,
    vy: 0,
    kbVx: 0,
    kbVy: 0,
    z: 0,
    vz: 0,
    hp: maxHp,
    maxHp,
    shieldHits: champion === 'cyan' ? 3 : kind === 'boss_hydra' ? 4 : undefined,
    radius: champion ? Math.round(def.radius * 1.15) : def.radius,
    facing: rng.float(0, Math.PI * 2),
    spawnGrace: spawnGrace ?? (def.isBoss ? 0.85 : 0.45),
    stateTimer: rng.float(0.45, 1.15),
    attackCooldown: def.isBoss ? 1.05 : rng.float(0.75, 1.45),
    telegraphTimer: 0,
    phase: 1,
    comboStep: 0,
    hitFlash: 0,
    hitSquash: 0,
    poisonTimer: 0,
    poisonTick: 0,
    stunTimer: 0,
    freezeTimer: 0,
    shieldAngle: 0,
    shieldOpenTimer: 0,
    shieldBlockHits: 0,
    recentDamage: 0,
    goldDropsLeft: champion === 'gold' ? 4 : undefined,
    goldDropCooldown: 0,
    animSeed: rng.float(0, 100),
  };
}

/**
 * Weighted Q1–Q4 pool rolling with achievement unlock gating and cross-pool anti-duplicate fallback!
 */
export function rollItemFromPool(
  pool: ItemPool,
  rng: SeededRng,
  usedItemIds: Set<string>,
  allowActive = true,
  unlockedAchievements: string[] = [],
  luck = 0
): { itemKind: 'passive' | 'active'; itemId: string } {
  const isUnlocked = (ach?: string) => !ach || unlockedAchievements.includes(ach);

  const passiveCandidates = PASSIVE_ITEMS.filter(
    (p) => p.pools.includes(pool) && !usedItemIds.has(p.id) && isUnlocked(p.unlockAchievementId)
  );
  const activeCandidates = allowActive
    ? ACTIVE_ITEMS.filter((a) => a.pools.includes(pool) && !usedItemIds.has(a.id))
    : [];

  const wantActive =
    allowActive && activeCandidates.length > 0 && (passiveCandidates.length === 0 || rng.chance(0.2));

  const weightedPick = <T extends { quality: 1 | 2 | 3 | 4 }>(list: T[]): T => {
    const luckBoost = Math.max(0, luck) * 0.04;
    const weights = list.map((it) => {
      if (it.quality === 4) return 0.32 + luckBoost;
      if (it.quality === 3) return 0.72 + luckBoost * 0.5;
      if (it.quality === 2) return 1.1;
      return 1.2;
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let r = rng.next() * total;
    for (let i = 0; i < list.length; i++) {
      r -= weights[i];
      if (r <= 0) return list[i];
    }
    return list[list.length - 1];
  };

  if (wantActive) {
    const picked = weightedPick(activeCandidates);
    usedItemIds.add(picked.id);
    return { itemKind: 'active', itemId: picked.id };
  }
  if (passiveCandidates.length > 0) {
    const picked = weightedPick(passiveCandidates);
    usedItemIds.add(picked.id);
    return { itemKind: 'passive', itemId: picked.id };
  }

  // Cross-pool unused fallback before ever duplicating!
  const anyUnused = PASSIVE_ITEMS.filter(
    (p) => !usedItemIds.has(p.id) && !p.weaponOverride && isUnlocked(p.unlockAchievementId)
  );
  if (anyUnused.length > 0) {
    const picked = weightedPick(anyUnused);
    usedItemIds.add(picked.id);
    return { itemKind: 'passive', itemId: picked.id };
  }

  const statFallback = PASSIVE_ITEMS.filter((p) => !p.weaponOverride && p.stats);
  return { itemKind: 'passive', itemId: rng.pick(statFallback).id };
}

/**
 * Rolls an unused Cursed Risk/Reward Tradeoff passive from CURSED_PASSIVE_IDS,
 * falling back cleanly to the 'pact' pool if all cursed items were already rolled.
 */
function rollCursedTradeoffItem(
  rng: SeededRng,
  usedItemIds: Set<string>,
  unlockedAchievements: string[] = [],
  luck = 0
): { itemKind: 'passive' | 'active'; itemId: string } {
  const unusedCursed = CURSED_PASSIVE_IDS.filter((id) => !usedItemIds.has(id));
  if (unusedCursed.length > 0) {
    const pickedId = rng.pick(unusedCursed);
    usedItemIds.add(pickedId);
    return { itemKind: 'passive', itemId: pickedId };
  }
  return rollItemFromPool('pact', rng, usedItemIds, false, unlockedAchievements, luck);
}

function pickStreetDealerChipId(rng: SeededRng): string {
  const streetChips = CHIPS.filter(
    (c) => c.isSyringe || c.id.includes('blotter') || c.id.includes('lsd') || c.id.includes('trip')
  );
  return rng.pick(streetChips.length > 0 ? streetChips : CHIPS).id;
}

function populateCombatRoom(
  room: RoomData,
  dimension: DimensionId,
  loopCount: number,
  difficulty: DifficultyMode,
  distFromStart: number,
  tintedBudget: { left: number },
  rng: SeededRng,
  nextMutator: (allowed?: readonly RoomMutator[]) => RoomMutator
): void {
  const tpl = rng.pick(COMBAT_TEMPLATES);
  const flipX = rng.chance(0.5);
  const flipY = rng.chance(0.5);

  for (let ir = 0; ir < 11; ir++) {
    for (let ic = 0; ic < 9; ic++) {
      const sr = flipY ? 10 - ir : ir;
      const sc = flipX ? 8 - ic : ic;
      const ch = tpl[sr][sc];
      const r = ir + 1;
      const c = ic + 1;
      if (isDoorBufferTile(c, r)) continue;
      if (ch === 'R') {
        if (tintedBudget.left > 0 && rng.chance(0.055)) {
          room.tiles[r][c] = 'tinted_rock';
          tintedBudget.left--;
        } else {
          room.tiles[r][c] = 'rock';
        }
      } else if (ch === 'B') {
        if (!isBarrelNearDoorBuffer(c, r)) {
          room.tiles[r][c] = 'barrel';
          room.propHp[`${c},${r}`] = 9;
        }
      } else if (ch === 'C') {
        room.tiles[r][c] = 'crate';
        room.propHp[`${c},${r}`] = 7;
      } else if (ch === 'M') {
        room.tiles[r][c] = 'slime_pile';
        room.propHp[`${c},${r}`] = 6;
      } else if (ch === 'P') {
        room.tiles[r][c] = 'pit';
      } else if (ch === '^') {
        if (!isDoorAxisSprintTile(c, r)) {
          room.tiles[r][c] = 'spikes';
        }
      } else if (ch === 'S') {
        room.tiles[r][c] = 'slime';
      }
    }
  }
  clearDoorCorridors(room.tiles, room.propHp);

  // v4.1 Interdimensional Room Mutators:
  // Keep Dim 1 Room 1 (dist === 1) crisp on Normal (0%), 40% on Chaos, and 70% on all other combat rooms!
  const isDim1Opening = dimension === 1 && distFromStart === 1;
  const mutatorChance = isDim1Opening ? (difficulty === 'chaos' ? 0.4 : 0) : 0.7;
  if (mutatorChance > 0 && rng.chance(mutatorChance)) {
    room.mutator = nextMutator();
  }

  // puke_monsoon: add 2 extra tactical explosive barrels strictly outside doorway buffer + 1-tile clearance!
  if (room.mutator === 'puke_monsoon') {
    const barrelSpots: Array<{ c: number; r: number }> = [];
    for (let r = 2; r <= ROOM_ROWS - 3; r++) {
      for (let c = 2; c <= ROOM_COLS - 3; c++) {
        if (room.tiles[r][c] === 'floor' && !isBarrelNearDoorBuffer(c, r) && !(c === DOOR_COL && r === DOOR_ROW)) {
          barrelSpots.push({ c, r });
        }
      }
    }
    rng.shuffle(barrelSpots);
    for (let i = 0; i < Math.min(2, barrelSpots.length); i++) {
      const { c, r } = barrelSpots[i];
      room.tiles[r][c] = 'barrel';
      room.propHp[`${c},${r}`] = 9;
    }
  }

  // v5.2 Step-by-Step + Adaptive Curve: Crisp Dim 1 start -> Spicy Dim 2 -> Brutal Dim 3 Elden Ring!
  const theme = DIMENSION_THEMES[dimension];
  const isRoom1Dim1 = dimension === 1 && Math.abs(room.gx) + Math.abs(room.gy) === 1;
  const isInstantElden = difficulty === 'chaos' || loopCount > 0;
  const rawBudget =
    (dimension === 1 ? (isInstantElden ? 13.0 : 9.4) : dimension === 2 ? 15.8 : 22.0) +
    Math.min(dimension === 1 ? 4.8 : 6.4, distFromStart * (dimension === 1 ? 1.3 : 1.45)) +
    loopCount * 4.8 +
    (difficulty === 'chaos' ? 4.8 : 0);
  const baseBudget = isRoom1Dim1 && !isInstantElden ? rawBudget * 0.82 : rawBudget;

  // Step-by-step enemy HP multiplier & spawnGrace per dimension + room depth (adaptively scaled further on entry by player build power!)
  const roomHpMult = isInstantElden
    ? 1.08
    : dimension === 1
      ? 0.72 + Math.min(0.16, distFromStart * 0.05)
      : dimension === 2
        ? 0.98 + Math.min(0.14, distFromStart * 0.04)
        : 1.14 + Math.min(0.12, distFromStart * 0.035);
  const roomSpawnGrace = isInstantElden ? 0.34 : dimension === 1 ? 0.5 : dimension === 2 ? 0.42 : 0.34;

  const doorPoints = [
    { x: DOOR_COL * TILE_SIZE + 20, y: TILE_SIZE + 20 },
    { x: DOOR_COL * TILE_SIZE + 20, y: (ROOM_ROWS - 2) * TILE_SIZE + 20 },
    { x: TILE_SIZE + 20, y: DOOR_ROW * TILE_SIZE + 20 },
    { x: (ROOM_COLS - 2) * TILE_SIZE + 20, y: DOOR_ROW * TILE_SIZE + 20 },
  ];

  const floorSpots: Array<{ x: number; y: number }> = [];
  for (let r = 2; r <= ROOM_ROWS - 3; r++) {
    for (let c = 2; c <= ROOM_COLS - 3; c++) {
      if (room.tiles[r][c] === 'floor' && !isDoorBufferTile(c, r)) {
        const x = c * TILE_SIZE + TILE_SIZE * 0.5;
        const y = r * TILE_SIZE + TILE_SIZE * 0.5;
        const tooCloseToDoor = doorPoints.some((dp) => Math.hypot(dp.x - x, dp.y - y) < 110);
        if (!tooCloseToDoor) floorSpots.push({ x, y });
      }
    }
  }
  rng.shuffle(floorSpots);

  const typeCounts: Partial<Record<EnemyKind, number>> = {};
  const baseChampChance =
    isRoom1Dim1 && !isInstantElden
      ? 0
      : Math.min(
          0.78,
          (dimension === 1 ? (isInstantElden ? 0.3 : 0.14) : dimension === 2 ? 0.3 : 0.48) +
            loopCount * 0.1 +
            (difficulty === 'chaos' ? 0.2 : 0)
        );
  // blood_chaos mutator boosts Champion roll chance by +0.25!
  const champChance = Math.min(0.9, baseChampChance + (room.mutator === 'blood_chaos' ? 0.25 : 0));

  let budgetLeft = baseBudget;
  let spotIdx = 0;
  let attempts = 0;
  const maxEnemies = isRoom1Dim1 && !isInstantElden
    ? 4
    : Math.min(11, (dimension === 1 ? 6 : dimension === 2 ? 8 : 10) + Math.min(2, loopCount) + (difficulty === 'chaos' ? 1 : 0));

  while (budgetLeft >= 1.5 && room.enemies.length < maxEnemies && spotIdx < floorSpots.length && attempts < 34) {
    attempts++;
    const kind = rng.pick(theme.enemyPool);
    const def = ENEMY_DEFS[kind];
    // Keep Dim 1 Room 1 approachable (no heavy poop_golem/puke_hydra on the very first room in Normal!)
    if (isRoom1Dim1 && !isInstantElden && (kind === 'poop_golem' || kind === 'puke_hydra')) continue;
    const cap =
      kind === 'slime_hive'
        ? dimension === 1
          ? 1
          : 2
        : kind === 'shield_guard' || kind === 'synapse_leech' || kind === 'tentacle_worm'
          ? 2
          : 3;
    if ((typeCounts[kind] ?? 0) >= cap) continue;
    if (def.dangerCost > budgetLeft + 0.5 && room.enemies.length >= (dimension === 1 ? 3 : 4)) continue;

    const champion = rng.chance(champChance) ? rng.pick(CHAMPIONS) : undefined;
    const spawnRadius = champion ? Math.round(def.radius * 1.15) : def.radius;
    const spot = pickClearSpawnSpot(room.tiles, floorSpots, spotIdx, spawnRadius, Boolean(def.flying));
    spotIdx++;
    room.enemies.push(spawnEnemyEntity(kind, spot.x, spot.y, loopCount, rng, difficulty, champion, roomSpawnGrace, roomHpMult));
    typeCounts[kind] = (typeCounts[kind] ?? 0) + 1;
    budgetLeft -= def.dangerCost + (champion ? 0.85 : 0);
  }

  // Smooth enemy floor: 3 in Dim 1 Room 1, 4 in Dim 1+, 4+ everywhere else!
  const minEnemies = isRoom1Dim1 && !isInstantElden ? 3 : 4;
  while (room.enemies.length < minEnemies && spotIdx < floorSpots.length) {
    const fallbackPool =
      isRoom1Dim1 && !isInstantElden
        ? theme.enemyPool.filter((k) => k !== 'slime_hive' && k !== 'poop_golem' && k !== 'puke_hydra')
        : isRoom1Dim1 && (typeCounts.slime_hive ?? 0) >= 1
          ? theme.enemyPool.filter((k) => k !== 'slime_hive')
          : theme.enemyPool;
    const kind = rng.pick(fallbackPool.length > 0 ? fallbackPool : theme.enemyPool);
    const def = ENEMY_DEFS[kind];
    const champion = rng.chance(champChance) ? rng.pick(CHAMPIONS) : undefined;
    const spawnRadius = champion ? Math.round(def.radius * 1.15) : def.radius;
    const spot = pickClearSpawnSpot(room.tiles, floorSpots, spotIdx, spawnRadius, Boolean(def.flying));
    spotIdx++;
    room.enemies.push(spawnEnemyEntity(kind, spot.x, spot.y, loopCount, rng, difficulty, champion, roomSpawnGrace, roomHpMult));
    typeCounts[kind] = (typeCounts[kind] ?? 0) + 1;
  }

  // Mid-fight Portal Rift reinforcement waves ramp smoothly across dimensions (none in Dim 1 Room 1!)
  const riftChance =
    isRoom1Dim1 && !isInstantElden
      ? 0
      : dimension === 1
        ? isInstantElden ? 0.42 : 0.24
        : dimension === 2
          ? 0.4
          : 0.56;
  if (distFromStart >= 1 && riftChance > 0 && rng.chance(riftChance)) {
    room.reinforcementPending = true;
  }
}

/**
 * v4.1 Chaos-Karussell (`warp_arena`): uncleared combat arena with a swirling central Gravity Vortex,
 * guaranteed varied mutator from the floor bag, 2 opposite mid-edge tactical barrels, cleared center 3x3,
 * and 4–8 safely spaced enemies scaling cleanly by dimension.
 */
function populateWarpArena(
  room: RoomData,
  dimension: DimensionId,
  loopCount: number,
  difficulty: DifficultyMode,
  rng: SeededRng,
  nextMutator: (allowed?: readonly RoomMutator[]) => RoomMutator
): void {
  const cx = ROOM_WIDTH * 0.5;
  const cy = ROOM_HEIGHT * 0.5;
  room.vortexCenter = { x: cx, y: cy, radius: 135 };
  room.mutator = nextMutator(WARP_ARENA_MUTATORS);

  // 2 opposite mid-edge tactical barrels cleanly outside W/E door buffers (row 5..7),
  // outside the 135px center vortex & center 3x3, and out of corner Blink escape lanes!
  for (const [bc, br] of [
    [2, 4],
    [8, 8],
  ] as const) {
    if (!isDoorBufferTile(bc, br)) {
      room.tiles[br][bc] = 'barrel';
      room.propHp[`${bc},${br}`] = 9;
    }
  }

  // Explicitly guarantee the middle 3x3 around the vortex is clear of rocks/obstacles
  for (let r = DOOR_ROW - 1; r <= DOOR_ROW + 1; r++) {
    for (let c = DOOR_COL - 1; c <= DOOR_COL + 1; c++) {
      room.tiles[r][c] = 'floor';
      delete room.propHp[`${c},${r}`];
    }
  }
  clearDoorCorridors(room.tiles, room.propHp);

  const doorPoints = [
    { x: DOOR_COL * TILE_SIZE + 20, y: TILE_SIZE + 20 },
    { x: DOOR_COL * TILE_SIZE + 20, y: (ROOM_ROWS - 2) * TILE_SIZE + 20 },
    { x: TILE_SIZE + 20, y: DOOR_ROW * TILE_SIZE + 20 },
    { x: (ROOM_COLS - 2) * TILE_SIZE + 20, y: DOOR_ROW * TILE_SIZE + 20 },
  ];

  const arenaSpots: Array<{ x: number; y: number }> = [];
  for (let r = 2; r <= ROOM_ROWS - 3; r++) {
    for (let c = 2; c <= ROOM_COLS - 3; c++) {
      if (room.tiles[r][c] !== 'floor' || isDoorBufferTile(c, r)) continue;
      const x = c * TILE_SIZE + TILE_SIZE * 0.5;
      const y = r * TILE_SIZE + TILE_SIZE * 0.5;
      if (Math.hypot(x - cx, y - cy) <= 70) continue;
      const tooCloseToDoor = doorPoints.some((dp) => Math.hypot(dp.x - x, dp.y - y) < 110);
      if (!tooCloseToDoor) arenaSpots.push({ x, y });
    }
  }
  rng.shuffle(arenaSpots);

  const theme = DIMENSION_THEMES[dimension];
  const isInstantElden = difficulty === 'chaos' || loopCount > 0;
  const warpHpMult = isInstantElden ? 1.0 : dimension === 1 ? 0.66 : dimension === 2 ? 0.88 : 1.06;
  const warpGrace = isInstantElden ? 0.34 : dimension === 1 ? 0.54 : dimension === 2 ? 0.44 : 0.34;
  const minWarp = dimension === 1 && !isInstantElden ? 4 : 5;
  const targetCount = Math.min(
    8,
    Math.max(minWarp, (dimension === 1 && !isInstantElden ? 4 : 5) + (dimension >= 2 ? 1 : 0) + (isInstantElden ? 1 : rng.int(0, 1)))
  );
  const baseChampChance = Math.min(
    0.82,
    (dimension === 1 ? (isInstantElden ? 0.3 : 0.14) : dimension === 2 ? 0.3 : 0.5) +
      loopCount * 0.1 +
      (difficulty === 'chaos' ? 0.2 : 0)
  );
  const champChance = Math.min(0.92, baseChampChance + (room.mutator === 'blood_chaos' ? 0.25 : 0));

  const typeCounts: Partial<Record<EnemyKind, number>> = {};
  let spotIdx = 0;
  let attempts = 0;
  while (room.enemies.length < targetCount && spotIdx < arenaSpots.length && attempts < 34) {
    attempts++;
    const kind = rng.pick(theme.enemyPool);
    const cap = kind === 'slime_hive' && dimension === 1 ? 1 : 2;
    if ((typeCounts[kind] ?? 0) >= cap) continue;
    const def = ENEMY_DEFS[kind];
    const champion = rng.chance(champChance) ? rng.pick(CHAMPIONS) : undefined;
    const spawnRadius = champion ? Math.round(def.radius * 1.15) : def.radius;
    const spot = pickClearSpawnSpot(room.tiles, arenaSpots, spotIdx, spawnRadius, Boolean(def.flying));
    spotIdx++;
    room.enemies.push(spawnEnemyEntity(kind, spot.x, spot.y, loopCount, rng, difficulty, champion, warpGrace, warpHpMult));
    typeCounts[kind] = (typeCounts[kind] ?? 0) + 1;
  }

  while (room.enemies.length < minWarp && spotIdx < arenaSpots.length) {
    const kind = rng.pick(theme.enemyPool);
    const def = ENEMY_DEFS[kind];
    const champion = rng.chance(champChance) ? rng.pick(CHAMPIONS) : undefined;
    const spawnRadius = champion ? Math.round(def.radius * 1.15) : def.radius;
    const spot = pickClearSpawnSpot(room.tiles, arenaSpots, spotIdx, spawnRadius, Boolean(def.flying));
    spotIdx++;
    room.enemies.push(spawnEnemyEntity(kind, spot.x, spot.y, loopCount, rng, difficulty, champion, warpGrace, warpHpMult));
  }
}

export function generateFloor(
  dimension: DimensionId,
  loopCount: number,
  rng: SeededRng,
  usedItemIds: Set<string>,
  difficulty: DifficultyMode = 'normal',
  unlockedAchievements: string[] = [],
  luck = 0,
  allianzChance = 0.25,
  prevBossKind?: EnemyKind
): FloorData {
  const theme = DIMENSION_THEMES[dimension];
  // Expanded room counts so Shop economy & Active Item charges shine (Agent 7)!
  const targetRoomCount = dimension === 1 ? 10 : dimension === 2 ? 12 : 14;

  let coords: Array<{ gx: number; gy: number }> = [];
  let coordSet = new Set<string>();

  for (let attempt = 0; attempt < 30; attempt++) {
    coords = [{ gx: 0, gy: 0 }];
    coordSet = new Set(['0,0']);
    const queue: Array<{ gx: number; gy: number }> = [{ gx: 0, gy: 0 }];

    while (coords.length < targetRoomCount && queue.length > 0) {
      const idx = rng.int(0, queue.length - 1);
      const cur = queue.splice(idx, 1)[0];
      const dirs = rng.shuffle([...DIRS]);
      for (const dir of dirs) {
        if (coords.length >= targetRoomCount) break;
        const nx = cur.gx + DIR_OFFSET[dir].dx;
        const ny = cur.gy + DIR_OFFSET[dir].dy;
        const nk = roomKey(nx, ny);
        if (coordSet.has(nk)) continue;
        if (Math.abs(nx) > 3 || Math.abs(ny) > 3) continue;

        let adj = 0;
        for (const d2 of DIRS) {
          if (coordSet.has(roomKey(nx + DIR_OFFSET[d2].dx, ny + DIR_OFFSET[d2].dy))) adj++;
        }
        if (adj > 1) continue;

        coordSet.add(nk);
        const node = { gx: nx, gy: ny };
        coords.push(node);
        queue.push(node);
      }
      if (queue.length === 0 && coords.length < targetRoomCount) {
        queue.push(rng.pick(coords));
      }
    }

    const deadEnds = coords.filter((c) => {
      if (c.gx === 0 && c.gy === 0) return false;
      let n = 0;
      for (const d of DIRS) {
        if (coordSet.has(roomKey(c.gx + DIR_OFFSET[d].dx, c.gy + DIR_OFFSET[d].dy))) n++;
      }
      return n === 1;
    });
    if (coords.length >= targetRoomCount && deadEnds.length >= 4) break;
  }

  // BFS distances from start (0,0)
  const distMap = new Map<string, number>();
  distMap.set('0,0', 0);
  const bfsQ: Array<{ gx: number; gy: number }> = [{ gx: 0, gy: 0 }];
  while (bfsQ.length > 0) {
    const cur = bfsQ.shift()!;
    const cd = distMap.get(roomKey(cur.gx, cur.gy))!;
    for (const d of DIRS) {
      const nx = cur.gx + DIR_OFFSET[d].dx;
      const ny = cur.gy + DIR_OFFSET[d].dy;
      const nk = roomKey(nx, ny);
      if (coordSet.has(nk) && !distMap.has(nk)) {
        distMap.set(nk, cd + 1);
        bfsQ.push({ gx: nx, gy: ny });
      }
    }
  }

  const typeMap = new Map<string, RoomType>();
  for (const c of coords) typeMap.set(roomKey(c.gx, c.gy), 'combat');
  typeMap.set('0,0', 'start');

  const nonStart = coords.filter((c) => !(c.gx === 0 && c.gy === 0));
  const degree = (gx: number, gy: number) =>
    DIRS.reduce((acc, d) => acc + (coordSet.has(roomKey(gx + DIR_OFFSET[d].dx, gy + DIR_OFFSET[d].dy)) ? 1 : 0), 0);

  const deadEnds = nonStart
    .filter((c) => degree(c.gx, c.gy) === 1)
    .sort((a, b) => (distMap.get(roomKey(b.gx, b.gy)) ?? 0) - (distMap.get(roomKey(a.gx, a.gy)) ?? 0));

  const byDistDesc = [...nonStart].sort(
    (a, b) => (distMap.get(roomKey(b.gx, b.gy)) ?? 0) - (distMap.get(roomKey(a.gx, a.gy)) ?? 0)
  );

  // Boss at farthest dead-end
  const bossCoord = deadEnds[0] ?? byDistDesc[0];
  const bossKey = roomKey(bossCoord.gx, bossCoord.gy);
  typeMap.set(bossKey, 'boss');

  // Avoid clustering all special rooms at dist 1 from start (Agent 3)!
  const pickSpecial = (exclude: Set<string>, preferFar = true): string | null => {
    const farDead = deadEnds.find((c) => !exclude.has(roomKey(c.gx, c.gy)) && (distMap.get(roomKey(c.gx, c.gy)) ?? 0) >= 2);
    if (preferFar && farDead) return roomKey(farDead.gx, farDead.gy);
    const freeDead = deadEnds.find((c) => !exclude.has(roomKey(c.gx, c.gy)));
    if (freeDead) return roomKey(freeDead.gx, freeDead.gy);
    const farAny = byDistDesc.find((c) => !exclude.has(roomKey(c.gx, c.gy)));
    return farAny ? roomKey(farAny.gx, farAny.gy) : null;
  };

  const claimed = new Set<string>(['0,0', bossKey]);
  const treasureKey = pickSpecial(claimed, true);
  if (treasureKey) {
    typeMap.set(treasureKey, 'treasure');
    claimed.add(treasureKey);
  }
  const shopKey = pickSpecial(claimed, true);
  if (shopKey) {
    typeMap.set(shopKey, 'shop');
    claimed.add(shopKey);
  }
  const glitchKey = pickSpecial(claimed, true);
  if (glitchKey) {
    typeMap.set(glitchKey, 'glitch');
    claimed.add(glitchKey);
  }
  // Arcade room on Dim 2+ (Blood Donation + Slot Machine!)
  if (dimension >= 2 || loopCount > 0) {
    const arcadeKey = pickSpecial(claimed, false);
    if (arcadeKey) {
      typeMap.set(arcadeKey, 'arcade');
      claimed.add(arcadeKey);
    }
  }

  // v4.0 Special Rooms: guarantee at least 2 of the 3 new types (mutation_lab, warp_arena, flea_market) per floor!
  const newSpecialPool: RoomType[] = rng.shuffle(['mutation_lab', 'warp_arena', 'flea_market']);
  const newSpecialCount = dimension >= 3 || (dimension === 2 && rng.chance(0.45)) ? 3 : 2;
  const chosenNewSpecials = newSpecialPool.slice(0, newSpecialCount);

  const spawnLeafForSpecial = (specialType: RoomType): string | null => {
    const candidates: Array<{ gx: number; gy: number; parentKey: string; score: number }> = [];
    const seen = new Set<string>();
    for (const c of coords) {
      const pk = roomKey(c.gx, c.gy);
      // Never attach extra leaves directly onto Boss or (potentially locked) Treasure rooms!
      if (pk === bossKey || pk === treasureKey) continue;
      for (const d of DIRS) {
        const nx = c.gx + DIR_OFFSET[d].dx;
        const ny = c.gy + DIR_OFFSET[d].dy;
        const nk = roomKey(nx, ny);
        if (coordSet.has(nk) || seen.has(nk)) continue;
        if (Math.abs(nx) > 4 || Math.abs(ny) > 4) continue;
        seen.add(nk);

        let adj = 0;
        let touchesBossOrTreasure = false;
        for (const d2 of DIRS) {
          const ak = roomKey(nx + DIR_OFFSET[d2].dx, ny + DIR_OFFSET[d2].dy);
          if (coordSet.has(ak)) {
            adj++;
            if (ak === bossKey || ak === treasureKey) touchesBossOrTreasure = true;
          }
        }
        if (adj !== 1 || touchesBossOrTreasure) continue;

        const parentType = typeMap.get(pk);
        const parentDist = distMap.get(pk) ?? 0;
        const parentScore = parentType === 'combat' ? 12 : parentType === 'start' ? 4 : 0;
        const within3 = Math.abs(nx) <= 3 && Math.abs(ny) <= 3 ? 10 : 0;
        const score = within3 + parentScore + Math.min(4, parentDist) + rng.float(0, 2);
        candidates.push({ gx: nx, gy: ny, parentKey: pk, score });
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    if (candidates.length === 0) return null;
    const pick = candidates[0];
    const lk = roomKey(pick.gx, pick.gy);
    coords.push({ gx: pick.gx, gy: pick.gy });
    coordSet.add(lk);
    distMap.set(lk, (distMap.get(pick.parentKey) ?? 0) + 1);
    typeMap.set(lk, specialType);
    claimed.add(lk);
    return lk;
  };

  let remainingCombat = coords.filter((c) => typeMap.get(roomKey(c.gx, c.gy)) === 'combat').length;

  for (const specialType of chosenNewSpecials) {
    let assignedKey: string | null = null;

    if (specialType === 'warp_arena') {
      const farDead = deadEnds.find(
        (c) => !claimed.has(roomKey(c.gx, c.gy)) && (distMap.get(roomKey(c.gx, c.gy)) ?? 0) >= 2
      );
      if (farDead) {
        assignedKey = roomKey(farDead.gx, farDead.gy);
      } else if (remainingCombat >= 5) {
        const farCombat = byDistDesc.find(
          (c) => !claimed.has(roomKey(c.gx, c.gy)) && (distMap.get(roomKey(c.gx, c.gy)) ?? 0) >= 2
        );
        if (farCombat) assignedKey = roomKey(farCombat.gx, farCombat.gy);
      }
      if (assignedKey) {
        typeMap.set(assignedKey, specialType);
        claimed.add(assignedKey);
        remainingCombat--;
      } else {
        assignedKey = spawnLeafForSpecial(specialType);
      }
    } else {
      const freeDead =
        remainingCombat >= 5
          ? deadEnds.find(
              (c) => !claimed.has(roomKey(c.gx, c.gy)) && (distMap.get(roomKey(c.gx, c.gy)) ?? 0) >= 2
            ) ?? deadEnds.find((c) => !claimed.has(roomKey(c.gx, c.gy)))
          : undefined;
      if (freeDead) {
        assignedKey = roomKey(freeDead.gx, freeDead.gy);
        typeMap.set(assignedKey, specialType);
        claimed.add(assignedKey);
        remainingCombat--;
      } else {
        assignedKey = spawnLeafForSpecial(specialType);
      }
    }

    if (!assignedKey) {
      const fallbackKey = pickSpecial(claimed, true);
      if (fallbackKey) {
        typeMap.set(fallbackKey, specialType);
        claimed.add(fallbackKey);
        remainingCombat--;
      }
    }
  }

  // Secret Room (prefer >= 2 adjacent non-boss rooms, avoid touching Treasure if possible!)
  const candidateSecrets: Array<{ gx: number; gy: number; score: number }> = [];
  const checked = new Set<string>();
  for (const c of coords) {
    for (const d of DIRS) {
      const sx = c.gx + DIR_OFFSET[d].dx;
      const sy = c.gy + DIR_OFFSET[d].dy;
      const sk = roomKey(sx, sy);
      if (coordSet.has(sk) || checked.has(sk)) continue;
      checked.add(sk);
      let adjNormal = 0;
      let touchesBoss = false;
      let touchesTreasure = false;
      for (const d2 of DIRS) {
        const nk = roomKey(sx + DIR_OFFSET[d2].dx, sy + DIR_OFFSET[d2].dy);
        if (coordSet.has(nk)) {
          if (nk === bossKey) touchesBoss = true;
          else {
            if (nk === treasureKey) touchesTreasure = true;
            adjNormal++;
          }
        }
      }
      if (!touchesBoss && adjNormal >= 1) {
        candidateSecrets.push({
          gx: sx,
          gy: sy,
          score: adjNormal * 12 - (touchesTreasure ? 6 : 0) - (Math.abs(sx) + Math.abs(sy)),
        });
      }
    }
  }
  candidateSecrets.sort((a, b) => b.score - a.score);
  if (candidateSecrets.length > 0) {
    const sec = { gx: candidateSecrets[0].gx, gy: candidateSecrets[0].gy };
    const sk = roomKey(sec.gx, sec.gy);
    coords.push(sec);
    coordSet.add(sk);
    typeMap.set(sk, 'secret');
  }

  // Cap Tinted Rocks strictly to 2 per floor (Agent 3 & 7)!
  const tintedBudget = { left: 2 };
  let bossKind: EnemyKind;
  if (dimension === 3) {
    bossKind = 'boss_andre';
  } else {
    const filteredPool = theme.bossPool.filter((k) => k !== prevBossKind);
    const pool = filteredPool.length > 0 ? filteredPool : theme.bossPool;
    const arminEligible = pool.includes('boss_armin');
    const arminChance = dimension === 1 ? 0.45 : 0.38;
    const nonArmin = pool.filter((k) => k !== 'boss_armin');
    if (arminEligible && rng.chance(arminChance)) {
      bossKind = 'boss_armin';
    } else if (nonArmin.length > 0) {
      bossKind = rng.pick(nonArmin);
    } else {
      bossKind = rng.pick(pool);
    }
  }
  const shopItemPrice = dimension === 1 ? 11 : dimension === 2 ? 12 : 13;

  // v4.1 Deterministically shuffled floor mutator bag so every floor showcases diverse mutators
  // with zero back-to-back repeats (even across bag refills or warp_arena filtered draws).
  const floorMutatorBag: RoomMutator[] = rng.shuffle([...ALL_MUTATORS]);
  let lastMutator: RoomMutator | undefined;

  const refillMutatorBag = (): void => {
    const missing = ALL_MUTATORS.filter((m) => !floorMutatorBag.includes(m));
    const batch = rng.shuffle(missing.length > 0 ? missing : [...ALL_MUTATORS]);
    if (floorMutatorBag.length === 0 && lastMutator && batch.length > 1 && batch[batch.length - 1] === lastMutator) {
      const swapIdx = rng.int(0, batch.length - 2);
      const tmp = batch[batch.length - 1];
      batch[batch.length - 1] = batch[swapIdx];
      batch[swapIdx] = tmp;
    }
    floorMutatorBag.unshift(...batch);
  };

  const nextMutator = (allowed?: readonly RoomMutator[]): RoomMutator => {
    const matchesAllowed = (m: RoomMutator): boolean => !allowed || allowed.includes(m);

    if (!floorMutatorBag.some(matchesAllowed)) {
      refillMutatorBag();
    }

    let pickIdx = -1;
    for (let i = floorMutatorBag.length - 1; i >= 0; i--) {
      const m = floorMutatorBag[i];
      if (matchesAllowed(m) && m !== lastMutator) {
        pickIdx = i;
        break;
      }
    }
    if (pickIdx < 0) {
      refillMutatorBag();
      for (let i = floorMutatorBag.length - 1; i >= 0; i--) {
        const m = floorMutatorBag[i];
        if (matchesAllowed(m) && m !== lastMutator) {
          pickIdx = i;
          break;
        }
      }
    }
    if (pickIdx < 0) {
      for (let i = floorMutatorBag.length - 1; i >= 0; i--) {
        if (matchesAllowed(floorMutatorBag[i])) {
          pickIdx = i;
          break;
        }
      }
    }

    const picked = floorMutatorBag.splice(Math.max(0, pickIdx), 1)[0];
    lastMutator = picked;
    return picked;
  };

  const rooms: Record<string, RoomData> = {};
  for (const c of coords) {
    const key = roomKey(c.gx, c.gy);
    const type = typeMap.get(key) ?? 'combat';
    const room: RoomData = {
      key,
      gx: c.gx,
      gy: c.gy,
      type,
      tiles: createEmptyGrid(),
      propHp: {},
      doors: {},
      visited: type === 'start',
      cleared: type !== 'combat' && type !== 'boss' && type !== 'warp_arena',
      glitchWave: 0,
      enemies: [],
      pickups: [],
      pedestals: [],
      machines: [],
      decals: [],
      decorSeed: rng.int(1, 999999),
    };

    if (type === 'combat') {
      populateCombatRoom(
        room,
        dimension,
        loopCount,
        difficulty,
        distMap.get(key) ?? 1,
        tintedBudget,
        rng,
        nextMutator
      );
    } else if (type === 'treasure') {
      // Corner decor rocks + Choice Treasure (25% chance: pick 1 of 2!)
      room.tiles[2][2] = 'rock';
      room.tiles[2][8] = 'rock';
      room.tiles[10][2] = 'rock';
      room.tiles[10][8] = 'rock';
      if (rng.chance(0.28)) {
        const a = rollItemFromPool('treasure', rng, usedItemIds, true, unlockedAchievements, luck);
        const b = rollItemFromPool('treasure', rng, usedItemIds, true, unlockedAchievements, luck);
        room.pedestals.push(
          {
            id: allocEntityId(),
            x: 3.8 * TILE_SIZE,
            y: 6.5 * TILE_SIZE,
            itemKind: a.itemKind,
            itemId: a.itemId,
            choiceGroup: 1,
            taken: false,
          },
          {
            id: allocEntityId(),
            x: 7.2 * TILE_SIZE,
            y: 6.5 * TILE_SIZE,
            itemKind: b.itemKind,
            itemId: b.itemId,
            choiceGroup: 1,
            taken: false,
          }
        );
      } else {
        const rolled = rollItemFromPool('treasure', rng, usedItemIds, true, unlockedAchievements, luck);
        room.pedestals.push({
          id: allocEntityId(),
          x: 5.5 * TILE_SIZE,
          y: 6.5 * TILE_SIZE,
          itemKind: rolled.itemKind,
          itemId: rolled.itemId,
          taken: false,
        });
      }
    } else if (type === 'shop') {
      // v5.3 Black-Market Apothecary: Blorg behind counter at (2.35, 2.85), reroll top-right (344, 126) & drug_sampler lower-left (124, 368)
      // Separated by 327px (>> 176px bomb double-hit span) while keeping all 4 doorway buffers wide open!
      room.machines.push(
        {
          id: allocEntityId(),
          kind: 'reroll',
          x: 8.6 * TILE_SIZE,
          y: 3.15 * TILE_SIZE,
          cost: 4,
          uses: 0,
          broken: false,
          cooldown: 0,
        },
        {
          id: allocEntityId(),
          kind: 'drug_sampler',
          x: 3.1 * TILE_SIZE,
          y: 9.2 * TILE_SIZE,
          cost: 0,
          uses: 0,
          broken: false,
          cooldown: 0,
        }
      );

      // Pedestal 1: Standard Space-Substance (shop or treasure pool)
      const shopItem = rollItemFromPool(
        rng.chance(0.6) ? 'shop' : 'treasure',
        rng,
        usedItemIds,
        true,
        unlockedAchievements,
        luck
      );
      room.pedestals.push({
        id: allocEntityId(),
        x: 2.55 * TILE_SIZE,
        y: 6.35 * TILE_SIZE,
        itemKind: shopItem.itemKind,
        itemId: shopItem.itemId,
        priceCoins: shopItemPrice,
        isCursedSlot: false,
        taken: false,
      });

      // Pedestal 2: SCHWARZMARKT-RISIKO-STOFF — guaranteed Cursed Tradeoff (50% 9◉ discount / 50% 1❤ Blood Deal!)
      const blackMarketItem = rollCursedTradeoffItem(rng, usedItemIds, unlockedAchievements, luck);
      const isBloodDeal = rng.chance(0.5);
      room.pedestals.push({
        id: allocEntityId(),
        x: 4.45 * TILE_SIZE,
        y: 6.35 * TILE_SIZE,
        itemKind: blackMarketItem.itemKind,
        itemId: blackMarketItem.itemId,
        priceCoins: isBloodDeal ? undefined : 9,
        priceHearts: isBloodDeal ? 1 : undefined,
        isCursedSlot: true,
        taken: false,
      });

      // 3 Curated Street-Dealer Pickups cleanly spaced along y = 8.0 * TILE_SIZE (clear of East/South door buffers & funnel magnet!)
      const pickupXs = [5.5, 6.6, 7.7];
      const shopPickups: Array<{ kind: PickupEntity['kind']; price: number; chipId?: string; trinketId?: string }> = [
        { kind: 'heart_full', price: 4 },
        { kind: 'shield_heart', price: 6 },
        rng.chance(0.55)
          ? { kind: 'chip', price: 5, chipId: pickStreetDealerChipId(rng) }
          : { kind: 'trinket', price: 6, trinketId: rng.pick(TRINKETS).id },
      ];
      shopPickups.forEach((sp, idx) => {
        room.pickups.push({
          id: allocEntityId(),
          kind: sp.kind,
          x: pickupXs[idx] * TILE_SIZE,
          y: 8.0 * TILE_SIZE,
          vx: 0,
          vy: 0,
          price: sp.price,
          chipId: sp.chipId,
          trinketId: sp.trinketId,
          bobPhase: idx * 1.1,
        });
      });
    } else if (type === 'arcade') {
      // Blood Donation Machine + Blorg Slot Machine!
      room.machines.push(
        {
          id: allocEntityId(),
          kind: 'blood',
          x: 3.4 * TILE_SIZE,
          y: 6.5 * TILE_SIZE,
          cost: 1, // 1 half-heart
          uses: 0,
          broken: false,
          cooldown: 0,
        },
        {
          id: allocEntityId(),
          kind: 'slot',
          x: 7.6 * TILE_SIZE,
          y: 6.5 * TILE_SIZE,
          cost: 1, // 1 coin
          uses: 0,
          broken: false,
          cooldown: 0,
        }
      );
      room.pickups.push({
        id: allocEntityId(),
        kind: 'coin',
        x: 5.5 * TILE_SIZE,
        y: 8.6 * TILE_SIZE,
        vx: 0,
        vy: 0,
        bobPhase: 0,
      });
    } else if (type === 'mutation_lab') {
      // Mutations-Roulette: 2 FREE choiceGroup-2 Cursed Tradeoff pedestals + central mutator_pod decline reward!
      const cursedA = rollCursedTradeoffItem(rng, usedItemIds, unlockedAchievements, luck);
      const cursedB = rollCursedTradeoffItem(rng, usedItemIds, unlockedAchievements, luck);
      room.pedestals.push(
        {
          id: allocEntityId(),
          x: 3.5 * TILE_SIZE,
          y: 6.2 * TILE_SIZE,
          itemKind: cursedA.itemKind,
          itemId: cursedA.itemId,
          choiceGroup: 2,
          taken: false,
        },
        {
          id: allocEntityId(),
          x: 7.5 * TILE_SIZE,
          y: 6.2 * TILE_SIZE,
          itemKind: cursedB.itemKind,
          itemId: cursedB.itemId,
          choiceGroup: 2,
          taken: false,
        }
      );
      room.machines.push({
        id: allocEntityId(),
        kind: 'mutator_pod',
        x: 5.5 * TILE_SIZE,
        y: 8.6 * TILE_SIZE,
        cost: 0,
        uses: 0,
        broken: false,
        cooldown: 0,
      });
    } else if (type === 'warp_arena') {
      populateWarpArena(room, dimension, loopCount, difficulty, rng, nextMutator);
    } else if (type === 'flea_market') {
      // Schrott-Schmelze: Smelter machine (6◉) + 2 discounted chaotic pedestals (8◉) + 1 cheap pickup (3◉)!
      room.machines.push({
        id: allocEntityId(),
        kind: 'smelter',
        x: 5.5 * TILE_SIZE,
        y: 4.4 * TILE_SIZE,
        cost: 6,
        uses: 0,
        broken: false,
        cooldown: 0,
      });

      const cursedDeal = rollCursedTradeoffItem(rng, usedItemIds, unlockedAchievements, luck);
      const bargainItem = rollItemFromPool(
        rng.chance(0.5) ? 'treasure' : 'shop',
        rng,
        usedItemIds,
        true,
        unlockedAchievements,
        luck
      );
      room.pedestals.push(
        {
          id: allocEntityId(),
          x: 3.4 * TILE_SIZE,
          y: 7.4 * TILE_SIZE,
          itemKind: cursedDeal.itemKind,
          itemId: cursedDeal.itemId,
          priceCoins: 8,
          taken: false,
        },
        {
          id: allocEntityId(),
          x: 7.6 * TILE_SIZE,
          y: 7.4 * TILE_SIZE,
          itemKind: bargainItem.itemKind,
          itemId: bargainItem.itemId,
          priceCoins: 8,
          taken: false,
        }
      );

      const cheapRoll = rng.next();
      const cheapPickup: { kind: PickupEntity['kind']; chipId?: string; trinketId?: string } =
        cheapRoll < 0.22
          ? { kind: 'bomb' }
          : cheapRoll < 0.44
            ? { kind: 'key' }
            : cheapRoll < 0.62
              ? { kind: 'battery' }
              : cheapRoll < 0.78
                ? { kind: 'shield_heart' }
                : cheapRoll < 0.9
                  ? { kind: 'chip', chipId: rng.pick(CHIPS).id }
                  : { kind: 'trinket', trinketId: rng.pick(TRINKETS).id };
      room.pickups.push({
        id: allocEntityId(),
        kind: cheapPickup.kind,
        x: 5.5 * TILE_SIZE,
        y: 8.8 * TILE_SIZE,
        vx: 0,
        vy: 0,
        price: 3,
        chipId: cheapPickup.chipId,
        trinketId: cheapPickup.trinketId,
        bobPhase: rng.float(0, 6),
      });
    } else if (type === 'secret') {
      room.tiles[2][2] = 'tinted_rock';
      room.tiles[2][8] = 'crate';
      room.propHp['8,2'] = 7;
      if (rng.chance(0.6)) {
        const secItem = rollItemFromPool('secret', rng, usedItemIds, true, unlockedAchievements, luck);
        room.pedestals.push({
          id: allocEntityId(),
          x: 5.5 * TILE_SIZE,
          y: 6.0 * TILE_SIZE,
          itemKind: secItem.itemKind,
          itemId: secItem.itemId,
          taken: false,
        });
      } else {
        room.pickups.push({
          id: allocEntityId(),
          kind: 'chest_gold',
          x: 5.5 * TILE_SIZE,
          y: 6.0 * TILE_SIZE,
          vx: 0,
          vy: 0,
          bobPhase: 0,
        });
      }
      for (let i = 0; i < 4; i++) {
        room.pickups.push({
          id: allocEntityId(),
          kind: i === 0 ? 'coin_5' : 'coin',
          x: (3.6 + i * 1.2) * TILE_SIZE,
          y: 8.2 * TILE_SIZE,
          vx: 0,
          vy: 0,
          bobPhase: i,
        });
      }
    } else if (type === 'glitch') {
      room.tiles[3][3] = 'barrel';
      room.propHp['3,3'] = 9;
      room.tiles[3][7] = 'barrel';
      room.propHp['7,3'] = 9;
      room.tiles[9][3] = 'barrel';
      room.propHp['3,9'] = 9;
      room.tiles[9][7] = 'barrel';
      room.propHp['7,9'] = 9;
      room.pickups.push({
        id: allocEntityId(),
        kind: 'chest_gold',
        x: 5.5 * TILE_SIZE,
        y: 6.5 * TILE_SIZE,
        vx: 0,
        vy: 0,
        bobPhase: 0,
      });
    } else if (type === 'boss') {
      if (dimension === 1) {
        room.tiles[3][2] = 'barrel';
        room.propHp['2,3'] = 9;
        room.tiles[9][8] = 'barrel';
        room.propHp['8,9'] = 9;
      } else if (dimension === 2) {
        room.tiles[3][3] = 'slime';
        room.tiles[9][7] = 'slime';
        room.tiles[3][7] = 'barrel';
        room.propHp['7,3'] = 9;
      } else {
        // ANDRE's Arena: open bullet-hell stage with 4 tactical explosive barrels in corners!
        for (const [bc, br] of [[2, 3], [8, 3], [2, 9], [8, 9]]) {
          room.tiles[br][bc] = 'barrel';
          room.propHp[`${bc},${br}`] = 9;
        }
      }
      // Spawn boss dead-center with generous 0.85s grace period & step-by-step HP scaling (adaptively scaled further on entry by player build!)
      const baseBossHpMult =
        difficulty === 'chaos' || loopCount > 0 ? 1.08 : dimension === 1 ? 0.82 : dimension === 2 ? 0.95 : 1.05;
      const bossHpMult = bossKind === 'boss_armin' && dimension === 2 ? baseBossHpMult * 1.28 : baseBossHpMult;
      const boss = spawnEnemyEntity(bossKind, 5.5 * TILE_SIZE, 6.2 * TILE_SIZE, loopCount, rng, difficulty, undefined, 0.85, bossHpMult);
      room.enemies.push(boss);
      room.bossTotalMaxHp = boss.maxHp;
      room.bossName =
        bossKind === 'boss_andre'
          ? 'ANDRE — GOTT DER PEPTIDE & ANABOLIKA'
          : bossKind === 'boss_armin'
            ? 'ARMIN — DER HIPPIE-PREDIGER'
            : ENEMY_DEFS[bossKind].name;
    }

    // Final safety guarantee: clear any hazard/obstacle inside the strict 2-tile doorway buffer!
    clearDoorCorridors(room.tiles, room.propHp);

    rooms[key] = room;
  }

  // Link doors symmetrically
  for (const room of Object.values(rooms)) {
    for (const dir of DIRS) {
      const nk = roomKey(room.gx + DIR_OFFSET[dir].dx, room.gy + DIR_OFFSET[dir].dy);
      const neighbor = rooms[nk];
      if (!neighbor) continue;

      const isSecretEdge = room.type === 'secret' || neighbor.type === 'secret';
      const lockedTreasure =
        neighbor.type === 'treasure' && (dimension >= 2 || loopCount > 0) && room.type !== 'secret';

      room.doors[dir] = {
        dir,
        targetKey: nk,
        targetType: neighbor.type,
        locked: lockedTreasure,
        hidden: isSecretEdge && room.type !== 'secret',
        open: room.cleared && !lockedTreasure && !(isSecretEdge && room.type !== 'secret'),
        animClose: room.cleared ? 0 : 1,
      };
    }
  }

  return {
    dimension,
    loopCount,
    name: loopCount > 0 ? `${theme.name} [RISS +${loopCount}]` : theme.name,
    code: loopCount > 0 ? `${theme.code}+${loopCount}` : theme.code,
    rooms,
    startKey: '0,0',
    bossKey,
    bossKind,
    tookRedDamageOnFloor: false,
    pactSpawned: false,
    pactUsed: false,
    allianzChance,
  };
}

export function attachSpecialDealRoomToBoss(
  floor: FloorData,
  kind: 'pact' | 'allianz',
  rng: SeededRng,
  usedItemIds: Set<string>,
  unlockedAchievements: string[] = [],
  luck = 0
): Dir | null {
  const bossRoom = floor.rooms[floor.bossKey];
  if (!bossRoom || floor.pactSpawned) return null;

  const freeDir = DIRS.find((d) => !bossRoom.doors[d]);
  if (!freeDir) return null;

  const px = bossRoom.gx + DIR_OFFSET[freeDir].dx;
  const py = bossRoom.gy + DIR_OFFSET[freeDir].dy;
  const pKey = `${kind}_${px}_${py}`;

  const pool: ItemPool = kind === 'allianz' ? 'allianz' : 'pact';
  const itemA = rollItemFromPool(pool, rng, usedItemIds, false, unlockedAchievements, luck);
  const itemB = rollItemFromPool(pool, rng, usedItemIds, true, unlockedAchievements, luck);

  const costFor = (itemId: string): number | undefined => {
    if (kind === 'allianz') return undefined; // Allianz Vault is FREE (pick 1 of 2)!
    const p = PASSIVE_ITEMS.find((x) => x.id === itemId);
    return p?.pactCostHearts ?? 1;
  };

  const dealRoom: RoomData = {
    key: pKey,
    gx: px,
    gy: py,
    type: kind,
    tiles: createEmptyGrid(),
    propHp: {},
    doors: {
      [DIR_OFFSET[freeDir].opp]: {
        dir: DIR_OFFSET[freeDir].opp,
        targetKey: bossRoom.key,
        targetType: 'boss',
        locked: false,
        hidden: false,
        open: true,
        animClose: 0,
      },
    },
    visited: false,
    cleared: true,
    glitchWave: 0,
    enemies: [],
    pickups: [],
    pedestals: [
      {
        id: allocEntityId(),
        x: 3.7 * TILE_SIZE,
        y: 6.8 * TILE_SIZE,
        itemKind: itemA.itemKind,
        itemId: itemA.itemId,
        priceHearts: costFor(itemA.itemId),
        choiceGroup: kind === 'allianz' ? 2 : undefined,
        taken: false,
      },
      {
        id: allocEntityId(),
        x: 7.3 * TILE_SIZE,
        y: 6.8 * TILE_SIZE,
        itemKind: itemB.itemKind,
        itemId: itemB.itemId,
        priceHearts: costFor(itemB.itemId),
        choiceGroup: kind === 'allianz' ? 2 : undefined,
        taken: false,
      },
    ],
    machines: [],
    decals: [],
    decorSeed: rng.int(1, 999999),
  };

  floor.rooms[pKey] = dealRoom;
  bossRoom.doors[freeDir] = {
    dir: freeDir,
    targetKey: pKey,
    targetType: kind,
    locked: false,
    hidden: false,
    open: true,
    animClose: 0,
  };
  floor.pactSpawned = true;
  return freeDir;
}

export function rerollRoomPedestals(
  room: RoomData,
  rng: SeededRng,
  usedItemIds: Set<string>,
  unlockedAchievements: string[] = [],
  luck = 0
): boolean {
  const activePedestals = room.pedestals.filter(
    (p) =>
      !p.taken &&
      !p.isDroppedActive &&
      !(room.type === 'shop' && Boolean(p.alreadyScored) && !p.priceCoins && !p.priceHearts)
  );
  const paidPickups = room.type === 'shop' ? room.pickups.filter((pk) => Boolean(pk.price && pk.price > 0)) : [];
  if (activePedestals.length === 0 && paidPickups.length === 0) return false;

  const pool: ItemPool =
    room.type === 'shop' || room.type === 'flea_market'
      ? 'shop'
      : room.type === 'pact'
        ? 'pact'
        : room.type === 'allianz'
          ? 'allianz'
          : room.type === 'secret'
            ? 'secret'
            : room.type === 'boss'
              ? 'boss'
              : 'treasure';

  for (const ped of activePedestals) {
    const isShopCursedSlot =
      room.type === 'shop' &&
      Boolean(ped.isCursedSlot || ped.priceHearts || ped.x > 3.5 * TILE_SIZE);
    const rolled =
      room.type === 'mutation_lab' || isShopCursedSlot
        ? rollCursedTradeoffItem(rng, usedItemIds, unlockedAchievements, luck)
        : room.type === 'shop'
          ? rollItemFromPool(rng.chance(0.6) ? 'shop' : 'treasure', rng, usedItemIds, true, unlockedAchievements, luck)
          : rollItemFromPool(pool, rng, usedItemIds, true, unlockedAchievements, luck);
    ped.itemKind = rolled.itemKind;
    ped.itemId = rolled.itemId;
    ped.storedCharge = undefined;
    ped.alreadyScored = false;
    // Properly update pact heart cost when rerolling inside Pact room (preserving shop pricing untouched!)
    if (room.type === 'pact') {
      const def = PASSIVE_ITEMS.find((x) => x.id === rolled.itemId);
      ped.priceHearts = def?.pactCostHearts ?? 1;
    }
  }

  // Shop rerolls also refresh all unsold paid street-dealer pickups!
  for (const pk of paidPickups) {
    const roll = rng.next();
    pk.chipId = undefined;
    pk.trinketId = undefined;
    if (roll < 0.26) {
      pk.kind = 'heart_full';
      pk.price = 4;
    } else if (roll < 0.5) {
      pk.kind = 'shield_heart';
      pk.price = 6;
    } else if (roll < 0.72) {
      pk.kind = 'chip';
      pk.chipId = pickStreetDealerChipId(rng);
      pk.price = 5;
    } else if (roll < 0.88) {
      pk.kind = 'trinket';
      pk.trinketId = rng.pick(TRINKETS).id;
      pk.price = 6;
    } else {
      pk.kind = rng.chance(0.5) ? 'bomb' : 'key';
      pk.price = 4;
    }
  }

  return true;
}

export function createWaveEnemies(
  dimension: DimensionId,
  loopCount: number,
  wave: number,
  playerX: number,
  playerY: number,
  difficulty: DifficultyMode,
  rng: SeededRng
): EnemyEntity[] {
  const theme = DIMENSION_THEMES[dimension];
  const count = wave === 1 ? 3 + dimension : 4 + dimension;
  const spots: Array<[number, number]> = (
    [
      [2.5, 2.5], [8.5, 2.5], [2.5, 10.5], [8.5, 10.5],
      [5.5, 3.5], [5.5, 9.5], [3.5, 6.5], [7.5, 6.5],
    ] as Array<[number, number]>
  ).filter(([cx, cy]) => !isDoorBufferTile(Math.floor(cx), Math.floor(cy)));
  // Filter spots at least 120px away from player so Wave 2 NEVER spawns on top of you (Agent 7)!
  const safeSpots = spots.filter(([cx, cy]) => Math.hypot(cx * TILE_SIZE - playerX, cy * TILE_SIZE - playerY) >= 120);
  const poolSpots = safeSpots.length >= count ? safeSpots : spots;
  rng.shuffle(poolSpots);

  const out: EnemyEntity[] = [];
  const isInstantElden = difficulty === 'chaos' || loopCount > 0;
  const waveHpMult = isInstantElden ? 1.0 : dimension === 1 ? 0.64 : dimension === 2 ? 0.86 : 1.04;
  const waveChampChance =
    (dimension === 1 && !isInstantElden ? (wave === 2 ? 0.18 : 0.08) : wave === 2 ? 0.38 : 0.22) +
    (difficulty === 'chaos' ? 0.18 : 0);
  for (let i = 0; i < Math.min(count, poolSpots.length); i++) {
    const champ = (wave === 2 && i === 0 && (dimension >= 2 || isInstantElden)) || rng.chance(waveChampChance) ? rng.pick(CHAMPIONS) : undefined;
    out.push(
      spawnEnemyEntity(
        rng.pick(theme.enemyPool),
        poolSpots[i][0] * TILE_SIZE,
        poolSpots[i][1] * TILE_SIZE,
        loopCount,
        rng,
        difficulty,
        champ,
        0.65,
        waveHpMult
      )
    );
  }
  return out;
}

export function spawnRoomReward(
  room: RoomData,
  rng: SeededRng,
  luck = 0,
  x = 5.5 * TILE_SIZE,
  y = 6.5 * TILE_SIZE,
  dimension: DimensionId = 2
): void {
  const roll = rng.next();
  let kind: PickupEntity['kind'];
  // v5.2 Balanced heart economy: 18% Dim 1 -> 14% Dim 2 -> Souls-scarce 10% Dim 3!
  const heartTop = dimension === 1 ? 0.5 : dimension === 2 ? 0.46 : 0.42;
  if (roll < 0.32) kind = rng.chance(0.18 + luck * 0.02) ? 'coin_5' : 'coin';
  else if (roll < heartTop) kind = rng.chance(dimension === 1 ? 0.48 : 0.36) ? 'heart_full' : 'heart_half';
  else if (roll < heartTop + 0.14) kind = 'bomb';
  else if (roll < heartTop + 0.26) kind = 'key';
  else if (roll < heartTop + 0.34) kind = 'battery';
  else if (roll < 0.92) kind = 'chip';
  else if (roll < 0.97) kind = 'trinket';
  else kind = 'chest_normal';

  const rawX = Math.max(TILE_SIZE + 20, Math.min((ROOM_COLS - 1) * TILE_SIZE - 20, x + rng.float(-16, 16)));
  const rawY = Math.max(TILE_SIZE + 20, Math.min((ROOM_ROWS - 1) * TILE_SIZE - 20, y + rng.float(-16, 16)));
  const safePos = findSafePickupPos(room.tiles, rawX, rawY, 10);

  room.pickups.push({
    id: allocEntityId(),
    kind,
    x: safePos.x,
    y: safePos.y,
    vx: rng.float(-35, 35),
    vy: rng.float(-35, 35),
    chipId: kind === 'chip' ? rng.pick(CHIPS).id : undefined,
    trinketId: kind === 'trinket' ? rng.pick(TRINKETS).id : undefined,
    bobPhase: rng.float(0, 6),
  });
}
