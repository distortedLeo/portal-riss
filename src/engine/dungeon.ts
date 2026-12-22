import { DIMENSION_THEMES, ENEMY_DEFS } from '../content/enemies';
import { ACTIVE_ITEMS, CHIPS, PASSIVE_ITEMS } from '../content/items';
import { SeededRng } from './rng';
import {
  ROOM_COLS,
  ROOM_ROWS,
  TILE_SIZE,
  type DimensionId,
  type Dir,
  type EnemyEntity,
  type EnemyKind,
  type FloorData,
  type ItemPool,
  type PickupEntity,
  type RoomData,
  type RoomType,
  type TileType,
} from './types';

let nextEntityId = 1000;
export function allocEntityId(): number {
  return ++nextEntityId;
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

// 18+ handcrafted 9x9 interior templates (legend: . floor, R rock, B barrel, P pit, ^ spikes, S slime)
const COMBAT_TEMPLATES: string[][] = [
  [
    '.........',
    '.R.....R.',
    '..B...B..',
    '.........',
    '....R....',
    '.........',
    '..B...B..',
    '.R.....R.',
    '.........',
  ],
  [
    '.........',
    '..RR.RR..',
    '..R...R..',
    '....S....',
    '...SSS...',
    '....S....',
    '..R...R..',
    '..RR.RR..',
    '.........',
  ],
  [
    '.........',
    '.P.....P.',
    '.P..B..P.',
    '.........',
    '..R...R..',
    '.........',
    '.P..B..P.',
    '.P.....P.',
    '.........',
  ],
  [
    '.........',
    '....R....',
    '..R.B.R..',
    '..^...^..',
    '....R....',
    '..^...^..',
    '..R.B.R..',
    '....R....',
    '.........',
  ],
  [
    '.........',
    '..S...S..',
    '.SR...RS.',
    '.........',
    '...P.P...',
    '.........',
    '.SR...RS.',
    '..S...S..',
    '.........',
  ],
  [
    '.........',
    '.R.R.R.R.',
    '.........',
    '.B.....B.',
    '....^....',
    '.B.....B.',
    '.........',
    '.R.R.R.R.',
    '.........',
  ],
  [
    '.........',
    '..PP.PP..',
    '..P...P..',
    '....B....',
    '.........',
    '....B....',
    '..P...P..',
    '..PP.PP..',
    '.........',
  ],
  [
    '.........',
    '.B.....B.',
    '..R...R..',
    '...S.S...',
    '....R....',
    '...S.S...',
    '..R...R..',
    '.B.....B.',
    '.........',
  ],
  [
    '.........',
    '.........',
    '..RRR....',
    '..R.B....',
    '....^....',
    '....B.R..',
    '....RRR..',
    '.........',
    '.........',
  ],
  [
    '.........',
    '.^.....^.',
    '..R.B.R..',
    '.........',
    '.R.SSS.R.',
    '.........',
    '..R.B.R..',
    '.^.....^.',
    '.........',
  ],
  [
    '.........',
    '..R...R..',
    '.R..P..R.',
    '....P....',
    '..B...B..',
    '....P....',
    '.R..P..R.',
    '..R...R..',
    '.........',
  ],
  [
    '.........',
    '.S.S.S.S.',
    '....R....',
    '..R.B.R..',
    '.........',
    '..R.B.R..',
    '....R....',
    '.S.S.S.S.',
    '.........',
  ],
  [
    '.........',
    '..B...B..',
    '...R.R...',
    '.R.....R.',
    '....P....',
    '.R.....R.',
    '...R.R...',
    '..B...B..',
    '.........',
  ],
  [
    '.........',
    '.RR...RR.',
    '.R..^..R.',
    '.........',
    '..B.R.B..',
    '.........',
    '.R..^..R.',
    '.RR...RR.',
    '.........',
  ],
  [
    '.........',
    '....B....',
    '..S.R.S..',
    '.S.....S.',
    '..R.^.R..',
    '.S.....S.',
    '..S.R.S..',
    '....B....',
    '.........',
  ],
  [
    '.........',
    '.P.R.R.P.',
    '.........',
    '..B...B..',
    '...R.R...',
    '..B...B..',
    '.........',
    '.P.R.R.P.',
    '.........',
  ],
  [
    '.........',
    '.........',
    '..^...^..',
    '..R.B.R..',
    '.........',
    '..R.B.R..',
    '..^...^..',
    '.........',
    '.........',
  ],
  [
    '.........',
    '.R..S..R.',
    '...R.R...',
    '.B..^..B.',
    '.........',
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

function clearDoorCorridors(tiles: TileType[][]): void {
  // Always keep doorway entry corridors completely walkable so player never spawns trapped
  const safe: Array<[number, number]> = [
    [5, 1], [5, 2], [4, 1], [6, 1],
    [5, 9], [5, 8], [4, 9], [6, 9],
    [1, 5], [2, 5], [1, 4], [1, 6],
    [9, 5], [8, 5], [9, 4], [9, 6],
    [5, 5],
  ];
  for (const [c, r] of safe) {
    if (tiles[r][c] !== 'wall') {
      tiles[r][c] = 'floor';
    }
  }
}

export function spawnEnemyEntity(
  kind: EnemyKind,
  x: number,
  y: number,
  loopCount: number,
  rng: SeededRng
): EnemyEntity {
  const def = ENEMY_DEFS[kind];
  const scale = 1 + loopCount * 0.45;
  const maxHp = Math.round(def.hp * scale);
  return {
    id: allocEntityId(),
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: maxHp,
    maxHp,
    radius: def.radius,
    facing: rng.float(0, Math.PI * 2),
    stateTimer: rng.float(0.4, 1.3),
    attackCooldown: rng.float(0.8, 1.7),
    telegraphTimer: 0,
    phase: 1,
    hitFlash: 0,
    poisonTimer: 0,
    poisonTick: 0,
    stunTimer: 0,
    freezeTimer: 0,
    animSeed: rng.float(0, 100),
    shieldAngle: 0,
  };
}

export function rollItemFromPool(
  pool: ItemPool,
  rng: SeededRng,
  usedItemIds: Set<string>,
  allowActive = true
): { itemKind: 'passive' | 'active'; itemId: string } {
  const passiveCandidates = PASSIVE_ITEMS.filter(
    (p) => p.pools.includes(pool) && !usedItemIds.has(p.id)
  );
  const activeCandidates = allowActive
    ? ACTIVE_ITEMS.filter((a) => a.pools.includes(pool) && !usedItemIds.has(a.id))
    : [];

  const wantActive = allowActive && activeCandidates.length > 0 && (passiveCandidates.length === 0 || rng.chance(0.22));
  if (wantActive) {
    const picked = rng.pick(activeCandidates);
    usedItemIds.add(picked.id);
    return { itemKind: 'active', itemId: picked.id };
  }
  if (passiveCandidates.length > 0) {
    const picked = rng.pick(passiveCandidates);
    usedItemIds.add(picked.id);
    return { itemKind: 'passive', itemId: picked.id };
  }
  // Fallback if player exhausted pool in deep endless loops
  const fallback = rng.pick(PASSIVE_ITEMS.filter((p) => !p.weaponOverride));
  return { itemKind: 'passive', itemId: fallback.id };
}

function populateCombatRoom(
  room: RoomData,
  dimension: DimensionId,
  loopCount: number,
  rng: SeededRng
): void {
  const tpl = rng.pick(COMBAT_TEMPLATES);
  const flipX = rng.chance(0.5);
  const flipY = rng.chance(0.5);

  for (let ir = 0; ir < 9; ir++) {
    for (let ic = 0; ic < 9; ic++) {
      const sr = flipY ? 8 - ir : ir;
      const sc = flipX ? 8 - ic : ic;
      const ch = tpl[sr][sc];
      const r = ir + 1;
      const c = ic + 1;
      if (ch === 'R') {
        room.tiles[r][c] = rng.chance(0.16) ? 'tinted_rock' : 'rock';
      } else if (ch === 'B') {
        room.tiles[r][c] = 'barrel';
        room.barrelHp[`${c},${r}`] = 8;
      } else if (ch === 'P') {
        room.tiles[r][c] = 'pit';
      } else if (ch === '^') {
        room.tiles[r][c] = 'spikes';
      } else if (ch === 'S') {
        room.tiles[r][c] = 'slime';
      }
    }
  }
  clearDoorCorridors(room.tiles);

  const theme = DIMENSION_THEMES[dimension];
  const baseCount = dimension === 1 ? rng.int(3, 5) : dimension === 2 ? rng.int(4, 6) : rng.int(4, 7);
  const enemyCount = Math.min(8, baseCount + Math.min(2, loopCount));

  const floorSpots: Array<{ c: number; r: number }> = [];
  for (let r = 2; r <= 8; r++) {
    for (let c = 2; c <= 8; c++) {
      if (room.tiles[r][c] === 'floor') {
        // Keep away from immediate door entry edges
        const nearDoor =
          (c === 5 && (r <= 2 || r >= 8)) || (r === 5 && (c <= 2 || c >= 8));
        if (!nearDoor) floorSpots.push({ c, r });
      }
    }
  }
  rng.shuffle(floorSpots);

  for (let i = 0; i < Math.min(enemyCount, floorSpots.length); i++) {
    const spot = floorSpots[i];
    const kind = rng.pick(theme.enemyPool);
    room.enemies.push(
      spawnEnemyEntity(
        kind,
        spot.c * TILE_SIZE + TILE_SIZE * 0.5,
        spot.r * TILE_SIZE + TILE_SIZE * 0.5,
        loopCount,
        rng
      )
    );
  }
}

export function generateFloor(
  dimension: DimensionId,
  loopCount: number,
  rng: SeededRng,
  usedItemIds: Set<string>
): FloorData {
  const theme = DIMENSION_THEMES[dimension];
  const targetRoomCount = dimension === 1 ? 8 : dimension === 2 ? 10 : 12;

  // Isaac-style BFS expansion avoiding 2x2 loops so dead-ends exist naturally
  let coords: Array<{ gx: number; gy: number }> = [];
  let coordSet = new Set<string>();

  for (let attempt = 0; attempt < 25; attempt++) {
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

        // Count existing neighbors of candidate cell — prefer <= 1 neighbor for clean Isaac branching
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

    // Count non-start dead-ends
    const deadEnds = coords.filter((c) => {
      if (c.gx === 0 && c.gy === 0) return false;
      let n = 0;
      for (const d of DIRS) {
        if (coordSet.has(roomKey(c.gx + DIR_OFFSET[d].dx, c.gy + DIR_OFFSET[d].dy))) n++;
      }
      return n === 1;
    });
    if (coords.length >= targetRoomCount && deadEnds.length >= 3) break;
  }

  // Compute BFS distance from start (0,0)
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

  // Classify room types
  const typeMap = new Map<string, RoomType>();
  for (const c of coords) {
    typeMap.set(roomKey(c.gx, c.gy), 'combat');
  }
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

  // Boss room: farthest dead-end (or farthest room)
  const bossCoord = deadEnds[0] ?? byDistDesc[0];
  const bossKey = roomKey(bossCoord.gx, bossCoord.gy);
  typeMap.set(bossKey, 'boss');

  const pickSpecial = (exclude: Set<string>): string | null => {
    const freeDead = deadEnds.find((c) => !exclude.has(roomKey(c.gx, c.gy)));
    if (freeDead) return roomKey(freeDead.gx, freeDead.gy);
    const freeAny = nonStart.find((c) => !exclude.has(roomKey(c.gx, c.gy)));
    return freeAny ? roomKey(freeAny.gx, freeAny.gy) : null;
  };

  const claimed = new Set<string>(['0,0', bossKey]);
  const treasureKey = pickSpecial(claimed);
  if (treasureKey) {
    typeMap.set(treasureKey, 'treasure');
    claimed.add(treasureKey);
  }
  const shopKey = pickSpecial(claimed);
  if (shopKey) {
    typeMap.set(shopKey, 'shop');
    claimed.add(shopKey);
  }
  const glitchKey = pickSpecial(claimed);
  if (glitchKey) {
    typeMap.set(glitchKey, 'glitch');
    claimed.add(glitchKey);
  }

  // Place Secret Room adjacent to >= 2 non-boss rooms (fallback >= 1 non-boss room)
  let secretCoord: { gx: number; gy: number } | null = null;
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
      for (const d2 of DIRS) {
        const nk = roomKey(sx + DIR_OFFSET[d2].dx, sy + DIR_OFFSET[d2].dy);
        if (coordSet.has(nk)) {
          if (nk === bossKey) touchesBoss = true;
          else adjNormal++;
        }
      }
      if (!touchesBoss && adjNormal >= 1) {
        candidateSecrets.push({ gx: sx, gy: sy, score: adjNormal * 10 - (Math.abs(sx) + Math.abs(sy)) });
      }
    }
  }
  candidateSecrets.sort((a, b) => b.score - a.score);
  if (candidateSecrets.length > 0) {
    secretCoord = { gx: candidateSecrets[0].gx, gy: candidateSecrets[0].gy };
    const sk = roomKey(secretCoord.gx, secretCoord.gy);
    coords.push(secretCoord);
    coordSet.add(sk);
    typeMap.set(sk, 'secret');
  }

  // Build RoomData objects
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
      barrelHp: {},
      doors: {},
      visited: type === 'start',
      cleared: type !== 'combat' && type !== 'boss',
      glitchWave: 0,
      enemies: [],
      pickups: [],
      pedestals: [],
      decorSeed: rng.int(1, 999999),
    };

    if (type === 'combat') {
      populateCombatRoom(room, dimension, loopCount, rng);
    } else if (type === 'treasure') {
      // Corner decorative rocks + centered pedestal
      room.tiles[2][2] = 'rock';
      room.tiles[2][8] = 'rock';
      room.tiles[8][2] = 'rock';
      room.tiles[8][8] = 'rock';
      const rolled = rollItemFromPool('treasure', rng, usedItemIds, true);
      room.pedestals.push({
        id: allocEntityId(),
        x: 5.5 * TILE_SIZE,
        y: 5.5 * TILE_SIZE,
        itemKind: rolled.itemKind,
        itemId: rolled.itemId,
        taken: false,
      });
    } else if (type === 'shop') {
      room.hasRerollMachine = true;
      room.rerollCost = 5;
      // 1 pedestal item (15 coins) + 3 pickups (heart, bomb, key/shield/chip)
      const shopItem = rollItemFromPool('shop', rng, usedItemIds, true);
      room.pedestals.push({
        id: allocEntityId(),
        x: 3.5 * TILE_SIZE,
        y: 5.5 * TILE_SIZE,
        itemKind: shopItem.itemKind,
        itemId: shopItem.itemId,
        priceCoins: 15,
        taken: false,
      });
      const shopPickups: Array<{ kind: PickupEntity['kind']; price: number; chipId?: string }> = [
        { kind: 'heart_full', price: 3 },
        { kind: 'shield_heart', price: 5 },
        { kind: rng.chance(0.5) ? 'bomb' : 'key', price: 4 },
        { kind: 'chip', price: 6, chipId: rng.pick(CHIPS).id },
      ];
      shopPickups.forEach((sp, idx) => {
        room.pickups.push({
          id: allocEntityId(),
          kind: sp.kind,
          x: (5.2 + idx * 1.15) * TILE_SIZE,
          y: 5.6 * TILE_SIZE,
          vx: 0,
          vy: 0,
          price: sp.price,
          chipId: sp.chipId,
          bobPhase: idx * 1.1,
        });
      });
    } else if (type === 'secret') {
      // Secret bonus: coins, tinted rocks, and 50% chance for a free secret pedestal or gold chest
      room.tiles[2][2] = 'tinted_rock';
      room.tiles[2][8] = 'tinted_rock';
      if (rng.chance(0.55)) {
        const secItem = rollItemFromPool('secret', rng, usedItemIds, true);
        room.pedestals.push({
          id: allocEntityId(),
          x: 5.5 * TILE_SIZE,
          y: 5.2 * TILE_SIZE,
          itemKind: secItem.itemKind,
          itemId: secItem.itemId,
          taken: false,
        });
      } else {
        room.pickups.push({
          id: allocEntityId(),
          kind: 'chest_gold',
          x: 5.5 * TILE_SIZE,
          y: 5.2 * TILE_SIZE,
          vx: 0,
          vy: 0,
          bobPhase: 0,
        });
      }
      for (let i = 0; i < 4; i++) {
        room.pickups.push({
          id: allocEntityId(),
          kind: i === 0 ? 'coin_5' : 'coin',
          x: (3.8 + i * 1.1) * TILE_SIZE,
          y: 6.9 * TILE_SIZE,
          vx: 0,
          vy: 0,
          bobPhase: i,
        });
      }
    } else if (type === 'glitch') {
      // Risk arena: gold chest in center triggers 2 waves!
      room.tiles[3][3] = 'barrel';
      room.barrelHp['3,3'] = 8;
      room.tiles[3][7] = 'barrel';
      room.barrelHp['7,3'] = 8;
      room.tiles[7][3] = 'barrel';
      room.barrelHp['3,7'] = 8;
      room.tiles[7][7] = 'barrel';
      room.barrelHp['7,7'] = 8;
      room.pickups.push({
        id: allocEntityId(),
        kind: 'chest_gold',
        x: 5.5 * TILE_SIZE,
        y: 5.5 * TILE_SIZE,
        vx: 0,
        vy: 0,
        bobPhase: 0,
      });
    } else if (type === 'boss') {
      // Clean spacious arena with 4 corner rocks/barrels for cover
      if (dimension === 1) {
        room.tiles[2][2] = 'barrel';
        room.barrelHp['2,2'] = 8;
        room.tiles[8][8] = 'barrel';
        room.barrelHp['8,8'] = 8;
      } else if (dimension === 2) {
        room.tiles[3][3] = 'slime';
        room.tiles[7][7] = 'slime';
      }
      room.enemies.push(
        spawnEnemyEntity(theme.bossKind, 5.5 * TILE_SIZE, 4.2 * TILE_SIZE, loopCount, rng)
      );
    }

    rooms[key] = room;
  }

  // Link doors between adjacent rooms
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
    tookRedDamageOnFloor: false,
    pactSpawned: false,
  };
}

