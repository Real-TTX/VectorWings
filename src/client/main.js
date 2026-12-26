// VectorWings in the browser and in the app: game menus (controller navigation), the campaign map, MatGame connection
// (online / offline in the app), lobby, the match and the result tally.
import * as signalR from '@microsoft/signalr';
import { connect, host, isUpdateError, LocalTransport, OnlineTransport } from '../VectorWings.Module/wwwroot/matgame/index.js';
import { atMost, forgotten, looksAgain, start, takesPilotAlong, transportFor } from './net/connection.js';
import { Stage } from './render/stage.js';
import { Effects } from './render/fx.js';
import { SHIPS } from './render/models.js';
import { Hud, CREW, AVATARS, avatarOf, nameOf } from './hud.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { Game } from './game/game.js';
import { MenuScene } from './menu-scene.js';
import { Overworld } from './overworld.js';
import { FILMS } from './cinema/script.js';
import { Movie } from './cinema/movie.js';
import { PilotFile } from './pilot-file.js';
import { Nav } from './ui/nav.js';
import { Notice } from './ui/notice.js';
import { FlightMenu } from './ui/flight-menu.js';
import { PilotScreen } from './ui/pilot-screen.js';
import { accountName } from './ui/account.js';
import { lobbyHint, LOST, nameHint, NO_CONNECTION, ONLY_ONLINE, OUTDATED, pauseText, plain, release, ROOMS, SIGNED_OUT, UNSAVED, WORKING } from './words.js';
import { LEVELS } from './level.js';
import { LoopbackRoom } from './net/loopback.js';
import { VectorWingsPageLocal } from './net/local.js';
import './worlds/all.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const GAME = 'vectorwings';
const MODE_NAMES = { Campaign: 'KAMPAGNE', Battle: 'KERNJAGD', Timed: 'TREFFER AUF ZEIT' };
const NETWORK = { connecting: 'Verbinde …', online: 'MATGAME ONLINE', lost: 'VERBINDUNG UNTERBROCHEN', offline: 'OFFLINE', outdated: 'UPDATE NÖTIG' };
/** How long the pilot waits for MatGame when he leaves a game (milliseconds). */
const PATIENCE = 3000;
/** KONTO in the menu: a key instead of the server. */
const KEY_ICON = 'M12 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0Z M12 12h10 M18 12v4 M21.5 12v3';
const chapters = LEVELS.missions;
/** The number on a planet and in the picture of a mission. In a sentence or a title a chapter has no zero in front. */
const plate = i => String(i + 1).padStart(2, '0');
const PROMPTS = {
    press: [['a', 'START']],
    pilot: [['a', 'WÄHLEN'], ['b', 'ZURÜCK']],
    main: [['ud', 'WÄHLEN'], ['a', 'OK'], ['b', 'ZURÜCK']],
    multi: [['a', 'BEITRETEN'], ['y', 'AKTUALISIEREN'], ['b', 'ZURÜCK']],
    map: [['lr', 'MISSION'], ['a', 'STARTEN'], ['y', 'CREW AN/AUS'], ['x', 'FILME'], ['b', 'ZURÜCK']],
    films: [['a', 'ANSEHEN'], ['b', 'KARTE']],
    hangar: [['lr', 'SCHIFF'], ['a', 'FLIEGEN'], ['b', 'ZURÜCK']],
    lobby: [['a', 'WÄHLEN'], ['b', 'VERLASSEN']],
    profile: [['a', 'WÄHLEN'], ['b', 'ZURÜCK']],
    options: [['lr', 'ÄNDERN'], ['b', 'ZURÜCK']],
    help: [['b', 'ZURÜCK']]
};

class App {
    constructor() {
        const quality = params.get('quality') ?? localStorage.getItem('vectorwings.quality') ?? 'auto';
        this.stage = new Stage($('flight'), { quality });
        this.fx = new Effects(this.stage);
        this.hud = new Hud((speaker, text, mood) => this.audio.speak(speaker, text, { mood }));
        this.flightMenu = new FlightMenu();
        this.input = new Input();
        this.audio = new Audio();
        this.nav = new Nav({ sound: kind => this.audio.play(kind === 'move' ? 'click' : kind === 'back' ? 'empty' : 'select', kind === 'move' ? .6 : 1) });
        this.nav.onDevice = () => this.prompts();
        this.line = new Notice($('notice'));
        this.ship = Number(localStorage.getItem('vectorwings.ship') ?? 0) % SHIPS.length;
        const previewId = Number(params.get('mission'));
        this.mission = params.has('preview') && chapters[previewId] ? previewId : 0;
        this.mode = 'Campaign';
        this.screen = null;
        this.hangarReturn = 'main';
        this.state = null;
        this.slot = -1;
        this.game = null;
        this.film = null;
        this.backdrop = null;
        this.progress = null;
        this.cleared = new Set();
        this.file = new PilotFile(localStorage);
        this.accountName = '';
        this.needsProfile = false;
        this.transport = null;
        this.session = null;
        this.connection = 'connecting';
        this.lost = false;
        this.rooms = [];
        this.booting = null;
        this.fixed = false;
        this.needsPilot = false;
        this.generation = 0;
        this.busy = false;
        this.last = performance.now();
        document.body.classList.toggle('touch', matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0);
        this.pilotScreen = new PilotScreen(this);
        this.bind();
        this.settings();
        this.showShip(false);
        $('version').textContent = release(document.querySelector('meta[name=matgame-version]')?.content || 'dev');
        this.go('press');
        this.stage.engine.runRenderLoop(() => this.frame());
        window.__app = this;
    }

    frame() {
        const now = performance.now();
        const elapsed = (now - this.last) / 1000;
        const dt = Math.min(.05, elapsed);
        this.last = now;
        this.keepAwake();
        if (!this.game && this.screen === 'press') {
            this.nav.poll(dt);
            return;
        }
        const held = this.held;
        if (this.game) {
            if (!held) this.game.tick(dt);
        } else if (this.film) {
            if (this.film.tick(Math.min(.15, elapsed))) this.finishFilm();
        } else {
            this.backdrop?.tick(dt);
            if (this.screen === 'main') this.flightMenu.tick(now / 1000);
        }
        if (!this.game || !$('pause').hidden || !$('result').hidden) this.nav.poll(dt);
        this.fx.update(held ? 0 : dt);
        this.stage.update(held ? 0 : dt);
        const logic = performance.now();
        this.stage.scene.render();
        if (this.screen === 'map' && this.backdrop instanceof Overworld && !this.game) this.placeBadges();
        const done = performance.now();
        const perf = window.__perf ??= { logic: 0, render: 0, frame: 0 };
        perf.logic = perf.logic * .95 + (logic - now) * .05;
        perf.render = perf.render * .95 + (done - logic) * .05;
        perf.frame = perf.frame * .95 + dt * 1000 * .05;
        this.frames = (this.frames ?? 0) + 1;
        if (now - (this.fpsAt ?? 0) > 1000) { window.__fps = this.frames; this.frames = 0; this.fpsAt = now; }
    }

    /** A line for five seconds, or until the next one when it `stays`. `kind`: 'info', or 'error' when something went wrong. */
    notice(message = '', stays = false, kind = 'info') {
        this.line.show(message, stays, kind);
    }

    /** The screen of the device stays on while a film or a flight runs. A menu may go dark, also the one of the pause. */
    keepAwake() {
        const on = this.film ? !this.film.paused : !!this.game && !this.game.finished && $('pause').hidden;
        if (on === this.awake) return;
        this.awake = on;
        void host.keepAwake(on);
    }

