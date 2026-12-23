import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cockpitHint, lobbyHint, nameHint, NO_CONNECTION, pauseText, plain, release } from '../../src/client/words.js';

test('the version reads as version and build', () => {
    assert.equal(release('0.3.0-20261222.930'), '0.3.0 (20261222.930)');
    assert.equal(release('local-1'), 'local (1)');
    assert.equal(release('dev'), 'dev');
});

test('the pause menu says whether the flight waits', () => {
    assert.equal(pauseText(true), 'Das Spiel ist angehalten.');
    assert.equal(pauseText(false), 'Die Partie läuft weiter, auch dein Schiff.');
});

test('Pip names the camera button on a touch screen and the keys elsewhere', () => {
    assert.match(cockpitHint('touch'), /Kamerasymbol/);
    for (const device of ['keyboard', 'pointer', 'gamepad']) assert.match(cockpitHint(device), /Mit C oder der Back-Taste/);
});

test('the pilot file names the account only when the pilot chose its name', () => {
    assert.equal(nameHint({ name: 'Fuchs', isGuest: false }), 'Vorgabe aus deinem MatGame-Konto: Fuchs');
    for (const account of [{ name: 'Pilot', isGuest: true }, null, undefined]) assert.equal(nameHint(account), 'Dein Name in Lobby und Funk.');
});

test('the lobby promises the crew only when it comes along', () => {
    assert.equal(lobbyHint(true, true), 'Teile den Raumcode mit deiner Staffel. Freie Plätze fliegt die Crew.');
    assert.equal(lobbyHint(true, false), 'Teile den Raumcode mit deiner Staffel. Freie Plätze bleiben leer.');
    // the leader of a lobby that somebody else opened does not know
    assert.equal(lobbyHint(true, null), 'Teile den Raumcode mit deiner Staffel.');
    for (const crew of [true, false, null]) assert.equal(lobbyHint(false, crew), 'Warte auf den Staffelführer …');
});

test('errors reach the pilot in German', () => {
    const said = text => plain(new Error(text));
    assert.equal(said("An unexpected error occurred invoking 'Join' on the server. HubException: Diese Partie gibt es nicht."), 'Diese Partie gibt es nicht.');
    assert.equal(said("An unexpected error occurred invoking 'Create' on the server."), 'Das hat nicht geklappt. Versuch es gleich noch einmal.');
    // what SignalR and WebKit say when the network is gone
    for (const text of [
        "Cannot send data if the connection is not in the 'Connected' State.",
        'Invocation canceled due to the underlying connection being closed.',
        'Server timeout elapsed without receiving a message from the server.',
        'WebSocket closed with status code: 1006 (no reason given).',
        'Failed to complete negotiation with the server: TypeError: Load failed',
        "Unauthorized: Status code '401'",
        'Server returned an error on close: Connection closed with an error.',
        'Load failed',
        'The request timed out.',
    ]) assert.equal(said(text), NO_CONNECTION, text);
    assert.equal(plain(new TypeError("undefined is not an object (evaluating 'a.b')")), 'Das hat nicht geklappt. Versuch es gleich noch einmal.');
    // the sentences of MatGame and of the offline game stay
    for (const text of ['Der Server antwortet nicht.', 'Der Code ist abgelaufen.', 'Diese Mission ist noch gesperrt.']) assert.equal(said(text), text);
});

/** The error the MatGame SDK throws in the game when a request ends with `status` and `body`. */
async function refusal(t, status, body) {
    globalThis.window ??= {};
    globalThis.location ??= { origin: 'https://games.example.net' };
    globalThis.document ??= { querySelector: () => null };
    const { Session } = await import('../../src/VectorWings.Module/wwwroot/matgame/session.js');
    t.mock.method(globalThis, 'fetch', async () => new Response(body, { status }));
    const request = new Session({ server: '' }).fetch('/api/matgame/account/upgrade', { method: 'POST', body: {} });
    return request.then(() => assert.fail(`${status} is no refusal`), error => error);
}

test('a refusal without a sentence of MatGame shows no number and nothing of a proxy', async t => {
    for (const [status, sentence] of [[502, 'Der Server antwortet nicht.'], [503, 'Der Server antwortet nicht.'], [429, 'Der Server antwortet nicht.'],
        [401, 'Du bist nicht angemeldet.'], [404, 'Das hat nicht geklappt.']])
        assert.equal(plain(await refusal(t, status, '<html><h1>Bad Gateway</h1></html>')), sentence, String(status));
    assert.equal(plain(await refusal(t, 400, '{"error":"Diesen Anmeldenamen gibt es schon."}')), 'Diesen Anmeldenamen gibt es schon.');
});

test('an app that is too old says what helps, whatever the server wrote', async t => {
    const sentence = 'Diese Version ist zu alt. Aktualisiere VectorWings, dann geht es wieder.';
    assert.equal(plain(await refusal(t, 426, '{"error":"Deine App ist zu alt für diesen Server (mindestens 0.4.0).","update":true}')), sentence);
    assert.equal(plain(new Error("Failed to complete negotiation with the server: Error: {}: Status code '426'")), sentence);
});