export function attachPactRoomToBoss(
  floor: FloorData,
  rng: SeededRng,
  usedItemIds: Set<string>
): Dir | null {
  const bossRoom = floor.rooms[floor.bossKey];
  if (!bossRoom || floor.pactSpawned) return null;

  // Find a free wall direction on the boss room
  const freeDir = DIRS.find((d) => !bossRoom.doors[d]);
  if (!freeDir) return null;

  const px = bossRoom.gx + DIR_OFFSET[freeDir].dx;
  const py = bossRoom.gy + DIR_OFFSET[freeDir].dy;
  const pKey = `pact_${px}_${py}`;

  const itemA = rollItemFromPool('pact', rng, usedItemIds, false);
  const itemB = rollItemFromPool('pact', rng, usedItemIds, true);

  const costFor = (itemId: string): number => {
    const p = PASSIVE_ITEMS.find((x) => x.id === itemId);
    return p?.pactCostHearts ?? 1;
  };

  const pactRoom: RoomData = {
    key: pKey,
    gx: px,
    gy: py,
    type: 'pact',
    tiles: createEmptyGrid(),
    barrelHp: {},
    doors: {
      [DIR_OFFSET[freeDir].opp]: {
        dir: DIR_OFFSET[freeDir].opp,
        targetKey: bossRoom.key,
        targetType: 'boss',
        locked: false,
        hidden: false,
        open: true,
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
        x: 3.8 * TILE_SIZE,
        y: 5.5 * TILE_SIZE,
        itemKind: itemA.itemKind,
        itemId: itemA.itemId,
        priceHearts: costFor(itemA.itemId),
        taken: false,
      },
      {
        id: allocEntityId(),
        x: 7.2 * TILE_SIZE,
        y: 5.5 * TILE_SIZE,
        itemKind: itemB.itemKind,
        itemId: itemB.itemId,
        priceHearts: costFor(itemB.itemId),
        taken: false,
      },
    ],
    decorSeed: rng.int(1, 999999),
  };

  floor.rooms[pKey] = pactRoom;
  bossRoom.doors[freeDir] = {
    dir: freeDir,
    targetKey: pKey,
    targetType: 'pact',
    locked: false,
    hidden: false,
    open: true,
  };
  floor.pactSpawned = true;
  return freeDir;
}

