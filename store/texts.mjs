// The texts of VectorWings in the App Store. `node store/texts.mjs` checks them against Apple's limits and writes them out to copy. A change is made here first.
// Nothing in here promises what the app does not do, and no other game is named (App Review 2.3.7, and our own rule: names, art and sound are our own).
// The game speaks German only, so there is one language.

export const common = {
  bundle: 'info.schmoldt.vectorwings', copyright: '2026 Matthias Schmoldt', colors: ['#2b4fb8', '#12235f', '#070c1c'],
  // pages of the maker on matthix.de
  urls: { support: 'https://matthix.de/vectorwings', marketing: 'https://matthix.de/vectorwings', privacy: 'https://matthix.de/vectorwings-datenschutz' },
  // Spiele: Action, Abenteuer
  categories: { primaryCategory: 'GAMES', primarySubcategoryOne: 'GAMES_ACTION', primarySubcategoryTwo: 'GAMES_ADVENTURE' },
  // Apple's questionnaire: cartoon or fantasy violence (ships and machines explode, nobody is hurt visibly). No chat, no web access, no purchases, no gambling.
  // Players see the call signs of others, which they choose themselves: that is content of users (App Review 1.2).
  age: 'Zeichentrick- oder Fantasygewalt: selten/schwach',
  // App privacy: linked to the account, not for tracking.
  privacy: ['Kontaktdaten → Name (Rufname)', 'Kennungen → Benutzer-ID', 'Nutzungsdaten → Spielinhalte (Fortschritt, Ergebnisse)'],
  reviewNotes: `VectorWings is a rail shooter. No sign-in is needed to review it: on the first start enter a call sign, the app plays as a guest.

1. Tap "KAMPAGNE", choose the first chapter and tap "STARTEN". The left half of the screen steers, the buttons on the right fire.
2. The pause button is at the top right.
3. "KERNJAGD" and "TREFFER AUF ZEIT" are arena matches; free places are flown by the computer.
4. Under "KONTO" a guest can create an account. "KONTO LÖSCHEN" on the same screen deletes it with all its data.

Without a network the game runs offline against the computer. The app sells nothing and shows no advertising. All music, voices and pictures are our own work.`,
};

export const texts = {
  name: 'VectorWings',
  subtitle: 'Weltraumshooter mit Staffel',
  promotional: 'Sieben Welten, sieben Bosse und eine Crew, die sich im Flug einmischt. Flieg allein mit deiner Staffel oder zu viert online.',
  keywords: 'Raumschiff,Koop,Multiplayer,Boss,Arcade,Weltall,Flug,Pilot,Action,Laser,Kampagne,Arena,offline',
  description: `Jemand lockt die Evakuierungsfähren mit Miras Stimme in eine Falle. Setz dich ins Cockpit, folge dem falschen Signal und finde heraus, wer dahintersteckt.

VectorWings ist ein schneller Weltraumshooter im Low-Poly-Look. Du fliegst durch Schluchten, Trümmerfelder und Häuserzeilen, weichst aus, rollst dich durch das Feuer und nimmst am Ende jeder Welt einen Boss auseinander.

DIE KAMPAGNE
• Sieben Kapitel, vom Flusshafen auf Kaskade bis zur Feuerkrone auf Vesper
• Sieben Bosse mit eigenen Phasen und Schwachstellen
• Zwischensequenzen, die mit jedem Sieg weitererzählen
• Medaillen für gute Trefferleistungen

DEINE STAFFEL
• Mira, Brakk, Sola und Pip fliegen mit und melden sich über Funk: wenn sie getroffen werden, wenn du sie rettest und wenn etwas Großes auftaucht
• Drei Schiffe: die ausgewogene Lanze, der schnelle Sperber und die gepanzerte Bastion
• Laser, Zielsuchschuss, Smart-Bombe, Fassrolle, Looping und Boost

GEMEINSAM ODER GEGENEINANDER
• Koop-Kampagne online für bis zu vier Piloten, mit einem Raumcode für Freunde
• Kernjagd: Jedes Schiff trägt drei Schildkerne. Wer zuletzt fliegt, gewinnt.
• Treffer auf Zeit: ein Rennen gegen die Uhr
• Freie Plätze übernimmt die Crew

MUSIK, DIE MITSPIELT
• Jede Welt hat ihr eigenes Stück, und die Bosse bringen ihr eigenes mit
• Die Musik zieht an, wenn viele Gegner da sind oder dein Schild fast leer ist

OHNE UMWEGE
• Allein geht es ohne Lobby direkt los
• Kein Konto nötig. Mit einem MatGame-Konto bleiben Fortschritt und Medaillen auf allen Geräten.
• Ohne Netz fliegst du offline mit der Crew
• Keine Werbung und keine Käufe`,
  whatsNew: 'Die erste Version von VectorWings.',
  // the pictures, in this order: [scene, heading, line]
  shots: [
    ['flight', 'Durch die Schlucht', 'Sieben Welten im Low-Poly-Look'],
    ['boss', 'Finde die Schwachstelle', 'Ein Boss am Ende jeder Welt'],
    ['radio', 'Deine Staffel redet mit', 'Mira, Brakk, Sola und Pip am Funk'],
    ['arena', 'Kernjagd', 'Wer zuletzt fliegt, gewinnt'],
    ['map', 'Folge dem Signal', 'Von Kaskade bis Vesper'],
    ['hangar', 'Drei Schiffe', 'Lanze, Sperber und Bastion'],
  ],
  // which picture of the short series of a flight (ios/UITests/StoreScreenshotTests): looked at and chosen by hand
  picks: { iphone: { flight: 4, boss: 4, radio: 6, arena: 1 }, ipad: { flight: 3, boss: 1, radio: 4, arena: 2 } },
};

const limits = { name: 30, subtitle: 30, promotional: 170, keywords: 100, description: 4000 };

export function check() {
  const problems = Object.entries(limits).filter(([field, limit]) => [...texts[field]].length > limit)
    .map(([field, limit]) => `${field}: ${[...texts[field]].length} of ${limit}`);
  if ([...common.reviewNotes].length > 4000) problems.push('reviewNotes: more than 4000');
  if (/, /.test(texts.keywords)) problems.push('keywords: a space after a comma wastes a character');
  return problems;
}

if (process.argv[2] === 'json' && process.argv[1]?.endsWith('texts.mjs')) console.log(JSON.stringify({ common, texts: { de: texts } }));
else if (process.argv[1]?.endsWith('texts.mjs')) {
  for (const field of Object.keys(limits)) console.log(`--- ${field} (${[...texts[field]].length}/${limits[field]})\n${texts[field]}`);
  console.log(`--- review notes\n${common.reviewNotes}`);
  const problems = check();
  if (problems.length) { console.error('\n' + problems.join('\n')); process.exit(1); }
}
