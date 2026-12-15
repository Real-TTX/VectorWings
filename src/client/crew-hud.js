// Film-pilot poses from scripts/render-portraits.js. The timeline is driven
// by the match clock, so a pause also holds the expression on each face.
import { TEAM } from './render/models.js';

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const phases = [.44, 2.71, 1.63, 3.65];

export function expression(time, slot, eventAge, change, down, low, talk, bank, pitch, thrust) {
    const t = time + phases[slot % phases.length];
    if (down) return 11;
    if (eventAge >= 0 && eventAge < .52 && change < 0) {
        const impact = Math.min(1, eventAge * 14, (.52 - eventAge) * 2.6);
        return 12 + Math.round(5 * impact);
    }
    if (talk >= 0) return 18 + talk;
    const blink = Math.abs((t % (3.5 + slot * .24)) - 2.1);
    if (blink < .094) return 9 + Math.round(2 * (1 - blink / .094));
    if (eventAge >= 0 && eventAge < .86 && change > 0) {
        return 30 + Math.round(5 * Math.sin(eventAge * Math.PI / .86));
    }
    if (low) return 24 + Math.round(2.5 + 2.48 * Math.sin(t * 3.3));
    if (thrust > .14) return 36 + Math.round(5 * clamp(thrust * (.86 + .14 * Math.sin(t * 8)), 0, 1));
    if (Math.abs(Math.sin(pitch)) > .13) return 42 + Math.round(2.5 - 2.5 * clamp(Math.sin(pitch)*3, -1, 1));
    // Short, independent glances between longer periods of concentration.
    const gaze = .9 * Math.sin(t * 2.2) + 2.6 * Math.max(0, Math.sin(t * 1.1)) ** 6 * Math.cos(t * .76);
    return clamp(4 + Math.round(gaze - Math.sin(bank) * 4.8), 0, 8);
}

export function radioFrame(elapsed, duration) {
    if (elapsed < 0 || elapsed > duration) return -1;
    const wave = Math.abs(Math.sin(elapsed * 15) * (.76 + .24 * Math.sin(elapsed * 23)));
    return Math.round(5 * wave * Math.min(1, (duration - elapsed) * 6));
}

export class Portrait {
    constructor(el) {
        this.el = el;
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
        this.sprite = document.createElement('i');
        el.append(this.sprite);
    }

    pose(crew, frame) {
        if (this.reducedMotion.matches) frame = 4;
        if (this.crew !== crew) {
            this.crew = crew;
            this.sprite.style.backgroundImage = 'url("img/crew/' + crew + '-hud.webp")';
        }
        if (frame === this.frame) return;
        this.frame = frame;
        this.sprite.style.backgroundPosition = (frame % 8) * 100/7 + '% ' + Math.floor(frame/8)*20 + '%';
    }
}

// Battle has three starting cores, but two more can be stolen. A dead ship
// can retain shield points on the server until it returns to the formation.
export function health(p) {
    const cores = p.cores != null;
    const max = cores ? 5 : Math.max(1, p.max);
    const value = p.alive ? clamp(cores ? p.cores : p.shield, 0, max) : 0;
    const fraction = value/max;
    const state = !p.alive ? (p.out ? 'out' : 'repair')
        : fraction <= .3 ? 'critical' : fraction <= .55 ? 'hurt' : 'ready';
    return { value, max, fraction, state };
}

const face = '<i class="portrait"></i>';
const nameplate = '<div class="crew-name"><b></b><i class="voice"><i></i><i></i><i></i><i></i></i></div>';
const vitals = `<div class="vitals">
    <svg viewBox="0 0 16 18" aria-hidden="true"><path d="M8 1 15 4V9Q14 14 8 17Q2 14 1 9V4Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 4 12 6V9Q11 12 8 14Z"/></svg>
    <b></b><small></small></div>`;
const gear = `<div class="payload">
    <span id="hud-laser"></span>
    <span class="bombs">BOMBEN <b id="hud-bombs"></b></span>
</div>`;
const lives = `<span class="reserves"><svg viewBox="0 0 24 16" aria-hidden="true"><path d="M12 0 15 8 24 16 14 13 12 16 10 13 0 16 9 8Z"/></svg><b id="hud-lives"></b></span>`;

