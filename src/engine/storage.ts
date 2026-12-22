import { CHARACTERS } from '../content/characters';
import type {
  CharacterId,
  EnemyKind,
  GameSettings,
  MetaSaveData,
  SavedRunSnapshot,
} from './types';

const META_KEY = 'portal_riss_meta_v1';
const RUN_KEY = 'portal_riss_run_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  leftHanded: false,
  sfxEnabled: true,
  musicEnabled: true,
  hapticsEnabled: true,
  wobbleEnabled: true,
};

export function createDefaultMeta(): MetaSaveData {
  return {
    version: 1,
    unlockedChars: ['vex'],
    seenItems: ['vex_flask'],
    seenEnemies: [],
    totalKills: 0,
    totalRuns: 0,
    totalWins: 0,
    secretsBombed: 0,
    bestFloorReached: 1,
    bestLoopReached: 0,
    dailyBestDate: '',
    dailyBestScore: 0,
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadMeta(): MetaSaveData {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return createDefaultMeta();
    const parsed = JSON.parse(raw) as Partial<MetaSaveData>;
    const base = createDefaultMeta();
    return {
      ...base,
      ...parsed,
      unlockedChars: Array.isArray(parsed.unlockedChars)
        ? (Array.from(new Set(['vex', ...parsed.unlockedChars])) as CharacterId[])
        : ['vex'],
      seenItems: Array.isArray(parsed.seenItems) ? parsed.seenItems : base.seenItems,
      seenEnemies: Array.isArray(parsed.seenEnemies) ? parsed.seenEnemies : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return createDefaultMeta();
  }
}

export function saveMeta(meta: MetaSaveData): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors in restricted private browsing
  }
}

export function saveRunSnapshot(snapshot: SavedRunSnapshot): void {
  try {
    localStorage.setItem(RUN_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage errors
  }
}

export function loadRunSnapshot(): SavedRunSnapshot | null {
  try {
    const raw = localStorage.getItem(RUN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedRunSnapshot;
    if (!parsed || parsed.version !== 1 || !parsed.player || !parsed.floor) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearRunSnapshot(): void {
  try {
    localStorage.removeItem(RUN_KEY);
  } catch {
    // Ignore
  }
}

export function recordSeenItem(meta: MetaSaveData, itemId: string): void {
  if (!meta.seenItems.includes(itemId)) {
    meta.seenItems.push(itemId);
    saveMeta(meta);
  }
}

export function recordSeenEnemy(meta: MetaSaveData, kind: EnemyKind): void {
  if (!meta.seenEnemies.includes(kind)) {
    meta.seenEnemies.push(kind);
    saveMeta(meta);
  }
}

export function checkCharacterUnlocks(meta: MetaSaveData): CharacterId[] {
  const newlyUnlocked: CharacterId[] = [];
  const tryUnlock = (id: CharacterId, condition: boolean) => {
    if (condition && !meta.unlockedChars.includes(id)) {
      meta.unlockedChars.push(id);
      newlyUnlocked.push(id);
    }
  };

  tryUnlock('milo', meta.bestFloorReached >= 2 || meta.totalWins >= 1);
  tryUnlock('drone09', meta.totalKills >= 80);
  tryUnlock('gurkvex', meta.totalWins >= 1);

  if (newlyUnlocked.length > 0) {
    saveMeta(meta);
  }
  return newlyUnlocked;
}

export function getUnlockLabel(id: CharacterId): string {
  return `${CHARACTERS[id].name} freigeschaltet!`;
}