    /** Does what the pilot asked for, and says what went wrong. */
    async attempt(action) {
        this.notice();
        try { await action(); }
        catch (error) { console.error(error); this.notice(plain(error), false, 'error'); }
    }

    /** The same, one after the other: a second tap does nothing while the first one still works. A sign-in that waits for the browser ends here. */
    async task(action) {
        if (this.busy) {
            // what KONTO has begun goes on in the menu for up to half a minute, a tap there needs an answer
            if (this.pilotScreen.working) this.notice(WORKING);
            return;
        }
        if (this.pilotScreen.signIn.waiting) this.pilotScreen.cancel();
        this.busy = true;
        // when MatGame takes its time the pilot sees that his tap has arrived. KONTO and the list of MULTIPLAYER say so themselves
        const over = this.line.slow(WORKING, () => (this.screen === 'pilot' && this.pilotScreen.working) || (this.screen === 'multi' && this.roomsLine === ROOMS.loading));
        try { await this.attempt(action); }
        finally {
            over();
            this.busy = false;
            this.settleRooms();
        }
    }

    // ─── Backdrops ──────────────────────────────────────────────────────────────────

    useBackdrop(kind) {
        if (this.game) return;
        const want = kind === 'map' ? Overworld : MenuScene;
        if (!(this.backdrop instanceof want) || (kind === 'map' && this.backdrop.stale)) {
            this.backdrop?.dispose();
            this.fx.clear();
            if (kind === 'map') {
                this.backdrop = new Overworld(this.stage, { design: this.ship, slot: 0, unlocked: this.unlocked(), cleared: [...this.cleared],
                    medals: this.progress?.medals ?? [], selected: this.mission, viewport: $('map-badges') });
                this.backdrop.onArrive = () => this.audio.play('ring', .35);
                this.backdrop.onMove = target => { this.audio.play('roll', .5); this.selectMission(target); };
                this.buildBadges();
            } else this.backdrop = new MenuScene(this.stage);
        }
        if (this.backdrop instanceof MenuScene) {
            if (kind === 'hangar' || kind === 'profile') this.backdrop.showHangar(this.ship, this.slot >= 0 ? this.slot : 0, kind === 'profile' ? -1 : 1);
            else this.backdrop.showFlight(this.screen === 'main' ? this.ship : null);
        }
    }

    nextChapter() {
        return chapters.find(m => !this.cleared.has(m.id))?.id ?? chapters.length - 1;
    }

    unlocked() {
        if (params.has('preview') && !params.has('locked')) return chapters.map(m => m.id);
        return [...new Set([...(this.progress?.unlocked ?? []), ...this.cleared, this.nextChapter()])];
    }

    // ─── Pilot file ─────────────────────────────────────────────────────────────────

    get profile() { return this.file.current; }

    pilot() {
        return this.profile ?? { callsign: this.accountName || 'Pilot', avatar: 'mira', ship: this.ship };
    }

    showPilotChip() {
        const p = this.pilot();
        $('pilot-chip').hidden = false;
        $('pilot-chip-name').textContent = nameOf(p).toUpperCase();
        $('pilot-chip-portrait').style.backgroundImage = `url(${CREW[avatarOf(p)].image})`;
    }

    openProfile() {
        const p = this.pilot();
        this.draft = { avatar: avatarOf(p), ship: p.ship ?? this.ship };
        // who never gave a name finds the field empty, with the one he goes by behind it
        $('profile-name').value = p.callsign === 'Pilot' ? '' : p.callsign;
        $('profile-hint').textContent = nameHint(this.session?.account);
        $('profile-avatars').replaceChildren(...AVATARS.map(key => {
            const b = document.createElement('button');
            b.type = 'button';
            b.dataset.nav = '';
            b.dataset.avatar = key;
            b.style.backgroundImage = `url(${CREW[key].image})`;
            b.innerHTML = `<span>${CREW[key].name.toUpperCase()}</span>`;
            b.onclick = () => { this.draft.avatar = key; this.renderDraft(); this.audio.play('select'); };
            return b;
        }));
        $('profile-ships').replaceChildren(...SHIPS.map((ship, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.dataset.nav = '';
            b.textContent = ship.name.toUpperCase();
            b.onclick = () => { this.draft.ship = i; this.ship = i; this.renderDraft(); this.audio.play('select'); };
            return b;
        }));
        this.renderDraft();
    }