export class PilotCard {
    constructor(root, primary) {
        this.root = root;
        this.primary = primary;
        root.classList.add('crew-card', primary ? 'pilot-card' : 'wing-card');
        root.innerHTML = `<div class="crew-shell">
            <div class="crew-glass">
                <div class="crew-bezel">${face}</div>
                <div class="crew-info">
                    <div class="crew-row">${nameplate}${primary ? lives : ''}${vitals}</div>
                    <div class="health-track" role="meter" aria-valuemin="0">
                        <i class="chip-loss"></i><i class="health-fill"></i><i class="notches"></i>
                    </div>
                    <span class="crew-status"></span>
                    ${primary ? gear : ''}
                </div>
            </div>
        </div><span class="hp-change" aria-hidden="true"></span>`;
        const find = sel => root.querySelector(sel);
        this.portrait = new Portrait(find('.portrait'));
        this.name = find('.crew-name b');
        this.lives = find('.reserves');
        this.value = find('.vitals b');
        this.maximum = find('.vitals small');
        this.status = find('.crew-status');
        this.track = find('.health-track');
        this.fill = find('.health-fill');
        this.loss = find('.chip-loss');
        this.delta = find('.hp-change');
        if (primary) {
            this.fill.id = 'hud-shield';
            this.portrait.el.id = 'hud-portrait';
        }
    }

    reset() {
        this.identity = null;
        this.root.removeAttribute('data-event');
        this.stopEffects();
    }

    stopEffects() {
        this.numberEffect?.cancel();
        this.portraitEffect?.cancel();
    }

    react(change, time) {
        this.change = change;
        this.changedAt = time;
        const hurt = change < 0;
        this.root.dataset.event = hurt ? 'impact' : 'heal';
        if (this.portrait.reducedMotion.matches) return;
        this.delta.textContent = change > 0 ? '+' + change : String(change);
        this.stopEffects();
        this.numberEffect = this.delta.animate([
            { opacity: 0, transform: 'translateY(4px)' },
            { opacity: 1, transform: 'translateY(0)', offset: .1 },
            { opacity: 1, transform: 'translateY(-4px)', offset: .68 },
            { opacity: 0, transform: 'translateY(-13px)' }
        ], { duration: 920, easing: 'ease-out' });
        this.portraitEffect = this.portrait.el.animate(hurt ? [
            { transform: 'translateX(0)' }, { transform: 'translateX(-6%)', filter: 'brightness(1.7)' },
            { transform: 'translateX(4%)' }, { transform: 'translateX(-2%)' }, { transform: 'translateX(0)' }
        ] : [{ filter: 'brightness(1.6)' }, { filter: 'brightness(1)' }], { duration: hurt ? 270 : 460 });
    }

    update(p, time, talk) {
        const { root } = this;
        const identity = p.slot + '/' + p.crew + '/' + p.name;
        const fresh = this.identity !== identity;
        if (fresh) {
            this.reset();
            this.identity = identity;
            this.changedAt = -Infinity;
            this.change = 0;
            this.name.textContent = p.name;
            root.classList.toggle('long-name', p.name.length > 5);
            root.style.setProperty('--team', TEAM[p.slot % TEAM.length]);
            this.track.setAttribute('aria-label', p.name + (p.cores != null ? ' Kerne' : ' Schild'));
            if (this.lives) this.lives.hidden = p.arena;
            root.classList.toggle('has-cores', p.cores != null);
        }
        const { value, max, fraction, state } = health(p);
        if (fresh || value !== this.hp || max !== this.max || state !== this.state) {
            if (!fresh && this.max === max && this.hp !== value) this.react(value - this.hp, time);
            this.hp = value;
            this.max = max;
            this.state = root.dataset.health = state;
            this.value.textContent = value;
            this.maximum.textContent = p.cores != null ? (value === 1 ? 'KERN' : 'KERNE') : '/' + max;
            root.classList.toggle('large-hp', max >= 1000);
            this.status.textContent = state === 'out' ? 'RAUS' : state === 'repair' ? 'REPARATUR' : '';
            this.track.setAttribute('aria-valuenow', value);
            this.track.setAttribute('aria-valuemax', max);
            this.fill.style.transform = this.loss.style.transform = 'scaleX(' + fraction + ')';
        }
        const age = time - this.changedAt;
        if (age >= .95 && this.change) {
            this.change = 0;
            root.removeAttribute('data-event');
        }
        const onAir = talk >= 0 && p.alive;
        if (this.onAir !== onAir) {
            this.onAir = onAir;
            root.classList.toggle('transmitting', onAir);
        }
        this.portrait.pose(p.crew, expression(time, p.slot, age, this.change, !p.alive, state === 'critical',
            onAir ? talk : -1, p.bank, p.pitch, p.thrust));
    }
}
