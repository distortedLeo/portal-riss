import { CHARACTERS, CHARACTER_KIT_TEASERS, CHARACTER_ORDER } from '../content/characters';
import { DEATH_QUOTES, TITLE_QUOTES, VICTORY_QUOTES, pickRandom } from '../content/dialogue';
import { ENEMY_DEFS } from '../content/enemies';
import {
  ACHIEVEMENTS,
  ACTIVE_BY_ID,
  ACTIVE_ITEMS,
  CHIPS,
  PASSIVE_BY_ID,
  PASSIVE_ITEMS,
  TRANSFORMATIONS,
  TRINKETS,
  TRINKET_BY_ID,
  formatPassiveStatDeltas,
} from '../content/items';
import type { GameEngine, RunEndSummary } from '../engine/game';
import { getDailyDateKey, getDailySeedText, randomSeedText } from '../engine/rng';
import { escapeHtml, getCharUnlockProgress, loadRunSnapshot, saveMeta } from '../engine/storage';
import type {
  CharacterId,
  DifficultyMode,
  EnemyKind,
  GameSettings,
  MetaSaveData,
  PassiveItemDef,
  RivalChallenge,
  TransformationId,
} from '../engine/types';
import { characterPortraitSvg, enemyPortraitSvg, svgIcon } from './icons';

export interface MenuCallbacks {
  onStartRun: (
    charId: CharacterId,
    seed: string,
    isDaily: boolean,
    difficulty: DifficultyMode,
    rival?: RivalChallenge | null
  ) => void;
  onResumeSavedRun: () => void;
  onResumePaused: () => void;
  onQuickRestart: () => void;
  onAbandonRun: () => void;
  onContinueEndless: () => void;
  onSettingsChanged: (settings: GameSettings) => void;
  onResetTutorial: () => void;
  onResetSave: () => MetaSaveData;
  onUiClick: () => void;
}

const HERO_PORTAL_SVG = `
  <svg class="hero-portal-svg" viewBox="0 0 512 512" role="img" aria-label="Portal-Riss Logo">
    <rect width="512" height="512" rx="96" fill="#182124"/>
    <rect x="18" y="18" width="476" height="476" rx="80" fill="#212d31" stroke="#0c1012" stroke-width="16"/>
    <ellipse cx="256" cy="256" rx="192" ry="204" fill="#1e9c27" stroke="#0c1012" stroke-width="18"/>
    <ellipse cx="252" cy="252" rx="164" ry="174" fill="#46e83a" stroke="#0c1012" stroke-width="12"/>
    <path d="M126 218 C154 114, 336 102, 376 198 C406 270, 356 382, 244 390 C166 396, 118 338, 134 268 C148 206, 232 162, 294 196 C342 222, 326 302, 266 312 C220 320, 192 278, 214 244" fill="none" stroke="#b8ff45" stroke-width="24" stroke-linecap="round"/>
    <ellipse cx="256" cy="256" rx="74" ry="78" fill="#d9ff78"/>
    <circle cx="94" cy="146" r="18" fill="#46e83a" stroke="#0c1012" stroke-width="10"/>
    <circle cx="422" cy="346" r="22" fill="#46e83a" stroke="#0c1012" stroke-width="10"/>
    <circle cx="396" cy="116" r="14" fill="#b8ff45" stroke="#0c1012" stroke-width="8"/>
    <circle cx="222" cy="248" r="34" fill="#ffffff" stroke="#0c1012" stroke-width="11"/>
    <circle cx="290" cy="248" r="34" fill="#ffffff" stroke="#0c1012" stroke-width="11"/>
    <path d="M214 240 L230 256 M230 240 L214 256 M222 236 L222 260 M210 248 L234 248" stroke="#0c1012" stroke-width="6" stroke-linecap="round"/>
    <path d="M282 240 L298 256 M298 240 L282 256 M290 236 L290 260 M278 248 L302 248" stroke="#0c1012" stroke-width="6" stroke-linecap="round"/>
    <path d="M180 202 Q256 226 332 200" fill="none" stroke="#85d7e8" stroke-width="18" stroke-linecap="round"/>
    <path d="M180 202 Q256 226 332 200" fill="none" stroke="#0c1012" stroke-width="5" stroke-linecap="round"/>
    <path d="M232 308 Q256 300 280 310" fill="none" stroke="#0c1012" stroke-width="10" stroke-linecap="round"/>
    <path d="M266 309 C264 334, 282 346, 282 324 C282 315, 274 310, 266 309 Z" fill="#8dff3d" stroke="#0c1012" stroke-width="7"/>
  </svg>
`;

const ANDRE_NON_SPOILER_TEASER =
  'Herrscher über Dimension ANDRE-01. Besiege ihn in seiner Zitadelle, um sein volles Dossier freizuschalten!';

