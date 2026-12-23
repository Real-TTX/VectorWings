// The flight instruments (DOM over the canvas): pilot card, wing, score, boss bar, radio, reticles, title cards, radar.
import { PilotCard, Portrait, expression } from './crew-hud.js';
import { jaw, phrase } from './audio/voice.js';

export const SLOT_CREW = ['mira', 'brakk', 'sola', 'pip'];
export const CREW = {
    mira: { name: 'Mira', role: 'Staffelführerin', image: 'img/crew/mira.jpg' },
    brakk: { name: 'Brakk', role: 'Schütze', image: 'img/crew/brakk.jpg' },
    sola: { name: 'Sola', role: 'Aufklärerin', image: 'img/crew/sola.jpg' },
    pip: { name: 'Pip', role: 'Navigator', image: 'img/crew/pip.jpg' },
    rico: { name: 'Rico', role: 'Waschbär', image: 'img/crew/rico.jpg' },
    penny: { name: 'Penny', role: 'Pinguin', image: 'img/crew/penny.jpg' },
    bo: { name: 'Bo', role: 'Bär', image: 'img/crew/bo.jpg' },
    nima: { name: 'Nima', role: 'Roter Panda', image: 'img/crew/nima.jpg' }
};
export const AVATARS = Object.keys(CREW);
export const avatarOf = (pilot, slot) => Object.hasOwn(CREW, pilot?.avatar) ? pilot.avatar : SLOT_CREW[(slot ?? pilot?.slot ?? 0) % 4];
/** How a pilot is called everywhere. Who never gave a callsign is stored as "Pilot" and goes by the name of the one on his portrait. */
export const nameOf = (pilot, slot) => {
    const own = (pilot?.callsign ?? pilot?.name ?? '').trim();
    return own && own !== 'Pilot' ? own : CREW[avatarOf(pilot, slot)].name;
};
const $ = id => document.getElementById(id);

export class Hud {
    /** voice(speaker, text, mood) says a line and returns { syllables, duration } for the face. */
    constructor(voice = null) {
        this.voice = voice;
        this.root = $('hud');
        this.comms = [];
        this.commUntil = 0;
        this.typing = null;
        this.cache = new Map();
        this.playerCard = new PilotCard($('hud-pilot'), true);
        this.wingCards = new Map();
        this.radioPortrait = new Portrait($('comm-portrait'));
        this.radarDots = new Map();
        this.cardTimer = null;
    }

    set(id, value, prop = 'textContent') {
        const key = id + prop;
        if (this.cache.get(key) === value) return;
        this.cache.set(key, value);
        const element = typeof id === 'string' ? $(id) : id;
        if (prop === 'width') element.style.width = value;
        else if (prop === 'hidden') element.hidden = value;
        else element[prop] = value;
    }

    show(on, mode = 'Campaign') {
        this.root.hidden = !on;
        this.root.dataset.mode = mode;
        if (!on) {
            clearInterval(this.typing);
            clearTimeout(this.cardTimer);
            this.playerCard.reset();
            this.lastScore = undefined;
            this.scoreFlash?.cancel();
            for (const card of this.wingCards.values()) card.root.remove();
            this.wingCards.clear();
            this.speaker = null;
            this.comms = [];
            this.commUntil = 0;
            $('comm').hidden = true;
            this.letterbox(false);
            $('card').hidden = true;
        }
    }

