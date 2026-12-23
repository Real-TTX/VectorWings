// The line over every screen: what just happened, for five seconds, or what still lasts.
const SHOWN = 5000;
/** A tap whose answer takes longer than this needs a word (milliseconds). */
const MOMENT = 600;

export class Notice {
    constructor(element) {
        this.element = element;
        this.lasting = '';
    }

    get text() { return this.element.textContent; }

    /** Nothing to read there at the moment but what lasts. */
    get free() { return this.text === this.lasting; }

    /** A message for five seconds, or until the next one when it `stays`. `kind`: 'info' or 'error'. Without a message the line goes back to what lasts. */
    show(message = '', stays = false, kind = 'info') {
        clearTimeout(this.timer);
        this.element.textContent = message || this.lasting;
        this.element.dataset.kind = message ? kind : 'error';
        if (message && !stays) this.timer = setTimeout(() => this.show(), SHOWN);
    }

    /** Takes `message` away, unless another one has taken its place. */
    done(message) {
        if (this.text === message) this.show();
    }

    /** Something begins that may take a while: `message` stands here from then on, unless there is another one or `told()`. Returns what ends it. */
    slow(message, told = () => false) {
        const timer = setTimeout(() => { if (this.free && !told()) this.show(message, true); }, MOMENT);
        return () => {
            clearTimeout(timer);
            this.done(message);
        };
    }

    /** What is wrong until further notice, '' when it is over. It has the line whenever nothing else does. */
    last(message) {
        if (message === this.lasting) return;
        const { free } = this;
        this.lasting = message;
        if (free) this.show();
    }
}
