// Plays the compiled songs with Web Audio. Every note is a sample of instruments.js with an envelope: cheap enough to run beside the flight on a phone.
// Two layers follow the game: `heat` (many enemies) and `danger` (the shield is nearly empty), and a boss in his last phase pulls the tempo.
import { RATE, renderDrum, renderZone, zoneOf } from './instruments.js';
import { compile } from './score.js';
import { FILMS, SONGS } from './songs.js';

const AHEAD = .2, TICK = 25;
const PAN = ctx => { const node = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); return node; };

/** Which samples a song needs: ["brass:61", "drum:kick", …]. */
export function samplesOf(song) {
    const names = new Set();
    for (const step of song.steps) for (const event of step) {
        if (event.drum) names.add('drum:' + event.drum);
        else { const { inst } = song.tracks[event.track]; names.add(`${inst}:${zoneOf(inst, event.note)}`); }
    }
    return [...names];
}

const compiled = new Map();
export function songOf(name) {
    if (!compiled.has(name)) {
        if (!SONGS[name] && !FILMS[name]) return null;
        compiled.set(name, SONGS[name] ? compile(SONGS[name]) : FILMS[name]);
    }
    return compiled.get(name);
}

export class Player {
    constructor(ctx, output) {
        this.ctx = ctx;
        this.samples = new Map();
        this.queue = [];
        this.deck = null;
        this.heat = this.danger = 0;
        this.bus = ctx.createGain();
        // a little air on top: the small speakers of a phone and a tablet swallow it
        const air = ctx.createBiquadFilter();
        air.type = 'highshelf';
        air.frequency.value = 4200;
        air.gain.value = 4.5;
        this.bus.connect(air).connect(output);
        // one room and one echo for everybody
        this.room = ctx.createConvolver();
        this.room.buffer = this.hall(1.7);
        const back = ctx.createGain();
        back.gain.value = .85;
        this.room.connect(back).connect(this.bus);
        this.echo = ctx.createDelay(1);
        const again = ctx.createGain(), dark = ctx.createBiquadFilter();
        again.gain.value = .36;
        dark.type = 'lowpass';
        dark.frequency.value = 2600;
        this.echo.connect(dark).connect(again).connect(this.echo);
        dark.connect(this.bus);
        dark.connect(this.room);
    }

    get name() { return this.deck?.name ?? null; }

    hall(seconds) {
        const { ctx } = this, rate = ctx.sampleRate, buffer = ctx.createBuffer(2, Math.round(seconds * rate), rate);
        for (let side = 0; side < 2; side++) {
            const data = buffer.getChannelData(side);
            let soft = 0;
            for (let i = 0; i < data.length; i++) {
                const t = i / rate, bright = .55 * Math.exp(-t * 2.2) + .06;
                soft += (Math.random() * 2 - 1 - soft) * bright;
                data[i] = soft * Math.exp(-t * 3.4) * Math.min(1, t / .012);
            }
        }
        return buffer;
    }

    sample(key) {
        let entry = this.samples.get(key);
        if (!entry) {
            const [name, zone] = key.split(':');
            const { data, loop = null, note = 0 } = name === 'drum' ? { data: renderDrum(zone) } : renderZone(name, Number(zone));
            const buffer = this.ctx.createBuffer(1, data.length, RATE);
            buffer.copyToChannel(data, 0);
            this.samples.set(key, entry = { buffer, loop, note });
        }
        return entry;
    }

    /** Renders the samples of songs that come next, one after the other, so no picture of the flight waits for them. */
    prepare(...names) {
        for (const name of names) {
            const song = songOf(name);
            if (song) this.queue.push(...samplesOf(song).filter(key => !this.samples.has(key) && !this.queue.includes(key)));
        }
        if (this.queue.length && !this.rendering) this.rendering = setInterval(() => {
            const key = this.queue.shift();
            if (key) this.sample(key);
            else { clearInterval(this.rendering); this.rendering = null; }
        }, 20);
    }

