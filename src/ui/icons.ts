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
    case 'tab':
      return `<svg ${s}><path d="M7.5 24c-1.5 2.5-1.2 5.2 0.8 5.4 1.8 0.2 2-2.2 1.8-4.2z" fill="#ff47d1" stroke="${INK}" stroke-width="1.6"/><path d="M22.5 24c0.5 2.6 2.5 4.8 4 3.6 1.2-1 0.2-3.4-1.2-4.6z" fill="#7cff47" stroke="${INK}" stroke-width="1.6"/><path d="M15 24.5c-0.6 2.6-0.2 5.5 1.3 5.5s1.8-2.9 1.1-5.5z" fill="#3ad7f2" stroke="${INK}" stroke-width="1.5"/><rect x="5" y="4" width="22" height="21" rx="2.5" fill="#ff2e63" stroke="${INK}" stroke-width="2.4"/><rect x="6.2" y="8.2" width="19.6" height="4.2" fill="#ffe03d"/><rect x="6.2" y="12.4" width="19.6" height="4.2" fill="#46e83a"/><rect x="6.2" y="16.6" width="19.6" height="4.2" fill="#3ad7f2"/><rect x="6.2" y="20.8" width="19.6" height="3" fill="#c46bff"/><rect x="5" y="4" width="22" height="21" rx="2.5" fill="none" stroke="${INK}" stroke-width="2.4" stroke-dasharray="3.2 1.6"/><path d="M8.5 14.5c2.2-4.5 12.8-4.5 15 0-2.2 4.5-12.8 4.5-15 0z" fill="#fffaf0" stroke="${INK}" stroke-width="2"/><circle cx="16" cy="14.5" r="3.6" fill="#ff2ea8" stroke="${INK}" stroke-width="1.5"/><circle cx="16" cy="14.5" r="1.9" fill="#3ad7f2"/><circle cx="16" cy="14.5" r="0.95" fill="${INK}"/><circle cx="14.6" cy="13.2" r="0.9" fill="#fff"/></svg>`;
    case 'shroom':
      return `<svg ${s}><circle cx="6" cy="8" r="1.6" fill="#ffe03d"/><circle cx="26.5" cy="7.5" r="1.5" fill="#3ad7f2"/><circle cx="27.5" cy="18.5" r="1.4" fill="#7cff47"/><circle cx="4.5" cy="18" r="1.3" fill="#ff47d1"/><path d="M12.5 18c-0.6 4-2.2 7.5-1 10.5 1.5 1.3 7.5 1.3 9 0 1-2.8-0.6-6.2-1.2-10.5z" fill="#d9ffe8" stroke="${INK}" stroke-width="2.3" stroke-linejoin="round"/><path d="M14.5 20.5c-0.2 3.2-0.5 5.5 0.2 7.5" fill="none" stroke="#3ad7f2" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="16" cy="18" rx="11" ry="3.2" fill="#46206b" stroke="${INK}" stroke-width="1.8"/><path d="M4.5 17.5C4.5 8 9.8 4 16 4s11.5 4 11.5 13.5c-4 1.6-19 1.6-23 0z" fill="#ff2ea8" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="9.2" cy="9.2" r="2.2" fill="#3ad7f2" stroke="${INK}" stroke-width="1.1"/><circle cx="23.2" cy="9.5" r="2" fill="#ffe03d" stroke="${INK}" stroke-width="1.1"/><circle cx="16.5" cy="6.6" r="1.5" fill="#7cff47"/><circle cx="12.2" cy="13.8" r="3.4" fill="#ffffff" stroke="${INK}" stroke-width="1.6"/><circle cx="20.4" cy="14.2" r="2.6" fill="#ffffff" stroke="${INK}" stroke-width="1.6"/><path d="M11.3 12.9l1.8 1.8M13.1 12.9l-1.8 1.8M19.7 13.5l1.4 1.4M21.1 13.5l-1.4 1.4" stroke="${INK}" stroke-width="1.3" stroke-linecap="round"/></svg>`;
    case 'pill':
      return `<svg ${s}><g transform="rotate(-34 16 16)"><path d="M10 15V9.5a6 6 0 0 1 12 0V15l-3 1.8-3-2.2-3 2.2z" fill="#ff2ea8" stroke="${INK}" stroke-width="2.3" stroke-linejoin="round"/><path d="M10 17.8V22.5a6 6 0 0 0 12 0v-4.7l-3-1.8-3 2.2-3-2.2z" fill="#46e83a" stroke="${INK}" stroke-width="2.3" stroke-linejoin="round"/><circle cx="16" cy="9.8" r="2.7" fill="#fffaf0" stroke="${INK}" stroke-width="1.2"/><circle cx="15" cy="9.5" r="0.75" fill="${INK}"/><circle cx="17" cy="9.5" r="0.75" fill="${INK}"/><path d="M15 12h2" stroke="${INK}" stroke-width="1.1" stroke-linecap="round"/><path d="M13 21.5v2.2" stroke="#d8ff78" stroke-width="1.8" stroke-linecap="round"/></g><path d="M18.5 7l-6 8.5h4.2L13.5 25l7-9.5h-4.2z" fill="#ffe03d" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><circle cx="6.5" cy="11" r="1.4" fill="#3ad7f2"/><circle cx="25.5" cy="21" r="1.5" fill="#ff47d1"/></svg>`;
    case 'bong':
      return `<svg ${s}><path d="M14 9c-3-2.5-1.5-5.5 2-5.5 2.5 0 4.5-1.5 6.5-1.5" fill="none" stroke="#ff47d1" stroke-width="2.4" stroke-linecap="round"/><path d="M17.5 8.5c2.5-2 5-1.5 7.5-3.5" fill="none" stroke="#3ad7f2" stroke-width="2" stroke-linecap="round"/><path d="M18.5 21.5l6.5-5" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/><path d="M18.5 21.5l6.5-5" stroke="#c7d6db" stroke-width="2" stroke-linecap="round"/><path d="M23.5 14l4.5 2-2.2 3-3.3-1.8z" fill="#ff7e29" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><circle cx="26.2" cy="13.5" r="2" fill="#ffe03d"/><path d="M11.5 9h7v8.2a8.2 8.2 0 1 1-7 0z" fill="#8b3de0" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M8.5 22.8a7 7 0 0 0 13 0c-2.8-1.6-4.2 1.2-6.5 0s-3.7-1.6-6.5 0z" fill="#46e83a" stroke="${INK}" stroke-width="1.6"/><rect x="10" y="7.5" width="10" height="3" rx="1.5" fill="#d9b3ff" stroke="${INK}" stroke-width="2"/><circle cx="13" cy="24.2" r="1.5" fill="#d8ff78"/><circle cx="17.2" cy="22.5" r="1.3" fill="#ffffff"/><circle cx="14.5" cy="15.5" r="1.2" fill="#ff80e0"/><circle cx="9" cy="5.5" r="1.2" fill="#ffe03d"/></svg>`;
    case 'crystal':
      return `<svg ${s}><polygon points="10.5,27 4.5,16 9.5,8.5 14.5,14 14,27" fill="#ff2ea8" stroke="${INK}" stroke-width="2.3" stroke-linejoin="round"/><polygon points="21.5,27 27.5,15.5 23,9 18,14.5 18.5,27" fill="#b85cff" stroke="${INK}" stroke-width="2.3" stroke-linejoin="round"/><polygon points="16,3 22,12 19.5,27.5 12.5,27.5 10,12" fill="#3ad7f2" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><polygon points="16,5.5 19.2,12.5 16.5,25 14.5,13" fill="#d9fbff" opacity="0.75"/><path d="M10.5 11.5l1.5 11" stroke="#ff9ce6" stroke-width="1.6" stroke-linecap="round"/><path d="M5 7l1.2-2.6L7.4 7 10 8.2 7.4 9.4 6.2 12 5 9.4 2.4 8.2z" fill="#ffe03d"/><path d="M25.5 5l1-2 1 2 2 1-2 1-1 2-1-2-2-1z" fill="#b7ff4a"/></svg>`;
    case 'lean_cup':
      return `<svg ${s}><path d="M19.5 12l2.5-8 4.5-1.2" fill="none" stroke="${INK}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M19.5 12l2.5-8 4.5-1.2" fill="none" stroke="#3ad7f2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.5 14l2.2 14.5h10.6L23.5 14z" fill="#f6f3e3" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M9.8 22.2h12.4" stroke="${INK}" stroke-width="2"/><path d="M7.5 13.5c0-3 17-3 17 0 0 2-1.8 3.2-3 2.5-1.2-0.7-1.2 4.5-3 4.5-1.6 0-1.6-4.2-3.4-4-1.5 0.2-2 2.8-3.6 2.5-1.4-0.3-1.4-3-4-5.5z" fill="#a633ff" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><circle cx="15" cy="11.2" r="4.2" fill="#fffaf0" stroke="${INK}" stroke-width="1.8"/><circle cx="15.3" cy="11.2" r="2.2" fill="#ff2e63"/><circle cx="15.3" cy="11.2" r="1" fill="${INK}"/><circle cx="13.8" cy="9.9" r="0.9" fill="#fff"/><circle cx="21.5" cy="10.2" r="1.8" fill="#ff47d1" stroke="${INK}" stroke-width="1.1"/><circle cx="9.8" cy="10.8" r="1.5" fill="#7cff47" stroke="${INK}" stroke-width="1"/></svg>`;
    case 'inhaler':
      return `<svg ${s}><path d="M17 19c4-3.5 9.5-5 12-1.5 1.8 2.5-0.5 6.2-4 6.5-3.2 0.3-5.8-1-8-2.2z" fill="#ff47d1" stroke="${INK}" stroke-width="1.8"/><path d="M18 19.5c3.2-2.2 7.2-2.4 9.2 0.2 1.2 1.6-0.5 3.4-3.2 3.4-2.4 0-4.2-1.2-6-2z" fill="#3ad7f2"/><circle cx="25.5" cy="14" r="1.8" fill="#ffe03d"/><circle cx="28" cy="21" r="1.4" fill="#7cff47"/><rect x="8" y="4.5" width="7.2" height="9" rx="2" fill="#ff2ea8" stroke="${INK}" stroke-width="2.2"/><path d="M6.5 11.5h10.2l-0.8 10.5 4.8 1.5-1.5 5.2-11.8-2.2a3.2 3.2 0 0 1-2.5-3.5z" fill="#ffe03d" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M9.5 15v7.5" stroke="#fff7b2" stroke-width="2" stroke-linecap="round"/><circle cx="11.5" cy="7.5" r="1.1" fill="#fff"/></svg>`;
    case 'eye_drop':
      return `<svg ${s}><g transform="rotate(28 16 14)"><rect x="11.5" y="4" width="7" height="7" rx="3.2" fill="#ff2ea8" stroke="${INK}" stroke-width="2.2"/><rect x="9.5" y="9.5" width="11" height="3.2" rx="1.2" fill="#3ad7f2" stroke="${INK}" stroke-width="2"/><path d="M10.5 12.5h9l-1 10.5a3 3 0 0 1-3 2.8h-1a3 3 0 0 1-3-2.8z" fill="#d4fbff" stroke="${INK}" stroke-width="2.2"/><path d="M11.6 17h6.8l-0.5 5.6a1.8 1.8 0 0 1-1.8 1.6h-2.2a1.8 1.8 0 0 1-1.8-1.6z" fill="#7cff47"/><path d="M14.2 25.5h1.6l-0.4 3.2h-0.8z" fill="#fff" stroke="${INK}" stroke-width="1.5"/></g><path d="M8.5 23.2c0 0-3.2 3.6-3.2 5.2a3.2 3.2 0 0 0 6.4 0c0-1.6-3.2-5.2-3.2-5.2z" fill="#ff47d1" stroke="${INK}" stroke-width="1.8"/><circle cx="8.5" cy="28.3" r="1.5" fill="#ffe03d"/><circle cx="17.5" cy="16.5" r="2.8" fill="#fff" stroke="${INK}" stroke-width="1.4"/><circle cx="17.5" cy="16.5" r="1.2" fill="#c44dff"/></svg>`;
    case 'brain_jar':
      return `<svg ${s}><rect x="7" y="7" width="18" height="19" rx="4" fill="#1dd9b8" stroke="${INK}" stroke-width="2.4"/><rect x="9.2" y="8.8" width="5" height="15.4" rx="1.5" fill="#8dffea" opacity="0.45"/><path d="M10.5 17.5c-1.2-2.6 0.5-5.5 3.2-5.6 0.8-1.5 3.8-1.5 4.6 0 2.7 0.1 4.4 3 3.2 5.6 0.6 2.2-1.8 4-4 3.4-0.9 0.8-2.1 0.8-3 0-2.2 0.6-4.6-1.2-4-3.4z" fill="#ff47d1" stroke="${INK}" stroke-width="1.9" stroke-linejoin="round"/><path d="M16 11.8v8.4M12.2 15.2c1.2 0.8 2.2-0.8 3.2 0M16.6 15.2c1-0.8 2 0.8 3.2 0M12.8 18.2c1 0.5 1.8-0.5 2.6 0" fill="none" stroke="#850e5a" stroke-width="1.4" stroke-linecap="round"/><path d="M12.5 8.5l1 3.2M19.5 8.5l-1 3.2" stroke="#ffe03d" stroke-width="1.8" stroke-linecap="round"/><path d="M23.5 11l-3.2 2.8 1.8 2.4" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/><rect x="5.5" y="4" width="21" height="4.5" rx="2" fill="#526870" stroke="${INK}" stroke-width="2.2"/><rect x="5.5" y="24.5" width="21" height="4.5" rx="2" fill="#526870" stroke="${INK}" stroke-width="2.2"/><circle cx="26.5" cy="13.5" r="1.5" fill="#ffe03d"/></svg>`;
    case 'powder':
      return `<svg ${s}><rect x="22.5" y="4.5" width="4.5" height="5" rx="1.2" transform="rotate(28 24.5 7)" fill="#c98542" stroke="${INK}" stroke-width="1.8"/><path d="M14 5.5l1.2-2.8L16.4 5.5 19.2 6.7 16.4 7.9 15.2 10.7 14 7.9 11.2 6.7z" fill="#ffe03d" stroke="${INK}" stroke-width="1.1"/><circle cx="9" cy="6.5" r="1.8" fill="#ff47d1"/><circle cx="20.5" cy="10.2" r="1.6" fill="#3ad7f2"/><circle cx="11.5" cy="10.5" r="1.3" fill="#7cff47"/><path d="M12.5 12h7v4l5.2 7.8a4 4 0 0 1-3.3 6.2H10.6a4 4 0 0 1-3.3-6.2L12.5 16z" fill="#d8fbff" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M9.8 21.8h12.4l2 3.2a2.2 2.2 0 0 1-1.8 3.4H9.6a2.2 2.2 0 0 1-1.8-3.4z" fill="#c46bff" stroke="${INK}" stroke-width="1.6"/><circle cx="13.5" cy="25" r="1.4" fill="#ffe03d"/><circle cx="18.5" cy="24.2" r="1.3" fill="#3ad7f2"/><circle cx="16.2" cy="26.8" r="1.1" fill="#ff47d1"/></svg>`;
    case 'leaf_alien':
      return `<svg ${s}><path d="M16 25v5" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/><path d="M16 25v5" stroke="#46e83a" stroke-width="1.5" stroke-linecap="round"/><path d="M16 3.5L19.2 11l7.8-3.2-3.8 7.5 6.3 4.2-8.2 1.6 1.5 5.4-6.8-3.2-6.8 3.2 1.5-5.4-8.2-1.6 6.3-4.2L5 7.8 12.8 11z" fill="#46e83a" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M16 7.5v13M10.5 12.2l5.5 4.8 5.5-4.8M9 19.2l7-1.4 7 1.4" fill="none" stroke="#ff47d1" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="16" cy="17.2" rx="4.5" ry="3.2" fill="#fffaf0" stroke="${INK}" stroke-width="1.6"/><circle cx="16" cy="17.2" r="2" fill="#ffe03d"/><circle cx="16" cy="17.2" r="1" fill="${INK}"/><circle cx="5.5" cy="5.5" r="1.4" fill="#3ad7f2"/><circle cx="26.8" cy="5.2" r="1.3" fill="#ffe03d"/></svg>`;
    case 'syringe_trippy':
      return `<svg ${s}><g transform="rotate(-36 16 16)"><path d="M16 22.5l-0.8 3.2 1.6 2.8" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><rect x="11.5" y="7.5" width="9" height="15" rx="2.2" fill="#eafcff" stroke="${INK}" stroke-width="2.3"/><rect x="13" y="10.2" width="6" height="4" fill="#ff2ea8"/><rect x="13" y="14.2" width="6" height="3.8" fill="#3ad7f2"/><rect x="13" y="18" width="6" height="3.2" fill="#7cff47"/><path d="M12.5 11.5h2.5M12.5 15.2h2.5M12.5 18.8h2.5" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/><path d="M10 7.5h12M16 3v4.5" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/><rect x="11.5" y="2" width="9" height="3.2" rx="1.4" fill="#ffe03d" stroke="${INK}" stroke-width="1.9"/></g><path d="M25.5 23.5c0 0-2.5 2.8-2.5 4.2a2.5 2.5 0 0 0 5 0c0-1.4-2.5-4.2-2.5-4.2z" fill="#7cff47" stroke="${INK}" stroke-width="1.6"/><circle cx="27.5" cy="19.5" r="1.5" fill="#ff47d1" stroke="${INK}" stroke-width="1"/></svg>`;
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
  if (kind === 'lab_slime') {
    return `<svg ${s}>
      <ellipse cx="18" cy="31" rx="13.5" ry="3.2" fill="#2e961c" stroke="${INK}" stroke-width="1.8"/>
      <path d="M5.5 29C4.5 16 10 7.5 18 7.5s13.5 8.5 12.5 21.5c-2.5 1.8-6 0.6-8.5 1.6-2.8 1.1-5.2 1.1-8 0-2.5-1-6 0.2-8.5-1.6z" fill="${fill}" stroke="${INK}" stroke-width="2.3" stroke-linejoin="round"/>
      <path d="M9.5 15c1.2-3.5 4.2-5 7-4.8" fill="none" stroke="${acc}" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="24.5" cy="24.5" r="2.2" fill="${acc}" opacity="0.85" stroke="${INK}" stroke-width="1"/>
      <circle cx="11.2" cy="26.2" r="1.6" fill="#d9ff85" stroke="${INK}" stroke-width="0.9"/>
      <circle cx="13.2" cy="18.2" r="4.1" fill="#ffffff" stroke="${INK}" stroke-width="1.7"/>
      <circle cx="22.8" cy="18.6" r="3" fill="#ffffff" stroke="${INK}" stroke-width="1.7"/>
      <path d="M12.2 17.2l2 2M14.2 17.2l-2 2M22 17.8l1.6 1.6M23.6 17.8l-1.6 1.6" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M11.5 24.8q6.5 4.4 13 0q-6.5 1.2-13 0z" fill="#183812" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M14.5 25.3l1.2 1.8 1.2-1.8M20 25.3l1.1 1.7 1.1-1.7" fill="#fff"/>
      <path d="M25.5 25.5c0.8 2.6 2.8 3.2 2.4 0.8s-1.6-1.2-2.4-0.8z" fill="${acc}" stroke="${INK}" stroke-width="1.1"/>
    </svg>`;
  }
  if (kind === 'mini_slime') {
    return `<svg ${s}>
      <path d="M3 14h5M2 20h6M4 26h5" stroke="#ff7e29" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M10.5 27.5C9.5 17 13.5 10.5 20.5 10.5c6.5 0 11 6.5 10 17-2.2 2.2-5 1.2-7.5 2-2.6 0.8-5.4 0.8-8 0-2-0.6-3.2 0-4.5-2z" fill="${fill}" stroke="${INK}" stroke-width="2.3" stroke-linejoin="round"/>
      <path d="M19 10.5l3-4.5 1.8 4.2 4-2.5-1.5 4.8" fill="${acc}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="17.2" cy="18.2" r="3.6" fill="#ffffff" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="25.2" cy="18.5" r="2.8" fill="#ffffff" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="17.8" cy="18.2" r="1.2" fill="${INK}"/><circle cx="25.8" cy="18.5" r="1.1" fill="${INK}"/>
      <path d="M14 14l5.2 2M27.8 14.5l-4.5 1.8" stroke="${INK}" stroke-width="1.9" stroke-linecap="round"/>
      <ellipse cx="21.5" cy="24.8" rx="4.4" ry="3.2" fill="#4a1118" stroke="${INK}" stroke-width="1.7"/>
      <path d="M18.8 23.2h5.4" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`;
  }
  if (kind === 'flesh_charger') {
    return `<svg ${s}>
      <path d="M7.5 13C3 10.5 2.5 5.5 6.5 3.5c0.5 3.2 2.5 5 5 5.8z" fill="#f7eed2" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M28.5 13C33 10.5 33.5 5.5 29.5 3.5c-0.5 3.2-2.5 5-5 5.8z" fill="#f7eed2" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M8.5 26l-3 7M13.5 27.5l-1.5 6M22.5 27.5l1.5 6M27.5 26l3 7" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M6.5 18c0-6.5 5.2-10.5 11.5-10.5S29.5 11.5 29.5 18c0 6.2-4.5 11-11.5 11S6.5 24.2 6.5 18z" fill="${fill}" stroke="${INK}" stroke-width="2.4"/>
      <path d="M11 11.5q7-2.5 14 0" fill="none" stroke="#e87a8c" stroke-width="2" stroke-linecap="round"/>
      <circle cx="13.2" cy="17.5" r="3" fill="${acc}" stroke="${INK}" stroke-width="1.5"/>
      <circle cx="22.8" cy="17.5" r="3" fill="${acc}" stroke="${INK}" stroke-width="1.5"/>
      <circle cx="13.5" cy="17.5" r="1.2" fill="${INK}"/><circle cx="22.5" cy="17.5" r="1.2" fill="${INK}"/>
      <path d="M9.5 13.5l6.5 2.4M26.5 13.5l-6.5 2.4" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
      <rect x="11.5" y="22.5" width="13" height="5" rx="2" fill="#26080e" stroke="${INK}" stroke-width="1.8"/>
      <path d="M13 23.2v3.6M16 23.2v3.6M19.5 23.2v3.6M22.5 23.2v3.6" stroke="#fffaf0" stroke-width="1.7"/>
      <circle cx="18" cy="20.6" r="1.3" fill="#ff7e29"/>
    </svg>`;
  }
  if (kind === 'tentacle_worm') {
    return `<svg ${s}>
      <ellipse cx="18" cy="30.5" rx="13.5" ry="3.8" fill="#3a232b" stroke="${INK}" stroke-width="2"/>
      <path d="M6 29l3.5-3.5 3.5 3M23.5 28.5l3.5-3.5 3.2 3.5" fill="#7a545e" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M10.5 23c-4.5-1.5-6.5-5.5-5.2-9.5M25.5 23c4.5-1.5 6.5-5.5 5.2-9.5" fill="none" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M10.5 23c-4.5-1.5-6.5-5.5-5.2-9.5M25.5 23c4.5-1.5 6.5-5.5 5.2-9.5" fill="none" stroke="${acc}" stroke-width="2" stroke-linecap="round"/>
      <path d="M10.5 30c-1-7-1.5-13 0.5-19 1.5-4.5 4.2-6.5 7-6.5s5.5 2 7 6.5c2 6 1.5 12 0.5 19z" fill="${fill}" stroke="${INK}" stroke-width="2.3" stroke-linejoin="round"/>
      <path d="M11 20.5q7 2.2 14 0M11 25.5q7 2.2 14 0" fill="none" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="18" cy="12.5" r="6.2" fill="#360916" stroke="${INK}" stroke-width="2.1"/>
      <polygon points="18,7 19.3,10.5 16.7,10.5" fill="#fffaf0"/>
      <polygon points="18,18 19.3,14.5 16.7,14.5" fill="#fffaf0"/>
      <polygon points="12.5,12.5 16,11.2 16,13.8" fill="#fffaf0"/>
      <polygon points="23.5,12.5 20,11.2 20,13.8" fill="#fffaf0"/>
      <circle cx="18" cy="12.5" r="2.2" fill="#ff477e"/>
      <circle cx="13.2" cy="23" r="1.6" fill="#ffe03d" stroke="${INK}" stroke-width="0.9"/>
      <circle cx="22.8" cy="27.2" r="1.5" fill="#ffe03d" stroke="${INK}" stroke-width="0.9"/>
    </svg>`;
  }
  if (kind === 'spore_puff') {
    return `<svg ${s}>
      <circle cx="5.5" cy="9" r="2.2" fill="${acc}" stroke="${INK}" stroke-width="1.2"/>
      <circle cx="30.5" cy="8.5" r="2" fill="#ff80b0" stroke="${INK}" stroke-width="1.2"/>
      <circle cx="29.5" cy="22" r="1.7" fill="#ffe03d" stroke="${INK}" stroke-width="1"/>
      <path d="M12 27.5l-2.5 5.5M24 27.5l2.5 5.5M18 28.5v5" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M12.5 10l-3-5.5M23.5 10l3-5.5M18 8.5V3.5" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M12.5 10l-3-5.5M23.5 10l3-5.5M18 8.5V3.5" stroke="${acc}" stroke-width="1.8" stroke-linecap="round"/>
      <ellipse cx="18" cy="19.5" rx="12.2" ry="11" fill="${fill}" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="9.5" cy="15.5" r="2.6" fill="${acc}" stroke="${INK}" stroke-width="1.3"/>
      <circle cx="26.5" cy="16" r="2.4" fill="${acc}" stroke="${INK}" stroke-width="1.3"/>
      <circle cx="18" cy="11.5" r="2.2" fill="#ffe052" stroke="${INK}" stroke-width="1.2"/>
      <circle cx="13.5" cy="20.2" r="3.4" fill="#ffffff" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="22.5" cy="19.8" r="2.8" fill="#ffffff" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="13.5" cy="20.2" r="1.2" fill="${INK}"/><circle cx="22.5" cy="19.8" r="1.1" fill="${INK}"/>
      <ellipse cx="18" cy="25.6" rx="3.4" ry="2.2" fill="#3a1220" stroke="${INK}" stroke-width="1.6"/>
    </svg>`;
  }
  if (kind === 'clone_vex') {
    return `<svg ${s}>
      <path d="M8 34c2-7 18-7 20 0z" fill="#e6f2f0" stroke="${INK}" stroke-width="2.2"/>
      <path d="M15 29l3 5 3-5" fill="#ff2e63" stroke="${INK}" stroke-width="1.3"/>
      <polygon points="18,2 21.5,9 29,5.5 26,12.5 33,15 26.8,19.5 29,23.5 7,23.5 9.2,19.5 3,15 10,12.5 7,5.5 14.5,9" fill="${fill}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <ellipse cx="18" cy="20.5" rx="8.5" ry="9" fill="#d9d5c0" stroke="${INK}" stroke-width="2.1"/>
      <circle cx="14.5" cy="19.5" r="3.4" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>
      <circle cx="21.8" cy="19.8" r="2.7" fill="#ffe0ff" stroke="${INK}" stroke-width="1.5"/>
      <circle cx="14.5" cy="19.5" r="1.3" fill="#ff2e63"/>
      <path d="M21 19l1.6 1.6M22.6 19l-1.6 1.6" stroke="${INK}" stroke-width="1.3"/>
      <path d="M11 15.2q7 2.6 14 0" fill="none" stroke="${fill}" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M13.5 25.5q4.5-2.2 9 0.5" fill="none" stroke="${INK}" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M20 25.8c0 3.5 2.8 4.4 2.8 1.6s-1.8-1.6-2.8-1.6z" fill="#ff47d1" stroke="${INK}" stroke-width="1.2"/>
      <path d="M3 10h6M27 25h6" stroke="#ff2e63" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`;
  }
  if (kind === 'flesh_turret') {
    return `<svg ${s}>
      <path d="M6 33c2-7 7-9 12-9s10 2 12 9z" fill="#8f2d42" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M8.5 29l-4-3M27.5 29l4-3" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
      <circle cx="18" cy="16.5" r="11.5" fill="${fill}" stroke="${INK}" stroke-width="2.4"/>
      <path d="M8.5 11.5l3 2.5M27.5 11.5l-3 2.5M18 5.5v3" stroke="#9c253d" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="18" cy="16.5" r="6.8" fill="#fffbe8" stroke="${INK}" stroke-width="2"/>
      <circle cx="18" cy="16.5" r="3.6" fill="#ef3f51" stroke="${INK}" stroke-width="1.2"/>
      <circle cx="18" cy="16.5" r="1.6" fill="${INK}"/>
      <circle cx="16.2" cy="14.5" r="1.2" fill="#ffffff"/>
      <path d="M12.5 24.5l1.8 2.8 1.8-2.8 1.9 2.8 1.9-2.8 1.8 2.8 1.8-2.8" fill="#fffaf0" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>
    </svg>`;
  }
  if (kind === 'boss_glibber' || kind === 'boss_glibber_half') {
    const isHalf = kind === 'boss_glibber_half';
    return `<svg ${s}>
      <ellipse cx="18" cy="31.5" rx="14.5" ry="3.2" fill="#1e8219" stroke="${INK}" stroke-width="1.8"/>
      <path d="M4.5 29.5C3.5 17 8.8 10 18 10s14.5 7 13.5 19.5c-3 2-7 0.8-9.5 1.8-2.5 1-5.5 1-8 0-2.5-1-6.5 0.2-9.5-1.8z" fill="${fill}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M8.5 18c1.5-3.8 4.5-5.2 7.5-4.8" fill="none" stroke="${acc}" stroke-width="2.2" stroke-linecap="round"/>
      <g transform="translate(18,7.8) rotate(${isHalf ? -10 : 0})">
        <path d="M-8.5 4.2L-10-4.2L-4.2 0.2L0-5.8L4.2 0.2L10-4.2L8.5 4.2Z" fill="#ffe03d" stroke="${INK}" stroke-width="1.9" stroke-linejoin="round"/>
        <circle cx="0" cy="1.2" r="1.5" fill="#ff2e63"/>
        <circle cx="-5" cy="1.6" r="1.1" fill="#3ad7f2"/>
        <circle cx="5" cy="1.6" r="1.1" fill="#3ad7f2"/>
      </g>
      <circle cx="12.5" cy="19.2" r="3.8" fill="#ffffff" stroke="${INK}" stroke-width="1.7"/>
      <circle cx="23.5" cy="19.2" r="3.8" fill="#ffffff" stroke="${INK}" stroke-width="1.7"/>
      <path d="M11.5 18.2l2 2M13.5 18.2l-2 2M22.5 18.2l2 2M24.5 18.2l-2 2" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M8.8 14.5l7.2 2.4M27.2 14.5l-7.2 2.4" stroke="${INK}" stroke-width="2.3" stroke-linecap="round"/>
      <path d="M10.5 24.8q7.5 5.4 15 0z" fill="#210912" stroke="${INK}" stroke-width="1.9" stroke-linejoin="round"/>
      <polygon points="12.5,25 14.2,28 15.8,25" fill="#ffffff"/>
      <polygon points="20.2,25 21.8,28 23.5,25" fill="#ffffff"/>
      <path d="M16.2 27c0.4 3.4 3.2 3.8 3.6 0z" fill="#ff4785" stroke="${INK}" stroke-width="1.1"/>
      ${isHalf ? '<path d="M24 11l-3 5.5 2.5 3.5-2.5 6" fill="none" stroke="#ffe03d" stroke-width="2" stroke-linecap="round"/>' : '<circle cx="26.8" cy="25.8" r="1.8" fill="#d8ff78" stroke="#0c1012" stroke-width="1"/>'}
    </svg>`;
  }
  if (kind === 'boss_kraken') {
    return `<svg ${s}>
      <path d="M10 23c-4 3-6.5 6-5.5 9.5M14.5 24.5c-1.5 4-2.5 6.8-0.5 9.5M21.5 24.5c1.5 4 2.5 6.8 0.5 9.5M26 23c4 2.5 6.5 5.5 5.5 9" fill="none" stroke="${INK}" stroke-width="4.8" stroke-linecap="round"/>
      <path d="M10 23c-4 3-6.5 6-5.5 9.5M14.5 24.5c-1.5 4-2.5 6.8-0.5 9.5M21.5 24.5c1.5 4 2.5 6.8 0.5 9.5M26 23c4 2.5 6.5 5.5 5.5 9" fill="none" stroke="${fill}" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M10.5 24.5h15l2 6.5H8.5z" fill="#eef6f4" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M18 24.5v6.5" stroke="${INK}" stroke-width="1.6"/>
      <path d="M7.5 14C7.5 6 12 2.8 18 2.8S28.5 6 28.5 14c0 6.5-4.2 10.8-10.5 10.8S7.5 20.5 7.5 14z" fill="${fill}" stroke="${INK}" stroke-width="2.4"/>
      <path d="M11 8.5q7-2.8 14 0" fill="none" stroke="#8ff7e8" stroke-width="2" stroke-linecap="round"/>
      <rect x="8.8" y="12.5" width="8" height="6.8" rx="3" fill="#ffe052" stroke="${INK}" stroke-width="1.8"/>
      <rect x="19.2" y="12.5" width="8" height="6.8" rx="3" fill="#ffe052" stroke="${INK}" stroke-width="1.8"/>
      <path d="M16.8 15.5h2.4" stroke="${INK}" stroke-width="2"/>
      <circle cx="12.8" cy="15.9" r="1.5" fill="${INK}"/><circle cx="23.2" cy="15.9" r="1.5" fill="${INK}"/>
      <path d="M27.5 18.5h4.5l1.6 6.2a1.8 1.8 0 0 1-1.7 2.3h-4.2a1.8 1.8 0 0 1-1.7-2.3z" fill="${acc}" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/>
      <circle cx="29.8" cy="16.2" r="1.5" fill="#7cff47"/>
    </svg>`;
  }
  if (kind === 'boss_cronenberg') {
    return `<svg ${s}>
      <path d="M8 10L3.5 5.5M28 10l4.5-4.5M6.5 24.5L2.5 28M29.5 24.5l4 3.5M18 5.5V2" stroke="${INK}" stroke-width="4.2" stroke-linecap="round"/>
      <path d="M8 10L3.5 5.5M28 10l4.5-4.5M6.5 24.5L2.5 28M29.5 24.5l4 3.5M18 5.5V2" stroke="#f7eed2" stroke-width="1.9" stroke-linecap="round"/>
      <circle cx="18" cy="18" r="12.5" fill="${fill}" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="9.2" cy="12" r="3" fill="#fffaf0" stroke="${INK}" stroke-width="1.4"/><circle cx="9.2" cy="12" r="1.1" fill="#ef3f51"/>
      <circle cx="26.8" cy="12" r="3" fill="#fffaf0" stroke="${INK}" stroke-width="1.4"/><circle cx="26.8" cy="12" r="1.1" fill="#ef3f51"/>
      <circle cx="10.2" cy="24.2" r="2.5" fill="#fffaf0" stroke="${INK}" stroke-width="1.3"/><circle cx="10.2" cy="24.2" r="1" fill="${INK}"/>
      <circle cx="25.8" cy="24.2" r="2.5" fill="#fffaf0" stroke="${INK}" stroke-width="1.3"/><circle cx="25.8" cy="24.2" r="1" fill="${INK}"/>
      <circle cx="18" cy="16.5" r="7.2" fill="#fffbe8" stroke="${INK}" stroke-width="2"/>
      <circle cx="18" cy="16.5" r="4.2" fill="#ef3f51" stroke="${INK}" stroke-width="1.2"/>
      <circle cx="18" cy="16.5" r="2.1" fill="${acc}"/>
      <circle cx="18" cy="16.5" r="1" fill="${INK}"/>
      <circle cx="16.2" cy="14.5" r="1.2" fill="#ffffff"/>
      <path d="M13 26.2q5 3.6 10 0z" fill="#2b0711" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M15 26.4l1 1.8 1-1.8M19 26.4l1 1.8 1-1.8" fill="#fff"/>
    </svg>`;
  }
  if (kind === 'boss_worm_king') {
    return `<svg ${s}>
      <path d="M7 22l-4 2.5M6.5 27.5l-4 2.5M29 22l4 2.5M29.5 27.5l4 2.5" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse cx="18" cy="28" rx="11.5" ry="5.5" fill="#7d253d" stroke="${INK}" stroke-width="2.2"/>
      <ellipse cx="18" cy="22" rx="10.5" ry="5.5" fill="${fill}" stroke="${INK}" stroke-width="2.2"/>
      <path d="M10.5 9.5L7.5 3.5l5.5 4.2L18 2.5l5 5.2 5.5-4.2-3 6z" fill="${acc}" stroke="${INK}" stroke-width="1.9" stroke-linejoin="round"/>
      <ellipse cx="18" cy="14.2" rx="10.2" ry="7.2" fill="${fill}" stroke="${INK}" stroke-width="2.3"/>
      <circle cx="12.5" cy="12.5" r="2.4" fill="${acc}" stroke="${INK}" stroke-width="1.3"/><circle cx="12.5" cy="12.5" r="0.9" fill="${INK}"/>
      <circle cx="23.5" cy="12.5" r="2.4" fill="${acc}" stroke="${INK}" stroke-width="1.3"/><circle cx="23.5" cy="12.5" r="0.9" fill="${INK}"/>
      <circle cx="16" cy="11.2" r="1.6" fill="#ffe03d" stroke="${INK}" stroke-width="1"/><circle cx="20" cy="11.2" r="1.6" fill="#ffe03d" stroke="${INK}" stroke-width="1"/>
      <path d="M11 18.2c2.5 3.6 11.5 3.6 14 0-3-1.4-11-1.4-14 0z" fill="#290710" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
      <polygon points="12.5,18.2 14,21.5 15.8,18.5" fill="#fffaf0"/>
      <polygon points="23.5,18.2 22,21.5 20.2,18.5" fill="#fffaf0"/>
      <path d="M11 25.5q7 2.2 14 0" fill="none" stroke="#ff9cb3" stroke-width="1.5" stroke-linecap="round"/>
    </svg>`;
  }
  if (kind === 'boss_armin') {
    return `<svg ${s}>
      <circle cx="18" cy="17" r="15.5" fill="none" stroke="#ffe03d" stroke-width="1.6" stroke-dasharray="3.2 2.2"/>
      <polygon points="18,0.8 19.8,7.4 25.5,2.8 24.4,9.6 31.8,7.8 28,14 35,16 28.5,19.2 33.4,24.8 26.2,24.4 27,31.2 18,26 9,31.2 9.8,24.4 2.6,24.8 7.5,19.2 1,16 8,14 4.2,7.8 11.6,9.6 10.5,2.8 16.2,7.4" fill="#ffe03d" opacity="0.34"/>
      <path d="M5.5 29.5C4.4 17 11.2 5.4 18 2.4c6.8 3 13.6 14.6 12.5 27.1z" fill="#f1ecdf" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M23.8 8.2c3.2 5.6 5.2 13 4.8 20.5" fill="none" stroke="#333a3e" stroke-width="2.1" stroke-dasharray="2.6 1.5" stroke-linecap="round"/>
      <path d="M9.6 26.8C9 17.8 13.2 9.5 18 7.4c4.8 2.1 9 10.4 8.4 19.4z" fill="#231d1b" stroke="${INK}" stroke-width="1.5"/>
      <ellipse cx="18" cy="18.2" rx="7.6" ry="8.4" fill="#161313"/>
      <ellipse cx="18" cy="19.3" rx="6.6" ry="7.6" fill="#c99677" stroke="${INK}" stroke-width="1.45"/>
      <path d="M11.6 15.6c1-4.2 4.6-5.1 6.7-5 2.4.1 5 1.1 5.9 5-2.5-2.6-6.9-2.8-12.6 0z" fill="#161313"/>
      <path d="M11.8 17.5q-.8 3.2-.2 6.2M24.2 17.8q.6 2.8.1 5.6" fill="none" stroke="#1b1514" stroke-width="1.15" stroke-linecap="round"/>
      <path d="M12.7 15.8q2.2-.9 4.2-.1M19.1 15.7q2-.8 4.2.1" fill="none" stroke="#141111" stroke-width="1.45" stroke-linecap="round"/>
      <ellipse cx="15" cy="18.7" rx="1.95" ry="1.3" fill="#f8f2ea" stroke="${INK}" stroke-width="0.78"/>
      <ellipse cx="21" cy="18.7" rx="1.95" ry="1.3" fill="#f8f2ea" stroke="${INK}" stroke-width="0.78"/>
      <circle cx="15.1" cy="18.9" r="0.92" fill="#261812"/>
      <circle cx="21.1" cy="18.9" r="0.92" fill="#261812"/>
      <circle cx="14.7" cy="18.5" r="0.32" fill="#ffffff"/>
      <circle cx="20.7" cy="18.5" r="0.32" fill="#ffffff"/>
      <path d="M13 18.2c.6-.8 3.4-.8 4 0z" fill="#c28d6f"/>
      <path d="M19 18.2c.6-.8 3.4-.8 4 0z" fill="#c28d6f"/>
      <path d="M13 18.2q2-.6 4 0M19 18.2q2-.6 4 0" fill="none" stroke="#141111" stroke-width="0.95" stroke-linecap="round"/>
      <path d="M17.2 21.1q.8.7 1.6 0" fill="none" stroke="#996449" stroke-width="0.95" stroke-linecap="round"/>
      <path d="M19.5 20.1a0.95 0.95 0 1 1-.55 1.55" fill="none" stroke="${INK}" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M19.5 20.1a0.95 0.95 0 1 1-.55 1.55" fill="none" stroke="#edf8ff" stroke-width="0.68" stroke-linecap="round"/>
      <ellipse cx="18" cy="23.8" rx="1.95" ry="0.9" fill="#a6655a" stroke="${INK}" stroke-width="0.65"/>
      <path d="M13.6 25.3c.2-3.3 3.4-3.2 4.4-3.2s4.2-.1 4.4 3.2c-.9.4-1.3-.5-1.6-1.15-.6-1.05-1.9-1.05-2.8-1.05s-2.2 0-2.8 1.05c-.3.65-.7 1.55-1.6 1.15z" fill="#151212"/>
      <polygon points="16.7,24.9 19.3,24.9 18,26.9" fill="#151212"/>
      <path d="M3.2 28.4c5.5-2.6 10.6-1.8 14.8.4 4.2 2.2 9.4 1.6 14.8-1.4L34 34.4H2z" fill="#ede7d7" stroke="${INK}" stroke-width="1.9" stroke-linejoin="round"/>
      <path d="M4.5 32.8q12.5-1.4 27.2-5.4" fill="none" stroke="#333a3e" stroke-width="2.1" stroke-dasharray="2.6 1.6" stroke-linecap="round"/>
      <path d="M12 34.2q10-1.1 20.5-3.8" fill="none" stroke="#333a3e" stroke-width="1.5" stroke-dasharray="2.2 1.5" stroke-linecap="round"/>
    </svg>`;
  }
  if (kind === 'boss_andre') {
    return `<svg ${s}>
      <polygon points="18,0.8 20.8,6.2 26.8,2.8 26.6,9 33,9.2 29.8,14.8 35,18 29.8,21.2 33,26.8 26.6,27 26.8,33.2 20.8,29.8 18,35.2 15.2,29.8 9.2,33.2 9.4,27 3,26.8 6.2,21.2 1,18 6.2,14.8 3,9.2 9.4,9 9.2,2.8 15.2,6.2" fill="#d9164d" stroke="${INK}" stroke-width="1.35" stroke-linejoin="round"/>
      <polygon points="18,3.6 20.5,8.6 25.8,6.2 25,11.6 30.4,12.4 27.4,16.8 31.6,19.8 26.6,21.6 28.4,26.8 23,25.6 21.8,31 18,27.6 14.2,31 13,25.6 7.6,26.8 9.4,21.6 4.4,19.8 8.6,16.8 5.6,12.4 11,11.6 10.2,6.2 15.5,8.6" fill="#ff7326" opacity="0.88"/>
      <path d="M4.2 34.6c1.2-6.4 5.8-8.8 13.8-8.8s12.6 2.4 13.8 8.8z" fill="#e4ad8a" stroke="${INK}" stroke-width="1.75" stroke-linejoin="round"/>
      <path d="M7.8 32.5q3.8-3.4 7.4-.6M28.2 32.5q-3.8-3.4-7.4-.6" fill="none" stroke="#474952" stroke-width="1.75" stroke-linecap="round"/>
      <path d="M16.2 31.4l1.8 1.6 1.8-1.6" fill="none" stroke="#4d3222" stroke-width="1" stroke-linecap="round"/>
      <path d="M9.8 13.2C9.5 7.4 13.6 5.2 18 5.4c3.4.2 6.6 1.4 7.8 4.8l2.2-3.2-.4 4.8c.5 1.2.4 2.4-.2 3.2H8.6c-.5-.8-.2-1.4 1.2-1.8z" fill="#7c756b" stroke="${INK}" stroke-width="1.55" stroke-linejoin="round"/>
      <path d="M12.2 8.2l3.4 1.2M19.2 7.4l4.2 1.2M24 8.8l2.2-2.2" stroke="#ccc6ba" stroke-width="1.05" stroke-linecap="round"/>
      <ellipse cx="18" cy="16.4" rx="8.6" ry="9" fill="#e4ad8a" stroke="${INK}" stroke-width="1.65"/>
      <path d="M9.8 12.2c1.6-3.4 5.2-4 8.2-3.9 3.1.1 6.6.8 8.2 3.9-3.2-1.8-13.2-1.8-16.4 0z" fill="#7e776c"/>
      <path d="M9.6 17.6C8.3 22.8 11 28.6 18 29.2c7-.6 9.7-6.4 8.4-11.6-2.1 2-4.1 1.2-8.4 1-4.3.2-6.3 1-8.4-1z" fill="#2a1d16" stroke="${INK}" stroke-width="1.65" stroke-linejoin="round"/>
      <path d="M12.6 25.6q1.5 1.2 2.8.2M20.8 26.2q1.7.7 2.6-.7M16.6 27.5q1.4.7 2.8 0" fill="none" stroke="#c0b8ac" stroke-width="0.85" stroke-linecap="round"/>
      <path d="M10.8 13q2.4-1.3 4.8-.2M20.4 12.8q2.4-1.1 4.8.2" fill="none" stroke="#241a15" stroke-width="1.45" stroke-linecap="round"/>
      <ellipse cx="13.7" cy="15.8" rx="2.75" ry="2.45" fill="#ffffff" stroke="${INK}" stroke-width="0.95"/>
      <ellipse cx="22.3" cy="15.8" rx="2.75" ry="2.45" fill="#ffffff" stroke="${INK}" stroke-width="0.95"/>
      <circle cx="13.8" cy="15.9" r="1.15" fill="#241b16"/>
      <circle cx="22.2" cy="15.9" r="1.15" fill="#241b16"/>
      <circle cx="13.3" cy="15.4" r="0.45" fill="#ffffff"/>
      <circle cx="21.7" cy="15.4" r="0.45" fill="#ffffff"/>
      <rect x="13.8" y="20.4" width="8.4" height="3.6" rx="1.5" fill="#2f1012" stroke="${INK}" stroke-width="0.9"/>
      <rect x="14.5" y="20.9" width="7" height="1.25" fill="#ffffff"/>
      <rect x="14.7" y="22.5" width="6.6" height="1.05" fill="#ffffff"/>
      <rect x="16.7" y="19.6" width="2.6" height="4.2" rx="0.7" fill="#ff5a1f" stroke="${INK}" stroke-width="0.7"/>
      <rect x="16.6" y="13.6" width="2.8" height="6.2" rx="0.6" fill="#d4f5ff" stroke="${INK}" stroke-width="0.7"/>
      <path d="M17.1 15.5h1.2M17.1 17.2h1.2M17.1 18.8h1.2" stroke="#26333a" stroke-width="0.6"/>
      <rect x="14.4" y="12.7" width="7.2" height="1.65" rx="0.8" fill="#ffffff" stroke="${INK}" stroke-width="0.7"/>
      <rect x="17.3" y="9.4" width="1.4" height="3.4" fill="#ffffff" stroke="${INK}" stroke-width="0.65"/>
      <ellipse cx="18" cy="9.1" rx="2.1" ry="1" fill="#ffffff" stroke="${INK}" stroke-width="0.7"/>
      <g transform="translate(18.5,4.3) rotate(7)">
        <path d="M-5.8 2.8L-7-2.2L-2.8 0.4L0-3.8L2.8 0.4L7-2.2L5.8 2.8Z" fill="#ffe03d" stroke="${INK}" stroke-width="1.25" stroke-linejoin="round"/>
        <circle cx="0" cy="1" r="1.05" fill="#ff5a1f"/>
      </g>
    </svg>`;
  }
  if (kind === 'boss_bureaucrat') {
    return `<svg ${s}>
      <rect x="2.5" y="13.5" width="5.5" height="9" rx="2" fill="#4f666e" stroke="${INK}" stroke-width="2"/>
      <rect x="28" y="13.5" width="5.5" height="9" rx="2" fill="#4f666e" stroke="${INK}" stroke-width="2"/>
      <circle cx="5.2" cy="13.5" r="2.2" fill="${acc}" stroke="${INK}" stroke-width="1.3"/>
      <circle cx="30.8" cy="13.5" r="2.2" fill="${acc}" stroke="${INK}" stroke-width="1.3"/>
      <rect x="7" y="19" width="22" height="14" rx="4" fill="#2c444a" stroke="${INK}" stroke-width="2.3"/>
      <polygon points="15,20 21,20 19.5,31 18,33 16.5,31" fill="${acc}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M12.5 20l5.5 4.2 5.5-4.2" fill="#f2f7f5" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
      <circle cx="18" cy="14" r="8.2" fill="${fill}" stroke="${INK}" stroke-width="2.3"/>
      <path d="M11 8.5l3-4.5 4 3 4-3 3 4.5z" fill="#ffe03d" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
      <rect x="11.5" y="12" width="13" height="4.8" rx="2" fill="#ff2e63" stroke="${INK}" stroke-width="1.7"/>
      <path d="M13.5 14.4h9" stroke="#ffe03d" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M14.5 19.2h7" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`;
  }
  if (kind === 'boss_hydra') {
    return `<svg ${s}>
      <ellipse cx="18" cy="24" rx="14.5" ry="6" fill="none" stroke="#3ad7f2" stroke-width="2" stroke-dasharray="4 2"/>
      <path d="M12 22L7.5 14M18 21V11M24 22l4.5-8" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>
      <rect x="9.5" y="21" width="17" height="12" rx="3.5" fill="${fill}" stroke="${INK}" stroke-width="2.3"/>
      <circle cx="18" cy="27" r="3.4" fill="#ffe03d" stroke="${INK}" stroke-width="1.5"/>
      <rect x="2.5" y="7.5" width="9.5" height="8" rx="2" fill="#273c45" stroke="${INK}" stroke-width="1.9"/>
      <rect x="4" y="9" width="6.5" height="4.8" fill="#101c22"/>
      <path d="M5.2 11.4h4.2" stroke="${acc}" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="24" y="7.5" width="9.5" height="8" rx="2" fill="#273c45" stroke="${INK}" stroke-width="1.9"/>
      <rect x="25.5" y="9" width="6.5" height="4.8" fill="#101c22"/>
      <path d="M26.7 11.4h4.2" stroke="${acc}" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="12" y="3" width="12" height="10" rx="2.5" fill="#324e59" stroke="${INK}" stroke-width="2.1"/>
      <rect x="14" y="5" width="8" height="6" fill="#140914"/>
      <path d="M15.2 6.8l2 2.4M17.2 6.8l-2 2.4M18.8 6.8l2 2.4M20.8 6.8l-2 2.4" stroke="#ff2e63" stroke-width="1.3" stroke-linecap="round"/>
    </svg>`;
  }
  if (kind === 'shield_guard') {
    return `<svg ${s}>
      <path d="M10 27v5M21 27v5" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
      <rect x="6" y="10" width="19" height="19" rx="5" fill="${fill}" stroke="${INK}" stroke-width="2.3"/>
      <path d="M9.5 10l-2-4.5 5 3.5M21.5 10l2-4.5-5 3.5" fill="#82a8bd" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
      <rect x="9" y="14.5" width="13" height="5" rx="2" fill="#11222b" stroke="${INK}" stroke-width="1.6"/>
      <path d="M11 17h3.5M17.5 17h3" stroke="#3ad7f2" stroke-width="2" stroke-linecap="round"/>
      <path d="M25.5 6.5c6 3.5 6 19.5 0 23" fill="none" stroke="${INK}" stroke-width="6.2" stroke-linecap="round"/>
      <path d="M25.5 6.5c6 3.5 6 19.5 0 23" fill="none" stroke="${acc}" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M27.5 11.5c2.2 3 2.2 10 0 13" fill="none" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round"/>
    </svg>`;
  }
  if (kind === 'shredder_bot') {
    return `<svg ${s}>
      <rect x="5" y="26.5" width="26" height="5.5" rx="2.7" fill="#2c373c" stroke="${INK}" stroke-width="2"/>
      <circle cx="9.5" cy="29.2" r="1.4" fill="#9fb2ba"/><circle cx="18" cy="29.2" r="1.4" fill="#9fb2ba"/><circle cx="26.5" cy="29.2" r="1.4" fill="#9fb2ba"/>
      <rect x="7" y="6.5" width="22" height="20.5" rx="4.5" fill="${fill}" stroke="${INK}" stroke-width="2.3"/>
      <rect x="10.5" y="10.5" width="15" height="5" rx="1.8" fill="#1a0d11" stroke="${INK}" stroke-width="1.6"/>
      <path d="M12.5 13h4M19.5 13h4" stroke="#ff2e63" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M18 17.5l2 2.8 3.4-0.6-0.4 3.4 2.8 2-2.8 2 0.4 3.4-3.4-0.6-2 2.8-2-2.8-3.4 0.6 0.4-3.4-2.8-2 2.8-2-0.4-3.4 3.4 0.6z" fill="${acc}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
      <circle cx="18" cy="24.5" r="2.2" fill="#ffe03d" stroke="${INK}" stroke-width="1.3"/>
    </svg>`;
  }
  if (kind === 'boom_blob') {
    return `<svg ${s}>
      <path d="M18 10c1-3.5 3.5-5 6.5-5" fill="none" stroke="#c99342" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M25.5 2.5l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="#ffe03d" stroke="#ef3f51" stroke-width="1"/>
      <path d="M12 29l-3.5 4.5M24 29l3.5 4.5" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="18" cy="20" r="11" fill="${fill}" stroke="${INK}" stroke-width="2.4"/>
      <path d="M9.5 16l3.5 2-2 3.5M26.5 16l-3.5 2 2 3.5" fill="none" stroke="${acc}" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="13.8" cy="18" r="3.4" fill="#ffffff" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="22.2" cy="18" r="3.4" fill="#ffffff" stroke="${INK}" stroke-width="1.6"/>
      <circle cx="14.2" cy="18" r="1.2" fill="${INK}"/><circle cx="21.8" cy="18" r="1.2" fill="${INK}"/>
      <path d="M12.5 24q5.5 4.5 11 0z" fill="#2e0a0e" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M15 24.4h6" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round"/>
    </svg>`;
  }
  if (kind === 'head_crab') {
    return `<svg ${s}>
      <path d="M8.5 21l-5 4 2 6M12.5 23l-4 5 1 5M27.5 21l5 4-2 6M23.5 23l4 5-1 5" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse cx="18" cy="15.5" rx="11.5" ry="9" fill="${fill}" stroke="${INK}" stroke-width="2.4"/>
      <path d="M11 10.5q7-2.5 14 0" fill="none" stroke="${acc}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="13.8" cy="14.8" r="3.1" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>
      <circle cx="22.2" cy="14.8" r="3.1" fill="#ffffff" stroke="${INK}" stroke-width="1.5"/>
      <circle cx="14.2" cy="14.8" r="1.2" fill="${INK}"/><circle cx="21.8" cy="14.8" r="1.2" fill="${INK}"/>
      <path d="M13 21.5l1.8 3.2 1.8-2.5 1.4 2.5 1.4-2.5 1.8 2.5 1.8-3.2z" fill="#fffaf0" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    </svg>`;
  }
  if (kind === 'synapse_leech') {
    return `<svg ${s}>
      <ellipse cx="7.5" cy="15.5" rx="5.5" ry="3.2" transform="rotate(-18 7.5 15.5)" fill="#c9ffe6" stroke="${INK}" stroke-width="1.7"/>
      <ellipse cx="28.5" cy="15.5" rx="5.5" ry="3.2" transform="rotate(18 28.5 15.5)" fill="#c9ffe6" stroke="${INK}" stroke-width="1.7"/>
      <path d="M18 26.5c0 3 2.5 5 0 7" fill="none" stroke="${acc}" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="18" cy="17.5" r="9.2" fill="${fill}" stroke="${INK}" stroke-width="2.3"/>
      <path d="M13 13c1.5-2 3.5-1 5 0.5 1.5-1.5 3.5-2.5 5-0.5" fill="none" stroke="#ff9ed0" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="14.5" cy="18" r="2.8" fill="#ffffff" stroke="${INK}" stroke-width="1.4"/>
      <circle cx="21.5" cy="18" r="2.8" fill="#ffffff" stroke="${INK}" stroke-width="1.4"/>
      <circle cx="14.5" cy="18" r="1.1" fill="${INK}"/><circle cx="21.5" cy="18" r="1.1" fill="${INK}"/>
      <path d="M15.5 7.2h5M18 4.7v5" stroke="${acc}" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;
  }
  if (kind === 'bureaucrat_bug') {
    return `<svg ${s}>
      <ellipse cx="6.5" cy="15" rx="5.2" ry="3" transform="rotate(-20 6.5 15)" fill="#d8f4ff" stroke="${INK}" stroke-width="1.7"/>
      <ellipse cx="29.5" cy="15" rx="5.2" ry="3" transform="rotate(20 29.5 15)" fill="#d8f4ff" stroke="${INK}" stroke-width="1.7"/>
      <path d="M14 9l-3.5-5M22 9l3.5-5" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="10.5" cy="4" r="1.5" fill="${acc}"/><circle cx="25.5" cy="4" r="1.5" fill="${acc}"/>
      <ellipse cx="18" cy="19" rx="9.5" ry="10.5" fill="${fill}" stroke="${INK}" stroke-width="2.3"/>
      <path d="M12.5 26.5h11l-1.5 4h-8z" fill="#f2f7f5" stroke="${INK}" stroke-width="1.5"/>
      <polygon points="16.5,26.5 19.5,26.5 18.8,33 17.2,33" fill="${acc}" stroke="${INK}" stroke-width="1.2"/>
      <rect x="10.5" y="14" width="6.5" height="5" rx="1.5" fill="${acc}" stroke="${INK}" stroke-width="1.6"/>
      <rect x="19" y="14" width="6.5" height="5" rx="1.5" fill="${acc}" stroke="${INK}" stroke-width="1.6"/>
      <path d="M17 16.5h2" stroke="${INK}" stroke-width="1.8"/>
      <path d="M14.5 22.5q3.5-1.6 7 0" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
    </svg>`;
  }

  // file_drone (explicit detailed filing-cabinet rotor drone — zero generic fallback!)
  return `<svg ${s}>
    <path d="M8 6.5h20M18 6.5v4" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="18" cy="6.5" rx="11" ry="2" fill="#d8f4ff" opacity="0.7" stroke="${INK}" stroke-width="1.3"/>
    <rect x="23" y="9" width="8" height="10" rx="1.2" transform="rotate(14 27 14)" fill="#f6f3e3" stroke="${INK}" stroke-width="1.6"/>
    <path d="M24.8 12.5h4.2M24.5 15h3.5" stroke="#ef3f51" stroke-width="1.4" stroke-linecap="round"/>
    <rect x="8" y="10.5" width="20" height="20" rx="4" fill="${fill}" stroke="${INK}" stroke-width="2.3"/>
    <circle cx="18" cy="18.5" r="5.2" fill="#122126" stroke="${INK}" stroke-width="1.8"/>
    <circle cx="18" cy="18.5" r="2.8" fill="${acc}"/>
    <circle cx="18" cy="18.5" r="1.1" fill="${INK}"/>
    <rect x="12" y="25.5" width="12" height="2.6" rx="1" fill="#3a4f57" stroke="${INK}" stroke-width="1.3"/>
  </svg>`;
}
