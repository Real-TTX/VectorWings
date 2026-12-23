import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jaw, phrase, speak, SPEAKERS, VOICE_RATE } from '../../src/client/audio/voice.js';
import { AVATARS } from '../../src/client/hud.js';

test('everybody who can be chosen as an avatar has a voice of his own', () => {
    for (const key of [...AVATARS, 'echo', 'nico']) assert.ok(SPEAKERS[key], key);
    assert.equal(new Set(AVATARS.map(key => SPEAKERS[key].pitch)).size, AVATARS.length);
});

test('a line keeps its syllables, one after the other', () => {
    const { syllables, duration } = phrase('mira', 'Alle Mann: Abstand vom Sand!');
    assert.equal(syllables.length, 7);
    assert.deepEqual(syllables.map(s => s.from).join(''), 'aeaaaoa');
    for (let i = 1; i < syllables.length; i++) assert.ok(syllables[i].at >= syllables[i - 1].at + syllables[i - 1].length - 1e-9);
    assert.ok(duration > .7 && duration < 1.8, String(duration));
    // the same line always sounds the same
    assert.deepEqual(phrase('mira', 'Alle Mann: Abstand vom Sand!').syllables, syllables);
});

test('questions rise at the end, warnings start high, and a line fits into the shot of a film', () => {
    const [ask, warn] = ['Wer war das da?', 'Weg da, los da!'].map(text => phrase('sola', text).syllables.map(s => s.pitch));
    assert.ok(ask.at(-1) > ask[0]);
    assert.ok(warn[0] > warn.at(-1));
    assert.ok(phrase('pip', 'Hilfe!', { mood: 'alarm' }).syllables[0].pitch > phrase('pip', 'Hilfe!').syllables[0].pitch);
    const natural = phrase('brakk', 'Das ist die alte Bahnbrücke.').duration;
    assert.ok(Math.abs(phrase('brakk', 'Das ist die alte Bahnbrücke.', { seconds: natural * 1.3 }).duration - natural * 1.3) < .01);
});

test('all voices are equally loud, finite, and quiet at both ends', () => {
    const loudness = Object.keys(SPEAKERS).map(speaker => {
        const { pcm, duration } = speak(speaker, 'Geschütze am Ufer! Ich nehme links, ihr rechts.');
        assert.ok(pcm.every(Number.isFinite));
        assert.equal(pcm.length, Math.ceil(duration * VOICE_RATE));
        assert.ok(Math.abs(pcm[0]) < .02 && Math.abs(pcm.at(-1)) < .02);
        const loud = pcm.filter(v => Math.abs(v) > .02);
        return Math.sqrt(loud.reduce((sum, v) => sum + v * v, 0) / loud.length);
    });
    assert.ok(Math.max(...loudness) / Math.min(...loudness) < 1.5, loudness.map(v => v.toFixed(3)).join(' '));
});

test('a line without a vowel and an empty one do not break the radio', () => {
    for (const text of ['', '…', 'Hm!']) {
        const { pcm, syllables } = speak('bo', text);
        assert.ok(pcm.every(Number.isFinite));
        assert.equal(jaw(syllables, .1), 0);
    }
});