function dailyCountdownText(): string {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diffMin = Math.max(1, Math.floor((midnight.getTime() - now.getTime()) / 60000));
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function findEnemyKindByName(name?: string): EnemyKind | null {
  if (!name) return null;
  for (const def of Object.values(ENEMY_DEFS)) {
    if (def.name === name) return def.kind;
  }
  return null;
}

function countTransformationTags(passiveIds: string[]): Record<TransformationId, number> {
  const counts: Record<TransformationId, number> = { cronenberg: 0, swarm: 0, cyborg: 0, cosmic: 0 };
  for (const id of passiveIds) {
    const def = PASSIVE_BY_ID[id];
    if (!def?.tags) continue;
    for (const t of def.tags) counts[t]++;
  }
  return counts;
}

function renderTransformationBadgesHtml(
  tags?: TransformationId[],
  ownedCounts?: Record<TransformationId, number>,
  compact = false
): string {
  if (!tags || tags.length === 0) return '';
  return tags
    .map((tid) => {
      const info = TRANSFORMATIONS[tid];
      const count = ownedCounts ? ownedCounts[tid] : null;
      const countLabel = count !== null ? ` (${count >= 3 ? '3/3 ★' : `${count}/3`})` : '';
      const pad = compact ? '1px 5px' : '2px 7px';
      const fontSize = compact ? '8.5px' : '10px';
      return `<span style="display:inline-flex;align-items:center;padding:${pad};border-radius:5px;background:#10181b;border:1.5px solid ${info.color};color:${info.color};font-family:var(--font-mono);font-size:${fontSize};font-weight:700;letter-spacing:0.03em;white-space:nowrap;">SET: ${info.shortLabel}${countLabel}</span>`;
    })
    .join('');
}

function renderStatBoniHtml(passive: PassiveItemDef, compact = false): string {
  const deltas = formatPassiveStatDeltas(passive.stats);
  if (deltas.length === 0) return '';
  const pad = compact ? '1px 5px' : '2px 7px';
  const fontSize = compact ? '9px' : '10.5px';
  const pills = deltas
    .map((d) => {
      const isNeg = d.startsWith('-');
      const color = isNeg ? '#ff8b96' : '#b7ff4a';
      const border = isNeg ? '#7a2c35' : '#2f5e35';
      return `<span style="display:inline-flex;align-items:center;padding:${pad};border-radius:5px;background:#101a17;border:1.5px solid ${border};color:${color};font-family:var(--font-mono);font-size:${fontSize};font-weight:700;white-space:nowrap;">${escapeHtml(d)}</span>`;
    })
    .join('');
  if (compact) {
    return `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px;">${pills}</div>`;
  }
  return `
    <div style="display:flex;flex-direction:column;gap:4px;padding:7px 9px;border-radius:10px;background:#131b1e;border:2px solid #0c1012;">
      <div class="stat-label" style="color:#b7ff4a;">STAT-BONI</div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;">${pills}</div>
    </div>
  `;
}

const MINI_HEART_SVG =
  '<svg class="mini-stat-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14S2.5 10.6 1.5 7.2C.6 4.4 2.5 2.3 4.8 2.3c1.4 0 2.5.8 3.2 1.8.7-1 1.8-1.8 3.2-1.8 2.3 0 4.2 2.1 3.3 4.9C13.5 10.6 8 14 8 14z" fill="#ef3f51" stroke="#0c1012" stroke-width="1.4" stroke-linejoin="round"/></svg>';
const MINI_SHIELD_SVG =
  '<svg class="mini-stat-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8l5.5 2.2v4.3c0 3.4-2.3 5.5-5.5 6.5C4.8 13.8 2.5 11.7 2.5 8.3V4z" fill="#3ad7f2" stroke="#0c1012" stroke-width="1.4" stroke-linejoin="round"/></svg>';

function fmtHalfHearts(v: number): string {
  return v === 0.5 ? '½' : String(v).replace('.5', '½');
}

function formatKitTeaserHtml(raw: string): string {
  return escapeHtml(raw).replace(/❤/g, MINI_HEART_SVG).replace(/🛡/g, MINI_SHIELD_SVG);
}

function renderCursedBadgeHtml(compact = false, teaser = false): string {
  return `<span class="risiko-tag ${compact ? 'compact' : ''} ${teaser ? 'teaser' : ''}">⚠ RISIKO</span>`;
}

function renderDoseBadgeHtml(doseUg?: number, compact = false): string {
  if (!doseUg || doseUg <= 0) return '';
  return `<span class="substance-dose-tag ${compact ? 'compact' : ''}">+${Math.round(doseUg)}µg</span>`;
}

function renderCursedTradeoffHtml(passive: PassiveItemDef, compact = false): string {
  if (!passive.cursedTradeoff && !passive.proText && !passive.conText) return '';
  const proRaw = passive.proText?.trim() ?? '';
  const conRaw = passive.conText?.trim() ?? '';
  if (!proRaw && !conRaw) return '';
  return `
    <div class="cursed-tradeoff-box ${compact ? 'compact' : ''}">
      ${compact ? '' : '<div class="stat-label cursed-tradeoff-head">⚠ RISIKO-DEAL · 2× ÜBERLEGEN!</div>'}
      ${proRaw ? `<div class="tradeoff-row tradeoff-pro"><span class="tradeoff-pill pro">+ PRO</span><span>${escapeHtml(proRaw)}</span></div>` : ''}
      ${conRaw ? `<div class="tradeoff-row tradeoff-con"><span class="tradeoff-pill con">- CONTRA</span><span>${escapeHtml(conRaw)}</span></div>` : ''}
    </div>
  `;
}

function getAchievementProgressText(achId: string, meta: MetaSaveData): string {
  switch (achId) {
    case 'ach_kills_50':
      return `${Math.min(50, meta.totalKills)}/50`;
    case 'ach_secrets_3':
      return `${Math.min(3, meta.secretsBombed)}/3`;
    case 'ach_first_clear':
    case 'ach_dim2':
      return `Dim ${Math.min(2, meta.bestFloorReached)}/2`;
    case 'ach_win':
      return `${Math.min(1, meta.totalWins)}/1`;
    case 'ach_loop':
      return `${Math.min(1, meta.bestLoopReached)}/1`;
    case 'ach_synergy_6': {
      const bestItems = meta.runHistory.reduce((max, r) => Math.max(max, r.passiveIds.length), 0);
      return `${Math.min(6, bestItems)}/6`;
    }
    case 'ach_chaos_win': {
      const chaosWins = meta.runHistory.filter((r) => r.won && r.difficulty === 'chaos').length;
      return `${Math.min(1, chaosWins)}/1`;
    }
    case 'ach_flawless_boss':
    case 'ach_transform':
    case 'ach_counter_blink':
    default:
      return '0/1';
  }
}

function getLiveActivePassiveIds(): string[] | undefined {
  const handle = (window as unknown as { __PORTAL_RISS__?: { game?: GameEngine } }).__PORTAL_RISS__;
  if (handle?.game?.running && handle.game.player) {
    return handle.game.player.passiveIds;
  }
  return undefined;
}

export class MenuController {
  private layer = document.getElementById('menu-layer')!;
  private cb: MenuCallbacks;
  private selectedChar: CharacterId = 'vex';
  private previewChar: CharacterId = 'vex';
  private selectedDiff: DifficultyMode = 'normal';
  private customSeed = randomSeedText();
  private compTab: 'items' | 'chips' | 'enemies' | 'achievements' = 'items';
  private returnToPause = false;
  private titleRaf: number | null = null;
  private pauseSelectedItemId: string | null = null;
  private resetConfirmArmed = false;

  constructor(cb: MenuCallbacks) {
    this.cb = cb;
  }

  hide(): void {
    this.stopTitleBgAnim();
    this.layer.classList.add('hidden');
    this.layer.classList.remove('modal-dim');
    this.layer.innerHTML = '';
  }

  private stopTitleBgAnim(): void {
    if (this.titleRaf !== null) {
      cancelAnimationFrame(this.titleRaf);
      this.titleRaf = null;
    }
  }

  private startTitleBgAnim(psychedelicMax = true): void {
    this.stopTitleBgAnim();
    const canvas = document.getElementById('title-bg-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sparks = Array.from({ length: 34 }, (_, i) => ({
      x: (i * 47 + 19) % 420,
      y: (i * 83 + 31) % 860,
      r: 2.3 + (i % 4) * 1.35,
      vy: 15 + (i % 5) * 7,
      phase: i * 0.65,
      star: i % 2 === 0,
      col:
        i % 5 === 0
          ? '#ff47d1'
          : i % 5 === 1
            ? '#b7ff4a'
            : i % 5 === 2
              ? '#3ad7f2'
              : i % 5 === 3
                ? '#ffe03d'
                : '#b85cff',
    }));

    const pills = [
      { xFrac: 0.12, yFrac: 0.19, scale: 0.96, vy: 12, rotBase: -0.55, phase: 0.3, topCol: '#ff2ea8', botCol: '#46e83a' },
      { xFrac: 0.88, yFrac: 0.27, scale: 0.9, vy: 10.5, rotBase: 0.62, phase: 1.7, topCol: '#3ad7f2', botCol: '#ffe03d' },
      { xFrac: 0.08, yFrac: 0.61, scale: 0.86, vy: 11.5, rotBase: 0.44, phase: 2.9, topCol: '#b85cff', botCol: '#7cff47' },
      { xFrac: 0.91, yFrac: 0.72, scale: 1.0, vy: 12.5, rotBase: -0.48, phase: 4.2, topCol: '#ff2e63', botCol: '#3ad7f2' },
      { xFrac: 0.2, yFrac: 0.89, scale: 0.82, vy: 13, rotBase: 0.32, phase: 5.4, topCol: '#ffe03d', botCol: '#ff47d1' },
    ];

    const eyeballs = [
      { xFrac: 0.14, yFrac: 0.38, r: 12.5, vy: 8.5, phase: 0.8, irisCol: '#ff2ea8' },
      { xFrac: 0.86, yFrac: 0.48, r: 13.5, vy: 9.2, phase: 2.4, irisCol: '#3ad7f2' },
      { xFrac: 0.13, yFrac: 0.78, r: 11.5, vy: 9.8, phase: 4.1, irisCol: '#b7ff4a' },
      { xFrac: 0.84, yFrac: 0.14, r: 11, vy: 7.8, phase: 5.2, irisCol: '#ffe03d' },
    ];

    const portalRings = [
      { xFrac: 0.15, yFrac: 0.13, rx: 19, ry: 11, vy: 8, tilt: -0.35, phase: 0.2, col: '#46e83a' },
      { xFrac: 0.87, yFrac: 0.34, rx: 18, ry: 10.5, vy: 9, tilt: 0.42, phase: 1.5, col: '#ff47d1' },
      { xFrac: 0.09, yFrac: 0.51, rx: 21, ry: 12, vy: 7.5, tilt: 0.28, phase: 2.7, col: '#3ad7f2' },
      { xFrac: 0.91, yFrac: 0.84, rx: 20, ry: 11.5, vy: 9.5, tilt: -0.32, phase: 4.4, col: '#b85cff' },
    ];

    const drawCartoonStar = (x: number, y: number, r: number, rot: number, col: string, alpha: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = col;
      ctx.strokeStyle = '#0c1012';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? r * 1.48 : r * 0.46;
        const sx = Math.cos(ang) * rad;
        const sy = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const drawFloatingPill = (
      x: number,
      y: number,
      scale: number,
      rot: number,
      topCol: string,
      botCol: string,
      t: number,
      phase: number
    ) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale, scale);

      // Subtle neon halo
      ctx.globalAlpha = 0.16 + Math.sin(t * 3 + phase) * 0.05;
      ctx.fillStyle = topCol;
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.48;
      ctx.strokeStyle = '#0c1012';
      ctx.lineWidth = 2.4;

      // Top half capsule
      ctx.fillStyle = topCol;
      ctx.beginPath();
      ctx.arc(0, -7, 7.2, Math.PI, 0);
      ctx.lineTo(7.2, 0);
      ctx.lineTo(-7.2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bottom half capsule
      ctx.fillStyle = botCol;
      ctx.beginPath();
      ctx.moveTo(-7.2, 0);
      ctx.lineTo(7.2, 0);
      ctx.lineTo(7.2, 7);
      ctx.arc(0, 7, 7.2, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Specular shine highlight
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-3.4, -8.5);
      ctx.lineTo(-3.4, -3);
      ctx.stroke();

      ctx.restore();
    };

    const drawFloatingEyeball = (x: number, y: number, r: number, irisCol: string, t: number, phase: number) => {
      ctx.save();
      ctx.translate(x, y);
      const bobRot = Math.sin(t * 1.5 + phase) * 0.22;
      ctx.rotate(bobRot);

      // Trailing optic nerves
      ctx.globalAlpha = 0.36;
      ctx.strokeStyle = '#ff5299';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      for (let n = -1; n <= 1; n++) {
        ctx.beginPath();
        ctx.moveTo(n * 3.8, r * 0.78);
        ctx.quadraticCurveTo(
          n * 5.2 + Math.sin(t * 4 + phase + n) * 2.5,
          r * 1.35,
          n * 4.2,
          r * 1.9
        );
        ctx.stroke();
      }

      // Eyeball sclera
      ctx.globalAlpha = 0.44;
      ctx.fillStyle = '#fffaf0';
      ctx.strokeStyle = '#0c1012';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Psychedelic concentric iris
      const lookX = Math.cos(t * 1.6 + phase) * 2.4;
      const lookY = Math.sin(t * 1.3 + phase) * 2.1;
      ctx.fillStyle = irisCol;
      ctx.beginPath();
      ctx.arc(lookX, lookY, r * 0.56, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffe03d';
      ctx.beginPath();
      ctx.arc(lookX, lookY, r * 0.34, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0c1012';
      ctx.beginPath();
      ctx.arc(lookX, lookY, r * 0.17, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(lookX - r * 0.16, lookY - r * 0.16, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawPortalRing = (x: number, y: number, rx: number, ry: number, tilt: number, col: string, t: number, phase: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt + Math.sin(t * 1.4 + phase) * 0.16);
      const pulse = 1 + Math.sin(t * 2.8 + phase) * 0.08;
      ctx.scale(pulse, pulse);

      ctx.globalAlpha = 0.17;
      ctx.strokeStyle = col;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.38;
      ctx.strokeStyle = '#0c1012';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = col;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      const a0 = t * 2.4 + phase;
      ctx.strokeStyle = '#d9ff78';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.62, ry * 0.62, 0, a0, a0 + Math.PI * 1.15);
      ctx.stroke();
      ctx.restore();
    };

    let last = performance.now();
    const tick = (now: number) => {
      if (!document.body.contains(canvas)) {
        this.titleRaf = null;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const speedMul = psychedelicMax ? 1 : 0.45;
      const t = now * 0.001 * speedMul;
      const hueBase = (now * (psychedelicMax ? 0.045 : 0.015)) % 360;

      const w = Math.max(240, Math.floor(canvas.clientWidth));
      const h = Math.max(320, Math.floor(canvas.clientHeight));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      ctx.clearRect(0, 0, w, h);

      // Anchor psychedelic fractal/mandala vortex cleanly behind the title portal emblem
      let cx = w * 0.5;
      let cy = Math.min(185, h * 0.22);
      const emblemEl = document.querySelector('.hero-portal-wrap');
      if (emblemEl) {
        const er = emblemEl.getBoundingClientRect();
        const cr = canvas.getBoundingClientRect();
        if (er.width > 0 && cr.width > 0) {
          cx = er.left - cr.left + er.width * 0.5;
          cy = er.top - cr.top + er.height * 0.5;
        }
      }

      ctx.save();
      ctx.translate(cx, cy);

      // 1. Rotating neon psychedelic fractal / mandala petals & sacred star rings
      const maxR = Math.min(Math.max(w * 0.62, 230), 300);
      const petalLayers = psychedelicMax ? 3 : 2;
      for (let layer = 0; layer < petalLayers; layer++) {
        const petals = layer === 0 ? 12 : layer === 1 ? 8 : 16;
        const innerR = 46 + layer * 34;
        const outerR = innerR + 42 + layer * 22 + Math.sin(t * 2.2 + layer) * 8;
        const dir = layer % 2 === 0 ? 1 : -1;
        const rot = t * (0.28 + layer * 0.14) * dir;
        const hue = (hueBase + layer * 95) % 360;

        ctx.save();
        ctx.rotate(rot);
        ctx.strokeStyle = `hsla(${hue}, 95%, 64%, ${psychedelicMax ? 0.22 : 0.13})`;
        ctx.lineWidth = layer === 0 ? 2.4 : 1.7;
        for (let p = 0; p < petals; p++) {
          const a = (p / petals) * Math.PI * 2;
          const aMid = a + Math.PI / petals;
          const x1 = Math.cos(a) * innerR;
          const y1 = Math.sin(a) * innerR;
          const xm = Math.cos(aMid) * outerR;
          const ym = Math.sin(aMid) * outerR;
          const x2 = Math.cos(a + (Math.PI * 2) / petals) * innerR;
          const y2 = Math.sin(a + (Math.PI * 2) / petals) * innerR;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(xm, ym, x2, y2);
          ctx.stroke();

          // Sacred fractal node dot on petal tip
          if (layer < 2) {
            ctx.fillStyle = `hsla(${(hue + p * 22) % 360}, 95%, 68%, ${psychedelicMax ? 0.28 : 0.16})`;
            ctx.beginPath();
            ctx.arc(xm * 0.92, ym * 0.92, 2.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 2. Swirling psychedelic rainbow fractal spiral arms radiating from emblem vortex
      const arms = 6;
      for (let i = 0; i < arms; i++) {
        const baseAngle = t * 0.52 + (i * Math.PI * 2) / arms;
        const armHue = (hueBase + i * 60) % 360;
        ctx.beginPath();
        const steps = 18;
        for (let s = 0; s <= steps; s++) {
          const frac = s / steps;
          const r = 48 + frac * maxR;
          const ang = baseAngle + frac * 2.55 + Math.sin(t * 2.6 + frac * 5 + i) * 0.16;
          const px = Math.cos(ang) * r;
          const py = Math.sin(ang) * r * 0.94;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = `hsla(${armHue}, 95%, 60%, ${psychedelicMax ? 0.14 : 0.08})`;
        ctx.lineWidth = 8.5;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.strokeStyle = `hsla(${(armHue + 35) % 360}, 100%, 74%, ${psychedelicMax ? 0.25 : 0.15})`;
        ctx.lineWidth = 1.9;
        ctx.stroke();
      }

      // 3. Pulsing sacred geometry ring + glitch-pulse energy aura around the title emblem
      const pulseR = 68 + Math.sin(t * 3.2) * 5;
      for (let ring = 0; ring < 3; ring++) {
        ctx.save();
        ctx.rotate(t * (ring % 2 === 0 ? 0.6 : -0.46) + ring * 1.05);
        const rHue = (hueBase + ring * 110) % 360;
        ctx.strokeStyle = `hsla(${rHue}, 95%, 65%, ${ring === 0 ? 0.28 : 0.19})`;
        ctx.lineWidth = ring === 0 ? 4 : 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, pulseR + ring * 21, 0, Math.PI * 1.25);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, pulseR + ring * 21, Math.PI * 1.48, Math.PI * 1.88);
        ctx.stroke();
        ctx.restore();
      }
      const glitchCycle = (t * 0.9) % 2.2;
      if (psychedelicMax && glitchCycle > 1.94) {
        const gShift = Math.sin(t * 95) * 8;
        ctx.globalAlpha = 0.24;
        ctx.fillStyle = '#3ad7f2';
        ctx.fillRect(-78 + gShift, -26, 156, 2.8);
        ctx.fillStyle = '#ff2e63';
        ctx.fillRect(-72 - gShift, 18, 144, 2.4);
        ctx.fillStyle = '#ffe03d';
        ctx.fillRect(-62 + gShift * 0.6, -4, 124, 2);
      }
      ctx.restore();

      // 4. Drifting glowing portal rings
      for (const pr of portalRings) {
        pr.yFrac -= (pr.vy * dt * speedMul) / Math.max(400, h);
        if (pr.yFrac < -0.06) pr.yFrac = 1.06;
        const px = pr.xFrac * w + Math.sin(t * 1.1 + pr.phase) * 10;
        const py = pr.yFrac * h;
        drawPortalRing(px, py, pr.rx, pr.ry, pr.tilt, pr.col, t, pr.phase);
      }

      // 5. Drifting neon space-pills along margins
      for (const pl of pills) {
        pl.yFrac -= (pl.vy * dt * speedMul) / Math.max(420, h);
        if (pl.yFrac < -0.08) pl.yFrac = 1.08;
        const fx = pl.xFrac * w + Math.sin(t * 1.35 + pl.phase) * 10;
        const fy = pl.yFrac * h;
        const rot = pl.rotBase + Math.sin(t * 1.8 + pl.phase) * 0.26;
        drawFloatingPill(fx, fy, pl.scale, rot, pl.topCol, pl.botCol, t, pl.phase);
      }

      // 6. Drifting psychedelic floating eyeballs
      for (const eb of eyeballs) {
        eb.yFrac -= (eb.vy * dt * speedMul) / Math.max(420, h);
        if (eb.yFrac < -0.08) eb.yFrac = 1.08;
        const ex = eb.xFrac * w + Math.sin(t * 1.15 + eb.phase) * 11;
        const ey = eb.yFrac * h;
        drawFloatingEyeball(ex, ey, eb.r, eb.irisCol, t, eb.phase);
      }

      // 7. Floating neon portal sparks & 4-point cartoon starbursts
      for (const p of sparks) {
        p.y -= p.vy * dt * speedMul;
        if (p.y < -14) p.y = h + 14;
        const px = ((p.x / 420) * w + Math.sin(t * 1.5 + p.phase) * 16 + w) % w;
        const alpha = 0.34 + Math.sin(t * 3.1 + p.phase) * 0.2;
        if (p.star) {
          drawCartoonStar(px, p.y, p.r * 1.25, t * 1.8 + p.phase, p.col, alpha);
        } else {
          ctx.fillStyle = p.col;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(px, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      this.titleRaf = requestAnimationFrame(tick);
    };
    this.titleRaf = requestAnimationFrame(tick);
  }

  private confirmOverwriteIfNeeded(meta: MetaSaveData, actionLabel: string, onConfirm: () => void, onCancel: () => void): void {
    const saved = loadRunSnapshot();
    if (!saved) {
      onConfirm();
      return;
    }
    this.stopTitleBgAnim();
    this.layer.classList.remove('hidden');
    this.layer.classList.add('modal-dim');
    const c = CHARACTERS[saved.player.charId];
    this.layer.innerHTML = `
      <div class="screen-card">
        <div class="screen-header">
          <h2 class="screen-title">RUN ÜBERSCHREIBEN?</h2>
        </div>
        <div class="speech-bubble" style="max-width:100%;">
          Du hast noch einen gespeicherten Run mit <strong>${c.name}</strong> in <strong>${escapeHtml(saved.floor.code)}</strong> (${saved.score} PKT). Wirklich ${escapeHtml(actionLabel)}?
        </div>
        <button id="cfm-yes" class="comic-btn danger" type="button">JA, NEU STARTEN</button>
        <button id="cfm-no" class="comic-btn dark" type="button">ABBRECHEN</button>
      </div>
    `;
    document.getElementById('cfm-yes')?.addEventListener('click', () => {
      this.cb.onUiClick();
      onConfirm();
    });
    document.getElementById('cfm-no')?.addEventListener('click', () => {
      this.cb.onUiClick();
      onCancel();
    });
    void meta;
  }

  showTitle(meta: MetaSaveData): void {
    const saved = loadRunSnapshot();
    const quote = pickRandom(TITLE_QUOTES);
    const today = getDailyDateKey();
    const dailyBest =
      meta.dailyBestDate === today && meta.dailyBestScore > 0
        ? `Best: ${meta.dailyBestScore} PKT`
        : 'Heute offen';
    const streakPart = meta.dailyStreak > 0 ? ` · Serie ${meta.dailyStreak}d` : '';
    const dailySub = `${dailyBest}${streakPart} · Neu in ${dailyCountdownText()}`;

    document.body.classList.toggle('mild-trip', meta.settings.psychedelicMax === false);
    this.layer.classList.remove('hidden', 'modal-dim');
    this.layer.innerHTML = `
      <canvas id="title-bg-canvas" class="title-bg-canvas" aria-hidden="true"></canvas>
      <div class="title-screen">
        <div class="hero-portal-wrap">${HERO_PORTAL_SVG}</div>
        <h1 class="game-logo">PORTAL-RISS</h1>
        <div class="version-pill">v5.5 · ANDRE PEPTID-GOTT-UPDATE · 1000µg</div>
        <p class="game-tagline">WÄCHST MIT DEINEM BUILD · ESKALIERT BIS ELDEN RING</p>
        <div class="speech-bubble">${quote}</div>

        <div class="menu-stack">
          ${
            saved
              ? `<button id="m-resume-save" class="comic-btn primary resume-btn" type="button">
                  <span class="btn-top-line">${svgIcon('portal', 20)}<span>RUN FORTSETZEN</span></span>
                  <span class="resume-pill">${CHARACTERS[saved.player.charId].badge} · ${escapeHtml(saved.floor.code)} · ${saved.score} PKT</span>
                </button>`
              : ''
          }
          <button id="m-new-run" class="comic-btn ${saved ? 'accent' : 'primary'}" type="button">
            ${svgIcon('portal', 20)}<span>NEUER RUN</span>
          </button>
          <button id="m-daily-run" class="comic-btn cyan daily-btn" type="button">
            <span class="btn-top-line">${svgIcon('calendar', 18)}<span>TAGES-RUN</span></span>
            <span class="resume-pill">${dailySub}</span>
          </button>
          <div class="menu-row-3">
            <button id="m-compendium" class="comic-btn dark" style="font-size:10.5px;gap:4px;padding:10px 5px;white-space:nowrap;" type="button">${svgIcon('book', 14, '#f4cc3e')}<span>KOMPENDIUM</span></button>
            <button id="m-history" class="comic-btn dark" style="font-size:10.5px;gap:4px;padding:10px 5px;white-space:nowrap;" type="button">${svgIcon('trophy', 14)}<span>REKORDE</span></button>
            <button id="m-settings" class="comic-btn dark" style="font-size:10.5px;gap:4px;padding:10px 5px;white-space:nowrap;" type="button">${svgIcon('gear', 14, '#b7ff4a')}<span>OPTIONEN</span></button>
          </div>
        </div>

        <div class="meta-footer">
          Runs: ${meta.totalRuns} · Siege: ${meta.totalWins} · Kills: ${meta.totalKills} · Forscher: ${meta.unlockedChars.length}/${CHARACTER_ORDER.length}
        </div>
      </div>
    `;

    this.startTitleBgAnim(meta.settings.psychedelicMax !== false);

    document.getElementById('m-resume-save')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.cb.onResumeSavedRun();
    });
    document.getElementById('m-new-run')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.showCharSelect(meta);
    });
    document.getElementById('m-daily-run')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.confirmOverwriteIfNeeded(
        meta,
        'den heutigen Tages-Run starten',
        () => this.cb.onStartRun('vex', getDailySeedText(), true, 'normal', null),
        () => this.showTitle(meta)
      );
    });
    document.getElementById('m-compendium')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.showCompendium(meta);
    });
    document.getElementById('m-history')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.showHistory(meta);
    });
    document.getElementById('m-settings')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.returnToPause = false;
      this.showSettings(meta, null);
    });
  }

  /**
   * Incoming Friend Challenge Screen from ?seed=&rival=&rname= link!
   */
  showRivalInvite(rival: RivalChallenge, meta: MetaSaveData): void {
    this.stopTitleBgAnim();
    const charId: CharacterId =
      rival.charId && meta.unlockedChars.includes(rival.charId) ? rival.charId : 'vex';
    const diff: DifficultyMode = rival.difficulty === 'chaos' ? 'chaos' : 'normal';
    const cdef = CHARACTERS[charId];

    this.layer.classList.remove('hidden', 'modal-dim');
    this.layer.innerHTML = `
      <div class="screen-card">
        <div class="screen-header">
          <h2 class="screen-title">FREUNDE-CHALLENGE!</h2>
          <span class="comp-tag">${escapeHtml(rival.seedText)}</span>
        </div>

        <div class="killer-box">
          ${characterPortraitSvg(charId, false, 48)}
          <div class="comp-meta">
            <div class="comp-title">${escapeHtml(rival.rivalName)} fordert dich heraus!</div>
            <div class="comp-desc">Knacke diesen Score im exakt selben Multiversums-Seed.</div>
          </div>
        </div>

        <div class="stats-grid">
          <div class="stat-box"><div class="stat-label">Ziel-Score</div><div class="stat-val">${rival.rivalScore} PKT</div></div>
          <div class="stat-box"><div class="stat-label">Modus / Forscher</div><div class="stat-val">${diff === 'chaos' ? '2000µg' : 'ELDEN-TRIP'} · ${cdef.badge}</div></div>
        </div>

        <button id="riv-accept" class="comic-btn primary" type="button">
          ${svgIcon('portal', 20)}<span>HERAUSFORDERUNG ANNEHMEN!</span>
        </button>
        <button id="riv-skip" class="comic-btn dark" type="button">ZUM HAUPTMENÜ</button>
      </div>
    `;

    document.getElementById('riv-accept')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.cb.onStartRun(charId, rival.seedText, false, diff, rival);
    });
    document.getElementById('riv-skip')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.showTitle(meta);
    });
  }

  showCharSelect(meta: MetaSaveData): void {
    this.stopTitleBgAnim();
    if (!meta.unlockedChars.includes(this.selectedChar) || !(this.selectedChar in CHARACTERS)) {
      this.selectedChar = 'vex';
    }
    if (!(this.previewChar in CHARACTERS)) {
      this.previewChar = this.selectedChar;
    }
    this.layer.classList.remove('hidden', 'modal-dim');

    const cardsHtml = CHARACTER_ORDER.map((cid) => {
      const c = CHARACTERS[cid];
      const unlocked = meta.unlockedChars.includes(cid);
      const selected = cid === this.selectedChar;
      const previewing = !unlocked && cid === this.previewChar;
      const prog = getCharUnlockProgress(meta, cid);
      const pct = Math.min(100, Math.round((prog.cur / Math.max(1, prog.max)) * 100));
      const kitTeaser = CHARACTER_KIT_TEASERS[cid];
      const gimmickText = kitTeaser.includes(' · ') ? kitTeaser.slice(kitTeaser.indexOf(' · ') + 3) : kitTeaser;
      const hpHtml = c.onlyShieldHearts
        ? `<span class="char-hp-chip">${fmtHalfHearts(c.shieldHearts)}${MINI_SHIELD_SVG}</span>`
        : `<span class="char-hp-chip">${fmtHalfHearts(c.redHeartContainers)}${MINI_HEART_SVG}${c.shieldHearts > 0 ? `+${fmtHalfHearts(c.shieldHearts)}${MINI_SHIELD_SVG}` : ''}</span>`;

      return `
        <button class="char-card ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'} ${previewing ? 'previewing' : ''}" data-cid="${cid}" type="button">
          <div class="char-card-top">
            ${characterPortraitSvg(cid, !unlocked, 34)}
            <div class="char-card-head">
              <div class="char-name">${unlocked ? c.name : 'GESPERRT'}</div>
              <div class="char-role">${c.role}</div>
            </div>
          </div>
          ${
            unlocked
              ? `<div class="char-card-foot">
                   <div class="char-stats char-stats-unlocked">
                     ${hpHtml}
                     <span>DMG ${c.damage.toFixed(1)}</span>
                     <span>SPD ${c.moveSpeed}</span>
                   </div>
                   <div class="char-kit-line" title="${escapeHtml(gimmickText)}">${escapeHtml(gimmickText)}</div>
                 </div>`
              : `<div class="char-card-foot">
                   <div class="char-stats char-teaser" title="${escapeHtml(kitTeaser)}">
                     ${formatKitTeaserHtml(kitTeaser)}
                   </div>
                   <div class="char-unlock">
                     <span>${prog.label}</span>
                     <div class="char-progress-track"><div class="char-progress-fill" style="width:${pct}%"></div></div>
                   </div>
                 </div>`
          }
        </button>
      `;
    }).join('');

    const infoChar = CHARACTERS[this.previewChar];
    const infoUnlocked = meta.unlockedChars.includes(this.previewChar);
    const isChaos = this.selectedDiff === 'chaos';
    const diffSummaryText = isChaos
      ? 'SOFORT ELDEN · 2000µg: Gnadenlos ab Raum 1 · +25% HP · +18% Tempo · Max Champions · +50% Score!'
      : 'STUFEN-TRIP: Startet fair (Normal) in Dim 1 & eskaliert Schritt für Schritt bis Elden-Ring-Härte bei ANDRE!';
    const diffSummaryStyle = isChaos
      ? 'background:#2a121a;border:2px solid #ef3f51;color:#ff9ba6;'
      : 'background:#13241d;border:2px solid #2d664a;color:#a7e8c4;';

    this.layer.innerHTML = `
      <div class="screen-card">
        <div class="screen-header">
          <h2 class="screen-title">FORSCHER WÄHLEN</h2>
          <button id="m-back-title" class="back-btn" type="button">← ZURÜCK</button>
        </div>

        <div class="char-grid">${cardsHtml}</div>

        <div class="speech-bubble" style="max-width:100%;font-size:12px;">
          ${
            infoUnlocked
              ? `<strong>${infoChar.name}:</strong> ${infoChar.description}`
              : `<strong>${infoChar.name} (Gesperrt):</strong> ${formatKitTeaserHtml(CHARACTER_KIT_TEASERS[this.previewChar])} · <em>Freischalten: ${escapeHtml(infoChar.unlockText)}</em>`
          }
        </div>

        <div style="display:flex;flex-direction:column;gap:6px;">
          <div class="diff-toggle-row" role="group" aria-label="Schwierigkeitsgrad">
            <button id="diff-normal" class="diff-pill ${!isChaos ? 'active-normal' : ''}" style="white-space:nowrap;" type="button">
              STUFEN-TRIP
            </button>
            <button id="diff-chaos" class="diff-pill ${isChaos ? 'active-chaos' : ''}" style="white-space:nowrap;" type="button">
              SOFORT ELDEN · 2000µg
            </button>
          </div>
          <div id="diff-modifier-strip" style="${diffSummaryStyle}border-radius:9px;padding:5px 8px;font-family:var(--font-mono);font-size:9.8px;font-weight:700;text-align:center;line-height:1.3;">
            ${diffSummaryText}
          </div>
        </div>

        <details class="seed-details">
          <summary>
            <span>ERWEITERT · RUN-SEED</span>
            <span class="comp-tag">${escapeHtml(this.customSeed)}</span>
          </summary>
          <div class="seed-row">
            <input id="seed-input" class="seed-input" type="text" maxlength="12" value="${escapeHtml(this.customSeed)}" placeholder="RUN-SEED" aria-label="Run Seed" />
            <button id="btn-rand-seed" class="back-btn" type="button">ZUFALL</button>
          </div>
        </details>

        <button id="m-launch-run" class="comic-btn primary" type="button">
          ${svgIcon('portal', 20)}<span>INS PORTAL SPRINGEN!</span>
        </button>
      </div>
    `;

    document.getElementById('m-back-title')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.showTitle(meta);
    });
    this.layer.querySelectorAll<HTMLButtonElement>('.char-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.cid as CharacterId;
        this.cb.onUiClick();
        this.previewChar = cid;
        if (meta.unlockedChars.includes(cid)) {
          this.selectedChar = cid;
        }
        this.showCharSelect(meta);
      });
    });
    document.getElementById('diff-normal')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.selectedDiff = 'normal';
      this.showCharSelect(meta);
    });
    document.getElementById('diff-chaos')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.selectedDiff = 'chaos';
      this.showCharSelect(meta);
    });
    const seedEl = document.getElementById('seed-input') as HTMLInputElement;
    seedEl?.addEventListener('input', () => {
      this.customSeed = seedEl.value.toUpperCase();
    });
    document.getElementById('btn-rand-seed')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.customSeed = randomSeedText();
      if (seedEl) seedEl.value = this.customSeed;
    });
    document.getElementById('m-launch-run')?.addEventListener('click', () => {
      this.cb.onUiClick();
      const seed = (seedEl?.value || this.customSeed || randomSeedText()).trim();
      this.confirmOverwriteIfNeeded(
        meta,
        `einen neuen Run mit ${CHARACTERS[this.selectedChar].name} starten`,
        () => this.cb.onStartRun(this.selectedChar, seed, false, this.selectedDiff, null),
        () => this.showCharSelect(meta)
      );
    });
  }

  showCompendium(meta: MetaSaveData): void {
    this.stopTitleBgAnim();
    this.layer.classList.remove('hidden', 'modal-dim');
    const seenItems = new Set(meta.seenItems);
    const seenEnemies = new Set(meta.seenEnemies);
    const unlockedAch = new Set(meta.unlockedAchievements);

    let listHtml = '';
    if (this.compTab === 'items') {
      const all = [
        ...PASSIVE_ITEMS.map((p) => ({
          id: p.id,
          kind: 'passive' as const,
          iconKey: p.iconKey,
          color: p.color,
          name: p.name,
          desc: p.subtitle,
          tags: p.tags,
          passive: p,
          tag: `Q${p.quality}`,
          tagCls: p.quality >= 4 ? 'q4' : p.quality === 3 ? 'q3' : '',
        })),
        ...ACTIVE_ITEMS.map((a) => ({
          id: a.id,
          kind: 'active' as const,
          iconKey: a.iconKey,
          color: a.color,
          name: a.name,
          desc: `${a.subtitle} (${a.maxCharge} Räume)`,
          tags: undefined as TransformationId[] | undefined,
          passive: undefined as PassiveItemDef | undefined,
          tag: 'AKTIV',
          tagCls: '',
        })),
      ];
      // Sort discovered items FIRST above undiscovered artifacts!
      all.sort((a, b) => Number(seenItems.has(b.id)) - Number(seenItems.has(a.id)));

      listHtml = all
        .map((it) => {
          const found = seenItems.has(it.id);
          const hasCursedDef = Boolean(it.passive?.cursedTradeoff);
          const isCursedFound = found && hasCursedDef;
          const isCursedTeaser = !found && hasCursedDef;
          const cursedBadgeHtml = hasCursedDef ? renderCursedBadgeHtml(true, !found) : '';
          const doseBadgeHtml = found ? renderDoseBadgeHtml(it.passive?.doseUg, true) : '';
          const cursedTradeoffHtml = isCursedFound && it.passive ? renderCursedTradeoffHtml(it.passive, true) : '';
          const hasCursedRows = Boolean(cursedTradeoffHtml);
          const setTagsHtml = found ? renderTransformationBadgesHtml(it.tags, undefined, true) : '';
          const statBoniHtml = found && it.passive && !hasCursedRows ? renderStatBoniHtml(it.passive, true) : '';
          const descHtml = found
            ? hasCursedRows
              ? ''
              : `<div class="comp-desc">${it.desc}</div>`
            : `<div class="comp-desc">Finde dieses Item in einer Dimension.</div>`;
          return `
            <div class="comp-item ${isCursedFound ? 'cursed-comp-item' : isCursedTeaser ? 'cursed-teaser-item' : ''}" ${found ? `data-comp-item="${it.id}" data-comp-kind="${it.kind}" style="cursor:pointer;"` : ''}>
              <div class="comp-ico">${found ? svgIcon(it.iconKey, 22, it.color) : svgIcon('question', 22)}</div>
              <div class="comp-meta">
                <div style="display:flex;align-items:center;flex-wrap:wrap;gap:4px;">
                  <span class="comp-title">${found ? it.name : 'Unentdecktes Artefakt'}</span>
                  ${doseBadgeHtml}
                  ${cursedBadgeHtml}
                  ${setTagsHtml}
                </div>
                ${descHtml}
                ${cursedTradeoffHtml}
                ${statBoniHtml}
              </div>
              <span class="comp-tag ${found ? it.tagCls : ''}">${it.tag}</span>
            </div>
          `;
        })
        .join('');
    } else if (this.compTab === 'chips') {
      const chipRows = CHIPS.map(
        (c) => `
          <div class="comp-item">
            <div class="comp-ico">${svgIcon(c.iconKey, 22, c.color)}</div>
            <div class="comp-meta">
              <div class="comp-title">${c.name}</div>
              <div class="comp-desc">${c.subtitle}</div>
            </div>
            <span class="comp-tag">${c.isSyringe ? 'SPRITZE' : 'CHIP'}</span>
          </div>
        `
      );
      const trinketRows = TRINKETS.map(
        (t) => `
          <div class="comp-item">
            <div class="comp-ico">${svgIcon(t.iconKey, 22, t.color)}</div>
            <div class="comp-meta">
              <div class="comp-title">${t.name}</div>
              <div class="comp-desc">${t.subtitle}</div>
            </div>
            <span class="comp-tag q3">RELIKT</span>
          </div>
        `
      );
      listHtml = [...trinketRows, ...chipRows].join('');
    } else if (this.compTab === 'enemies') {
      const sortedEnemies = Object.values(ENEMY_DEFS).sort((a, b) => {
        const tierA = a.kind === 'boss_andre' ? 0 : a.kind === 'boss_armin' ? 1 : seenEnemies.has(a.kind) ? 2 : 3;
        const tierB = b.kind === 'boss_andre' ? 0 : b.kind === 'boss_armin' ? 1 : seenEnemies.has(b.kind) ? 2 : 3;
        return tierA - tierB;
      });
      listHtml = sortedEnemies
        .map((e) => {
          const isAndre = e.kind === 'boss_andre';
          const isArmin = e.kind === 'boss_armin';
          const andreUnlocked = seenEnemies.has('boss_andre');
          const arminUnlocked = seenEnemies.has('boss_armin');
          const found = seenEnemies.has(e.kind) || isAndre || isArmin;
          const descText = isAndre
            ? andreUnlocked
              ? e.desc
              : (e.teaserDesc ?? ANDRE_NON_SPOILER_TEASER)
            : isArmin
              ? arminUnlocked
                ? e.desc
                : (e.teaserDesc ?? e.desc)
              : found
                ? e.desc
                : 'Begegne dieser Kreatur im Multiversum.';
          const titleEpithetHtml =
            found && e.title ? `<div class="comp-epithet">${escapeHtml(e.title)}</div>` : '';

          if (isAndre) {
            return `
              <div class="comp-item" style="border:2.5px solid #ff2e63;background:linear-gradient(135deg,#2c0f22 0%,#1a0b19 62%,#311c10 100%);box-shadow:0 0 12px rgba(255,46,99,0.38),inset 0 0 0 1px rgba(255,224,61,0.22);">
                <div class="comp-ico" style="width:40px;height:40px;border-radius:10px;border:2px solid #ffe03d;background:radial-gradient(circle at 35% 30%,#5a1533 0%,#230816 76%);box-shadow:0 0 10px rgba(255,46,99,0.55),inset 0 0 6px rgba(255,224,61,0.28);">
                  ${enemyPortraitSvg(e.kind, 34)}
                </div>
                <div class="comp-meta">
                  <div class="comp-title" style="color:#ffe03d;text-shadow:1.5px 1.5px 0 #0c1012;letter-spacing:0.04em;">${e.name}</div>
                  ${titleEpithetHtml}
                  <div class="comp-desc" style="color:#e6cfd6;">${escapeHtml(descText)}</div>
                </div>
                <span class="comp-tag boss" style="border-color:#ffe03d;color:#ffe03d;background:linear-gradient(180deg,#ff2e63,#a80f38);">ENDBOSS</span>
              </div>
            `;
          }

          if (isArmin) {
            return `
              <div class="comp-item" style="border:2.5px solid #ffe03d;background:linear-gradient(135deg,#2d2414 0%,#1d1726 62%,#2c1f10 100%);box-shadow:0 0 12px rgba(255,224,61,0.34),inset 0 0 0 1px rgba(241,236,223,0.22);">
                <div class="comp-ico" style="width:42px;height:42px;border-radius:10px;border:2px solid #ffe03d;background:radial-gradient(circle at 35% 30%,#594418 0%,#1f1826 78%);box-shadow:0 0 10px rgba(255,224,61,0.48),inset 0 0 6px rgba(241,236,223,0.28);">
                  ${enemyPortraitSvg(e.kind, 36)}
                </div>
                <div class="comp-meta">
                  <div class="comp-title" style="color:#fff4b8;text-shadow:1.5px 1.5px 0 #0c1012;letter-spacing:0.04em;">${e.name}</div>
                  ${titleEpithetHtml}
                  <div class="comp-desc" style="color:#ede5cf;">${escapeHtml(descText)}</div>
                </div>
                <span class="comp-tag boss" style="border-color:#fff3b0;color:#1f1404;background:linear-gradient(180deg,#ffe03d,#d69a00);">HIPPIE-BOSS</span>
              </div>
            `;
          }

          return `
            <div class="comp-item">
              <div class="comp-ico">${found ? enemyPortraitSvg(e.kind, 28) : svgIcon('question', 22)}</div>
              <div class="comp-meta">
                <div class="comp-title">${found ? e.name : 'Unbekannte Anomalie'}</div>
                ${titleEpithetHtml}
                <div class="comp-desc">${escapeHtml(descText)}</div>
              </div>
              <span class="comp-tag ${e.isBoss ? 'boss' : ''}">${e.isBoss ? 'BOSS' : `DIM ${e.dimensions[0]}`}</span>
            </div>
          `;
        })
        .join('');
    } else {
      listHtml = ACHIEVEMENTS.map((a) => {
        const done = unlockedAch.has(a.id);
        const progressLabel = done ? 'FERTIG' : getAchievementProgressText(a.id, meta);
        return `
          <div class="comp-item ${done ? 'unlocked-ach' : ''}">
            <div class="comp-ico">${done ? svgIcon(a.iconKey, 22, '#b7ff4a') : svgIcon('lock', 20)}</div>
            <div class="comp-meta">
              <div class="comp-title">${a.name}</div>
              <div class="comp-desc">${a.desc}</div>
            </div>
            <span class="comp-tag ${done ? 'win' : ''}" style="${done ? '' : 'color:#f4cc3e;background:#242117;border-color:#5e4e22;white-space:nowrap;'}">${progressLabel}</span>
          </div>
        `;
      }).join('');
    }

    this.layer.innerHTML = `
      <div class="screen-card">
        <div class="screen-header">
          <h2 class="screen-title">KOMPENDIUM</h2>
          <button id="m-back-comp" class="back-btn" type="button">← ZURÜCK</button>
        </div>

        <div class="tab-bar">
          <button class="tab-btn ${this.compTab === 'items' ? 'active' : ''}" data-tab="items" type="button">
            ITEMS<br>${meta.seenItems.length}/${PASSIVE_ITEMS.length + ACTIVE_ITEMS.length}
          </button>
          <button class="tab-btn ${this.compTab === 'chips' ? 'active' : ''}" data-tab="chips" type="button">
            RELIKTE<br>${TRINKETS.length + CHIPS.length}
          </button>
          <button class="tab-btn ${this.compTab === 'enemies' ? 'active' : ''}" data-tab="enemies" type="button">
            MONSTER<br>${meta.seenEnemies.length}/${Object.keys(ENEMY_DEFS).length}
          </button>
          <button class="tab-btn ${this.compTab === 'achievements' ? 'active' : ''}" data-tab="achievements" type="button">
            ERFOLGE<br>${meta.unlockedAchievements.length}/${ACHIEVEMENTS.length}
          </button>
        </div>

        <div class="comp-list">${listHtml}</div>
      </div>
    `;

    document.getElementById('m-back-comp')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.showTitle(meta);
    });
    this.layer.querySelectorAll<HTMLButtonElement>('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onUiClick();
        this.compTab = btn.dataset.tab as 'items' | 'chips' | 'enemies' | 'achievements';
        this.showCompendium(meta);
      });
    });
    this.layer.querySelectorAll<HTMLElement>('[data-comp-item]').forEach((row) => {
      row.addEventListener('click', () => {
        const itemId = row.dataset.compItem;
        const kind = row.dataset.compKind;
        if (!itemId) return;
        this.cb.onUiClick();
        if (kind === 'passive') {
          const it = PASSIVE_BY_ID[itemId];
          if (!it) return;
          this.showItemDetail(
            it.name,
            it.subtitle,
            it.quote,
            svgIcon(it.iconKey, 24, it.color),
            `Q${it.quality}`,
            () => this.showCompendium(meta),
            { itemId: it.id, closeLabel: 'ZURÜCK ZUM KOMPENDIUM' }
          );
        } else {
          const act = ACTIVE_BY_ID[itemId];
          if (!act) return;
          this.showItemDetail(
            act.name,
            `${act.subtitle} (${act.maxCharge} Räume Ladung)`,
            act.quote,
            svgIcon(act.iconKey, 24, act.color),
            'AKTIV',
            () => this.showCompendium(meta),
            { closeLabel: 'ZURÜCK ZUM KOMPENDIUM' }
          );
        }
      });
    });
  }

  showHistory(meta: MetaSaveData): void {
    this.stopTitleBgAnim();
    this.layer.classList.remove('hidden', 'modal-dim');

    const rowsHtml = meta.runHistory.length
      ? meta.runHistory
          .map((h) => {
            const c = CHARACTERS[h.charId] ?? CHARACTERS.vex;
            const mins = Math.floor(h.elapsedSec / 60);
            const secs = String(h.elapsedSec % 60).padStart(2, '0');
            const loopSuffix = h.won && h.loopCount > 0 ? ` (+${h.loopCount})` : '';
            const dimTimeSpan = `<span style="white-space:nowrap;">Dim.&nbsp;${h.dimension}${loopSuffix} · ${mins}:${secs}</span>`;
            const detail = h.won
              ? `Sieg · ${dimTimeSpan}`
              : `Besiegt von ${escapeHtml(h.killerName ?? 'Anomalie')} · ${dimTimeSpan}`;
            return `
              <div class="comp-item">
                <div class="comp-ico">${characterPortraitSvg(h.charId, false, 32)}</div>
                <div class="comp-meta">
                  <div class="comp-title">${c.badge} · ${h.score} PKT ${h.difficulty === 'chaos' ? '(2000µg)' : ''}</div>
                  <div class="comp-desc">${detail}</div>
                </div>
                <button class="back-btn hist-seed-btn" data-seed="${escapeHtml(h.seedText)}" data-char="${h.charId}" data-diff="${h.difficulty}" type="button">
                  ${escapeHtml(h.seedText)}
                </button>
              </div>
            `;
          })
          .join('')
      : `<div class="speech-bubble" style="max-width:100%;">Noch keine abgeschlossenen Runs. Spring ins erste Portal!</div>`;

    this.layer.innerHTML = `
      <div class="screen-card">
        <div class="screen-header">
          <h2 class="screen-title">BESTENLISTE</h2>
          <button id="m-back-hist" class="back-btn" type="button">← ZURÜCK</button>
        </div>

        <div class="stats-grid">
          <div class="stat-box"><div class="stat-label">Bestscore</div><div class="stat-val">${meta.bestScore}</div></div>
          <div class="stat-box"><div class="stat-label">Siege / Runs</div><div class="stat-val">${meta.totalWins} / ${meta.totalRuns}</div></div>
          <div class="stat-box"><div class="stat-label">Tages-Serie</div><div class="stat-val">${meta.dailyStreak} ${meta.dailyStreak === 1 ? 'TAG' : 'TAGE'}</div></div>
          <div class="stat-box"><div class="stat-label">Erfolge</div><div class="stat-val">${meta.unlockedAchievements.length}/${ACHIEVEMENTS.length}</div></div>
        </div>

        <div class="stat-label">Letzte 15 Runs (Tippe auf Seed zum Nachspielen)</div>
        <div class="comp-list history-list">${rowsHtml}</div>
      </div>
    `;

    document.getElementById('m-back-hist')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.showTitle(meta);
    });
    this.layer.querySelectorAll<HTMLButtonElement>('.hist-seed-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onUiClick();
        const seed = btn.dataset.seed ?? randomSeedText();
        const cid = (btn.dataset.char as CharacterId) ?? 'vex';
        const diff = (btn.dataset.diff as DifficultyMode) ?? 'normal';
        const playableChar = meta.unlockedChars.includes(cid) ? cid : 'vex';
        this.confirmOverwriteIfNeeded(
          meta,
          `den Seed ${seed} erneut starten`,
          () => this.cb.onStartRun(playableChar, seed, false, diff, null),
          () => this.showHistory(meta)
        );
      });
    });
  }

  showSettings(meta: MetaSaveData, activeGame: GameEngine | null): void {
    this.stopTitleBgAnim();
    const s = meta.settings;
    const psychedelicMax = s.psychedelicMax !== false;
    this.layer.classList.remove('hidden');
    this.layer.classList.toggle('modal-dim', this.returnToPause);

    const toggleRow = (
      key: 'leftHanded' | 'showLiveStats' | 'hapticsEnabled' | 'wobbleEnabled' | 'psychedelicMax',
      name: string,
      desc: string,
      val: boolean,
      onLabel = 'AN',
      offLabel = 'AUS',
      extraCls = ''
    ) => `
      <div class="setting-row">
        <div class="setting-info">
          <div class="setting-name">${name}</div>
          <div class="setting-desc">${desc}</div>
        </div>
        <button class="pill-switch ${val ? 'on' : ''} ${extraCls}" data-key="${key}" type="button">
          ${val ? onLabel : offLabel}
        </button>
      </div>
    `;

    this.layer.innerHTML = `
      <div class="screen-card">
        <div class="screen-header">
          <h2 class="screen-title">EINSTELLUNGEN</h2>
          <button id="m-back-set" class="back-btn" type="button">← ZURÜCK</button>
        </div>

        ${toggleRow(
          'psychedelicMax',
          '1000µg TRIP-OPTIK',
          'Voller 1000µg-Psychedelik-Warp, Mandala & Rainbow-Overdrive (MILD reduziert Flackern)',
          psychedelicMax,
          'MAX 1000µg',
          'MILD',
          'psychedelic-switch'
        )}

        ${toggleRow('leftHanded', 'Linkshänder-Layout', 'Spiegelt Move-Stick & Blink-Cluster horizontal', s.leftHanded)}

        <div class="setting-col">
          <div class="setting-head">
            <div class="setting-info">
              <div class="setting-name">Sound-Effekte (SFX)</div>
              <div class="setting-desc">Plasma-Zaps, Rülpser, Explosionen & Treffer</div>
            </div>
            <button class="pill-switch ${s.sfxEnabled ? 'on' : ''}" data-key="sfxEnabled" type="button">${s.sfxEnabled ? 'AN' : 'AUS'}</button>
          </div>
          <div class="range-row">
            <span>LAUTSTÄRKE</span>
            <input id="rng-sfx" class="comic-range" type="range" min="0" max="100" value="${Math.round(s.sfxVolume * 100)}" />
            <span id="val-sfx">${Math.round(s.sfxVolume * 100)}%</span>
          </div>
        </div>

        <div class="setting-col">
          <div class="setting-head">
            <div class="setting-info">
              <div class="setting-name">Synth-Soundtrack</div>
              <div class="setting-desc">Dynamische Musik je Dimension, Shop & Boss</div>
            </div>
            <button class="pill-switch ${s.musicEnabled ? 'on' : ''}" data-key="musicEnabled" type="button">${s.musicEnabled ? 'AN' : 'AUS'}</button>
          </div>
          <div class="range-row">
            <span>LAUTSTÄRKE</span>
            <input id="rng-mus" class="comic-range" type="range" min="0" max="100" value="${Math.round(s.musicVolume * 100)}" />
            <span id="val-mus">${Math.round(s.musicVolume * 100)}%</span>
          </div>
        </div>

        ${toggleRow('showLiveStats', 'Live-Statistik-Leiste', 'Zeigt DMG, Feuerrate, Tempo & Trip-Dosis im Spiel an', s.showLiveStats)}
        ${toggleRow('hapticsEnabled', 'Handy-Vibration', 'Haptik auf Android & unterstützten Browsern', s.hapticsEnabled)}
        ${toggleRow('wobbleEnabled', 'Cartoon-Wobble (8 FPS)', 'Handgezeichneter Sci-Fi-Comic-Linienstil', s.wobbleEnabled)}

        ${
          !this.returnToPause
            ? `<div class="menu-row-2">
                 <button id="btn-reset-tut" class="comic-btn dark" type="button">TUTORIAL NEU</button>
                 <button id="btn-reset-save" class="comic-btn danger" type="button">${this.resetConfirmArmed ? 'WIRKLICH LÖSCHEN?' : 'DATEN LÖSCHEN'}</button>
               </div>`
            : ''
        }
      </div>
    `;

    document.getElementById('m-back-set')?.addEventListener('click', () => {
      this.resetConfirmArmed = false;
      this.cb.onUiClick();
      if (this.returnToPause && activeGame) this.showPause(activeGame);
      else this.showTitle(meta);
    });

    this.layer.querySelectorAll<HTMLButtonElement>('.pill-switch').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.key as
          | 'leftHanded'
          | 'sfxEnabled'
          | 'musicEnabled'
          | 'hapticsEnabled'
          | 'wobbleEnabled'
          | 'showLiveStats'
          | 'psychedelicMax';
        if (key === 'psychedelicMax') {
          meta.settings.psychedelicMax = !(meta.settings.psychedelicMax !== false);
        } else {
          meta.settings[key] = !meta.settings[key];
        }
        saveMeta(meta);
        this.cb.onSettingsChanged(meta.settings);
        this.cb.onUiClick();
        this.showSettings(meta, activeGame);
      });
    });

    const rngSfx = document.getElementById('rng-sfx') as HTMLInputElement | null;
    const valSfx = document.getElementById('val-sfx');
    rngSfx?.addEventListener('input', () => {
      const pct = Number(rngSfx.value);
      meta.settings.sfxVolume = pct / 100;
      if (valSfx) valSfx.textContent = `${pct}%`;
      this.cb.onSettingsChanged(meta.settings);
    });

    const rngMus = document.getElementById('rng-mus') as HTMLInputElement | null;
    const valMus = document.getElementById('val-mus');
    rngMus?.addEventListener('input', () => {
      const pct = Number(rngMus.value);
      meta.settings.musicVolume = pct / 100;
      if (valMus) valMus.textContent = `${pct}%`;
      this.cb.onSettingsChanged(meta.settings);
    });

    document.getElementById('btn-reset-tut')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.cb.onResetTutorial();
      const b = document.getElementById('btn-reset-tut');
      if (b) b.textContent = 'AKTIVIERT!';
    });

    document.getElementById('btn-reset-save')?.addEventListener('click', () => {
      this.cb.onUiClick();
      if (!this.resetConfirmArmed) {
        this.resetConfirmArmed = true;
        this.showSettings(meta, activeGame);
      } else {
        this.resetConfirmArmed = false;
        const fresh = this.cb.onResetSave();
        this.showTitle(fresh);
      }
    });
  }

  showPause(game: GameEngine): void {
    this.stopTitleBgAnim();
    const p = game.player;
    this.layer.classList.remove('hidden');
    this.layer.classList.add('modal-dim');

    const passiveChips = p.passiveIds.length
      ? p.passiveIds
          .map((id) => {
            const it = PASSIVE_BY_ID[id];
            if (!it) return '';
            const sel = this.pauseSelectedItemId === id ? 'selected' : '';
            const cursed = it.cursedTradeoff ? 'cursed-chip' : '';
            return `<button class="pause-item-chip ${sel} ${cursed}" data-pid="${it.id}" type="button">${svgIcon(it.iconKey, 15, it.color)}<span>${it.name}</span></button>`;
          })
          .join('')
      : `<span class="setting-desc">Noch keine passiven Items eingesammelt.</span>`;

    const selItem = this.pauseSelectedItemId ? PASSIVE_BY_ID[this.pauseSelectedItemId] : null;
    const trinket = p.trinketId ? TRINKET_BY_ID[p.trinketId] : null;
    const tagCounts = countTransformationTags(p.passiveIds);
    const selItemSetsHtml = selItem?.tags?.length
      ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:5px;">${renderTransformationBadgesHtml(selItem.tags, tagCounts, false)}</div>`
      : '';
    const selItemCursedBadge = selItem?.cursedTradeoff ? ` ${renderCursedBadgeHtml(true)}` : '';
    const selItemDoseBadge = selItem?.doseUg ? ` ${renderDoseBadgeHtml(selItem.doseUg, true)}` : '';
    const selItemTradeoffHtml = selItem ? renderCursedTradeoffHtml(selItem, true) : '';
    const selHasCursedRows = Boolean(selItem?.cursedTradeoff && selItemTradeoffHtml);
    const selItemStatsHtml = selItem && !selHasCursedRows ? renderStatBoniHtml(selItem, true) : '';
    const curDoseUg = Math.max(0, Math.round(p.tripDoseUg ?? 0));

    this.layer.innerHTML = `
      <div class="screen-card">
        <div class="screen-header">
          <h2 class="screen-title">PAUSE · ${escapeHtml(game.floor.code)}</h2>
          <span class="comp-tag">${game.difficulty === 'chaos' ? '2000µg · ' : ''}${escapeHtml(game.seedText)}</span>
        </div>

        <div class="stats-grid">
          <div class="stat-box"><div class="stat-label">Schaden</div><div class="stat-val">${game.effectiveDamage().toFixed(1)}</div></div>
          <div class="stat-box"><div class="stat-label">Feuerrate</div><div class="stat-val">${game.effectiveFireRate().toFixed(1)}/s</div></div>
          <div class="stat-box"><div class="stat-label">Tempo · Dosis</div><div class="stat-val">${Math.round(game.effectiveMoveSpeed())} · ${curDoseUg}µg</div></div>
          <div class="stat-box"><div class="stat-label">Glück · Score</div><div class="stat-val">${game.effectiveLuck()} · ${game.score}</div></div>
        </div>

        ${
          trinket
            ? `<div class="setting-row">
                 <div class="setting-info">
                   <div class="setting-name">${svgIcon(trinket.iconKey, 15, trinket.color)} Relikt: ${trinket.name}</div>
                   <div class="setting-desc">${trinket.subtitle}</div>
                 </div>
               </div>`
            : ''
        }

        <div>
          <div class="stat-label" style="margin-bottom:5px;">Mutationen &amp; Synergien (${p.passiveIds.length}) — antippen für Details</div>
          <div class="pause-items-wrap">${passiveChips}</div>
        </div>

        ${
          selItem
            ? `<div class="pause-item-detail ${selItem.cursedTradeoff ? 'cursed-detail' : ''}">
                 <div style="display:flex;align-items:center;flex-wrap:wrap;gap:5px;"><strong>${selItem.name} (Q${selItem.quality})</strong>${selItemDoseBadge}${selItemCursedBadge}</div>
                 ${selHasCursedRows ? '' : `<div style="margin-top:2px;">${selItem.subtitle}</div>`}
                 ${selItemTradeoffHtml}
                 ${selItemStatsHtml}
                 ${selItemSetsHtml}
                 <div style="margin-top:4px;"><em style="color:#98adb3">${selItem.quote}</em></div>
               </div>`
            : ''
        }

        <button id="p-resume" class="comic-btn primary" type="button">▶ WEITERSPIELEN</button>
        <div class="menu-row-2">
          <button id="p-restart" class="comic-btn accent" type="button">↻ NEU STARTEN</button>
          <button id="p-settings" class="comic-btn dark" type="button">${svgIcon('gear', 15, '#b7ff4a')}<span>OPTIONEN</span></button>
        </div>
        <button id="p-quit" class="comic-btn danger" type="button">SPEICHERN &amp; MENÜ</button>
      </div>
    `;

    this.layer.querySelectorAll<HTMLButtonElement>('.pause-item-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onUiClick();
        const pid = btn.dataset.pid ?? null;
        this.pauseSelectedItemId = this.pauseSelectedItemId === pid ? null : pid;
        this.showPause(game);
      });
    });

    document.getElementById('p-resume')?.addEventListener('click', () => {
      this.pauseSelectedItemId = null;
      this.cb.onUiClick();
      this.cb.onResumePaused();
    });
    document.getElementById('p-restart')?.addEventListener('click', () => {
      this.pauseSelectedItemId = null;
      this.cb.onUiClick();
      this.cb.onQuickRestart();
    });
    document.getElementById('p-settings')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.returnToPause = true;
      this.showSettings(game.meta, game);
    });
    document.getElementById('p-quit')?.addEventListener('click', () => {
      this.pauseSelectedItemId = null;
      this.cb.onUiClick();
      this.cb.onAbandonRun();
    });
  }

  /**
   * Clean modal popover when tapping a passive pip, trinket, or Kompendium artifact.
   * Automatically shows explicit Stat-Boni & Transformation-Set badges for passive items!
   */
  showItemDetail(
    title: string,
    subtitle: string,
    quote: string,
    iconHtml: string,
    tag: string,
    onClose: () => void,
    options?: { itemId?: string; ownedPassiveIds?: string[]; closeLabel?: string }
  ): void {
    this.stopTitleBgAnim();
    this.layer.classList.remove('hidden');
    this.layer.classList.add('modal-dim');

    const passive: PassiveItemDef | undefined = options?.itemId
      ? PASSIVE_BY_ID[options.itemId]
      : tag === 'RELIKT' || tag === 'AKTIV'
        ? undefined
        : PASSIVE_ITEMS.find((p) => p.name === title);

    const ownedIds = options?.ownedPassiveIds ?? (options?.itemId ? undefined : getLiveActivePassiveIds());
    const ownedCounts = ownedIds ? countTransformationTags(ownedIds) : undefined;
    const isCursed = Boolean(passive?.cursedTradeoff);
    const cursedBadgeHtml = isCursed ? renderCursedBadgeHtml(false) : '';
    const doseBadgeHtml = renderDoseBadgeHtml(passive?.doseUg, false);
    const cursedTradeoffHtml = passive ? renderCursedTradeoffHtml(passive, false) : '';
    const hasCursedRows = Boolean(isCursed && cursedTradeoffHtml);
    const statBoniHtml = passive && !hasCursedRows ? renderStatBoniHtml(passive, false) : '';
    const setSectionHtml =
      passive?.tags && passive.tags.length > 0
        ? `<div style="display:flex;flex-direction:column;gap:5px;padding:7px 9px;border-radius:10px;background:#131b1e;border:2px solid #0c1012;">
             <div class="stat-label" style="color:#f4cc3e;">TRANSFORMATIONS-SET</div>
             <div style="display:flex;flex-wrap:wrap;gap:5px;">
               ${renderTransformationBadgesHtml(passive.tags, ownedCounts, false)}
             </div>
             <div style="font-size:10.5px;color:#b2cbd3;line-height:1.3;">
               ${passive.tags.map((tid) => escapeHtml(TRANSFORMATIONS[tid].subtitle)).join('<br>')}
             </div>
           </div>`
        : '';

    this.layer.innerHTML = `
      <div class="screen-card ${isCursed ? 'cursed-detail-card' : ''}">
        <div class="screen-header">
          <h2 class="screen-title" style="display:flex;align-items:center;gap:8px;min-width:0;">${iconHtml}<span>${escapeHtml(title)}</span></h2>
          <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
            ${doseBadgeHtml}
            ${cursedBadgeHtml}
            <span class="comp-tag" style="white-space:nowrap;">${escapeHtml(tag)}</span>
          </div>
        </div>
        <div class="speech-bubble" style="max-width:100%;">
          ${hasCursedRows ? '' : `<div><strong>${escapeHtml(subtitle)}</strong></div>`}
          <div style="${hasCursedRows ? '' : 'margin-top:4px;'}font-style:italic;color:#3f4b4d;font-size:11.5px;">${escapeHtml(quote)}</div>
        </div>
        ${cursedTradeoffHtml}
        ${statBoniHtml}
        ${setSectionHtml}
        <button id="item-pop-close" class="comic-btn primary" type="button">${escapeHtml(options?.closeLabel ?? 'WEITERSPIELEN')}</button>
      </div>
    `;
    document.getElementById('item-pop-close')?.addEventListener('click', () => {
      this.cb.onUiClick();
      onClose();
    });
  }

  showRunEnd(summary: RunEndSummary, meta: MetaSaveData): void {
    this.stopTitleBgAnim();
    document.body.classList.toggle('mild-trip', meta.settings.psychedelicMax === false);
    this.layer.classList.remove('hidden');
    this.layer.classList.add('modal-dim');

    const quote = summary.won ? pickRandom(VICTORY_QUOTES) : summary.deathQuote || pickRandom(DEATH_QUOTES);
    const mins = Math.floor(summary.elapsedSec / 60);
    const secs = String(summary.elapsedSec % 60).padStart(2, '0');

    const s5 = summary as RunEndSummary & { peakDoseUg?: number; tripDoseUg?: number };
    const handle = (window as unknown as { __PORTAL_RISS__?: { game?: GameEngine } }).__PORTAL_RISS__;
    const liveDose = handle?.game?.player?.tripDoseUg;
    const passiveDoseSum = summary.passiveIds.reduce((sum, id) => sum + (PASSIVE_BY_ID[id]?.doseUg ?? 0), 0);
    const peakDoseUg = Math.max(
      0,
      Math.round(
        s5.peakDoseUg ??
          s5.tripDoseUg ??
          (typeof liveDose === 'number' ? Math.max(liveDose, passiveDoseSum) : passiveDoseSum)
      )
    );
    const doseTierLabel =
      peakDoseUg >= 1000
        ? '1000µg EGO-TOD!'
        : peakDoseUg >= 600
          ? 'KOSMOS-PEAK'
          : peakDoseUg > 0
            ? 'SPACE-BUZZ'
            : 'NÜCHTERN';
    const doseBoxCls = peakDoseUg >= 1000 ? 'dose-max' : peakDoseUg >= 600 ? 'dose-high' : peakDoseUg > 0 ? 'dose-active' : '';

    const diffBadgeHtml =
      summary.difficulty === 'chaos'
        ? `<span class="comp-tag" style="background:linear-gradient(180deg,#ff5266,#d62439);color:#fff;border-color:#0c1012;white-space:nowrap;">ALBTRAUM 2000µg</span>`
        : `<span class="comp-tag" style="background:#144d54;color:#6cecff;border-color:#0c1012;white-space:nowrap;">ELDEN-TRIP</span>`;

    const unlockHtml = summary.newUnlocks.length
      ? `<div class="speech-bubble" style="background:#b7ff4a;max-width:100%;">
           FREIGESCHALTET: ${summary.newUnlocks.map((id) => CHARACTERS[id].name).join(', ')}!
         </div>`
      : '';

    let rivalHtml = '';
    if (summary.rival) {
      const wonRival = summary.score >= summary.rival.rivalScore;
      rivalHtml = `<div class="rival-result-banner ${wonRival ? 'won' : ''}">
        ${
          wonRival
            ? `CHALLENGE GEWONNEN! Du hast ${escapeHtml(summary.rival.rivalName)} (${summary.rival.rivalScore} PKT) geschlagen!`
            : `CHALLENGE KNAPP VERPASST: ${escapeHtml(summary.rival.rivalName)} liegt bei ${summary.rival.rivalScore} PKT.`
        }
      </div>`;
    }

    const killerKind = findEnemyKindByName(summary.killerName);
    const killerHtml = !summary.won
      ? `<div class="killer-box">
           <div class="comp-ico">${killerKind ? enemyPortraitSvg(killerKind, 30) : svgIcon('skull', 24, '#ef3f51')}</div>
           <div class="comp-meta">
             <div class="stat-label">ERLEDIGT VON</div>
             <div class="comp-title">${escapeHtml(summary.killerName ?? 'Dimensions-Anomalie')} · Dimension ${summary.dimension}</div>
           </div>
         </div>`
      : '';

    const buildHtml = summary.passiveIds.length
      ? `<div class="build-strip">${summary.passiveIds
          .map((id) => {
            const it = PASSIVE_BY_ID[id];
            return it ? `<span class="build-pip" title="${it.name}">${svgIcon(it.iconKey, 18, it.color)}</span>` : '';
          })
          .join('')}</div>`
      : '';

    this.layer.innerHTML = `
      <div class="screen-card">
        <div class="screen-header">
          <h2 class="screen-title" style="color:${summary.won ? '#9aff4d' : '#ff6b7a'};font-size:15.5px;line-height:1.1;min-width:0;">
            ${summary.won ? 'ANDRE BESIEGT!' : 'ZEITLINIE KOLLABIERT'}
          </h2>
          <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
            ${diffBadgeHtml}
            <span class="comp-tag" style="white-space:nowrap;">${escapeHtml(summary.seedText)}</span>
          </div>
        </div>

        <div class="dossier-stamp ${summary.won ? 'won' : ''}">
          ${summary.won ? 'AKTE: DIMENSION GESICHERT' : 'AKTE: ZEITLINIE ABGESCHRIEBEN'}
        </div>

        ${rivalHtml}
        ${killerHtml}
        <div class="speech-bubble" style="max-width:100%;">${escapeHtml(quote)}</div>
        ${unlockHtml}

        <div class="stats-grid">
          <div class="stat-box"><div class="stat-label">Score</div><div class="stat-val">${summary.score}</div></div>
          <div class="stat-box"><div class="stat-label">Besiegte Gegner</div><div class="stat-val">${summary.kills}</div></div>
          <div class="stat-box"><div class="stat-label">Laufzeit</div><div class="stat-val">${mins}:${secs}</div></div>
          <div class="stat-box"><div class="stat-label">Items / Loop</div><div class="stat-val">${summary.itemsCount} · +${summary.loopCount}</div></div>
          <div class="stat-box dose-stat-box ${doseBoxCls}">
            <span class="dose-stat-main">MAX-DOSIS: <b>${peakDoseUg}µg${peakDoseUg >= 1000 ? '+' : ''}</b></span>
            <span class="dose-stat-tier">${doseTierLabel}</span>
          </div>
        </div>

        ${buildHtml}

        <button id="end-share" class="comic-btn whatsapp" type="button">
          ${svgIcon('share', 18)}<span>ERGEBNIS &amp; CHALLENGE TEILEN</span>
        </button>
        <div id="share-feedback" class="share-feedback hidden"></div>

        ${
          summary.won
            ? `<button id="end-loop" class="comic-btn primary" type="button">
                 ${svgIcon('portal', 20)}<span>INSTABILES PORTAL (ENDLOS +${summary.loopCount + 1})</span>
               </button>`
            : ''
        }
        <div class="menu-row-2">
          <button id="end-same-seed" class="comic-btn cyan" style="font-size:12.5px;padding:11px 8px;white-space:nowrap;" type="button">GLEICHER SEED</button>
          <button id="end-retry" class="comic-btn ${summary.won ? 'accent' : 'primary'}" style="font-size:12.5px;padding:11px 8px;white-space:nowrap;" type="button">NEUER RUN</button>
        </div>
        <button id="end-home" class="comic-btn dark" type="button">HAUPTMENÜ</button>
      </div>
    `;

    document.getElementById('end-share')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.shareRunChallenge(summary, peakDoseUg);
    });
    document.getElementById('end-loop')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.cb.onContinueEndless();
    });
    document.getElementById('end-same-seed')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.cb.onStartRun(summary.charId, summary.seedText, summary.isDaily, summary.difficulty, summary.rival);
    });
    document.getElementById('end-retry')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.cb.onStartRun(summary.charId, randomSeedText(), false, summary.difficulty, null);
    });
    document.getElementById('end-home')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.showTitle(meta);
    });
  }

  private async shareRunChallenge(summary: RunEndSummary, peakDoseUg = 0): Promise<void> {
    const cdef = CHARACTERS[summary.charId];
    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    const params = new URLSearchParams({
      seed: summary.seedText,
      rival: String(summary.score),
      rname: cdef.badge,
      char: summary.charId,
      diff: summary.difficulty,
    });
    const shareUrl = `${baseUrl}?${params.toString()}`;
    const outcome = summary.won
      ? `🏆 Multiversum gerettet (Dim. ${summary.dimension}${summary.loopCount > 0 ? ` +${summary.loopCount}` : ''})!`
      : `💀 Erledigt von ${summary.killerName ?? 'Anomalie'} in Dim. ${summary.dimension}!`;
    const dosePart = peakDoseUg > 0 ? ` | Max-Dosis: ${peakDoseUg}µg` : '';
    const shareText = `🌀 PORTAL-RISS — ${cdef.name}\n${outcome}\n⚡ Score: ${summary.score} PKT | Kills: ${summary.kills} | Items: ${summary.itemsCount}${dosePart}\n🎯 Schaffst du meinen Seed (${summary.seedText})?\n${shareUrl}`;

    const fb = document.getElementById('share-feedback');
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'PORTAL-RISS Challenge',
          text: shareText,
          url: shareUrl,
        });
        if (fb) {
          fb.textContent = 'Challenge geteilt!';
          fb.classList.remove('hidden');
        }
        return;
      }
    } catch {
      // Fall back to clipboard below if share sheet canceled or unsupported
    }

    try {
      await navigator.clipboard.writeText(shareText);
      if (fb) {
        fb.textContent = 'Challenge-Link & Score kopiert — ab in WhatsApp!';
        fb.classList.remove('hidden');
      }
    } catch {
      if (fb) {
        fb.textContent = `Seed zum Teilen: ${summary.seedText} (${summary.score} PKT)`;
        fb.classList.remove('hidden');
      }
    }
  }
}
