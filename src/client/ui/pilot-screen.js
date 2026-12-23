// The pilot screen: who flies, and against which MatGame. In the app with one server it is KONTO: a guest gets an account or signs in with one.
// What it shows is decided in account.js, here are the buttons.
import { host, servers } from '../../VectorWings.Module/wwwroot/matgame/index.js';
import { accountName, accountView, leavesProgress, PARTS, SignIn } from './account.js';
import { NO_CONNECTION, plain } from '../words.js';

const $ = id => document.getElementById(id);

export class PilotScreen {
    constructor(app) {
        this.app = app;
        this.signIn = new SignIn();
        this.step = null;
        this.problem = '';
        this.working = false;
        $('account-create').onclick = () => this.begin('create');
        $('account-link').onclick = () => leavesProgress(app.session.account, app.progress) ? this.begin('ask') : this.link();
        $('account-confirm').onclick = $('link').onclick = () => this.link();
        $('account-cancel').onclick = () => this.cancel();
        $('account-logout').onclick = () => app.task(() => this.logout());
        $('account-delete').onclick = () => {
            this.begin('delete');
            // the cursor never waits on what cannot be undone
            app.nav.focus($('account-cancel'), false);
        };
        $('account-erase').onclick = () => app.task(() => this.erase());
        $('reconnect').onclick = () => app.attempt(() => this.reconnect());
        $('login').onclick = () => { location.href = '/Account/Login?returnUrl=%2Fvectorwings%2F'; };
        $('offline').onclick = () => app.task(async () => { await servers.select(null); await this.arrive(); });
        this.submit('guest', async ({ name }) => { await app.session.guest(name.value); await this.arrive(); });
        this.submit('server-form', async ({ server }) => { await servers.select(server.value); await this.arrive(); });
        this.submit('account-form', fields => this.create(fields));
    }

    submit(form, action) {
        $(form).onsubmit = event => {
            event.preventDefault();
            void this.app.task(() => action(event.target.elements));
        };
    }

    show() {
        const { app, signIn } = this;
        const { lead, hint, parts } = accountView({ app: host.isApp, fixed: app.fixed, connection: app.connection, account: app.session?.account,
            guests: app.session?.guests, step: this.step, waiting: signIn.waiting, code: signIn.code, working: this.working, problem: this.problem });
        $('account-lead').textContent = lead;
        $('account-lead').hidden = !lead;
        $('pilot-hint').textContent = hint;
        $('pilot-hint').classList.toggle('error', !!hint && hint === this.problem);
        for (const id of PARTS) $(id).hidden = !parts.includes(id);
        // the cursor of the menu may not stay on a button that went away
        if (app.screen === 'pilot' && !app.nav.items().includes(app.nav.current)) app.nav.screen($('screen-pilot'), app.nav.handlers);
    }

    begin(step) {
        this.step = step;
        this.problem = '';
        this.show();
    }

    /** Ends what the pilot has begun here. False when there was nothing, or when MatGame has it already: that goes on by itself, and he may leave. */
    cancel() {
        const begun = (!!this.step || this.signIn.waiting) && !this.working;
        this.signIn.cancel();
        this.step = null;
        this.problem = '';
        $('account-form').reset();
        if (begun) this.show();
        return begun;
    }

    /** Waits for MatGame, which can take half a minute in a bad network. The screen says so and has no buttons meanwhile. */
    async wait(action) {
        this.working = true;
        this.show();
        try { return await action(); }
        finally {
            this.working = false;
            this.show();
        }
    }

    /** Signs in with a code in the browser. The rest of the game stays free meanwhile, whatever the pilot does there ends the waiting. */
    link() {
        return this.app.attempt(async () => {
            this.step = null;
            if (!await this.signIn.run(this.app.session, () => this.show())) return;
            await this.arrive();
            const account = this.app.session?.account;
            if (account && !account.isGuest) this.app.notice(`Angemeldet als ${account.name}.`);
        });
    }

    /** The guest becomes an account: the same pilot, with everything flown so far. */
    async create({ loginName, password }) {
        const { app } = this, { session } = app;
        const name = accountName(app.pilot().callsign, session.account.name), login = loginName.value.trim(), secret = password.value;
        // the on-screen keyboard would cover the answer
        document.activeElement?.blur();
        try { await this.wait(() => this.upgrade(session, name, login, secret)); }
        catch (error) {
            // whoever has left the form meanwhile reads it in the line for everything else
            if (this.step !== 'create') throw error;
            this.problem = plain(error);
            this.show();
            // the cursor stands on the login name, unless MatGame does not like the password
            if (/password/i.test(error.field ?? '')) app.nav.focus($('account-form').elements.password, false);
            return;
        }
        app.accountName = session.account.name;
        app.remember(session.account);
        this.cancel();
        app.notice('Konto angelegt.');
    }

    async upgrade(session, name, login, secret) {
        try { await session.upgrade(name, login, secret); }
        catch (error) {
            // the account may exist although the answer got lost: then only MatGame knows
            await session.refresh().catch(() => {});
            if (session.account?.isGuest !== false) throw error;
        }
    }

    async logout() {
        const { app } = this;
        await this.wait(async () => {
            // the device forgets the account also when MatGame does not answer
            await app.session.logout().catch(() => {});
            app.forgetPilot();
            await app.change();
        });
        app.notice(app.transport?.mode === 'online' ? 'Abgemeldet. Du fliegst wieder als Gast.' : 'Abgemeldet.');
    }

    /** The account is gone for good, and the pilot flies on as a new guest. */
    async erase() {
        const { app } = this;
        await this.wait(async () => {
            await app.session.deleteAccount();
            this.step = null;
            app.forgetPilot();
            await app.change();
        });
        app.notice('Dein Konto ist gelöscht.');
    }

    /** Somebody else flies now, or on another server. The menu opens unless the pilot went on by himself, or KONTO has to say that only an update helps. */
    async arrive() {
        const { app } = this;
        await app.change();
        if (app.screen === 'pilot' && !(app.fixed && app.connection === 'outdated')) app.home();
    }

    async reconnect() {
        const { app } = this;
        await app.boot();
        if (app.screen !== 'pilot') return;
        if (app.connection === 'offline') app.notice(NO_CONNECTION, false, 'error');
        else if (app.connection !== 'outdated') app.home();
    }
}
