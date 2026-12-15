import { Portrait, expression } from '../crew-hud.js';
import { avatarOf, CREW } from '../hud.js';
import { SHIPS } from '../render/models.js';
import { LEVELS } from '../level.js';

const $ = id => document.getElementById(id);
const chapters = LEVELS.missions;
const number = index => String(index + 1).padStart(2, '0');
const headings = {
    Battle: ['Arena', 'Kernjagd'],
    Timed: ['Arena', 'Treffer auf Zeit'],
    multi: ['MatGame', 'Staffel finden'],
    profile: ['Profil', 'Pilotenakte'],
    hangar: ['Flotte', 'Hangar'],
    options: ['System', 'Optionen'],
    help: ['Flugschule', 'Steuerung'],
    pilot: ['MatGame', 'Server wählen']
};

// The profile uses the same baked, articulated portrait as the in-flight HUD.
export class FlightMenu {
    constructor() {
        this.face = new Portrait($('menu-pilot'));
        this.copy = document.querySelector('.deck-copy');
        this.track = $('menu-track');
        for (const chapter of chapters) {
            const light = document.createElement('i');
            light.title = chapter.world;
            this.track.append(light);
        }
    }

    show(app) {
        const pilot = app.pilot();
        this.crew = avatarOf(pilot);
        this.face.pose(this.crew, 4);
        $('menu-callsign').textContent = pilot.callsign && pilot.callsign !== 'Pilot' ? pilot.callsign : CREW[this.crew].name;
        $('menu-ship').textContent = SHIPS[app.ship].model;
        this.next = app.nextChapter();
        this.complete = app.cleared.size === chapters.length;
        this.track.setAttribute('aria-label', app.cleared.size + ' von ' + chapters.length + ' Kapiteln geschafft');
        for (const [i, light] of [...this.track.children].entries()) {
            light.className = app.cleared.has(i) ? 'cleared' : i === this.next ? 'next' : '';
        }
        $('menu-medals').textContent = app.progress?.medals?.length ?? 0;
        $('menu-best').textContent = (app.progress?.bestScore ?? 0).toLocaleString('de-DE');
        const selected = document.querySelector('#screen-main .deck-choice.focus');
        if (selected) this.focus(selected);
    }

    focus(button) {
        const mission = chapters[this.next];
        const campaign = button.dataset.go === 'campaign';
        const [detail, heading] = campaign
            ? [this.complete ? 'Kampagne abgeschlossen' : 'Kapitel ' + number(this.next) + '  /  ' + mission.world,
                this.complete ? 'Konvoi gerettet' : mission.name]
            : headings[button.dataset.go];
        $('menu-detail').textContent = detail;
        $('menu-heading').textContent = heading;
        $('menu-info').textContent = campaign && this.next > 0
            ? this.complete ? 'Alle sieben Welten sind frei. Flieg deine Lieblingseinsätze erneut und hol dir die fehlenden Medaillen.' : mission.brief
            : button.dataset.info;
        if (this.face.reducedMotion.matches) return;
        this.change?.cancel();
        this.change = this.copy.animate([{ opacity: .35, transform: 'translateX(12px)' }, { opacity: 1, transform: 'none' }],
            { duration: 195, easing: 'ease-out' });
    }

    tick(t) {
        this.face.pose(this.crew, expression(t, 0, Infinity, 0, false, false, -1, 0, 0, 0));
    }
}
