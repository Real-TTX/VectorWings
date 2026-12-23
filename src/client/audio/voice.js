// Original squadron chatter. Render a small bank of voiced syllables in code and
// play it like a cartridge sampler. The text sets the beats, not a pronunciation.
import { random } from './instruments.js';
export const VOICE_RATE = 16000;

const GLIDES = { ei: 'ai', ai: 'ai', ey: 'ai', au: 'au', eu: 'oi', äu: 'oi', ie: 'ii', aa: 'aa', ee: 'ee', oo: 'oo' };

// Each pilot favours two mouth shapes. Pitch is in Hz, size scales the vocal
// tract resonances, pace is syllables per second and turn bends a single call.
export const SPEAKERS = {
    mira:  { pitch: 228, size: 1.10, pace: 9.4, rasp: .07, turn: -.18, lead: 'wa',  answer: 'da' },
    brakk: { pitch: 129, size: .81,  pace: 7.8, rasp: .48, turn: -.19, lead: 'gra', answer: 'bo' },
    sola:  { pitch: 183, size: 1.03, pace: 8.6, rasp: .14, turn:  .24, lead: 'nya', answer: 'we' },
    pip:   { pitch: 312, size: 1.33, pace: 11,  rasp: .02, turn:  .18, lead: 'wi',  answer: 'bo' },
    rico:  { pitch: 152, size: .94,  pace: 10,  rasp: .22, turn: -.32, lead: 'da',  answer: 'gra' },
    penny: { pitch: 259, size: 1.18, pace: 9.8, rasp: .04, turn:  .22, lead: 'we',  answer: 'nya' },
    bo:    { pitch: 103, size: .88,  pace: 7.2, rasp: .27, turn: -.14, lead: 'bo',  answer: 'wa' },
    nima:  { pitch: 193, size: 1.13, pace: 8.4, rasp: .11, turn:  .14, lead: 'we',  answer: 'wu' },
    nico:  { pitch: 278, size: 1.21, pace: 9.2, rasp: .05, turn: -.21, lead: 'nya', answer: 'wi' },
    echo:  { pitch: 223, size: 1.10, pace: 8.2, rasp: .07, turn:  .00, lead: 'wa',  answer: 'da' }
};
const MOODS = {
    calm:  { pace: 1, pitch: 1, swing: 1 },
    alarm: { pace: 1.13, pitch: 1.10, swing: 1.16 },
    hurt:  { pace: .94, pitch: 1.08, swing: 1.3 },
    glad:  { pace: 1.06, pitch: 1.07, swing: 1.4 }
};
const VOWELS = { a: 'wa', ä: 'nya', e: 'we', i: 'wi', o: 'bo', u: 'wu', ö: 'we', ü: 'wi' };

/** A little pickup, accented pairs and triplets, then space for a breath.
 * The same timeline drives the portrait and the mouths on the bridge. */
