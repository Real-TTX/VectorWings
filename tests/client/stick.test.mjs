import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../../src/client/input.js';
import { installTouch } from '../../src/client/touch.js';

// Use the game's actual pointer handlers and input sampler. Coordinates below
// are relative to the centre, with positive y towards the top of the screen.
function controller({ fixed = false, speed = 100, width = 124, enabled = true, auto = false } = {}) {
    function element(dataset = {}) {
        const listeners = {}, classes = new Set();
        return {
            dataset, style: {}, setPointerCapture() {}, append() {},
            classList: {
                add: key => classes.add(key), remove: key => classes.delete(key),
                toggle: (key, on) => on ? classes.add(key) : classes.delete(key),
                contains: key => classes.has(key)
            },
            addEventListener(type, fn) { listeners[type] = fn; },
            send(type, x = 0, y = 0, pointerId = 1) {
                listeners[type]({ currentTarget: this, target: this, pointerId, pointerType: 'touch',
                    clientX: x, clientY: -y, preventDefault() {} });
            }
        };
    }
    const buttons = ['fire', 'charge', 'boost', 'brake'].map(action => element({ action }));
    const deck = Object.assign(element(), { querySelectorAll: () => buttons });
    const stick = Object.assign(element(), { firstElementChild: element(),
        getBoundingClientRect: () => ({ left: -width/2, top: -width/2, width, height: width }) });
    const zone = element(), option = element({ touchSetting: 'throttle' });
    const elements = { 'touch-controls': deck, 'steer-zone': zone, stick, 'touch-options': { content: { cloneNode() {} } } };
    const saved = new Map([['vectorwings.touch.fixed', String(+fixed)], ['vectorwings.touch.speed', String(speed)],
        ['vectorwings.touch.auto', String(+auto)]]);
    if (!enabled) saved.set('vectorwings.touch.throttle', '0');
    globalThis.localStorage = { getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) };
    globalThis.document = { getElementById: id => elements[id], querySelectorAll: () => [option] };
    globalThis.window = element();
    const input = Object.assign(Object.create(Input.prototype), {
        enabled: true, keys: new Set(), pulses: new Set(), pad: () => null, rollHeld: { left: 0, right: 0 },
        mouse: { reset() {}, take: () => false, x: 0, y: 0, left: false, right: false }
    });
    input.touch = installTouch(input, .22);
    return {
        stick, option, deck, saved, input, reach: width * .37 * 100 / speed,
        start: (x, y) => zone.send('pointerdown', x, y),
        move: (x, y) => zone.send('pointermove', x, y),
        end: (type = 'pointerup') => zone.send(type),
        button: (action, held) => buttons.find(b => b.dataset.action === action).send(held ? 'pointerdown' : 'pointerup', 0, 0, 2),
        sample: () => input.sample(1/60)
    };
}

test('slow and single pushes past full pitch give level thrust with independent turning', () => {
    for (const fixed of [false, true]) for (const speed of [60, 100, 160]) for (const sign of [-1, 1]) {
        const { stick, reach, start, move, sample } = controller({ fixed, speed });
        const action = sign === 1 ? 'boost' : 'brake', rim = Math.max(reach, 124 * .37);
        start();
        for (let d = 0; d < reach; d++) move(0, d * sign);
        move(0, reach * sign);
        assert.equal(sample().y, sign);
        assert.equal(sample()[action], false);
        for (let d = reach; d <= rim; d++) move(0, d * sign);
        assert.equal(stick.dataset.ready, action);
        assert.equal(sample()[action], false);
        for (let d = 1; d <= 24; d++) move(0, (rim + d) * sign);
        assert.equal(sample()[action], true);
        assert.equal(stick.dataset.throttle, action);
        assert.equal(stick.dataset.ready, undefined);
        move(reach, (rim + 16) * sign);
        const turn = sample();
        assert.ok(turn[action] && turn.x > .99 && turn.y === 0);
        move(0, (rim + 8) * sign);
        assert.equal(sample()[action], false);
        move(0, 0);
        assert.equal(sample().y, 0);
        move(0, (reach + 60) * sign);
        assert.equal(sample()[action], true);
        move(0, 0);
        const back = sample();
        assert.ok(!back.boost && !back.brake && back.y === 0);
    }
});

test('a rim touch, a diagonal swipe or ordinary vertical travel does not change speed', () => {
    const { start, move, sample, input } = controller({ fixed: true, speed: 160 });
    input.invertY = true;
    start(0, 58);
    move(0, 61);
    assert.ok(!sample().boost && sample().y < 0);
    move(100, 100);
    assert.ok(!sample().boost && sample().x > .6);
    move(0, 88);
    assert.equal(sample().boost, true, 'boost is physical up even with inverted pitch');
    move(0, -25);
    assert.ok(!sample().boost && !sample().brake && sample().y > 0);
});

test('manual throttle overrides the opposite gesture without a surprise reversal on release', () => {
    const { start, move, sample, stick, button } = controller();
    start();
    move(0, 90);
    button('brake', true);
    assert.ok(sample().brake && !sample().boost);
    assert.equal(stick.dataset.throttle, undefined);
    button('brake', false);
    move(0, 91);
    assert.ok(!sample().brake && !sample().boost);
    move(0, 0);
    move(0, -92);
    assert.equal(sample().brake, true);
    button('boost', true);
    assert.ok(sample().boost && !sample().brake);
});

test('fire and LOCK still work while boosting, and contact loss clears all stick state', () => {
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'reset']) {
        const { start, move, end, button, sample, input, stick } = controller({ auto: true });
        start();
        move(0, 80);
        assert.ok(sample().fire && sample().boost);
        button('charge', true);
        const lock = sample();
        assert.ok(lock.charge && !lock.fire && lock.boost);
        button('charge', false);
        if (type === 'reset') input.reset();
        else end(type);
        const clear = sample();
        assert.ok(!clear.fire && !clear.boost && !clear.brake && clear.x === 0 && clear.y === 0);
        assert.equal(stick.dataset.throttle, undefined);
        assert.equal(stick.dataset.ready, undefined);
    }
});

test('the saved opt-out retains ordinary steering, and the toggle persists', () => {
    const { option, deck, saved, start, move, sample, end } = controller({ enabled: false });
    assert.equal(option.checked, false);
    start();
    move(0, -180);
    assert.ok(!sample().brake && sample().y === -1);
    end();
    option.checked = true;
    option.send('input');
    assert.equal(saved.get('vectorwings.touch.throttle'), '1');
    assert.ok(deck.classList.contains('throttle-enabled'));
    start();
    move(0, -80);
    assert.equal(sample().brake, true);
});
