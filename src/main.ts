import './styles/main.css';
import { PASSIVE_BY_ID, TRINKET_BY_ID } from './content/items';
import { AudioEngine } from './engine/audio';
import { GameEngine } from './engine/game';
import { InputManager } from './engine/input';
import { randomSeedText } from './engine/rng';
import { CartoonRenderer } from './engine/renderer';
import { loadMeta, loadRunSnapshot, resetAllSaveData, saveMeta } from './engine/storage';
import { ROOM_HEIGHT, ROOM_WIDTH, type CharacterId, type DifficultyMode, type RivalChallenge } from './engine/types';
import { ControlDeckUI } from './ui/controls';
import { HudController } from './ui/hud';
import { svgIcon } from './ui/icons';
import { MenuController } from './ui/menus';

let meta = loadMeta();
const audio = new AudioEngine(meta.settings);
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const renderer = new CartoonRenderer(canvas);

let game!: GameEngine;
let hud!: HudController;
let deck!: ControlDeckUI;
let menus!: MenuController;
let input!: InputManager;
let itemPopoverOpen = false;

function showGameplayChrome(visible: boolean): void {
  hud.setVisible(visible);
  deck.setVisible(visible);
}

function isGameplayActive(): boolean {
  return game.running && !game.paused && !hud.isFullmapOpen() && !itemPopoverOpen;
}

function togglePause(): void {
  if (!game.running) return;
  if (hud.isFullmapOpen()) {
    hud.setFullmapOpen(false);
    return;
  }
  if (itemPopoverOpen) {
    itemPopoverOpen = false;
    game.paused = false;
    menus.hide();
    game.syncRoomMusic();
    return;
  }
  game.paused = !game.paused;
  if (game.paused) {
    input.resetAll();
    audio.setMusicContext('off');
    menus.showPause(game);
  } else {
    menus.hide();
    game.syncRoomMusic();
  }
}

function toggleQuickSound(): void {
  const turnOn = !(meta.settings.sfxEnabled || meta.settings.musicEnabled);
  meta.settings.sfxEnabled = turnOn;
  meta.settings.musicEnabled = turnOn;
  if (turnOn && meta.settings.sfxVolume <= 0.05) meta.settings.sfxVolume = 0.85;
  if (turnOn && meta.settings.musicVolume <= 0.05) meta.settings.musicVolume = 0.65;
  saveMeta(meta);
  audio.updateSettings(meta.settings);
  audio.unlock(turnOn);
  deck.applySettings(meta.settings);
  if (turnOn && game.running && !game.paused) {
    game.syncRoomMusic();
  } else if (turnOn && !game.running) {
    audio.setMusicContext('title');
  }
}

function parseRivalFromUrl(): RivalChallenge | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const rawSeed = params.get('seed')?.trim().toUpperCase().replace(/[^A-Z0-9\-_]/g, '');
    const rawRival = Number(params.get('rival'));
    if (!rawSeed || !Number.isFinite(rawRival) || rawRival <= 0) return null;
    const rawName = (params.get('rname') || 'FREUND').trim().slice(0, 14).toUpperCase();
    const rawChar = params.get('char') as CharacterId | null;
    const rawDiff = params.get('diff') as DifficultyMode | null;
    // Strip query string cleanly so refreshing later doesn't trap user on invite screen
    window.history.replaceState({}, '', window.location.pathname);
    return {
      seedText: rawSeed.slice(0, 12),
      rivalScore: Math.min(999999, Math.round(rawRival)),
      rivalName: rawName || 'FREUND',
      charId: rawChar ?? undefined,
      difficulty: rawDiff === 'chaos' ? 'chaos' : 'normal',
    };
  } catch {
    return null;
  }
}

hud = new HudController({
  onPause: togglePause,
  onSkipBossIntro: () => game.skipBossIntro(),
  onConfirmInspect: () => game.confirmActiveInspect(),
  onFullmapToggle: (open) => {
    if (!game.running) return;
    if (open) {
      input.resetAll();
      game.paused = true;
      hud.sync(game);
    } else if (!itemPopoverOpen) {
      game.paused = false;
    }
  },
});

