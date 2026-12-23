// Touch input owns both axes while a thumb is on the stick. Button contacts
// have independent lifetimes, even if a finger slides across another control.
export function installTouch(input, tapTime) {
    const controls = document.getElementById('touch-controls');
    const zone = document.getElementById('steer-zone');
    const stick = document.getElementById('stick');
    const knob = stick.firstElementChild;
    const contacts = new Map(), taps = new Set();
    const settings = {
        fixed: localStorage.getItem('vectorwings.touch.fixed') === '1',
        auto: localStorage.getItem('vectorwings.touch.auto') === '1',
        throttle: localStorage.getItem('vectorwings.touch.throttle') !== '0',
        speed: Math.max(60, Math.min(160, Number(localStorage.getItem('vectorwings.touch.speed')) || 100))
    };
    let drag = null, cancelCharge = false, centeredAt = -Infinity;
    const state = {
        x: 0, y: 0, throttle: undefined,
        get active() { return !!drag || contacts.size > 0; },
        get steering() { return !!drag || performance.now() - centeredAt < 360; },
        get autoFire() { return !!drag && settings.auto; },
        get cancelCharge() { return cancelCharge; },
        held(action) {
            for (const contact of contacts.values()) if (contact.action === action) return true;
            return false;
        },
        pulse: action => taps.has(action),
        // After a deliberate override, releasing the button must not re-engage
        // the opposite gear until the thumb has come back inside the gate.
        overrideThrottle() {
            if (!state.throttle) return;
            drag.overridden = true;
            state.throttle = undefined;
            delete stick.dataset.throttle;
        },
        get tilt() {
            for (const { side, start } of contacts.values()) {
                if (side && performance.now() - start > tapTime * 1000) return side;
            }
            return 0;
        },
        sampled() { taps.clear(); cancelCharge = false; },
        reset() {
            if (state.held('charge')) cancelCharge = true;
            center();
            for (const contact of contacts.values()) contact.button.classList.remove('held');
            contacts.clear();
            taps.clear();
        }
    };

    function sync() {
        zone.classList.toggle('fixed', settings.fixed);
        controls.classList.toggle('auto-fire', settings.auto);
        controls.classList.toggle('throttle-enabled', settings.throttle);
        for (const el of document.querySelectorAll('input[data-touch-setting]')) {
            const key = el.dataset.touchSetting;
            if (key === 'speed') {
                el.value = settings.speed;
                el.parentElement.querySelector('output').textContent = settings.speed + ' %';
            } else el.checked = settings[key];
        }
    }
    for (const panel of document.querySelectorAll('[data-touch-options]')) {
        panel.append(document.getElementById('touch-options').content.cloneNode(true));
        panel.addEventListener('input', event => {
            const el = event.target, key = el.dataset.touchSetting;
            if (!key) return;
            if (drag) center();
            settings[key] = key === 'speed' ? Number(el.value) : el.checked;
            localStorage.setItem('vectorwings.touch.' + key, String(Number(settings[key])));
            sync();
        });
    }
    sync();

    function center() {
        if (drag) centeredAt = performance.now();
        drag = null;
        state.x = state.y = 0;
        state.throttle = undefined;
        delete stick.dataset.ready;
        delete stick.dataset.throttle;
        stick.classList.remove('active');
        stick.style.transform = knob.style.transform = '';
    }

    function indicator(key, value) {
        if (stick.dataset[key] === value) return;
        if (value) stick.dataset[key] = value;
        else delete stick.dataset[key];
    }

    function steer(event) {
        if (event.pointerId !== drag?.id) return;
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        const reach = drag.radius * 100 / settings.speed;
        let lever = false, pitch = dy;
        if (settings.throttle) {
            // Screen up always means boost, even with inverted pitch. Starting
            // on the rim of a fixed stick still requires a deliberate push.
            const action = dy < 0 ? 'boost' : 'brake';
            // High sensitivity can reach full steering before the visible rim.
            // Leave that extra room available to hold a steep climb or dive.
            const rim = Math.max(reach, drag.radius, Math.sign(dy) * (drag.startY - drag.y));
            const extra = Math.max(20, Math.min(28, drag.radius * .5));
            const beyond = Math.abs(dy) - rim;
            const holding = drag.gear === action && beyond > extra * .55;
            if (!holding) drag.overridden = false;
            // Enter nearly vertically. Once engaged the full horizontal axis
            // is available for turning without dropping out of boost/brake.
            lever = holding || (Math.abs(dy) >= reach * .8 && Math.abs(dy) > Math.abs(dx) * 1.5);
            drag.gear = holding || (lever && beyond >= extra) ? action : undefined;
            state.throttle = drag.overridden ? undefined : drag.gear;
            indicator('ready', lever && !drag.gear ? action : undefined);
            indicator('throttle', state.throttle);
            if (drag.gear) pitch = 0;
            else if (lever && beyond > 0) pitch = Math.sign(dy) * reach * (1 - beyond / extra);
        }
        const length = Math.hypot(dx, pitch);
        // Beyond full travel the base follows the thumb. Reversing therefore
        // takes the same distance after a wide swipe as after a short one.
        // Keep the vertical origin stable through the extra throttle travel,
        // otherwise the base would swallow slow pushes one pixel at a time.
        if (!settings.fixed) {
            const follow = Math.max(0, length - reach) / (length || 1);
            drag.x += dx * follow;
            if (!lever) drag.y += dy * follow;
            stick.style.transform = `translate3d(${drag.x - drag.homeX}px,${drag.y - drag.homeY}px,0)`;
        }
        const u = Math.max(0, Math.min(1, (length - 4) / (reach - 4)));
        const strength = u * (.62 + .38 * u) / (length || 1);
        state.x = strength ? dx * strength : 0;
        state.y = strength && pitch ? -pitch * strength : 0;
        // The knob stays on the rim while the ship levels out.
        const knobY = lever && Math.abs(dy) >= reach ? Math.sign(dy) * Math.sqrt(Math.max(0, 1 - state.x ** 2)) : -state.y;
        knob.style.transform = `translate3d(${state.x * drag.radius}px,${knobY * drag.radius}px,0)`;
    }

    function begin(event) {
        if (!input.enabled || (event.pointerType === 'mouse' && event.button !== 0)) return false;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        input.mouse.reset();
        return true;
    }
    zone.addEventListener('pointerdown', event => {
        // A hybrid device may have a mouse connected. Keep normal mouse
        // flight available across the otherwise transparent steering zone.
        if (event.pointerType === 'mouse' || drag || !begin(event)) return;
        const rect = stick.getBoundingClientRect();
        const homeX = rect.left + rect.width/2, homeY = rect.top + rect.height/2;
        drag = {
            id: event.pointerId, homeX, homeY, radius: rect.width * .37, startY: event.clientY,
            x: settings.fixed ? homeX : event.clientX,
            y: settings.fixed ? homeY : event.clientY
        };
        stick.classList.add('active');
        steer(event);
    });
    zone.addEventListener('pointermove', steer);
    const ends = ['pointerup', 'pointercancel', 'lostpointercapture'];
    for (const type of ends) zone.addEventListener(type, event => {
        if (drag?.id === event.pointerId) center();
    });

    for (const button of controls.querySelectorAll('[data-action]')) {
        const action = button.dataset.action;
        const side = action === 'rollLeft' ? -1 : action === 'rollRight' ? 1 : 0;
        button.addEventListener('pointerdown', event => {
            if (!begin(event)) return;
            contacts.set(event.pointerId, { action, button, side, start: performance.now() });
            if (!side) taps.add(action);
            button.classList.add('held');
        });
        for (const type of ends) button.addEventListener(type, event => {
            const contact = contacts.get(event.pointerId);
            if (!contact) return;
            contacts.delete(event.pointerId);
            if (state.held(action)) return;
            button.classList.remove('held');
            if (type !== 'pointerup') {
                taps.delete(action);
                if (action === 'charge') cancelCharge = true;
            } else if (side && performance.now() - contact.start <= tapTime * 1000) {
                taps.add(action);
            }
        });
    }
    controls.addEventListener('contextmenu', event => event.preventDefault());
    window.addEventListener('resize', () => state.reset());
    return state;
}