export function phrase(speaker, text, { mood = 'calm', seconds = null } = {}) {
    const voice = SPEAKERS[speaker] ?? SPEAKERS.mira, tone = MOODS[mood] ?? MOODS.calm;
    let hash = 7;
    for (const letter of text) hash = (Math.imul(hash, 31) + letter.charCodeAt(0)) >>> 0;
    const rnd = random(hash), syllables = [];
    const beat = 1 / (voice.pace * tone.pace);
    let at = 0, pause = 0, group = 0;
    for (const [, words, mark] of text.toLowerCase().matchAll(/([^.,;:?!…–-]+)([.,;:?!…–-]*)/g)) {
        const vowels = words.match(/äu|ei|ai|ey|au|eu|ie|aa|ee|oo|[aeiouäöüy]/g) ?? [];
        if (!vowels.length) continue;
        at += pause;
        const question = mark.includes('?'), call = mark.includes('!');
        let left = 0, count = 0;
        for (const [i, vowel] of vowels.entries()) {
            const [from, to = from] = GLIDES[vowel] ?? (vowel === 'y' ? 'ü' : vowel);
            if (!left) {
                if (i) at += beat * (.15 + rnd() * .41);
                group++;
                const rest = vowels.length - i;
                count = left = rest <= 3 ? rest : rest === 4 ? 2 : rnd() < .6 ? 3 : 2;
            }
            const first = left === count, last = i === vowels.length - 1;
            const stress = first || from !== to;
            let shape = VOWELS[to];
            if (first) shape = group % 2 ? voice.lead : VOWELS[from];
            else if (left === 1 && rnd() < .65) shape = voice.answer;
            // Occasionally double a short call, like tapping the same sample key.
            else if (!last && rnd() < .45) shape = syllables.at(-1).shape;
            const unit = last ? 1.32 : first ? 1.07 : left === 1 ? .92 : .78;
            const length = beat * unit * (.84 + rnd() * .30);
            const u = i / Math.max(1, vowels.length - 1);
            const line = question ? -.06 + .31 * u * u : (call ? .14 : .06) - .18 * u;
            const accent = first ? (group % 2 ? .095 : -.085) : left === 1 ? (group % 2 ? -.10 : .13) : -.12;
            const pitch = speaker === 'echo' ? 1 : tone.pitch * (1 + tone.swing * (line + accent + (rnd() - .5) * .14));
            syllables.push({ at, length, from, to, shape, pitch, level: stress ? 1 : last ? .92 : .78, stress });
            at += length + beat * .065;
            left--;
        }
        pause = /[.?!]/.test(mark) ? .16 : mark.includes('…') ? .24 : .095;
    }
    // Leave space between calls in longer shots instead of stretching vowels.
    const factor = seconds > 0 && at ? Math.min(1.65, seconds / at) : 1;
    for (const s of syllables) {
        s.at *= factor;
        s.length *= Math.min(factor, 1.22);
    }
    return { syllables, duration: at * factor };
}

/** State variable filter. Update the moving formants once per millisecond. */
class Resonance {
    constructor(cutoff = 1000, q = 1) { this.a = this.b = this.low = this.high = 0; this.tune(cutoff, q); }
    tune(cutoff, q) {
        this.g = Math.tan(Math.PI * Math.min(.45, cutoff / VOICE_RATE));
        this.k = 1 / q;
        this.h = 1 / (1 + this.g * (this.g + this.k));
    }
    /** Returns the band; .low and .high hold the others. */
    run(value) {
        const v3 = value - this.b, v1 = this.h * (this.a + this.g * v3), v2 = this.b + this.g * v1;
        this.a = 2 * v1 - this.a;
        this.b = 2 * v2 - this.b;
        this.low = v2;
        this.high = value - this.k * v1 - v2;
        return v1 * this.k;
    }
}
// The mouth opens quickly from a closed consonant, then curls back.
// Frequencies are the first three formants. Each fragment has its own pitch attack.
const SHAPES = {
    wa:  [305,  820,  800, 1320, 2590, .28],
    da:  [420, 1900,  710, 1570, 2680, .09],
    bo:  [280,  750,  585, 1000, 2350, .16],
    we:  [340, 1030,  525, 1830, 2450, .22],
    wi:  [425, 1120,  380, 2060, 2740, .24],
    nya: [275, 2100,  705, 1740, 2620, .39],
    gra: [410, 1060,  765, 1130, 2050, .19],
    wu:  [550, 1080,  370,  840, 2430, .25]
};
const cache = new Map();

