import { CHARACTERS } from '../content/characters';
import { MUTATOR_INFO } from '../content/dialogue';
import { DIMENSION_THEMES, ENEMY_DEFS } from '../content/enemies';
import type { GameEngine } from '../engine/game';
import { escapeHtml } from '../engine/storage';
import type { CharacterId, EnemyKind, InspectPrompt, RoomData, RoomMutator, ToastPayload } from '../engine/types';
import { characterPortraitSvg, enemyPortraitSvg, svgIcon } from './icons';

const HEART_FULL_PATH =
  'M12 21s-7.5-4.7-9.6-9.1C.7 8.4 2.4 4.5 6 4.5c2 0 3.5 1.1 4.5 2.5L12 9l1.5-2c1-1.4 2.5-2.5 4.5-2.5 3.6 0 5.3 3.9 3.6 7.4C19.5 16.3 12 21 12 21z';
const HEART_LEFT_PATH =
  'M12 21s-7.5-4.7-9.6-9.1C.7 8.4 2.4 4.5 6 4.5c2 0 3.5 1.1 4.5 2.5L12 9V21z';

const OVERDRIVE_ICO_SVG =
  '<svg class="hype-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M9.8 1L3 9.2h4.2L6.2 15 13 6.8H8.8z" fill="#ffe03d" stroke="#0c1012" stroke-width="1.3" stroke-linejoin="round"/></svg>';
const SPACE_TRIP_ICO_SVG =
  '<svg class="hype-ico" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6" fill="#180a29" stroke="#3ad7f2" stroke-width="1.4"/><path d="M8 3.2c2.8 0 4.8 2 4.8 4.6 0 2.3-1.8 4-4.1 4-1.9 0-3.3-1.3-3.3-3 0-1.4 1.1-2.4 2.4-2.4 1 0 1.7.7 1.7 1.6" fill="none" stroke="#ffe03d" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="8" r="1.4" fill="#3ad7f2"/></svg>';

function heartSvg(type: 'red_full' | 'red_half' | 'red_empty' | 'shield_full' | 'shield_half'): string {
  if (type === 'red_full') {
    return `<svg class="heart-svg" viewBox="0 0 24 24"><path d="${HEART_FULL_PATH}" fill="#ef3f51" stroke="#0c1012" stroke-width="2.2"/></svg>`;
  }
  if (type === 'red_empty') {
    return `<svg class="heart-svg" viewBox="0 0 24 24"><path d="${HEART_FULL_PATH}" fill="#281a1d" stroke="#0c1012" stroke-width="2.2"/></svg>`;
  }
  if (type === 'red_half') {
    return `<svg class="heart-svg" viewBox="0 0 24 24"><path d="${HEART_FULL_PATH}" fill="#281a1d"/><path d="${HEART_LEFT_PATH}" fill="#ef3f51"/><path d="${HEART_FULL_PATH}" fill="none" stroke="#0c1012" stroke-width="2.2"/></svg>`;
  }
  if (type === 'shield_full') {
    return `<svg class="heart-svg" viewBox="0 0 24 24"><path d="${HEART_FULL_PATH}" fill="#3ad7f2" stroke="#0c1012" stroke-width="2.2"/></svg>`;
  }
  return `<svg class="heart-svg" viewBox="0 0 24 24"><path d="${HEART_FULL_PATH}" fill="#172c33"/><path d="${HEART_LEFT_PATH}" fill="#3ad7f2"/><path d="${HEART_FULL_PATH}" fill="none" stroke="#0c1012" stroke-width="2.2"/></svg>`;
}

const SPECIAL_ROOM_GLYPHS: Partial<Record<RoomData['type'], string>> = {
  treasure: '★',
  shop: '$',
  glitch: '⚡',
  arcade: '♠',
  boss: '☠',
  secret: '?',
  pact: '♦',
  allianz: '✚',
  mutation_lab: '☢',
  warp_arena: '🌀',
  flea_market: '♻',
};

export interface HudCallbacks {
  onPause: () => void;
  onSkipBossIntro: () => void;
  onConfirmInspect: () => void;
  onFullmapToggle: (open: boolean) => void;
}

export class HudController {
  private appEl = document.getElementById('app');
  private hudBar = document.getElementById('hud-bar')!;
  private subHud = document.getElementById('sub-hud')!;
  private liveStatsBar = document.getElementById('live-stats-bar')!;
  private mutatorPill = document.getElementById('mutator-pill') as HTMLButtonElement;
  private dosePill = document.getElementById('dose-pill')!;
  private hypePill = document.getElementById('hype-pill')!;
  private hypeLabel = document.getElementById('hype-label')!;
  private hypeFill = document.getElementById('hype-fill')!;
  private rivalBar = document.getElementById('rival-bar')!;
  private comboPill = document.getElementById('combo-pill')!;

