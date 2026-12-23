// Sentences that depend on the version, the device or an error. Without the page, so the tests can read them.
import { isUpdateError } from '../VectorWings.Module/wwwroot/matgame/version.js';

/** The shell calls itself "0.3.0-20261222.930", a build of a developer "local-1". */
export function release(version) {
    const at = version.indexOf('-');
    return at < 0 ? version : `${version.slice(0, at)} (${version.slice(at + 1)})`;
}

/** The pause menu. Alone with the crew the flight stands still, online the room goes on for everybody. */
export const pauseText = alone => alone ? 'Das Spiel ist angehalten.' : 'Die Partie läuft weiter, auch dein Schiff.';

/** Pip's hint in the first flight. `device`: how the pilot used the menus (Nav.lastDevice). */
export const cockpitHint = device => device === 'touch' ? 'Tipp: Mit dem Kamerasymbol wechselst du ins Cockpit.' : 'Tipp: Mit C oder der Back-Taste wechselst du ins Cockpit.';

/** The pilot file. A guest never chose the name of the account. */
export const nameHint = account => account && !account.isGuest ? `Vorgabe aus deinem MatGame-Konto: ${account.name}` : 'Dein Name in Lobby und Funk.';

/**
 * Under the seats of the lobby. `leads`: the pilot may start the flight. `crew`: whether it takes the free seats, null when only MatGame knows (the pilot leads
 * a lobby that somebody else opened).
 */
export const lobbyHint = (leads, crew) => !leads ? 'Warte auf den Staffelführer …'
    : 'Teile den Raumcode mit deiner Staffel.' + (crew ? ' Freie Plätze fliegt die Crew.' : crew === false ? ' Freie Plätze bleiben leer.' : '');

export const WORKING = 'Moment …';
export const NO_CONNECTION = 'Keine Verbindung zu MatGame. Versuch es gleich noch einmal.';
export const LOST = 'Verbindung unterbrochen. Das Spiel versucht es weiter …';
export const OUTDATED = 'Diese Version ist zu alt. Aktualisiere VectorWings, dann geht es wieder.';
export const SIGNED_OUT = 'Du bist abgemeldet und fliegst als Gast. Melde dich unter KONTO wieder an.';
export const UNSAVED = 'Deine Akte konnte nicht gespeichert werden. Das Spiel versucht es später noch einmal.';
export const ONLY_ONLINE = 'Multiplayer braucht eine Verbindung zu MatGame.';
/** The list of MULTIPLAYER without a game in it. */
export const ROOMS = {
    loading: 'Lade Partien …',
    failed: 'Die Partien konnten nicht geladen werden.',
    none: 'Gerade fliegt niemand. Eröffne im Menü unter KAMPAGNE oder KERNJAGD selbst eine Staffel.',
};
const FAILED = 'Das hat nicht geklappt. Versuch es gleich noch einmal.';

/**
 * What went wrong, for the pilot. MatGame speaks German, but the hub wraps its sentence into an English one,
 * and a broken connection or a mistake in the program speaks only English.
 */
export function plain(error) {
    if (isUpdateError(error)) return OUTDATED;
    const text = error?.message ?? String(error);
    const said = /HubException: (.+)/s.exec(text);
    if (said) return said[1];
    if (/^An unexpected error occurred/.test(text)) return FAILED;
    if (/connect(ion|ed)?\b|negotiat|transport|websocket|handshake|status code|on close|timeout|timed out|abort|fetch|load failed|network/i.test(text)) return NO_CONNECTION;
    return error instanceof TypeError || error instanceof ReferenceError ? FAILED : text;
}
