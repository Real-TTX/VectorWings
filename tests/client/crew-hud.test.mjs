import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { expression, health } from '../../src/client/crew-hud.js';
import { jaw, phrase } from '../../src/client/audio/voice.js';
import { AVATARS, nameOf } from '../../src/client/hud.js';

test('shield warnings use each pilot’s maximum and clear stale HP while down', () => {
    const pilot = { alive: true, shield: 65, max: 130, cores: null };
    assert.deepEqual(health(pilot), { value: 65, max: 130, fraction: .5, state: 'hurt' });
    for (const [shield, state] of [[30, 'critical'], [31, 'hurt'], [55, 'hurt'], [56, 'ready']]) {
        assert.equal(health({ alive: true, max: 100, shield }).state, state);
    }
    assert.equal(health({ ...pilot, shield: -5 }).value, 0);
    assert.equal(health({ ...pilot, shield: 200 }).value, 130);
    assert.equal(health({ ...pilot, max: 0, shield: 0 }).fraction, 0);
    for (const out of [false, true]) {
        assert.deepEqual(health({ ...pilot, alive: false, out }),
            { value: 0, max: 130, fraction: 0, state: out ? 'out' : 'repair' });
    }
});

test('Battle uses cores even at zero and reserves capacity for two stolen cores', () => {
    const pilot = { alive: true, shield: 100, max: 100, cores: 3 };
    assert.deepEqual(health(pilot), { value: 3, max: 5, fraction: .6, state: 'ready' });
    assert.equal(health({ ...pilot, cores: 1 }).state, 'critical');
    assert.equal(health({ ...pilot, cores: 0 }).value, 0);
    assert.equal(health({ ...pilot, cores: 5 }).fraction, 1);
    assert.equal(health({ ...pilot, cores: 6 }).value, 5);
    assert.deepEqual(health({ ...pilot, alive: false, out: true }),
        { value: 0, max: 5, fraction: 0, state: 'out' });
});

test('portraits prioritize downtime and impacts over speech, then recover to flight poses', () => {
    const pose = (age, change, talk = -1, down = false) =>
        expression(0, 0, age, change, down, true, talk, 0, 0, 1);
    assert.equal(pose(.1, -8, 3, true), 11);
    assert.equal(pose(.1, -8, 3), 17);
    assert.equal(pose(.53, -8, 3), 21);
    assert.equal(pose(.43, 30), 35);
    const critical = pose(.9, 30);
    assert.ok(critical >= 24 && critical <= 29);
    const flying = (bank, pitch, thrust) => expression(0, 0, Infinity, 0, false, false, -1, bank, pitch, thrust);
    assert.ok(flying(1, 0, 0) < flying(-1, 0, 0));
    assert.equal(flying(0, 1, 0), 42);
    assert.equal(flying(0, -1, 0), 47);
    assert.ok(flying(0, 0, 1) >= 36 && flying(0, 0, 1) <= 41);
});

test('idle blinks are staggered and a radio transmission drives six speaking frames', () => {
    const times = Array.from({ length: 360 }, (_, i) => i / 60);
    const blinks = [0, 1, 2, 3].map(slot => times.findIndex(t =>
        expression(t, slot, Infinity, 0, false, false, -1, 0, 0, 0) === 11));
    assert.ok(blinks.every(i => i !== -1));
    assert.equal(new Set(blinks).size, 4);
    const { syllables } = phrase('mira', 'Alle Mann: Abstand vom Sand! Das ist keine Übung, haltet euch am Leuchtring!');
    assert.equal(jaw(syllables, -.01), 0);
    const poses = times.slice(0, 180).map(t =>
        expression(t, 0, Infinity, 0, false, false, Math.round(5 * jaw(syllables, t)), 0, 0, 0));
    assert.deepEqual(new Set(poses), new Set([18, 19, 20, 21, 22, 23]));
});

test('each selectable avatar has a distinct transparent WebP atlas of 8 × 6 square poses', () => {
    const hashes = new Set();
    for (const key of AVATARS) {
        const image = readFileSync(new URL(`../../src/VectorWings.Module/wwwroot/img/crew/${key}-hud.webp`, import.meta.url));
        assert.equal(image.toString('ascii', 0, 4), 'RIFF', key);
        assert.equal(image.readUInt32LE(4) + 8, image.length, key);
        assert.equal(image.toString('ascii', 8, 16), 'WEBPVP8X', key);
        assert.ok(image[20] & 0x10, key);
        assert.equal(image.readUIntLE(24, 3) + 1, 8 * 128, key);
        assert.equal(image.readUIntLE(27, 3) + 1, 6 * 128, key);
        hashes.add(createHash('sha256').update(image).digest('hex'));
    }
    assert.equal(hashes.size, 8);
});

test('a pilot without a callsign goes by the name of the one on his portrait, everywhere the same', () => {
    assert.equal(nameOf({ callsign: 'Falke', avatar: 'sola' }), 'Falke');
    // the menus have a pilot file, a frame of the room has a name
    for (const pilot of [{ callsign: 'Pilot', avatar: 'sola' }, { name: 'Pilot', avatar: 'sola' }, { callsign: ' ', avatar: 'sola' }, { avatar: 'sola' }])
        assert.equal(nameOf(pilot), 'Sola');
    // without an avatar his place in the squadron decides, as for the portrait
    assert.equal(nameOf({ name: 'Pilot' }, 1), 'Brakk');
    assert.equal(nameOf({ name: 'Pilot', slot: 3 }), 'Pip');
    assert.equal(nameOf(null), 'Mira');
});
