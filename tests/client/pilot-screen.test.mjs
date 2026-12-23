import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { PARTS } from '../../src/client/ui/account.js';
import { NO_CONNECTION, plain } from '../../src/client/words.js';

// KONTO without a page: of an element the screen only reads and writes what is here.
const elements = new Map();
const element = id => elements.get(id) ?? elements.set(id, {
    hidden: true, textContent: '', classes: new Set(), elements: { loginName: 'loginName', password: 'password' }, reset() {},
    classList: { toggle(name, on) { element(id).classes[on ? 'add' : 'delete'](name); } },
}).get(id);
globalThis.window ??= {};
globalThis.document = { getElementById: element, activeElement: null };
const { PilotScreen } = await import('../../src/client/ui/pilot-screen.js');

beforeEach(() => elements.clear());

/** The game around the screen, with a guest of MatGame (src/client/main.js App). */
function game(session = {}) {
    const app = {
        fixed: true, connection: 'online', screen: 'pilot', transport: { mode: 'online' }, progress: null, accountName: '', said: [],
        session: { account: { name: 'Pilot', isGuest: true }, guests: true, refresh: async () => {}, ...session },
        // a screen begins with its first field, here the login name
        nav: { current: null, handlers: {}, items: () => [], screen() { app.nav.current = 'loginName'; }, focus(item) { app.nav.current = item; } },
        pilot: () => ({ callsign: 'Nova' }),
        notice: text => { app.said.push(text); },
        remember: account => { app.remembered = account.isGuest ? 'guest' : 'account'; },
        attempt: async action => { try { await action(); } catch (error) { app.notice(plain(error)); } },
        task: action => app.last = app.attempt(action),
        boot: async () => {},
        change: async () => {},
        forgetPilot: () => { app.forgotten = true; },
        home: () => { app.screen = 'main'; },
        /** The back button (App.back and App.go). */
        back: () => { if (!screen.cancel()) { app.screen = 'main'; screen.cancel(); } },
    };
    const screen = new PilotScreen(app);
    screen.show();
    return app;
}

const buttons = () => PARTS.filter(id => !element(id).hidden);
const hint = () => element('pilot-hint').textContent;
const wrong = () => element('pilot-hint').classes.has('error');
const fill = (login, password) => element('account-form').onsubmit({
    preventDefault() {}, target: { elements: { loginName: { value: login }, password: { value: password } } },
});
const settled = () => new Promise(resolve => setImmediate(resolve));
/** An answer of MatGame that comes when the test says so. */
const answer = () => { const it = {}; it.promise = new Promise((resolve, reject) => Object.assign(it, { resolve, reject })); return it; };

test('making an account: the screen says that it works and has no button until MatGame has answered', async () => {
    const made = answer(), asked = [];
    const app = game({ upgrade: (...args) => { asked.push(args); return made.promise; } });
    element('account-create').onclick();
    assert.deepEqual(buttons(), ['account-form', 'account-cancel']);
    fill(' falke ', 'geheim123');
    assert.deepEqual([buttons(), hint()], [[], 'Moment …']);
    app.session.account = { name: 'Nova', isGuest: false };
    made.resolve();
    await app.last;
    assert.deepEqual(asked, [['Nova', 'falke', 'geheim123']]);
    assert.deepEqual([buttons(), hint()], [['account-logout', 'account-delete'], 'Angemeldet als Nova. Fortschritt und Medaillen liegen in deinem MatGame-Konto.']);
    assert.deepEqual([app.accountName, app.said, app.remembered], ['Nova', ['Konto angelegt.'], 'account']);
});

test('a refusal stands in the form, the next form does not begin with it', async () => {
    const app = game({ upgrade: async () => { throw new Error('Diesen Anmeldenamen gibt es schon.'); } });
    element('account-create').onclick();
    fill('falke', 'geheim123');
    await app.last;
    assert.deepEqual([buttons(), hint(), app.said], [['account-form', 'account-cancel'], 'Diesen Anmeldenamen gibt es schon.', []]);
    assert.equal(wrong(), true);
    element('account-cancel').onclick();
    element('account-create').onclick();
    assert.match(hint(), /^Dein Fortschritt bleibt\./);
    assert.equal(wrong(), false);
});

test('a refusal looks like one until the next try, and the cursor stands where it helps', async () => {
    let refusal = Object.assign(new Error('Das Passwort braucht mindestens 8 Zeichen.'), { field: 'Password' });
    const app = game({ upgrade: async () => { throw refusal; } });
    element('account-create').onclick();
    assert.equal(wrong(), false, 'the hint of the form is none');
    fill('falke', 'kurz');
    await app.last;
    assert.deepEqual([wrong(), app.nav.current], [true, 'password']);
    refusal = Object.assign(new Error('Diesen Anmeldenamen gibt es schon.'), { field: 'LoginName' });
    fill('falke', 'geheim123');
    assert.deepEqual([hint(), wrong()], ['Moment …', false]);
    await app.last;
    assert.deepEqual([wrong(), app.nav.current], [true, 'loginName']);
});

