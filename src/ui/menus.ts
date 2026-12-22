import { CHARACTERS, CHARACTER_ORDER } from '../content/characters';
import { DEATH_QUOTES, TITLE_QUOTES, VICTORY_QUOTES, pickRandom } from '../content/dialogue';
import { ENEMY_DEFS } from '../content/enemies';
import {
  ACHIEVEMENTS,
  ACTIVE_ITEMS,
  CHIPS,
  PASSIVE_BY_ID,
  PASSIVE_ITEMS,
  TRINKETS,
  TRINKET_BY_ID,
} from '../content/items';
import type { GameEngine, RunEndSummary } from '../engine/game';
import { getDailyDateKey, getDailySeedText, randomSeedText } from '../engine/rng';
import { escapeHtml, getCharUnlockProgress, loadRunSnapshot } from '../engine/storage';
import type { CharacterId, DifficultyMode, EnemyKind, GameSettings, MetaSaveData, RivalChallenge } from '../engine/types';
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

  private startTitleBgAnim(): void {
    this.stopTitleBgAnim();
    const canvas = document.getElementById('title-bg-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = Array.from({ length: 24 }, (_, i) => ({
      x: (i * 53) % 420,
      y: (i * 89) % 860,
      r: 2.5 + (i % 4) * 1.4,
      vy: 14 + (i % 5) * 6,
      phase: i * 0.7,
      col: i % 3 === 0 ? '#b7ff4a' : i % 3 === 1 ? '#46e83a' : '#3ad7f2',
    }));

    const slimes = [
      { x: 65, y: 180, r: 15, col: '#5ee34b', phase: 0 },
      { x: 330, y: 260, r: 13, col: '#9fe838', phase: 1.8 },
      { x: 310, y: 690, r: 16, col: '#46e83a', phase: 3.1 },
    ];

    let last = performance.now();
    const tick = (now: number) => {
      if (!document.body.contains(canvas)) {
        this.titleRaf = null;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now * 0.001;

      const w = Math.max(240, Math.floor(canvas.clientWidth));
      const h = Math.max(320, Math.floor(canvas.clientHeight));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      ctx.clearRect(0, 0, w, h);

      // Subtle glowing portal vortex behind logo
      const cx = w * 0.5;
      const cy = Math.min(200, h * 0.24);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.35);
      for (let ring = 0; ring < 3; ring++) {
        ctx.strokeStyle = ring === 0 ? 'rgba(70,232,58,0.18)' : 'rgba(183,255,74,0.12)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 76 + ring * 28, ring, ring + Math.PI * 1.35);
        ctx.stroke();
      }
      ctx.restore();

      // Floating neon portal sparks
      for (const p of particles) {
        p.y -= p.vy * dt;
        if (p.y < -12) p.y = h + 12;
        const px = ((p.x / 420) * w + Math.sin(t * 1.4 + p.phase) * 14 + w) % w;
        ctx.fillStyle = p.col;
        ctx.globalAlpha = 0.35 + Math.sin(t * 2.5 + p.phase) * 0.2;
        ctx.beginPath();
        ctx.arc(px, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Bobbing cartoon mini-slimes in background
      for (const s of slimes) {
        const sx = (s.x / 390) * w;
        const sy = (s.y / 844) * h + Math.sin(t * 2.2 + s.phase) * 9;
        const sq = 1 + Math.sin(t * 4.4 + s.phase) * 0.08;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(sq, 2 - sq);
        ctx.globalAlpha = 0.26;
        ctx.fillStyle = s.col;
        ctx.strokeStyle = '#0c1012';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(-4.5, -2, 3, 0, Math.PI * 2);
        ctx.arc(4.5, -2, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0c1012';
        ctx.beginPath();
        ctx.arc(-4.5, -2, 1.2, 0, Math.PI * 2);
        ctx.arc(4.5, -2, 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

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

    this.layer.classList.remove('hidden', 'modal-dim');
    this.layer.innerHTML = `
      <canvas id="title-bg-canvas" class="title-bg-canvas" aria-hidden="true"></canvas>
      <div class="title-screen">
        <div class="hero-portal-wrap">${HERO_PORTAL_SVG}</div>
        <h1 class="game-logo">PORTAL-RISS</h1>
        <p class="game-tagline">MULTIVERSUM IM KELLER · AUTO-AIM ROGUELIKE</p>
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
            <button id="m-compendium" class="comic-btn dark" type="button">${svgIcon('book', 16, '#f4cc3e')}<span>LEXIKON</span></button>
            <button id="m-history" class="comic-btn dark" type="button">${svgIcon('trophy', 16)}<span>REKORDE</span></button>
            <button id="m-settings" class="comic-btn dark" type="button">${svgIcon('gear', 16, '#b7ff4a')}<span>OPTIONEN</span></button>
          </div>
        </div>

        <div class="meta-footer">
          Runs: ${meta.totalRuns} · Siege: ${meta.totalWins} · Kills: ${meta.totalKills} · Forscher: ${meta.unlockedChars.length}/4
        </div>
      </div>
    `;

    this.startTitleBgAnim();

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
          <div class="stat-box"><div class="stat-label">Modus / Forscher</div><div class="stat-val">${diff === 'chaos' ? 'CHAOS' : 'NORMAL'} · ${cdef.badge}</div></div>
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
    if (!meta.unlockedChars.includes(this.selectedChar)) {
      this.selectedChar = 'vex';
    }
    this.layer.classList.remove('hidden', 'modal-dim');

    const cardsHtml = CHARACTER_ORDER.map((cid) => {
      const c = CHARACTERS[cid];
      const unlocked = meta.unlockedChars.includes(cid);
      const selected = cid === this.selectedChar;
      const previewing = !unlocked && cid === this.previewChar;
      const prog = getCharUnlockProgress(meta, cid);
      const pct = Math.min(100, Math.round((prog.cur / Math.max(1, prog.max)) * 100));

      return `
        <button class="char-card ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'} ${previewing ? 'previewing' : ''}" data-cid="${cid}" type="button">
          <div class="char-card-top">
            ${characterPortraitSvg(cid, !unlocked, 38)}
            <div>
              <div class="char-name">${unlocked ? c.name : 'GESPERRT'}</div>
              <div class="char-role">${c.role}</div>
            </div>
          </div>
          ${
            unlocked
              ? `<div class="char-stats">
                   ${c.onlyShieldHearts ? `Schild ${c.shieldHearts}` : `HP ${c.redHeartContainers}${c.shieldHearts ? ` + S${c.shieldHearts}` : ''}`}
                   · DMG ${c.damage.toFixed(1)} · SPD ${c.moveSpeed}
                 </div>`
              : `<div class="char-unlock">
                   <span>${prog.label}</span>
                   <div class="char-progress-track"><div class="char-progress-fill" style="width:${pct}%"></div></div>
                 </div>`
          }
        </button>
      `;
    }).join('');

    const infoChar = CHARACTERS[this.previewChar];
    const infoUnlocked = meta.unlockedChars.includes(this.previewChar);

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
              : `<strong>${infoChar.name} (Gesperrt):</strong> ${infoChar.unlockText}`
          }
        </div>

        <div class="diff-toggle-row" role="group" aria-label="Schwierigkeitsgrad">
          <button id="diff-normal" class="diff-pill ${this.selectedDiff === 'normal' ? 'active-normal' : ''}" type="button">
            NORMAL
          </button>
          <button id="diff-chaos" class="diff-pill ${this.selectedDiff === 'chaos' ? 'active-chaos' : ''}" type="button">
            CHAOS-HARD (+50 % SCORE)
          </button>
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
          iconKey: p.iconKey,
          color: p.color,
          name: p.name,
          desc: p.subtitle,
          tag: `Q${p.quality}`,
          tagCls: p.quality >= 4 ? 'q4' : p.quality === 3 ? 'q3' : '',
        })),
        ...ACTIVE_ITEMS.map((a) => ({
          id: a.id,
          iconKey: a.iconKey,
          color: a.color,
          name: a.name,
          desc: `${a.subtitle} (${a.maxCharge} Räume)`,
          tag: 'AKTIV',
          tagCls: '',
        })),
      ];
      listHtml = all
        .map((it) => {
          const found = seenItems.has(it.id);
          return `
            <div class="comp-item">
              <div class="comp-ico">${found ? svgIcon(it.iconKey, 22, it.color) : svgIcon('question', 22)}</div>
              <div class="comp-meta">
                <div class="comp-title">${found ? it.name : 'Unentdecktes Artefakt'}</div>
                <div class="comp-desc">${found ? it.desc : 'Finde dieses Item in einer Dimension.'}</div>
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
      listHtml = Object.values(ENEMY_DEFS)
        .map((e) => {
          const isAndre = e.kind === 'boss_andre';
          const found = seenEnemies.has(e.kind) || isAndre;
          return `
            <div class="comp-item" ${isAndre ? 'style="border-color:#ff2e63;background:#261221;"' : ''}>
              <div class="comp-ico">${found ? enemyPortraitSvg(e.kind, 28) : svgIcon('question', 22)}</div>
              <div class="comp-meta">
                <div class="comp-title" ${isAndre ? 'style="color:#ffe03d;"' : ''}>${found ? e.name : 'Unbekannte Anomalie'}</div>
                <div class="comp-desc">${found ? e.desc : 'Begegne dieser Kreatur im Multiversum.'}</div>
              </div>
              <span class="comp-tag ${e.isBoss ? 'boss' : ''}">${isAndre ? 'ENDBOSS' : e.isBoss ? 'BOSS' : `DIM ${e.dimensions[0]}`}</span>
            </div>
          `;
        })
        .join('');
    } else {
      listHtml = ACHIEVEMENTS.map((a) => {
        const done = unlockedAch.has(a.id);
        return `
          <div class="comp-item ${done ? 'unlocked-ach' : ''}">
            <div class="comp-ico">${done ? svgIcon(a.iconKey, 22, '#b7ff4a') : svgIcon('lock', 20)}</div>
            <div class="comp-meta">
              <div class="comp-title">${a.name}</div>
              <div class="comp-desc">${a.desc}</div>
            </div>
            <span class="comp-tag ${done ? 'win' : ''}">${done ? 'FERTIG' : 'OFFEN'}</span>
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
            const detail = h.won
              ? `Sieg · Dim. ${h.dimension}${h.loopCount > 0 ? ` (+${h.loopCount})` : ''} · ${mins}:${secs}`
              : `Besiegt von ${escapeHtml(h.killerName ?? 'Anomalie')} · Dim. ${h.dimension} · ${mins}:${secs}`;
            return `
              <div class="comp-item">
                <div class="comp-ico">${characterPortraitSvg(h.charId, false, 32)}</div>
                <div class="comp-meta">
                  <div class="comp-title">${c.badge} · ${h.score} PKT ${h.difficulty === 'chaos' ? '(CHAOS)' : ''}</div>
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
          <div class="stat-box"><div class="stat-label">Tages-Serie</div><div class="stat-val">${meta.dailyStreak} Tage</div></div>
          <div class="stat-box"><div class="stat-label">Erfolge</div><div class="stat-val">${meta.unlockedAchievements.length}/${ACHIEVEMENTS.length}</div></div>
        </div>

        <div class="stat-label">Letzte 15 Runs (Tippe auf Seed zum Nachspielen)</div>
        <div class="comp-list">${rowsHtml}</div>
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
    this.layer.classList.remove('hidden');
    this.layer.classList.toggle('modal-dim', this.returnToPause);

    const toggleRow = (key: 'leftHanded' | 'showLiveStats' | 'hapticsEnabled' | 'wobbleEnabled', name: string, desc: string, val: boolean) => `
      <div class="setting-row">
        <div class="setting-info">
          <div class="setting-name">${name}</div>
          <div class="setting-desc">${desc}</div>
        </div>
        <button class="pill-switch ${val ? 'on' : ''}" data-key="${key}" type="button">
          ${val ? 'AN' : 'AUS'}
        </button>
      </div>
    `;

    this.layer.innerHTML = `
      <div class="screen-card">
        <div class="screen-header">
          <h2 class="screen-title">EINSTELLUNGEN</h2>
          <button id="m-back-set" class="back-btn" type="button">← ZURÜCK</button>
        </div>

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

        ${toggleRow('showLiveStats', 'Live-Statistik-Leiste', 'Zeigt DMG, Feuerrate, Tempo & Glück im Spiel an', s.showLiveStats)}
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
        const key = btn.dataset.key as 'leftHanded' | 'sfxEnabled' | 'musicEnabled' | 'hapticsEnabled' | 'wobbleEnabled' | 'showLiveStats';
        meta.settings[key] = !meta.settings[key];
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
            return `<button class="pause-item-chip ${sel}" data-pid="${it.id}" type="button">${svgIcon(it.iconKey, 15, it.color)}<span>${it.name}</span></button>`;
          })
          .join('')
      : `<span class="setting-desc">Noch keine passiven Items eingesammelt.</span>`;

    const selItem = this.pauseSelectedItemId ? PASSIVE_BY_ID[this.pauseSelectedItemId] : null;
    const trinket = p.trinketId ? TRINKET_BY_ID[p.trinketId] : null;

    this.layer.innerHTML = `
      <div class="screen-card">
        <div class="screen-header">
          <h2 class="screen-title">PAUSE · ${escapeHtml(game.floor.code)}</h2>
          <span class="comp-tag">${game.difficulty === 'chaos' ? 'CHAOS · ' : ''}${escapeHtml(game.seedText)}</span>
        </div>

        <div class="stats-grid">
          <div class="stat-box"><div class="stat-label">Schaden</div><div class="stat-val">${game.effectiveDamage().toFixed(1)}</div></div>
          <div class="stat-box"><div class="stat-label">Feuerrate</div><div class="stat-val">${game.effectiveFireRate().toFixed(1)}/s</div></div>
          <div class="stat-box"><div class="stat-label">Tempo</div><div class="stat-val">${Math.round(game.effectiveMoveSpeed())}</div></div>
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
            ? `<div class="pause-item-detail">
                 <strong>${selItem.name} (Q${selItem.quality}):</strong> ${selItem.subtitle}<br>
                 <em style="color:#98adb3">${selItem.quote}</em>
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
   * Clean modal popover when tapping a passive pip or trinket during gameplay.
   */
  showItemDetail(title: string, subtitle: string, quote: string, iconHtml: string, tag: string, onClose: () => void): void {
    this.stopTitleBgAnim();
    this.layer.classList.remove('hidden');
    this.layer.classList.add('modal-dim');
    this.layer.innerHTML = `
      <div class="screen-card">
        <div class="screen-header">
          <h2 class="screen-title" style="display:flex;align-items:center;gap:8px;">${iconHtml}<span>${escapeHtml(title)}</span></h2>
          <span class="comp-tag">${escapeHtml(tag)}</span>
        </div>
        <div class="speech-bubble" style="max-width:100%;">
          <div><strong>${escapeHtml(subtitle)}</strong></div>
          <div style="margin-top:4px;font-style:italic;color:#3f4b4d;font-size:11.5px;">${escapeHtml(quote)}</div>
        </div>
        <button id="item-pop-close" class="comic-btn primary" type="button">WEITERSPIELEN</button>
      </div>
    `;
    document.getElementById('item-pop-close')?.addEventListener('click', () => {
      this.cb.onUiClick();
      onClose();
    });
  }

  showRunEnd(summary: RunEndSummary, meta: MetaSaveData): void {
    this.stopTitleBgAnim();
    this.layer.classList.remove('hidden');
    this.layer.classList.add('modal-dim');

    const quote = summary.won ? pickRandom(VICTORY_QUOTES) : pickRandom(DEATH_QUOTES);
    const mins = Math.floor(summary.elapsedSec / 60);
    const secs = String(summary.elapsedSec % 60).padStart(2, '0');
    const cdef = CHARACTERS[summary.charId];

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
          <h2 class="screen-title" style="color:${summary.won ? '#9aff4d' : '#ff6b7a'}">
            ${summary.won ? 'ANDRE BESIEGT!' : 'ZEITLINIE KOLLABIERT'}
          </h2>
          <span class="comp-tag">${escapeHtml(summary.seedText)}</span>
        </div>

        <div class="dossier-stamp ${summary.won ? 'won' : ''}">
          ${summary.won ? 'AKTE: DIMENSION GESICHERT' : 'AKTE: ZEITLINIE ABGESCHRIEBEN'}
        </div>

        ${rivalHtml}
        ${killerHtml}
        <div class="speech-bubble" style="max-width:100%;">${quote}</div>
        ${unlockHtml}

        <div class="stats-grid">
          <div class="stat-box"><div class="stat-label">Score</div><div class="stat-val">${summary.score}</div></div>
          <div class="stat-box"><div class="stat-label">Besiegte Gegner</div><div class="stat-val">${summary.kills}</div></div>
          <div class="stat-box"><div class="stat-label">Laufzeit</div><div class="stat-val">${mins}:${secs}</div></div>
          <div class="stat-box"><div class="stat-label">Items / Loop</div><div class="stat-val">${summary.itemsCount} · +${summary.loopCount}</div></div>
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
          <button id="end-same-seed" class="comic-btn cyan" type="button">GLEICHER SEED</button>
          <button id="end-retry" class="comic-btn ${summary.won ? 'accent' : 'primary'}" type="button">NEUER RUN (${cdef.badge})</button>
        </div>
        <button id="end-home" class="comic-btn dark" type="button">HAUPTMENÜ</button>
      </div>
    `;

    document.getElementById('end-share')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.shareRunChallenge(summary);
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

  private async shareRunChallenge(summary: RunEndSummary): Promise<void> {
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
    const shareText = `🌀 PORTAL-RISS — ${cdef.name}\n${outcome}\n⚡ Score: ${summary.score} PKT | Kills: ${summary.kills} | Items: ${summary.itemsCount}\n🎯 Schaffst du meinen Seed (${summary.seedText})?\n${shareUrl}`;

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