export function rerollRoomPedestals(
  room: RoomData,
  rng: SeededRng,
  usedItemIds: Set<string>
): boolean {
  const activePedestals = room.pedestals.filter((p) => !p.taken);
  if (activePedestals.length === 0) return false;
  const pool: ItemPool =
    room.type === 'shop'
      ? 'shop'
      : room.type === 'pact'
        ? 'pact'
        : room.type === 'secret'
          ? 'secret'
          : room.type === 'boss'
            ? 'boss'
            : 'treasure';

  for (const ped of activePedestals) {
    const rolled = rollItemFromPool(pool, rng, usedItemIds, true);
    ped.itemKind = rolled.itemKind;
    ped.itemId = rolled.itemId;
  }
  return true;
}

export function createWaveEnemies(
  dimension: DimensionId,
  loopCount: number,
  wave: number,
  rng: SeededRng
): EnemyEntity[] {
  const theme = DIMENSION_THEMES[dimension];
  const count = wave === 1 ? 3 + dimension : 4 + dimension;
  const spots: Array<[number, number]> = [
    [2.5, 2.5], [8.5, 2.5], [2.5, 8.5], [8.5, 8.5],
    [5.5, 2.5], [5.5, 8.5], [2.5, 5.5], [8.5, 5.5],
  ];
  rng.shuffle(spots);
  const out: EnemyEntity[] = [];
  for (let i = 0; i < Math.min(count, spots.length); i++) {
    out.push(
      spawnEnemyEntity(
        rng.pick(theme.enemyPool),
        spots[i][0] * TILE_SIZE,
        spots[i][1] * TILE_SIZE,
        loopCount,
        rng
      )
    );
  }
  return out;
}

export function spawnShopRestock(room: RoomData, rng: SeededRng): void {
  // Spawn a random chip or pickup on room clear/reward
  const roll = rng.next();
  const kind: PickupEntity['kind'] =
    roll < 0.35
      ? 'coin'
      : roll < 0.55
        ? 'heart_half'
        : roll < 0.72
          ? 'bomb'
          : roll < 0.86
            ? 'key'
            : 'chip';
  room.pickups.push({
    id: allocEntityId(),
    kind,
    x: 5.5 * TILE_SIZE + rng.float(-18, 18),
    y: 5.5 * TILE_SIZE + rng.float(-18, 18),
    vx: rng.float(-40, 40),
    vy: rng.float(-40, 40),
    chipId: kind === 'chip' ? rng.pick(CHIPS).id : undefined,
    bobPhase: rng.float(0, 6),
  });
}
