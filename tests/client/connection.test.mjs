import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import * as signalR from '@microsoft/signalr';
import { atMost, forgotten, looksAgain, start, takesPilotAlong, transportFor } from '../../src/client/net/connection.js';

const settled = () => new Promise(resolve => setImmediate(resolve));

function transport(mode, started = async () => {}) {
    const it = { mode, stopped: 0, start: started, stop: async () => { it.stopped++; } };
    return it;
}

function session({ signedIn = true, guests = true, guest } = {}) {
    const it = { signedIn, guests, names: [] };
    it.guest = async name => { it.names.push(name); await guest?.(); it.signedIn = true; };
    return it;
}

const context = (over = {}) => ({ session: session(), entry: { path: '/vectorwings' }, problem: null, ...over });
/** The app with one server. `hub`: how the start of the hub ends. */
const app = (over = {}) => {
    const hub = transport('online', over.hub), local = transport('offline');
    return { hub, local, options: { app: true, guest: 'Nova', online: () => hub, offline: () => local, ...over } };
};

test('the app signs in as a guest by itself and flies online', async () => {
    const { hub, options } = app(), it = session({ signedIn: false });
    let path;
    const link = await transportFor(context({ session: it }), { ...options, online: (who, to) => { path = to; return hub; } });
    assert.deepEqual(link, { session: it, transport: hub });
    assert.deepEqual([it.names, path], [['Nova'], '/vectorwings']);
});

test('the app flies offline without MatGame, without a guest account and without the hub', async () => {
    const cases = {
        'no answer': [context({ entry: null, problem: new Error('Der Server antwortet nicht.') }), {}],
        'no server': [context({ entry: null }), {}],
        'no guest': [context({ session: session({ signedIn: false, guest: async () => { throw new Error('Der Server antwortet nicht.'); } }) }), {}],
        'no hub': [context(), { hub: async () => { throw new Error('Failed to start the connection'); } }],
    };
    for (const [name, [from, over]] of Object.entries(cases)) {
        const { local, options } = app(over);
        assert.deepEqual(await transportFor(from, options), { session: null, transport: local }, name);
    }
});

/** A hub that answers the negotiation with `status`, as the real client reports it. */
const refused = status => () => {
    const httpClient = { send: async () => { throw new signalR.HttpError('{"error":"Deine App ist zu alt."}', status); } };
    return new signalR.HubConnectionBuilder().withUrl('https://games.example.net/hub', { httpClient }).configureLogging(signalR.LogLevel.None).build().start();
};

test('MatGame wants a newer app: it flies offline and knows that only an update helps, also when it looks again', async () => {
    const tooOld = Object.assign(new Error('Bitte die App aktualisieren.'), { update: true });
    const cases = {
        'the server is newer': [context({ entry: null, problem: tooOld }), {}],
        'no guest': [context({ session: session({ signedIn: false, guest: async () => { throw tooOld; } }) }), {}],
        'no hub': [context(), { hub: refused(426) }],
    };
    for (const [name, [from, over]] of Object.entries(cases)) {
        const { local, options } = app(over);
        assert.deepEqual(await transportFor(from, options), { session: null, transport: local, outdated: true }, name);
        assert.deepEqual(await transportFor(from, { ...options, offline: null }), { session: null, transport: null, outdated: true }, name + ', again');
    }
    const { local, options } = app({ hub: refused(503) });
    assert.deepEqual(await transportFor(context(), options), { session: null, transport: local });
});

test('the pilot file of the device goes to a side that knows none, only a new account asks for its own', () => {
    const guest = { isGuest: true }, account = { isGuest: false }, pilot = { callsign: 'Nova' };
    const online = { progress: { pilot: null }, profile: pilot, offline: false, quiet: false, fixed: true, account };
    assert.equal(takesPilotAlong({ ...online, offline: true, account: undefined }), true);
    assert.equal(takesPilotAlong({ ...online, quiet: true }), true);
    assert.equal(takesPilotAlong({ ...online, account: guest }), true);
    assert.equal(takesPilotAlong(online), false);
    // in the browser and the Windows app a guest signs in under a name of his own
    assert.equal(takesPilotAlong({ ...online, fixed: false, account: guest }), false);
    // never over a pilot the other side has, also when it only did not say so
    for (const over of [{ progress: { pilot } }, { progress: null }, { profile: null }]) assert.equal(takesPilotAlong({ ...online, offline: true, ...over }), false);
});