  private portraitEl = document.getElementById('hud-portrait')!;
  private charBadge = document.getElementById('hud-char-badge')!;
  private floorLabel = document.getElementById('hud-floor-label')!;
  private heartsEl = document.getElementById('hud-hearts')!;
  private coinsEl = document.getElementById('hud-coins')!;
  private bombsEl = document.getElementById('hud-bombs')!;
  private keysEl = document.getElementById('hud-keys')!;
  private scorePill = document.getElementById('hud-score-pill')!;

  private pillCoins = document.getElementById('pill-coins')!;
  private pillBombs = document.getElementById('pill-bombs')!;
  private pillKeys = document.getElementById('pill-keys')!;

  private miniCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
  private fullCanvas = document.getElementById('fullmap-canvas') as HTMLCanvasElement;
  private fullOverlay = document.getElementById('fullmap-overlay')!;
  private fullTitle = document.getElementById('fullmap-title')!;

  private toastBanner = document.getElementById('toast-banner')!;
  private toastTitle = document.getElementById('toast-title')!;
  private toastQuality = document.getElementById('toast-quality')!;
  private toastSub = document.getElementById('toast-sub')!;
  private toastQuote = document.getElementById('toast-quote')!;

  private inspectCard = document.getElementById('inspect-card')!;
  private inspectTag = document.getElementById('inspect-tag')!;
  private inspectTitle = document.getElementById('inspect-title')!;
  private inspectCursedBadge = document.getElementById('inspect-cursed-badge')!;
  private inspectDoseBadge = document.getElementById('inspect-dose-badge')!;
  private inspectSub = document.getElementById('inspect-sub')!;
  private inspectTradeoff = document.getElementById('inspect-tradeoff')!;
  private inspectPro = document.getElementById('inspect-pro')!;
  private inspectCon = document.getElementById('inspect-con')!;
  private inspectBtn = document.getElementById('btn-inspect-confirm') as HTMLButtonElement;

  private bossBar = document.getElementById('boss-bar')!;
  private bossName = document.getElementById('boss-name')!;
  private bossTitle = document.getElementById('boss-title')!;
  private bossPhase = document.getElementById('boss-phase')!;
  private bossLag = document.getElementById('boss-hp-lag')!;
  private bossFill = document.getElementById('boss-hp-fill')!;
  private bossIntro = document.getElementById('boss-intro')!;
  private bossIntroTag = document.getElementById('boss-intro-tag')!;
  private bossIntroArt = document.getElementById('boss-intro-art')!;
  private bossIntroName = document.getElementById('boss-intro-name')!;
  private bossIntroTitle = document.getElementById('boss-intro-title')!;

  private eldenBanner = document.getElementById('elden-banner')!;
  private eldenBannerText = document.getElementById('elden-banner-text')!;
  private eldenBannerSub = document.getElementById('elden-banner-sub')!;

  private visible = false;
  private toastTimeout: number | null = null;
  private lastHeartSig = '';
  private lastStatsSig = '';
  private lastMutatorKey = '';
  private activeMutator: RoomMutator | null = null;
  private lastDoseSig = '';
  private lastEldenBannerSig = '';
  private lastComboCount = -1;
  private lastHypeLabelKey = '';
  private lastPortraitChar: CharacterId | null = null;
  private fullmapOpen = false;
  private cb: HudCallbacks;

  constructor(cb: HudCallbacks) {
    this.cb = cb;

    // Mount unified cartoon SVG resource icons once
    document.getElementById('ico-coins')!.innerHTML = svgIcon('coin', 14);
    document.getElementById('ico-bombs')!.innerHTML = svgIcon('bomb', 14);
    document.getElementById('ico-keys')!.innerHTML = svgIcon('key', 14);

    document.getElementById('btn-pause')?.addEventListener('click', () => this.cb.onPause());
    document.getElementById('btn-minimap')?.addEventListener('click', () => this.setFullmapOpen(!this.fullmapOpen));
    document.getElementById('btn-close-fullmap')?.addEventListener('click', () => this.setFullmapOpen(false));
    this.mutatorPill.addEventListener('click', () => {
      if (!this.activeMutator) return;
      const info = MUTATOR_INFO[this.activeMutator];
      if (!info) return;
      this.showToast({
        title: `RAUM-MUTATOR: ${info.name}`,
        subtitle: info.desc,
        duration: 3.4,
      });
    });
    this.fullOverlay.addEventListener('click', (e) => {
      if (e.target === this.fullOverlay) this.setFullmapOpen(false);
    });
    this.bossIntro.addEventListener('click', () => {
      this.bossIntro.classList.add('hidden');
      this.cb.onSkipBossIntro();
    });
    this.inspectBtn.addEventListener('click', () => this.cb.onConfirmInspect());
  }

