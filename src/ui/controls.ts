import { ACTIVE_BY_ID, CHIP_BY_ID, PASSIVE_BY_ID, SYRINGE_COLORS, TRINKET_BY_ID } from '../content/items';
import type { GameEngine } from '../engine/game';
import type { GameSettings } from '../engine/types';
import { svgIcon } from './icons';

export interface ControlDeckCallbacks {
  onToggleSound: () => void;
  onInspectPassive: (passiveId: string) => void;
  onInspectTrinket: (trinketId: string) => void;
}

export class ControlDeckUI {
  private deck = document.getElementById('control-deck')!;
  private soundBtn = document.getElementById('btn-sound-quick')!;
  private trinketPill = document.getElementById('trinket-pill')!;
  private passiveStrip = document.getElementById('passive-strip')!;

  private activeBtn = document.getElementById('btn-active-item')!;
  private activeFluid = document.getElementById('active-fluid-fill')!;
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
  private blinkCdText = document.getElementById('blink-cd-text');

  private lastPassiveSig = '__init__';
  private lastTrinketId: string | null | undefined = undefined;
  private lastActiveKey = '';
  private lastChipKey = '';
  private cb: ControlDeckCallbacks;

  constructor(cb: ControlDeckCallbacks) {
    this.cb = cb;

    // Mount unified cartoon SVG icons for static buttons
    document.getElementById('bomb-btn-icon')!.innerHTML = svgIcon('bomb', 20);
    document.getElementById('blink-btn-icon')!.innerHTML = svgIcon('blink', 26);

    this.soundBtn.addEventListener('click', () => this.cb.onToggleSound());

    // Event delegation for tappable passive item icons
    this.passiveStrip.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.passive-pip');
      if (btn?.dataset.pid) this.cb.onInspectPassive(btn.dataset.pid);
    });

    this.trinketPill.addEventListener('click', () => {
      const tid = this.trinketPill.dataset.tid;
      if (tid) this.cb.onInspectTrinket(tid);
    });
  }

  setVisible(visible: boolean): void {
    this.deck.classList.toggle('hidden', !visible);
  }

  applySettings(settings: GameSettings): void {
    this.deck.classList.toggle('left-handed', settings.leftHanded);
    const anyAudio = settings.sfxEnabled || settings.musicEnabled;
    this.soundBtn.innerHTML = svgIcon(anyAudio ? 'sound_on' : 'sound_off', 17);
  }

  sync(game: GameEngine): void {
    if (!game.player) return;
    const p = game.player;

    // Blink Cooldown SVG Arc (r = 27 -> circumference = 2 * PI * 27 = 169.65)
    const ratio = p.blinkMaxCooldown > 0 ? Math.max(0, Math.min(1, p.blinkCooldown / p.blinkMaxCooldown)) : 0;
    const cooling = ratio > 0;
    const circ = 169.65;
    this.blinkArc.style.strokeDashoffset = String(circ * ratio);
    this.blinkBtn.classList.toggle('ready', !cooling);
    this.blinkBtn.classList.toggle('disabled', cooling);
    this.blinkBtn.classList.toggle('cooling', cooling);
    if (this.blinkCdText) {
      if (cooling) {
        this.blinkCdText.textContent = `${Math.max(0.1, p.blinkCooldown).toFixed(1)}s`;
        this.blinkCdText.classList.remove('hidden');
      } else {
        this.blinkCdText.textContent = '';
        this.blinkCdText.classList.add('hidden');
      }
    }

    // Active Item + animated portal fluid bar + active flask buff countdown
    if (p.activeItemId && ACTIVE_BY_ID[p.activeItemId]) {
      const def = ACTIVE_BY_ID[p.activeItemId];
      const ready = p.activeCharge >= def.maxCharge;
      const pct = def.maxCharge > 0 ? Math.min(100, (p.activeCharge / def.maxCharge) * 100) : 100;
      this.activeFluid.style.height = `${pct}%`;
      if (this.lastActiveKey !== def.id) {
        this.lastActiveKey = def.id;
        this.activeIcon.innerHTML = svgIcon(def.iconKey, 20, def.color);
      }
      if (p.flaskBuffTimer > 0 && def.id === 'vex_flask') {
        this.activeCharge.textContent = `${p.flaskBuffTimer.toFixed(1)}s`;
        this.activeBtn.classList.add('buff-active');
      } else {
        this.activeCharge.textContent = `${p.activeCharge}/${def.maxCharge}`;
        this.activeBtn.classList.remove('buff-active');
      }
      this.activeName.textContent = def.shortName;
      this.activeBtn.classList.toggle('charged', ready);
      this.activeBtn.classList.toggle('disabled', !ready);
    } else {
      this.activeFluid.style.height = '0%';
      if (this.lastActiveKey !== '__none__') {
        this.lastActiveKey = '__none__';
        this.activeIcon.innerHTML = svgIcon('flask', 18, '#5a6e75');
      }
      this.activeCharge.textContent = '0/0';
      this.activeName.textContent = 'LEER';
      this.activeBtn.classList.remove('charged', 'buff-active');
      this.activeBtn.classList.add('disabled');
    }

    // Bombs
    this.bombBadge.textContent = String(p.bombs);
    const noBombs = p.bombs <= 0;
    this.bombBtn.classList.toggle('disabled', noBombs);
    this.bombBtn.classList.toggle('empty', noBombs);

    // Disposable Chip / Syringe
    if (p.chipId && CHIP_BY_ID[p.chipId]) {
      const cdef = CHIP_BY_ID[p.chipId];
      const chipKey = `${cdef.id}:${p.synergy.phdSyringes ? 1 : 0}:${cdef.syringeColor && p.identifiedSyringes[cdef.syringeColor] ? 1 : 0}`;
      if (this.lastChipKey !== chipKey) {
        this.lastChipKey = chipKey;
        this.chipIcon.innerHTML = svgIcon(cdef.iconKey, 19, cdef.color);
      }
      if (cdef.isSyringe && cdef.syringeColor) {
        const known = p.identifiedSyringes[cdef.syringeColor] || p.synergy.phdSyringes;
        this.chipLabel.textContent = known ? SYRINGE_COLORS[cdef.syringeColor].label.slice(0, 6).toUpperCase() : 'SPRITZE';
      } else {
        this.chipLabel.textContent = cdef.shortName;
      }
      this.chipBtn.classList.remove('disabled');
    } else {
      if (this.lastChipKey !== '__empty__') {
        this.lastChipKey = '__empty__';
        this.chipIcon.innerHTML = svgIcon('syringe', 17, '#7e969f');
      }
      this.chipLabel.textContent = 'LEER';
      this.chipBtn.classList.add('disabled');
    }

    // Equipped Trinket Pill (tappable)
    if (p.trinketId !== this.lastTrinketId) {
      this.lastTrinketId = p.trinketId;
      if (p.trinketId && TRINKET_BY_ID[p.trinketId]) {
        const t = TRINKET_BY_ID[p.trinketId];
        this.trinketPill.dataset.tid = t.id;
        this.trinketPill.innerHTML = `${svgIcon(t.iconKey, 14, t.color)}<span>${t.shortName}</span>`;
        this.trinketPill.classList.remove('hidden');
      } else {
        this.trinketPill.dataset.tid = '';
        this.trinketPill.classList.add('hidden');
      }
    }

    // Passive item icon strip (full ID signature check fixes stale icons across runs!)
    const sig = p.passiveIds.join(',');
    if (sig !== this.lastPassiveSig) {
      this.lastPassiveSig = sig;
      if (p.passiveIds.length === 0) {
        this.passiveStrip.innerHTML = `<span class="passive-empty-hint">AUTO-AIM AKTIV · TIPPE GEGNER FÜR FOKUS</span>`;
      } else {
        this.passiveStrip.innerHTML = p.passiveIds
          .map((id) => {
            const item = PASSIVE_BY_ID[id];
            if (!item) return '';
            const cursedCls = item.cursedTradeoff ? ' cursed-pip' : '';
            return `<button class="passive-pip${cursedCls}" type="button" data-pid="${item.id}" title="${item.name}" aria-label="${item.name}">${svgIcon(item.iconKey, 17, item.color)}</button>`;
          })
          .join('');
      }
    }
  }
}
