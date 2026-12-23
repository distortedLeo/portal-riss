import { CHARACTERS } from '../content/characters';
import { ENEMY_DEFS } from '../content/enemies';
import type { CharacterId, EnemyKind } from '../engine/types';

const INK = '#0c1012';

/**
 * Unified hand-drawn Cartoon-Ink SVG Icon System (replaces ALL inconsistent OS emojis!).
 */
export function svgIcon(key: string, size = 20, color = '#46e83a'): string {
  const s = `width="${size}" height="${size}" viewBox="0 0 32 32" class="ink-ico" aria-hidden="true"`;

  switch (key) {
    case 'portal':
      return `<svg ${s}><ellipse cx="16" cy="16" rx="12" ry="13" fill="#1e9c27" stroke="${INK}" stroke-width="2.6"/><ellipse cx="16" cy="16" rx="8.5" ry="9.5" fill="#46e83a" stroke="${INK}" stroke-width="1.6"/><path d="M10 14c2-5 10-5 12 0 1.5 4-1.5 9-7 9-4 0-6-3-5-6 1-3 5-4 8-2" fill="none" stroke="#c8ff57" stroke-width="2.4" stroke-linecap="round"/></svg>`;
    case 'blink':
      return `<svg ${s}><circle cx="16" cy="16" r="12" fill="#46e83a" stroke="${INK}" stroke-width="2.6"/><path d="M9 16c0-5 5-8 9-6 3 1.5 4 5.5 1.5 8-2 2-6 1.5-6.5-1.5" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="M21 9l4 2-2 4" fill="none" stroke="#d9ff78" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    case 'bomb':
      return `<svg ${s}><circle cx="15" cy="18" r="10" fill="#2d393e" stroke="${INK}" stroke-width="2.6"/><circle cx="12" cy="15" r="2.5" fill="#5b6f78"/><path d="M18 9c2-4 5-4 7-2" fill="none" stroke="#f4cc3e" stroke-width="2.6" stroke-linecap="round"/><circle cx="25" cy="7" r="3" fill="#ff7e29" stroke="${INK}" stroke-width="1.8"/></svg>`;
    case 'coin':
      return `<svg ${s}><circle cx="16" cy="16" r="11.5" fill="#f4cc3e" stroke="${INK}" stroke-width="2.6"/><circle cx="16" cy="16" r="7.5" fill="#ffe77a" stroke="${INK}" stroke-width="1.6"/><path d="M18.5 12.5c-1-1-4-1-4.5 0.5-.5 1.5 4.5 2 4 4-.5 1.5-3.5 2-5 0.5M16 10v12" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/></svg>`;
    case 'key':
      return `<svg ${s}><rect x="9" y="5" width="14" height="22" rx="4" fill="#3ad7f2" stroke="${INK}" stroke-width="2.6"/><rect x="13" y="2" width="6" height="4" rx="1.5" fill="#d7edf2" stroke="${INK}" stroke-width="2"/><path d="M17 9l-5 8h4l-1 6 5-8h-4z" fill="#f4cc3e" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
    case 'flask':
      return `<svg ${s}><rect x="12" y="4" width="8" height="4" rx="1.5" fill="#c7d6db" stroke="${INK}" stroke-width="2.2"/><path d="M12 8h8l6 15a4 4 0 0 1-3.7 5.5H9.7A4 4 0 0 1 6 23z" fill="#d8f7e0" stroke="${INK}" stroke-width="2.5"/><path d="M9 19h14l2.5 5a2 2 0 0 1-1.8 2.8H8.3A2 2 0 0 1 6.5 24z" fill="${color}" stroke="${INK}" stroke-width="1.8"/></svg>`;
    case 'syringe':
      return `<svg ${s}><g transform="rotate(-40 16 16)"><rect x="12" y="8" width="8" height="14" rx="2" fill="#e8f5ec" stroke="${INK}" stroke-width="2.2"/><rect x="13.5" y="13" width="5" height="7.5" fill="${color}"/><path d="M16 22v6M11 8h10M16 4v4M13 4h6" stroke="${INK}" stroke-width="2.3" stroke-linecap="round"/></g></svg>`;
    case 'beam':
      return `<svg ${s}><path d="M5 24L18 4l-2 10h11L13 28l2-10z" fill="${color}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
    case 'ring':
      return `<svg ${s}><circle cx="16" cy="16" r="11" fill="none" stroke="${INK}" stroke-width="6.5"/><circle cx="16" cy="16" r="11" fill="none" stroke="${color}" stroke-width="3.2"/><circle cx="16" cy="16" r="3.5" fill="#d9ff78" stroke="${INK}" stroke-width="1.8"/></svg>`;
    case 'saw':
      return `<svg ${s}><path d="M16 3l3 4 5-1 0 5 4 3-3 4 1 5-5 0-3 4-4-3-5 1 0-5-4-3 3-4-1-5 5 0z" fill="${color}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><circle cx="16" cy="16" r="4.5" fill="#ffe77a" stroke="${INK}" stroke-width="2"/></svg>`;
    case 'eye':
      return `<svg ${s}><path d="M3 16s5-9 13-9 13 9 13 9-5 9-13 9-13-9-13-9z" fill="#fff" stroke="${INK}" stroke-width="2.6"/><circle cx="16" cy="16" r="5.5" fill="${color}" stroke="${INK}" stroke-width="2"/><path d="M14 14l4 4M18 14l-4 4" stroke="${INK}" stroke-width="2" stroke-linecap="round"/></svg>`;
    case 'triple':
      return `<svg ${s}><circle cx="16" cy="8" r="4.2" fill="${color}" stroke="${INK}" stroke-width="2.2"/><circle cx="8.5" cy="21" r="4.2" fill="${color}" stroke="${INK}" stroke-width="2.2"/><circle cx="23.5" cy="21" r="4.2" fill="${color}" stroke="${INK}" stroke-width="2.2"/><path d="M16 12v4M12 18l4-2 4 2" stroke="${INK}" stroke-width="2.2"/></svg>`;
    case 'dna':
      return `<svg ${s}><path d="M9 5c0 8 14 14 14 22M23 5c0 8-14 14-14 22" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M9 5c0 8 14 14 14 22M23 5c0 8-14 14-14 22" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/><path d="M11 10h10M11 22h10" stroke="#ffe77a" stroke-width="2.2"/></svg>`;
    case 'shield':
      return `<svg ${s}><path d="M16 4l10 4v8c0 6.5-4.3 10.6-10 12.5C10.3 26.6 6 22.5 6 16V8z" fill="${color}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M16 8v16" stroke="#ffffff" stroke-width="2" opacity="0.55"/></svg>`;
    case 'heart':
      return `<svg ${s}><path d="M16 27S5.5 20.5 3.5 14C1.8 8.5 5.5 4.5 10 4.5c2.6 0 4.6 1.4 6 3.3 1.4-1.9 3.4-3.3 6-3.3 4.5 0 8.2 4 6.5 9.5C26.5 20.5 16 27 16 27z" fill="${color}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/></svg>`;
    case 'skull':
      return `<svg ${s}><path d="M7 15a9 9 0 1 1 18 0c0 3.5-1.5 5.5-3 6.5V26H10v-4.5C8.5 20.5 7 18.5 7 15z" fill="${color}" stroke="${INK}" stroke-width="2.5"/><circle cx="12.5" cy="15" r="2.6" fill="${INK}"/><circle cx="19.5" cy="15" r="2.6" fill="${INK}"/><path d="M13 22v4M16 22v4M19 22v4" stroke="${INK}" stroke-width="2"/></svg>`;
    case 'dice':
      return `<svg ${s}><rect x="5" y="5" width="22" height="22" rx="5" fill="${color}" stroke="${INK}" stroke-width="2.6"/><circle cx="11" cy="11" r="2.2" fill="#fff" stroke="${INK}" stroke-width="1.2"/><circle cx="21" cy="11" r="2.2" fill="#fff" stroke="${INK}" stroke-width="1.2"/><circle cx="16" cy="16" r="2.2" fill="#fff" stroke="${INK}" stroke-width="1.2"/><circle cx="11" cy="21" r="2.2" fill="#fff" stroke="${INK}" stroke-width="1.2"/><circle cx="21" cy="21" r="2.2" fill="#fff" stroke="${INK}" stroke-width="1.2"/></svg>`;
    case 'magnet':
      return `<svg ${s}><path d="M8 7v10a8 8 0 0 0 16 0V7h-5v10a3 3 0 0 1-6 0V7z" fill="${color}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><rect x="8" y="6" width="5" height="4" fill="#e8f1f2" stroke="${INK}" stroke-width="2"/><rect x="19" y="6" width="5" height="4" fill="#e8f1f2" stroke="${INK}" stroke-width="2"/></svg>`;
    case 'clock':
      return `<svg ${s}><circle cx="16" cy="17" r="10.5" fill="${color}" stroke="${INK}" stroke-width="2.6"/><circle cx="16" cy="17" r="7.5" fill="#fff9e2" stroke="${INK}" stroke-width="1.6"/><path d="M16 12v5l3.5 2.5M13 4h6" stroke="${INK}" stroke-width="2.3" stroke-linecap="round"/></svg>`;
    case 'nuke':
      return `<svg ${s}><circle cx="16" cy="16" r="12" fill="#f4cc3e" stroke="${INK}" stroke-width="2.6"/><path d="M16 16l-6-9a10 10 0 0 1 12 0zM16 16l10 2a10 10 0 0 1-6 8zM16 16l-4 10a10 10 0 0 1-6-8z" fill="${INK}"/><circle cx="16" cy="16" r="3" fill="#f4cc3e" stroke="${INK}" stroke-width="1.6"/></svg>`;
    case 'box':
      return `<svg ${s}><rect x="5" y="7" width="22" height="19" rx="4" fill="${color}" stroke="${INK}" stroke-width="2.6"/><circle cx="16" cy="16" r="4.5" fill="#ef3f51" stroke="${INK}" stroke-width="2.2"/><path d="M5 13h22" stroke="${INK}" stroke-width="2"/></svg>`;
    case 'book':
      return `<svg ${s}><rect x="6" y="4" width="20" height="24" rx="3" fill="${color}" stroke="${INK}" stroke-width="2.5"/><path d="M11 4v24M14 11h8M14 16h6" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    case 'gear':
      return `<svg ${s}><circle cx="16" cy="16" r="7" fill="${color}" stroke="${INK}" stroke-width="2.5"/><path d="M16 3v5M16 24v5M3 16h5M24 16h5M7 7l3.5 3.5M21.5 21.5L25 25M25 7l-3.5 3.5M10.5 21.5L7 25" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><circle cx="16" cy="16" r="3.2" fill="#182124" stroke="${INK}" stroke-width="2"/></svg>`;
    case 'trophy':
      return `<svg ${s}><path d="M9 5h14v7a7 7 0 0 1-14 0z" fill="#f4cc3e" stroke="${INK}" stroke-width="2.5"/><path d="M9 8H5c0 4 2 6 4 6M23 8h4c0 4-2 6-4 6M16 19v5M11 26h10" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/></svg>`;
    case 'calendar':
      return `<svg ${s}><rect x="4" y="6" width="24" height="21" rx="4" fill="#f6f3e3" stroke="${INK}" stroke-width="2.5"/><path d="M4 13h24" stroke="${INK}" stroke-width="2.5"/><rect x="4" y="6" width="24" height="7" rx="3" fill="#ef3f51" stroke="${INK}" stroke-width="2.5"/><path d="M10 3v5M22 3v5" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="M13 21l2.5 2.5L21 17" fill="none" stroke="#1e9c27" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    case 'lock':
      return `<svg ${s}><path d="M10 14v-3a6 6 0 0 1 12 0v3" fill="none" stroke="${INK}" stroke-width="3"/><rect x="7" y="13" width="18" height="14" rx="4" fill="#ff7e29" stroke="${INK}" stroke-width="2.5"/><circle cx="16" cy="20" r="2.5" fill="${INK}"/></svg>`;
    case 'sound_on':
      return `<svg ${s}><path d="M5 12h5l7-6v20l-7-6H5z" fill="#f6f3e3" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M21 11c2 2 2 8 0 10M24.5 8c3.5 4 3.5 12 0 16" fill="none" stroke="#46e83a" stroke-width="2.4" stroke-linecap="round"/></svg>`;
    case 'sound_off':
      return `<svg ${s}><path d="M5 12h5l7-6v20l-7-6H5z" fill="#7c8e94" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M21 12l7 8M28 12l-7 8" stroke="#ef3f51" stroke-width="2.6" stroke-linecap="round"/></svg>`;
    case 'share':
      return `<svg ${s}><circle cx="23" cy="8" r="4" fill="#46e83a" stroke="${INK}" stroke-width="2.2"/><circle cx="9" cy="16" r="4" fill="#f4cc3e" stroke="${INK}" stroke-width="2.2"/><circle cx="23" cy="24" r="4" fill="#3ad7f2" stroke="${INK}" stroke-width="2.2"/><path d="M12.5 14l7-4M12.5 18l7 4" stroke="${INK}" stroke-width="2.4"/></svg>`;
    case 'trinket':
      return `<svg ${s}><polygon points="16,3 27,13 16,29 5,13" fill="${color}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><polygon points="16,8 21,13 16,22 11,13" fill="#ffffff" opacity="0.45"/></svg>`;
    case 'wing':
      return `<svg ${s}><path d="M4 22C7 10 17 5 28 7c-3 5-5 7-9 8 4 1 6 3 7 5-6 3-14 4-22 2z" fill="${color}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
    case 'drone':
      return `<svg ${s}><circle cx="16" cy="16" r="9.5" fill="${color}" stroke="${INK}" stroke-width="2.5"/><circle cx="16" cy="15" r="4.5" fill="#fff" stroke="${INK}" stroke-width="1.8"/><circle cx="16" cy="15" r="1.8" fill="${INK}"/><path d="M16 6.5V3M13 3h6" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    case 'tentacle':
      return `<svg ${s}><path d="M7 27c2-9 10-8 11-16 0.5-4 4-6 7-4-2 5-1 10-6 13-4 2-6 5-6 7z" fill="${color}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="16" cy="16" r="1.8" fill="#fff"/><circle cx="13" cy="21" r="1.6" fill="#fff"/></svg>`;
    case 'stamp':
      return `<svg ${s}><rect x="6" y="18" width="20" height="8" rx="2.5" fill="${color}" stroke="${INK}" stroke-width="2.5"/><path d="M13 18v-5c0-3-2-4-2-6a5 5 0 0 1 10 0c0 2-2 3-2 6v5" fill="#d9e4e8" stroke="${INK}" stroke-width="2.4"/></svg>`;
    case 'glasses':
      return `<svg ${s}><rect x="3" y="11" width="11" height="10" rx="3" fill="${color}" stroke="${INK}" stroke-width="2.5"/><rect x="18" y="11" width="11" height="10" rx="3" fill="${color}" stroke="${INK}" stroke-width="2.5"/><path d="M14 15h4" stroke="${INK}" stroke-width="2.6"/></svg>`;
    case 'pickle':
      return `<svg ${s}><rect x="10" y="3" width="12" height="26" rx="6" fill="#5ec93c" stroke="${INK}" stroke-width="2.5"/><circle cx="14" cy="10" r="1.5" fill="#2e7a19"/><circle cx="18" cy="19" r="1.7" fill="#2e7a19"/><circle cx="14" cy="22" r="1.3" fill="#2e7a19"/></svg>`;
    case 'crown':
      return `<svg ${s}><path d="M4 24L6 10l6 6 4-9 4 9 6-6 2 14z" fill="#f4cc3e" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
    case 'poop':
      return `<svg ${s}><path d="M10 8c0-2 2-2.5 1.5-4.5M16 7c0-2 2-2.5 1.5-4.5M22 8c0-2 2-2.5 1.5-4.5" fill="none" stroke="#9be82a" stroke-width="1.8" stroke-linecap="round"/><ellipse cx="16" cy="24.5" rx="11" ry="4.5" fill="#8c5327" stroke="${INK}" stroke-width="2.4"/><ellipse cx="16" cy="19" rx="8.2" ry="4" fill="#8c5327" stroke="${INK}" stroke-width="2.4"/><path d="M11 16c0-4 3-5.5 5.5-7.5 1.5 2 5 3.5 4.5 7.5z" fill="#8c5327" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M11 23.5c2 0.8 4 0.8 6 0M13 18.5c1.5 0.6 3.5 0.6 5 0" fill="none" stroke="#c4814b" stroke-width="1.8" stroke-linecap="round"/><circle cx="26.5" cy="11.5" r="1.7" fill="${INK}"/><ellipse cx="28" cy="10" rx="1.6" ry="0.9" fill="#d9f4ff" stroke="${INK}" stroke-width="0.7"/></svg>`;
    case 'clone':
      return `<svg ${s}><circle cx="12" cy="14" r="6.5" fill="#3ad7f2" opacity="0.65" stroke="${INK}" stroke-width="2.2"/><path d="M6 27c1-5 11-5 12 0z" fill="#3ad7f2" opacity="0.65" stroke="${INK}" stroke-width="2.2"/><circle cx="20.5" cy="14.5" r="6.8" fill="${color}" stroke="${INK}" stroke-width="2.4"/><path d="M14 27.5c1.2-5.5 11.8-5.5 13 0z" fill="#f3f7f4" stroke="${INK}" stroke-width="2.4"/><circle cx="18.3" cy="14" r="1.8" fill="#fff" stroke="${INK}" stroke-width="1.1"/><circle cx="22.8" cy="14" r="1.8" fill="#fff" stroke="${INK}" stroke-width="1.1"/><path d="M14 7l3-3 3 3" fill="none" stroke="#d8ff57" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    case 'vortex':
      return `<svg ${s}><circle cx="16" cy="16" r="12.5" fill="#230b38" stroke="${INK}" stroke-width="2.5"/><path d="M16 5a11 11 0 0 1 10 15.5M26 20a11 11 0 0 1-19.5-1M6.5 19A11 11 0 0 1 16 5" fill="none" stroke="#c46bff" stroke-width="2.6" stroke-linecap="round"/><path d="M16 8.5a7.5 7.5 0 0 1 6.2 11.2M10 12.2a7.5 7.5 0 0 0 6 11.3" fill="none" stroke="#3ad7f2" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="16" r="4.2" fill="#07040d" stroke="#ffe03d" stroke-width="2"/><circle cx="8" cy="8" r="1.4" fill="#ffe03d"/><circle cx="25" cy="9" r="1.2" fill="#fff"/></svg>`;
    case 'boots':
      return `<svg ${s}><path d="M8 26l-3 3M13 26l-2 4M20 26l2 4" stroke="#3ad7f2" stroke-width="2.4" stroke-linecap="round"/><path d="M8 6h9v11l7 2.5a3.5 3.5 0 0 1 2.2 3.3V26H6v-6.5L8 16z" fill="${color}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M7 22h19" stroke="#ffe03d" stroke-width="2.4"/><path d="M10 10h5M10 13.5h5" stroke="#ffffff" stroke-width="2" stroke-linecap="round"/></svg>`;
    case 'prism':
      return `<svg ${s}><path d="M3 18l9-3" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/><path d="M20 12l9-4" stroke="#ff2e63" stroke-width="2.4" stroke-linecap="round"/><path d="M21 15l9-1" stroke="#ffe03d" stroke-width="2.4" stroke-linecap="round"/><path d="M21.5 18l8.5 2.5" stroke="#46e83a" stroke-width="2.4" stroke-linecap="round"/><path d="M20.5 21l8.5 5" stroke="#3ad7f2" stroke-width="2.4" stroke-linecap="round"/><polygon points="15,5 25,25 5,25" fill="#d8fbff" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><polygon points="15,9 21,23 14,23" fill="#c46bff" opacity="0.45"/></svg>`;
    case 'question':
      return `<svg ${s}><circle cx="16" cy="16" r="12" fill="#2b3a40" stroke="${INK}" stroke-width="2.5"/><path d="M12.5 12a3.8 3.8 0 0 1 7.2 1.2c0 2.5-3.7 3-3.7 5.5" fill="none" stroke="#98adb3" stroke-width="2.8" stroke-linecap="round"/><circle cx="16" cy="23" r="1.8" fill="#98adb3"/></svg>`;
    default:
      return `<svg ${s}><circle cx="16" cy="16" r="11" fill="${color}" stroke="${INK}" stroke-width="2.5"/><circle cx="12.5" cy="12.5" r="3" fill="#fff" opacity="0.65"/></svg>`;
  }
}

/**
 * Character Portrait SVG (supports locked silhouette mode + distinct Rick & Morty parody art!)
 */
export function characterPortraitSvg(id: CharacterId, locked = false, size = 40): string {
  const c = CHARACTERS[id];
  const s = `width="${size}" height="${size}" viewBox="0 0 44 44" class="char-avatar"`;
  if (locked) {
    return `<svg ${s}>
      <rect width="44" height="44" rx="9" fill="#101719"/>
      <g fill="#263338" stroke="${INK}" stroke-width="2">
        ${
          id === 'gurkvex'
            ? '<rect x="14" y="6" width="16" height="32" rx="8"/>'
            : id === 'drone09'
              ? '<rect x="10" y="9" width="24" height="25" rx="6"/>'
              : id === 'ferris_9000'
                ? '<ellipse cx="22" cy="24" rx="14" ry="10"/><circle cx="10" cy="14" r="5"/><circle cx="34" cy="14" r="5"/>'
                : id === 'cosmo_klaus'
                  ? '<circle cx="22" cy="19" r="14"/>'
                  : '<circle cx="22" cy="21" r="12"/>'
        }
      </g>
      <text x="22" y="27" text-anchor="middle" fill="#6f878f" font-family="Bungee,sans-serif" font-size="16">?</text>
    </svg>`;
  }

  if (id === 'cosmo_klaus') {
    const hair = c?.hairColor ?? '#e639b8';
    const skin = c?.skinColor ?? '#f2cfa9';
    return `<svg ${s}>
      <rect width="44" height="44" rx="9" fill="#211030"/>
      <path d="M8 41c3-8 25-8 28 0z" fill="#ff2e63" stroke="${INK}" stroke-width="2.2"/>
      <path d="M13 41c2-6 5-6 6 0M19 41c2-6 5-6 6 0M25 41c2-6 5-6 6 0" fill="#ffe03d" opacity="0.9"/>
      <path d="M16 41c2-5 4-5 5 0M23 41c2-5 4-5 5 0" fill="#3ad7f2" opacity="0.9"/>
      <polygon points="22,2 27,8 35,5 33,12 41,14 36,20 40,26 32,27 33,31 11,31 12,27 4,26 8,20 3,14 11,12 9,5 17,8" fill="${hair}" stroke="${INK}" stroke-width="2.1" stroke-linejoin="round"/>
      <circle cx="13" cy="12" r="3" fill="#ff8ce6" opacity="0.65"/>
      <circle cx="30" cy="11" r="2.6" fill="#ff8ce6" opacity="0.65"/>
      <ellipse cx="22" cy="24" rx="9.5" ry="10" fill="${skin}" stroke="${INK}" stroke-width="2.3"/>
      <circle cx="17" cy="22.5" r="5" fill="#fff7ff" stroke="#ffe03d" stroke-width="2.1"/>
      <circle cx="27" cy="22.5" r="5" fill="#fff7ff" stroke="#ffe03d" stroke-width="2.1"/>
      <circle cx="17" cy="22.5" r="5" fill="none" stroke="${INK}" stroke-width="1.2"/>
      <circle cx="27" cy="22.5" r="5" fill="none" stroke="${INK}" stroke-width="1.2"/>
      <path d="M22 22.5h0.1" stroke="#ffe03d" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M17 19a3.5 3.5 0 1 1-3.2 4.8 2.2 2.2 0 1 1 3.7 0.2 1.1 1.1 0 1 1-1.3-1.4" fill="none" stroke="#c46bff" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M27 19a3.5 3.5 0 1 0 3.2 4.8 2.2 2.2 0 1 0-3.7 0.2 1.1 1.1 0 1 0 1.3-1.4" fill="none" stroke="#3ad7f2" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M18 30.2q4 2.6 8 0" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="22" cy="37.5" r="3.4" fill="#ffe03d" stroke="${INK}" stroke-width="1.5"/>
      <path d="M22 34.4v6.2M22 37.5l-2.1 2.1M22 37.5l2.1 2.1" stroke="${INK}" stroke-width="1.1"/>
    </svg>`;
  }

  if (id === 'ferris_9000') {
    const shell = c?.coatColor ?? '#eb4b20';
    return `<svg ${s}>
      <rect width="44" height="44" rx="9" fill="#132229"/>
      <path d="M10 31l-6 5M13 34l-5 6M34 31l6 5M31 34l5 6" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M11 22c-5-2-7-7-5-12l4 5 3-4c2 4 0 8-2 11z" fill="#ff5a1f" stroke="${INK}" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M33 22c5-2 7-7 5-12l-4 5-3-4c-2 4 0 8 2 11z" fill="#ff5a1f" stroke="${INK}" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M7.5 14l2.5 3M36.5 14l-2.5 3" stroke="#3ad7f2" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M17 19l-2-7M27 19l2-7" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M17 19l-2-7M27 19l2-7" stroke="#ff7b3b" stroke-width="1.2" stroke-linecap="round"/>
      <ellipse cx="22" cy="27" rx="13.5" ry="10" fill="${shell}" stroke="${INK}" stroke-width="2.5"/>
      <path d="M13 23q9-5 18 0" fill="none" stroke="#ff9457" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="19" y="29" width="6" height="3.2" rx="1.5" fill="#3ad7f2" stroke="${INK}" stroke-width="1.3"/>
      <rect x="10.5" y="8" width="8.5" height="6" rx="2.8" fill="#3ad7f2" stroke="${INK}" stroke-width="2"/>
      <rect x="25" y="8" width="8.5" height="6" rx="2.8" fill="#3ad7f2" stroke="${INK}" stroke-width="2"/>
      <circle cx="13.5" cy="10.5" r="1.2" fill="#ffffff"/>
      <circle cx="28" cy="10.5" r="1.2" fill="#ffffff"/>
      <path d="M17 26.5q5 2.4 10 0" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  }

  if (id === 'gurkvex') {
    return `<svg ${s}>
      <rect width="44" height="44" rx="9" fill="#172919"/>
      <rect x="13" y="5" width="18" height="34" rx="9" fill="#5ec93c" stroke="${INK}" stroke-width="2.6"/>
      <circle cx="16" cy="10" r="1.6" fill="#32801e"/><circle cx="27" cy="30" r="1.8" fill="#32801e"/>
      <circle cx="18.5" cy="18" r="3.6" fill="#fff" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="25.5" cy="18" r="3.6" fill="#fff" stroke="${INK}" stroke-width="1.6"/>
      <path d="M17.5 17l2 2M19.5 17l-2 2M24.5 17l2 2M26.5 17l-2 2" stroke="${INK}" stroke-width="1.3"/>
      <path d="M15 13l7 2 7-2" fill="none" stroke="#246317" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M17 26q5-2.5 10 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;
  }

  if (id === 'drone09') {
    return `<svg ${s}>
      <rect width="44" height="44" rx="9" fill="#152429"/>
      <path d="M22 4v5" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="22" cy="4" r="2.5" fill="#3ad7f2" stroke="${INK}" stroke-width="1.5"/>
      <rect x="9" y="10" width="26" height="25" rx="6" fill="#9fb8c0" stroke="${INK}" stroke-width="2.6"/>
      <rect x="13" y="16" width="18" height="7.5" rx="3" fill="#3ad7f2" stroke="${INK}" stroke-width="2"/>
      <path d="M16 29h12" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;
  }

  if (id === 'milo') {
    return `<svg ${s}>
      <rect width="44" height="44" rx="9" fill="#242014"/>
      <path d="M10 39c2-7 22-7 24 0" fill="#f5d245" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="22" cy="19" r="12" fill="${c.hairColor}" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="22" cy="23" r="10.5" fill="${c.skinColor}" stroke="${INK}" stroke-width="2.4"/>
      <path d="M11 21c1-9 21-9 22 0c-5-4-17-4-22 0z" fill="${c.hairColor}" stroke="${INK}" stroke-width="2"/>
      <circle cx="18" cy="23" r="3.4" fill="#fff" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="26" cy="23" r="3.4" fill="#fff" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="18" cy="23" r="1.2" fill="${INK}"/><circle cx="26" cy="23" r="1.2" fill="${INK}"/>
      <ellipse cx="22" cy="29.5" rx="2.6" ry="2.2" fill="#2e1b18"/>
      <path d="M33 15c2 3 2 5 0 6s-2-3 0-6z" fill="#57e3ff" stroke="${INK}" stroke-width="1.2"/>
    </svg>`;
  }

  // Prof. Vex (spiky Rick-style hair, unibrow, star pupils, green drool!)
  return `<svg ${s}>
    <rect width="44" height="44" rx="9" fill="#172421"/>
    <path d="M10 40c2-7 22-7 24 0" fill="#f3f7f4" stroke="${INK}" stroke-width="2.4"/>
    <polygon points="22,3 26,11 35,7 31,15 39,18 32,23 35,28 9,28 12,23 5,18 13,15 9,7 18,11" fill="${c.hairColor}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <ellipse cx="22" cy="24" rx="10" ry="11" fill="${c.skinColor}" stroke="${INK}" stroke-width="2.4"/>
    <circle cx="18" cy="23" r="3.6" fill="#fff" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="26" cy="23" r="3.6" fill="#fff" stroke="${INK}" stroke-width="1.6"/>
    <path d="M17 22l2 2M19 22l-2 2M25 22l2 2M27 22l-2 2" stroke="${INK}" stroke-width="1.4"/>
    <path d="M14 18.5q8 2.5 16 0" fill="none" stroke="${c.hairColor}" stroke-width="3" stroke-linecap="round"/>
    <path d="M18 30q4-1 8 0" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <path d="M24 30c0 4 3 5 3 2s-2-2-3-2z" fill="#8dff3d" stroke="${INK}" stroke-width="1.3"/>
  </svg>`;
}

