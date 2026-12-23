// The squadron talks: a small speech synthesizer that mumbles the text of a line in the language of the pilots. It keeps the rhythm, the vowels and the kind of
// every consonant, so a line sounds like itself, but nobody says real words: a pulse (the throat) runs through four resonances (the mouth), noise makes
// the consonants, and the radio cuts off everything above and below. Pure functions without Web Audio.
import { random } from './instruments.js';
export const VOICE_RATE = 24000;

// Resonances of the vowels in Hz.
const MOUTH = {
    a: [760, 1260, 2550], e: [430, 2020, 2680], ä: [610, 1780, 2560], i: [290, 2280, 3010], o: [450, 860, 2500], u: [320, 760, 2380], ö: [420, 1540, 2330], ü: [300, 1760, 2290]
};
const GLIDES = { ei: ['a', 'i'], ai: ['a', 'i'], ey: ['a', 'i'], au: ['a', 'u'], eu: ['o', 'i'], äu: ['o', 'i'], ie: ['i', 'i'], aa: ['a', 'a'], ee: ['e', 'e'], oo: ['o', 'o'] };
// The consonant before a vowel: how long it takes and what it is made of.
const ONSETS = {
    stop: { length: .036, noise: 1900 }, hard: { length: .044, noise: 3300 }, hiss: { length: .07, noise: 5600 }, hush: { length: .07, noise: 2900 }, breath: { length: .04, noise: 1500 },
    hum: { length: .05 }, flow: { length: .036 }, none: { length: .012 }
};
const kind = letters => !letters ? 'none' : /sch|ch|j/.test(letters) ? 'hush' : /[szßxc]/.test(letters) ? 'hiss' : /[fvw]/.test(letters) ? 'breath' : /[ptkq]/.test(letters) ? 'hard'
    : /[bdg]/.test(letters) ? 'stop' : /[mn]/.test(letters) ? 'hum' : /[lr]/.test(letters) ? 'flow' : 'breath';

/** pitch in Hz, size of the head (a small one has high resonances), pace in syllables a second, rasp, breath, purr (trembling), sway of the melody. */
export const SPEAKERS = {
    mira:  { pitch: 218, size: 1.13, pace: 7.4, rasp: .05, breath: .05, purr: 0,   sway: .16 },
    brakk: { pitch: 98,  size: .86,  pace: 6.3, rasp: .5,  breath: .07, purr: .1,  sway: .1 },
    sola:  { pitch: 176, size: 1.04, pace: 6.8, rasp: .12, breath: .1,  purr: .2,  sway: .2 },
    pip:   { pitch: 312, size: 1.32, pace: 8.6, rasp: 0,   breath: .08, purr: 0,   sway: .3 },
    rico:  { pitch: 142, size: .97,  pace: 8.1, rasp: .18, breath: .05, purr: 0,   sway: .24 },
    penny: { pitch: 268, size: 1.22, pace: 8,   rasp: .02, breath: .09, purr: 0,   sway: .22 },
    bo:    { pitch: 112, size: .9,   pace: 5.7, rasp: .3,  breath: .1,  purr: .05, sway: .08 },
    nima:  { pitch: 201, size: 1.09, pace: 7,   rasp: .06, breath: .14, purr: .08, sway: .18 },
    nico:  { pitch: 285, size: 1.27, pace: 7.2, rasp: .04, breath: .08, purr: 0,   sway: .26 },
    // the copied voice of Mira: every syllable on the same tone
    echo:  { pitch: 214, size: 1.13, pace: 5.4, rasp: .1,  breath: .03, purr: .55, sway: .02 }
};
/** How a line is said: alarm (faster and higher), hurt (trembling), glad. */
const MOODS = { calm: { pace: 1, pitch: 1, sway: 1, shake: 0 }, alarm: { pace: 1.16, pitch: 1.13, sway: 1.5, shake: 0 }, hurt: { pace: .95, pitch: 1.18, sway: 1.7, shake: .05 }, glad: { pace: 1.07, pitch: 1.08, sway: 1.9, shake: 0 } };

