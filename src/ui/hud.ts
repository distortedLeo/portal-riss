import { CHARACTERS } from '../content/characters';
import { ENEMY_DEFS } from '../content/enemies';
import type { GameEngine } from '../engine/game';
import type { RoomData, ToastPayload } from '../engine/types';

function heartSvg(type: 'red_full' | 'red_half' | 'red_empty' | 'shield_full' | 'shield_half'): string {
  const path =
    'M12 21s-7.5-4.7-9.6-9.1C.7 8.4 2.4 4.5 6 4.5c2 0 3.5 1.1 4.5 2.5L12 9l1.5-2c1-1.4 2.5-2.5 4.5-2.5 3.6 0 5.3 3.9 3.6 7.4C19.5 16.3 12 21 12 21z';
  if (type === 'red_full') {
    return `<svg class="heart-svg" viewBox="0 0 24 24"><path d="${path}" fill="#ef3f51" stroke="#0c1012" stroke-width="2.2"/></svg>`;
  }
  if (type === 'red_empty') {
    return `<svg class="heart-svg" viewBox="0 0 24 24"><path d="${path}" fill="#281a1d" stroke="#0c1012" stroke-width="2.2"/></svg>`;
  }
  if (type === 'red_half') {
    return `<svg class="heart-svg" viewBox="0 0 24 24"><defs><clipPath id="lh"><rect x="0" y="0" width="12" height="24"/></clipPath></defs><path d="${path}" fill="#281a1d" stroke="#0c1012" stroke-width="2.2"/><path d="${path}" fill="#ef3f51" clip-path="url(#lh)"/><path d="${path}" fill="none" stroke="#0c1012" stroke-width="2.2"/></svg>`;
  }
  if (type === 'shield_full') {
    return `<svg class="heart-svg" viewBox="0 0 24 24"><path d="${path}" fill="#3ad7f2" stroke="#0c1012" stroke-width="2.2"/></svg>`;
  }
  return `<svg class="heart-svg" viewBox="0 0 24 24"><defs><clipPath id="ls"><rect x="0" y="0" width="12" height="24"/></clipPath></defs><path d="${path}" fill="#172c33" stroke="#0c1012" stroke-width="2.2"/><path d="${path}" fill="#3ad7f2" clip-path="url(#ls)"/><path d="${path}" fill="none" stroke="#0c1012" stroke-width="2.2"/></svg>`;
}

export class HudController {
  private hudBar = document.getElementById('hud-bar')!;
  private charBadge = document.getElementById('hud-char-badge')!;
  private floorLabel = document.getElementById('hud-floor-label')!;
  private heartsEl = document.getElementById('hud-hearts')!;
  private coinsEl = document.getElementById('hud-coins')!;
  private bombsEl = document.getElementById('hud-bombs')!;
  private keysEl = document.getElementById('hud-keys')!;
  private miniCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
  private fullCanvas = document.getElementById('fullmap-canvas') as HTMLCanvasElement;
  private fullOverlay = document.getElementById('fullmap-overlay')!;
  private fullTitle = document.getElementById('fullmap-title')!;
  private toastBanner = document.getElementById('toast-banner')!;
  private toastTitle = document.getElementById('toast-title')!;
  private toastSub = document.getElementById('toast-sub')!;
  private toastQuote = document.getElementById('toast-quote')!;
  private bossBar = document.getElementById('boss-bar')!;
  private bossName = document.getElementById('boss-name')!;
  private bossPhase = document.getElementById('boss-phase')!;
  private bossFill = document.getElementById('boss-hp-fill')!;
  private bossIntro = document.getElementById('boss-intro')!;
  private bossIntroName = document.getElementById('boss-intro-name')!;

  private toastTimeout: number | null = null;

  constructor(onPause: () => void, onSkipBossIntro: () => void) {
    document.getElementById('btn-pause')?.addEventListener('click', onPause);
    document.getElementById('btn-minimap')?.addEventListener('click', () => {
      this.fullOverlay.classList.toggle('hidden');
    });
    document.getElementById('btn-close-fullmap')?.addEventListener('click', () => {
      this.fullOverlay.classList.add('hidden');
    });
    this.fullOverlay.addEventListener('click', (e) => {
      if (e.target === this.fullOverlay) this.fullOverlay.classList.add('hidden');
    });
    this.bossIntro.addEventListener('click', onSkipBossIntro);
  }

  setVisible(visible: boolean): void {
    this.hudBar.classList.toggle('hidden', !visible);
    if (!visible) {
      this.fullOverlay.classList.add('hidden');
      this.bossBar.classList.add('hidden');
      this.bossIntro.classList.add('hidden');
    }
  }

  showToast(toast: ToastPayload): void {
    this.toastTitle.textContent = toast.title;
    this.toastSub.textContent = toast.subtitle;
    this.toastQuote.textContent = toast.quote;
    this.toastBanner.classList.remove('hidden');
    if (this.toastTimeout !== null) window.clearTimeout(this.toastTimeout);
    this.toastTimeout = window.setTimeout(() => {
      this.toastBanner.classList.add('hidden');
    }, (toast.duration ?? 3) * 1000);
  }

  showBossIntro(name: string): void {
    this.bossIntroName.textContent = name;
    this.bossIntro.classList.remove('hidden');
  }