    pilot(p) {
        this.set('hud-lives', '×' + Math.max(0, p.lives));
        this.set('hud-bombs', '◆'.repeat(Math.min(9, p.bombs)) || '–');
        this.set('hud-laser', ['', 'LASER', 'DOPPELLASER', 'HYPERLASER'][p.laser] ?? 'LASER');
        this.set('hud-score', String(Math.max(0, p.score)).padStart(6, '0'));
        this.set('hud-hits', String(p.hits).padStart(3, '0'));
        if (p.score > this.lastScore && !this.playerCard.portrait.reducedMotion.matches) {
            this.scoreFlash?.cancel();
            this.scoreFlash = $('hud-score').animate([
                { color: '#ffcb72', transform: 'scale(1.07)' },
                { color: '#f4faff', transform: 'scale(1)' }
            ], { duration: 330, easing: 'ease-out' });
        }
        this.lastScore = p.score;
        this.set('hud-meter', (p.meter * 100).toFixed(0) + '%', 'width');
        $('hud-meter').parentElement.classList.toggle('hot', !!p.overheat);
        $('hud-meter').parentElement.classList.toggle('boost', !!p.boosting);
        this.set('hud-charge', (p.charge * 100).toFixed(0) + '%', 'width');
        $('hud-charge').parentElement.hidden = !p.charge;
    }

    roster(pilots, own, t, mode) {
        // Several players can choose the same portrait. Give a story line
        // to its usual crew slot when available, otherwise the first match.
        let speaker = null;
        if (this.speaker && this.talk >= 0) {
            for (const p of pilots.values()) {
                if (!p.alive || avatarOf(p.info, p.slot) !== this.speaker) continue;
                if (!speaker || SLOT_CREW[p.slot] === this.speaker) speaker = p;
            }
        }
        for (const [slot, card] of this.wingCards) {
            if (pilots.has(slot) && slot !== own.slot) continue;
            card.root.remove();
            this.wingCards.delete(slot);
        }
        for (const p of pilots.values()) {
            const info = p.info;
            const crew = avatarOf(info, p.slot);
            let card = p === own ? this.playerCard : this.wingCards.get(p.slot);
            if (!card) {
                card = new PilotCard(document.createElement('div'), false);
                $('hud-wing').append(card.root);
                this.wingCards.set(p.slot, card);
            }
            card.update({
                slot: p.slot, name: nameOf(info, p.slot), crew, alive: p.alive, out: info.out,
                shield: info.shield, max: info.maxShield, cores: mode === 'Battle' ? info.cores : null,
                arena: mode !== 'Campaign', bank: p.cur?.[5] ?? 0, pitch: p.cur?.[4] ?? 0, thrust: p.view.power
            }, t, speaker === p ? this.talk : -1);
        }
    }

    boss(name, ratio, visible, phase) {
        $('hud-boss').hidden = !visible;
        if (!visible) return;
        this.set('boss-name', name);
        this.set('boss-bar', (Math.max(0, ratio) * 100).toFixed(1) + '%', 'width');
        this.set('boss-phase', phase ?? '');
    }

    timer(text) {
        this.set('hud-timer', text ?? '');
        this.set('hud-timer', !text, 'hidden');
    }

    /**
     * Radio message (speaker key from CREW). level 0: chatter, only when the radio is free. 1: waits its turn. 2: now, whoever talks stops and what waited behind him
     * is no longer news. true and false are 2 and 1.
     */
    comm(speaker, text, level = 1, mood = 'calm') {
        level = Number(level === true ? 2 : level);
        const line = { speaker, text, level, mood };
        if (level === 0) { if (!this.speaker && !this.comms.length) this.comms.push(line); }
        else if (level === 2) {
            this.comms = this.comms.filter(waiting => waiting.level === 2);
            this.comms.push(line);
            if (this.speaker && this.level < 2) this.commUntil = 0;
        } else if (this.comms.length < 4) this.comms.push(line);
    }

