// What the pilot screen shows, and the sign-in with a code. Without the page, so the tests can read it (pilot-screen.js has the buttons).
import { OUTDATED, WORKING } from '../words.js';

/** What comes and goes on the screen (ids in index.html). */
export const PARTS = ['guest', 'login', 'link', 'server-form', 'account-form', 'account-create', 'account-link', 'account-confirm', 'account-logout', 'account-delete', 'account-erase',
    'reconnect', 'account-cancel'];

const GUEST = 'Als Gast fliegst du sofort los. ';
const ACCOUNT = 'Mit einem MatGame-Konto bleiben Fortschritt und Medaillen auf allen Geräten.';

/**
 * The pilot screen as { lead, hint, parts }: the lead stands above the buttons, the hint below them.
 *   app, fixed : an app, and the one that plays against one server only (its screen is KONTO)
 *   connection : 'connecting' | 'online' | 'lost' (it broke, the game tries again) | 'offline' | 'outdated' (offline, MatGame wants a newer app)
 *   account    : the signed-in account { name, isGuest } or null;  guests: MatGame takes guests
 *   step       : what the pilot has begun: 'ask' (sign in although the progress of the guest stays behind), 'create' (a new account), 'delete' (the account) or null
 *   waiting    : the sign-in in the browser runs;  code: its code
 *   working    : MatGame makes the account or signs out: no button until it has answered
 *   problem    : why MatGame did not take the new account
 */
export function accountView({ app = false, fixed = false, connection, account = null, guests = false,
    step = null, waiting = false, code = null, working = false, problem = '' }) {
    const view = (parts, hint = '', lead = '') => ({ lead, hint, parts });
    if (working) return view([], WORKING);
    if (waiting) return view(['account-cancel'], code ? `Dein Code: ${code}. Melde dich im Browser an und prüfe, ob er diesen Code zeigt.` : '', 'WARTE AUF BESTÄTIGUNG …');
    const online = connection === 'online';
    if (!fixed) {
        const asks = online && !account;
        return view([...asks ? ['guest', app ? 'link' : 'login'] : [], ...app ? ['server-form'] : []], asks ? GUEST + ACCOUNT : '');
    }
    // what a guest has begun outlives a gap in the connection: whoever looks up a password in another app comes back to the form
    if (account?.isGuest && step === 'ask') return view(['account-confirm', 'account-cancel'], '', 'Dein Fortschritt als Gast geht nicht mit. Trotzdem anmelden?');
    if (account?.isGuest && step === 'create') {
        return view(['account-form', 'account-cancel'], problem || 'Dein Fortschritt bleibt. Mit Anmeldename und Passwort fliegst du auch auf anderen Geräten weiter.');
    }
    if (connection === 'connecting') return view([], 'Verbinde …');
    if (connection === 'lost') return view(['reconnect'], 'Die Verbindung zu MatGame ist unterbrochen.');
    if (connection === 'outdated') return view([], OUTDATED + ' Bis dahin fliegst du offline. Dieser Fortschritt bleibt auf diesem Gerät.');
    if (!online) return view(['reconnect'], 'Keine Verbindung zu MatGame. Du fliegst offline mit der Crew. Dieser Fortschritt bleibt auf diesem Gerät.');
    if (!account) return guests ? view(['guest', 'account-link'], GUEST + ACCOUNT) : view(['account-link'], ACCOUNT);
    // the App Store wants it for the guest too, whom the app has made by itself
    if (step === 'delete') {
        return view(['account-erase', 'account-cancel'], 'Fortschritt und Medaillen in allen Spielen von MatGame gehen verloren. Das lässt sich nicht zurücknehmen.',
            account.isGuest ? 'Gastkonto löschen?' : `Konto ${account.name} löschen?`);
    }
    if (!account.isGuest) return view(['account-logout', 'account-delete'], `Angemeldet als ${account.name}. Fortschritt und Medaillen liegen in deinem MatGame-Konto.`);
    return view(['account-create', 'account-link', 'account-delete'], 'Du fliegst als Gast. Leg ein Konto an, dann bleiben Fortschritt und Medaillen auf allen Geräten.');
}

/** Signing in with another account leaves the guest and everything it has flown behind. Unknown progress counts as flown. */
export const leavesProgress = (account, progress) => account?.isGuest === true && (progress?.matches ?? 1) > 0;

/** The name for a guest or a new account: the call sign. MatGame wants two characters at least. */
export function accountName(callsign, fallback = 'Pilot') {
    const name = callsign?.trim() ?? '';
    return name.length >= 2 ? name : fallback;
}

/** The sign-in in the browser, one at a time. The pilot may drop it at any moment, that is no error. */
export class SignIn {
    #controller = null;
    code = null;

    get waiting() { return !!this.#controller; }

    cancel() {
        this.#controller?.abort();
        this.#controller = this.code = null;
    }

    /** Signs `session` in. True when it is (a confirmation on its way still wins), false when the pilot let it go. `changed` runs when `waiting` or `code` did. */
    async run(session, changed = () => {}) {
        this.cancel();
        const controller = this.#controller = new AbortController();
        const mine = () => this.#controller === controller;
        changed();
        try {
            await session.deviceLogin({
                signal: controller.signal,
                onCode: ({ code }) => { if (mine()) { this.code = code; changed(); } },
            });
            return true;
        } catch (error) {
            if (error.name === 'AbortError') return false;
            throw error;
        } finally {
            if (mine()) { this.cancel(); changed(); }
        }
    }
}