/** "Danke, Mira!" → syllables { at, length, onset, from, to, pitch, level } and the duration. `seconds` stretches the line into a shot of a film. */
export function phrase(speaker, text, { mood = 'calm', seconds = null } = {}) {
    const voice = SPEAKERS[speaker] ?? SPEAKERS.mira, tone = MOODS[mood] ?? MOODS.calm;
    const tokens = text.toLowerCase().match(/[a-zß]*?(?:äu|ei|ai|ey|au|eu|ie|aa|ee|oo|[aeiouäöüy])|[.,;:?!…–-]+|[a-zß]+/g) ?? [];
    let hash = 7;
    for (const letter of text) hash = (Math.imul(hash, 31) + letter.charCodeAt(0)) >>> 0;
    const rnd = random(hash), syllables = [];
    let at = 0, first = 0;
    const beat = 1 / (voice.pace * tone.pace);
    // the melody of a sentence falls, a question rises at its end, an exclamation starts high
    const sentence = mark => {
        const all = syllables.slice(first), n = all.length;
        all.forEach((syllable, i) => {
            const u = n > 1 ? i / (n - 1) : 1;
            const line = mark.includes('?') ? -.25 + 1.2 * u * u : mark.includes('!') ? .75 - .95 * u : .4 - .75 * u;
            syllable.pitch = tone.pitch * (1 + voice.sway * tone.sway * (line + (rnd() - .5) * .75 + (syllable.stress ? .35 : 0)));
        });
        if (n) { const last = all[n - 1]; last.length *= 1.4; at = last.at + last.length; }
        first = syllables.length;
    };
    for (const token of tokens) {
        if (/^[.,;:?!…–-]/.test(token)) {
            sentence(token);
            at += /[.?!]/.test(token) ? .2 : token.includes('…') ? .3 : .11;
            continue;
        }
        const match = /^([a-zß]*?)(äu|ei|ai|ey|au|eu|ie|aa|ee|oo|[aeiouäöüy])$/.exec(token);
        if (!match) {
            // what closes a word makes its last syllable longer
            const last = syllables.at(-1);
            if (last && !last.closed) { const more = Math.min(.05, token.length * .016); last.length += more; at += more; last.closed = true; }
            continue;
        }
        const [, before, vowel] = match, [from, to] = GLIDES[vowel] ?? [vowel === 'y' ? 'ü' : vowel, vowel === 'y' ? 'ü' : vowel];
        const stress = from !== to || (rnd() < .3 && vowel !== 'e');
        const length = beat * (stress ? 1.18 : vowel === 'e' ? .82 : 1) * (.94 + rnd() * .12);
        syllables.push({ at, length, onset: kind(before), from, to, stress, pitch: 1, level: stress ? 1 : .8 });
        at += length;
    }
    sentence('.');
    let duration = at;
    if (seconds && syllables.length) {
        const factor = Math.min(1.7, Math.max(.6, seconds / duration));
        for (const syllable of syllables) { syllable.at *= factor; syllable.length *= factor; }
        duration *= factor;
    }
    return { syllables, duration };
}

/** State variable filter. tune() is the expensive part, so it is called once every CONTROL samples and not for each. */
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
const CONTROL = 24, SHARP = [7, 11, 13], LOUD = [1, .62, .3];

