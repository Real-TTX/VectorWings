# CLAUDE.md

Guidance for working in this repository. Keep it in sync with the code.

## What VectorWings is

A low-poly rail shooter in the browser (Babylon.js 8): a co-op campaign of seven chapters for 1–4 pilots with bosses, smart bombs, charged homing shots,
barrel rolls, loops and wingmen, plus an all-range arena with **Kernjagd** (three shield cores per ship, boost-ramming steals one) and **Treffer auf Zeit**.
Genre like the classic 90s rail shooters – **names, crew (Mira the otter, Brakk the badger, Sola the lynx, Pip the owl), ships, worlds and art are our own:
never copy another game**.

VectorWings is a **plugin of MatGame** (`../MatGame`, read its CLAUDE.md). It runs on a MatGame master (`/vectorwings/`, hub `/vectorwings/hub`,
admin `/Admin/VectorWings`), as its own image (port 2776), in the Windows app (MatGame.Shell) online or offline (`VectorWings.Local`), and in the iOS app
(`ios/`, MatGame's `ios/MatGameShell`) online or offline (`src/client/net/local.js`, the JS twin of `VectorWingsLocal` – keep both in step).

## Build / run / test

- `npm ci && npm run build` – bundles `src/client/main.js` (+ SignalR + the MatGame SDK copied from `../MatGame/sdk/js`) into
  `src/VectorWings.Module/wwwroot/vendor/flight-bundle.js`. `npm run build -- --watch` for development.
- `dotnet build VectorWings.slnx`, `dotnet test VectorWings.slnx` (room rules, levels, offline profile; no database).
- `node --test tests/client/*.test.mjs` checks the connection, single methods of the app class (app.test.mjs reads them out of main.js), the account screen and its sentences, the notice line, the pilot file, the menu cursor, the offline game in the page, mobile controls, pilot animation and engine placement, enemy poses, pooled models, streamed terrain, arena arches, planet layers and all campaign bosses. The boss tests run Babylon's NullEngine through intros, phase changes and defeat.
- The HUD reuses the cinematic pilot rigs. After editing a face, run `node scripts/portraits.mjs mira` (omit the name for all eight) and commit the generated `img/crew/*-hud.webp` sheets. This optional step needs `npm install --prefix artifacts --no-save playwright-core` and Playwright's Chromium headless shell. The regular build uses the checked-in sheets. The client tests cover the atlas dimensions, expressions, shields and arena cores.
- Previews without a server: `node scripts/serve.mjs` → `http://localhost:2789/vectorwings/?preview=1&mission=0&t=20&god`
  (`mode=Battle|Timed`, `ship=0..2`, `bots=0`, `clean` hides the HUD, `weak` = boss with 8 % HP, `quality=low|medium|high`; `preview=main|map|hangar|options` opens a screen, `preview=menu` starts at the title, `locked` keeps the map locks). The preview uses
  `src/client/net/loopback.js`, a JS copy of the room rules – keep it in step with `Room.cs`.
- Local stack: `docker compose -f compose.local.yml up -d --build` → http://localhost:2776/vectorwings/. Client-only changes:
  `npm run build && sh artifacts/deploy-client.sh` copies the bundle into the running container (artifacts/ is git-ignored).
- Browser checks: Playwright's own headless shell (`../TurboToys/tools/node_modules/playwright-core`). Scripts in artifacts/ (not committed):
  `shot.mjs`, `play.mjs` (holds keys, series of screenshots + game state), `mp.mjs` (two guests online: Campaign/Battle/Timed), `perf.mjs`,
  `windows-check.mjs` (the published exe through CDP). Look at the screenshots.
- Windows app: `dotnet publish src/VectorWings.App -c Release -r win-x64 -o artifacts/windows`; test with
  `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9786`, `MATGAME_NO_UPDATES=1`, `MATGAME_PORTABLE=1`.
- iOS app (`ios/`, XcodeGen, bundle `info.schmoldt.vectorwings`): built on the Mac mini from the PC with `bash ios/scripts/mac.sh build|test|run|screenshots|archive|testflight`.
  mac.sh builds the client, copies `ios/`, the web files (as `Web/vectorwings`) and `../MatGame/ios/MatGameShell` to the Mac (`VectorWings/ios` and
  `MatGame/ios/MatGameShell` in `/Volumes/Data/Development`); `SKIP_WEB=1` keeps the web files there. `test` = the shell's unit tests + the UI tests (`ios/UITests`:
  FlightTests with a fresh install, an offline flight, its pause, a result, OPTIONEN, KONTO and MULTIPLAYER offline; AccountTests with a master inside the test, TestMaster.swift;
  `MATGAME_ONLINE=1` also a guest on the real master in a Kernjagd – it makes a guest account there).
  The iOS app plays against one master (Info.plist `MatGameFixedServer`, app.info `fixedServer`, https://games.matcloud.info): no server choice, `boot()` signs in as
  a guest with the pilot's call sign, and the menu entry SERVER becomes KONTO (`ui/account.js`): the guest gets an account and keeps its progress, or signs in with
  another one after a question, because its progress stays behind; ABMELDEN goes back to a guest, KONTO LÖSCHEN deletes the account or the guest on the master after a question (Apple asks for both). A master forgets a device after half a year without a start: when an account
  flew here before (`vectorwings.account`), the app says that it flies as a guest now (`forgotten`). Without the master, or when it does not answer in 15 seconds, the app
  flies offline; it looks for the master again by itself in the menus (`look()`: the network or the pilot is back) and says so. When MatGame wants a newer app (426 from
  the game or its hub, a newer platform protocol) it flies offline too, and a notice and KONTO say that only an update helps (connection `outdated`). A side that knows
  no pilot gets the pilot file of the device (`takesPilotAlong`), nobody fills it in twice. An app switch opens the pause menu.
  Only in the iOS app (body `.ios`): the head with name and version and the part ÜBER in OPTIONEN. Debug builds take `MATGAME_SERVER` (`https://offline.invalid` = offline).
  On a touch screen (`nav.lastDevice === 'touch'`, body `.touch-nav`) there are no key prompts: every screen has a `.touch-only [data-back]` button, ‹ ZURÜCK, which stays while a long screen
  scrolls (touch.css), and whatever a finger has to hit is at least 44 px high (but for the nine entries of the main menu on a phone). A page opens at its top there (nav.screen()). iPhones are 667 to
  956 pt wide and lie on their side: what is meant for them hangs on the height (`max-height: 520px`), the 860 px of flight.css are for narrow windows. `fetch-screenshots` brings
  `build/screenshots` back – look at them. `run` prints the page's errors; `MATGAME_QUERY=preview=1&mission=0` opens a preview in debug builds.
  The icon is `branding/icon-bleed.svg` at 1024 px, RGB without alpha (`ios/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon.png`). TestFlight as for the
  Mat apps (MatDoMobile docs/RELEASE.md: one upload at a time on the Mac; the app must exist in App Store Connect first).
- App Store: texts, pictures and the notes for App Review stand in App Store Connect as a draft of 1.0; submitting is a step of its own, on the word of the owner. Pictures:
  `ios/scripts/store-shots.sh build` and `shoot` on the Mac (`UITests/StoreScreenshotTests`: a short series per flight, `?store` leaves the word VORSCHAU out of a preview), the
  raw pictures into `ios/build/store`, look at them, choose one of each series in `store/texts.mjs` (`picks`), `node store/render.mjs`, then
  `STORE_REPO=<checkout> bash Development/Tools/DemoServers/asc-draft.sh vectorwings texts,review,pictures`. German only, no account needed.

## Rules (from the owner's guidelines — keep them)

- **Git:** branches `main` (release) and `dev` (nightly). Commits only under the owner's name; **no Co-Authored-By or other contributor lines**, no generated-by lines in PRs.
- **Versions:** `0.3.<build>-<date>` / `nightly-<build>-<date>` / `local-<date>` (`Directory.Build.props`, CI). The iOS app has its own: `MARKETING_VERSION`, 1.0 like the draft
  in App Store Connect (Apple wants both to be the same). `VectorWingsModule.Protocol` and the min client
  rise only with a hub change old apps cannot follow (docs/PROTOCOL.md).
- **Docker:** one Dockerfile, compose files for release/dev/local, no `${VARIABLES}`, no `.env`, always a stack (`name:`).
- **C#:** Microsoft conventions, readable names, flat code. Results go to schema `vectorwings` (tables `Match`, `PilotResult`; columns are added with `ADD COLUMN IF NOT EXISTS`).
- **Offline rule:** `VectorWings.Local` and `net/local.js` answer every hub method and API call with the online shapes. The pause menu stops the flight for a pilot alone
  with the crew, online too (`Room.Pause`); a squadron flies on.
- **Music and voices are our own**, like the names and the art: no melody, line or voice of another game. All sound is made in code, there are no audio files.
- Texts in the game are German.

## Map

```
src/VectorWings.Core     Levels.json (shared with the browser: kinds, missions with waves/pickups/props/boss parts+phases, arena), Levels.cs (loads it, protocol records),
                         Room.cs (the match: lobby, seats, driver, reports, rules, boss phases, arena rules, result)
src/VectorWings.Module   VectorWingsModule (IGameModule, /api/progress, /api/profile), FlightHub + GameTicker (20 Hz), RoomRegistry, ProgressStore (Npgsql: Match, PilotResult, Pilot),
                         Pages/Admin/VectorWings (overview, Player = pilot file + granted missions + reset)
src/VectorWings.Local    VectorWingsLocal (ILocalGame: the room offline, flight-progress.json)
src/VectorWings.App      the Windows app (MatGame.Shell + embedded wwwroot + VectorWingsLocal)
src/client               the browser part (bundled):
  main.js                app: game menus (press start, pilot, main, multiplayer, map, hangar, lobby, options, help), MatGame connection, lobby, result tally, previews
  ui/flight-menu.js       main menu pilot and chapter panel, menu-scene.js frames the selected ship and both wingmen; its hangarView() puts the ship beside the card of
                         HANGAR and PILOTENAKTE, on an upright screen above or below it, and follows the breakpoints of flight.css
  overworld.js           one flight path in Levels.json order, chapter selection by keyboard, pad, tap and swipe. Cleared chapters, grants and the first missing chapter are playable
  render/planets.js      seven rotating worlds with local weather, orbital traffic, satellites and independent shadows. The globe, atmosphere and orbital layers scale together on selection.
  cinema/                Babylon.js crew, bridge, animated models and flight shots. script.js has a prologue at index 0 and film id + 1 after each successful mission.
                         The local timeline never blocks a room. Preview the library with ?preview=films or a specific film with ?preview=film&scene=0 through 7.
  render/cockpit.js      cockpit camera, motion, warning lights and flight telemetry. Use ?preview=1&camera=cockpit for a temporary cockpit flight.
                         canopy and dashboard share one mesh. Avionics and attitude paint the radar, flight and system displays into a single texture.
  ui/nav.js              console-style menu navigation (keys, gamepad, pointer) over [data-nav] items
  ui/notice.js           the line over every screen: a message for five seconds ('info', or 'error' when something went wrong), what lasts (the connection is gone), and
                         "Moment …" when an answer takes its time. App.notice() in main.js writes there, App.task() runs whatever waits for MatGame
  pilot-file.js          callsign, avatar and ship on this device. What MatGame did not get waits (`unsent`, also over a restart): refresh() sends it before it asks for the
                         progress, and until then the file of MatGame does not replace it. It belongs to the account that changed it: flies() drops it for another one
  ui/pilot-screen.js     the pilot screen (KONTO in the iOS app): its buttons and forms, wait() while MatGame has to answer; account.js decides what it shows (accountView) and
                         holds the sign-in with a code
  words.js               sentences that depend on the version, the device or an error: plain(error) turns what the hub and the browser say into German
  game/game.js           one match: clock sync, own/bot/remote ships, deterministic enemies + fire, shots, bolts, charged shots, bombs, pickups, boss, camera direction, reports
  game/pilot.js          flight model (rail + arena), barrel roll, tilt, loop/U-turn, boost/brake meter, weapons; game/bots.js wingmen and arena bots
  level.js rail.js       wave expansion and movement patterns; the curved rail (rail coordinates s/x/y ↔ world)
  render/                stage (engine, sky shader, water shader, backdrop, post-processing, glow), kit (low-poly modelling), models (ship and enemy registry, pickup recipes), actors (views), fx (SPS effects)
                         airframe (hinges, nozzle petals, rotors), lance and wingmates (pilot geometry), propulsion (jet ribbons, wingtip vortices, shadows)
                         interceptors, heavies, sentinels (enemy geometry), enemy-views (instancing and poses), paint (shared metal shader for pilots, enemies and bosses)
                         planets (animated campaign globes and the terrain seen from the bridge)
  worlds/                themes, common (chunk streaming, terrain strips, trees), shores (canyon, waterfalls and lake settlements), river, desert, orbit, city, frost, tempest, caldera, arena
  bosses/                base (parts, armour, scheduling), finish (paint, edge lighting, hit and damage feedback), carapace (bevels and rings), signal (shared phase cues),
                         warden and river-armor (river), borer (desert), frigate (orbit), arachnid (city), icebreaker (frost), stormray (tempest), conductor (caldera)
  convoy.js (evacuation ferries), hud.js (nameOf: a pilot without a callsign goes by the name of his avatar, everywhere), crew-hud.js (animated portraits, shield damage and repair), menu-scene.js net/loopback.js
  input.js touch.js      independent contacts, floating or fixed stick. Pushing beyond full pitch engages boost or brake with level steering. The gesture is optional and buttons take priority.
  audio.js               volumes, limiter, effects with their place left and right, speak() (the music steps back), music('stage'|'boss', key), mood()
  audio/                 instruments.js (15 sampled instruments and the drums, rendered in code), score.js (chords, patterns and tunes → notes), songs.js (all music: a piece per
                         world, arenas, warning, three boss themes, menu, chart, films), player.js (sequencer; layers `heat` = many enemies, `danger` = empty shield, `pull` = tempo
                         of the last boss phase), voice.js (cached synthetic 16 kHz calls per pilot, grouped by the line's vowels and punctuation, shared timing for sound and jaw), effects.js
                         `node scripts/listen.mjs` renders everything to artifacts/listen/*.wav with the real player; look at its table after a change (level, peaks, tuning)
  game/chatter.js        what the squadron says about hits, rescues, series and the boss; Watcher reads the flight, Chatter picks speaker and line (never twice in a row)
  net/connection.js      from the SDK's connect() to the transport: guest sign-in, hub or offline game (also for an app that is too old), when the app looks for the master
                         again, when the pilot file goes along, whether the master has forgotten the device. boot(), reach() and take() in main.js follow it; the line at
                         the edge always says how it ended, a notice says that the connection broke
  net/local.js           VectorWingsPageLocal: the offline game in the page for the iOS app (hub methods, /progress, /profile, the saved profile; room = LoopbackRoom)
src/VectorWings.Module/wwwroot   index.html, flight.css, navigation.css (formation and campaign chart), instruments.css, touch.css, cinema.css, img (mark, cover, title art, crew portraits, nebula, mission stills), vendor (bundle), matgame (SDK copy)
tests/VectorWings.Tests  RoomTests
ios/                     the iOS app: project.yml (XcodeGen), App/VectorWingsApp.swift (MatGameView), Resources (icon), UITests (FlightTests, AccountTests), scripts (mac.sh, build.sh, testflight.sh, check-release.sh)
store/                   the App Store: texts.mjs (texts, notes for App Review, which picture of a series; checked against Apple's limits with `node store/texts.mjs`), render.mjs (headings above the pictures → store/shots)
branding/                icon.svg (the mark), icon-bleed.svg (the iOS icon)
docs/PROTOCOL.md         hub, reports, frames, who decides what, offline
```