  isFullmapOpen(): boolean {
    return this.fullmapOpen;
  }

  setFullmapOpen(open: boolean, notify = true): void {
    if (this.fullmapOpen === open) return;
    this.fullmapOpen = open;
    this.fullOverlay.classList.toggle('hidden', !open);
    this.appEl?.classList.toggle('fullmap-open', open);
    if (notify) this.cb.onFullmapToggle(open);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.hudBar.classList.toggle('hidden', !visible);
    if (!visible) {
      this.setFullmapOpen(false, false);
      this.appEl?.classList.remove('fullmap-open');
      this.subHud.classList.add('hidden');
      this.mutatorPill.classList.add('hidden');
      this.lastMutatorKey = '';
      this.activeMutator = null;
      this.lastDoseSig = '';
      this.dosePill.textContent = '0µg';
      this.dosePill.className = 'dose-pill dose-idle';
      this.comboPill.classList.add('hidden');
      this.comboPill.classList.remove('hot', 'pop');
      this.lastComboCount = -1;
      this.lastHypeLabelKey = '';
      this.hypePill.classList.remove('hype-drain', 'overdrive', 'space-trip');
      this.portraitEl.classList.remove('parry-buff');
      this.bossBar.classList.add('hidden');
      this.bossBar.classList.remove('andre-boss');
      this.bossTitle.classList.add('hidden');
      this.bossFill.style.width = '100%';
      this.bossLag.style.width = '100%';
      this.bossIntro.classList.add('hidden');
      this.bossIntroTitle.classList.add('hidden');
      this.eldenBanner.classList.add('hidden');
      this.eldenBanner.style.opacity = '';
      this.eldenBanner.setAttribute('aria-hidden', 'true');
      this.lastEldenBannerSig = '';
      this.inspectCard.classList.add('hidden');
      this.inspectCard.classList.remove('cursed-card', 'substance-card');
      this.inspectCursedBadge.classList.add('hidden');
      this.inspectDoseBadge.classList.add('hidden');
      this.inspectSub.classList.remove('hidden');
      this.inspectTradeoff.classList.add('hidden');
      this.toastBanner.classList.add('hidden');
      if (this.toastTimeout !== null) {
        window.clearTimeout(this.toastTimeout);
        this.toastTimeout = null;
      }
    }
  }

