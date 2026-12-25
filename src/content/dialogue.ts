import type { RoomMutator } from '../engine/types';

export const TITLE_QUOTES: string[] = [
  '„Rein ins Portal, *burp*, 1000µg Kalaxian im Blut — und am Ende wartet Gott-Imperator ANDRE!“',
  '„Elden-Ring-Bosse treffen auf kosmischen Fiebertraum — stirb, klone dich, eskaliere!“',
  '„ANDRE hat das Multiversum geklaut. Zeit für perfekte Blink-Konter und maximale Überdosis!“',
  '„Keine Sorge, die 1000µg-Nebenwirkungen knallen erst ab dem ersten Boss-Balken rein.“',
  '„Alles wegparieren, Kombo hochjagen, 1000µg SPACE-TRIP zünden — ab geht’s!“',
  '„Komplett in Rust umgeschrieben — okay, gelogen, aber null Segfaults im Fiebertraum!“',
  '„Glotz-Pilze, Kosmo-Lean, verfluchte Deals & Souls-Bosse — genau mein Dienstag!“',
  '„Zweimal überlegen? Nö, erst 1000µg-Pappe schlucken, dann Boss-Phase 2 bereuen, *burp*!“',
];

export const DEATH_QUOTES: string[] = [
  '„DU BIST GESTORBEN — *burp* — diese Zeitlinie hat’s komplett zerlegt! Nächster Klon!“',
  '„Gott-Imperator ANDRE lacht aus Zitadelle ANDRE-01 — mehr Blink-Parry, weniger Gesichtstreffer!“',
  '„Aus Dimension ANDRE-01 dröhnt Overlord-Gelächter — Klon-Tank spült dich neu aus!“',
  '„Elden-Regel Nr. 1: Nicht gierig werden, erst durch die Bullet blinken, dann ballern!“',
  '„Spektakulärer Abgang bei 1000µg — die Wände applaudieren in Neon-Lila.“',
  '„In Dimension C-420 hast du den Boss im Fiebertraum ohne Treffer wegpariert.“',
  '„Borrow-Checker sagt NEIN: Deine Lebenspunkte wurden doppelt gemutet!“',
  '„Glückwunsch! Du wurdest offiziell von einem Elite-Kackhaufen im 1000µg-Rausch gedemütigt.“',
  '„Skill Issue über 14 Dimensionen — Blorg schickt schon mal ein Trost-Rezept!“',
];

export const VICTORY_QUOTES: string[] = [
  '„GOTT-IMPERATOR ERLEGT!! ANDRE LIEGT IM DRECK! Das Multiversum gehört wieder uns, *burp*!“',
  '„ANDRE BESIEGT BEI 1000µg! Absoluter Elden-Wahnsinn — ab ins instabile Endlos-Portal!“',
  '„Schwarzmarkt-Chemie & perfekte Blink-Konter: 1. Endboss ANDRE: 0!“',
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
  'PARRY!',
  'ZENSIERT!',
  '1000µg!',
  'TRIP!',
  'RUST!',
];

export const OVERDRIVE_QUOTES: string[] = [
  '*BURP*! ADHS-OVERDRIVE!!',
  'VOLLGAS!! GEHIRNSCHMELZE!!',
  'WUBBA-LUBBA-TURBO!!',
  'ALLES EXPLODIERT — GEIL!!',
  'DOPAMIN-ÜBERDOSIS!!',
];

export const SPACE_TRIP_QUOTES: string[] = [
  '„1000µg SPACE-TRIP!! ICH SEHE DIE VIERTE WAND UND SIE SCHMECKT NACH NEON-LILA!“',
  '„*BURP*! DIE PIXEL REDEN MIT MIR — UND SIE WOLLEN ALLE BOSSE SCHMELZEN!“',
  '„KOSMOS-FIEBERTRAUM!! SCHWERKRAFT IST EINE LÜGE DER GALAKTISCHEN BÜROKRATIE!“',
  '„MEINE ZIRBELDRÜSE LÄUFT AUF 14.000 FPS IN REGENBOGEN-4D!!“',
  '„WUBBA-LUBBA-KALAXIAN!! REALITÄT OFFIZIELL ABGESCHAFFT!“',
];