test('guests switched off: the pilot screen asks, the app does not try', async () => {
    const it = session({ signedIn: false, guests: false });
    assert.deepEqual(await transportFor(context({ session: it }), app().options), { session: it, transport: null });
    assert.deepEqual(it.names, []);
});

test('looking again leaves the offline game alone', async () => {
    const { options } = app({ hub: async () => { throw new Error('x'); } });
    assert.equal(await transportFor(context(), { ...options, offline: null }), null);
    assert.equal(await transportFor(context({ entry: null, problem: new Error('x') }), { ...options, offline: null }), null);
});

test('the browser gets the error, and nobody signs in by himself there', async () => {
    const options = { app: false, online: () => transport('online', async () => { throw new Error('kein Hub'); }), offline: () => transport('offline') };
    await assert.rejects(transportFor(context({ entry: null, problem: new Error('Der Server antwortet nicht.') }), options), /antwortet nicht/);
    await assert.rejects(transportFor(context(), options), /kein Hub/);
    const it = session({ signedIn: false });
    assert.deepEqual(await transportFor(context({ session: it }), options), { session: it, transport: null });
    assert.deepEqual(it.names, []);
});

test('an app does not wait for a hub that never answers, and stops it', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        const hub = transport('online', () => new Promise(() => {}));
        const late = assert.rejects(start(hub, true), /antwortet nicht/);
        await settled();
        mock.timers.tick(15000);
        await late;
        assert.equal(hub.stopped, 1);
        // the browser has no other game to offer, it waits
        let ended = false;
        void start(transport('online', () => new Promise(() => {})), false).finally(() => { ended = true; });
        mock.timers.tick(60000);
        await settled();
        assert.equal(ended, false);
    } finally { mock.timers.reset(); }
});

test('whoever leaves a game does not wait for a network that has gone quiet, and an error holds nobody back', async () => {
    mock.timers.enable({ apis: ['setTimeout'] });
    try {
        let left = false;
        const quiet = atMost(3000, () => new Promise(() => {})).then(() => { left = true; });
        await settled();
        mock.timers.tick(2999);
        await settled();
        assert.equal(left, false);
        mock.timers.tick(1);
        await quiet;
        // no timer needed: it is over as soon as the answer is there
        await atMost(3000, async () => 'Leave');
        await atMost(3000, async () => { throw new Error('Diese Partie gibt es nicht.'); });
        await atMost(3000, () => { throw new Error('Keine Verbindung.'); });
        await atMost(3000, () => undefined);
    } finally { mock.timers.reset(); }
});

test('MatGame has forgotten the device: an account flew here, and nobody signed out', () => {
    const guest = { isGuest: true }, account = { isGuest: false };
    assert.equal(forgotten({ fixed: true, last: 'account', account: guest }), true);
    assert.equal(forgotten({ fixed: true, last: 'account', account }), false);
    // a forgotten guest had nothing he could sign in with again, and nobody knows him on the first start
    for (const last of ['guest', null]) assert.equal(forgotten({ fixed: true, last, account: guest }), false);
    // offline there is no account at all, and elsewhere the pilot signs in as a guest himself
    assert.equal(forgotten({ fixed: true, last: 'account', account: undefined }), false);
    assert.equal(forgotten({ fixed: false, last: 'account', account: guest }), false);
});

test('the app looks for MatGame again when nothing gets lost by it', () => {
    const offline = { fixed: true, connecting: false, playing: false, screen: 'main', transport: { mode: 'offline' } };
    assert.equal(looksAgain(offline), true);
    assert.equal(looksAgain({ ...offline, transport: null }), true);
    assert.equal(looksAgain({ ...offline, fixed: false }), false);
    assert.equal(looksAgain({ ...offline, connecting: true }), false);
    assert.equal(looksAgain({ ...offline, playing: true }), false);
    assert.equal(looksAgain({ ...offline, transport: { mode: 'online' } }), false);
    for (const screen of ['hangar', 'profile', 'films']) assert.equal(looksAgain({ ...offline, screen }), false, screen);
});