  sync(game: GameEngine): void {
    if (!game.player || !game.floor) return;
    const p = game.player;
    const cdef = CHARACTERS[p.charId];
    this.charBadge.textContent = cdef.badge;
    this.floorLabel.textContent = `${game.floor.code} · ${game.floor.name}`;

    // Hearts
    const icons: string[] = [];
    const containers = Math.ceil(p.maxRedHearts / 2);
    for (let i = 0; i < containers; i++) {
      const rem = p.redHearts - i * 2;
      if (rem >= 2) icons.push(heartSvg('red_full'));
      else if (rem === 1) icons.push(heartSvg('red_half'));
      else icons.push(heartSvg('red_empty'));
    }
    const shields = Math.ceil(p.shieldHearts / 2);
    for (let i = 0; i < shields; i++) {
      const rem = p.shieldHearts - i * 2;
      icons.push(heartSvg(rem >= 2 ? 'shield_full' : 'shield_half'));
    }
    this.heartsEl.innerHTML = icons.join('');

    this.coinsEl.textContent = String(p.coins);
    this.bombsEl.textContent = String(p.bombs);
    this.keysEl.textContent = String(p.keys);

    // Boss intro visibility
    if (game.bossIntroTimer <= 0 && !this.bossIntro.classList.contains('hidden')) {
      this.bossIntro.classList.add('hidden');
    }

    // Boss HP Bar
    const bosses = game.room.enemies.filter((e) => ENEMY_DEFS[e.kind].isBoss);
    if (bosses.length > 0 && game.bossIntroTimer <= 0) {
      const totalHp = bosses.reduce((s, b) => s + Math.max(0, b.hp), 0);
      const totalMax = bosses.reduce((s, b) => s + b.maxHp, 0);
      const lead = bosses[0];
      this.bossBar.classList.remove('hidden');
      this.bossName.textContent = ENEMY_DEFS[lead.kind].name;
      this.bossPhase.textContent = bosses.length > 1 ? 'GETEILT!' : `PHASE ${lead.phase}`;
      this.bossFill.style.width = `${Math.max(0, Math.min(100, (totalHp / Math.max(1, totalMax)) * 100))}%`;
    } else {
      this.bossBar.classList.add('hidden');
    }

    this.drawMinimap(game, this.miniCanvas, false);
    if (!this.fullOverlay.classList.contains('hidden')) {
      this.fullTitle.textContent = `${game.floor.code} · ${game.floor.name}`;
      this.drawMinimap(game, this.fullCanvas, true);
    }
  }

  private drawMinimap(game: GameEngine, canvas: HTMLCanvasElement, full: boolean): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0d1417';
    ctx.fillRect(0, 0, w, h);

    const cur = game.room;
    const rooms = Object.values(game.floor.rooms);
    const cellW = full ? 30 : 13;
    const cellH = full ? 24 : 10;
    const gap = full ? 4 : 2;
    const stepX = cellW + gap;
    const stepY = cellH + gap;

    const centerGx = full ? 0 : cur.gx;
    const centerGy = full ? 0 : cur.gy;

    const isAdjacentToVisited = (r: RoomData): boolean => {
      for (const d of Object.values(r.doors)) {
        if (!d) continue;
        const nb = game.floor.rooms[d.targetKey];
        if (nb?.visited) {
          // Don't reveal un-bombed secret room unless player has X-Ray Specs!
          if (r.type === 'secret' && !r.visited && !game.player.synergy.xray) {
            const backDoor = nb.doors[d.dir === 'N' ? 'S' : d.dir === 'S' ? 'N' : d.dir === 'W' ? 'E' : 'W'];
            if (backDoor?.hidden) continue;
          }
          return true;
        }
      }
      return false;
    };

    for (const r of rooms) {
      const visible = r.visited || isAdjacentToVisited(r) || (r.type === 'secret' && game.player.synergy.xray);
      if (!visible) continue;

      const x = Math.round(w * 0.5 + (r.gx - centerGx) * stepX - cellW * 0.5);
      const y = Math.round(h * 0.5 + (r.gy - centerGy) * stepY - cellH * 0.5);
      if (x + cellW < 0 || x > w || y + cellH < 0 || y > h) continue;

      const isCur = r.key === cur.key;
      let fill = r.visited ? '#435861' : '#253238';
      if (r.type === 'treasure') fill = '#f4cc3e';
      else if (r.type === 'shop') fill = '#3ad7f2';
      else if (r.type === 'boss') fill = '#ef3f51';
      else if (r.type === 'glitch') fill = '#ff7e29';
      else if (r.type === 'secret') fill = '#9eb5bd';
      else if (r.type === 'pact') fill = '#d62849';
      if (isCur) fill = '#46e83a';

      ctx.fillStyle = fill;
      ctx.fillRect(x, y, cellW, cellH);
      ctx.strokeStyle = isCur ? '#ffffff' : '#0c1012';
      ctx.lineWidth = isCur ? 1.8 : 1;
      ctx.strokeRect(x, y, cellW, cellH);

      if (full && r.type !== 'combat' && r.type !== 'start') {
        ctx.fillStyle = '#0c1012';
        ctx.font = '700 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const sym =
          r.type === 'treasure'
            ? '★'
            : r.type === 'shop'
              ? '◉'
              : r.type === 'boss'
                ? '💀'
                : r.type === 'secret'
                  ? '?'
                  : r.type === 'pact'
                    ? '❤'
                    : '⚡';
        ctx.fillText(sym, x + cellW * 0.5, y + cellH * 0.5 + 0.5);
        ctx.textBaseline = 'alphabetic';
      }
    }
  }
}