export const DRUG_RUSH_QUOTES: string[] = [
  'BALLERT REIN!!',
  'ICH HÖRE DIE GRAVITATION!!',
  '1000µg IM BLUT — REALITÄT WINKT AB!!',
  '*BURP*! DIE WÄNDE ATMEN IM TAKT!!',
  'MEINE ZIRBELDRÜSE SENDET IN 8K!!',
  'FARBEN SCHMECKEN NACH PLASMA!!',
  'EGO-TOD AKTIV — NUR NOCH DPS!!',
  'SCHWERKRAFT GESCHMOLZEN!! GEIL!!',
];

export const BLORG_SAMPLER_GOOD_QUOTES: string[] = [
  '„Hehe, gratis Probe aus dem Hinterzimmer — der erste Zug ist immer aufs Haus!“',
  '„BÄM! Reinster Kalaxian-Stoff! Gleich willst du meine ganze Apotheke leerkaufen!“',
  '„Na, knallt die Gratis-Dosis rein?! Blorg liefert nur 1A-Schwarzmarkt-Qualität!“',
  '„Spürst du das Prickeln in der Zirbeldrüse? Das ist legal… in genau null Dimensionen!“',
  '„Top Charge erwischt, Professor! Jetzt geh raus und mach aus dem Boss Konfetti!“',
];

export const BLORG_SAMPLER_BAD_QUOTES: string[] = [
  '„HAHAHA! Ups, das war die abgelaufene Charge aus Sektor X-99! Keine Haftung!“',
  '„Tja, wer Gratis-Zeug aus ’ner Hinterhof-Apotheke schluckt… *kicher* — viel Spaß beim Trip!“',
  '„Huch! Das war wohl der Horror-Pilz statt der Vitamin-Pappe — haha, schwitzt du schon?!“',
  '„Gratis-Probe heißt ohne Garantie, Professor! Deine Augen leuchten aber richtig hübsch!“',
  '„BWAHAHA! Blorgs Spezial-Streckmittel haut sogar Klon-Organe aus den Socken!“',
];

export const PARRY_BLINK_QUOTES: string[] = [
  'PERFEKTER KONTER!!',
  'ELDEN-BLINK!!',
  'ZEITRISS-PARADE!!',
  'AUSGEKONTERT! +65 % DMG!',
  'BULLET GEFRESSEN!!',
  'GOTT-TIMING!!',
];

export const SARCASM_BOT_QUOTES: string[] = [
  '„Oh wow, noch eine Panik-Rolle… richtig süß, kleiner Befleckter.“',
  '„Läuft das bei dir auf JavaScript oder warum verfehlst du jeden Parry?“',
  '„Elden-Skill-Issue auf Quantenebene!“',
  '„Mama hol die Kamera, er hat fast die erste Boss-Phase überlebt!“',
  '„Mein Borrow-Checker meldet: Dein Aim hat keine gültige Lifetime!“',
  '„Soll ich dir das Blink-Timing nochmal in Buntstiften aufmalen?“',
  '„Statistisch gesehen pariert sogar ein toter Labor-Schleim besser als du.“',
];

export const ANDRE_SLAM_QUOTES: string[] = [
  '„PEPTID-GOTT ANDRE SCHWINGT SEIN MÄCHTIGES [ZENSIERT]!!“',
  '„ANABOLIKA-PUMP AUF 9000 — FSK-99-[ZENSIERT]-SLAM!!“',
  '„TRENBOLON-SCHWUNG!! ZENSURBALKEN KOMPLETT ÜBERLASTET!!“',
  '„BPC-157 HEILT NICHT, WAS MEIN [ZENSIERT] ZERHÄMMERT!!“',
  '„JUGENDSCHUTZ-NOTFALL! MÄCHTIGES [ZENSIERT] INCOMING!!“',
];

export const CURSED_PICKUP_QUOTES: string[] = [
  '„Mutig oder komplett auf 1000µg? *burp* — Ich respektier’s!“',
  '„Beipackzettel verbrannt! Genau so liebt es die Wissenschaft!“',
  '„Verfluchte Überdosis angenommen — mein galaktischer Apotheker kündigt offiziell.“',
  '„Maximale Gier, minimale Lebenserwartung — 10/10 Elden-Entscheidung!“',
  '„Die Nebenwirkung war knallrot markiert und du hast trotzdem gegrinst. Legende!“',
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
    name: '1000µg PRISMA-TRIP',
    shortTag: '1000µg-TRIP',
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
  'unsafe { parry() }!',
  'BORROW CHECK BESTANDEN!',
  'ZERO-COST PANIC!',
  'LIFETIME EXPIRED!',
  'MEMORY-SAFE RASIERT!',
  'Cargo build --release: SCHMERZ!',
];

