# VectorWings

Ein Low-Poly-Weltraumshooter im Stil der klassischen Schienen-Shooter: eine **Koop-Kampagne** mit sieben Kapiteln und Bossen für ein bis vier Piloten,
dazu die Arena mit **Kernjagd** (jedes Schiff trägt drei Schildkerne – wer zuletzt fliegt, gewinnt) und **Treffer auf Zeit**.
Freie Plätze fliegt die Crew: Mira, Brakk, Sola und Pip.

## Starten

| Betriebsart | Einstieg |
|---|---|
| Eigenständiger VectorWings-Stack | http://localhost:2776/vectorwings/ |
| Gemeinsamer MatGame-Stack | http://localhost:2770/vectorwings/ |
| Administration | `/Admin/VectorWings` im jeweiligen MatGame-Host |
| pgAdmin in Dev und Local | http://localhost:2778/ |
| Windows | VectorWings-App mit MatGame-Serverwahl und Offline-Spiel gegen die Crew |
| iPhone und iPad | VectorWings-App (`ios/`, MatGame-Hülle für iOS): online als Gast oder mit MatGame-Konto auf games.matcloud.info, sonst offline gegen die Crew; Querformat auf dem iPhone |

```powershell
docker compose up -d                                  # Release
docker compose -f compose.dev.yml up -d               # Nightly
docker compose -f compose.local.yml up -d --build     # lokal gebaut (MatGame liegt nebenan)
```

## Spielen

- **Menüs** wie bei einer Konsole: Pfeiltasten/WASD, Gamepad oder Maus; Enter/A wählt, Esc/B geht zurück, T/Y ist die Zusatzaktion (unten stehen immer die passenden Tasten).
- **Pilotenakte:** Rufname (Vorgabe aus dem MatGame-Konto), einer von acht Avataren und das Startflugzeug – beim ersten Start und jederzeit im Hauptmenü.
- **Kampagne „Das falsche Signal“**. Jemand lenkt mit Miras Stimme die Evakuierungsfähren in eine Falle. Folge dem Signal von Kaskade über Sirok, Veyra und Altglanz zum Eisarchiv auf Nivalis, zu den Windinseln von Pelagos und in die Zitadelle von Vesper. Im Funk und nach jedem Sieg erfährst du, wohin die Spur führt.
- **Musik und Funk**. Jede Welt hat ihr eigenes Stück, vor dem Boss kommt eine Warnung und dann sein Thema. Im Funk und in den Filmen spricht jedes Crewmitglied in seinem eigenen Rhythmus. Der Text steht zum Mitlesen im Bild. Musik, Funk und Effekte haben in den Optionen je einen Regler.
- **Zwischensequenzen** zeigen die Crew auf der Brücke und den Konvoi im Orbit. Beim ersten Kampagnenaufruf ohne abgeschlossene Kapitel läuft der Prolog. Jeder Sieg schaltet den nächsten Film frei. Unter **Sternenkarte → Filme** (X) kannst du ihn wiederholen. Die Figuren sprechen in stilisierten Silben mit deutschen Untertiteln. Enter oder A aktiviert die gewählte Taste, Esc oder B überspringt den Film. Im Koop entscheidet jeder Pilot für sich.
- Die **Sternenkarte** öffnet das erste noch fehlende Kapitel. Alle Siege bleiben für Wiederholungen erhalten, auch aus älteren Spielständen mit Lücken. Medaillen zeichnen Trefferleistungen aus. Administratoren können einzelne Kapitel pro Spieler freigeben.
- **Allein** startet eine Mission sofort. Für Freunde öffnest du unter *Multiplayer* eine eigene Staffel und teilst den Raumcode. Über *Multiplayer* kannst du auch während einer Koop-Mission einen Crew-Platz übernehmen.
- **Kernjagd / Treffer auf Zeit:** direkt vom Titelbild, die Lobby füllt freie Plätze mit Bots.
- **Hangar:** drei Schiffe – *Lanze* (ausgewogen), *Sperber* (schnell, lädt schneller), *Bastion* (schwer gepanzert, Doppellaser ab Start).
- Ringe: Silber +30 Schild, Gold +30 und jeder dritte ein Extraleben, der grüne Leuchtring +50. Kapseln: rot = Smart-Bombe, blau = nächste Laserstufe.
- Eine **Medaille** gibt es, wenn die Staffel eine Mission mit genug Treffern abschließt.

| | Tastatur | Gamepad | Touch |
|---|---|---|---|
| **Maus** (Optionen → Maussteuerung) | Zeiger um die Bildmitte steuert, links feuert, rechts halten lädt, Rad drücken bombt, Rad drehen rollt | | |
| Steuern | WASD / Pfeile | linker Stick | Links aufsetzen und ziehen |
| Laser (halten = Dauerfeuer) | Leertaste | A | Feuer |
| Zielsuchschuss (halten, loslassen) | F | X | Lock |
| Smart-Bombe (nochmal = zünden) | B | B | Bombe |
| Boost / Bremse | Umschalt / Strg | RB / LB | Stick über den Rand ↑ / ↓ oder Tasten |
| Fassrolle antippen, Neigen halten | Q / E | LT / RT | Links / Rechts |
| Looping (Arena: Wende) | R | Y | Loop |
| Cockpit-/Verfolgerkamera · Pause | C · Esc | Back · Start | Kamerasymbol · II |

Auf dem Handy ist der erste Kontakt auf der linken Bildschirmhälfte die Mitte des Sticks. Im Ring steuerst du die Flugrichtung. Schieb den Daumen gerade über den oberen Rand hinaus für **Boost** oder über den unteren zum **Bremsen**. Sobald der Ring blau oder orange leuchtet und der Name in der Mitte erscheint, kannst du seitlich lenken und gleichzeitig rechts feuern. Zurück zur Mitte oder loslassen für normales Tempo. Die separaten Tasten bleiben verfügbar.

In **Optionen** und **Pause** kannst du die Tempogesten abschalten, den Stick fixieren, die Empfindlichkeit von 60 bis 160 Prozent einstellen und Dauerfeuer beim Lenken aktivieren. Beim Aufladen mit LOCK setzt das Dauerfeuer aus. Das Gerät speichert die Einstellungen.

## Entwicklung

VectorWings und MatGame liegen als Nachbarverzeichnisse. Der Clientbuild kopiert das MatGame-SDK und bündelt Babylon.js und SignalR in das Spielmodul.

```powershell
npm ci
npm run build
node scripts/serve.mjs            # Vorschau ohne Server: http://localhost:2789/vectorwings/?preview=1&mission=0
dotnet test VectorWings.slnx
dotnet publish src/VectorWings.App -c Release -r win-x64
bash ios/scripts/mac.sh test      # iOS auf dem Mac mini: Hülle + UI-Tests im Simulator (Git Bash)
```

Protokoll und „wer entscheidet was“: [docs/PROTOCOL.md](docs/PROTOCOL.md). Hinweise für die Arbeit am Code: [CLAUDE.md](CLAUDE.md).

Der Workflow baut alle Branches. Aus `main` entstehen Release-Images und der Release-Kanal der Windows-App, aus `dev` Nightly-Images und der Nightly-Kanal.
Mit `MATGAME_DISPATCH_TOKEN` stößt der Workflow danach den Build des gemeinsamen MatGame-Images an.
