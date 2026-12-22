import { CHARACTERS, CHARACTER_ORDER } from '../content/characters';
import { DEATH_QUOTES, TITLE_QUOTES, VICTORY_QUOTES, pickRandom } from '../content/dialogue';
import { ENEMY_DEFS } from '../content/enemies';
import { ACTIVE_ITEMS, CHIPS, PASSIVE_BY_ID, PASSIVE_ITEMS } from '../content/items';
import type { GameEngine, RunEndSummary } from '../engine/game';
import { getDailyDateKey, getDailySeedText, randomSeedText } from '../engine/rng';
import { loadRunSnapshot } from '../engine/storage';
import type { CharacterId, GameSettings, MetaSaveData } from '../engine/types';

export interface MenuCallbacks {
  onStartRun: (charId: CharacterId, seed: string, isDaily: boolean) => void;
  onResumeSavedRun: () => void;
  onResumePaused: () => void;
  onAbandonRun: () => void;
  onContinueEndless: () => void;
  onSettingsChanged: (settings: GameSettings) => void;
  onUiClick: () => void;
}

function charAvatarSvg(id: CharacterId): string {
  const c = CHARACTERS[id];
  if (id === 'gurkvex') {
    return `<svg class="char-avatar" viewBox="0 0 40 40"><rect x="12" y="5" width="16" height="30" rx="8" fill="#5ec93c" stroke="#0c1012" stroke-width="2.5"/><circle cx="17" cy="16" r="3" fill="#fff" stroke="#0c1012" stroke-width="1.4"/><circle cx="23" cy="16" r="3" fill="#fff" stroke="#0c1012" stroke-width="1.4"/><circle cx="17" cy="16" r="1" fill="#0c1012"/><circle cx="23" cy="16" r="1" fill="#0c1012"/></svg>`;
  }
  if (id === 'drone09') {
    return `<svg class="char-avatar" viewBox="0 0 40 40"><rect x="8" y="8" width="24" height="24" rx="6" fill="#9fb8c0" stroke="#0c1012" stroke-width="2.5"/><rect x="12" y="15" width="16" height="6" rx="3" fill="#3ad7f2" stroke="#0c1012" stroke-width="1.8"/></svg>`;
  }
  return `<svg class="char-avatar" viewBox="0 0 40 40"><circle cx="20" cy="16" r="11" fill="${c.hairColor}" stroke="#0c1012" stroke-width="2.2"/><circle cx="20" cy="21" r="10" fill="${c.skinColor}" stroke="#0c1012" stroke-width="2.2"/><circle cx="16.5" cy="20" r="3.2" fill="#fff" stroke="#0c1012" stroke-width="1.5"/><circle cx="23.5" cy="20" r="3.2" fill="#fff" stroke="#0c1012" stroke-width="1.5"/><circle cx="16.5" cy="20" r="1" fill="#0c1012"/><circle cx="23.5" cy="20" r="1" fill="#0c1012"/></svg>`;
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

export class MenuController {
  private layer = document.getElementById('menu-layer')!;
  private cb: MenuCallbacks;
  private selectedChar: CharacterId = 'vex';
  private customSeed = randomSeedText();
  private compTab: 'items' | 'chips' | 'enemies' = 'items';
  private returnToPause = false;

  constructor(cb: MenuCallbacks) {
    this.cb = cb;
  }

  hide(): void {
    this.layer.classList.add('hidden');
    this.layer.classList.remove('modal-dim');
    this.layer.innerHTML = '';
  }

  showTitle(meta: MetaSaveData): void {
    const saved = loadRunSnapshot();
    const quote = pickRandom(TITLE_QUOTES);
    const today = getDailyDateKey();
    const dailyInfo =
      meta.dailyBestDate === today && meta.dailyBestScore > 0
        ? `Best: ${meta.dailyBestScore}`
        : 'Neu heute!';

    this.layer.classList.remove('hidden', 'modal-dim');
    this.layer.innerHTML = `
      <div class="title-screen">
        <div class="hero-portal-wrap">
          ${HERO_PORTAL_SVG}
        </div>
        <h1 class="game-logo">PORTAL-RISS</h1>
        <p class="game-tagline">MULTIVERSUM IM KELLER · MOBILE ROGUELIKE</p>
        <div class="speech-bubble">${quote}</div>

        <div class="menu-stack">
          ${
            saved
              ? `<button id="m-resume-save" class="comic-btn primary resume-btn" type="button">
                  <span>▶ RUN FORTSETZEN</span>
                  <span class="resume-pill">${CHARACTERS[saved.player.charId].badge} · ${saved.floor.code}</span>
                </button>`
              : ''
          }
          <button id="m-new-run" class="comic-btn ${saved ? 'accent' : 'primary'}" type="button">
            🌀 NEUER RUN
          </button>
          <button id="m-daily-run" class="comic-btn cyan" type="button">
            📅 DAILY RUN · ${dailyInfo}
          </button>
          <div class="menu-row-2">
            <button id="m-compendium" class="comic-btn dark" type="button">📖 KOMPENDIUM</button>
            <button id="m-settings" class="comic-btn dark" type="button">⚙ SETTINGS</button>
          </div>
        </div>

        <div class="meta-footer">
          Runs: ${meta.totalRuns} · Siege: ${meta.totalWins} · Kills: ${meta.totalKills} · Charaktere: ${meta.unlockedChars.length}/4
        </div>
      </div>
    `;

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
      this.cb.onStartRun('vex', getDailySeedText(), true);
    });
    document.getElementById('m-compendium')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.showCompendium(meta);
    });
    document.getElementById('m-settings')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.returnToPause = false;
      this.showSettings(meta, null);
    });
  }

  showCharSelect(meta: MetaSaveData): void {
    if (!meta.unlockedChars.includes(this.selectedChar)) {
      this.selectedChar = 'vex';
    }
    this.layer.classList.remove('hidden', 'modal-dim');
    const cardsHtml = CHARACTER_ORDER.map((cid) => {
      const c = CHARACTERS[cid];
      const unlocked = meta.unlockedChars.includes(cid);
      const selected = cid === this.selectedChar;
      return `
        <button class="char-card ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-cid="${cid}" type="button">
          <div class="char-card-top">
            ${charAvatarSvg(cid)}
            <div>
              <div class="char-name">${unlocked ? c.name : '???'}</div>
              <div class="char-role">${c.role}</div>
            </div>
          </div>
          ${
            unlocked
              ? `<div class="char-stats">
                   ${c.onlyShieldHearts ? `🛡 ${c.shieldHearts} Schild` : `❤ ${c.redHeartContainers}${c.shieldHearts ? ` + 🛡${c.shieldHearts}` : ''}`}
                   · DMG ${c.damage.toFixed(1)} · SPD ${c.moveSpeed}
                 </div>`
              : `<div class="char-unlock">🔒 ${c.unlockText}</div>`
          }
        </button>
      `;
    }).join('');

    const cur = CHARACTERS[this.selectedChar];
    this.layer.innerHTML = `
      <div class="screen-card">
        <div class="screen-header">
          <h2 class="screen-title">FORSCHER WÄHLEN</h2>
          <button id="m-back-title" class="back-btn" type="button">← ZURÜCK</button>
        </div>

        <div class="char-grid">${cardsHtml}</div>

        <div class="speech-bubble" style="max-width:100%;font-size:12px;">
          <strong>${cur.name}:</strong> ${cur.description}
        </div>

        <div class="seed-row">
          <input id="seed-input" class="seed-input" type="text" maxlength="12" value="${this.customSeed}" placeholder="RUN-SEED" aria-label="Run Seed" />
          <button id="btn-rand-seed" class="back-btn" type="button">🎲 NEU</button>
        </div>

        <button id="m-launch-run" class="comic-btn primary" type="button">
          🌀 INS PORTAL SPRINGEN!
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
        if (!meta.unlockedChars.includes(cid)) return;
        this.cb.onUiClick();
        this.selectedChar = cid;
        this.showCharSelect(meta);
      });
    });
    const seedEl = document.getElementById('seed-input') as HTMLInputElement;
    seedEl?.addEventListener('input', () => {
      this.customSeed = seedEl.value.toUpperCase();
    });
    document.getElementById('btn-rand-seed')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.customSeed = randomSeedText();
      seedEl.value = this.customSeed;
    });
    document.getElementById('m-launch-run')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.cb.onStartRun(this.selectedChar, seedEl.value || randomSeedText(), false);
    });
  }

  showCompendium(meta: MetaSaveData): void {
    this.layer.classList.remove('hidden', 'modal-dim');
    const seenItems = new Set(meta.seenItems);
    const seenEnemies = new Set(meta.seenEnemies);

    let listHtml = '';
    if (this.compTab === 'items') {
      const all = [
        ...PASSIVE_ITEMS.map((p) => ({
          id: p.id,
          icon: p.icon,
          name: p.name,
          desc: p.subtitle,
          tag: p.weaponOverride ? 'MEGA' : 'PASSIV',
        })),
        ...ACTIVE_ITEMS.map((a) => ({
          id: a.id,
          icon: a.icon,
          name: a.name,
          desc: `${a.subtitle} (${a.maxCharge} Räume)`,
          tag: 'AKTIV',
        })),
      ];
      listHtml = all
        .map((it) => {
          const found = seenItems.has(it.id);
          return `
            <div class="comp-item">
              <div class="comp-ico">${found ? it.icon : '❓'}</div>
              <div class="comp-meta">
                <div class="comp-title">${found ? it.name : 'Unentdecktes Artefakt'}</div>
                <div class="comp-desc">${found ? it.desc : 'Finde dieses Item in einer Dimension.'}</div>
              </div>
              <span class="comp-tag">${it.tag}</span>
            </div>
          `;
        })
        .join('');
    } else if (this.compTab === 'chips') {
      listHtml = CHIPS.map(
        (c) => `
          <div class="comp-item">
            <div class="comp-ico">${c.icon}</div>
            <div class="comp-meta">
              <div class="comp-title">${c.name}</div>
              <div class="comp-desc">${c.subtitle}</div>
            </div>
            <span class="comp-tag">CHIP</span>
          </div>
        `
      ).join('');
    } else {
      listHtml = Object.values(ENEMY_DEFS)
        .map((e) => {
          const found = seenEnemies.has(e.kind);
          return `
            <div class="comp-item">
              <div class="comp-ico">${found ? e.icon : '❓'}</div>
              <div class="comp-meta">
                <div class="comp-title">${found ? e.name : 'Unbekannte Anomalie'}</div>
                <div class="comp-desc">${found ? e.desc : 'Begegne dieser Kreatur im Multiversum.'}</div>
              </div>
              <span class="comp-tag">${e.isBoss ? 'BOSS' : `DIM ${e.dimensions[0]}`}</span>
            </div>
          `;
        })
        .join('');
    }

    this.layer.innerHTML = `
      <div class="screen-card">
        <div class="screen-header">
          <h2 class="screen-title">KOMPENDIUM</h2>
          <button id="m-back-comp" class="back-btn" type="button">← ZURÜCK</button>
        </div>

        <div class="tab-bar">
          <button class="tab-btn ${this.compTab === 'items' ? 'active' : ''}" data-tab="items" type="button">
            ITEMS (${meta.seenItems.length}/${PASSIVE_ITEMS.length + ACTIVE_ITEMS.length})
          </button>
          <button class="tab-btn ${this.compTab === 'chips' ? 'active' : ''}" data-tab="chips" type="button">
            CHIPS (${CHIPS.length})
          </button>
          <button class="tab-btn ${this.compTab === 'enemies' ? 'active' : ''}" data-tab="enemies" type="button">
            MONSTER (${meta.seenEnemies.length}/${Object.keys(ENEMY_DEFS).length})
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
        this.compTab = btn.dataset.tab as 'items' | 'chips' | 'enemies';
        this.showCompendium(meta);
      });
    });
  }

  showSettings(meta: MetaSaveData, activeGame: GameEngine | null): void {
    const s = meta.settings;
    this.layer.classList.remove('hidden');
    this.layer.classList.toggle('modal-dim', this.returnToPause);

    const row = (key: keyof GameSettings, name: string, desc: string, val: boolean) => `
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
        ${row('leftHanded', 'Linkshänder-Layout', 'Spiegelt Move-Stick & Action-Buttons horizontal', s.leftHanded)}
        ${row('sfxEnabled', 'Sound-Effekte (SFX)', 'Plasma-Zaps, Explosionen & Cartoon-Sounds', s.sfxEnabled)}
        ${row('musicEnabled', 'Synth-Soundtrack', 'Dynamische Sci-Fi-Dungeon- & Boss-Musik', s.musicEnabled)}
        ${row('hapticsEnabled', 'Handy-Vibration', 'Haptik bei Treffern, Blink & Explosionen', s.hapticsEnabled)}
        ${row('wobbleEnabled', 'Cartoon-Wobble (8 FPS)', 'Handgezeichneter Adult-Swim-Linienstil', s.wobbleEnabled)}
      </div>
    `;

    document.getElementById('m-back-set')?.addEventListener('click', () => {
      this.cb.onUiClick();
      if (this.returnToPause && activeGame) this.showPause(activeGame);
      else this.showTitle(meta);
    });

    this.layer.querySelectorAll<HTMLButtonElement>('.pill-switch').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.key as keyof GameSettings;
        meta.settings[key] = !meta.settings[key];
        this.cb.onSettingsChanged(meta.settings);
        this.cb.onUiClick();
        this.showSettings(meta, activeGame);
      });
    });
  }

  showPause(game: GameEngine): void {
    const p = game.player;
    this.layer.classList.remove('hidden');
    this.layer.classList.add('modal-dim');

    const passiveChips = p.passiveIds.length
      ? p.passiveIds
          .map((id) => {
            const it = PASSIVE_BY_ID[id];
            return it ? `<span class="pause-item-chip">${it.icon} ${it.name}</span>` : '';
          })
          .join('')
      : `<span class="setting-desc">Noch keine passiven Items eingesammelt.</span>`;

    this.layer.innerHTML = `
      <div class="screen-card">
        <div class="screen-header">
          <h2 class="screen-title">PAUSE · ${game.floor.code}</h2>
          <span class="comp-tag">SEED: ${game.seedText}</span>
        </div>

        <div class="stats-grid">
          <div class="stat-box"><div class="stat-label">Schaden</div><div class="stat-val">${p.damage.toFixed(1)}</div></div>
          <div class="stat-box"><div class="stat-label">Feuerrate</div><div class="stat-val">${p.fireRate.toFixed(1)}/s</div></div>
          <div class="stat-box"><div class="stat-label">Tempo</div><div class="stat-val">${Math.round(p.moveSpeed)}</div></div>
          <div class="stat-box"><div class="stat-label">Glück / Score</div><div class="stat-val">${p.luck} · ${game.score}</div></div>
        </div>

        <div>
          <div class="stat-label" style="margin-bottom:5px;">Aktive Mutationen & Synergien (${p.passiveIds.length})</div>
          <div class="pause-items-wrap">${passiveChips}</div>
        </div>

        <button id="p-resume" class="comic-btn primary" type="button">▶ WEITERSPIELEN</button>
        <div class="menu-row-2">
          <button id="p-settings" class="comic-btn dark" type="button">⚙ SETTINGS</button>
          <button id="p-quit" class="comic-btn danger" type="button">✕ HAUPTMENÜ</button>
        </div>
      </div>
    `;

    document.getElementById('p-resume')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.cb.onResumePaused();
    });
    document.getElementById('p-settings')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.returnToPause = true;
      this.showSettings(game.meta, game);
    });
    document.getElementById('p-quit')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.cb.onAbandonRun();
    });
  }

  showRunEnd(summary: RunEndSummary, meta: MetaSaveData): void {
    this.layer.classList.remove('hidden');
    this.layer.classList.add('modal-dim');
    const quote = summary.won ? pickRandom(VICTORY_QUOTES) : pickRandom(DEATH_QUOTES);
    const mins = Math.floor(summary.elapsedSec / 60);
    const secs = String(summary.elapsedSec % 60).padStart(2, '0');
    const unlockHtml = summary.newUnlocks.length
      ? `<div class="speech-bubble" style="background:#b7ff4a;max-width:100%;">
           🎉 FREIGESCHALTET: ${summary.newUnlocks.map((id) => CHARACTERS[id].name).join(', ')}!
         </div>`
      : '';

    this.layer.innerHTML = `
      <div class="screen-card">
        <div class="screen-header">
          <h2 class="screen-title" style="color:${summary.won ? '#9aff4d' : '#ff6b7a'}">
            ${summary.won ? '🏆 MULTIVERSUM GERETTET!' : '💀 ZEITLINIE KOLLABIERT'}
          </h2>
          <span class="comp-tag">${summary.seedText}</span>
        </div>

        <div class="speech-bubble" style="max-width:100%;">${quote}</div>
        ${unlockHtml}

        <div class="stats-grid">
          <div class="stat-box"><div class="stat-label">Score</div><div class="stat-val">${summary.score}</div></div>
          <div class="stat-box"><div class="stat-label">Besiegte Gegner</div><div class="stat-val">${summary.kills}</div></div>
          <div class="stat-box"><div class="stat-label">Laufzeit</div><div class="stat-val">${mins}:${secs}</div></div>
          <div class="stat-box"><div class="stat-label">Items / Loop</div><div class="stat-val">${summary.itemsCount} · +${summary.loopCount}</div></div>
        </div>

        ${
          summary.won
            ? `<button id="end-loop" class="comic-btn primary" type="button">
                 🌀 INSTABILES PORTAL (ENDLOS +${summary.loopCount + 1})
               </button>`
            : ''
        }
        <button id="end-retry" class="comic-btn ${summary.won ? 'accent' : 'primary'}" type="button">
          ↻ NEUER RUN (${CHARACTERS[summary.charId].badge})
        </button>
        <button id="end-home" class="comic-btn dark" type="button">🏠 HAUPTMENÜ</button>
      </div>
    `;

    document.getElementById('end-loop')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.cb.onContinueEndless();
    });
    document.getElementById('end-retry')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.cb.onStartRun(summary.charId, randomSeedText(), false);
    });
    document.getElementById('end-home')?.addEventListener('click', () => {
      this.cb.onUiClick();
      this.showTitle(meta);
    });
  }
}