export const ANDRE_PHASE1_QUOTES: string[] = [
  'ICH BIN ANDRE — GOTT DER PEPTIDE & ANABOLIKA!!',
  'Frisch 500mg Tren & BPC-157 gedrückt — jetzt frisst du mein [ZENSIERT]!!',
  'Du bist natty?! Lachhaft — knie nieder vor dem PEPTID-GOTT!!',
];

export const ANDRE_PHASE2_QUOTES: string[] = [
  'SPRITZE LEER — ANABOLIKA-PUMP PHASE 2 AN!!',
  'TREN-RAGE!! MEIN [ZENSIERT] WIRD NOCH MÄCHTIGER!!',
];

export const ANDRE_PHASE3_QUOTES: string[] = [
  '1000mg TRENBOLON-OVERDRIVE!! KEIN NATTY ÜBERLEBT DAS!!',
  'MAXIMALER PEPTID-PUMP!! STERN-LASER & MEGA-[ZENSIERT]!!',
];

export const ARMIN_INTRO_QUOTES: string[] = [
  '„Yo Bruder… spürst du die kosmische Schwingung? PRAISE THE LORD!!“',
  '„Namaste, Professor… zieh dir meine Kapuze rein und PRAISE THE LORD!!“',
  '„Alles ist Eins, Alter… außer deine HP-Leiste. PRAISE THE LORD!!“',
];

export const ARMIN_PRAISE_QUOTES: string[] = [
  '„PRAISE THE LORD!! ✝✨“',
  '„HALLELUJA, BRUDER — HIMMELSSÄULEN!!“',
  '„SPÜR DIE ERLEUCHTUNG!! PRAISE THE LORD!!“',
  '„KOSMISCHER SEGEN VON OBEN, ALTER!!“',
];

export const ARMIN_PHASE2_QUOTES: string[] = [
  '„Woah… mein drittes Auge geht auf!! HÖHERE SCHWINGUNG!!“',
  '„Räucherstäbchen auf 500µg — PRAISE THE LORD!!“',
];

export const ARMIN_PHASE3_QUOTES: string[] = [
  '„1000µg ERLEUCHTUNG!! PRAISE THE LORD IM MULTIVERSUM!!“',
  '„ICH SEH DIE CHAKREN DER DIMENSIONEN!! HALLELUJA!!“',
];

export const ARMIN_DEATH_QUOTES: string[] = [
  '„Woah… krasser Trip, Bruder… *peace*… Praise… the… Lord…“',
  '„Mein Karma schwebt ins Nirvana… geiler Fight, Alter… ☮✨“',
];

export const SHOP_GREETINGS: string[] = [
  '„Psst! Willkommen in Blorgs Schwarzmarkt-Apotheke — frische 1000µg-Ware gegen ANDRE!“',
  '„Kein Rezept, keine Quittung, keine Garantie — nur bare Smeckles!“',
  '„Du siehst nüchtern aus… probier mein Gratis-Muster oder kauf was richtig Illegales!“',
];

export const BLORG_BUY_QUOTES: string[] = [
  '„Kein Umtausch, Kumpel — Beipackzettel gilt nur bis zur Portal-Tür!“',
  '„Heißer Kalaxian-Stoff aus Dimension C-420 — nicht am Zoll vorzeigen!“',
  '„Smeckles stinken nicht — dein verstrahlter Laborkittel schon!“',
  '„Wenn die Wände anfangen zu singen, ist das ein Premium-Feature!“',
  '„Top Deal! Hat erst zwei Vorbesitzer ins Astral-Reich geschossen!“',
];

export const BLORG_BROKE_QUOTES: string[] = [
  '„Zu pleite für meine Apotheke, Professor?“',
  '„Komm wieder, wenn dein Smeckles-Konto nicht mehr kollabiert!“',
  '„Kein Anschreiben! Auch nicht für ein *burp*-Genie auf Entzug!“',
  '„Blorg nimmt keine guten Absichten — nur klingende Smeckles!“',
];