deck = new ControlDeckUI({
  onToggleSound: toggleQuickSound,
  onInspectPassive: (pid) => {
    if (!isGameplayActive()) return;
    const it = PASSIVE_BY_ID[pid];
    if (!it) return;
    input.resetAll();
    itemPopoverOpen = true;
    game.paused = true;
    menus.showItemDetail(
      it.name,
      it.subtitle,
      it.quote,
      svgIcon(it.iconKey, 24, it.color),
      `Q${it.quality}`,
      () => {
        itemPopoverOpen = false;
        game.paused = false;
        menus.hide();
      }
    );
  },
  onInspectTrinket: (tid) => {
    if (!isGameplayActive()) return;
    const t = TRINKET_BY_ID[tid];
    if (!t) return;
    input.resetAll();
    itemPopoverOpen = true;
    game.paused = true;
    menus.showItemDetail(
      t.name,
      t.subtitle,
      t.quote,
      svgIcon(t.iconKey, 24, t.color),
      'RELIKT',
      () => {
        itemPopoverOpen = false;
        game.paused = false;
        menus.hide();
      }
    );
  },
});
deck.applySettings(meta.settings);

game = new GameEngine(meta, audio, {
  onToast: (t) => hud.showToast(t),
  onBossIntro: (name, kind) => hud.showBossIntro(name, kind),
  onGameOver: (summary) => {
    input.resetAll();
    itemPopoverOpen = false;
    showGameplayChrome(false);
    audio.setMusicContext('off');
    menus.showRunEnd(summary, meta);
  },
  onVictory: (summary) => {
    input.resetAll();
    itemPopoverOpen = false;
    showGameplayChrome(false);
    audio.setMusicContext('off');
    menus.showRunEnd(summary, meta);
  },
  onStateDirty: () => {
    hud.sync(game);
    deck.sync(game);
  },
  onInspectChange: (prompt) => hud.setInspect(prompt),
  onHudPulse: (kind) => hud.pulse(kind),
});

input = new InputManager({
  isGameplayActive,
  onBlink: () => game.triggerBlink(),
  onActiveItem: () => game.triggerActiveItem(),
  onActiveLongPress: () => {
    const info = game.getActiveItemDescription();
    if (info) hud.showToast(info);
  },
  onBomb: () => game.triggerBomb(),
  onChip: () => game.triggerChip(),
  onChipLongPress: () => {
    const info = game.getChipDescription();
    if (info) hud.showToast(info);
  },
  onPause: togglePause,
  onArenaTap: (nx, ny) => {
    // Map canvas-normalized tap accurately into 11x13 room space (accounting for aspect fit)
    const cw = canvas.width || ROOM_WIDTH;
    const ch = canvas.height || ROOM_HEIGHT;
    const scale = Math.min(cw / ROOM_WIDTH, ch / ROOM_HEIGHT);
    const ox = (cw - ROOM_WIDTH * scale) * 0.5;
    const oy = (ch - ROOM_HEIGHT * scale) * 0.5;
    const rnx = (nx * cw - ox) / (ROOM_WIDTH * scale);
    const rny = (ny * ch - oy) / (ROOM_HEIGHT * scale);
    if (rnx >= 0 && rnx <= 1 && rny >= 0 && rny <= 1) {
      game.handleArenaTap(rnx, rny);
    }
  },
  onAnyInteraction: () => audio.unlock(),
});

