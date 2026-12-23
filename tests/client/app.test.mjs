import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ONLY_ONLINE, OUTDATED, ROOMS, plain } from '../../src/client/words.js';

// main.js needs a browser with WebGL. The methods of its class App run here one by one, as they stand in the file, on an object that has the rest.
const lines = readFileSync(new URL('../../src/client/main.js', import.meta.url), 'utf8').split(/\r?\n/);

function method(name) {
    const from = lines.findIndex(line => new RegExp(`^ {4}(async |get )?${name}\\(`).test(line));
    assert.ok(from >= 0, `App has no ${name}() any more`);
    const to = lines[from].endsWith(' }') ? from : lines.indexOf('    }', from);
    return lines.slice(from, to + 1).join('\n');
}

const elements = new Map();
const element = id => elements.get(id) ?? elements.set(id, { dataset: {}, attributes: {}, setAttribute(name, value) { this.attributes[name] = value; }, classList: { contains: () => false } }).get(id);

/** An app with the named methods of App and `parts` for everything they use. */
function app(names, parts) {
    const scope = { $: element, ROOMS, OUTDATED, ONLY_ONLINE, WORKING: 'Moment …', NETWORK: {}, plain, host: { isApp: true }, start: async () => {}, isUpdateError: () => false, avatarOf: () => 'mira', console: { error() {} } };
    const App = new Function(...Object.keys(scope), `return class { ${names.map(method).join('\n')} };`)(...Object.values(scope));
    return Object.assign(new App(), parts);
}

const settled = () => new Promise(resolve => setImmediate(resolve));
/** An answer of MatGame that comes when the test says so. */
const answer = () => { const it = {}; it.promise = new Promise((resolve, reject) => Object.assign(it, { resolve, reject })); return it; };

test('whoever has left the match in a gap of the connection stays out, however late MatGame answers', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const seat = { slot: 0, frame: { code: 'ABC' } };
    for (const [left, ends, seats, leaves, said] of [
        [true, 'resolve', [], 0, []],
        [true, 'reject', [], 0, []],
        [false, 'resolve', [seat], 0, []],
        [false, 'reject', [], 1, ['Die Partie ist bereits beendet.']],
    ]) {
        const join = answer(), asked = [], seen = { seats: [], leaves: 0, said: [] };
        const transport = { invoke: (...call) => { asked.push(call.slice(0, 2)); return join.promise; } };
        const it = app(['reconnect', 'join'], {
            transport, ship: 0, state: { code: 'ABC', state: 'Playing' }, audio: { unlock() {} }, pilot: () => ({ callsign: 'Nova' }), ready: async () => transport,
            setConnection() {}, showSeat: s => seen.seats.push(s), leave: async () => { seen.leaves++; }, notice: text => seen.said.push(text),
        });
        const back = it.reconnect(transport);
        t.mock.timers.tick(500);
        await settled();
        assert.deepEqual(asked, [['Join', 'ABC']]);
        if (left) it.state = null;
        join[ends](ends === 'resolve' ? seat : new Error('Diese Partie gibt es nicht mehr.'));
        await back;
        assert.deepEqual([seen.seats, seen.leaves, seen.said], [seats, leaves, said], `${left ? 'left' : 'still in it'}, ${ends}`);
    }
});

/** MULTIPLAYER with one open game at MatGame. `asked`: how often the list was asked for. */
function multiplayer(over = {}) {
    const it = app(['task', 'attempt', 'loadRooms', 'settleRooms'], {
        asked: 0, screen: 'multi', rooms: [], roomsLine: '', busy: false, booting: null, transport: { mode: 'online' },
        pilotScreen: { working: false, signIn: { waiting: false } }, line: { slow: () => () => {} }, notice() {}, ready: async () => it.transport,
        async refresh() { this.asked++; this.showRooms(['ABC']); },
        showRooms(rooms, line = rooms.length ? '' : ROOMS.none) { this.rooms = rooms; this.roomsLine = line; },
        ...over,
    });
    return it;
}

test('MULTIPLAYER opened while something else is under way asks for the games afterwards, and reports no failure', async () => {
    // KONTO still makes the account
    const making = answer(), it = multiplayer(), first = it.task(() => making.promise);
    void it.loadRooms();
    await settled();
    assert.deepEqual([it.roomsLine, it.asked], [ROOMS.loading, 0]);
    making.resolve();
    await first;
    await settled();
    assert.deepEqual([it.rooms, it.roomsLine, it.asked], [['ABC'], '', 1]);

    // the start still hands the pilot file on
    const starting = multiplayer({ booting: Promise.resolve() });
    await starting.loadRooms();
    assert.deepEqual([starting.roomsLine, starting.asked], [ROOMS.loading, 0]);
    starting.booting = null;
    starting.settleRooms();
    await settled();
    assert.deepEqual([starting.rooms, starting.asked], [['ABC'], 1]);
});

test('a list that did not come says so once, and nobody is sent anywhere after he has left it', async () => {
    const failing = multiplayer({ async refresh() { this.asked++; throw new Error('Der Server antwortet nicht.'); } });
    await failing.loadRooms();
    await settled();
    assert.deepEqual([failing.roomsLine, failing.asked], [ROOMS.failed, 1]);

    const making = answer(), gone = multiplayer(), first = gone.task(() => making.promise);
    void gone.loadRooms();
    gone.screen = 'main';
    making.resolve();
    await first;
    await settled();
    assert.deepEqual([gone.roomsLine, gone.asked], [ROOMS.failed, 0]);
});

test('without MULTIPLAYER the button names the reason: no connection, or an app that is too old', () => {
    const it = app(['setConnection', 'showMulti', 'whyAlone'], {
        connection: 'connecting', transport: { mode: 'offline' }, screen: 'main', pilotScreen: { show() {} }, sayLost() {}, notice() {}, flightMenu: { focus() {} },
    });
    it.setConnection('offline');
    assert.deepEqual([element('menu-multi').dataset.info, element('menu-multi').attributes['aria-disabled']], [ONLY_ONLINE, 'true']);
    // the app has looked again, and now MatGame wants a newer one
    it.setConnection('outdated');
    assert.deepEqual([element('menu-multi').dataset.info, it.whyAlone], [OUTDATED, OUTDATED]);
});