/**
 * Real matching cartoon monster SVG for the Compendium & Death Dossier (no OS animal emojis!).
 */
export function enemyPortraitSvg(kind: EnemyKind, size = 34): string {
  const def = ENEMY_DEFS[kind];
  const s = `width="${size}" height="${size}" viewBox="0 0 36 36" class="ink-ico"`;
  const fill = def.primaryColor;
  const acc = def.accentColor;

  if (kind === 'puke_hydra') {
    return `<svg ${s}>
      <path d="M13 28c-3-4-5-8-5-12M18 27V12M23 28c3-4 5-8 5-12" fill="none" stroke="${INK}" stroke-width="5.2" stroke-linecap="round"/>
      <path d="M13 28c-3-4-5-8-5-12M18 27V12M23 28c3-4 5-8 5-12" fill="none" stroke="${fill}" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="18" cy="30" rx="9" ry="4.5" fill="${fill}" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="8" cy="14" r="5.5" fill="#7cff47" stroke="${INK}" stroke-width="2"/>
      <circle cx="18" cy="10" r="6" fill="#ff52c8" stroke="${INK}" stroke-width="2"/>
      <circle cx="28" cy="14" r="5.5" fill="#3ad7f2" stroke="${INK}" stroke-width="2"/>
      <circle cx="6.6" cy="13.2" r="2.2" fill="#fff" stroke="${INK}" stroke-width="1.2"/><circle cx="9.6" cy="13.8" r="1.4" fill="#fff" stroke="${INK}" stroke-width="1.1"/>
      <circle cx="16.2" cy="9.2" r="2.4" fill="#fff" stroke="${INK}" stroke-width="1.2"/><circle cx="20.1" cy="9.8" r="1.5" fill="#fff" stroke="${INK}" stroke-width="1.1"/>
      <circle cx="26.4" cy="13.6" r="1.5" fill="#fff" stroke="${INK}" stroke-width="1.1"/><circle cx="29.4" cy="13.2" r="2.2" fill="#fff" stroke="${INK}" stroke-width="1.2"/>
      <path d="M16 14c0 3 2 5 2 5s2-2 2-5" fill="#ffe03d" stroke="${INK}" stroke-width="1.2"/>
      <circle cx="8" cy="20" r="1.6" fill="#ff2e63"/><circle cx="28" cy="20" r="1.6" fill="#c8ff57"/>
    </svg>`;
  }
  if (kind === 'poop_golem') {
    return `<svg ${s}>
      <path d="M11 8c0-2 2-2.5 1.5-4.5M18 6.5c0-2 2-2.5 1.5-4.5M25 8c0-2 2-2.5 1.5-4.5" fill="none" stroke="#9be82a" stroke-width="1.7" stroke-linecap="round"/>
      <ellipse cx="18" cy="28" rx="12.5" ry="5.5" fill="#8c5327" stroke="${INK}" stroke-width="2.4"/>
      <ellipse cx="18" cy="21" rx="9.5" ry="5" fill="#8c5327" stroke="${INK}" stroke-width="2.4"/>
      <path d="M12 17c0-4.5 3.5-6.5 6.5-8.5 1.8 2.2 5.5 4 5.5 8.5z" fill="#8c5327" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="14.5" cy="20.5" r="2.5" fill="#ffe03d" stroke="${INK}" stroke-width="1.4"/>
      <circle cx="21.5" cy="20.5" r="2.5" fill="#ffe03d" stroke="${INK}" stroke-width="1.4"/>
      <circle cx="14.5" cy="20.5" r="1" fill="${INK}"/><circle cx="21.5" cy="20.5" r="1" fill="${INK}"/>
      <path d="M11.5 17.2l5.5 2.2M24.5 17.2l-5.5 2.2" stroke="${INK}" stroke-width="2.3" stroke-linecap="round"/>
      <path d="M13.5 26.8q4.5-2.6 9 0" fill="none" stroke="${INK}" stroke-width="2.1" stroke-linecap="round"/>
      <circle cx="7.5" cy="11.5" r="1.6" fill="${INK}"/><circle cx="28.5" cy="12" r="1.6" fill="${INK}"/>
    </svg>`;
  }
  if (kind === 'lsd_eyeball') {
    return `<svg ${s}>
      <path d="M12 27c-2 4-1 6-3 7M18 28c0 4 1 5 0 7M24 27c2 4 1 6 3 7" fill="none" stroke="#ff5299" stroke-width="3" stroke-linecap="round"/>
      <circle cx="18" cy="16" r="12.5" fill="#fffaf0" stroke="${INK}" stroke-width="2.4"/>
      <path d="M7 13l4 1M9 21l3-2M29 12l-4 1.5M27 21l-3-2" stroke="#ef3f51" stroke-width="1.3" stroke-linecap="round"/>
      <circle cx="18" cy="16" r="7.5" fill="#ff2e63" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="18" cy="16" r="5.4" fill="#ffe03d"/>
      <circle cx="18" cy="16" r="3.6" fill="#3ad7f2"/>
      <circle cx="18" cy="16" r="1.8" fill="${INK}"/>
      <circle cx="15.8" cy="13.8" r="1.5" fill="#ffffff"/>
    </svg>`;
  }
  if (kind === 'sarcasm_bot') {
    return `<svg ${s}>
      <path d="M18 9l-3-4 6-3" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="21" cy="2.5" r="1.8" fill="#ff4757" stroke="${INK}" stroke-width="1.2"/>
      <path d="M13 28v5M23 28v5" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>
      <rect x="5" y="9" width="26" height="20" rx="4.5" fill="#70828a" stroke="${INK}" stroke-width="2.4"/>
      <rect x="8.5" y="12.5" width="16.5" height="13" rx="2" fill="#102429" stroke="${INK}" stroke-width="1.8"/>
      <path d="M11 18h4M18.5 18h4M14 22h5.5" stroke="#73ffba" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M24 13l-4 4 2 2" fill="none" stroke="#ffffff" stroke-width="1.2" opacity="0.8"/>
      <circle cx="27.8" cy="16" r="1.5" fill="#f4cc3e"/><circle cx="27.8" cy="21" r="1.5" fill="#ef3f51"/>
    </svg>`;
  }
  if (kind === 'acid_spitter') {
    return `<svg ${s}>
      <ellipse cx="18" cy="24.5" rx="11.5" ry="7.2" fill="${acc}" stroke="${INK}" stroke-width="2.2"/>
      <path d="M10.5 24c2 2.2 6 2.8 10 2" fill="none" stroke="#ffb833" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M9 11l2-4.5 3.5 3 3.5-4.5 3.5 4.5 3.5-3 2 4.5" fill="#7bb818" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <ellipse cx="18" cy="15.5" rx="12.5" ry="9.2" fill="${fill}" stroke="${INK}" stroke-width="2.3"/>
      <circle cx="9.2" cy="15.5" r="2.1" fill="#ffe052" stroke="${INK}" stroke-width="1.3"/>
      <circle cx="27" cy="14.5" r="1.9" fill="#ffe052" stroke="${INK}" stroke-width="1.3"/>
      <circle cx="18.2" cy="9.2" r="1.7" fill="#d8ff57" stroke="${INK}" stroke-width="1.2"/>
      <circle cx="12.5" cy="11.8" r="4.5" fill="#ffffff" stroke="${INK}" stroke-width="1.9"/>
      <path d="M11.3 10.6l2.4 2.4M13.7 10.6l-2.4 2.4" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="23.5" cy="12.6" r="3.2" fill="#ffffff" stroke="${INK}" stroke-width="1.8"/>
      <path d="M22.6 11.7l1.8 1.8M24.4 11.7l-1.8 1.8" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>
      <ellipse cx="18" cy="20.2" rx="7.6" ry="4.4" fill="#210c14" stroke="${INK}" stroke-width="2"/>
      <path d="M13 17l1.2 2.4 1.2-2.2M20.6 17.2l1.2 2.2 1.2-2.4" fill="#ffffff" stroke="${INK}" stroke-width="0.9" stroke-linejoin="round"/>
      <path d="M13.5 21.5c-1.5 3.5-0.8 8 1.2 11.5 1.8 1.2 4.8 1.2 6.6 0 2-3.5 2.7-8 1.2-11.5-1.5 1.4-7.5 1.4-9 0z" fill="#7cff47" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M16.5 23.2c-0.6 2.8-0.3 6 0.6 8.2" fill="none" stroke="#d8ff78" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="19.8" cy="27.2" r="1.4" fill="#ff7e29" stroke="${INK}" stroke-width="0.9"/>
      <circle cx="11.2" cy="30.5" r="1.8" fill="#7cff47" stroke="${INK}" stroke-width="1.3"/>
      <circle cx="25.2" cy="29.5" r="1.5" fill="#c8ff57" stroke="${INK}" stroke-width="1.2"/>
    </svg>`;
  }
  if (kind === 'beaker_lobber') {
    return `<svg ${s}>
      <path d="M4 34c1-4.8 14-4.8 15 0z" fill="#eef5f2" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M18.5 27.5c4.5-0.2 6.5-2.5 7-6.5" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linecap="round"/>
      <path d="M18.5 27.5c4.5-0.2 6.5-2.5 7-6.5" fill="none" stroke="${fill}" stroke-width="2.2" stroke-linecap="round"/>
      <rect x="4" y="13" width="15.5" height="16.5" rx="5.2" fill="${fill}" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="9" cy="19.5" r="3.3" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>
      <circle cx="15.5" cy="19.2" r="2.4" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>
      <circle cx="9.8" cy="19.2" r="1.2" fill="${INK}"/>
      <circle cx="16.1" cy="19" r="1" fill="${INK}"/>
      <path d="M6.2 15.6l4.8 1.5M18 15.8l-4 1.4" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M7.5 25q4.2 3.2 8.4-0.4z" fill="#ffffff" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M22 7.5c0-1.6 1.6-2 1.2-3.8M26.5 6.5c0-1.6 1.6-2 1.2-3.8M30.5 8c0-1.5 1.4-1.8 1-3.4" fill="none" stroke="#9be82a" stroke-width="1.6" stroke-linecap="round"/>
      <ellipse cx="25.8" cy="19.2" rx="7.6" ry="3.3" fill="#8c5327" stroke="${INK}" stroke-width="2"/>
      <ellipse cx="25.8" cy="15.3" rx="5.6" ry="2.8" fill="#8c5327" stroke="${INK}" stroke-width="2"/>
      <path d="M22.2 13.5c0-3 2.4-4.2 4-5.5 1.1 1.6 3.4 2.7 3.2 5.5z" fill="#8c5327" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M22.2 18.8c1.6 0.6 3.2 0.6 4.6 0M23.5 15c1.2 0.5 2.4 0.5 3.6 0" fill="none" stroke="#c4814b" stroke-width="1.4" stroke-linecap="round"/>
      <ellipse cx="16.2" cy="7.3" rx="1.6" ry="0.9" fill="#d9f4ff" stroke="${INK}" stroke-width="0.7"/>
      <ellipse cx="18.8" cy="7.3" rx="1.6" ry="0.9" fill="#d9f4ff" stroke="${INK}" stroke-width="0.7"/>
      <circle cx="17.5" cy="8.5" r="1.4" fill="${INK}"/>
      <ellipse cx="31.3" cy="12" rx="1.5" ry="0.85" fill="#d9f4ff" stroke="${INK}" stroke-width="0.7"/>
      <ellipse cx="33.7" cy="12" rx="1.5" ry="0.85" fill="#d9f4ff" stroke="${INK}" stroke-width="0.7"/>
      <circle cx="32.5" cy="13.2" r="1.4" fill="${INK}"/>
    </svg>`;
  }
  if (kind === 'slime_hive') {
    return `<svg ${s}>
      <ellipse cx="18" cy="18" rx="14" ry="15" fill="${fill}" opacity="0.22"/>
      <rect x="7.5" y="6.5" width="21" height="23" rx="4.5" fill="#4a1b78" stroke="${INK}" stroke-width="2.3"/>
      <rect x="9.5" y="9" width="17" height="18" rx="2.5" fill="#8b3de0"/>
      <rect x="11" y="10" width="5.5" height="16" rx="1.5" fill="#c980ff" opacity="0.4"/>
      <path d="M12.5 20.5c-0.5-4.5 2.5-7.5 6.5-7.2 4.2 0.3 6 4 4.2 7.5-1.5 2.8-5.5 3.6-8.2 2.2-1.8-0.9-2.2-1.2-2.5-2.5z" fill="#8dff4d" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="17.8" cy="17.8" r="4.4" fill="#fffaf0" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="18.2" cy="17.8" r="2.2" fill="#ff2e63"/>
      <circle cx="18.2" cy="17.8" r="1.05" fill="${INK}"/>
      <circle cx="16.8" cy="16.4" r="0.9" fill="#ffffff"/>
      <circle cx="12.5" cy="12.5" r="1.8" fill="#f2d6ff" stroke="${INK}" stroke-width="1"/>
      <circle cx="24" cy="14" r="1.4" fill="#d8ff78" stroke="${INK}" stroke-width="0.9"/>
      <circle cx="23.2" cy="23.5" r="2" fill="#f2d6ff" stroke="${INK}" stroke-width="1"/>
      <circle cx="13.5" cy="24.5" r="1.2" fill="#ffffff"/>
      <path d="M11 11v13" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity="0.65"/>
      <path d="M25.5 11.5l-3.5 3.2 1.8 2.8" fill="none" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round" opacity="0.8"/>
      <rect x="5.5" y="3.5" width="25" height="6" rx="2.4" fill="#4f636b" stroke="${INK}" stroke-width="2.2"/>
      <rect x="5.5" y="26.5" width="25" height="6" rx="2.4" fill="#4f636b" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="9" cy="6.5" r="1.1" fill="#c7dce3"/><circle cx="18" cy="6.5" r="1.1" fill="#c7dce3"/><circle cx="27" cy="6.5" r="1.1" fill="#c7dce3"/>
      <circle cx="9" cy="29.5" r="1.1" fill="#c7dce3"/><circle cx="18" cy="29.5" r="1.1" fill="#c7dce3"/><circle cx="27" cy="29.5" r="1.1" fill="#c7dce3"/>
    </svg>`;
  }
  if (kind === 'boss_glibber' || kind === 'boss_glibber_half') {
    return `<svg ${s}><path d="M10 10l3-5 5 4 5-4 3 5z" fill="#f4cc3e" stroke="${INK}" stroke-width="2"/><ellipse cx="18" cy="22" rx="13" ry="10.5" fill="${fill}" stroke="${INK}" stroke-width="2.4"/><circle cx="13" cy="20" r="3" fill="#fff" stroke="${INK}" stroke-width="1.5"/><circle cx="23" cy="20" r="3" fill="#fff" stroke="${INK}" stroke-width="1.5"/><circle cx="13" cy="20" r="1.2" fill="${INK}"/><circle cx="23" cy="20" r="1.2" fill="${INK}"/><path d="M12 26q6 3 12 0" fill="none" stroke="${INK}" stroke-width="2"/></svg>`;
  }
  if (kind === 'boss_kraken') {
    return `<svg ${s}><circle cx="18" cy="14" r="10" fill="${fill}" stroke="${INK}" stroke-width="2.4"/><path d="M9 22c-3 4-2 8 1 9M15 23c0 5-1 8 1 9M21 23c0 5 1 8-1 9M27 22c3 4 2 8-1 9" fill="none" stroke="${fill}" stroke-width="3.5" stroke-linecap="round"/><circle cx="14.5" cy="14" r="3" fill="#fff" stroke="${INK}" stroke-width="1.5"/><circle cx="21.5" cy="14" r="3" fill="#fff" stroke="${INK}" stroke-width="1.5"/><circle cx="14.5" cy="14" r="1.2" fill="${INK}"/><circle cx="21.5" cy="14" r="1.2" fill="${INK}"/></svg>`;
  }
  if (kind === 'boss_cronenberg' || kind === 'flesh_turret') {
    return `<svg ${s}><circle cx="18" cy="18" r="13" fill="${fill}" stroke="${INK}" stroke-width="2.4"/><circle cx="18" cy="18" r="7.5" fill="#fffbe8" stroke="${INK}" stroke-width="2"/><circle cx="18" cy="18" r="3.6" fill="#ef3f51"/><circle cx="18" cy="18" r="1.5" fill="${INK}"/></svg>`;
  }
  if (kind === 'boss_andre') {
    return `<svg ${s}>
      <polygon points="18,1 21,6.5 27,3.2 26.8,9.4 33,9.6 30,15 35,18 30,21 33,26.4 26.8,26.6 27,32.8 21,29.5 18,35 15,29.5 9,32.8 9.2,26.6 3,26.4 6,21 1,18 6,15 3,9.6 9.2,9.4 9,3.2 15,6.5" fill="#d9164d" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
      <polygon points="18,4 20.6,9 26,6.6 25.2,12 30.6,12.8 27.4,17 31.6,20 26.6,21.8 28.4,27 23,25.8 21.8,31.2 18,27.8 14.2,31.2 13,25.8 7.6,27 9.4,21.8 4.4,20 8.6,17 5.4,12.8 10.8,12 10,6.6 15.4,9" fill="#ffe03d"/>
      <circle cx="18" cy="19.5" r="11.5" fill="#29071a" stroke="${INK}" stroke-width="1.6"/>
      <path d="M9 32.5L7.5 25.5l5.5 3h10l5.5-3-1.5 7z" fill="#180d22" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/>
      <polygon points="14.5,29 18,33.2 21.5,29" fill="#ff2e63" stroke="#ffe03d" stroke-width="1"/>
      <polygon points="18,7.5 22,12.5 30,8.5 27.2,15.5 34.2,17.2 28.2,21.2 30.8,25 5.2,25 7.8,21.2 1.8,17.2 8.8,15.5 6,8.5 14,12.5" fill="#1a1029" stroke="${INK}" stroke-width="1.9" stroke-linejoin="round"/>
      <ellipse cx="18" cy="22" rx="9" ry="9.2" fill="#f7cfa9" stroke="${INK}" stroke-width="2"/>
      <polygon points="6.8,16.8 17.6,19.2 16.2,23.2 8.2,21.8" fill="#ff2e63" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/>
      <polygon points="29.4,15.8 18.4,19.2 19.8,23.2 28,21.4" fill="#3ad7f2" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M17.2 19.8h1.6" stroke="${INK}" stroke-width="1.8"/>
      <path d="M9.6 18.2l3.4 3.4M12.5 18.5l1.8 1.8M21.4 18.8l3.2 3.2M24.6 17.6l1.7 1.7" stroke="#ffffff" stroke-width="1.45" stroke-linecap="round"/>
      <path d="M12.5 26.2q5.6 4.4 11.2-0.6q-5.2 1.1-11.2 0.6z" fill="#ffffff" stroke="${INK}" stroke-width="1.65" stroke-linejoin="round"/>
      <g transform="translate(19.2,8.4) rotate(9)">
        <path d="M-8.8 4.6L-10.8-4.2L-4.4 0.6L0-6.6L4.4 0.6L10.8-4.2L8.8 4.6Z" fill="#ffe03d" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/>
        <circle cx="0" cy="1.8" r="1.6" fill="#ff2e63"/>
        <circle cx="-5.2" cy="2.1" r="1.05" fill="#3ad7f2"/>
        <circle cx="5.2" cy="2.1" r="1.05" fill="#3ad7f2"/>
      </g>
    </svg>`;
  }
  if (kind === 'boss_bureaucrat' || kind === 'boss_hydra') {
    return `<svg ${s}><rect x="5" y="9" width="26" height="20" rx="5" fill="#2d4547" stroke="${INK}" stroke-width="2.4"/><circle cx="18" cy="19" r="7.5" fill="${fill}" stroke="${INK}" stroke-width="2"/><rect x="11" y="15" width="14" height="4.5" fill="${acc}" stroke="${INK}" stroke-width="1.6"/><path d="M11 9l4-5 3 3 3-3 4 5z" fill="#f4cc3e" stroke="${INK}" stroke-width="1.8"/></svg>`;
  }
  if (kind === 'shield_guard' || kind === 'shredder_bot') {
    return `<svg ${s}><rect x="7" y="7" width="22" height="22" rx="5" fill="${fill}" stroke="${INK}" stroke-width="2.4"/><circle cx="14" cy="16" r="2.8" fill="#fff" stroke="${INK}" stroke-width="1.4"/><circle cx="22" cy="16" r="2.8" fill="#fff" stroke="${INK}" stroke-width="1.4"/><circle cx="14" cy="16" r="1" fill="${INK}"/><circle cx="22" cy="16" r="1" fill="${INK}"/><path d="M29 10a12 12 0 0 1 0 16" fill="none" stroke="${acc}" stroke-width="3.2" stroke-linecap="round"/></svg>`;
  }
  if (kind === 'boom_blob') {
    return `<svg ${s}><path d="M18 9l4-5" stroke="#ffe052" stroke-width="2.5" stroke-linecap="round"/><circle cx="23" cy="4" r="2.2" fill="#ef3f51"/><circle cx="18" cy="20" r="11" fill="${fill}" stroke="${INK}" stroke-width="2.4"/><circle cx="14" cy="18" r="3" fill="#fff" stroke="${INK}" stroke-width="1.5"/><circle cx="22" cy="18" r="3" fill="#fff" stroke="${INK}" stroke-width="1.5"/><circle cx="14" cy="18" r="1.1" fill="${INK}"/><circle cx="22" cy="18" r="1.1" fill="${INK}"/></svg>`;
  }
  if (kind === 'head_crab') {
    return `<svg ${s}><path d="M6 25l5-5M8 29l6-6M30 25l-5-5M28 29l-6-6" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="18" cy="17" rx="10" ry="8.5" fill="${fill}" stroke="${INK}" stroke-width="2.4"/><circle cx="14.5" cy="16" r="2.8" fill="#fff" stroke="${INK}" stroke-width="1.4"/><circle cx="21.5" cy="16" r="2.8" fill="#fff" stroke="${INK}" stroke-width="1.4"/><circle cx="14.5" cy="16" r="1" fill="${INK}"/><circle cx="21.5" cy="16" r="1" fill="${INK}"/></svg>`;
  }
  if (kind === 'bureaucrat_bug' || kind === 'file_drone' || kind === 'synapse_leech') {
    return `<svg ${s}><ellipse cx="7" cy="15" rx="5" ry="3" fill="#d8f4ff" stroke="${INK}" stroke-width="1.8"/><ellipse cx="29" cy="15" rx="5" ry="3" fill="#d8f4ff" stroke="${INK}" stroke-width="1.8"/><circle cx="18" cy="18" r="9.5" fill="${fill}" stroke="${INK}" stroke-width="2.4"/><circle cx="14.5" cy="17" r="2.8" fill="#fff" stroke="${INK}" stroke-width="1.4"/><circle cx="21.5" cy="17" r="2.8" fill="#fff" stroke="${INK}" stroke-width="1.4"/><circle cx="14.5" cy="17" r="1" fill="${INK}"/><circle cx="21.5" cy="17" r="1" fill="${INK}"/></svg>`;
  }

  // Default slime/mutant monster portrait
  return `<svg ${s}><circle cx="18" cy="19" r="11" fill="${fill}" stroke="${INK}" stroke-width="2.4"/><circle cx="14" cy="17" r="3" fill="#fff" stroke="${INK}" stroke-width="1.5"/><circle cx="22" cy="17" r="3" fill="#fff" stroke="${INK}" stroke-width="1.5"/><circle cx="14" cy="17" r="1.2" fill="${INK}"/><circle cx="22" cy="17" r="1.2" fill="${INK}"/></svg>`;
}
