// The pilot file (callsign, avatar, ship) on this device. MatGame has the one that counts, except for what the pilot changed here and MatGame has not got yet.

/** The mark of a file that was changed before MatGame said who flies: it goes to whoever that is. No id of an account (they count from 1). */
const UNKNOWN = '?';

export class PilotFile {
    /** `store`: the localStorage of the page. */
    constructor(store) {
        this.store = store;
        this.current = JSON.parse(store.getItem('vectorwings.profile') ?? 'null');
        // the account that flies now, as far as MatGame has said it (flies)
        this.account = null;
        this.unsent = !!this.current && !!store.getItem('vectorwings.unsent');
    }

    /**
     * Who flies from now on, null until MatGame has said it. A file that waits for another account stays behind: this one has its own. In the browser
     * people sign in and out on the pages of MatGame, the game itself does not see it.
     */
    flies(account) {
        this.account = account?.id == null ? null : String(account.id);
        const owner = this.store.getItem('vectorwings.unsent');
        if (this.account && owner && owner !== UNKNOWN && owner !== this.account) this.wait(false);
    }

    /** From now on the pilot is this one: he said so here, or the other side of the game knows him. */
    set({ callsign, avatar, ship }) {
        this.current = { callsign, avatar, ship };
        this.store.setItem('vectorwings.profile', JSON.stringify(this.current));
    }

    /** The ship he flies, whatever he only looks at: the one of his `seat`, else the one of his file, else the last one chosen on this device. */
    ship(seat = null) {
        return seat?.ship ?? this.current?.ship ?? Number(this.store.getItem('vectorwings.ship') ?? 0);
    }

    /**
     * Hands the file to the other side of the game: the progress it answers with, null when it did not arrive. What MatGame did not get waits (`unsent`), also
     * over a restart. The offline game keeps a file of its own, which says nothing about the one of MatGame.
     */
    async send(transport) {
        const file = this.current;
        const progress = transport?.connected ? await transport.request('PUT', '/profile', file).catch(() => null) : null;
        // meanwhile he changed it again or signed out: then this answer is about an old one
        if (transport?.mode !== 'offline' && file === this.current) this.wait(!progress);
        return progress;
    }

    /** Whether the file waits for MatGame, and for whom. */
    wait(unsent) {
        this.unsent = unsent;
        if (unsent) this.store.setItem('vectorwings.unsent', this.account ?? UNKNOWN);
        else this.store.removeItem('vectorwings.unsent');
    }

    forget() {
        this.current = null;
        this.store.removeItem('vectorwings.profile');
        this.wait(false);
    }
}
