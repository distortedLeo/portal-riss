import { ACTIVE_BY_ID, CHIP_BY_ID, PASSIVE_BY_ID } from '../content/items';
import type { GameEngine } from '../engine/game';
import type { GameSettings } from '../engine/types';

export class ControlDeckUI {
  private deck = document.getElementById('control-deck')!;
  private soundBtn = document.getElementById('btn-sound-quick')!;
  private passiveStrip = document.getElementById('passive-strip')!;

  private activeBtn = document.getElementById('btn-active-item')!;
  private activeIcon = document.getElementById('active-item-icon')!;
  private activeCharge = document.getElementById('active-item-charge')!;
  private activeName = document.getElementById('active-item-name')!;

  private bombBtn = document.getElementById('btn-bomb')!;
  private bombBadge = document.getElementById('bomb-count-badge')!;

  private chipBtn = document.getElementById('btn-chip')!;
  private chipIcon = document.getElementById('chip-icon')!;
  private chipLabel = document.getElementById('chip-label')!;

  private blinkBtn = document.getElementById('btn-blink')!;
  private blinkArc = document.getElementById('blink-cd-arc') as unknown as SVGCircleElement;

  private lastPassiveCount = -1;

  constructor(onToggleSound: () => void) {
    this.soundBtn.addEventListener('click', onToggleSound);
  }

  setVisible(visible: boolean): void {
    this.deck.classList.toggle('hidden', !visible);
  }

  applySettings(settings: GameSettings): void {
    this.deck.classList.toggle('left-handed', settings.leftHanded);
    const anyAudio = settings.sfxEnabled || settings.musicEnabled;
    this.soundBtn.textContent = anyAudio ? '🔊' : '🔇';
  }

  sync(game: GameEngine): void {
    if (!game.player) return;
    const p = game.player;

    // Blink Cooldown SVG Arc (circumference = 2 * PI * 20 = 125.66)
    const ratio = p.blinkMaxCooldown > 0 ? Math.max(0, Math.min(1, p.blinkCooldown / p.blinkMaxCooldown)) : 0;
    const circ = 125.66;
    this.blinkArc.style.strokeDashoffset = String(circ * ratio);
    this.blinkBtn.classList.toggle('ready', ratio === 0);
    this.blinkBtn.classList.toggle('disabled', ratio > 0);

    // Active Item
    if (p.activeItemId && ACTIVE_BY_ID[p.activeItemId]) {
      const def = ACTIVE_BY_ID[p.activeItemId];
      const ready = p.activeCharge >= def.maxCharge;
      this.activeIcon.textContent = def.icon;
      this.activeCharge.textContent = `${p.activeCharge}/${def.maxCharge}`;
      this.activeName.textContent = def.shortName;
      this.activeBtn.classList.toggle('charged', ready);
      this.activeBtn.classList.toggle('disabled', !ready);
    } else {
      this.activeIcon.textContent = '—';
      this.activeCharge.textContent = '0/0';
      this.activeName.textContent = 'LEER';
      this.activeBtn.classList.remove('charged');
      this.activeBtn.classList.add('disabled');
    }

    // Bombs
    this.bombBadge.textContent = String(p.bombs);
    this.bombBtn.classList.toggle('disabled', p.bombs <= 0);

    // Disposable Chip
    if (p.chipId && CHIP_BY_ID[p.chipId]) {
      const cdef = CHIP_BY_ID[p.chipId];
      this.chipIcon.textContent = cdef.icon;
      this.chipLabel.textContent = cdef.shortName;
      this.chipBtn.classList.remove('disabled');
    } else {
      this.chipIcon.textContent = '💉';
      this.chipLabel.textContent = 'LEER';
      this.chipBtn.classList.add('disabled');
    }

    // Passive item icon strip (only rebuild when count changes)
    if (p.passiveIds.length !== this.lastPassiveCount) {
      this.lastPassiveCount = p.passiveIds.length;
      this.passiveStrip.innerHTML = p.passiveIds
        .map((id) => {
          const item = PASSIVE_BY_ID[id];
          if (!item) return '';
          return `<span class="passive-pip" title="${item.name}">${item.icon}</span>`;
        })
        .join('');
    }
  }
}
