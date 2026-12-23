import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chatter, CHATTERERS, KINDS, Watcher } from '../../src/client/game/chatter.js';

function squadron(...away) {
    const crew = ['brakk', 'sola', 'pip'].map(speaker => ({ speaker, alive: !away.includes(speaker) }));
    const said = [];
    let n = 0;
    const chatter = new Chatter(() => crew, 'Nova', () => (n = (n * 7 + 3) % 97) / 97);
    return { crew, said, chatter, watcher: new Watcher(chatter, line => said.push(line)) };
}

test('every pilot of the crew has something to say about everything, short enough for the radio', () => {
    for (const speaker of CHATTERERS) {
        const chatter = new Chatter(() => [{ speaker, alive: true }], 'Nova', () => 0);
        for (const kind of KINDS) {
            const line = chatter.say(kind, 0, speaker);
            assert.ok(line, `${speaker} ${kind}`);
            assert.ok(line.text.length < 64 && !line.text.includes('{'), line.text);
        }
    }
});

test('nobody repeats himself, nobody talks twice in a row, and nothing is said all the time', () => {
    const { chatter } = squadron();
    const lines = [];
    for (let t = 0; t < 60; t += .5) { const line = chatter.say('hit', t); if (line) lines.push(line); }
    assert.equal(lines.length, 7);
    for (let i = 1; i < lines.length; i++) assert.notEqual(lines[i].speaker, lines[i - 1].speaker);
    assert.equal(new Set(lines.map(l => l.text)).size, lines.length);
});

test('who is shot down is silent but for his own farewell, and the player never talks to himself', () => {
    const { chatter } = squadron('brakk', 'sola');
    for (let t = 0; t < 90; t += 12) assert.equal(chatter.say('hit', t)?.speaker, 'pip');
    assert.equal(chatter.say('wingDown', 0, 'brakk').speaker, 'brakk');
    assert.equal(chatter.say('wingDown', 0, 'mira'), null);
    assert.equal(new Chatter(() => [], 'Nova').say('hit', 0), null);
});

test('a wingman in trouble calls for help and thanks whoever saves him', () => {
    const { watcher, said } = squadron();
    watcher.wing(10, 'sola', 85, 100);
    watcher.wing(11, 'sola', 80, 100);
    assert.equal(said.length, 0);
    watcher.wing(12, 'sola', 45, 100);
    assert.equal(said[0].speaker, 'sola');
    watcher.kill(15);
    assert.deepEqual([said[1].speaker, said[1].mood], ['sola', 'glad']);
    // too late is no rescue
    watcher.wing(40, 'pip', 60, 100);
    watcher.wing(41, 'pip', 40, 100);
    watcher.kill(55);
    assert.equal(said.length, 3);
});

test('three at once are worth a cheer, after a bomb only one', () => {
    const { watcher, said } = squadron();
    watcher.kill(5); watcher.kill(5.1); watcher.kill(5.2);
    assert.equal(said.length, 1);
    const bomb = squadron();
    bomb.watcher.blast(5);
    bomb.watcher.kill(5.2, 4);
    assert.equal(bomb.said.length, 1);
});

test('who does not shoot is woken up, but not while there is nothing to shoot at', () => {
    const { watcher, said } = squadron();
    for (let t = 0; t < 40; t += .25) watcher.watch(t, 0);
    assert.equal(said.length, 0);
    for (let t = 40; t < 60; t += .25) watcher.watch(t, 4);
    assert.equal(said.length, 1);
});

test('at the boss the squadron shows where to aim, and tells once that he is nearly done', () => {
    const { watcher, said } = squadron();
    for (let t = 0; t < 13; t += .25) watcher.boss(t, 1);
    assert.equal(said.length, 1);
    for (let t = 13; t < 30; t += .25) watcher.boss(t, .1 - (t - 13) * .004);
    assert.equal(said.filter(line => line.level === 2).length, 1);
});