    renderDraft() {
        const d = this.draft;
        for (const b of $('profile-avatars').children) b.setAttribute('aria-pressed', String(b.dataset.avatar === d.avatar));
        [...$('profile-ships').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === d.ship)));
        $('profile-portrait').style.backgroundImage = `url(${CREW[d.avatar].image})`;
        const given = $('profile-name').value.trim();
        $('profile-name').placeholder = nameOf({ callsign: this.accountName, avatar: d.avatar });
        $('profile-callsign').textContent = nameOf({ callsign: given || this.accountName, avatar: d.avatar }).toUpperCase();
        $('profile-role').textContent = SHIPS[d.ship].model.toUpperCase();
        if (this.screen === 'profile') this.backdrop?.showHangar?.(d.ship, 0, -1);
    }

    /** Whoever leaves the hangar or the pilot file without a decision flies the ship he had. */
    keepShip() {
        this.ship = this.file.ship(this.state?.pilots.find(p => p.slot === this.slot)) % SHIPS.length;
    }

    /** Whether an account or a guest flies on this device. MatGame may forget the device: then the app says why it flies as a guest (take). */
    remember(account) {
        if (this.fixed && account) localStorage.setItem('vectorwings.account', account.isGuest ? 'guest' : 'account');
    }

    /** The pilot file on the device belongs to the account that has signed out. */
    forgetPilot() {
        this.file.forget();
        this.accountName = '';
        localStorage.removeItem('vectorwings.account');
    }

    /** Hands the pilot file on (PilotFile.send). When MatGame did not get it the pilot hears so, unless the app sends it by itself (`quiet`). */
    async sendFile(quiet = false) {
        if (params.has('preview')) return null;
        const { transport } = this, progress = await this.file.send(transport);
        if (!quiet && !progress && this.file.unsent && transport?.mode === 'online') this.notice(UNSAVED, false, 'error');
        return progress;
    }

    async saveProfile() {
        const { avatar, ship } = this.draft;
        this.file.set({ callsign: $('profile-name').value.trim().slice(0, 20) || this.accountName || 'Pilot', avatar, ship });
        this.ship = ship;
        localStorage.setItem('vectorwings.ship', String(this.ship));
        const progress = await this.sendFile();
        if (progress) this.applyProgress(progress);
        this.needsProfile = false;
        this.showPilotChip();
        this.audio.play('ring');
        this.go('main');
    }

    applyProgress(progress) {
        this.progress = progress;
        this.cleared = new Set(progress.cleared);
        this.mission = this.nextChapter();
        // what waits for MatGame is newer than what it knows
        if (progress.pilot && !this.file.unsent) {
            this.file.set(progress.pilot);
            this.ship = this.profile.ship;
        }
        this.needsProfile = !progress.pilot && !this.file.unsent && !params.has('preview');
        if (this.screen === 'main') this.flightMenu.show(this);
        if (this.screen === 'hangar') this.showShip(false);
        if (this.backdrop instanceof Overworld) {
            this.backdrop.stale = true;
            if (this.screen === 'map') this.go('map');
        }
        this.showPilotChip();
    }

    // ─── Screens ────────────────────────────────────────────────────────────────────

    // A movie runs locally between the room clock stopping and the score screen.
    // Watching, pausing and replaying it never sends a report or advances a room.
    playFilm(index, after) {
        if (this.film) return;
        this.backdrop?.dispose();
        this.backdrop = null;
        this.endGame(false);
        this.fx.clear();
        this.input.enabled = false;
        this.input.reset();
        $('pause').hidden = true;
        this.screen = document.body.dataset.screen = 'cinema';
        document.body.classList.remove('menu');
        this.afterFilm = after;
        this.film = new Movie(this.stage, this.audio, index, this.ship);
        this.nav.enabled = true;
        this.nav.screen($('cinema'), { back: () => this.finishFilm() });
        this.last = performance.now();
    }

    finishFilm(cancel = false) {
        if (!this.film) return;
        const next = this.afterFilm;
        this.film.dispose();
        this.film = this.afterFilm = null;
        this.audio.music('menu');
        if (!cancel) next();
    }

    library() {
        const open = params.has('preview') && !params.has('locked');
        $('film-list').replaceChildren(...FILMS.map((film, index) => {
            const item = document.createElement('button');
            const available = !index || open || this.cleared.has(index - 1);
            const label = index ? index === chapters.length ? 'Epilog' : 'Nach Kapitel ' + index : 'Prolog';
            item.dataset.nav = '';
            item.disabled = !available;
            if (available) {
                item.style.backgroundImage = 'url(img/cinema/' + index + '.jpg)';
                item.onclick = () => this.playFilm(index, () => {
                    this.go('films');
                    this.nav.focus($('film-list').children[index], false);
                });
            }
            const heading = document.createElement('small');
            heading.textContent = label;
            const name = document.createElement('b');
            name.textContent = available ? film.title : 'Gesperrt';
            item.append(heading, name);
            return item;
        }));
    }

    go(screen) {
        if (this.film) this.finishFilm(true);
        document.body.classList.add('menu');
        if (screen === 'films') this.library();
        if (screen === 'pilot') this.pilotScreen.show();
        else this.pilotScreen.cancel();
        if (this.screen !== screen && ['hangar', 'profile'].includes(this.screen)) this.keepShip();
        this.screen = screen;
        document.body.dataset.screen = screen;
        this.audio.music(screen === 'map' || screen === 'films' ? 'chart' : 'menu');
        for (const section of document.querySelectorAll('.screen')) section.hidden = section.id !== 'screen-' + screen;
        this.sayLost();
        if (screen === 'profile') this.openProfile();
        if (screen !== 'press') this.useBackdrop(screen === 'map' ? 'map' : screen === 'hangar' ? 'hangar' : screen === 'profile' ? 'profile' : 'menu');
        if (screen === 'profile') this.backdrop?.showHangar?.(this.draft.ship, 0, -1);
        const section = $('screen-' + screen);
        const handlers = { back: () => this.back(screen) };
        if (screen === 'press') handlers.back = null;
        if (screen === 'main') {
            this.flightMenu.show(this);
            handlers.focus = item => this.flightMenu.focus(item);
        }
        if (screen === 'map') {
            handlers.move = (dx, dy) => {
                if (!(this.backdrop instanceof Overworld)) return true;
                this.backdrop.go(this.mission + (dx || dy));
                return true;
            };
            handlers.action = item => {
                if (item?.id === 'bots') return false;
                void this.task(() => this.create('Campaign'));
                return true;
            };
            handlers.extra = () => this.go('films');
            handlers.secondary = () => { $('bots').checked = !$('bots').checked; this.audio.play('click'); };
            this.selectMission(this.backdrop?.index ?? this.mission);
        }
        if (screen === 'hangar') {
            handlers.move = dx => {
                if (!dx) return false;
                this.ship = (this.ship + dx + SHIPS.length) % SHIPS.length;
                this.showShip();
                return true;
            };
        }
        if (screen === 'options') {
            handlers.move = dx => {
                const item = this.nav.current;
                if (!dx || !item) return false;
                if (item.type === 'range') { item.value = String(Number(item.value) + dx * 5); item.dispatchEvent(new Event('input')); return true; }
                if (item.tagName === 'SELECT') { item.selectedIndex = (item.selectedIndex + dx + item.options.length) % item.options.length; item.dispatchEvent(new Event('change')); return true; }
                return false;
            };
        }
        if (screen === 'multi') handlers.secondary = () => this.loadRooms();
        this.nav.screen(section, handlers);
        this.prompts();
        if (screen === 'main') this.look();
    }

    /** Behind the title: who flies, then the pilot file of somebody new, then the menu. */
    home() {
        this.go(this.needsPilot ? 'pilot' : this.needsProfile ? 'profile' : 'main');
    }

    back(screen) {
        switch (screen) {
            case 'films': this.go('map'); break;
            case 'pilot': if (!this.pilotScreen.cancel()) this.go(!this.fixed ? 'press' : this.needsProfile ? 'profile' : 'main'); break;
            case 'profile': this.go(this.needsProfile ? 'press' : 'main'); break;
            case 'main': this.go('press'); break;
            case 'hangar': this.go(this.state?.state === 'Lobby' ? 'lobby' : this.hangarReturn); break;
            case 'lobby': void this.task(() => this.leave()); break;
            default: this.go('main');
        }
    }

    prompts() {
        // on a touch screen the keys mean nothing: the screens bring their own back buttons (.touch-only [data-back])
        document.body.classList.toggle('touch-nav', this.nav.lastDevice === 'touch');
        const pad = this.nav.lastDevice === 'gamepad';
        const glyph = key => {
            if (key === 'lr') return '<kbd>◀\uFE0E</kbd><kbd>▶\uFE0E</kbd>';
            if (key === 'ud') return '<kbd>▲</kbd><kbd>▼</kbd>';
            if (pad) return `<kbd class="pad ${key}">${key.toUpperCase()}</kbd>`;
            return `<kbd>${{ a: 'ENTER', b: 'ESC', y: 'T', x: 'X' }[key]}</kbd>`;
        };
        const locked = this.screen === 'map' && !this.unlocked().includes(this.mission);
        $('prompts').innerHTML = (PROMPTS[this.screen] ?? [])
            .filter(([key]) => this.screen !== 'map' || key !== 'y' || !$('bots-label').hidden)
            .map(([key, label]) => `<span>${glyph(key)}${locked && key === 'a' ? 'ZUM EINSATZ' : label}</span>`).join('');
    }

    bind() {
        document.addEventListener('click', event => {
            if (!this.film?.paused) this.audio.unlock();
            if (event.target.closest('[data-back]')) { this.nav.back(); return; }
            const target = event.target.closest('[data-go]');
            if (!target) return;
            const go = target.dataset.go;
            if (go === 'campaign') {
                this.inviting = !!target.closest('#screen-multi');
                this.mode = 'Campaign';
                this.mission = this.nextChapter();
                if (!this.cleared.size && !this.introShown) {
                    this.introShown = true;
                    this.playFilm(0, () => this.go('map'));
                } else this.go('map');
            }
            else if (go === 'Battle' || go === 'Timed') { this.inviting = !!target.closest('#screen-multi'); void this.task(() => this.create(go)); }
            else if (go === 'multi') {
                if (this.transport?.mode === 'offline') this.notice(this.whyAlone);
                else { this.go('multi'); void this.loadRooms(); }
            }
            else if (go === 'hangar') { if (this.screen !== 'hangar') this.hangarReturn = this.screen; this.go('hangar'); }
            else this.go(go);
        });
        $('press').onclick = () => { this.audio.unlock(); this.audio.play('go'); this.home(); };
        // the page shows the title long before the game listens
        $('press').textContent = 'START DRÜCKEN';
        $('press').disabled = false;
        document.querySelector('.pilot-file').onclick = () => this.go('profile');
        $('profile-save').onclick = () => this.task(() => this.saveProfile());
        $('profile-name').oninput = () => this.renderDraft();
        $('ship-prev').onclick = () => { this.ship = (this.ship + SHIPS.length - 1) % SHIPS.length; this.showShip(); };
        $('ship-next').onclick = () => { this.ship = (this.ship + 1) % SHIPS.length; this.showShip(); };
        $('ship-choose').onclick = () => this.task(async () => {
            localStorage.setItem('vectorwings.ship', String(this.ship));
            this.audio.play('select');
            if (this.profile) {
                this.file.set({ ...this.profile, ship: this.ship });
                void this.sendFile();
            }
            if (this.backdrop instanceof Overworld) this.backdrop.stale = true;
            if (this.state?.state === 'Lobby') this.showSeat(await this.transport.invoke('Ship', this.ship));
            else this.go(this.hangarReturn);
        });
        $('create').onclick = () => this.task(() => this.create('Campaign'));
        $('previous').onclick = () => this.backdrop.go(this.mission - 1);
        $('next').onclick = () => this.backdrop.go(this.mission + 1);
        const chart = $('map-badges');
        let drag, handled = false;
        chart.addEventListener('pointerdown', e => {
            if (!e.isPrimary || e.button !== 0) return;
            handled = false;
            drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
        });
        chart.addEventListener('pointercancel', () => { drag = null; });
        // A browser can omit the first synthesized click after a swipe.
        // Handle touch taps on release, then ignore only the matching click.
        chart.addEventListener('click', e => {
            if (handled && e.detail !== 0) e.stopPropagation();
        }, true);
        chart.addEventListener('pointerup', e => {
            if (drag?.id !== e.pointerId) return;
            const dx = drag.x - e.clientX, dy = drag.y - e.clientY;
            drag = null;
            if (Math.abs(dx) >= Math.max(34, 1.4 * Math.abs(dy))) {
                handled = true;
                this.backdrop.go(this.mission + Math.sign(dx));
            } else if (e.pointerType === 'touch') {
                handled = true;
                if (Math.hypot(dx, dy) < 16) e.target.closest('button')?.click();
            }
        });
        $('launch').onclick = () => this.task(async () => { this.audio.unlock(); this.showSeat(await this.transport.invoke('Start')); });
        $('lobby-leave').onclick = () => this.task(() => this.leave());
        $('quit').onclick = () => this.task(() => this.leave());
        $('film-pause').onclick = () => this.film?.pause(!this.film.paused);
        $('film-skip').onclick = () => this.finishFilm();
        $('resume').onclick = () => this.pause(false);
        $('pause-camera').onclick = () => { this.game?.toggleCamera(); this.pause(false); };
        $('touch-pause').onclick = () => this.pause(true);
        $('result-close').onclick = () => this.task(() => this.leave());
        $('rooms-refresh').onclick = () => this.loadRooms();
        $('join').onsubmit = event => { event.preventDefault(); void this.task(() => this.join($('room-code').value)); };
        $('portal').hidden = host.isApp;
        $('portal').onclick = () => { location.href = '/'; };
        for (const button of document.querySelectorAll('[data-page]')) button.onclick = () => void host.openBrowser('https://matthix.de/' + button.dataset.page);
        $('menu-server').hidden = !host.isApp;
        const unlock = () => { if (!this.film?.paused) this.audio.unlock(); };
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.film?.pause(true);
                // iOS stops the whole page in the background: whoever comes back finds the pause menu
                if (host.kind === 'mobile') this.pause(true);
                return;
            }
            // only a touch may start the sound, but it may go on by itself
            if (this.audio.context) unlock();
            this.look();
        });
        addEventListener('online', () => this.look());
        document.addEventListener('pointerdown', unlock);
        addEventListener('keydown', unlock);
    }

    settings() {
        $('set-sound').checked = !this.audio.muted;
        $('set-sound').onchange = e => { this.audio.unlock(); this.audio.muted = !e.target.checked; this.audio.updateVolume(); };
        $('set-volume').value = String(Math.round(this.audio.volume * 100));
        $('set-music').value = String(Math.round(this.audio.musicVolume * 100));
        $('set-voice').value = String(Math.round(this.audio.voiceVolume * 100));
        $('set-invert').checked = this.input.invertY;
        $('set-cockpit').checked = localStorage.getItem('vectorwings.camera') === 'cockpit';
        $('set-quality').value = localStorage.getItem('vectorwings.quality') ?? 'auto';
        $('set-volume').oninput = e => { this.audio.unlock(); this.audio.volume = e.target.value / 100; this.audio.updateVolume(); this.audio.play('laser'); };
        $('set-music').oninput = e => { this.audio.unlock(); this.audio.musicVolume = e.target.value / 100; this.audio.updateVolume(); };
        $('set-voice').oninput = e => { this.audio.unlock(); this.audio.voiceVolume = e.target.value / 100; this.audio.updateVolume(); };
        $('set-voice').onchange = () => this.audio.speak(avatarOf(this.pilot()), 'Funk steht!');
        $('set-invert').onchange = e => this.input.setInvert(e.target.checked);
        $('set-cockpit').onchange = e => localStorage.setItem('vectorwings.camera', e.target.checked ? 'cockpit' : 'chase');
        const mouse = matchMedia('(any-pointer: fine)'), offerMouse = () => { $('mouse-option').hidden = !mouse.matches; };
        mouse.addEventListener('change', offerMouse);
        offerMouse();
        $('set-mouse').checked = this.input.mouse.enabled;
        $('set-mouse').onchange = e => { this.input.mouse.enabled = e.target.checked; localStorage.setItem('vectorwings.mouse', e.target.checked ? '1' : '0'); };
        $('set-quality').onchange = e => localStorage.setItem('vectorwings.quality', e.target.value);
    }

    showShip(sound = true) {
        const ship = SHIPS[this.ship];
        $('ship-name').textContent = ship.name.toUpperCase();
        $('ship-model').textContent = ship.model.toUpperCase();
        $('ship-text').textContent = ship.text;
        $('stat-speed').style.width = ship.speed * 100 + '%';
        $('stat-power').style.width = ship.power * 100 + '%';
        $('stat-agility').style.width = ship.agility * 100 + '%';
        $('stat-shield').style.width = ship.shield / 1.4 + '%';
        if (this.screen === 'hangar') this.backdrop?.showHangar?.(this.ship, this.slot >= 0 ? this.slot : 0);
        if (sound) this.audio.play('click');
    }

    // ─── Campaign map ───────────────────────────────────────────────────────────────

    buildBadges() {
        const medals = new Set(this.progress?.medals ?? []), open = new Set(this.unlocked());
        $('map-badges').replaceChildren(...chapters.map((m, i) => {
            const badge = document.createElement('button');
            badge.innerHTML = `<i class="orbit-frame" aria-hidden="true"></i>
                <span class="world-name"><b>${medals.has(i) ? '★' : this.cleared.has(i) ? '✓' : plate(i)}</b> ${m.world}</span>`;
            badge.title = m.name + (open.has(i) ? '' : ' · Gesperrt');
            badge.setAttribute('aria-label', m.world + ' · ' + badge.title);
            badge.className = !open.has(i) ? 'locked' : medals.has(i) ? 'medal' : this.cleared.has(i) ? 'done' : '';
            badge.onclick = () => {
                if (this.mission === i && open.has(i)) void this.task(() => this.create('Campaign'));
                else this.backdrop.go(i);
            };
            return badge;
        }));
    }

    placeBadges() {
        const spots = this.backdrop.badges();
        [...$('map-badges').children].forEach((badge, i) => {
            const s = spots[i];
            const outside = !s.visible || s.x < -s.radius || s.x > innerWidth + s.radius;
            if (badge.hidden !== outside) badge.hidden = outside;
            if (outside) return;
            const position = `translate3d(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px,0)`;
            const size = Math.round(s.radius * 2);
            if (badge.position !== position || badge.viewportWidth !== innerWidth) {
                badge.viewportWidth = innerWidth;
                badge.style.transform = badge.position = position;
                // Leave a partial neighbouring world in sight, but never half a word.
                const margin = innerHeight <= 520 ? 43 : 56;
                const x = Math.max(margin, Math.min(innerWidth - margin, s.x));
                const label = badge.lastElementChild;
                label.hidden = s.x < 6 || s.x > innerWidth - 6;
                label.style.left = x === s.x ? '' : `calc(50% + ${(x - s.x).toFixed(1)}px)`;
            }
            if (badge.diameter !== size) {
                badge.style.setProperty('--diameter', size + 'px');
                badge.diameter = size;
            }
        });
    }

    selectMission(index) {
        this.mission = index;
        const m = chapters[index], open = this.unlocked().includes(index), next = this.nextChapter();
        [...$('map-badges').children].forEach((badge, i) => {
            badge.classList.toggle('current', i === index);
            badge.setAttribute('aria-pressed', String(i === index));
        });
        const banner = document.querySelector('.map-banner');
        banner.classList.toggle('locked', !open);
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            for (const el of banner.querySelectorAll('.map-text,.map-photo img')) {
                el.getAnimations().forEach(a => a.cancel());
                el.animate([{ opacity: .35, transform: 'translateX(-1em)' }, { opacity: 1, transform: 'none' }],
                    { duration: 300, easing: 'ease-out' });
            }
        }
        $('previous').disabled = index === 0;
        $('next').disabled = index === chapters.length - 1;
        $('mission-index').textContent = plate(index);
        $('mission-photo').src = `img/mission-${m.key}.jpg`;
        $('mission-name').textContent = m.name.toUpperCase();
        $('mission-sub').textContent = m.subtitle;
        $('mission-brief').textContent = open ? m.brief : `Schließe zuerst Kapitel ${next + 1} „${chapters[next].name}“ ab. Folge der Spur bis ${m.world}, um diesen Einsatz freizuschalten.`;
        $('mission-boss').textContent = open ? m.boss.toUpperCase() : '???';
        $('map-world').textContent = `Kampagne  /  Kapitel ${index + 1} von ${chapters.length}`;
        $('chapter-state').textContent = m.world.toUpperCase();
        $('mission-state').textContent = !open ? 'Gesperrt' : this.cleared.has(index) ? 'Geschafft' : '';
        $('mission-best').textContent = this.progress?.best?.[index]?.toLocaleString('de-DE') || '–';
        $('mission-medal').textContent = (this.progress?.medals ?? []).includes(index) ? 'ERFLOGEN' : `AB ${m.medal} TREFFERN`;
        $('create').textContent = !open ? 'ZU KAPITEL ' + (next + 1) : this.inviting ? 'LOBBY ÖFFNEN' : 'STARTEN';
        $('bots-label').hidden = !open || this.transport?.mode === 'offline';
        this.prompts();
    }

    /** Alone with the crew: the room is on this device. */
    get alone() { return !!this.room || this.transport?.mode === 'offline'; }

    /** The flight stands still behind the pause menu, online only while nobody else is in the room (the hub said so: `stopped`). */
    get held() { return !!this.game && !$('pause').hidden && (this.alone || (this.stopped && this.state?.humans === 1)); }

    pause(on) {
        if (!this.game || on === !$('pause').hidden || (on && this.game.finished)) return;
        const code = this.state?.code;
        this.stopped = false;
        $('pause-hint').textContent = pauseText(this.alone);
        $('pause').hidden = !on;
        this.input.enabled = !on;
        this.input.reset();
        this.nav.enabled = on;
        if (on) this.nav.screen($('pause'), { back: () => this.pause(false) });
        if (on) { this.audio.engine(null); this.audio.hush(); }
        if (!this.alone) {
            // a MatGame that does not know the call yet lets the room go on
            void this.transport?.invoke('Pause', on).then(stopped => {
                if (!on || $('pause').hidden || this.state?.code !== code) return;
                this.stopped = stopped === true;
                $('pause-hint').textContent = pauseText(this.stopped);
            }, () => {});
            if (!on && this.game) this.game.serverAt = performance.now();
            return;
        }
        if (this.room) this.room.pause(on);
        else this.transport.send('Pause', on);
        if (on) return;
        // the game counts from the last frame of the room, which may be long ago
        this.game.serverAt = performance.now();
    }

    // ─── Connection ─────────────────────────────────────────────────────────────────

    /**
     * 'connecting', 'online', 'lost' (it broke, the game tries again), 'offline' or 'outdated' (offline, because MatGame wants a newer version of the app):
     * the line at the edge and the pilot screen say so. A phone has no line at the edge in its menu, and a flight none at all: that the connection is gone and
     * that only an update helps comes as a notice too, everywhere but on KONTO.
     */
    setConnection(state) {
        const known = this.connection === state;
        this.connection = state;
        $('network').textContent = NETWORK[state];
        $('network').dataset.connection = state;
        this.pilotScreen.show();
        clearTimeout(this.lostTimer);
        // most gaps are over before anybody notices them
        if (state === 'lost') this.lostTimer = setTimeout(() => { this.lost = true; this.sayLost(); }, 1000);
        else { this.lost = false; this.sayLost(); }
        if (state === 'outdated' && !known && !(this.fixed && this.screen === 'pilot')) this.notice(OUTDATED, false, 'error');
        // the offline game goes on, but the reason may have changed (reach)
        if (this.transport?.mode === 'offline') this.showMulti();
    }

    /** Why there is no MULTIPLAYER in the offline game. */
    get whyAlone() { return this.connection === 'outdated' ? OUTDATED : ONLY_ONLINE; }

    /** The offline game has no MULTIPLAYER. The button only looks switched off: whoever taps it reads why. */
    showMulti() {
        const multi = $('menu-multi'), offline = this.transport?.mode === 'offline';
        multi.setAttribute('aria-disabled', String(offline));
        multi.dataset.info = offline ? this.whyAlone : 'Offene Staffeln beitreten oder einen Raumcode eingeben.';
        if (multi.classList.contains('focus')) this.flightMenu.focus(multi);
    }

    sayLost() {
        this.line.last(this.lost && !(this.fixed && this.screen === 'pilot') ? LOST : '');
    }

    /** What the shell says about itself. The iOS app plays against one master (app.info fixedServer): KONTO instead of a choice of servers. */
    introduce(info) {
        this.fixed = host.isApp && info.fixedServer === true;
        document.body.classList.toggle('ios', info.platform === 'ios');
        $('version').textContent = release(info.version);
        $('app-version').textContent = 'Version ' + release(info.version);
        if (host.isApp) $('quality-hint').textContent = 'Die Grafikstufe gilt ab dem nächsten Start.';
        $('menu-server').querySelector('b').textContent = this.fixed ? 'KONTO' : 'SERVER';
        $('menu-server').dataset.info = this.fixed ? 'Dein MatGame-Konto für Fortschritt und Medaillen auf allen Geräten.' : 'MatGame-Server wählen oder offline spielen.';
        if (this.fixed) $('menu-server').querySelector('path').setAttribute('d', KEY_ICON);
        document.querySelector('#screen-pilot .title').textContent = this.fixed ? 'MATGAME-KONTO' : 'PILOT MELDEN';
        this.pilotScreen.show();
    }

    /**
     * Connects to MatGame. The app with one server signs in as a guest by itself, and an app without a connection gets the offline game.
     * `quiet`: the offline game goes on, and stays when no connection comes up or the pilot has taken off meanwhile.
     */
    boot(quiet = false) {
        const running = this.booting = this.reach(quiet).finally(() => {
            if (this.booting !== running) return;
            this.booting = null;
            this.settleRooms();
        });
        return running;
    }

    async reach(quiet) {
        const attempt = ++this.generation;
        if (!quiet) {
            const former = this.transport;
            this.transport = this.session = null;
            this.file.flies(null);
            this.needsPilot = false;
            this.setConnection('connecting');
            if (former?.mode === 'online') void former.stop();
        }
        let link;
        try { link = await this.dial(attempt, quiet); }
        catch (error) {
            // the browser has no offline game: the line at the edge may not go on promising a connection
            if (!quiet && attempt === this.generation) this.setConnection('offline');
            throw error;
        }
        if (!link || attempt !== this.generation || (quiet && !this.mayLook(false))) void link?.transport?.stop();
        else if (link.transport || !quiet) await this.take(link, quiet);
        else if (link.outdated) this.setConnection('outdated');
    }

    /** What transportFor() finds, null when another attempt has begun meanwhile. */
    async dial(attempt, quiet) {
        const info = await host.info();
        this.introduce(info);
        const context = await connect({ game: GAME });
        if (attempt !== this.generation) return null;
        if (host.isApp) $('server-form').elements.server.value = context.server ?? '';
        return transportFor(context, {
            app: host.isApp,
            guest: this.fixed ? accountName(this.profile?.callsign) : null,
            online: (session, path) => new OnlineTransport({ signalR, session, base: path }),
            offline: quiet ? null : () => new LocalTransport({ game: GAME, page: () => new VectorWingsPageLocal() }),
        });
    }

    /** Flies over the new connection from now on. */
    async take({ session, transport, outdated }, quiet) {
        this.session = session;
        this.transport = transport;
        this.needsPilot = !transport;
        if (session) this.accountName = session.account?.name ?? '';
        this.file.flies(session?.account);
        const signedOut = forgotten({ fixed: this.fixed, last: localStorage.getItem('vectorwings.account'), account: session?.account });
        this.remember(session?.account);
        this.setConnection(session ? 'online' : outdated ? 'outdated' : 'offline');
        if (!transport) return;
        this.progress = null;
        this.cleared.clear();
        transport.on('Frame', seat => { if (transport === this.transport && this.state?.code === seat.frame.code) this.showSeat(seat); });
        transport.onClose(() => { if (transport === this.transport) void this.reconnect(transport).catch(error => this.notice(plain(error), false, 'error')); });
        const offline = transport.mode === 'offline';
        this.showMulti();
        $('bots-label').hidden = offline;
        if (offline && this.screen === 'multi') {
            this.go('main');
            if (!outdated) this.notice('Keine Verbindung zu MatGame. Du fliegst offline mit der Crew.', false, 'error');
        }
        await this.refresh().catch(error => this.notice(plain(error), false, 'error'));
        if (takesPilotAlong({ progress: this.progress, profile: this.profile, offline, quiet, fixed: this.fixed, account: session?.account })) await this.handOverPilot();
        if (signedOut) this.notice(SIGNED_OUT, false, 'error');
        else if (quiet) this.notice('Wieder mit MatGame verbunden.');
    }

    /** This side of the game knows no pilot yet: it gets the file of this device, nobody is asked for it twice. */
    async handOverPilot() {
        const { transport, profile } = this;
        const progress = await this.sendFile(true);
        // meanwhile the pilot saved another file, took off or flies over a new connection
        if (transport !== this.transport || profile !== this.profile || this.state) return;
        if (progress) this.applyProgress(progress);
        this.needsProfile = false;
    }

    mayLook(connecting = !!this.booting) {
        return looksAgain({ fixed: this.fixed, connecting, playing: this.busy || !!this.state || !!this.game || !!this.film, screen: this.screen, transport: this.transport });
    }

    /** The app flies offline and MatGame may be back: the network returned, the pilot did, or stands in the menu again. */
    look() {
        if (this.mayLook()) void this.boot(true).catch(() => {});
    }

    /** Another pilot, or another server. A flight that has begun meanwhile ends first (leave). */
    async change() {
        // what waits for MatGame belongs to the pilot before
        this.file.wait(false);
        this.changed = !!this.state;
        if (this.changed) return;
        this.introShown = false;
        await this.boot();
    }

    async reconnect(next) {
        const code = this.state?.code;
        this.setConnection('lost');
        for (const delay of [500, 1500, 3000, 5000]) {
            await new Promise(resolve => setTimeout(resolve, delay));
            if (next !== this.transport) return;
            try { await start(next, host.isApp); }
            catch (error) {
                if (isUpdateError(error)) break;
                continue;
            }
            if (next !== this.transport) { void next.stop(); return; }
            this.setConnection('online');
            const stays = () => this.state?.code === code;
            if (code && stays()) {
                try { await this.join(code, stays); }
                catch { if (stays()) { await this.leave(); this.notice('Die Partie ist bereits beendet.', false, 'error'); } }
            } else await this.refresh();
            return;
        }
        // a finished match keeps its film and its result, everything else ends here
        if (this.state && this.state.state !== 'Finished') await this.leave().catch(() => {});
        if (!host.isApp) {
            this.setConnection('offline');
            this.notice('Keine Verbindung. Lade die Seite neu, um MatGame erneut zu verbinden.', false, 'error');
            return;
        }
        await this.boot();
        if (this.connection === 'offline') this.notice('Verbindung verloren. Du fliegst offline mit der Crew weiter.', false, 'error');
    }

    /** The transport for a flight, null when the pilot has to sign in first. Right after the start MatGame or the offline game is there in a moment. */
    async ready() {
        if (!this.transport && this.booting) {
            this.notice(NETWORK.connecting, true);
            while (!this.transport && this.booting) await this.booting.catch(() => {});
            // what the connection had to say meanwhile stays
            this.line.done(NETWORK.connecting);
        }
        if (!this.transport && !this.needsPilot) throw new Error(host.isApp ? NO_CONNECTION : 'Keine Verbindung zu MatGame. Lade die Seite neu.');
        return this.transport;
    }

    async refresh(completed = null) {
        const transport = this.transport;
        if (!transport?.connected || this.state) return;
        if (this.file.unsent) await this.sendFile(true);
        const getProgress = () => transport.request('GET', '/progress').catch(() => null);
        const [rooms, initial] = await Promise.all([transport.invoke('List'), getProgress()]);
        let progress = initial;
        // The online ticker persists finished rooms once a second, after the final frame.
        for (let retry = 0; completed !== null && progress && !progress.cleared.includes(completed) && retry < 4; retry++) {
            await new Promise(resolve => setTimeout(resolve, 300));
            if (transport !== this.transport || this.state) return;
            progress = await getProgress();
        }
        if (transport !== this.transport || this.state) return;
        if (progress) this.applyProgress(progress);
        this.showRooms(rooms);
    }

    /** MULTIPLAYER and its buttons: looks up the open games again. */
    loadRooms() {
        this.showRooms(this.rooms, ROOMS.loading);
        this.roomsAsked = false;
        return this.task(async () => {
            // right after the start they come with the connection (take)
            if (this.booting) return;
            this.roomsAsked = true;
            if (!await this.ready()) { this.go('pilot'); return; }
            // the list itself says that it did not come (settleRooms)
            await this.refresh().catch(error => console.error(error));
        });
    }

    /** Nothing is on its way any more, but the list still says so: something else was under way and nobody has asked for it yet, or it did not come. */
    settleRooms() {
        if (this.roomsLine !== ROOMS.loading || this.busy || this.booting) return;
        if (!this.roomsAsked && this.transport && this.screen === 'multi') void this.loadRooms();
        else this.showRooms([], ROOMS.failed);
    }

    /** The list of MULTIPLAYER: the open games, and under them a line while they load, when that failed and when there is none. */
    showRooms(rooms, line = rooms.length ? '' : ROOMS.none) {
        this.rooms = rooms;
        this.roomsLine = line;
        const list = rooms.map(room => {
            const button = document.createElement('button');
            button.className = 'slab room';
            button.dataset.nav = '';
            button.innerHTML = `<span><b></b>${room.returning ? 'WEITERSPIELEN' : room.running ? 'EINSTEIGEN' : 'BEITRETEN'} · ${MODE_NAMES[room.mode] ?? room.mode}<small></small></span>`;
            button.querySelector('b').textContent = room.code;
            button.querySelector('small').textContent = (room.mode === 'Campaign' ? room.mission + ' · ' : '') + room.humans + '/4 Piloten';
            button.onclick = () => this.task(() => this.join(room.code));
            return button;
        });
        if (line) list.push(Object.assign(document.createElement('p'), { className: 'empty', textContent: line }));
        if (line === ROOMS.failed) {
            const again = Object.assign(document.createElement('button'), { className: 'slab', textContent: 'ERNEUT VERSUCHEN' });
            again.dataset.nav = '';
            again.onclick = () => this.loadRooms();
            list.push(again);
        }
        $('rooms').replaceChildren(...list);
        if (this.screen === 'multi') this.nav.screen($('screen-multi'), this.nav.handlers, this.nav.current?.isConnected ? this.nav.current : null);
    }

    /** Opens a match. Whoever is alone flies at once; only a squadron of friends (`inviting`, from MULTIPLAYER) meets in the lobby first. */
    async create(mode) {
        this.audio.unlock();
        this.mode = mode;
        if (mode === 'Campaign' && !this.unlocked().includes(this.mission)) {
            this.backdrop.go(this.nextChapter());
            return;
        }
        if (params.has('preview') && !this.transport) {
            this.preview(mode, this.mission, mode !== 'Campaign' || $('bots').checked);
            return;
        }
        const { mission, screen, inviting } = this;
        const transport = await this.ready();
        // meanwhile the pilot went on, or the progress that came with the connection moved the chart to another chapter
        if (this.screen !== screen || (mode === 'Campaign' && this.mission !== mission)) return;
        if (!transport) { this.go('pilot'); return; }
        const p = this.pilot(), crew = $('bots').checked || transport.mode === 'offline' || mode !== 'Campaign';
        const seat = await transport.invoke('Create', mode, this.mission, crew, this.ship, avatarOf(p), p.callsign);
        this.opened = { code: seat.frame.code, crew };
        if (inviting && transport.mode !== 'offline') { this.showSeat(seat); return; }
        // the lobby stays unseen, but its code tells which frames belong to this flight
        this.state = seat.frame;
        this.slot = seat.slot;
        this.showSeat(await transport.invoke('Start'));
    }

    /** `stays`: whether the pilot still wants the seat when MatGame answers. After a gap that can take a while, and he may have left the match meanwhile. */
    async join(code, stays = () => true) {
        this.audio.unlock();
        const transport = await this.ready();
        if (!transport) { this.go('pilot'); return; }
        const p = this.pilot();
        const seat = await transport.invoke('Join', code.trim().toUpperCase(), this.ship, avatarOf(p), p.callsign);
        if (stays()) this.showSeat(seat);
    }

    async leave() {
        const campaign = this.state?.mode === 'Campaign';
        const completed = campaign && this.state.success ? this.state.mission : null;
        // the room may already be gone, and a network that has gone quiet holds nobody back
        if (!this.room) await atMost(PATIENCE, () => this.transport?.invoke('Leave'));
        this.room?.dispose();
        this.room = null;
        this.endGame();
        this.state = null;
        this.slot = -1;
        $('result').hidden = true;
        $('pause').hidden = true;
        // the lobby of this game still lies behind the flight: nothing until go() opens the right screen
        for (const section of document.querySelectorAll('.screen')) section.hidden = true;
        document.body.classList.add('menu');
        this.nav.enabled = true;
        if (!params.has('preview')) await atMost(PATIENCE, () => this.refresh(completed));
        this.go(campaign ? 'map' : 'main');
        // somebody else signed in while this flight went on
        if (this.changed) void this.attempt(() => this.change());
    }

    // ─── Seats and frames ───────────────────────────────────────────────────────────

    showSeat({ slot, frame }) {
        if (this.state?.code === frame.code && frame.time < this.state.time - 1 && frame.state === this.state.state) return;
        this.state = frame;
        this.slot = slot;
        if (frame.state === 'Lobby') {
            if (this.screen !== 'lobby') this.go('lobby');
            this.lobby(frame);
            return;
        }
        if (frame.state === 'Playing' || (frame.state === 'Finished' && this.game)) {
            if (!this.game) this.startGame(frame, slot);
            else this.game.applyFrame(frame);
        }
    }

    lobby(frame) {
        const mission = LEVELS.missions[frame.mission];
        $('lobby-title').textContent = frame.mode === 'Campaign' ? 'KAPITEL ' + (frame.mission + 1) + ' · ' + mission.name.toUpperCase() : MODE_NAMES[frame.mode];
        $('lobby-code').textContent = frame.code;
        $('lobby-briefing').textContent = frame.mode === 'Campaign' ? mission.brief
            : frame.mode === 'Battle' ? 'Jedes Schiff trägt drei Schildkerne. Treffer und Bomben zerstören einen, ein Boost-Rammstoß von hinten klaut ihn. Wer zuletzt fliegt, gewinnt.'
                : 'Drei Minuten Luftkampf in der Arena. Jeder Abschuss zählt, nach dem Absturz geht es sofort weiter.';
        // only who opened a mission knows whether the crew comes along, in the arena it always does
        const crew = frame.mode !== 'Campaign' || (this.opened?.code === frame.code ? this.opened.crew : null);
        $('launch').hidden = frame.leader !== this.slot;
        $('lobby-hint').textContent = lobbyHint(frame.leader === this.slot, crew);
        const cards = [];
        for (let slot = 0; slot < 4; slot++) {
            const p = frame.pilots.find(q => q.slot === slot);
            const li = document.createElement('li');
            li.style.animationDelay = slot * 60 + 'ms';
            if (!p) {
                li.className = 'empty';
                li.textContent = 'FREI' + (crew ? ' · ' + CREW[avatarOf(null, slot)].name.toUpperCase() : '');
                cards.push(li);
                continue;
            }
            li.innerHTML = `<i class="portrait" style="background-image:url(${CREW[avatarOf(p, slot)].image})"></i><b></b><small></small><span class="tag"></span>`;
            li.querySelector('b').textContent = nameOf(p, slot);
            li.querySelector('small').textContent = (SHIPS[p.ship]?.model ?? '').toUpperCase();
            const tag = li.querySelector('.tag');
            tag.textContent = p.slot === frame.leader ? 'FÜHRUNG' : p.slot === this.slot ? 'DU' : 'PILOT';
            tag.classList.toggle('lead', p.slot === frame.leader);
            tag.classList.toggle('me', p.slot === this.slot && p.slot !== frame.leader);
            cards.push(li);
        }
        $('lobby-pilots').replaceChildren(...cards);
        if (this.screen === 'lobby') this.nav.screen($('screen-lobby'), { back: () => this.back('lobby') },
            this.nav.current?.isConnected && this.nav.current.offsetParent ? this.nav.current : null);
    }

    startGame(frame, slot) {
        // the leader starts while this pilot still looks at the ships
        if (this.screen === 'hangar') this.keepShip();
        this.finishFilm(true);
        this.backdrop?.dispose();
        this.backdrop = null;
        this.fx.clear();
        document.body.classList.remove('menu');
        $('result').hidden = true;
        this.nav.enabled = false;
        this.input.enabled = true;
        this.input.reset();
        this.game = new Game(this, { frame, slot, send: report => this.send(report),
            previewCamera: params.has('preview') ? params.get('camera') : null });
    }

    send(report) {
        if (this.room) this.room.report(report);
        else void this.transport?.send('Report', report);
    }

    endGame(menu = true) {
        if (this.game) {
            this.game.dispose();
            this.game = null;
            this.input.enabled = false;
            this.audio.engine(null);
        }
        if (menu) this.audio.music('menu');
    }

    finished(frame, game) {
        const campaign = frame.mode === 'Campaign';
        const def = campaign ? LEVELS.missions.find(m => m.id === frame.mission) : null;
        const own = frame.pilots.find(p => p.slot === this.slot);
        const team = frame.pilots.reduce((sum, p) => sum + p.hits, 0);
        const winners = frame.pilots.filter(p => frame.winners.includes(p.slot));
        if (campaign && frame.success) {
            this.cleared.add(def.id);
            this.mission = this.nextChapter();
        }
        $('result-kicker').textContent = campaign ? 'KAPITEL ' + (def.id + 1) + ' · ' + def.name.toUpperCase() : MODE_NAMES[frame.mode];
        $('result-title').textContent = frame.success === null ? 'ABGEBROCHEN' : campaign ? (frame.success ? 'MISSION ERFÜLLT' : 'MISSION GESCHEITERT')
            : winners.some(p => p.slot === this.slot) ? (winners.length > 1 ? 'UNENTSCHIEDEN' : 'SIEG!') : 'SIEG FÜR ' + winners.map(p => nameOf(p, p.slot).toUpperCase()).join(', ');
        const victory = campaign && frame.success;
        $('result-story').hidden = !victory;
        $('result-story').textContent = victory ? def.outcome : '';
        $('result-close').textContent = 'WEITER';
        if (victory && def.id === chapters.length - 1) {
            $('result-title').textContent = 'KONVOI GERETTET';
            $('result-close').textContent = 'ZUR STERNENKARTE';
        } else if (victory && this.cleared.size < chapters.length) {
            $('result-close').textContent = 'WEITER NACH ' + chapters[this.mission].world.toUpperCase();
        }
        $('result-medal').hidden = !(victory && team >= def.medal);
        let rank = '';
        if (campaign && frame.success) rank = team >= def.medal ? 'S' : team >= def.medal * .8 ? 'A' : team >= def.medal * .55 ? 'B' : 'C';
        else if (!campaign) rank = String([...frame.pilots].sort((a, b) => (b.cores - a.cores) || (b.score - a.score)).findIndex(p => p.slot === this.slot) + 1) + '.';
        $('result-rank').textContent = rank;
        const lines = campaign ? [['TREFFER STAFFEL', team], ['DEINE TREFFER', own?.hits ?? 0], ['PUNKTE', own?.score ?? 0]] : [['TREFFER', own?.hits ?? 0], ['PUNKTE', own?.score ?? 0]];
        $('result-tally').innerHTML = lines.map(([label]) => `<div><span>${label}</span><b>0</b></div>`).join('');
        const rows = [...frame.pilots].sort((a, b) => b.score - a.score);
        $('result-table').innerHTML = '<tr><th>PILOT</th><th>TREFFER</th><th>PUNKTE</th></tr>' + rows.map(p =>
            `<tr class="${p.slot === this.slot ? 'me' : ''}"><td></td><td>${p.hits}</td><td>${p.score.toLocaleString('de-DE')}</td></tr>`).join('');
        [...$('result-table').querySelectorAll('tr')].slice(1).forEach((tr, i) => { tr.firstElementChild.textContent = nameOf(rows[i], rows[i].slot); });
        if (campaign && !frame.success) this.hud.card('MISSION GESCHEITERT', '', 'fail', 2);
        const showResult = () => {
            if (victory) this.screen = document.body.dataset.screen = 'result';
            $('pause').hidden = true;
            $('result').hidden = false;
            this.nav.enabled = true;
            this.nav.screen($('result'), { back: () => this.task(() => this.leave()) });
            this.tally(lines);
        };
        setTimeout(() => {
            if (this.game !== game) return;
            if (victory) this.playFilm(def.id + 1, showResult);
            else showResult();
        }, victory ? 400 : 1600);
    }

    tally(lines) {
        const cells = [...$('result-tally').querySelectorAll('b')];
        const start = performance.now();
        let ticks = -1;
        const step = () => {
            const u = Math.min(1, (performance.now() - start) / 1100);
            cells.forEach((cell, i) => { cell.textContent = Math.round(lines[i][1] * (1 - Math.pow(1 - u, 3))).toLocaleString('de-DE'); });
            if (u < 1) {
                if (Math.floor(u * 20) !== ticks) { ticks = Math.floor(u * 20); this.audio.play('click', .4); }
                requestAnimationFrame(step);
            } else this.audio.play('ring');
        };
        requestAnimationFrame(step);
    }

    // ─── Preview without a host (?preview) ──────────────────────────────────────────

    preview(mode = params.get('mode') ?? 'Campaign', mission = this.mission, bots = params.get('bots') !== '0') {
        const pilot = this.pilot();
        const room = this.room = new LoopbackRoom({ mode, mission, name: pilot.callsign, avatar: avatarOf(pilot), ship: Number(params.get('ship') ?? this.ship), bots });
        if (params.has('t')) room.time = Number(params.get('t'));
        if (params.has('god')) room.pilots[0].maxShield = room.pilots[0].shield = 9999;
        if (params.has('clean')) document.body.classList.add('clean');
        room.weak = params.has('weak');
        room.on(frame => this.showSeat({ slot: 0, frame }));
    }
}

const app = new App();
if (params.has('preview')) {
    // (the pictures of the App Store show the game without the word)
    $('network').textContent = params.has('store') ? '' : 'VORSCHAU';
    const screen = params.get('preview');
    if (screen === '1') app.preview();
    else if (screen === 'film') {
        const index = Number(params.get('scene'));
        app.playFilm(FILMS[index] ? index : 0, () => app.go('films'));
    }
    else if (screen && screen !== 'menu' && document.getElementById('screen-' + screen)) app.go(screen);
} else {
    void app.boot().catch(error => app.notice(plain(error), false, 'error'));
}
if (!app.film) app.audio.music('menu');