function fragment(voice, shape) {
    const key = voice.pitch + shape;
    if (cache.has(key)) return cache.get(key);
    const [f1, f2, v1, v2, v3, attack] = SHAPES[shape];
    const sample = new Float32Array(VOICE_RATE * .32);
    const a = new Resonance(), b = new Resonance(), c = new Resonance(v3 * voice.size, 6);
    const rnd = random(voice.pitch + v2);
    let phase = .2, pulse = 0, cycle = 0, step = 0, pitch = 1, power = 0;
    for (let i = 0; i < sample.length; i++) {
        if (i % 16 === 0) {
            const u = Math.min(1, i / (VOICE_RATE * .115));
            const mouth = Math.min(1, u / attack) * (1 - 1.18 * Math.max(0, u - .60));
            a.tune((f1 + (v1 - f1) * mouth) * voice.size, 4);
            b.tune((f2 + (v2 - f2) * mouth) * voice.size, 6);
            const bend = .81 + .37 * Math.min(1, u / attack) + voice.turn * Math.min(1, u * 1.5) - .20 * u;
            step = voice.pitch * bend / VOICE_RATE;
        }
        phase += step * pitch;
        if (phase >= 1) {
            phase--;
            cycle++;
            pitch = 1 + (rnd() - .5) * (.022 + voice.rasp * .22);
        }
        const previous = pulse;
        pulse = phase < .47 ? (phase / .47) ** 2 * (3 - 2 * phase / .47) : phase < .62 ? 1 - ((phase - .47) / .15) ** 2 : 0;
        const throat = .14 * (pulse - previous) / step * (cycle % 2 ? 1 - voice.rasp : 1);
        const x = throat + (rnd() - .5) * (.065 + voice.rasp * .18);
        const value = .24 * x + a.run(x) + .64 * b.run(x) + .39 * c.run(x);
        sample[i] = Math.tanh(2.45 * value);
        power += sample[i] ** 2;
    }
    const gain = .26 / Math.sqrt(power / sample.length);
    for (let i = 0; i < sample.length; i++) sample[i] *= gain;
    cache.set(key, sample);
    return sample;
}

/** One bounded sample bank shared by the HUD and film player. The rate changes
 * pitch and mouth size together. Stop each note cleanly before the next one. */
export function speak(speaker, text, { mood = 'calm', seconds = null, radio = true } = {}) {
    const voice = SPEAKERS[speaker] ?? SPEAKERS.mira;
    const lead = radio ? .035 : .01, tail = radio ? .056 : .025;
    const line = phrase(speaker, text, { mood, seconds: seconds && Math.max(.01, seconds - lead - tail) });
    const duration = lead + line.duration + tail;
    const pcm = new Float32Array(Math.ceil(duration * VOICE_RATE));
    if (!line.syllables.length) return { pcm, syllables: [], duration };
    const rnd = random(99);
    for (const s of line.syllables) {
        s.at += lead;
        const sample = fragment(voice, s.shape), start = Math.round(s.at * VOICE_RATE);
        const length = Math.round(s.length * VOICE_RATE);
        let cursor = 0;
        for (let i = 0; i < length && cursor < sample.length - 1; i++) {
            const u = i / length, j = cursor | 0;
            const env = Math.min(1, u * 8, (1 - u) * 2.4, (sample.length - cursor) / 160);
            const wave = sample[j] + (sample[j + 1] - sample[j]) * (cursor - j);
            pcm[start + i] = wave * env * s.level;
            cursor += s.pitch * (1 - .175 * u + (mood === 'hurt' ? .067 * Math.sin(i * .004) : 0));
        }
    }

    const high = new Resonance(radio ? 280 : 125, .72), low = new Resonance(radio ? 2750 : 4050, .78);
    let sum = 0, voiced = 0, peak = 0;
    for (let i = 0; i < pcm.length; i++) {
        high.run(pcm[i]);
        let value = high.high;
        // A 23 ms delayed copy gives the impostor a metallic double voice.
        if (speaker === 'echo' && i >= 370) value += .27 * pcm[i - 370];
        if (radio) {
            const edge = Math.min(i, pcm.length - i);
            if (edge < 400) value += (rnd() - .5) * .10 * Math.sin(Math.PI * edge / 400);
            value = Math.round(Math.tanh(value * 1.82) * 63) / 63;
        }
        low.run(value);
        const v = pcm[i] = low.low * Math.min(1, i / 90, (pcm.length - i - 1) / 140);
        peak = Math.max(peak, Math.abs(v));
        if (Math.abs(v) > .02) { sum += v * v; voiced++; }
    }
    const gain = voiced ? Math.min(.86 / peak, .15 / Math.sqrt(sum / voiced)) : 1;
    for (let i = 0; i < pcm.length; i++) pcm[i] *= gain;
    return { pcm, syllables: line.syllables, duration };
}

/** How far the mouth is open (0–1) at a time of the line, for the faces. */
export function jaw(syllables, time) {
    for (const { at, length, from, level } of syllables) if (time >= at && time < at + length)
        return Math.sin(Math.PI * Math.min(1, (time - at) / length)) * level * ({ a: 1, ä: .9, o: .8, ö: .7, e: .66, u: .5, ü: .45, i: .5 }[from]);
    return 0;
}
