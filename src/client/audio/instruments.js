// The instruments of the music, made in code: every one is rendered once per zone into a short sample and then played like on the sampler
// of an old console (playback rate = pitch). Pure functions without Web Audio, so the tests and scripts/listen.mjs can use them.
export const RATE = 32000;
const TAU = 2 * Math.PI;
export const hz = note => 440 * Math.pow(2, (note - 69) / 12);

export function random(seed) {
    let s = seed >>> 0 || 1;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/** Band-limited sawtooth (polyBLEP), phase 0..1. */
function saw(phase, step) {
    let v = 2 * phase - 1;
    if (phase < step) { const x = phase / step; v -= x + x - x * x - 1; }
    else if (phase > 1 - step) { const x = (phase - 1) / step; v -= x * x + x + x + 1; }
    return v;
}
function pulse(phase, step, width) {
    let other = phase + width;
    if (other >= 1) other -= 1;
    return (saw(phase, step) - saw(other, step)) * .5;
}

/** State variable filter: call(value, cutoff) returns the low pass, .band and .high hold the others. */
class Filter {
    constructor(q = .7) { this.k = 1 / q; this.a = 0; this.b = 0; this.band = 0; this.high = 0; }
    low(value, cutoff) {
        const g = Math.tan(Math.PI * Math.min(.46, cutoff / RATE));
        const h = 1 / (1 + g * (g + this.k));
        const v3 = value - this.b;
        const v1 = h * (this.a + g * v3);
        const v2 = this.b + g * v1;
        this.a = 2 * v1 - this.a;
        this.b = 2 * v2 - this.b;
        this.band = v1;
        this.high = value - this.k * v1 - v2;
        return v2;
    }
}

const samples = seconds => new Float32Array(Math.round(seconds * RATE));
const decay = (t, time) => Math.exp(-t / time);

/** Detuned saws, the base of brass, strings and choir. */
function ensemble(out, f, { voices, spread, vibrato = 0, rate = 5.2, onset = .3, seed = 7 }) {
    const rnd = random(seed + Math.round(f));
    for (let n = 0; n < voices; n++) {
        const detune = voices === 1 ? 1 : 1 + spread * (n / (voices - 1) - .5) * 2;
        const wobble = rate * (.9 + rnd() * .2), start = rnd() * TAU;
        let phase = rnd();
        for (let i = 0; i < out.length; i++) {
            const t = i / RATE;
            const step = f * detune * (1 + vibrato * Math.min(1, Math.max(0, (t - onset) * 4)) * Math.sin(TAU * wobble * t + start)) / RATE;
            phase += step;
            if (phase >= 1) phase -= 1;
            out[i] += saw(phase, step) / voices;
        }
    }
    return out;
}

/** The end of the loop fades into what comes before its start: a held note without a seam. */
function seam(out, start, end, fade = .12) {
    const from = Math.round(start * RATE), to = Math.round(end * RATE), n = Math.round(fade * RATE);
    for (let i = 0; i < n; i++) {
        const u = i / n;
        out[to - n + i] = out[to - n + i] * Math.cos(u * Math.PI / 2) + out[from - n + i] * Math.sin(u * Math.PI / 2);
    }
}

function normal(out, level) {
    let peak = 1e-6;
    for (const v of out) peak = Math.max(peak, Math.abs(v));
    for (let i = 0; i < out.length; i++) out[i] *= level / peak;
    return out;
}

const HELD = { seconds: 1.5, loop: [.62, 1.42] };

/** name → { zones, seconds, loop?, make(f) }. A zone is the note it is rendered at, played up to three semitones around it. */
export const INSTRUMENTS = {
    // Heroic lead: the filter opens with the breath.
    brass: {
        zones: [43, 49, 55, 61, 67, 73, 79, 85], ...HELD, make(f) {
            const out = ensemble(samples(this.seconds), f, { voices: 3, spread: .0032, vibrato: .0045, onset: .28, seed: 11 });
            const lp = new Filter(.8);
            for (let i = 0; i < out.length; i++) {
                const t = i / RATE;
                const open = Math.min(1, t / .055) * (.72 + .28 * decay(t, .22));
                out[i] = Math.tanh(1.5 * lp.low(out[i], 380 + f * 1.3 + 4300 * open)) * Math.min(1, t / .018);
            }
            return out;
        }
    },
    // Low, broad horns for the bosses.
    horns: {
        zones: [36, 42, 48, 54, 60, 66, 72, 78], ...HELD, make(f) {
            const out = ensemble(samples(this.seconds), f, { voices: 4, spread: .006, vibrato: .002, seed: 23 });
            const lp = new Filter(.9);
            for (let i = 0; i < out.length; i++) {
                const t = i / RATE;
                out[i] = Math.tanh(2.1 * lp.low(out[i], 240 + f * 1.4 + 1700 * Math.min(1, t / .09))) * Math.min(1, t / .03);
            }
            return out;
        }
    },
    strings: {
        zones: [43, 49, 55, 61, 67, 73, 79, 85], seconds: 2, loop: [.8, 1.9], make(f) {
            const out = ensemble(samples(this.seconds), f, { voices: 5, spread: .0065, vibrato: .003, onset: 0, rate: 4.7, seed: 31 });
            const lp = new Filter(.6), hp = new Filter(.7);
            for (let i = 0; i < out.length; i++) {
                const v = lp.low(out[i], 3600 + f);
                hp.low(v, 130);
                out[i] = hp.high;
            }
            return out;
        }
    },
    choir: {
        zones: [48, 54, 60, 66, 72, 78, 84], seconds: 2, loop: [.8, 1.9], make(f) {
            const source = ensemble(samples(this.seconds), f, { voices: 4, spread: .007, vibrato: .006, onset: 0, rate: 5.4, seed: 41 });
            const formants = [[690, 9, 1], [1120, 10, .55], [2650, 12, .2]].map(([hz, q, level]) => ({ hz, level, filter: new Filter(q) }));
            const rnd = random(5);
            for (let i = 0; i < source.length; i++) {
                let v = 0;
                const x = source[i] + (rnd() - .5) * .08;
                for (const formant of formants) { formant.filter.low(x, formant.hz); v += formant.filter.band * formant.level; }
                source[i] = v + source[i] * .03;
            }
            return source;
        }
    },
    // Synth lead with a moving pulse width.
    lead: {
        zones: [55, 61, 67, 73, 79, 85, 91], ...HELD, make(f) {
            const out = samples(this.seconds), lp = new Filter(1.1);
            let a = 0, b = .3;
            for (let i = 0; i < out.length; i++) {
                const t = i / RATE, vib = 1 + .005 * Math.min(1, Math.max(0, (t - .22) * 5)) * Math.sin(TAU * 5.6 * t);
                const s1 = f * vib / RATE, s2 = f * 1.0045 * vib / RATE;
                a = (a + s1) % 1; b = (b + s2) % 1;
                const v = .6 * pulse(a, s1, .42 + .1 * Math.sin(TAU * 1.25 * t)) + .4 * saw(b, s2);
                out[i] = lp.low(v, 1500 + f * 2 + 2600 * decay(t, .18)) * Math.min(1, t / .006);
            }
            return out;
        }
    },
    // A reed for the desert and the night in the city.
    reed: {
        zones: [55, 61, 67, 73, 79, 85, 91], ...HELD, make(f) {
            const out = samples(this.seconds), rnd = random(77), body = new Filter(4), lp = new Filter(.8);
            let a = 0;
            for (let i = 0; i < out.length; i++) {
                const t = i / RATE;
                const scoop = 1 - .035 * decay(t, .035), vib = 1 + .009 * Math.min(1, Math.max(0, (t - .2) * 4)) * Math.sin(TAU * 5.1 * t);
                const s = f * scoop * vib / RATE;
                a = (a + s) % 1;
                const v = pulse(a, s, .28) + (rnd() - .5) * .09 * (1 + 3 * decay(t, .03));
                body.low(v, 1050 + f * .4);
                out[i] = Math.tanh(1.3 * (lp.low(v, 3400) * .7 + body.band * .5)) * Math.min(1, t / .014);
            }
            return out;
        }
    },
    flute: {
        zones: [60, 66, 72, 78, 84, 90], ...HELD, make(f) {
            const out = samples(this.seconds), rnd = random(3), air = new Filter(3);
            let a = 0;
            for (let i = 0; i < out.length; i++) {
                const t = i / RATE;
                a += TAU * f * (1 + .006 * Math.min(1, Math.max(0, (t - .25) * 4)) * Math.sin(TAU * 4.9 * t)) / RATE;
                air.low(rnd() - .5, f * 2);
                out[i] = (Math.sin(a) + .22 * Math.sin(2 * a) + .1 * Math.sin(3 * a) + air.band * (.12 + .7 * decay(t, .04))) * Math.min(1, t / .035);
            }
            return out;
        }
    },
    bell: {
        zones: [60, 67, 74, 81, 88, 95], seconds: 1.9, make(f) {
            const out = samples(this.seconds);
            for (let i = 0; i < out.length; i++) {
                const t = i / RATE;
                const mod = 2.4 * decay(t, .32) * Math.sin(TAU * f * 3.51 * t);
                out[i] = Math.sin(TAU * f * t + mod) * decay(t, .5) + .34 * Math.sin(TAU * f * 2.002 * t) * decay(t, .28);
            }
            return out;
        }
    },
    epiano: {
        zones: [41, 48, 55, 62, 69, 76, 83], seconds: 1.8, make(f) {
            const out = samples(this.seconds);
            for (let i = 0; i < out.length; i++) {
                const t = i / RATE;
                const tine = .55 * decay(t, .07) * Math.sin(TAU * f * 14 * t), body = 1.15 * decay(t, .5) * Math.sin(TAU * f * t);
                out[i] = Math.sin(TAU * f * t + body + tine) * decay(t, .62);
            }
            return out;
        }
    },
    // Karplus-Strong strings.
    pluck: {
        zones: [43, 49, 55, 61, 67, 73, 79, 85], seconds: 1.3, make(f) { return string(f, this.seconds, { bright: .62, sustain: .994, seed: 9 }); }
    },
    harp: {
        zones: [48, 55, 62, 69, 76, 83, 90], seconds: 1.6, make(f) { return string(f, this.seconds, { bright: .38, sustain: .996, seed: 19 }); }
    },
    // Slap bass: a hard string with a click of the thumb.
    slap: {
        zones: [28, 33, 38, 43, 48, 53], seconds: 1.1, make(f) {
            const out = string(f, this.seconds, { bright: .8, sustain: .993, seed: 5 }), lp = new Filter(1.4), rnd = random(15);
            for (let i = 0; i < out.length; i++) {
                const t = i / RATE;
                out[i] = Math.tanh(1.8 * (lp.low(out[i], 500 + 3800 * decay(t, .06)) + .5 * Math.sin(TAU * f * t) * decay(t, .4))) + (rnd() - .5) * .5 * decay(t, .004);
            }
            return out;
        }
    },
    bass: {
        zones: [26, 31, 36, 41, 46, 51], seconds: 1.3, loop: [.6, 1.22], make(f) {
            const out = samples(this.seconds), lp = new Filter(1.6);
            let a = 0, b = .5;
            for (let i = 0; i < out.length; i++) {
                const t = i / RATE, s = f / RATE;
                a = (a + s) % 1; b = (b + s * 1.004) % 1;
                const v = .55 * saw(a, s) + .45 * pulse(b, s * 1.004, .5);
                out[i] = Math.tanh(1.5 * (lp.low(v, 170 + f + 1500 * decay(t, .09)) + .55 * Math.sin(TAU * f * t))) * Math.min(1, t / .003);
            }
            return out;
        }
    },
    // Distorted fifth for the bosses.
    power: {
        zones: [36, 41, 46, 51, 56], seconds: 1.4, loop: [.62, 1.32], make(f) {
            const low = string(f, this.seconds, { bright: .75, sustain: .998, seed: 61 });
            const out = ensemble(samples(this.seconds), f * 1.498, { voices: 2, spread: .002, seed: 67 });
            const root = ensemble(samples(this.seconds), f, { voices: 2, spread: .003, seed: 71 }), cab = new Filter(.8), hp = new Filter(.7);
            for (let i = 0; i < out.length; i++) {
                const v = cab.low(Math.tanh(5.5 * (root[i] * .8 + out[i] * .5 + low[i] * .6)), 2700);
                hp.low(v, 95);
                out[i] = hp.high * Math.min(1, i / RATE / .004);
            }
            return out;
        }
    },
    timpani: {
        zones: [36, 43, 50], seconds: 1.4, make(f) {
            const out = samples(this.seconds), rnd = random(29), lp = new Filter(.7);
            for (let i = 0; i < out.length; i++) {
                const t = i / RATE, a = TAU * f * (t + .006 * (1 - decay(t, .05)));
                out[i] = Math.sin(a) * decay(t, .45) + .5 * Math.sin(a * 1.504) * decay(t, .26) + .3 * Math.sin(a * 1.992) * decay(t, .18)
                    + lp.low(rnd() - .5, 900) * 1.4 * decay(t, .025);
            }
            return out;
        }
    }
};

function string(f, seconds, { bright, sustain, seed }) {
    const out = samples(seconds), rnd = random(seed + Math.round(f));
    const period = RATE / f, size = Math.floor(period - .5), tune = period - .5 - size;
    const line = new Float32Array(size + 1);
    let last = 0;
    for (let i = 0; i <= size; i++) { last += (rnd() * 2 - 1 - last) * bright; line[i] = last; }
    let at = 0, held = 0, before = 0, all = 0;
    for (let i = 0; i < out.length; i++) {
        const v = line[at];
        out[i] = v;
        const mean = (v + held) * .5;
        held = v;
        // an all-pass takes the rest of the period, else high strings are out of tune
        const c = (1 - tune) / (1 + tune);
        all = c * mean + before - c * all;
        before = mean;
        line[at] = all * sustain;
        at = (at + 1) % (size || 1);
    }
    return out;
}

/** Drums, each a one-shot. */
export const DRUMS = {
    kick: [.34, (t, n) => Math.tanh(2.2 * Math.sin(TAU * (47 * t + 7.2 * (1 - decay(t, .032)))) * decay(t, .13)) + n() * .35 * decay(t, .004)],
    snare: [.32, (t, n, f) => .75 * Math.sin(TAU * (182 * t + 1.1 * (1 - decay(t, .02)))) * decay(t, .055) + f.high(n(), 1300) * .95 * decay(t, .085)],
    // Field drum of the marches: shorter and with a rattle.
    side: [.2, (t, n, f) => .3 * Math.sin(TAU * 240 * t) * decay(t, .03) + f.high(n(), 2100) * (.75 + .25 * Math.sin(TAU * 62 * t)) * decay(t, .05)],
    clap: [.26, (t, n, f) => f.band(n(), 1500, 1.4) * 2.4 * (decay(t % .011, .004) * (t < .033 ? 1 : 0) + (t >= .033 ? decay(t - .033, .06) : 0))],
    hat: [.07, (t, n, f) => f.high(n(), 7800) * decay(t, .014)],
    open: [.34, (t, n, f) => f.high(n(), 7000) * decay(t, .1)],
    ride: [.6, (t, n, f) => (f.high(n(), 8200) * .3 + .16 * Math.sin(TAU * 5210 * t) + .13 * Math.sin(TAU * 7350 * t)) * (decay(t, .19) + decay(t, .012))],
    shaker: [.09, (t, n, f) => f.high(n(), 5600) * Math.min(1, t / .018) * decay(t, .02) * 1.7],
    crash: [1.7, (t, n, f) => f.high(n(), 4200) * (decay(t, .42) + .4 * decay(t, .05))],
    tomL: [.42, (t, n) => Math.sin(TAU * (84 * t + 2.4 * (1 - decay(t, .05)))) * decay(t, .16) + n() * .2 * decay(t, .008)],
    tomM: [.36, (t, n) => Math.sin(TAU * (118 * t + 2.6 * (1 - decay(t, .045)))) * decay(t, .13) + n() * .2 * decay(t, .008)],
    tomH: [.3, (t, n) => Math.sin(TAU * (164 * t + 2.8 * (1 - decay(t, .04)))) * decay(t, .1) + n() * .2 * decay(t, .008)],
    // Hand drum: the open bass stroke and the rim.
    dum: [.4, (t, n) => Math.sin(TAU * (92 * t + 1.5 * (1 - decay(t, .03)))) * decay(t, .14) + n() * .12 * decay(t, .006)],
    tek: [.13, (t, n, f) => .5 * Math.sin(TAU * 830 * t) * decay(t, .02) + f.band(n(), 3100, 1.6) * 1.8 * decay(t, .022)],
    anvil: [.7, t => (.5 * Math.sin(TAU * 1130 * t) + .4 * Math.sin(TAU * 2417 * t) + .3 * Math.sin(TAU * 3862 * t) + .2 * Math.sin(TAU * 5279 * t)) * (decay(t, .16) + .5 * decay(t, .01))]
};

export function renderDrum(name) {
    const [seconds, sound] = DRUMS[name];
    const out = samples(seconds), rnd = random(101 + name.length * 7), filter = new Filter(.8), tone = new Filter(1.5);
    const noise = () => rnd() * 2 - 1;
    const use = {
        high(v, cutoff) { filter.low(v, cutoff); return filter.high; },
        band(v, cutoff, q) { tone.k = 1 / q; tone.low(v, cutoff); return tone.band; }
    };
    for (let i = 0; i < out.length; i++) out[i] = sound(i / RATE, noise, use) * Math.min(1, (out.length - i) / 200);
    return normal(out, .9);
}

/** One zone of an instrument: { data, loop: [seconds, seconds] | null, note }. */
export function renderZone(name, note) {
    const instrument = INSTRUMENTS[name];
    const data = normal(instrument.make(hz(note)), .8);
    if (instrument.loop) seam(data, ...instrument.loop);
    else for (let i = 0; i < 400; i++) data[data.length - 1 - i] *= i / 400;
    return { data, loop: instrument.loop ?? null, note };
}

export function zoneOf(name, note) {
    let best = null;
    for (const zone of INSTRUMENTS[name].zones) if (best === null || Math.abs(zone - note) < Math.abs(best - note)) best = zone;
    return best;
}
