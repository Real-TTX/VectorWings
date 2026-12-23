import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VectorWingsPageLocal, unlocked, cleanPilot, record } from '../../src/client/net/local.js';
import { LEVELS } from '../../src/client/level.js';

async function start(saved = null) {
    const emitted = [];
    const stored = [];
    const local = new VectorWingsPageLocal();
    await local.start({
        game: 'vectorwings', playerName: 'Gast',
        data: { load: async () => structuredClone(saved), save: async value => { stored.push(structuredClone(value)); } },
        emit: (name, ...args) => emitted.push([name, ...args]),
        log: () => {},
    });
    return { local, emitted, stored };
}

test('unlocks like Levels.Unlocked and cleans the pilot file like PilotProfile.Clean', () => {
    assert.deepEqual(unlocked([]), [0]);
    assert.deepEqual(unlocked([0, 1]), [0, 1, 2]);
    assert.deepEqual(unlocked([0, 2], [5, 99]), [0, 1, 2, 5]);
    assert.deepEqual(unlocked(LEVELS.missions.map(m => m.id)), LEVELS.missions.map(m => m.id));
    assert.deepEqual(cleanPilot('  Fuchs\u0007 ', 'pip', 2, 'Gast'), { callsign: 'Fuchs', avatar: 'pip', ship: 2 });
    assert.deepEqual(cleanPilot('', 'nobody', 9, 'Gast'), { callsign: 'Gast', avatar: 'mira', ship: 2 });
    assert.equal(cleanPilot('x'.repeat(30), 'bo', 0, '').callsign.length, 20);
});

test('the profile and the progress answer with the shapes of the C# offline game', async () => {
    const { local, stored } = await start({ matches: 2, cleared: [0], bestScore: 900, best: [[0, 900]], medals: [], pilot: null });
    const progress = (await local.request('GET', '/progress')).body;
    assert.deepEqual(progress.unlocked, [0, 1]);
    assert.deepEqual(progress.best, { 0: 900 });
    assert.equal(progress.missions, 1);
    const saved = await local.request('PUT', '/profile', { callsign: 'Nova', avatar: 'sola', ship: 1 });
    assert.deepEqual(saved.body.pilot, { callsign: 'Nova', avatar: 'sola', ship: 1 });
    assert.deepEqual(stored.at(-1).pilot, { callsign: 'Nova', avatar: 'sola', ship: 1 });
    assert.equal((await local.request('GET', '/nothing')).status, 404);
});

test('a campaign flight: lobby, start, frames, and the win cleared, scored and saved', async () => {
    const { local, emitted, stored } = await start();
    assert.throws(() => local.invoke('Create', ['Campaign', 3, true, 0, 'mira', 'Nova']), /gesperrt/);
    assert.throws(() => local.invoke('Join', ['ABCD']), /keine anderen Partien/);
    const lobby = local.invoke('Create', ['Campaign', 0, true, 1, 'pip', 'Nova']);
    assert.equal(lobby.slot, 0);
    assert.equal(lobby.frame.state, 'Lobby');
    assert.equal(lobby.frame.code, 'LOKAL');
    assert.deepEqual(lobby.frame.pilots.map(p => [p.name, p.avatar, p.ship]), [['Nova', 'pip', 1]]);
    assert.equal(local.invoke('Ship', [2]).frame.pilots[0].ship, 2);

    const playing = local.invoke('Start', []);
    try {
        assert.equal(playing.frame.state, 'Playing');
        assert.equal(playing.frame.code, 'LOKAL');
        assert.equal(playing.frame.pilots.length, 4);
        assert.equal(playing.frame.pilots[0].name, 'Nova');
        assert.ok(playing.frame.pilots.slice(1).every(p => p.bot));
        local.room.pilots[0].hits = LEVELS.missions[0].medal;
        local.room.finish(true);
    } finally {
        local.dispose();
    }
    const [name, seat] = emitted.at(-1);
    assert.equal(name, 'Frame');
    assert.equal(seat.frame.state, 'Finished');
    assert.equal(local.room, null);
    await new Promise(resolve => setImmediate(resolve));
    const progress = (await local.request('GET', '/progress')).body;
    assert.deepEqual(progress.cleared, [0]);
    assert.deepEqual(progress.unlocked, [0, 1]);
    assert.deepEqual(progress.medals, [0]);
    assert.equal(progress.matches, 1);
    assert.deepEqual(stored.at(-1).cleared, [0]);
});

test('the pause menu stops the flight, like the C# offline game', async t => {
    t.mock.timers.enable({ apis: ['setInterval'] });
    const { local, emitted } = await start();
    const fly = () => {
        local.invoke('Create', ['Campaign', 0, true, 0, 'mira', 'Nova']);
        local.invoke('Start', []);
    };
    const frames = milliseconds => {
        const before = emitted.length;
        t.mock.timers.tick(milliseconds);
        return emitted.length - before;
    };
    fly();
    assert.equal(frames(500), 10);
    const { time } = local.room;
    assert.equal(local.invoke('Pause', [true]), null);
    assert.equal(frames(60000), 0);
    assert.equal(local.room.time, time);
    local.invoke('Pause', [false]);
    assert.equal(frames(500), 10);
    // one clock, however often the menu closes
    local.invoke('Pause', [false]);
    assert.equal(frames(500), 10);

    // a flight that was left stays silent, and the next one does not begin behind the pause menu of the last one
    local.invoke('Pause', [true]);
    const left = local.room;
    local.invoke('Leave', []);
    left.pause(false);
    assert.equal(frames(500), 0);
    fly();
    assert.equal(frames(500), 10);
    local.dispose();
});

test('arena results count matches and the best score, never campaign chapters', () => {
    const progress = { matches: 0, cleared: [], bestScore: 10, best: [], medals: [], pilot: null };
    const next = record(progress, { mode: 'Battle', mission: -1, success: true, pilots: [{ score: 50, hits: 99 }] });
    assert.deepEqual(next, { matches: 1, cleared: [], bestScore: 50, best: [], medals: [], pilot: null });
});