    updateComm(now) {
        const box = $('comm');
        if (now < this.commUntil) {
            const elapsed = now - this.commStart;
            this.talk = elapsed > this.speech.duration ? -1 : Math.round(5 * jaw(this.speech.syllables, elapsed));
            const slot = Math.max(0, SLOT_CREW.indexOf(this.speaker));
            const frame = expression(now, slot, Infinity, 0, false, false, this.talk, 0, 0, 0);
            this.radioPortrait.pose(this.speaker, frame);
            return;
        }
        const next = this.comms.shift();
        if (!next) {
            if (this.speaker) { box.hidden = true; this.speaker = null; }
            return;
        }
        const { speaker, text, level, mood } = next;
        box.hidden = false;
        this.speaker = Object.hasOwn(CREW, speaker) ? speaker : 'mira';
        this.level = level;
        this.talk = 0;
        this.commStart = now;
        this.speech = this.voice?.(this.speaker, text, mood) ?? phrase(this.speaker, text, { mood });
        this.radioPortrait.pose(this.speaker, 18);
        $('comm-name').textContent = CREW[this.speaker].name;
        const line = $('comm-text');
        line.textContent = '';
        clearInterval(this.typing);
        let i = 0;
        this.typing = setInterval(() => {
            line.textContent = text.slice(0, ++i);
            if (i >= text.length) clearInterval(this.typing);
        }, 18);
        box.classList.remove('pop');
        void box.offsetWidth;
        box.classList.add('pop');
        this.commUntil = now + Math.max(2.2, this.speech.duration + .55, text.length * .05);
    }

    /** Big title card in the middle: style 'mission' | 'warning' | 'clear' | 'fail' | 'count'. */
    card(title, subtitle = '', style = 'mission', seconds = 3) {
        const card = $('card');
        card.dataset.style = style;
        $('card-title').textContent = title;
        $('card-sub').textContent = subtitle;
        card.hidden = false;
        card.classList.remove('in');
        void card.offsetWidth;
        card.classList.add('in');
        clearTimeout(this.cardTimer);
        this.cardTimer = setTimeout(() => { card.hidden = true; }, seconds * 1000);
    }

    letterbox(on) {
        document.body.classList.toggle('letterbox', on);
        $('touch-controls').inert = on;
    }

    reticles(near, far, lock, visible, charge = 0) {
        const n = $('reticle-near'), f = $('reticle-far'), l = $('lock');
        if (charge !== this.reticleCharge) {
            this.reticleCharge = charge;
            n.style.setProperty('--charge', Math.round(charge * 360) + 'deg');
        }
        n.hidden = f.hidden = !visible || !near.visible;
        if (visible && near.visible) {
            n.style.transform = `translate(${near.x}px, ${near.y}px)`;
            f.style.transform = `translate(${far.x}px, ${far.y}px)`;
        }
        l.hidden = !lock;
        if (lock) l.style.transform = `translate(${lock.x}px, ${lock.y}px)`;
    }

    feedback(kind) {
        const n = $('reticle-far');
        n.dataset.feedback = kind;
        clearTimeout(this.feedbackTimer);
        this.feedbackTimer = setTimeout(() => { n.dataset.feedback = ''; }, 120);
    }

    popup(x, y, text, color = '#ffe08a') {
        const node = document.createElement('div');
        node.className = 'popup';
        node.textContent = text;
        node.style.left = x + 'px';
        node.style.top = y + 'px';
        node.style.color = color;
        $('popups').append(node);
        setTimeout(() => node.remove(), 900);
    }

    damage(strength = 1) {
        const d = $('damage');
        d.style.opacity = String(Math.min(1, .45 + strength * .4));
        clearTimeout(this.damageTimer);
        this.damageTimer = setTimeout(() => { d.style.opacity = '0'; }, 90);
    }

    radar(contacts, visible) {
        const dial = $('radar');
        dial.hidden = !visible;
        if (!visible) return;
        for (const [id, dot] of this.radarDots) if (!contacts.some(c => c.id === id)) { dot.remove(); this.radarDots.delete(id); }
        for (const c of contacts) {
            let dot = this.radarDots.get(c.id);
            if (!dot) { dot = document.createElement('i'); dial.append(dot); this.radarDots.set(c.id, dot); }
            dot.style.left = (50 + c.x * 44) + '%';
            dot.style.top = (50 - c.y * 44) + '%';
            dot.style.background = c.color;
            dot.className = c.kind ?? '';
        }
    }

    tags(list) {
        const container = $('tags');
        container.replaceChildren(...list.map(t => {
            const node = document.createElement('span');
            node.textContent = t.text;
            node.style.transform = `translate(${t.x}px, ${t.y}px)`;
            node.style.borderColor = t.color;
            return node;
        }));
    }
}