menus = new MenuController({
  onStartRun: (charId, seed, isDaily, difficulty, rival) => {
    audio.unlock();
    itemPopoverOpen = false;
    hud.setFullmapOpen(false, false);
    menus.hide();
    showGameplayChrome(true);
    game.startNewRun(charId, seed, isDaily, difficulty, rival ?? null);
    renderer.resizeToContainer();
  },
  onResumeSavedRun: () => {
    audio.unlock();
    const snap = loadRunSnapshot();
    if (!snap) {
      menus.showTitle(meta);
      return;
    }
    itemPopoverOpen = false;
    hud.setFullmapOpen(false, false);
    menus.hide();
    showGameplayChrome(true);
    game.resumeFromSnapshot(snap);
    renderer.resizeToContainer();
  },
  onResumePaused: () => {
    audio.unlock();
    game.paused = false;
    menus.hide();
    game.syncRoomMusic();
  },
  onQuickRestart: () => {
    audio.unlock();
    itemPopoverOpen = false;
    hud.setFullmapOpen(false, false);
    const charId = game.player?.charId ?? 'vex';
    const diff = game.difficulty;
    menus.hide();
    showGameplayChrome(true);
    game.startNewRun(charId, randomSeedText(), false, diff, null);
    renderer.resizeToContainer();
  },
  onAbandonRun: () => {
    game.saveAutoSnapshot();
    game.running = false;
    game.paused = false;
    itemPopoverOpen = false;
    hud.setFullmapOpen(false, false);
    audio.setMusicContext('title');
    showGameplayChrome(false);
    menus.showTitle(meta);
  },
  onContinueEndless: () => {
    audio.unlock();
    itemPopoverOpen = false;
    hud.setFullmapOpen(false, false);
    menus.hide();
    showGameplayChrome(true);
    game.continueEndlessLoop();
    renderer.resizeToContainer();
  },
  onSettingsChanged: (settings) => {
    saveMeta(meta);
    audio.updateSettings(settings);
    if (settings.sfxEnabled || settings.musicEnabled) {
      audio.unlock();
    }
    deck.applySettings(settings);
    if (game.running) hud.sync(game);
  },
  onResetTutorial: () => {
    meta.tutorialDone = false;
    saveMeta(meta);
  },
  onResetSave: () => {
    meta = resetAllSaveData();
    game.meta = meta;
    audio.updateSettings(meta.settings);
    deck.applySettings(meta.settings);
    return meta;
  },
  onUiClick: () => {
    audio.unlock(true);
  },
});

// Auto-pause cleanly when user switches apps or locks phone, and re-arm mobile audio on return!
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    audio.onPageBackground();
    if (game.running && !game.paused) {
      input.resetAll();
      game.saveAutoSnapshot();
      togglePause();
    }
  } else {
    audio.unlock();
    if (game.running && !game.paused) {
      game.syncRoomMusic();
    } else if (!game.running && meta.settings.musicEnabled) {
      audio.setMusicContext('title');
    }
  }
});

window.addEventListener('pageshow', () => {
  audio.unlock();
});

// Prevent accidental iOS pinch-zoom gestures
document.addEventListener('gesturestart', (e) => e.preventDefault());

// Register PWA Service Worker for offline play (production builds only)
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  } else {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        regs.forEach((r) => r.unregister());
      })
      .catch(() => {});
  }
}

// Check for incoming Friend Challenge deep link (?seed=...&rival=...) or show Title Screen
showGameplayChrome(false);
const incomingRival = parseRivalFromUrl();
if (incomingRival) {
  menus.showRivalInvite(incomingRival, meta);
} else {
  menus.showTitle(meta);
}

// Persistent mobile-safe Audio Unlock (handles iOS Safari touchend/click, silent-switch bypass, and 'interrupted' recovery!)
const ensureMobileAudioUnlocked = (): void => {
  const wasRunning = audio.isRunning();
  if (!wasRunning) {
    audio.unlock();
  }
  if (!game.running && meta.settings.musicEnabled) {
    audio.setMusicContext('title');
  } else if (game.running && !game.paused && !wasRunning) {
    game.syncRoomMusic();
  }
};
for (const evt of ['touchstart', 'touchend', 'pointerdown', 'click', 'keydown'] as const) {
  window.addEventListener(evt, ensureMobileAudioUnlocked, { capture: true, passive: true });
}

// 60 FPS Simulation & Render Loop (RAF scheduled FIRST + try/catch so no transient error ever freezes the game!)
let lastTime = performance.now();
let uiThrottle = 0;

function frame(now: number): void {
  requestAnimationFrame(frame);

  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  if (game.running && !game.paused) {
    try {
      const sample = input.sample();
      game.update(dt, sample);
      renderer.render(game);

      uiThrottle += dt;
      if (uiThrottle >= 0.06) {
        uiThrottle = 0;
        deck.sync(game);
        hud.sync(game);
      }
    } catch (err) {
      console.error('[PORTAL-RISS] Frame recovery:', err);
    }
  }
}

requestAnimationFrame(frame);

// Expose minimal read/test handle on window for diagnostics
(window as unknown as Record<string, unknown>).__PORTAL_RISS__ = {
  game,
  get meta() {
    return meta;
  },
};
