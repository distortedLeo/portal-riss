export const TITLE_QUOTES: string[] = [
  '„Rein ins Portal, *burp*, 100 % ADHS-Action — und am Ende wartet ANDRE!“',
  '„Wenn du stirbst, klone ich dich einfach mit noch mehr Koffein nach.“',
  '„ANDRE hat das ganze Multiversum geklaut. Zeit für maximale Eskalation!“',
  '„Keine Sorge, die Nebenwirkungen knallen erst ab Dimension 2 rein.“',
  '„Alles abballern, Kombo hochjagen, ADHS-OVERDRIVE zünden — ab geht’s!“',
];

export const DEATH_QUOTES: string[] = [
  '„Tja, diese Zeitlinie hat’s komplett zerlegt — *burp* — nächster Klon!“',
  '„ANDRE lacht sich gerade kaputt. Noch ’ne Runde und gib ihm!“',
  '„Mehr Blinken, weniger ins Gesicht laufen — Wissenschaft 101!“',
  '„Immerhin ein spektakulärer Abgang mit ordentlich Gekröse.“',
  '„In Dimension C-882 hast du den Raum im ADHS-Rausch weggesprengt.“',
];

export const VICTORY_QUOTES: string[] = [
  '„BOOM!! ANDRE LIEGT IM DRECK! Das Multiversum gehört wieder uns, *burp*!“',
  '„ANDRE BESIEGT! Absoluter Wahnsinn — ab ins instabile Endlos-Portal!“',
  '„Wissenschaft & ADHS-Overdrive: 1. Endboss ANDRE: 0!“',
];

export const COMIC_ONOMA: string[] = [
  'BÄM!',
  'ZAP!',
  'SPLORTCH!',
  'KRACK!',
  'WUBBA!',
  'BRZZZT!',
  'POW!',
  'SMASH!',
];

export const OVERDRIVE_QUOTES: string[] = [
  '*BURP*! ADHS-OVERDRIVE!!',
  'VOLLGAS!! GEHIRNSCHMELZE!!',
  'WUBBA-LUBBA-TURBO!!',
  'ALLES EXPLODIERT — GEIL!!',
];

export const ANDRE_PHASE1_QUOTES: string[] = [
  'ICH BIN ANDRE! Dein Run endet HIER!',
  'Netter Build — gleich nur noch Konfetti!',
  'ANDRE regelt das Multiversum!',
];

export const ANDRE_PHASE2_QUOTES: string[] = [
  'BRILLE WEG — TURBO-MODUS AN!!',
  'Okay, genug nett gewesen — JETZT KNALLT’S!',
];

export const ANDRE_PHASE3_QUOTES: string[] = [
  'ANDRE OVERDRIVE 9000!! KEIN ENTKOMMEN!!',
  'STERN-LASER!! REALITÄT BRICHT!!',
];

export const SHOP_GREETINGS: string[] = [
  '„Psst! Blorg hat illegalen Turbo-Stoff gegen ANDRE auf Lager!“',
  '„Kein Umtausch, keine Quittung, nur bare Smeckles!“',
  '„Du siehst aus, als bräuchtest du dringend gefährliche Chemie.“',
];

export const PACT_GREETINGS: string[] = [
  '„Der Kosmische Broker grüßt. Ein bisschen Lebenskraft für Götter-Tech?“',
  '„Gegen ANDRE brauchst du ALLES. Lehnst du ab, kommt vielleicht die Allianz...“',
];

export const ALLIANZ_GREETINGS: string[] = [
  '„Der Allianz-Tresor öffnet sich! Nimm dir gratis High-Tech gegen ANDRE!“',
  '„Endlich mal eine Zeitlinie, die nicht nach dem Broker riecht!“',
];

export const SECRET_FOUND_QUOTES: string[] = [
  '„Aha! Eine illegale Abstellkammer im Raum-Zeit-Gefüge!“',
  '„Geheimraum gesprengt — genau dafür schleppt man Bomben mit!“',
];

export const GLITCH_START_QUOTES: string[] = [
  '„WARNUNG: REALITÄTS-RISS! 2 Vollgas-Wellen für ein Bonus-Item!“',
];

export const ARCADE_GREETINGS: string[] = [
  '„Spielhalle im Multiversum! Blut gegen Münzen oder Jackpot am Automaten!“',
];

export function pickRandom<T>(arr: readonly T[], rng?: () => number): T {
  const r = rng ? rng() : Math.random();
  return arr[Math.floor(r * arr.length) % arr.length];
}
