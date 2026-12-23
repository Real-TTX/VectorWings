import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { accountName, accountView, leavesProgress, PARTS, SignIn } from '../../src/client/ui/account.js';

const guest = { name: 'Nova', isGuest: true }, pilot = { name: 'Fuchs', isGuest: false };
/** KONTO in the app with one server. */
const konto = state => accountView({ app: true, fixed: true, connection: 'online', guests: true, ...state });

test('KONTO: a guest can get an account or sign in, and nobody promises that the progress goes along', () => {
    const view = konto({ account: guest });
    assert.deepEqual(view.parts, ['account-create', 'account-link', 'account-delete']);
    assert.match(view.hint, /^Du fliegst als Gast\. Leg ein Konto an/);
    assert.doesNotMatch(view.hint, /[Vv]erknüpf/);
});

test('KONTO: the sign-in asks first when the guest has flown', () => {
    const view = konto({ account: guest, step: 'ask' });
    assert.equal(view.lead, 'Dein Fortschritt als Gast geht nicht mit. Trotzdem anmelden?');
    assert.deepEqual(view.parts, ['account-confirm', 'account-cancel']);
    assert.equal(leavesProgress(guest, { matches: 3 }), true);
    assert.equal(leavesProgress(guest, null), true);
    assert.equal(leavesProgress(guest, { matches: 0 }), false);
    assert.equal(leavesProgress(pilot, { matches: 3 }), false);
    assert.equal(leavesProgress(null, null), false);
});

test('KONTO: a new account keeps the progress and shows why MatGame refused', () => {
    assert.deepEqual(konto({ account: guest, step: 'create' }).parts, ['account-form', 'account-cancel']);
    assert.match(konto({ account: guest, step: 'create' }).hint, /^Dein Fortschritt bleibt\./);
    assert.equal(konto({ account: guest, step: 'create', problem: 'Diesen Anmeldenamen gibt es schon.' }).hint, 'Diesen Anmeldenamen gibt es schon.');
    // iOS breaks the connection while the pilot looks up a password in another app
    assert.deepEqual(konto({ account: guest, step: 'create', connection: 'lost' }).parts, ['account-form', 'account-cancel']);
});

test('KONTO: while MatGame makes the account or signs out there is nothing to tap', () => {
    for (const step of [null, 'create']) assert.deepEqual(konto({ account: guest, step, working: true }), { lead: '', hint: 'Moment …', parts: [] });
    assert.deepEqual(konto({ account: null, connection: 'connecting', working: true }).hint, 'Moment …');
});

test('KONTO: a signed-in pilot can sign out or delete the account, whatever was begun before', () => {
    for (const step of [null, 'ask', 'create']) {
        const view = konto({ account: pilot, step });
        assert.deepEqual(view.parts, ['account-logout', 'account-delete']);
        assert.match(view.hint, /^Angemeldet als Fuchs\./);
    }
});

test('KONTO: deleting the account asks first and says what is lost', () => {
    const view = konto({ account: pilot, step: 'delete' });
    assert.deepEqual([view.lead, view.parts], ['Konto Fuchs löschen?', ['account-erase', 'account-cancel']]);
    assert.match(view.hint, /in allen Spielen von MatGame gehen verloren/);
    assert.deepEqual([konto({ account: guest, step: 'delete' }).lead, konto({ account: guest, step: 'delete' }).parts], ['Gastkonto löschen?', ['account-erase', 'account-cancel']]);
    // only MatGame can delete it
    assert.deepEqual(konto({ account: pilot, step: 'delete', connection: 'lost' }).parts, ['reconnect']);
});

test('KONTO: every state of the connection says what happens', () => {
    assert.deepEqual(konto({ connection: 'connecting' }), { lead: '', hint: 'Verbinde …', parts: [] });
    assert.deepEqual(konto({ connection: 'lost', account: guest }).parts, ['reconnect']);
    const offline = konto({ connection: 'offline' });
    assert.deepEqual(offline.parts, ['reconnect']);
    assert.equal(offline.hint, 'Keine Verbindung zu MatGame. Du fliegst offline mit der Crew. Dieser Fortschritt bleibt auf diesem Gerät.');
    // connecting again does not help an app that is too old
    assert.deepEqual(konto({ connection: 'outdated' }), { lead: '', parts: [],
        hint: 'Diese Version ist zu alt. Aktualisiere VectorWings, dann geht es wieder. Bis dahin fliegst du offline. Dieser Fortschritt bleibt auf diesem Gerät.' });
});

test('KONTO without a sign-in: the form for guests only when MatGame takes them, and one button to sign in', () => {
    assert.deepEqual(konto({}).parts, ['guest', 'account-link']);
    assert.deepEqual(konto({ guests: false }).parts, ['account-link']);
    assert.doesNotMatch(konto({ guests: false }).hint, /Gast/);
});

