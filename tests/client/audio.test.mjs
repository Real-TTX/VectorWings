import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = { getItem: () => null, setItem() {} };
const { Audio } = await import('../../src/client/audio.js');

/** An AudioContext as iOS has it: 'interrupted' after a phone call or in the background, and resume() may refuse. */
function context(state, resume = async () => {}) {
    const it = { state, resumed: 0, suspended: 0 };
    it.resume = () => { it.resumed++; return resume(); };
    it.suspend = async () => { it.suspended++; };
    return it;
}

const settled = () => new Promise(resolve => setImmediate(resolve));

test('a touch brings the sound back, also after iOS interrupted it', () => {
    for (const [state, times] of [['running', 0], ['suspended', 1], ['interrupted', 1]]) {
        const audio = new Audio();
        audio.context = context(state);
        audio.unlock();
        assert.equal(audio.context.resumed, times, state);
    }
});

test('while a call lasts iOS refuses, and the next touch tries again', async () => {
    const audio = new Audio();
    audio.context = context('interrupted', async () => { throw new Error('Failed to start the audio device'); });
    audio.unlock();
    audio.unlock();
    await settled();
    assert.equal(audio.context.resumed, 2);
});

test('a paused film holds the sound, also when iOS interrupted it meanwhile', () => {
    const audio = new Audio();
    // before the first touch there is no sound, and a film does not start it
    audio.pause(true);
    audio.pause(false);
    assert.equal(audio.context, null);
    audio.context = context('running');
    audio.pause(true);
    assert.equal(audio.context.suspended, 1);
    audio.context.state = 'interrupted';
    audio.pause(false);
    assert.equal(audio.context.resumed, 1);
});