/** The line as sound: { pcm, syllables, duration }. `radio`: through the cockpit radio with its click, else as on the bridge. */
export function speak(speaker, text, { mood = 'calm', seconds = null, radio = true } = {}) {
    const voice = SPEAKERS[speaker] ?? SPEAKERS.mira, { shake } = MOODS[mood] ?? MOODS.calm;
    const { syllables, duration } = phrase(speaker, text, { mood, seconds });
    const lead = radio ? .07 : .01, tail = radio ? .12 : .06;
    const pcm = new Float32Array(Math.ceil((duration + lead + tail) * VOICE_RATE)), rnd = random(99);
    const mouth = [500, 1500, 2550], resonances = mouth.map((hz, j) => new Resonance(hz * voice.size, SHARP[j])), top = new Resonance(3700 * voice.size, 6), spit = new Resonance();
    const high = new Resonance(340, .7), low = new Resonance(3500, .8);
    let phase = 0, open = 0, before = 0, frequency = voice.pitch, loud = 0, n = 0, odd = 0, level = 0, noise = 0, step = 0, purr = 1, on = 0;
    const slide = 1 - (1 - .0026) ** CONTROL, bend = 1 - (1 - .0016) ** CONTROL, follow = 3 * (1 - Math.exp(-1 / (.012 * VOICE_RATE)));
    // slow things (the melody, the shape of the mouth) once for 24 samples
    const control = t => {
        while (n < syllables.length - 1 && t >= syllables[n + 1].at) n++;
        const s = syllables[n];
        level = noise = 0;
        if (s && t >= s.at && t < s.at + s.length) {
            const { length, noise: hiss = 0 } = ONSETS[s.onset], onset = Math.min(length, s.length * .42), x = t - s.at, hard = s.onset === 'hard', burst = hard || s.onset === 'stop';
            let nasal = false;
            if (x < onset) {
                const u = x / onset;
                nasal = s.onset === 'hum' || s.onset === 'flow';
                level = nasal ? .34 : s.onset === 'none' ? .5 + .5 * u : burst ? 0 : .12;
                noise = burst ? (u > .55 ? (hard ? .85 : .5) : 0) : hiss ? Math.sin(Math.PI * Math.min(1, u * 1.15)) * (s.onset === 'breath' ? .35 : .55) : 0;
                if (hiss) spit.tune(hiss * (.7 + .3 * voice.size), 1.3);
            } else {
                const u = (x - onset) / (s.length - onset);
                level = s.level * (u > .72 ? 1 - .62 * (u - .72) / .28 : 1);
            }
            const u = Math.max(0, Math.min(1, (x / s.length - .3) / .5)), from = MOUTH[s.from], to = MOUTH[s.to];
            for (let j = 0; j < 3; j++) {
                const target = nasal && j === 0 ? 280 : nasal && j === 2 ? 2300 : (from[j] + (to[j] - from[j]) * u) * (nasal ? .8 : 1);
                mouth[j] += (target - mouth[j]) * slide;
                resonances[j].tune(mouth[j] * voice.size, SHARP[j]);
            }
            frequency += (voice.pitch * s.pitch * (1 - .05 * x / s.length) - frequency) * bend;
        }
        step = frequency * (1 + shake * Math.sin(2 * Math.PI * 7.3 * t) + .006 * Math.sin(2 * Math.PI * 5.1 * t)) / VOICE_RATE;
        purr = 1 - voice.purr * (.5 + .5 * Math.sin(2 * Math.PI * (speaker === 'echo' ? 46 : 27) * t));
        // the click when the button goes down and up, and a little hiss as long as it is held
        on = t < 0 ? (t > -.055 ? .3 * Math.exp(t * 34 + .4) : 0) : t > duration ? .32 * Math.exp(-(t - duration) * 38) : .014;
    };
    for (let i = 0; i < pcm.length; i++) {
        if (i % CONTROL === 0) control(i / VOICE_RATE - lead);
        loud += (level - loud) * follow;
        phase += step;
        if (phase >= 1) { phase -= 1; odd ^= 1; }
        // the throat opens slowly and closes fast; a rasp leaves out part of every second pulse
        const pulse = phase < .42 ? (phase / .42) ** 2 * (3 - 2 * phase / .42) : phase < .58 ? 1 - ((phase - .42) / .16) ** 2 : 0;
        open = pulse * (odd ? 1 - voice.rasp : 1);
        const x = ((open - before) * 34 + (rnd() - .5) * voice.breath * (.4 + open)) * loud * purr;
        before = open;
        let v = top.run(x) * .13 + x * .03;
        for (let j = 0; j < 3; j++) v += resonances[j].run(x) * LOUD[j];
        if (noise) v += spit.run(rnd() * 2 - 1) * noise * .5;
        if (radio) {
            high.run(v);
            low.run(Math.tanh(1.7 * high.high) + (rnd() * 2 - 1) * on);
            v = low.low;
        }
        pcm[i] = v;
    }
    let peak = 1e-6, sum = 0, voiced = 0;
    for (const v of pcm) { peak = Math.max(peak, Math.abs(v)); if (Math.abs(v) > .02) { sum += v * v; voiced++; } }
    // equally loud, whoever talks
    const gain = Math.min(.9 / peak, .17 / Math.sqrt(sum / Math.max(1, voiced)));
    for (let i = 0; i < pcm.length; i++) pcm[i] *= gain * Math.min(1, i / 60, (pcm.length - i) / 60);
    return { pcm, syllables: syllables.map(s => ({ ...s, at: s.at + lead })), duration: duration + lead + tail };
}

/** How far the mouth is open (0–1) at a time of the line, for the faces. */
export function jaw(syllables, time) {
    for (const { at, length, from, level } of syllables) if (time >= at && time < at + length)
        return Math.sin(Math.PI * Math.min(1, (time - at) / length)) * level * ({ a: 1, ä: .9, o: .8, ö: .7, e: .66, u: .5, ü: .45, i: .5 }[from]);
    return 0;
}
