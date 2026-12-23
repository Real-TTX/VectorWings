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

/** What the sound uses of Web Audio, without any sound. */
function silent() {
    const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
    const node = more => () => ({ gain: param(), pan: param(), frequency: param(), playbackRate: param(), delayTime: param(), threshold: param(), knee: param(), ratio: param(),
        attack: param(), release: param(), connect(to) { return to; }, disconnect() {}, start() { ctx.started++; }, stop() { ctx.stopped++; }, ...more });
    const ctx = { currentTime: 0, sampleRate: 24000, state: 'running', destination: {}, started: 0, stopped: 0 };
    for (const name of ['Gain', 'DynamicsCompressor', 'Convolver', 'Delay', 'BiquadFilter', 'StereoPanner', 'BufferSource', 'Oscillator']) ctx['create' + name] = node();
    ctx.createBuffer = (channels, length) => ({ getChannelData: () => new Float32Array(length), copyToChannel() {} });
    return ctx;
}

test('worlds and bosses bring their own music, and it starts with the first touch', () => {
    const audio = new Audio();
    audio.music('stage', 'frost');
    assert.equal(audio.pending, 'frost');
    audio.connect(silent());
    const heard = [];
    audio.player.play = name => heard.push(name);
    for (const key of ['river', 'caldera']) { audio.music('stage', key); audio.music('boss', key); }
    audio.music('boss', 'desert');
    audio.music('menu');
    assert.deepEqual(heard, ['river', 'machine', 'caldera', 'conductor', 'beast', 'menu']);
});

test('one voice at a time: a new line stops the old one, and without sound the face still moves', () => {
    const audio = new Audio();
    assert.ok(audio.speak('pip', 'Hallo da draußen!').syllables.length >= 5);
    audio.connect(silent());
    audio.speak('pip', 'Hallo da draußen!');
    const first = audio.voice;
    audio.speak('brakk', 'Ruhe im Funk!');
    assert.notEqual(audio.voice, first);
    assert.equal(audio.context.stopped, 1);
    audio.hush();
    assert.equal(audio.voice, null);
});

test('the player keeps the beat, and a layer is silent until the flight needs it', () => {
    const audio = new Audio();
    audio.connect(silent());
    const { player } = audio, ctx = audio.context;
    player.play('river');
    clearInterval(player.timer);
    for (let i = 0; player.deck.missing.length && i < 200; i++) player.tick();
    const notes = mood => { player.mood(mood); player.deck.step = 0; player.deck.next = ctx.currentTime; const before = ctx.started; player.schedule(ctx.currentTime + 6); return ctx.started - before; };
    const calm = notes({ heat: 0, danger: 0 });
    assert.ok(calm > 60);
    assert.ok(notes({ heat: 1, danger: 0 }) > calm && notes({ heat: 0, danger: 1 }) > calm);
    player.stop();
});
