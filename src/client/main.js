// VectorWings in the browser and in the app: game menus (controller navigation), the campaign map, MatGame connection
// (online / offline in the app), lobby, the match and the result tally.
import * as signalR from '@microsoft/signalr';
import { connect, host, LocalTransport, OnlineTransport, servers } from '../VectorWings.Module/wwwroot/matgame/index.js';
import { Stage } from './render/stage.js';
import { Effects } from './render/fx.js';
import { SHIPS } from './render/models.js';
import { Hud, CREW, AVATARS, avatarOf } from './hud.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { Game } from './game/game.js';
import { MenuScene } from './menu-scene.js';
import { Overworld } from './overworld.js';
import { FILMS } from './cinema/script.js';
import { Movie } from './cinema/movie.js';
import { Nav } from './ui/nav.js';
import { FlightMenu } from './ui/flight-menu.js';
import { LEVELS } from './level.js';
import { LoopbackRoom } from './net/loopback.js';
import { VectorWingsPageLocal } from './net/local.js';
import './worlds/all.js';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const GAME = 'vectorwings';
const MODE_NAMES = { Campaign: 'KAMPAGNE', Battle: 'KERNJAGD', Timed: 'TREFFER AUF ZEIT' };
const chapters = LEVELS.missions;
const chapterNumber = i => String(i + 1).padStart(2, '0');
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
        this.hud = new Hud();
        this.flightMenu = new FlightMenu();
        this.input = new Input();
        this.audio = new Audio();
        this.nav = new Nav({ sound: kind => this.audio.play(kind === 'move' ? 'click' : kind === 'back' ? 'empty' : 'select', kind === 'move' ? .6 : 1) });
        this.nav.onDevice = () => this.prompts();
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
        this.profile = JSON.parse(localStorage.getItem('vectorwings.profile') ?? 'null');
        this.accountName = '';
        this.needsProfile = false;
        this.transport = null;
        this.needsPilot = false;
        this.generation = 0;
        this.busy = false;
        this.last = performance.now();
        document.body.classList.toggle('touch', matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0);
        this.bind();
        this.settings();
        this.showShip(false);
        $('version').textContent = document.querySelector('meta[name=matgame-version]')?.content || 'dev';
        this.go('press');
        this.stage.engine.runRenderLoop(() => this.frame());
        window.__app = this;
    }

    frame() {
        const now = performance.now();
        const elapsed = (now - this.last) / 1000;
        const dt = Math.min(.05, elapsed);
        this.last = now;
        if (!this.game && this.screen === 'press') {
            this.nav.poll(dt);
            return;
        }
        if (this.game) this.game.tick(dt);
        else if (this.film) {
            if (this.film.tick(Math.min(.15, elapsed))) this.finishFilm();
        } else {
            this.backdrop?.tick(dt);
            if (this.screen === 'main') this.flightMenu.tick(now / 1000);
        }
        if (!this.game || !$('pause').hidden || !$('result').hidden) this.nav.poll(dt);
        this.fx.update(dt);
        this.stage.update(dt);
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

    notice(message = '') {
        $('notice').textContent = message;
        clearTimeout(this.noticeTimer);
        if (message) this.noticeTimer = setTimeout(() => { $('notice').textContent = ''; }, 5000);
    }

    async task(action) {
        if (this.busy) return;
        this.busy = true;
        this.notice();
        try { await action(); }
        catch (error) { console.error(error); this.notice(error.message ?? String(error)); }
        finally { this.busy = false; }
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
            if (kind === 'hangar' || kind === 'profile') this.backdrop.showHangar(this.ship, this.slot >= 0 ? this.slot : 0);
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

    pilot() {
        return this.profile ?? { callsign: this.accountName || 'Pilot', avatar: 'mira', ship: this.ship };
    }

    showPilotChip() {
        const p = this.pilot();
        $('pilot-chip').hidden = false;
        $('pilot-chip-name').textContent = p.callsign.toUpperCase();
        $('pilot-chip-portrait').style.backgroundImage = `url(${CREW[avatarOf(p)].image})`;
    }

    openProfile() {
        const p = this.pilot();
        this.draft = { callsign: p.callsign, avatar: avatarOf(p), ship: p.ship ?? this.ship };
        $('profile-name').value = this.draft.callsign;
        $('profile-hint').textContent = this.accountName ? `Vorgabe aus deinem MatGame-Konto: ${this.accountName}` : 'Dein Name in Lobby, Funk und Bestenliste.';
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
        $('profile-callsign').textContent = ($('profile-name').value.trim() || this.accountName || 'Pilot').toUpperCase();
        $('profile-role').textContent = SHIPS[d.ship].model.toUpperCase();
        if (this.screen === 'profile') this.backdrop?.showHangar?.(d.ship, 0);
    }

    async saveProfile() {
        const d = this.draft;
        d.callsign = $('profile-name').value.trim().slice(0, 20) || this.accountName || 'Pilot';
        this.profile = { callsign: d.callsign, avatar: d.avatar, ship: d.ship };
        this.ship = d.ship;
        localStorage.setItem('vectorwings.profile', JSON.stringify(this.profile));
        localStorage.setItem('vectorwings.ship', String(this.ship));
        if (this.transport?.connected) {
            const progress = await this.transport.request('PUT', '/profile', this.profile).catch(() => null);
            if (progress) this.applyProgress(progress);
        }
        this.needsProfile = false;
        this.showPilotChip();
        this.audio.play('ring');
        this.go('main');
    }

    applyProgress(progress) {
        this.progress = progress;
        this.cleared = new Set(progress.cleared);
        this.mission = this.nextChapter();
        if (progress.pilot) {
            this.profile = { callsign: progress.pilot.callsign, avatar: progress.pilot.avatar, ship: progress.pilot.ship };
            localStorage.setItem('vectorwings.profile', JSON.stringify(this.profile));
            this.ship = this.profile.ship;
        }
        this.needsProfile = !progress.pilot && !params.has('preview');
        if (this.screen === 'main') this.flightMenu.show(this);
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
            const label = index ? index === chapters.length ? 'Epilog' : 'Nach Kapitel ' + chapterNumber(index - 1) : 'Prolog';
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
        this.screen = screen;
        document.body.dataset.screen = screen;
        for (const section of document.querySelectorAll('.screen')) section.hidden = section.id !== 'screen-' + screen;
        if (screen === 'profile') this.openProfile();
        if (screen !== 'press') this.useBackdrop(screen === 'map' ? 'map' : screen === 'hangar' ? 'hangar' : screen === 'profile' ? 'profile' : 'menu');
        if (screen === 'profile') this.backdrop?.showHangar?.(this.draft.ship, 0);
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
        if (screen === 'multi') handlers.secondary = () => this.task(() => this.refresh());
        this.nav.screen(section, handlers);
        this.prompts();
    }

    back(screen) {
        switch (screen) {
            case 'films': this.go('map'); break;
            case 'pilot': this.go(this.fixed ? 'main' : 'press'); break;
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
            if (key === 'lr') return '<kbd>◀</kbd><kbd>▶</kbd>';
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
                this.mode = 'Campaign';
                this.mission = this.nextChapter();
                if (!this.cleared.size && !this.introShown) {
                    this.introShown = true;
                    this.playFilm(0, () => this.go('map'));
                } else this.go('map');
            }
            else if (go === 'Battle' || go === 'Timed') void this.task(() => this.create(go));
            else if (go === 'multi') { this.go('multi'); void this.task(() => this.refresh()); }
            else if (go === 'hangar') { if (this.screen !== 'hangar') this.hangarReturn = this.screen; this.go('hangar'); }
            else this.go(go);
        });
        $('press').onclick = () => { this.audio.unlock(); this.audio.play('go'); this.go(this.needsPilot ? 'pilot' : this.needsProfile ? 'profile' : 'main'); };
        document.querySelector('.pilot-file').onclick = () => this.go('profile');
        $('profile-save').onclick = () => this.task(() => this.saveProfile());
        $('profile-name').oninput = () => this.renderDraft();
        $('ship-prev').onclick = () => { this.ship = (this.ship + SHIPS.length - 1) % SHIPS.length; this.showShip(); };
        $('ship-next').onclick = () => { this.ship = (this.ship + 1) % SHIPS.length; this.showShip(); };
        $('ship-choose').onclick = () => this.task(async () => {
            localStorage.setItem('vectorwings.ship', String(this.ship));
            this.audio.play('select');
            if (this.profile) {
                this.profile.ship = this.ship;
                localStorage.setItem('vectorwings.profile', JSON.stringify(this.profile));
                if (this.transport?.connected) void this.transport.request('PUT', '/profile', this.profile).catch(() => null);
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
        $('rooms-refresh').onclick = () => this.task(() => this.refresh());
        $('join').onsubmit = event => { event.preventDefault(); void this.task(() => this.join($('room-code').value)); };
        $('sound').onclick = () => { this.audio.unlock(); this.audio.muted = !this.audio.muted; this.audio.updateVolume(); this.syncSound(); };
        $('portal').hidden = host.isApp;
        $('portal').onclick = () => { location.href = '/'; };
        $('login').onclick = () => { location.href = '/Account/Login?returnUrl=%2Fvectorwings%2F'; };
        $('menu-server').hidden = !host.isApp;
        this.syncSound();
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) this.film?.pause(true);
        });
        document.addEventListener('pointerdown', () => { if (!this.film?.paused) this.audio.unlock(); }, { once: true });
        addEventListener('keydown', () => { if (!this.film?.paused) this.audio.unlock(); }, { once: true });
    }

    syncSound() {
        $('sound').textContent = this.audio.muted ? 'TON AUS' : 'TON AN';
    }

    settings() {
        $('set-volume').value = String(Math.round(this.audio.volume * 100));
        $('set-music').value = String(Math.round(this.audio.musicVolume * 100));
        $('set-invert').checked = this.input.invertY;
        $('set-cockpit').checked = localStorage.getItem('vectorwings.camera') === 'cockpit';
        $('set-quality').value = localStorage.getItem('vectorwings.quality') ?? 'auto';
        $('set-volume').oninput = e => { this.audio.unlock(); this.audio.volume = e.target.value / 100; this.audio.updateVolume(); this.audio.play('laser'); };
        $('set-music').oninput = e => { this.audio.unlock(); this.audio.musicVolume = e.target.value / 100; this.audio.updateVolume(); };
        $('set-invert').onchange = e => this.input.setInvert(e.target.checked);
        $('set-cockpit').onchange = e => localStorage.setItem('vectorwings.camera', e.target.checked ? 'cockpit' : 'chase');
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
                <span class="world-name"><b>${medals.has(i) ? '★' : this.cleared.has(i) ? '✓' : chapterNumber(i)}</b> ${m.world}</span>`;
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
        $('mission-index').textContent = chapterNumber(index);
        $('mission-photo').src = `img/mission-${m.key}.jpg`;
        $('mission-name').textContent = m.name.toUpperCase();
        $('mission-sub').textContent = m.subtitle;
        $('mission-brief').textContent = open ? m.brief : `Schließe zuerst Kapitel ${chapterNumber(next)} „${chapters[next].name}“ ab. Folge der Spur bis ${m.world}, um diesen Einsatz freizuschalten.`;
        $('mission-boss').textContent = open ? m.boss.toUpperCase() : '???';
        $('map-world').textContent = `Kampagne  /  Kapitel ${chapterNumber(index)} von ${chapters.length}`;
        $('chapter-state').textContent = m.world.toUpperCase();
        $('mission-state').textContent = !open ? 'Gesperrt' : this.cleared.has(index) ? 'Geschafft' : '';
        $('mission-best').textContent = this.progress?.best?.[index]?.toLocaleString('de-DE') || '–';
        $('mission-medal').textContent = (this.progress?.medals ?? []).includes(index) ? 'ERFLOGEN' : `AB ${m.medal} TREFFERN`;
        $('create').textContent = !open ? 'ZU KAPITEL ' + chapterNumber(next) : this.transport && this.transport.mode !== 'offline' ? 'LOBBY ÖFFNEN' : 'STARTEN';
        $('bots-label').hidden = !open || this.transport?.mode === 'offline';
        this.prompts();
    }

    pause(on) {
        if (!this.game) return;
        $('pause').hidden = !on;
        this.input.enabled = !on;
        this.input.reset();
        this.nav.enabled = on;
        if (on) this.nav.screen($('pause'), { back: () => this.pause(false) });
    }

    // ─── Connection ─────────────────────────────────────────────────────────────────

    async boot() {
        const attempt = ++this.generation;
        const former = this.transport;
        this.transport = null;
        if (former?.mode === 'online') await former.stop();
        // the iOS app plays against one master (app.info fixedServer): no server choice, a guest at once, the account can be linked later
        const fixed = host.isApp && (await host.info()).fixedServer === true;
        if (fixed && !(await servers.current())) await servers.select((await host.info()).defaultServer);
        const context = await connect({ game: GAME });
        if (attempt !== this.generation) return;
        if (fixed && context.entry && !context.problem && !context.session.signedIn) {
            const callsign = this.profile?.callsign?.trim() ?? '';
            try { await context.session.guest(callsign.length >= 2 ? callsign : 'Pilot'); } catch { /* guests switched off: the pilot screen asks */ }
        }
        this.fixed = fixed;
        document.body.classList.toggle('fixed-server', fixed);
        $('version').textContent = context.info.version;
        $('menu-server').querySelector('b').textContent = fixed ? 'KONTO' : 'SERVER';
        $('menu-server').dataset.info = fixed ? 'Dein MatGame-Konto: als Gast fliegen oder dein Konto verknüpfen.' : 'MatGame-Server wählen oder offline spielen.';
        $('server-form').hidden = !host.isApp || fixed;
        document.querySelector('#screen-pilot .title').textContent = fixed ? 'MATGAME-KONTO' : 'PILOT MELDEN';
        $('account').hidden = !fixed;
        $('account-link').hidden = !fixed || !context.entry || !!context.problem;
        $('reconnect').hidden = !fixed || (!!context.entry && !context.problem);
        $('account-link').onclick = () => this.task(async () => {
            await context.session.deviceLogin({ onCode: details => this.notice('Gerätecode · ' + (details.code ?? details.userCode ?? details)) });
            await this.boot();
            this.go(this.needsProfile ? 'profile' : 'main');
        });
        $('reconnect').onclick = () => this.task(async () => { await this.boot(); this.go(this.needsPilot ? 'pilot' : this.needsProfile ? 'profile' : 'main'); });
        if (host.isApp) $('server-form').elements.server.value = context.server ?? '';
        $('server-form').onsubmit = event => {
            event.preventDefault();
            void this.task(async () => { await servers.select(event.target.elements.server.value); await this.boot(); this.go(this.needsPilot ? 'pilot' : this.needsProfile ? 'profile' : 'main'); });
        };
        $('offline').onclick = () => this.task(async () => { await servers.select(null); await this.boot(); this.go(this.needsProfile ? 'profile' : 'main'); });
        if (host.isApp && (!context.entry || context.problem)) {
            $('network').textContent = 'OFFLINE';
            $('guest').hidden = true;
            if (fixed) $('pilot-hint').textContent = 'Keine Verbindung zu MatGame. Du fliegst offline mit der Crew, bis die Verbindung wieder steht.';
            this.needsPilot = false;
            await this.startTransport(new LocalTransport({ game: GAME, page: () => new VectorWingsPageLocal() }));
            return;
        }
        if (context.problem) throw context.problem;
        const session = context.session;
        $('network').textContent = 'MATGAME ONLINE';
        if (session.signedIn) {
            this.needsPilot = false;
            $('guest').hidden = true;
            this.accountName = session.account.name ?? session.account.displayName ?? '';
            if (fixed) $('pilot-hint').textContent = session.account.isGuest
                ? 'Du fliegst als Gast. Verknüpfe dein MatGame-Konto, dann bleiben Fortschritt und Medaillen auf allen Geräten.'
                : `Angemeldet als ${this.accountName}. Fortschritt und Medaillen liegen in deinem MatGame-Konto.`;
            await this.startTransport(new OnlineTransport({ signalR, session, base: context.entry.path }));
            return;
        }
        this.needsPilot = true;
        $('guest').hidden = false;
        $('link').hidden = !host.isApp;
        $('login').hidden = host.isApp;
        $('pilot-hint').textContent = 'Als Gast fliegst du sofort los. Mit einem MatGame-Konto bleiben Fortschritt und Medaillen auf allen Geräten.';
        $('guest').onsubmit = event => {
            event.preventDefault();
            void this.task(async () => { await session.guest(event.target.elements.name.value); await this.boot(); this.go(this.needsProfile ? 'profile' : 'main'); });
        };
        $('link').onclick = () => this.task(async () => {
            await session.deviceLogin({ onCode: details => this.notice('Gerätecode · ' + (details.code ?? details.userCode ?? details)) });
            await this.boot();
            this.go(this.needsProfile ? 'profile' : 'main');
        });
    }

    async startTransport(next) {
        this.transport = next;
        this.progress = null;
        this.cleared.clear();
        this.introShown = false;
        next.on('Frame', seat => { if (next === this.transport && this.state?.code === seat.frame.code) this.showSeat(seat); });
        next.onClose(() => { if (next === this.transport) void this.reconnect(next).catch(error => this.notice(error.message)); });
        await next.start();
        if (next !== this.transport) return;
        $('menu-multi').disabled = next.mode === 'offline';
        $('bots-label').hidden = next.mode === 'offline';
        await this.refresh().catch(error => this.notice(error.message));
    }

    async reconnect(next) {
        const code = this.state?.code;
        $('network').textContent = 'VERBINDUNG UNTERBROCHEN';
        for (const delay of [500, 1500, 3000, 5000]) {
            await new Promise(resolve => setTimeout(resolve, delay));
            if (next !== this.transport) return;
            try { await next.start(); } catch { continue; }
            $('network').textContent = 'MATGAME ONLINE';
            if (code && this.state?.code === code) {
                try { await this.join(code); } catch { await this.leave(); this.notice('Die Partie ist bereits beendet.'); }
            } else await this.refresh();
            return;
        }
        if (this.state) await this.leave().catch(() => {});
        this.notice('Keine Verbindung. Lade die Seite neu, um MatGame erneut zu verbinden.');
    }

    async refresh(completed = null) {
        const transport = this.transport;
        if (!transport?.connected || this.state) return;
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
        $('rooms').replaceChildren(...rooms.map(room => {
            const button = document.createElement('button');
            button.className = 'slab room';
            button.dataset.nav = '';
            button.innerHTML = `<span><b></b>${room.returning ? 'WEITERSPIELEN' : room.running ? 'EINSTEIGEN' : 'BEITRETEN'} · ${MODE_NAMES[room.mode] ?? room.mode}<small></small></span>`;
            button.querySelector('b').textContent = room.code;
            button.querySelector('small').textContent = (room.mode === 'Campaign' ? room.mission + ' · ' : '') + room.humans + '/4 Piloten';
            button.onclick = () => this.task(() => this.join(room.code));
            return button;
        }));
        if (!rooms.length) $('rooms').innerHTML = '<p class="empty">Gerade fliegt niemand. Eröffne selbst eine Staffel!</p>';
        if (this.screen === 'multi') this.nav.screen($('screen-multi'), { back: () => this.back('multi'), secondary: () => this.task(() => this.refresh()) },
            this.nav.current?.isConnected ? this.nav.current : null);
    }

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
        if (!this.transport) throw new Error('Noch keine Verbindung zu MatGame.');
        const p = this.pilot();
        const seat = await this.transport.invoke('Create', mode, this.mission, $('bots').checked || this.transport.mode === 'offline' || mode !== 'Campaign', this.ship, avatarOf(p), p.callsign);
        this.showSeat(seat);
        if (this.transport.mode === 'offline') this.showSeat(await this.transport.invoke('Start'));
    }

    async join(code) {
        this.audio.unlock();
        const p = this.pilot();
        this.showSeat(await this.transport.invoke('Join', code.trim().toUpperCase(), this.ship, avatarOf(p), p.callsign));
    }

    async leave() {
        const campaign = this.state?.mode === 'Campaign';
        const completed = campaign && this.state.success ? this.state.mission : null;
        try { if (!this.room) await this.transport?.invoke('Leave'); } catch { /* the room may already be gone */ }
        this.room?.dispose();
        this.room = null;
        this.endGame();
        this.state = null;
        this.slot = -1;
        $('result').hidden = true;
        $('pause').hidden = true;
        document.body.classList.add('menu');
        this.nav.enabled = true;
        if (!params.has('preview')) await this.refresh(completed).catch(() => {});
        this.go(campaign ? 'map' : 'main');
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
        $('lobby-title').textContent = frame.mode === 'Campaign' ? 'KAPITEL ' + chapterNumber(frame.mission) + ' · ' + mission.name.toUpperCase() : MODE_NAMES[frame.mode];
        $('lobby-code').textContent = frame.code;
        $('lobby-briefing').textContent = frame.mode === 'Campaign' ? mission.brief
            : frame.mode === 'Battle' ? 'Jedes Schiff trägt drei Schildkerne. Treffer und Bomben zerstören einen, ein Boost-Rammstoß von hinten klaut ihn. Wer zuletzt fliegt, gewinnt.'
                : 'Drei Minuten Allrange-Kampf. Jeder Abschuss zählt, nach dem Absturz geht es gleich weiter.';
        $('launch').hidden = frame.leader !== this.slot;
        $('lobby-hint').textContent = frame.leader === this.slot ? 'Teile den Raumcode mit deiner Staffel. Freie Plätze fliegt die Crew.' : 'Warte auf den Staffelführer …';
        const cards = [];
        for (let slot = 0; slot < 4; slot++) {
            const p = frame.pilots.find(q => q.slot === slot);
            const li = document.createElement('li');
            li.style.animationDelay = slot * 60 + 'ms';
            if (!p) { li.className = 'empty'; li.textContent = 'FREI · ' + CREW[avatarOf(null, slot)].name.toUpperCase(); cards.push(li); continue; }
            li.innerHTML = `<i class="portrait" style="background-image:url(${CREW[avatarOf(p, slot)].image})"></i><b></b><small></small><span class="tag"></span>`;
            li.querySelector('b').textContent = p.name;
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
        $('result-kicker').textContent = campaign ? 'KAPITEL ' + chapterNumber(def.id) + ' · ' + def.name.toUpperCase() : MODE_NAMES[frame.mode];
        $('result-title').textContent = frame.success === null ? 'ABGEBROCHEN' : campaign ? (frame.success ? 'MISSION ERFÜLLT' : 'MISSION GESCHEITERT')
            : winners.some(p => p.slot === this.slot) ? (winners.length > 1 ? 'UNENTSCHIEDEN' : 'SIEG!') : 'SIEG FÜR ' + winners.map(p => p.name.toUpperCase()).join(', ');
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
        [...$('result-table').querySelectorAll('tr')].slice(1).forEach((tr, i) => { tr.firstElementChild.textContent = rows[i].name; });
        if (campaign && !frame.success) this.hud.card('MISSION GESCHEITERT', '', 'fail', 2);
        const showResult = () => {
            if (victory) this.screen = document.body.dataset.screen = 'result';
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
    $('network').textContent = 'VORSCHAU';
    const screen = params.get('preview');
    if (screen === '1') app.preview();
    else if (screen === 'film') {
        const index = Number(params.get('scene'));
        app.playFilm(FILMS[index] ? index : 0, () => app.go('films'));
    }
    else if (screen && screen !== 'menu' && document.getElementById('screen-' + screen)) app.go(screen);
} else {
    void app.boot().catch(error => app.notice(error.message));
}
if (!app.film) app.audio.music('menu');
