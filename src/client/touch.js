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
        speed: Math.max(60, Math.min(160, Number(localStorage.getItem('vectorwings.touch.speed')) || 100))
    };
    let drag = null, cancelCharge = false, centeredAt = -Infinity;
    const state = {
        x: 0, y: 0,
        get active() { return !!drag || contacts.size > 0; },
        get steering() { return !!drag || performance.now() - centeredAt < 360; },
        get autoFire() { return !!drag && settings.auto; },
        get cancelCharge() { return cancelCharge; },
        held(action) {
            for (const contact of contacts.values()) if (contact.action === action) return true;
            return false;
        },
        pulse: action => taps.has(action),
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
        stick.classList.remove('active');
        stick.style.transform = knob.style.transform = '';
    }

    function steer(event) {
        if (event.pointerId !== drag?.id) return;
        const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
        const length = Math.hypot(dx, dy);
        const reach = drag.radius * 100 / settings.speed;
        // Beyond full travel the base follows the thumb. Reversing therefore
        // takes the same distance after a wide swipe as after a short one.
        if (!settings.fixed) {
            const follow = Math.max(0, length - reach) / (length || 1);
            drag.x += dx * follow;
            drag.y += dy * follow;
            stick.style.transform = `translate3d(${drag.x - drag.homeX}px,${drag.y - drag.homeY}px,0)`;
        }
        const u = Math.max(0, Math.min(1, (length - 4) / (reach - 4)));
        const strength = u * (.62 + .38 * u) / (length || 1);
        state.x = strength ? dx * strength : 0;
        state.y = strength ? -dy * strength : 0;
        knob.style.transform = `translate3d(${state.x * drag.radius}px,${-state.y * drag.radius}px,0)`;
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
            id: event.pointerId, homeX, homeY, radius: rect.width * .37,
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
