// From the SDK's connect() to the transport the game plays over: the hub of the master, or the offline game. Without the page, so the tests can read it.
import { isUpdateError } from '../../VectorWings.Module/wwwroot/matgame/version.js';

/** How long an app waits for the hub (milliseconds). Without a network its first request may hang for minutes. */
const PATIENCE = 15000;

/** Starts a transport. An app gives up after a while, and a start that fails or comes too late leaves nothing behind. */
export async function start(transport, app) {
    let timer;
    const late = new Promise((_, reject) => { if (app) timer = setTimeout(() => reject(new Error('Der Server antwortet nicht.')), PATIENCE); });
    try { await Promise.race([transport.start(), late]); }
    catch (error) {
        void transport.stop();
        throw error;
    } finally { clearTimeout(timer); }
}

/** Does something over the network that may fail or go on by itself later, and waits for it no longer than `ms`. */
export async function atMost(ms, action) {
    let timer;
    const done = (async () => { await action(); })().catch(() => {});
    await Promise.race([done, new Promise(resolve => { timer = setTimeout(resolve, ms); })]);
    clearTimeout(timer);
}

/**
 * Goes on from `context`, the answer of connect():
 *   { session, transport }        online, the hub answers
 *   { session, transport: null }  MatGame answers, but nobody is signed in: the pilot screen asks
 *   { session: null, transport }  the offline game
 *   null                          no connection, and `offline` is not given
 * An app never stays on the ground: without MatGame, or when the hub does not come up in time, it takes the offline game. The browser gets the error.
 * `outdated: true` comes with it when MatGame is there but wants a newer app (then also without a transport instead of null): only an update helps.
 *   guest   : the name under which the app signs in as a guest by itself
 *   online  : (session, path) → the transport to the hub of the game at `path`
 *   offline : () → the transport to the offline game
 */
export async function transportFor(context, { app, guest = null, online, offline = null }) {
    const alone = async error => {
        const outdated = isUpdateError(error) && { outdated: true };
        if (!offline) return outdated ? { session: null, transport: null, ...outdated } : null;
        const transport = offline();
        await transport.start();
        return { session: null, transport, ...outdated };
    };
    const { session, entry, problem } = context;
    if (problem || !entry) {
        if (app) return alone(problem);
        throw problem;
    }
    if (guest && !session.signedIn && session.guests) {
        try { await session.guest(guest); } catch (error) { return alone(error); }
    }
    if (!session.signedIn) return { session, transport: null };
    const transport = online(session, entry.path);
    try { await start(transport, app); }
    catch (error) {
        if (app) return alone(error);
        throw error;
    }
    return { session, transport };
}

/**
 * Whether the pilot file of this device (`profile`) goes to the other side of the game, without asking the pilot for it again. Only to one that has answered with
 * a `progress` without a pilot: the offline game, MatGame when the app found it by itself (`quiet`), and the guest the app signs in by itself. Whoever signs in
 * with an account for the first time is asked.
 */
export const takesPilotAlong = ({ progress, profile, offline, quiet, fixed, account }) =>
    !!progress && !progress.pilot && !!profile && (offline || quiet || (!!fixed && account?.isGuest === true));

/**
 * Whether MatGame has forgotten this device: an account flew here the last time (`last`), and now the app with one server has signed in as a new guest,
 * although nobody signed out. The progress waits in the account.
 */
export const forgotten = ({ fixed, last, account }) => !!fixed && last === 'account' && account?.isGuest === true;

/**
 * Whether the app with one server may look for it again by itself. Not while it is connected or connecting, and never while the pilot flies,
 * watches a film or changes the ship or the pilot file: a lobby or a flight would break off, a choice would be lost.
 */
export const looksAgain = ({ fixed, connecting, playing, screen, transport }) =>
    !!fixed && !connecting && !playing && !['hangar', 'profile', 'films'].includes(screen) && transport?.mode !== 'online';