  pulse(kind: 'hit' | 'coin' | 'bomb' | 'key'): void {
    const el =
      kind === 'hit'
        ? this.portraitEl
        : kind === 'coin'
          ? this.pillCoins
          : kind === 'bomb'
            ? this.pillBombs
            : this.pillKeys;
    const cls = kind === 'hit' ? 'hurt' : 'pulse';
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  showToast(toast: ToastPayload): void {
    this.toastTitle.textContent = toast.title;
    this.toastSub.textContent = toast.subtitle;
    this.toastQuote.textContent = toast.quote ?? '';
    this.toastQuote.classList.toggle('hidden', !toast.quote);

    if (toast.quality) {
      this.toastQuality.textContent = `Q${toast.quality}`;
      this.toastQuality.className = `toast-quality q${toast.quality}`;
    } else {
      this.toastQuality.className = 'toast-quality hidden';
    }

    this.toastBanner.classList.remove('hidden');
    if (this.toastTimeout !== null) window.clearTimeout(this.toastTimeout);
    this.toastTimeout = window.setTimeout(() => {
      this.toastBanner.classList.add('hidden');
      this.toastTimeout = null;
    }, (toast.duration ?? 2.8) * 1000);
  }

  setInspect(prompt: InspectPrompt | null): void {
    if (!prompt) {
      this.inspectCard.classList.add('hidden');
      this.inspectCard.classList.remove('cursed-card', 'substance-card');
      this.inspectCursedBadge.classList.add('hidden');
      this.inspectDoseBadge.classList.add('hidden');
      this.inspectSub.classList.remove('hidden');
      this.inspectTradeoff.classList.add('hidden');
      return;
    }
    const isCursed = Boolean(prompt.isCursed);
    const doseUg = prompt.doseUg ?? 0;
    const hasDose = doseUg > 0;
    this.inspectCard.classList.toggle('cursed-card', isCursed);
    this.inspectCard.classList.toggle('substance-card', hasDose && !isCursed);
    this.inspectCursedBadge.classList.toggle('hidden', !isCursed);
    this.inspectDoseBadge.textContent = hasDose ? `+${Math.round(doseUg)}µg` : '';
    this.inspectDoseBadge.classList.toggle('hidden', !hasDose);
    this.inspectTag.textContent = prompt.tag;
    this.inspectTag.style.background = prompt.accentColor;
    this.inspectTitle.textContent = prompt.title;

    const proRaw = prompt.proText?.trim() ?? '';
    const conRaw = prompt.conText?.trim() ?? '';
    const hasCursedTradeoff = Boolean(isCursed && proRaw && conRaw);
    const hasTradeoff = Boolean(proRaw || conRaw);
    this.inspectTradeoff.classList.toggle('hidden', !hasTradeoff);
    if (hasTradeoff) {
      if (proRaw) {
        this.inspectPro.innerHTML = `<span class="tradeoff-tag pro">+ PRO</span><span class="tradeoff-txt">${escapeHtml(proRaw)}</span>`;
        this.inspectPro.classList.remove('hidden');
      } else {
        this.inspectPro.textContent = '';
        this.inspectPro.classList.add('hidden');
      }
      if (conRaw) {
        this.inspectCon.innerHTML = `<span class="tradeoff-tag con">- CONTRA</span><span class="tradeoff-txt">${escapeHtml(conRaw)}</span>`;
        this.inspectCon.classList.remove('hidden');
      } else {
        this.inspectCon.textContent = '';
        this.inspectCon.classList.add('hidden');
      }
    }

    if (hasCursedTradeoff) {
      this.inspectSub.textContent = '';
      this.inspectSub.classList.add('hidden');
    } else {
      const subParts = [prompt.subtitle];
      if (prompt.statHint) subParts.push(prompt.statHint);
      const subText = subParts.filter(Boolean).join(' · ');
      this.inspectSub.textContent = subText;
      this.inspectSub.classList.toggle('hidden', !subText);
    }

    const hasEmbeddedPrice =
      prompt.actionLabel.includes('◉') ||
      prompt.actionLabel.includes('❤') ||
      prompt.actionLabel.includes('🛡') ||
      prompt.actionLabel.toUpperCase().includes('GRATIS');
    this.inspectBtn.textContent =
      prompt.priceText && !hasEmbeddedPrice ? `${prompt.actionLabel} · ${prompt.priceText}` : prompt.actionLabel;
    this.inspectBtn.classList.toggle('disabled', !prompt.canAfford);
    this.inspectBtn.disabled = !prompt.canAfford;
    this.inspectCard.classList.remove('hidden');
  }

  showBossIntro(name: string, kind: EnemyKind): void {
    const isAndre = kind === 'boss_andre';
    const isArmin = kind === 'boss_armin';
    const epithet = ENEMY_DEFS[kind]?.title?.trim() ?? '';
    this.bossIntro.classList.toggle('andre-boss', isAndre);
    this.bossIntro.classList.toggle('armin-boss', isArmin);
    this.bossIntroTag.textContent = isAndre
      ? 'PEPTID- & ANABOLIKA-GOTT'
      : isArmin
        ? 'KOSMISCHER PREDIGER'
        : 'DIMENSIONS-ANOMALIE';
    this.bossIntroName.textContent = name;
    this.bossIntroTitle.textContent = epithet;
    this.bossIntroTitle.classList.toggle('hidden', !epithet);
    this.bossIntroArt.innerHTML = enemyPortraitSvg(kind, isAndre || isArmin ? 104 : 88);
    this.bossIntro.classList.remove('hidden');
  }

  sync(game: GameEngine): void {
    document.body.classList.toggle('mild-trip', game.meta.settings.psychedelicMax === false);
    if (!this.visible) {
      this.subHud.classList.add('hidden');
      this.comboPill.classList.add('hidden');
      this.eldenBanner.classList.add('hidden');
      return;
    }
    if (!game.player || !game.floor) return;
    const p = game.player;
    const g5 = game as GameEngine & {
      hypeDrainFlashTimer?: number;
      eldenBannerTimer?: number;
      eldenBannerText?: string;
      eldenBannerSub?: string;
      eldenBannerKind?: 'death' | 'boss_win' | 'andre_win';
      tripRushTimer?: number;
      parryFlashTimer?: number;
    };
    const cdef = CHARACTERS[p.charId];
    this.charBadge.textContent = cdef.badge;
    const loopTag = game.floor.loopCount > 0 ? ` +${game.floor.loopCount}` : '';
    const shortFloor = DIMENSION_THEMES[game.floor.dimension]?.shortName ?? game.floor.name;
    this.floorLabel.textContent = `${game.floor.code}${loopTag} · ${shortFloor}`;

    // Reactive HUD Character Portrait
    if (this.lastPortraitChar !== p.charId) {
      this.lastPortraitChar = p.charId;
      this.portraitEl.innerHTML = characterPortraitSvg(p.charId, false, 34);
    }
    const totalHp = p.redHearts + p.shieldHearts;
    const lowHp = totalHp <= 2;
    const isSpaceTrip = p.spaceTripTimer > 0;
    const isOver = p.overdriveTimer > 0;
    const hasParryBuff = (p.parryBuffTimer ?? 0) > 0 || (g5.parryFlashTimer ?? 0) > 0;
    const tripRush = (g5.tripRushTimer ?? 0) > 0;
    this.portraitEl.classList.toggle('low-hp', lowHp);
    this.portraitEl.classList.toggle('flask-buff', p.flaskBuffTimer > 0 || isOver || isSpaceTrip || tripRush);
    this.portraitEl.classList.toggle('parry-buff', hasParryBuff);
    this.heartsEl.classList.toggle('low-hp', lowHp);

    // Dirty-checked Hearts (zero SVG DOM thrash & zero duplicate clipPath IDs!)
    const heartSig = `${p.maxRedHearts}:${p.redHearts}:${p.shieldHearts}:${p.holyMantleReady ? 1 : 0}`;
    if (heartSig !== this.lastHeartSig) {
      this.lastHeartSig = heartSig;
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
      if (p.holyMantleReady) {
        icons.push(svgIcon('shield', 16, '#ffd83d'));
      }
      this.heartsEl.innerHTML = icons.join('');
    }

    this.coinsEl.textContent = String(p.coins);
    this.bombsEl.textContent = String(p.bombs);
    this.keysEl.textContent = String(p.keys);
    this.scorePill.textContent = `${game.score} PKT`;

    // Strict Single-Row Sub-HUD: DMG/FEUER/SPD + Tappable Mutator Pill + µg Trip-Dosis + High-Contrast Hype Meter
    // (GLÜCK lives in Pause stats so #sub-hud stays strictly 1 row at 390px!)
    const showStats = game.meta.settings.showLiveStats;
    if (this.visible) {
      this.subHud.classList.remove('hidden');
    }
    this.liveStatsBar.classList.toggle('hidden', !showStats);
    if (showStats) {
      const dmg = game.effectiveDamage().toFixed(1);
      const fr = game.effectiveFireRate().toFixed(1);
      const spd = Math.round(game.effectiveMoveSpeed());
      const dmgBoosted =
        p.flaskBuffTimer > 0 ||
        p.roomDamageBoost > 0 ||
        p.blinkBuffTimer > 0 ||
        hasParryBuff ||
        tripRush ||
        isOver ||
        isSpaceTrip;
      const fireBoosted = p.flaskBuffTimer > 0 || p.blinkBuffTimer > 0 || tripRush || isOver || isSpaceTrip;
      const sig = `${dmg}|${fr}|${spd}|${dmgBoosted ? 1 : 0}|${fireBoosted ? 1 : 0}|${p.transformations.length}`;
      if (sig !== this.lastStatsSig) {
        this.lastStatsSig = sig;
        const mutHtml =
          p.transformations.length > 0
            ? `<span class="ls-stat boost">M<b>${p.transformations.length}</b></span>`
            : '';
        this.liveStatsBar.innerHTML = `
          <span class="ls-stat ${dmgBoosted ? 'boost' : ''}">DMG <b>${dmg}</b></span>
          <span class="ls-stat ${fireBoosted ? 'boost' : ''}">FEUER <b>${fr}</b></span>
          <span class="ls-stat">SPD <b>${spd}</b></span>
          ${mutHtml}
        `;
      }
    }

    // Floating Arena KOMBO Pill (top-right inside #arena-frame, hidden when comboCount < 3)
    const combo = game.comboCount;
    if (combo !== this.lastComboCount) {
      this.lastComboCount = combo;
      if (combo >= 3) {
        this.comboPill.innerHTML = `KOMBO <b>×${combo}</b>`;
        this.comboPill.classList.toggle('hot', combo >= 8);
        this.comboPill.classList.remove('hidden', 'pop');
        void this.comboPill.offsetWidth;
        this.comboPill.classList.add('pop');
      } else {
        this.comboPill.classList.add('hidden');
        this.comboPill.classList.remove('hot', 'pop');
      }
    }

    // Active Space-Chaos Room Mutator Button (#mutator-pill — tappable for full Mutator toast!)
    const mut = game.room.mutator ?? null;
    this.activeMutator = mut;
    const mutKey = mut ?? '';
    if (mutKey !== this.lastMutatorKey) {
      this.lastMutatorKey = mutKey;
      if (mut && MUTATOR_INFO[mut]) {
        const info = MUTATOR_INFO[mut];
        this.mutatorPill.textContent = info.shortTag;
        this.mutatorPill.style.borderColor = info.color;
        this.mutatorPill.style.color = info.color;
        this.mutatorPill.style.boxShadow = `0 0 8px ${info.color}66`;
        this.mutatorPill.title = `${info.name}: ${info.desc}`;
        this.mutatorPill.setAttribute('aria-label', `${info.name}: ${info.desc}`);
        this.mutatorPill.classList.remove('hidden');
      } else {
        this.mutatorPill.classList.add('hidden');
      }
    }

    // Live µg-Trip-Dosis Badge inside Single-Row #sub-hud (0µg → 150µg → 650µg → 1000µg+)
    const rawDose = Math.max(0, Math.round(p.tripDoseUg ?? 0));
    const doseText = rawDose >= 1000 ? `${rawDose}µg+` : `${rawDose}µg`;
    const doseTier =
      rawDose >= 1000 ? 'dose-max' : rawDose >= 600 ? 'dose-high' : rawDose > 0 ? 'dose-active' : 'dose-idle';
    const doseSig = `${doseText}|${doseTier}|${tripRush ? 1 : 0}`;
    if (doseSig !== this.lastDoseSig) {
      this.lastDoseSig = doseSig;
      this.dosePill.textContent = doseText;
      this.dosePill.className = `dose-pill ${doseTier}${tripRush ? ' dose-rush' : ''}`;
    }

    // ADHS-Overdrive & Tier-2 SPACE-TRIP 9000! Hype Bar with crisp SVGs + drain flash feedback
    const hypePct = isSpaceTrip ? 100 : Math.max(0, Math.min(100, p.hypeMeter));
    const hypeDrainFlash = g5.hypeDrainFlashTimer ?? 0;
    this.hypePill.classList.toggle('space-trip', isSpaceTrip);
    this.hypePill.classList.toggle('overdrive', isOver && !isSpaceTrip);
    this.hypePill.classList.toggle('hype-drain', hypeDrainFlash > 0);
    const hypeRounded = Math.round(hypePct);
    const hypeLabelKey = isSpaceTrip ? 'space' : isOver ? 'over' : `adhs:${hypeRounded}`;
    if (hypeLabelKey !== this.lastHypeLabelKey) {
      this.lastHypeLabelKey = hypeLabelKey;
      if (isSpaceTrip) {
        this.hypeLabel.innerHTML = `${SPACE_TRIP_ICO_SVG}<span>SPACE-TRIP!</span>`;
      } else if (isOver) {
        this.hypeLabel.innerHTML = `${OVERDRIVE_ICO_SVG}<span>OVERDRIVE!</span>`;
      } else {
        this.hypeLabel.textContent = `ADHS ${hypeRounded}%`;
      }
    }
    this.hypeFill.style.width = `${hypePct}%`;

    if (game.rival) {
      const beaten = game.score >= game.rival.rivalScore;
      this.rivalBar.classList.remove('hidden');
      this.rivalBar.classList.toggle('beaten', beaten);
      this.rivalBar.textContent = beaten
        ? `${game.rival.rivalName} GESCHLAGEN!`
        : `ZIEL ${game.rival.rivalName}: ${game.rival.rivalScore}`;
    } else {
      this.rivalBar.classList.add('hidden');
    }

    // Boss Intro visibility
    if (game.bossIntroTimer <= 0 && !this.bossIntro.classList.contains('hidden')) {
      this.bossIntro.classList.add('hidden');
    }

    // Elden-Ring Style Boss HP Bar with stable bossTotalMaxHp, Boss Epithet & 33%/66% Phase Dividers
    const bosses = game.room.enemies.filter((e) => ENEMY_DEFS[e.kind].isBoss);
    if (bosses.length > 0 && game.bossIntroTimer <= 0) {
      const totalHp = bosses.reduce((s, b) => s + Math.max(0, b.hp), 0);
      const totalMax = Math.max(
        game.room.bossTotalMaxHp ?? 0,
        bosses.reduce((s, b) => s + b.maxHp, 0),
        1
      );
      const pct = Math.max(0, Math.min(100, (totalHp / totalMax) * 100));
      const lead = bosses[0];
      const leadDef = ENEMY_DEFS[lead.kind];
      const isAndre = lead.kind === 'boss_andre';
      const isArmin = lead.kind === 'boss_armin';
      this.bossBar.classList.remove('hidden');
      this.bossBar.classList.toggle('andre-boss', isAndre);
      this.bossBar.classList.toggle('armin-boss', isArmin);
      this.bossName.textContent = game.room.bossName ?? leadDef.name;
      const epithet = leadDef.title?.trim() ?? '';
      this.bossTitle.textContent = epithet;
      this.bossTitle.classList.toggle('hidden', !epithet);
      this.bossPhase.textContent = bosses.length > 1 ? 'GETEILT!' : `PHASE ${lead.phase}`;
      this.bossFill.style.width = `${pct}%`;
      this.bossLag.style.width = `${pct}%`;
    } else {
      if (!this.bossBar.classList.contains('hidden')) {
        this.bossBar.classList.add('hidden');
        this.bossBar.classList.remove('andre-boss', 'armin-boss');
        this.bossTitle.classList.add('hidden');
        this.bossFill.style.width = '100%';
        this.bossLag.style.width = '100%';
      }
    }

    // Cinematic Elden-Ring Death / Boss-Kill Banner Overlay (#elden-banner)
    const bannerTimer = g5.eldenBannerTimer ?? 0;
    if (bannerTimer > 0) {
      const kind = g5.eldenBannerKind ?? 'death';
      const fallbackText =
        kind === 'andre_win'
          ? 'PEPTID-GOTT ANDRE GESTÜRZT'
          : kind === 'boss_win'
            ? 'GROSSER GEGNER ERLEGT'
            : 'DU BIST VERGLITCHT';
      const fallbackSub = kind === 'andre_win' ? '[ZENSIERT] ENTMACHTET' : '';
      const text = g5.eldenBannerText?.trim() || fallbackText;
      const sub = g5.eldenBannerSub?.trim() || fallbackSub;
      const sig = `${kind}|${text}|${sub}`;
      if (sig !== this.lastEldenBannerSig || this.eldenBanner.classList.contains('hidden')) {
        this.lastEldenBannerSig = sig;
        this.eldenBanner.className = `elden-banner kind-${kind}`;
        this.eldenBannerText.textContent = text;
        this.eldenBannerSub.textContent = sub;
        this.eldenBannerSub.classList.toggle('hidden', !sub);
        this.eldenBanner.setAttribute('aria-hidden', 'false');
      }
      const fadeAlpha = bannerTimer < 0.45 ? Math.max(0, bannerTimer / 0.45) : 1;
      this.eldenBanner.style.opacity = fadeAlpha < 1 ? fadeAlpha.toFixed(2) : '';
    } else if (!this.eldenBanner.classList.contains('hidden')) {
      this.eldenBanner.classList.add('hidden');
      this.eldenBanner.style.opacity = '';
      this.eldenBanner.setAttribute('aria-hidden', 'true');
      this.lastEldenBannerSig = '';
    }

    this.drawMinimap(game, this.miniCanvas, false);
    if (this.fullmapOpen) {
      this.fullTitle.textContent = `${game.floor.code}${loopTag} · ${game.floor.name}`;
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

    const isAdjacentToVisited = (r: RoomData): boolean => {
      for (const d of Object.values(r.doors)) {
        if (!d) continue;
        const nb = game.floor.rooms[d.targetKey];
        if (nb?.visited) {
          if (r.type === 'secret' && !r.visited && !r.mapped && !game.player.synergy.xray) {
            const backDoor = nb.doors[d.dir === 'N' ? 'S' : d.dir === 'S' ? 'N' : d.dir === 'W' ? 'E' : 'W'];
            if (backDoor?.hidden) continue;
          }
          return true;
        }
      }
      return false;
    };

    const visibleRooms = rooms.filter(
      (r) => r.visited || r.mapped || isAdjacentToVisited(r) || (r.type === 'secret' && game.player.synergy.xray)
    );
    const visibleSet = new Set(visibleRooms.map((r) => r.key));

    let cellW = full ? 30 : 13;
    let cellH = full ? 24 : 10;
    let gap = full ? 6 : 2;
    let centerGx = cur.gx;
    let centerGy = cur.gy;

    // Dynamic bounding-box centering & scaling for Fullmap (Pact/Allianz rooms at |gx|=4 never clip!)
    if (full && visibleRooms.length > 0) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const r of visibleRooms) {
        if (r.gx < minX) minX = r.gx;
        if (r.gx > maxX) maxX = r.gx;
        if (r.gy < minY) minY = r.gy;
        if (r.gy > maxY) maxY = r.gy;
      }
      centerGx = (minX + maxX) * 0.5;
      centerGy = (minY + maxY) * 0.5;
      const spanX = Math.max(1, maxX - minX + 1);
      const spanY = Math.max(1, maxY - minY + 1);
      const fitW = Math.floor((w - 22) / spanX) - 6;
      const fitH = Math.floor((h - 22) / spanY) - 6;
      cellW = Math.max(16, Math.min(30, fitW));
      cellH = Math.max(14, Math.min(24, fitH));
      gap = Math.max(4, Math.min(6, Math.round(cellW * 0.2)));
    }

    const stepX = cellW + gap;
    const stepY = cellH + gap;

    const roomCenter = (r: RoomData) => ({
      cx: Math.round(w * 0.5 + (r.gx - centerGx) * stepX),
      cy: Math.round(h * 0.5 + (r.gy - centerGy) * stepY),
    });

    // Connector lines between adjacent visible rooms
    ctx.strokeStyle = '#334850';
    ctx.lineWidth = full ? 2.5 : 1.5;
    for (const r of visibleRooms) {
      const a = roomCenter(r);
      for (const d of Object.values(r.doors)) {
        if (!d || (d.hidden && !r.visited && !r.mapped && !game.player.synergy.xray)) continue;
        if (!visibleSet.has(d.targetKey)) continue;
        const nb = game.floor.rooms[d.targetKey];
        if (!nb || nb.key <= r.key) continue;
        const b = roomCenter(nb);
        ctx.beginPath();
        ctx.moveTo(a.cx, a.cy);
        ctx.lineTo(b.cx, b.cy);
        ctx.stroke();
      }
    }

    // Room tiles
    for (const r of visibleRooms) {
      const { cx, cy } = roomCenter(r);
      const x = Math.round(cx - cellW * 0.5);
      const y = Math.round(cy - cellH * 0.5);
      if (x + cellW < 0 || x > w || y + cellH < 0 || y > h) continue;

      const isCur = r.key === cur.key;
      let fill = r.visited ? '#475e67' : '#253238';
      if (r.type === 'treasure') fill = '#f4cc3e';
      else if (r.type === 'shop') fill = '#3ad7f2';
      else if (r.type === 'arcade') fill = '#d49e2a';
      else if (r.type === 'boss') fill = '#ef3f51';
      else if (r.type === 'glitch') fill = '#ff7e29';
      else if (r.type === 'secret') fill = '#9eb5bd';
      else if (r.type === 'pact') fill = '#b8225c';
      else if (r.type === 'allianz') fill = '#fff199';
      else if (r.type === 'mutation_lab') fill = '#b85cff';
      else if (r.type === 'warp_arena') fill = '#ff47d1';
      else if (r.type === 'flea_market') fill = '#ff8a29';
      if (isCur) fill = '#46e83a';

      ctx.save();
      if (!r.visited && !isCur) ctx.globalAlpha = 0.68;
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, cellW, cellH);
      ctx.strokeStyle = isCur ? '#ffffff' : '#0c1012';
      ctx.lineWidth = isCur ? 1.8 : 1.1;
      ctx.strokeRect(x, y, cellW, cellH);
      ctx.restore();

      const sym = SPECIAL_ROOM_GLYPHS[r.type];
      if (sym) {
        const glyphColor =
          !isCur && (r.type === 'boss' || r.type === 'pact' || r.type === 'mutation_lab' || r.type === 'warp_arena')
            ? '#ffffff'
            : '#0c1012';
        ctx.save();
        if (!r.visited && !isCur) ctx.globalAlpha = 0.92;
        ctx.fillStyle = glyphColor;
        const fontSize = full ? Math.max(10, Math.floor(cellH * 0.6)) : 8;
        ctx.font = `700 ${fontSize}px "Chakra Petch", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sym, cx, cy + 0.5);
        ctx.restore();
      } else if (isCur) {
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx, cy, full ? Math.max(2.6, cellH * 0.16) : 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
}