export const ENEMY_BARK_QUOTES: string[] = [
  '„Meine Existenz ist ein Bad Trip!“',
  '„Ich hab nicht mal ’ne Kassenkarte!“',
  '„Nicht ins Gesicht, *würg*!“',
  '„Mama, der Bekloppte auf 1000µg hat ’ne Portalkanone!“',
  '„Ich wollte doch nur Praktikant werden!“',
  '„ANDRE zahlt mir für diese Boss-HP echt zu wenig!“',
  '„Warum spawne ich überhaupt hier?!“',
  '„Formular 404: Dein Elden-Tod wurde genehmigt!“',
  '„Ich ruf die galaktische Gewerkschaft!“',
  '„Mein Gehalt deckt keine perfekten Blink-Parries!“',
  '„Hör auf durch meine Bullets zu blinken, ich hab Schwindel!“',
  '„Hast du überhaupt ’n Rezept für diesen Strahl?!“',
  '„Pause? Was ist das? Ich bin ein Akten-Mob!“',
  '„Bitte Passierschein A38 vor dem Parieren ziehen!“',
  '„Überstunden unbezahlt — und dann noch Regenbogen-Laser!“',
  '„Mein Versicherer deckt keine 1000µg-Risse!“',
  '„Kannst du mal kurz stillhalten?! Ich treff nix!“',
  '„Alarmstufe Bürokratie: Dienstweg nicht eingehalten!“',
];

export const ANDRE_RADIO_DIM2: string[] = [
  '„Hier spricht ANDRE, Gott der Peptide & Anabolika: Süßes Aufwärmen im Schleim, Vex — komm rauf, wenn du kein Natty bist!“',
  '„Funkspruch von Peptid-Gott ANDRE: Sektor X-99 ist erst der Warmup-Satz — ich drück schon mal frisches BPC-157 & Tren!“',
  '„ANDRE auf Kanal 666: Netter Ausbruch aus dem Labor, Professor — im Fleisch-Sektor endet dein Fiebertraum!“',
];

export const ANDRE_RADIO_DIM3: string[] = [
  '„Willkommen in ANDRE-01! Mein Thronsaal riecht nach Trenbolon & meinem mächtigen [ZENSIERT] — bring Ersatzherzen mit!“',
  '„Peptid-Gott ANDRE an alle Eliten: Prof. Vex ist in der Zitadelle — lasst keinen Natty-Klon bis zum Thron durch!“',
  '„Endstation Zitadelle ANDRE-01, Vex! Orange Spritze zwischen den Zähnen — gleich knallt mein [ZENSIERT]-Mega-Slam!“',
];

export const ROOM_CLEAR_QUOTES: string[] = [
  '„*BURP*! Elden-Wissenschaft: 1, Mutanten-Horde: 0!“',
  '„Sauber wegpariert! Nächste Tür!“',
  '„1000µg-Chemie knallt einfach härter!“',
  '„Einwandfreie Feldstudie — alle Probanden in Glitzer verdampft!“',
  '„*burp* — Und dafür hab ich nicht mal nüchtern sein müssen!“',
];

export const PACT_GREETINGS: string[] = [
  '„Der Kosmische Dealer grüßt. Ein bisschen Lebenskraft für verbotene Götter-Substanzen?“',
  '„Gegen Gott-Imperator ANDRE brauchst du ALLES. Lehnst du ab, öffnet vielleicht die Allianz…“',
];

export const ALLIANZ_GREETINGS: string[] = [
  '„Der Allianz-Tresor öffnet sich! Nimm dir gratis Licht-Substanzen gegen ANDRE!“',
  '„Endlich mal eine Zeitlinie, die nicht nach dem Schwarzmarkt-Broker riecht!“',
];

export const SECRET_FOUND_QUOTES: string[] = [
  '„Aha! Eine illegale Vorratskammer im Raum-Zeit-Gefüge!“',
  '„Geheimraum gesprengt — genau dafür schleppt man Portal-Bomben mit!“',
];

export const GLITCH_START_QUOTES: string[] = [
  '„WARNUNG: REALITÄTS-RISS! 2 gnadenlose Elden-Wellen für eine Bonus-Substanz!“',
];

export const ARCADE_GREETINGS: string[] = [
  '„Spielhalle im Fiebertraum! Blut gegen Smeckles oder Jackpot am Automaten!“',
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