    play(name, { fade = .25 } = {}) {
        if (this.name === name) return;
        const song = songOf(name);
        this.stop(fade);
        if (!song) return;
        const { ctx } = this, gain = ctx.createGain();
        gain.connect(this.bus);
        this.deck = { name, song, gain, step: 0, next: ctx.currentTime + .06, tracks: new Map(), pull: 1, missing: samplesOf(song).filter(key => !this.samples.has(key)) };
        this.echo.delayTime.setTargetAtTime(Math.min(.9, 60 / song.tempo * .75), ctx.currentTime, .02);
        this.timer = setInterval(() => this.tick(), TICK);
        this.tick();
    }

    stop(fade = .25) {
        clearInterval(this.timer);
        this.timer = null;
        const { deck } = this;
        this.deck = null;
        if (!deck) return;
        deck.gain.gain.setTargetAtTime(0, this.ctx.currentTime, Math.max(.01, fade / 3));
        // the notes that already wait end with it
        setTimeout(() => deck.gain.disconnect(), (fade + 1.2) * 1000);
    }

    /** heat, danger 0–1; pull: how much faster the song gets. */
    mood({ heat = this.heat, danger = this.danger, pull }) {
        this.heat = heat;
        this.danger = danger;
        if (this.deck && pull) this.deck.pull = pull;
    }

    tick() {
        const { deck } = this;
        if (!deck) return;
        // a song nobody prepared: its samples first, a few at a time
        for (let i = 0; i < 3 && deck.missing.length; i++) this.sample(deck.missing.shift());
        if (deck.missing.length) { deck.next = this.ctx.currentTime + .06; return; }
        // after the page slept, go on from here instead of playing everything it missed
        if (deck.next < this.ctx.currentTime - .3) deck.next = this.ctx.currentTime + .05;
        this.schedule(this.ctx.currentTime + AHEAD);
    }

    schedule(until) {
        const { deck } = this, { song } = deck;
        while (this.deck === deck && deck.next < until) {
            if (song.once && deck.step >= song.length) { clearInterval(this.timer); this.timer = null; deck.done = true; return; }
            const length = 60 / (song.tempo * deck.pull) / 4;
            const time = deck.next + (deck.step % 2 ? song.swing * length : 0);
            for (const event of song.steps[deck.step % song.length]) {
                const layer = event.layer ? this[event.layer] : 1;
                if (layer > .04) this.note(deck, event, time, length, layer);
            }
            deck.step++;
            deck.next += length;
        }
    }

    track(deck, name) {
        let input = deck.tracks.get(name);
        if (!input) {
            const { pan, room = 0, echo = 0 } = deck.song.tracks[name], { ctx } = this;
            input = ctx.createGain();
            const place = PAN(ctx);
            if (place.pan) place.pan.value = pan;
            input.connect(place).connect(deck.gain);
            for (const [level, target] of [[room, this.room], [echo, this.echo]]) if (level) {
                const send = ctx.createGain();
                send.gain.value = level;
                // behind the gain of the deck, so a room does not go on with a song that was stopped
                place.connect(send).connect(target);
            }
            deck.tracks.set(name, input);
        }
        return input;
    }

    note(deck, { track, note, drum, hold, level }, time, length, layer) {
        const { ctx } = this, setup = deck.song.tracks[track];
        const { buffer, loop, note: zone } = this.sample(drum ? 'drum:' + drum : `${setup.inst}:${zoneOf(setup.inst, note)}`);
        const source = ctx.createBufferSource(), gain = ctx.createGain();
        source.buffer = buffer;
        const peak = setup.gain * level * layer;
        if (drum) {
            gain.gain.value = peak * (LOUD[drum] ?? 1);
            source.connect(gain).connect(this.track(deck, track));
            source.start(time);
            return;
        }
        source.playbackRate.value = Math.pow(2, (note - zone) / 12);
        const held = hold * length * .97, attack = Math.min(setup.attack ?? .005, held * .5), release = setup.attack > .1 ? .16 : .045;
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(peak, time + attack);
        gain.gain.setTargetAtTime(0, time + Math.max(attack, held), release);
        if (loop) {
            source.loop = true;
            [source.loopStart, source.loopEnd] = loop;
        }
        source.connect(gain).connect(this.track(deck, track));
        source.start(time);
        source.stop(time + held + release * 6);
    }
}

const LOUD = { kick: 1.05, snare: .72, side: .5, clap: .6, hat: .52, open: .5, ride: .8, shaker: .55, crash: .85, tomL: .8, tomM: .7, tomH: .65, dum: .95, tek: .6, anvil: .5 };
