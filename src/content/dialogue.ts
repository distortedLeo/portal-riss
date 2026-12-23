import type { RoomMutator } from '../engine/types';

export const TITLE_QUOTES: string[] = [
  '„Rein ins Portal, *burp*, 100 % ADHS-Action — und am Ende wartet ANDRE!“',
  '„Wenn du stirbst, klone ich dich einfach mit noch mehr Koffein nach.“',
  '„ANDRE hat das ganze Multiversum geklaut. Zeit für maximale Eskalation!“',
  '„Keine Sorge, die Nebenwirkungen knallen erst ab Dimension 2 rein.“',
  '„Alles abballern, Kombo hochjagen, ADHS-OVERDRIVE zünden — ab geht’s!“',
  '„Komplett in Rust umgeschrieben — okay, gelogen, aber null Segfaults im Hirn!“',
  '„Regenbogen-Kotze, verfluchte Deals & kosmischer Zynismus — genau mein Dienstag!“',
  '„Zweimal überlegen? Nö, erst aufheben, dann bereuen, *burp*!“',
];

export const DEATH_QUOTES: string[] = [
  '„Tja, diese Zeitlinie hat’s komplett zerlegt — *burp* — nächster Klon!“',
  '„Overlord ANDRE sendet Grüße aus Dimension ANDRE-01 — nächster Klon rein!“',
  '„Aus Zitadelle ANDRE-01 dröhnt Overlord-Gelächter — Klon-Tank startet neu!“',
  '„Mehr Blinken, weniger ins Gesicht laufen — Wissenschaft 101!“',
  '„Immerhin ein spektakulärer Abgang mit ordentlich Gekröse.“',
  '„In Dimension C-882 hast du den Raum im ADHS-Rausch weggesprengt.“',
  '„Borrow-Checker sagt NEIN: Deine Lebenspunkte wurden doppelt gemutet!“',
  '„Glückwunsch! Du wurdest offiziell von einer fliegenden Kotz-Pfütze gedemütigt.“',
  '„Skill Issue über 14 Dimensionen — der Klon-Tank seufzt schon beim Hochfahren.“',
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
  'KOTZ!',
  'PFUI!',
  'ZENSIERT!',
  'TRIP!',
  'RUST!',
];

export const OVERDRIVE_QUOTES: string[] = [
  '*BURP*! ADHS-OVERDRIVE!!',
  'VOLLGAS!! GEHIRNSCHMELZE!!',
  'WUBBA-LUBBA-TURBO!!',
  'ALLES EXPLODIERT — GEIL!!',
];

export const SPACE_TRIP_QUOTES: string[] = [
  '„SPACE-TRIP 9000!! ICH SEHE DIE VIERTE WAND UND SIE SCHMECKT NACH NEON-LILA!“',
  '„*BURP*! DIE PIXEL REDEN MIT MIR — UND SIE WOLLEN ALLE EXPLODIEREN!“',
  '„KOSMOS-OVERLOAD!! SCHWERKRAFT IST EINE LÜGE DER GALAKTISCHEN BÜROKRATIE!“',
  '„MEINE SYNAPSEN LAUFEN AUF 14.000 FPS IN REGENBOGEN-4D!!“',
  '„WUBBA-LUBBA-LSD!! REALITÄT OFFIZIELL ABGESCHAFFT!“',
];

export const SARCASM_BOT_QUOTES: string[] = [
  '„Oh wow, noch ein Ausweichversuch… richtig süß.“',
  '„Läuft das bei dir auf JavaScript oder warum stirbst du?“',
  '„Skill Issue auf Quantenebene!“',
  '„Mama hol die Kamera, er hat fast getroffen!“',
  '„Mein Borrow-Checker meldet: Dein Aim hat keine gültige Lifetime!“',
  '„Soll ich dir das Tutorial nochmal in Buntstiften aufmalen?“',
  '„Statistisch gesehen weicht sogar ein toter Schleim besser aus.“',
];

export const ANDRE_SLAM_QUOTES: string[] = [
  '„ANDRE SCHWINGT SEIN [ZENSIERT]!!“',
  '„FSK 99! ZENSURBEHÖRDE ÜBERLASTET!“',
  '„DER ÜBERKOMPENSATOR-9000!“',
  '„WARNUNG: PIXELBALKEN ZU GROSS FÜR DIE HITBOX-NORM!“',
  '„JUGENDSCHUTZ-NOTFALL! [ZENSIERT]-MEGA-SLAM INCOMING!!“',
];

export const CURSED_PICKUP_QUOTES: string[] = [
  '„Mutig oder komplett hirnverbrannt? *burp* — Ich respektier’s!“',
  '„Kleingedrucktes ignoriert! Genau so liebt es die Wissenschaft!“',
  '„Verfluchter Deal angenommen — mein Anwalt kündigt offiziell.“',
  '„Maximale Gier, minimale Lebenserwartung — 10/10 Entscheidung!“',
  '„Das Risiko war fett rot markiert und du hast trotzdem gegrinst. Legende!“',
];

export const MUTATOR_INFO: Record<
  RoomMutator,
  { name: string; shortTag: string; desc: string; color: string }
