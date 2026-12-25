import { CHARACTERS } from '../content/characters';
import { ACHIEVEMENTS } from '../content/items';
import type {
  CharacterId,
  EnemyKind,
  GameSettings,
  MetaSaveData,
  RunHistoryEntry,
  SavedRunSnapshot,
} from './types';

const META_KEY = 'portal_riss_meta_v2';
const META_KEY_V1 = 'portal_riss_meta_v1';
const RUN_KEY = 'portal_riss_run_v2';

export const DEFAULT_SETTINGS: GameSettings = {
  leftHanded: false,
  sfxEnabled: true,
  musicEnabled: true,
  sfxVolume: 0.85,
  musicVolume: 0.65,
  hapticsEnabled: true,
  wobbleEnabled: true,
  showLiveStats: true,
  psychedelicMax: true,
};

export function createDefaultMeta(): MetaSaveData {
  return {
    version: 2,
    unlockedChars: ['vex', 'cosmo_klaus', 'ferris_9000'],
    unlockedAchievements: [],
    seenItems: ['vex_flask'],
    seenEnemies: [],
    seenTips: [],
    tutorialDone: false,
    totalKills: 0,
    totalRuns: 0,
    totalWins: 0,
    secretsBombed: 0,
    bestScore: 0,
    bestFloorReached: 1,
    bestLoopReached: 0,
    dailyBestDate: '',
    dailyBestScore: 0,
    dailyStreak: 0,
    dailyLastPlayedDate: '',
    runHistory: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadMeta(): MetaSaveData {
  try {
    const raw = localStorage.getItem(META_KEY) ?? localStorage.getItem(META_KEY_V1);
    if (!raw) return createDefaultMeta();
    const parsed = JSON.parse(raw) as Partial<MetaSaveData>;
    const base = createDefaultMeta();
    return {
      ...base,
      ...parsed,
      version: 2,
      unlockedChars: Array.isArray(parsed.unlockedChars)
        ? (Array.from(new Set(['vex', 'cosmo_klaus', 'ferris_9000', ...parsed.unlockedChars])).filter((c) => c in CHARACTERS) as CharacterId[])
        : ['vex', 'cosmo_klaus', 'ferris_9000'],
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
      seenItems: Array.isArray(parsed.seenItems) ? parsed.seenItems : base.seenItems,
      seenEnemies: Array.isArray(parsed.seenEnemies) ? parsed.seenEnemies : [],
      seenTips: Array.isArray(parsed.seenTips) ? parsed.seenTips : [],
      runHistory: Array.isArray(parsed.runHistory) ? parsed.runHistory.slice(0, 15) : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
        sfxVolume:
          typeof parsed.settings?.sfxVolume === 'number' && Number.isFinite(parsed.settings.sfxVolume)
            ? Math.max(0, Math.min(1, parsed.settings.sfxVolume))
            : DEFAULT_SETTINGS.sfxVolume,
        musicVolume:
          typeof parsed.settings?.musicVolume === 'number' && Number.isFinite(parsed.settings.musicVolume)
            ? Math.max(0, Math.min(1, parsed.settings.musicVolume))
            : DEFAULT_SETTINGS.musicVolume,
        psychedelicMax: parsed.settings?.psychedelicMax ?? true,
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
    // Ignore storage quota errors
  }
}

export function resetAllSaveData(): MetaSaveData {
  try {
    localStorage.removeItem(META_KEY);
    localStorage.removeItem(META_KEY_V1);
    localStorage.removeItem(RUN_KEY);
    localStorage.removeItem('portal_riss_run_v1');
  } catch {
    // Ignore
  }
  return createDefaultMeta();
}

export function saveRunSnapshot(snapshot: SavedRunSnapshot): void {
  try {
    localStorage.setItem(RUN_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore
  }
}

export function loadRunSnapshot(): SavedRunSnapshot | null {
  try {
    const raw = localStorage.getItem(RUN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedRunSnapshot;
    // Strict validation against corrupt snapshots (Agent 10)!
    if (
      !parsed ||
      parsed.version !== 2 ||
      !parsed.player ||
      !(parsed.player.charId in CHARACTERS) ||
      !parsed.floor ||
      !parsed.floor.rooms ||
      !parsed.floor.rooms[parsed.currentRoomKey]
    ) {
      return null;
    }
    return {
      ...parsed,
      usedItemIds: Array.isArray(parsed.usedItemIds) ? parsed.usedItemIds : [],
      declinedPactFloors:
        typeof parsed.declinedPactFloors === 'number' && Number.isFinite(parsed.declinedPactFloors)
          ? parsed.declinedPactFloors
          : 0,
      tookDamageInBossRoom: Boolean(parsed.tookDamageInBossRoom),
    };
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

export function pushRunHistory(meta: MetaSaveData, entry: RunHistoryEntry): void {
  meta.runHistory.unshift(entry);
  if (meta.runHistory.length > 15) meta.runHistory.length = 15;
  if (entry.score > meta.bestScore) meta.bestScore = entry.score;
  saveMeta(meta);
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

  if (newlyUnlocked.length > 0) saveMeta(meta);
  return newlyUnlocked;
}

export function unlockAchievement(meta: MetaSaveData, achId: string): string | null {
  if (meta.unlockedAchievements.includes(achId)) return null;
  const def = ACHIEVEMENTS.find((a) => a.id === achId);
  if (!def) return null;
  meta.unlockedAchievements.push(achId);
  saveMeta(meta);
  return def.name;
}

export function getCharUnlockProgress(meta: MetaSaveData, id: CharacterId): { cur: number; max: number; label: string } {
  if (id === 'milo') {
    const cur = meta.bestFloorReached >= 2 || meta.totalWins >= 1 ? 1 : 0;
    return { cur, max: 1, label: `Dim. 1 abgeschlossen: ${cur}/1` };
  }
  if (id === 'drone09') {
    const cur = Math.min(80, meta.totalKills);
    return { cur, max: 80, label: `Gegner besiegt: ${cur}/80` };
  }
  if (id === 'gurkvex') {
    const cur = Math.min(1, meta.totalWins);
    return { cur, max: 1, label: `Endboss besiegt: ${cur}/1` };
  }
  return { cur: 1, max: 1, label: 'Sofort spielbar' };
}

export function getUnlockLabel(id: CharacterId): string {
  return `${CHARACTERS[id].name} freigeschaltet!`;
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
