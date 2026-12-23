// The cursor of the menus, on a page made of plain objects.
import assert from 'node:assert/strict';
import test from 'node:test';

const listeners = {};
globalThis.addEventListener = (type, handler) => { listeners[type] = handler; };
globalThis.document = { activeElement: null };
const { Nav } = await import('../../src/client/ui/nav.js');

const field = name => ({
    name, dataset: {}, offsetParent: {}, classList: { add() {}, remove() {} }, revealed: 0,
    matches: selector => selector.includes('input'),
    closest: () => null,
    focus() { document.activeElement = this; },
    blur() { document.activeElement = null; },
    scrollIntoView() { this.revealed++; },
});
const screen = (...items) => ({ scrollTop: 0, querySelectorAll: () => items });

test('on a touch screen a text field waits for the tap, then the cursor of the menu stands on it', () => {
    const [name, password, elsewhere] = ['name', 'password', 'elsewhere'].map(field);
    const nav = new Nav();
    nav.lastDevice = 'touch';
    nav.screen(screen(name, password));
    assert.equal(nav.current, name);
    assert.equal(document.activeElement, null, 'the on-screen keyboard does not open by itself');

    document.activeElement = password;
    listeners.focusin({ target: password });
    assert.equal(nav.current, password);
    assert.equal(document.activeElement, password, 'the keyboard stays');

    listeners.focusin({ target: elsewhere });
    assert.equal(nav.current, password, 'a field that is not on this screen changes nothing');
});

test('under a finger a page opens at its top, the keys bring the first button into sight', () => {
    const [far, other] = ['far', 'other'].map(field);
    const nav = new Nav(), options = screen(far), menu = screen(other);
    nav.lastDevice = 'touch';
    options.scrollTop = 300;
    nav.screen(options);
    assert.equal(nav.current, far);
    assert.equal(options.scrollTop, 0, 'where the finger has left it the last time');
    assert.equal(far.revealed, 0, 'the title stays in sight');

    options.scrollTop = 120;
    nav.screen(options);
    assert.equal(options.scrollTop, 120, 'the same page with new buttons stays where it is');

    nav.lastDevice = 'keyboard';
    nav.screen(menu);
    nav.screen(options);
    assert.equal(far.revealed, 1);
});