> = {
  low_grav: {
    name: 'NULL-SCHWERKRAFT',
    shortTag: 'NULL-G',
    desc: 'Schüsse driften weiter, Rückstoß knallt doppelt & alles schwebt wie im Weltraum-Rausch!',
    color: '#3ad7f2',
  },
  hyper_speed: {
    name: 'ZEITRAFFER-TURBO',
    shortTag: 'ZEITRAFFER',
    desc: 'Alle rennen & ballern im 135 %-ADHS-Modus — Blinzeln streng verboten!',
    color: '#ffe03d',
  },
  lsd_prism: {
    name: 'LSD-PRISMA-TRIP',
    shortTag: 'LSD-PRISMA',
    desc: 'Regenbogen-Schlieren, psychedelischer Wobble & doppelter ADHS-Aufbau bei Treffern!',
    color: '#ff47d1',
  },
  puke_monsoon: {
    name: 'KOTZ-REGEN-MONSUN',
    shortTag: 'KOTZ-REGEN',
    desc: 'Gegner platzen in giftige Regenbogen-Kotzpfützen — Gummistiefel dringend empfohlen!',
    color: '#9aff4d',
  },
  blood_chaos: {
    name: 'BLUTMOND-CHAOS',
    shortTag: 'BLUTMOND',
    desc: 'Alle machen +40 % mehr Schaden, doppelte Champions & fetter Extra-Loot!',
    color: '#ff2e63',
  },
};

export const FERRIS_RUST_BARKS: string[] = [
  'unsafe { zap() }!',
  'BORROW CHECK BESTANDEN!',
  'ZERO-COST PANIC!',
  'LIFETIME EXPIRED!',
  'MEMORY-SAFE RASIERT!',
  'Cargo build --release: SCHMERZ!',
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

export const BLORG_BUY_QUOTES: string[] = [
  '„Kein Umtausch, Kumpel — Garantie gilt nur bis zur Tür!“',
  '„Heißer Stoff aus Dimension Z-99 — nicht am Zoll vorzeigen!“',
  '„Smeckles stinken nicht — dein Laborkittel schon!“',
  '„Wenn’s im Magen glüht, ist das ein Premium-Feature!“',
  '„Top Deal! Hat erst zwei Vorbesitzer in Glibber verwandelt!“',
];

export const BLORG_BROKE_QUOTES: string[] = [
  '„Zu arm fürs Multiversum, Professor?“',
  '„Komm wieder, wenn dein Konto nicht mehr kollabiert!“',
  '„Kein Kredit! Auch nicht für ein *burp*-Genie ohne Smeckles!“',
  '„Blorg nimmt keine guten Absichten — nur klingende Smeckles!“',
];

export const ENEMY_BARK_QUOTES: string[] = [
  '„Meine Existenz ist Qual!“',
  '„Ich hab nicht mal ’ne Kassenkarte!“',
  '„Nicht ins Gesicht, *würg*!“',
  '„Mama, der Verrückte hat ’ne Portalkanone!“',
  '„Ich wollte doch nur Praktikant werden!“',
  '„ANDRE zahlt mir dafür echt zu wenig!“',
  '„Warum spawne ich überhaupt hier?!“',
  '„Formular 404: Dein Tod wurde genehmigt!“',
  '„Ich ruf die galaktische Gewerkschaft!“',
  '„Mein Gehalt deckt keine Portalkanonen!“',
  '„Hör auf zu blinken, ich hab Schwindel!“',
  '„Hast du überhaupt ’ne Lizenz für den Strahl?“',
  '„Pause? Was ist das? Ich bin ein Akten-Mob!“',
  '„Bitte Passierschein A38 vor dem Schießen ziehen!“',
  '„Überstunden unbezahlt — und dann noch Laser!“',
  '„Mein Versicherer deckt keine Dimensions-Risse!“',
  '„Kannst du mal kurz stillhalten?! Ich treff nix!“',
  '„Alarmstufe Bürokratie: Dienstweg nicht eingehalten!“',
];

export const ANDRE_RADIO_DIM2: string[] = [
  '„Hier spricht Overlord ANDRE aus Zitadelle ANDRE-01: Süßes kleines Labor, Vex — komm rauf, wenn du dich traust!“',
  '„Funkspruch von Overlord ANDRE: Sektor X-99 ist nur das Aufwärmprogramm — meine Cronenbergs haben Hunger!“',
  '„Overlord ANDRE auf Kanal 666: Netter Ausbruch aus dem Schleim-Labor, Professor — im Fleisch-Sektor endet dein Trip!“',
];

export const ANDRE_RADIO_DIM3: string[] = [
  '„Willkommen in ANDRE-01! Mein Thron steht am Ende des Ganges — bring Ersatzherzen mit!“',
  '„Overlord ANDRE an alle Einheiten: Prof. Vex ist in der Zitadelle — lasst keinen Klon bis zum Thronsaal durch!“',
  '„Endstation Zitadelle ANDRE-01, Vex! Gleich zeige ich dir, wem das Multiversum wirklich gehört!“',
];

export const ROOM_CLEAR_QUOTES: string[] = [
  '„*BURP*! Physik: 1, Schleim: 0!“',
  '„Sauber rasiert! Nächste Tür!“',
  '„Wissenschaft knallt einfach besser!“',
  '„Einwandfreie Feldstudie — alle Probanden verdampft!“',
  '„*burp* — Und dafür hab ich nicht mal die gute Kanone gebraucht!“',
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

const lastPickIndex = new WeakMap<readonly unknown[], number>();

export function pickRandom<T>(arr: readonly T[], rng?: () => number): T {
  const len = arr.length;
  if (len <= 1) return arr[0];
  const r = rng ? rng() : Math.random();
  const norm = Number.isFinite(r) ? ((r % 1) + 1) % 1 : 0;
  const prev = lastPickIndex.get(arr);
  let idx: number;
  if (prev !== undefined && prev >= 0 && prev < len) {
    idx = Math.min(len - 2, Math.floor(norm * (len - 1)));
    if (idx >= prev) idx += 1;
  } else {
    idx = Math.min(len - 1, Math.floor(norm * len));
  }
  lastPickIndex.set(arr, idx);
  return arr[idx];
}