test('while the browser asks, the screen shows the code and one way out, also in the Windows app', () => {
    for (const fixed of [true, false]) {
        const view = accountView({ app: true, fixed, connection: 'online', account: fixed ? guest : null, waiting: true, code: 'K7QF-2M' });
        assert.equal(view.lead, 'WARTE AUF BESTÄTIGUNG …');
        assert.match(view.hint, /K7QF-2M/);
        assert.deepEqual(view.parts, ['account-cancel']);
    }
    assert.equal(konto({ waiting: true }).hint, '');
});

test('the browser and the Windows app keep their screen', () => {
    assert.deepEqual(accountView({ connection: 'online', guests: true }).parts, ['guest', 'login']);
    assert.deepEqual(accountView({ connection: 'online', account: pilot }).parts, []);
    assert.deepEqual(accountView({ app: true, connection: 'online' }).parts, ['guest', 'link', 'server-form']);
    assert.deepEqual(accountView({ app: true, connection: 'online', account: guest }), { lead: '', hint: '', parts: ['server-form'] });
    assert.deepEqual(accountView({ app: true, connection: 'offline' }).parts, ['server-form']);
});

test('every part is an element of the page, hidden until the screen shows it', async () => {
    const page = await readFile(new URL('../../src/VectorWings.Module/wwwroot/index.html', import.meta.url), 'utf8');
    for (const id of PARTS) assert.ok(new RegExp(`<[a-z]+[^>]* id="${id}"[^>]* hidden>`).test(page), id);
});

test('the start button waits until the game listens: the page alone cannot start anything', async () => {
    const page = await readFile(new URL('../../src/VectorWings.Module/wwwroot/index.html', import.meta.url), 'utf8');
    assert.match(page, /<button[^>]* id="press"[^>]* disabled>LÄDT …<\/button>/);
});

test('the name of a guest or an account is the call sign, when MatGame takes it', () => {
    assert.equal(accountName(' Nova '), 'Nova');
    assert.equal(accountName('N', 'Pilot 7'), 'Pilot 7');
    assert.equal(accountName(undefined), 'Pilot');
});

// ─── The sign-in ────────────────────────────────────────────────────────────────

/** A session whose sign-in ends when the test says so, or with the SDK's AbortError. */
function session() {
    const it = { logins: [] };
    it.deviceLogin = ({ signal, onCode }) => new Promise((resolve, reject) => {
        const code = 'CODE-' + (it.logins.length + 1);
        it.logins.push({ signal, resolve, reject });
        signal.addEventListener('abort', () => reject(Object.assign(new Error('Abgebrochen.'), { name: 'AbortError' })));
        queueMicrotask(() => onCode({ code }));
    });
    return it;
}

const settled = () => new Promise(resolve => setImmediate(resolve));

test('the sign-in waits with its code and ends with the account', async () => {
    const signIn = new SignIn(), it = session(), seen = [];
    const done = signIn.run(it, () => seen.push([signIn.waiting, signIn.code]));
    await settled();
    assert.deepEqual([signIn.waiting, signIn.code], [true, 'CODE-1']);
    it.logins[0].resolve();
    assert.equal(await done, true);
    assert.deepEqual(seen, [[true, null], [true, 'CODE-1'], [false, null]]);
});

test('letting the sign-in go is no error, and the screen is free at once', async () => {
    const signIn = new SignIn(), it = session();
    const done = signIn.run(it);
    await settled();
    signIn.cancel();
    assert.deepEqual([signIn.waiting, signIn.code], [false, null]);
    assert.equal(it.logins[0].signal.aborted, true);
    assert.equal(await done, false);
});

test('a confirmation that was on its way when the pilot let go still signs in', async () => {
    const signIn = new SignIn(), it = { deviceLogin: () => new Promise(resolve => { it.confirm = resolve; }) };
    const done = signIn.run(it);
    signIn.cancel();
    it.confirm();
    assert.equal(await done, true);
    assert.equal(signIn.waiting, false);
});

test('a second sign-in ends the first one and keeps its own code', async () => {
    const signIn = new SignIn(), it = session();
    const first = signIn.run(it);
    await settled();
    const second = signIn.run(it);
    assert.equal(await first, false);
    await settled();
    assert.deepEqual([signIn.waiting, signIn.code], [true, 'CODE-2']);
    it.logins[1].resolve();
    assert.equal(await second, true);
});

test('a real problem of the sign-in is told', async () => {
    const signIn = new SignIn();
    await assert.rejects(signIn.run({ deviceLogin: async () => { throw new Error('Der Code ist abgelaufen.'); } }), /abgelaufen/);
    assert.equal(signIn.waiting, false);
});
