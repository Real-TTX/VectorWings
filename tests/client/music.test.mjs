import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DRUMS, INSTRUMENTS, RATE, hz, renderDrum, renderZone, zoneOf } from '../../src/client/audio/instruments.js';
import { chord, compile, melody, pitch } from '../../src/client/audio/score.js';
import { FILMS, SONGS } from '../../src/client/audio/songs.js';
import { EFFECTS, renderEffect } from '../../src/client/audio/effects.js';
import { LEVELS } from '../../src/client/level.js';

/** How far a sample is off its note in cents (autocorrelation). */
function detuned(data, frequency) {
    const from = Math.round(.7 * RATE), n = 8000, period = RATE / frequency;
    const like = lag => { let sum = 0; for (let i = 0; i < n; i++) sum += data[from + i] * data[from + i + lag]; return sum; };
    let best = Math.round(period), most = -Infinity;
    for (let lag = Math.floor(period * .95); lag <= Math.ceil(period * 1.05); lag++) if (like(lag) > most) { most = like(lag); best = lag; }
    const a = like(best - 1), b = like(best), c = like(best + 1);
    return 1200 * Math.log2(RATE / (best + .5 * (a - c) / (a - 2 * b + c)) / frequency);
}

test('every instrument plays in tune, finite and without a click at its loop', () => {
    for (const [name, instrument] of Object.entries(INSTRUMENTS)) for (const note of [instrument.zones[0], instrument.zones[Math.floor(instrument.zones.length / 2)]]) {
        const { data, loop } = renderZone(name, note);
        assert.ok(data.every(Number.isFinite), name);
        assert.ok(Math.abs(detuned(data, hz(note))) < 14, `${name} ${note}: ${detuned(data, hz(note)).toFixed(1)} cents`);
        if (loop) assert.ok(Math.abs(data[Math.round(loop[1] * RATE) - 1] - data[Math.round(loop[0] * RATE) - 1]) < .02, name + ' seam');
    }
    for (const name of Object.keys(DRUMS)) assert.ok(renderDrum(name).every(Number.isFinite), name);
});

test('chords, notes and tunes are read as written', () => {
    assert.equal(pitch('A4'), 69);
    assert.equal(pitch('Bb3'), 58);
    assert.deepEqual(chord('F#m7').tones, [6, 9, 1, 4]);
    assert.equal(chord('G/B').bass, 11);
    assert.throws(() => chord('Hm'));
    assert.deepEqual(melody('D5/4 r/4 E5/8', 16).notes, [{ at: 0, note: 74, hold: 4 }, { at: 8, note: 76, hold: 8 }]);
    assert.throws(() => melody('D5/4 E5/8', 16), /12 of 16/);
});

test('every world and every arena has music of its own, long enough not to nag', () => {
    const tunes = new Map();
    for (const key of [...LEVELS.missions.map(m => m.key), 'battle', 'timed', 'machine', 'beast', 'conductor', 'menu', 'chart']) {
        const song = compile(SONGS[key]);
        assert.ok(song.length * 15 / song.tempo > 32, key + ' is too short');
        // the tune as steps up and down: no two pieces share one, also not in another key
        for (const [name, part] of Object.entries(SONGS[key].parts)) for (const text of Object.values(part.tunes ?? {})) {
            const { notes } = melody(text, SONGS[key].bar ?? 16);
            const shape = notes.slice(0, 9).map((n, i) => i ? n.note - notes[i - 1].note : '').join() + '|' + notes.slice(0, 9).map(n => n.hold).join();
            // the title quotes the flight over Kaskade, that is where the story starts
            if (key === 'menu') continue;
            assert.ok((tunes.get(shape) ?? key) === key, `${key} ${name} sounds like ${tunes.get(shape)}`);
            tunes.set(shape, key);
        }
    }
});

test('the notes stay where the instruments reach, the bass low, and no step is overcrowded', () => {
    for (const [key, song] of [...Object.entries(SONGS).map(([k, s]) => [k, compile(s)]), ...Object.entries(FILMS)]) {
        for (const step of song.steps) {
            assert.ok(step.length <= 26, key);
            for (const { track, note, drum, hold, layer } of step) {
                assert.ok(song.tracks[track], `${key}: no track ${track}`);
                assert.ok(hold > 0);
                assert.ok([null, 'heat', 'danger'].includes(layer));
                if (drum) { assert.ok(DRUMS[drum], drum); continue; }
                const { inst } = song.tracks[track];
                assert.ok(Math.abs(note - zoneOf(inst, note)) <= 9, `${key}/${track}: ${note} is out of reach of ${inst}`);
                if (track === 'bass') assert.ok(note < 62, `${key}: bass ${note}`);
            }
        }
        assert.ok(song.steps.some(step => step.length));
    }
});

test('the danger of an empty shield can be heard in every flight, but not in the menus', () => {
    const layers = key => new Set(compile(SONGS[key]).steps.flat().map(n => n.layer));
    for (const { key } of LEVELS.missions) assert.ok(layers(key).has('danger') && layers(key).has('heat'), key);
    for (const key of ['menu', 'chart', 'clear', 'failed', 'warning']) assert.ok(!layers(key).has('danger'), key);
});

test('every effect is a finite sound within the limits', () => {
    for (const name of Object.keys(EFFECTS)) {
        const pcm = renderEffect(name);
        const peak = pcm.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
        assert.ok(peak > .01 && peak <= 1, `${name} ${peak}`);
    }
});