test('whoever leaves while MatGame makes the account gets the answer as a notice, and KONTO is right when he comes back', async () => {
    let made = answer();
    const app = game({ upgrade: () => made.promise });
    element('account-create').onclick();
    fill('falke', 'geheim123');
    app.back();
    assert.equal(app.screen, 'main', 'one tap leaves the screen');
    made.reject(new Error('Diesen Anmeldenamen gibt es schon.'));
    await app.last;
    assert.deepEqual(app.said, ['Diesen Anmeldenamen gibt es schon.']);
    assert.deepEqual(buttons(), ['account-create', 'account-link', 'account-delete']);
    element('account-create').onclick();
    assert.match(hint(), /^Dein Fortschritt bleibt\./);

    made = answer();
    fill('falke2', 'geheim123');
    app.back();
    app.session.account = { name: 'Nova', isGuest: false };
    made.resolve();
    await app.last;
    assert.equal(app.said.at(-1), 'Konto angelegt.');
    assert.deepEqual(buttons(), ['account-logout', 'account-delete']);
});

test('an account whose answer got lost is an account all the same', async () => {
    const app = game({
        upgrade: async () => { throw new Error('Der Server antwortet nicht.'); },
        refresh: async () => { app.session.account = { name: 'Nova', isGuest: false }; },
    });
    element('account-create').onclick();
    fill('falke', 'geheim123');
    await app.last;
    assert.deepEqual([app.said, buttons()], [['Konto angelegt.'], ['account-logout', 'account-delete']]);
});

test('signing out: the screen says that it works until the guest flies, also when MatGame does not answer', async () => {
    const told = answer(), back = answer();
    const app = game({ account: { name: 'Fuchs', isGuest: false }, logout: () => told.promise });
    app.change = () => { app.session.account = { name: 'Pilot', isGuest: true }; return back.promise; };
    element('account-logout').onclick();
    assert.deepEqual([buttons(), hint()], [[], 'Moment …']);
    told.reject(new Error('Der Server antwortet nicht.'));
    await settled();
    assert.deepEqual([app.forgotten, buttons(), hint()], [true, [], 'Moment …']);
    back.resolve();
    await app.last;
    assert.deepEqual([app.said, buttons()], [['Abgemeldet. Du fliegst wieder als Gast.'], ['account-create', 'account-link', 'account-delete']]);
});

test('deleting the account: a question first, then the pilot flies on as a guest', async () => {
    let deleted = 0;
    const app = game({ account: { name: 'Fuchs', isGuest: false }, deleteAccount: async () => { deleted++; } });
    app.change = async () => { app.session.account = { name: 'Pilot', isGuest: true }; };
    element('account-delete').onclick();
    assert.deepEqual([deleted, buttons(), app.nav.current], [0, ['account-erase', 'account-cancel'], element('account-cancel')]);
    element('account-cancel').onclick();
    assert.deepEqual(buttons(), ['account-logout', 'account-delete']);
    element('account-delete').onclick();
    element('account-erase').onclick();
    await app.last;
    assert.deepEqual([deleted, app.forgotten, app.said, buttons()], [1, true, ['Dein Konto ist gelöscht.'], ['account-create', 'account-link', 'account-delete']]);
});

test('an account MatGame could not delete stays signed in', async () => {
    const app = game({ account: { name: 'Fuchs', isGuest: false }, deleteAccount: async () => { throw new Error('Der Server antwortet nicht.'); } });
    element('account-delete').onclick();
    element('account-erase').onclick();
    await app.last;
    assert.deepEqual([app.forgotten, app.said.length, buttons()], [undefined, 1, ['account-erase', 'account-cancel']]);
});

test('after the sign-in the menu opens and says who flies', async () => {
    const app = game({ deviceLogin: async () => {} });
    app.change = async () => { app.session = { account: { name: 'Fuchs', isGuest: false } }; };
    element('account-confirm').onclick();
    await settled();
    assert.deepEqual([app.screen, app.said], ['main', ['Angemeldet als Fuchs.']]);

    // the connection was gone when he came back: he flies offline, and nobody claims that he is signed in
    Object.assign(app, { screen: 'pilot', said: [], session: { account: { name: 'Pilot', isGuest: true }, guests: true, deviceLogin: async () => {} } });
    app.change = async () => { Object.assign(app, { session: null, connection: 'offline' }); };
    element('account-confirm').onclick();
    await settled();
    assert.deepEqual([app.screen, app.said], ['main', []]);
});

test('MatGame wants a newer app right after the sign-in: KONTO stays and says so, elsewhere the menu opens', async () => {
    for (const [fixed, screen] of [[true, 'pilot'], [false, 'main']]) {
        const app = game({ deviceLogin: async () => {} });
        app.fixed = fixed;
        app.change = async () => { Object.assign(app, { session: null, connection: 'outdated' }); };
        element('account-confirm').onclick();
        await settled();
        assert.deepEqual([app.screen, app.said], [screen, []], String(fixed));
    }
});

test('connecting again: the menu opens, or the screen says why not', async () => {
    const app = game();
    for (const [found, said, screen] of [['offline', [NO_CONNECTION], 'pilot'], ['outdated', [], 'pilot'], ['online', [], 'main']]) {
        Object.assign(app, { screen: 'pilot', said: [], boot: async () => { app.connection = found; } });
        element('reconnect').onclick();
        await settled();
        assert.deepEqual([app.said, app.screen], [said, screen], found);
    }
});
