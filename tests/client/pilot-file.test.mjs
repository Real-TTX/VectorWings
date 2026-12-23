import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PilotFile } from '../../src/client/pilot-file.js';

const mira = { callsign: 'Falke', avatar: 'mira', ship: 1 }, sola = { callsign: 'Nova', avatar: 'sola', ship: 2 };
const settled = () => new Promise(resolve => setImmediate(resolve));

/** The localStorage of the page. */
function storage(entries = {}) {
    const map = new Map(Object.entries(entries));
    return { map, getItem: key => map.get(key) ?? null, setItem: (key, value) => { map.set(key, value); }, removeItem: key => { map.delete(key); } };
}

/** The other side of the game. `answer`: what a PUT ends with. */
function side(mode, answer = async file => ({ pilot: file }), connected = true) {
    const it = { mode, connected, got: [] };
    it.request = (method, path, file) => { it.got.push([method, path, file.callsign]); return answer(file); };
    return it;
}
const refuses = async () => { throw new Error('Der Server antwortet nicht.'); };

test('the file lives on the device, with nothing but the pilot in it', () => {
    const store = storage(), file = new PilotFile(store);
    assert.equal(file.current, null);
    file.set({ ...mira, id: 7 });
    assert.deepEqual(new PilotFile(store).current, mira);
    file.forget();
    assert.deepEqual([file.current, store.map.size], [null, 0]);
});

test('what MatGame does not get waits, also over a restart, until it has it', async () => {
    const store = storage(), file = new PilotFile(store);
    file.set(mira);
    assert.equal(await file.send(side('online', refuses)), null);
    assert.equal(file.unsent, true);

    const later = new PilotFile(store), matgame = side('online');
    assert.equal(later.unsent, true);
    assert.deepEqual(await later.send(matgame), { pilot: mira });
    assert.deepEqual([later.unsent, matgame.got], [false, [['PUT', '/profile', 'Falke']]]);
    assert.equal(new PilotFile(store).unsent, false);
});

test('while the connection is away, or not there yet, the file waits without a request', async () => {
    for (const away of [side('online', undefined, false), null]) {
        const file = new PilotFile(storage());
        file.set(mira);
        assert.equal(await file.send(away), null);
        assert.equal(file.unsent, true);
        assert.deepEqual(away?.got ?? [], []);
    }
});

test('the offline game says nothing about MatGame', async () => {
    const file = new PilotFile(storage());
    file.set(mira);
    assert.equal(await file.send(side('offline', refuses)), null);
    assert.equal(file.unsent, false, 'nothing went wrong with MatGame');
    await file.send(side('online', refuses));
    assert.deepEqual(await file.send(side('offline')), { pilot: mira });
    assert.equal(file.unsent, true, 'MatGame still does not have it');
});

test('a file that waits belongs to its account: the next one who signs in keeps his own', async () => {
    const store = storage(), file = new PilotFile(store);
    file.flies({ id: 7 });
    file.set(mira);
    await file.send(side('online', refuses));

    // the page starts anew, as in the browser after a sign-in on the pages of MatGame
    const same = new PilotFile(store);
    same.flies({ id: 7 });
    assert.equal(same.unsent, true, 'the same account gets it');
    const other = new PilotFile(store);
    other.flies(null);
    assert.equal(other.unsent, true, 'nobody has signed in yet');
    other.flies({ id: 8 });
    assert.equal(other.unsent, false);
    assert.equal(new PilotFile(store).unsent, false);
});

test('the first account of a MatGame is an account like every other', async () => {
    const store = storage(), file = new PilotFile(store);
    file.flies({ id: 1 });
    file.set(mira);
    await file.send(side('online', refuses));
    const other = new PilotFile(store);
    other.flies({ id: 2 });
    assert.equal(other.unsent, false, 'the file of account 1 does not go to account 2');
});

test('a file changed before MatGame said who flies goes to whoever that is', async () => {
    const store = storage(), file = new PilotFile(store);
    file.set(mira);
    await file.send(null);
    file.flies({ id: 7 });
    assert.equal(file.unsent, true);
    const matgame = side('online');
    await file.send(matgame);
    assert.deepEqual([matgame.got.length, file.unsent], [1, false]);
});

test('a late answer about an old file says nothing about the one after it', async () => {
    const file = new PilotFile(storage());
    let arrive;
    file.set(mira);
    const first = file.send(side('online', old => new Promise(resolve => { arrive = () => resolve({ pilot: old }); })));
    file.set(sola);
    await file.send(side('online', refuses));
    arrive();
    await first;
    await settled();
    assert.equal(file.unsent, true, 'Nova is not at MatGame');

    // whoever signed out meanwhile leaves nothing behind for the next pilot
    file.set(mira);
    let fail;
    const last = file.send(side('online', () => new Promise((_, reject) => { fail = () => reject(new Error('x')); })));
    file.forget();
    fail();
    await last;
    assert.deepEqual([file.current, file.unsent], [null, false]);
});

test('the ship of the seat, of the file, of the device', () => {
    const file = new PilotFile(storage({ 'vectorwings.ship': '2' }));
    assert.equal(file.ship(), 2);
    file.set(mira);
    assert.equal(file.ship(), 1);
    assert.equal(file.ship({ slot: 0, ship: 0 }), 0);
    assert.equal(new PilotFile(storage()).ship(), 0);
});
