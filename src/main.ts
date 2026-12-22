import './styles/main.css';
import { AudioEngine } from './engine/audio';
import { GameEngine } from './engine/game';
import { InputManager } from './engine/input';
import { CartoonRenderer } from './engine/renderer';
import { loadMeta, loadRunSnapshot, saveMeta } from './engine/storage';
import { ControlDeckUI } from './ui/controls';
import { HudController } from './ui/hud';
import { MenuController } from './ui/menus';

const meta = loadMeta();
const audio = new AudioEngine(meta.settings);
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const renderer = new CartoonRenderer(canvas);

let game!: GameEngine;
let hud!: HudController;
let deck!: ControlDeckUI;
let menus!: MenuController;
let input!: InputManager;

function showGameplayChrome(visible: boolean): void {
  hud.setVisible(visible);
  deck.setVisible(visible);
}

function togglePause(): void {
  if (!game.running) return;
  game.paused = !game.paused;
  if (game.paused) {
    input.resetAll();
    audio.setMusicState(false, false);
    menus.showPause(game);
  } else {
    menus.hide();
    audio.setMusicState(true, game.room.type === 'boss' && !game.room.cleared);
  }
}

function toggleQuickSound(): void {
  const turnOn = !(meta.settings.sfxEnabled || meta.settings.musicEnabled);
  meta.settings.sfxEnabled = turnOn;
  meta.settings.musicEnabled = turnOn;
  saveMeta(meta);
  audio.updateSettings(meta.settings);
  deck.applySettings(meta.settings);
}

hud = new HudController(togglePause, () => game.skipBossIntro());
deck = new ControlDeckUI(toggleQuickSound);
deck.applySettings(meta.settings);

game = new GameEngine(meta, audio, {
  onToast: (t) => hud.showToast(t),
  onBossIntro: (name) => hud.showBossIntro(name),
  onGameOver: (summary) => {
    input.resetAll();
    showGameplayChrome(false);
    menus.showRunEnd(summary, meta);
  },
  onVictory: (summary) => {
    input.resetAll();
    showGameplayChrome(false);
    menus.showRunEnd(summary, meta);
  },
  onStateDirty: () => {
    hud.sync(game);
    deck.sync(game);
  },
});

input = new InputManager({
  onBlink: () => game.triggerBlink(),
  onActiveItem: () => game.triggerActiveItem(),
  onBomb: () => game.triggerBomb(),
  onChip: () => game.triggerChip(),
  onPause: togglePause,
  onAnyInteraction: () => audio.unlock(),
});

menus = new MenuController({
  onStartRun: (charId, seed, isDaily) => {
    audio.unlock();
    menus.hide();
    showGameplayChrome(true);
    game.startNewRun(charId, seed, isDaily);
    renderer.resizeToContainer();
  },
  onResumeSavedRun: () => {
    audio.unlock();
    const snap = loadRunSnapshot();
    if (!snap) {
      menus.showTitle(meta);
      return;
    }
    menus.hide();
    showGameplayChrome(true);
    game.resumeFromSnapshot(snap);
    renderer.resizeToContainer();
  },
  onResumePaused: () => {
    game.paused = false;
    menus.hide();
    audio.setMusicState(true, game.room.type === 'boss' && !game.room.cleared);
  },
  onAbandonRun: () => {
    game.saveAutoSnapshot();
    game.running = false;
    game.paused = false;
    audio.setMusicState(false, false);
    showGameplayChrome(false);
    menus.showTitle(meta);
  },
  onContinueEndless: () => {
    audio.unlock();
    menus.hide();
    showGameplayChrome(true);
    game.continueEndlessLoop();
    renderer.resizeToContainer();
  },
  onSettingsChanged: (settings) => {
    saveMeta(meta);
    audio.updateSettings(settings);
    deck.applySettings(settings);
  },
  onUiClick: () => {
    audio.unlock();
    audio.playUiClick();
  },
});

// Auto-pause cleanly when user switches apps or locks phone
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.running && !game.paused) {
    game.saveAutoSnapshot();
    togglePause();
  }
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
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((r) => r.unregister());
    }).catch(() => {});
  }
}

// Show Title Screen on boot
showGameplayChrome(false);
menus.showTitle(meta);

// 60 FPS Simulation & Render Loop
let lastTime = performance.now();
let uiThrottle = 0;

function frame(now: number): void {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (game.running && !game.paused) {
    const sample = input.sample();
    game.update(dt, sample);
    renderer.render(game);

    uiThrottle += dt;
    if (uiThrottle >= 0.06) {
      uiThrottle = 0;
      deck.sync(game);
      hud.sync(game);
    }
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Expose minimal read/test handle on window for diagnostics
(window as unknown as Record<string, unknown>).__PORTAL_RISS__ = {
  game,
  meta,
};
