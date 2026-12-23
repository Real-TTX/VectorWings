// From the written songs (songs.js) to notes: chords get their voicing, patterns become bass lines, broken chords and drums.
// compile(song) → { tempo, bar, swing, length, tracks, steps: [[note, …], …] } with note = { track, note | drum, hold, level, layer }.
// Pure data, nothing of Web Audio: the tests read the same notes the player plays.
const PITCH = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUALITY = {
    '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], sus2: [0, 2, 7], dim: [0, 3, 6],
    m7b5: [0, 3, 6, 10], add9: [0, 4, 7, 14], m9: [0, 3, 7, 10, 14], 6: [0, 4, 7, 9], 5: [0, 7]
};

export function pitch(name) {
    const match = /^([A-G])([#b]?)(-?\d)?$/.exec(name);
    if (!match) throw new Error('Not a note: ' + name);
    const tone = PITCH[match[1]] + (match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0);
    return match[3] === undefined ? (tone + 12) % 12 : 12 * (Number(match[3]) + 1) + tone;
}

export function chord(name) {
    const match = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(name);
    if (!match || !QUALITY[match[2]]) throw new Error('Not a chord: ' + name);
    const root = pitch(match[1]);
    return { name, root, bass: match[3] ? pitch(match[3]) : root, tones: QUALITY[match[2]].map(t => (root + t) % 12), intervals: QUALITY[match[2]] };
}

/** "D5/4 E5/2 r/2 | …" (note/sixteenths) → [{ at, note, hold }], every bar has to be full. */
export function melody(text, bar) {
    const notes = [];
    let start = 0;
    for (const [index, line] of text.split('|').entries()) {
        let at = 0;
        for (const token of line.trim().split(/\s+/)) {
            const [name, length] = token.split('/');
            const hold = Number(length);
            if (!(hold > 0)) throw new Error('Not a length: ' + token);
            if (name !== 'r') notes.push({ at: start + at, note: pitch(name), hold });
            at += hold;
        }
        if (at !== bar) throw new Error(`Bar ${index + 1} has ${at} of ${bar}: ${line.trim()}`);
        start += bar;
    }
    return { notes, length: start };
}

/** Close voicing around a centre, the inversion that moves least from the chord before. */
function voice(tones, centre, before) {
    let best = null, least = Infinity;
    for (let turn = 0; turn < tones.length; turn++) for (let octave = -2; octave <= 2; octave++) {
        const notes = [];
        let last = -Infinity;
        for (let i = 0; i < tones.length; i++) {
            let note = tones[(i + turn) % tones.length] + 12 * (Math.floor(centre / 12) + octave);
            while (note <= last) note += 12;
            notes.push(note);
            last = note;
        }
        const mean = notes.reduce((a, b) => a + b, 0) / notes.length;
        const moved = before ? notes.reduce((sum, note, i) => sum + Math.abs(note - (before[i] ?? before.at(-1))), 0) : 0;
        const cost = moved + Math.abs(mean - centre) * (before ? .9 : 3);
        if (cost < least) { least = cost; best = notes; }
    }
    return best;
}

const near = (tone, low) => low + ((tone - low) % 12 + 12) % 12;
const STRENGTH = { X: 1, x: .72, o: .4 };

export function compile(song) {
    const bar = song.bar ?? 16, steps = [], tracks = song.tracks;
    const add = (at, track, event) => { (steps[at] ??= []).push({ track, layer: tracks[track]?.layer ?? null, ...event }); };
    let start = 0, before = null;
    const order = song.form.trim().split(/\s+/);
    for (const [turn, name] of order.entries()) {
        const part = { ...song.play, ...song.parts[name] };
        const chords = part.chords.split('|').map(text => text.trim().split(/\s+/).map(chord));
        const following = song.parts[order[(turn + 1) % order.length]];
        const next = chord(following.chords.split('|')[0].trim().split(/\s+/)[0]);
        const length = chords.length * bar;
        const at = step => { const inBar = chords[Math.floor(step / bar)]; return inBar[Math.floor(step % bar / (bar / inBar.length))]; };

        for (const [track, text] of Object.entries(part.tunes ?? {})) {
            const tune = melody(text, bar);
            if (tune.length !== length) throw new Error(`${name}/${track}: ${tune.length / bar} bars of melody for ${chords.length} bars`);
            for (const { at: step, note, hold } of tune.notes) {
                const accent = step % bar === 0 ? 1 : step % 4 === 0 ? .94 : .86;
                add(start + step, track, { note, hold, level: accent });
                for (const [other, { follow, below = 3 }] of Object.entries(tracks)) {
                    if (follow !== track || hold < 2 || part.mute?.includes(other)) continue;
                    // second voice: the next tone of the chord under the melody
                    const tones = at(step).tones;
                    let second = note - below;
                    while (!tones.includes((second % 12 + 12) % 12)) second--;
                    add(start + step, other, { note: second, hold, level: accent * .9 });
                }
            }
        }
        for (let step = 0; step < length; step++) {
            const now = at(step), within = step % bar, last = step >= length - bar;
            const changed = step === 0 || now !== at(step - 1);
            if (changed) {
                before = voice(now.tones, song.centre ?? 60, before);
                let hold = 1;
                while (step + hold < length && at(step + hold) === now) hold++;
                for (const track of part.pads ?? []) for (const [i, note] of before.entries()) add(start + step, track, { note: note + (tracks[track].shift ?? 0), hold, level: i ? .85 : 1 });
                now.voiced = before;
            }
            const voiced = now.voiced ?? before;
            const symbol = text => text[step % text.length];
            const length_ = text => { let n = 1; while (step % text.length + n < text.length && text[step % text.length + n] === '-') n++; return n; };
            if (part.bass) {
                const s = symbol(part.bass), low = tracks.bass.low ?? 28;
                const root = near(now.bass, low);
                const third = root + (now.intervals.includes(4) ? 4 : now.intervals.includes(3) ? 3 : 5);
                const to = step + 1 < length ? null : next;
                let ahead = 1;
                while (step + ahead < length && at(step + ahead) === now) ahead++;
                const target = near((step + ahead < length ? at(step + ahead) : to ?? next).bass, low);
                const note = { 1: root, 3: third, 5: root + (now.intervals.includes(6) && !now.intervals.includes(7) ? 6 : 7), 7: root + (now.intervals.includes(11) ? 11 : 10), 8: root + 12, b: root - 5, '>': target > root ? target - 1 : target + 1 }[s];
                if (note !== undefined) add(start + step, 'bass', { note, hold: length_(part.bass), level: within % 4 === 0 ? 1 : .84 });
            }
            for (const [track, pattern] of Object.entries(part.arps ?? {})) {
                const s = symbol(pattern);
                if (s >= '0' && s <= '9') {
                    const i = Number(s), size = voiced.length;
                    add(start + step, track, { note: voiced[i % size] + 12 * Math.floor(i / size) + (tracks[track].shift ?? 0), hold: length_(pattern), level: within % 4 === 0 ? 1 : .8 });
                }
            }
            for (const [track, pattern] of Object.entries(part.stabs ?? {})) {
                const strength = STRENGTH[symbol(pattern)];
                if (strength) for (const note of voiced) add(start + step, track, { note: note + (tracks[track].shift ?? 0), hold: length_(pattern), level: strength });
            }
            for (const [track, pattern] of Object.entries(part.roots ?? {})) {
                const strength = STRENGTH[symbol(pattern)];
                if (strength) add(start + step, track, { note: near(now.bass, tracks[track].low ?? 36), hold: length_(pattern), level: strength });
            }
            if (part.timpani) {
                const strength = STRENGTH[symbol(part.timpani)];
                if (strength) add(start + step, 'timpani', { note: near(now.bass, 38), hold: 4, level: strength });
            }
            const kit = last && part.fill ? { ...part.drums, ...part.fill } : part.drums;
            for (const [drum, pattern] of Object.entries(kit ?? {})) {
                const strength = STRENGTH[symbol(pattern)];
                if (strength) add(start + step, 'drums', { drum, hold: 1, level: strength });
            }
            if (step === 0 && part.crash !== false && turn > 0) add(start, 'drums', { drum: 'crash', hold: 1, level: .5 });
            for (const [drum, pattern] of Object.entries(song.heat?.drums ?? {})) {
                const strength = STRENGTH[symbol(pattern)];
                if (strength) add(start + step, 'drums', { drum, hold: 1, level: strength, layer: 'heat' });
            }
            if (song.heat?.arp) {
                const s = symbol(song.heat.arp);
                if (s >= '0' && s <= '9') add(start + step, 'heat', { note: voiced[Number(s) % voiced.length] + 12 * Math.floor(Number(s) / voiced.length), hold: 1, level: .8, layer: 'heat' });
            }
            // The danger of an empty shield: a heartbeat on the root and a trembling half tone over the fifth.
            if (song.danger !== false) {
                if (within % (bar / 2) === 0 || within % (bar / 2) === 2) add(start + step, 'timpani', { note: near(now.bass, 36), hold: 2, level: within % (bar / 2) ? .6 : 1, layer: 'danger' });
                if (step % 2 === 0) add(start + step, 'tremble', { note: near((now.root + (within < bar / 2 ? 7 : 8)) % 12, 74), hold: 1, level: step % 4 ? .7 : 1, layer: 'danger' });
            }
        }
        start += length;
    }
    for (let i = 0; i < start; i++) steps[i] ??= [];
    return { tempo: song.tempo, bar, swing: song.swing ?? 0, once: !!song.once, length: start, tracks: { ...EXTRA, ...tracks }, steps };
}

const EXTRA = {
    drums: { gain: .5, pan: 0, room: .1 },
    timpani: { inst: 'timpani', gain: .5, pan: .1, room: .35 },
    tremble: { inst: 'strings', gain: .16, pan: -.2, room: .3, attack: .01 },
    heat: { inst: 'pluck', gain: .2, pan: .35, room: .2 }
};

/**
 * The music of the films: a line is a bar with bass and upper voices, eight eighths of melody and an energy from 0 (alone) to 3 (everybody).
 * `air`: strings, choir or horns under it.
 */
export function film({ tempo, measures, air = 'strings', solo = 'flute' }) {
    const steps = [];
    const add = (at, track, event) => { (steps[at] ??= []).push({ track, layer: null, ...event }); };
    measures.forEach(({ notes, tune, energy }, index) => {
        const start = index * 16, [bass, ...upper] = notes;
        add(start, 'bass', { note: bass, hold: 15, level: .8 + energy * .07 });
        for (const note of upper) {
            add(start, 'air', { note, hold: 16, level: .55 + energy * .15 });
            if (energy >= 2) add(start, 'horns', { note: note - 12, hold: 15, level: .4 + energy * .15 });
        }
        if (energy) for (let i = 0; i < 8; i++) if (energy >= 2 || i % 2) {
            const note = notes[[1, 2, 3, 2, 1, 3, 2, 3][i]];
            add(start + i * 2, 'harp', { note: note + 12, hold: 2, level: .55 + energy * .13 });
        }
        if (energy >= 2) for (const i of energy === 3 ? [0, 6, 8, 14] : [0, 8]) add(start + i, 'timpani', { note: near(bass % 12, 38), hold: 4, level: i % 8 ? .5 : .85 });
        for (let i = 0; i < 8; i++) if (typeof tune[i] === 'number') {
            let hold = 1;
            while (tune[i + hold] === '-') hold++;
            add(start + i * 2, 'solo', { note: tune[i], hold: hold * 2, level: .8 + energy * .06 });
            if (energy >= 2) add(start + i * 2, 'brass', { note: tune[i] - (energy === 3 ? 0 : 12), hold: hold * 2, level: .5 + energy * .1 });
        }
    });
    const length = measures.length * 16;
    for (let i = 0; i < length; i++) steps[i] ??= [];
    return {
        tempo, bar: 16, swing: 0, once: false, length, steps, tracks: {
            ...EXTRA,
            bass: { inst: 'horns', gain: .3, pan: 0, room: .25, attack: .12 }, air: { inst: air, gain: .2, pan: -.15, room: .5, attack: .3 },
            horns: { inst: 'horns', gain: .15, pan: .3, room: .4, attack: .12 }, harp: { inst: 'harp', gain: .26, pan: -.4, room: .45 },
            solo: { inst: solo, gain: .34, pan: .08, room: .5, echo: .2, attack: .04 }, brass: { inst: 'brass', gain: .17, pan: .2, room: .4 }
        }
    };
}
