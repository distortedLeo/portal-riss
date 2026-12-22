export const TITLE_QUOTES: string[] = [
  '„Rein ins Portal, 10 Minuten Abenteuer — rein und raus, *burp*!“',
  '„Wenn du stirbst, klone ich dich einfach leicht schief nach.“',
  '„Die Bürokraten haben den Keller beschlagnahmt. Zeit für Plasma.“',
  '„Keine Sorge, die Mutationen sind zu 68 % reversibel.“',
  '„Sammle alles auf, was grün leuchtet. Was soll schon passieren?“',
];

export const DEATH_QUOTES: string[] = [
  '„Tja, diese Zeitlinie können wir offiziell abschreiben.“',
  '„Ich hab dir gesagt, du sollst den Portal-Blink benutzen!“',
  '„Immerhin ein statistisch wertvoller Tod für die Forschung.“',
  '„Kopf hoch — in Dimension C-882 hast du den Raum geschafft.“',
  '„Das Galaktische Amt bedankt sich für dein vorzeitiges Ableben.“',
];

export const VICTORY_QUOTES: string[] = [
  '„BOOM! Multiversum gerettet — und mein Kaffee ist noch warm!“',
  '„Der Rat der Vexe liegt im Dreck. Bock auf noch ’ne Runde im Riss?“',
  '„Wissenschaft: 1. Abgedrehte Schleim-Bürokraten: 0.“',
];

export const SHOP_GREETINGS: string[] = [
  '„Psst! Blorg hat heiße Ware aus drei illegalen Dimensionen!“',
  '„Kein Umtausch, keine Quittung, nur bare Smeckles!“',
  '„Du siehst aus, als bräuchtest du dringend verdächtige Chemie.“',
];

export const PACT_GREETINGS: string[] = [
  '„Der Kosmische Broker grüßt. Ein bisschen Lebenskraft für Götter-Tech?“',
  '„Herz-Container sind überbewertet. Lehnst du ab, kommt vielleicht die Allianz...“',
];

export const ALLIANZ_GREETINGS: string[] = [
  '„Der Allianz-Tresor öffnet sich! Wähle weise — gratis & ohne Seelen-Klausel.“',
  '„Endlich mal eine Zeitlinie, die nicht nach dem Broker riecht!“',
];

export const SECRET_FOUND_QUOTES: string[] = [
  '„Aha! Eine illegale Abstellkammer im Raum-Zeit-Gefüge!“',
  '„Geheimraum gesprengt — genau dafür schleppt man Bomben mit!“',
];

export const GLITCH_START_QUOTES: string[] = [
  '„WARNUNG: Realitäts-Riss! Überlebe 2 Wellen für ein Bonus-Item!“',
];

export const ARCADE_GREETINGS: string[] = [
  '„Spielhalle im Multiversum! Blut gegen Münzen oder Glück am Automaten!“',
];

export function pickRandom<T>(arr: readonly T[], rng?: () => number): T {
  const r = rng ? rng() : Math.random();
  return arr[Math.floor(r * arr.length) % arr.length];
}
