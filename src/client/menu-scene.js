// The living background of the menus: the squadron over the river canyon, and the hangar close-up of the chosen ship.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { THEMES } from './worlds/themes.js';
import { createWorld } from './worlds/index.js';
import { Rail } from './rail.js';
import { Level, LEVELS } from './level.js';
import { ShipView } from './render/actors.js';

// Show all three silhouettes. The widest wings need the farther station
// when the player is flying one of the more compact ships.
const FORMATIONS = [[0, 1, 2], [1, 2, 0], [2, 1, 0]];

/** Where the camera stands so that the ship turns where the page leaves room (flight.css .hangar and .profile-grid). `side` 1 is the hangar: left of the
    card. -1 is the pilot file: between the card and the portrait. There is less room there and on a phone lying on its side: farther away. On an upright
    screen the card is as wide as the page, the ship flies above it in the hangar and below the pilot file, which hangs from the top. */
export function hangarView(width, height, side) {
    const aspect = width / Math.max(1, height), file = side < 0;
    const phone = aspect > 1 && height <= 520, wide = phone || (aspect > 1 && width > 860);
    if (!wide) return file ? { shift: 0, back: 11, look: 14.6 + 2.4 / aspect } : { shift: 0, back: 8.5, look: 11.6 };
    if (file) return { shift: -3.1, back: 13, look: 13 };
    return phone ? { shift: 4.25 * aspect, back: 11.5, look: 13 } : { shift: 3.2, back: 8.5, look: 13 };
}

export class MenuScene {
    constructor(stage, key = 'river') {
        this.stage = stage;
        const def = LEVELS.missions.find(m => m.key === key) ?? LEVELS.missions[0];
        stage.setTheme(THEMES[def.key]);
        this.rail = new Rail(def.curve, 34);
        this.level = new Level({ ...def, props: def.props.filter(p => p[1] !== 'harbour') });
        this.world = createWorld(def.key, stage, { rail: this.rail, level: { ...this.level, grounds: [] }, field: LEVELS.arena });
        // Start on the approach to a sandstone arch, with clear water below.
        const arch = this.level.props.find(p => p.kind === 'arch');
        this.t = arch ? (arch.s - 145) / this.rail.speed : 40;
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        this.ships = FORMATIONS[0].map((design, slot) => new ShipView(stage, design, slot));
        this.hangar = null;
        this.shipDesign = 0;
        for (let i = 0; i < 40; i++) this.world.update(this.rail.speed * this.t - 30);
    }

    /** `side`: where the page leaves room for the ship, 1 on the left (the hangar), -1 on the right (the pilot file). */
    showHangar(design, slot = 0, side = 1) {
        this.shipDesign = design;
        this.side = side;
        if (this.hangar?.design !== design || this.hangar?.slot !== slot) {
            this.hangar?.dispose();
            this.hangar = new ShipView(this.stage, design, slot, { shadow: false });
            this.hangar.design = design;
            this.hangar.slot = slot;
        }
        this.mode = 'hangar';
        this.hangar.setVisible(true);
        for (const ship of this.ships) ship.setVisible(false);
    }

    showFlight(design = null) {
        this.mode = design == null ? 'flight' : 'formation';
        if (design != null && this.ships[0].design !== design) {
            FORMATIONS[design].forEach((model, slot) => {
                if (this.ships[slot].design === model) return;
                this.ships[slot].dispose();
                this.ships[slot] = new ShipView(this.stage, model, slot);
            });
        }
        this.hangar?.setVisible(false);
        for (const ship of this.ships) ship.setVisible(true);
    }

    tick(dt) {
        if (this.mode === 'formation') {
            this.formation(this.reducedMotion.matches ? 0 : dt);
            return;
        }
        this.t += dt;
        const t = this.t, rail = this.rail;
        const s = rail.speed * t;
        const formation = [[0, 12, 0], [-8, 15, -6], [8, 10, -7]];
        this.ships.forEach((ship, i) => {
            const [fx, fy, fd] = formation[i];
            const x = fx + Math.sin(t * .6 + i * 2) * 3, y = fy + Math.sin(t * .45 + i) * 1.5;
            const p = rail.toWorld(s + fd, x, y, new Vector3());
            ship.place(p, rail.heading(s + fd) + Math.cos(t * .6 + i * 2) * .1, Math.cos(t * .45 + i) * -.05, -Math.cos(t * .6 + i * 2) * .35, 0, 0);
        });
        let eye, look, roll = 0;
        if (this.mode === 'hangar' && this.hangar) {
            const p = rail.toWorld(s + 6, 0, 13, new Vector3());
            const spin = t * .35;
            const cycle = t % 8;
            const thrust = cycle < 1.4 ? -1 : cycle > 2.4 && cycle < 3.8 ? 1 : 0;
            this.hangar.place(p, rail.heading(s) + spin, Math.sin(t * 1.2) * .08, Math.sin(t) * .21, null, thrust);
            const view = hangarView(innerWidth, innerHeight, this.side);
            eye = rail.toWorld(s + 6 - view.back, view.shift, 14.6, new Vector3());
            look = rail.toWorld(s + 6, view.shift, view.look, new Vector3());
        } else {
            const a = Math.sin(t * .07) * .9;
            eye = rail.toWorld(s - 18 + Math.cos(a) * 4, Math.sin(a) * 16, 17 + Math.sin(t * .1) * 3, new Vector3());
            look = rail.toWorld(s + 20, Math.sin(a) * 4 - 4, 11, new Vector3());
            roll = Math.sin(t * .07) * .04;
        }
        this.stage.view(eye, look, roll, 1);
        this.world.update(s - 30, t);
    }

    // Keep the near ship framed beside the main menu throughout the banking
    // turn. The pilots ahead have their own spacing, altitude and boost cycles.
    formation(dt) {
        this.t += dt;
        const t = this.t, rail = this.rail, s = rail.speed * t;
        // Same breakpoint as the two-column controls in navigation.css.
        const aspect = innerWidth / Math.max(1, innerHeight), portrait = aspect <= 1.1;
        const sweep = .43 * t - 2.45, climb = .62 * t + .3;
        const turn = Math.sin(sweep), lift = Math.sin(climb);
        const leader = rail.toWorld(s, turn * 3.2, 10.1 + lift * 1.7);
        const bank = turn * .29 + Math.cos(.91 * t - .8) * .069;
        const thrust = .13 + .65 * Math.max(0, Math.cos(t * .81)) ** 6;
        this.ships[0].place(leader, rail.heading(s) + Math.cos(sweep) * .04,
            -Math.cos(climb) * .031, bank, 0, thrust);

        // Field of view is fixed on the short side. Offset the lens along its
        // local axes to compose the portrait and landscape shots independently.
        const depth = 11.6 + Math.sin(t * .36) * .64;
        const width = portrait ? 11.5 + aspect * 6.7 : Math.max(21.3, aspect * 12.7);
        const height = width / aspect;
        const fov = 2 * Math.atan(Math.min(width, height) / (2 * depth));
        const yaw = rail.heading(s) + (portrait ? .099 : .035) + Math.sin(t * .27 - .4) * .092;
        const pitch = .208 + Math.sin(t * .49) * .055 + (portrait ? Math.atan(.19 * height / depth) : 0);
        const roll = .075 * bank;
        const rotation = Quaternion.RotationYawPitchRoll(yaw, pitch, roll);
        const offset = (x, y, d) => new Vector3((x - .5) * width * d / depth, (.5 - y) * height * d / depth, d)
            .applyRotationQuaternionInPlace(rotation);
        const xFocus = (portrait ? .532 : .668) + turn * .012;
        const yFocus = portrait ? .31 - .008 * lift : .463 - .014 * lift;
        const eye = leader.subtract(offset(xFocus, yFocus, depth));
        this.stage.view(eye, eye.add(offset(.5, .5, depth)), roll, fov);

        // A wider lens brings the wingmen closer to the camera so the
        // formation keeps inside the river banks even on ultra-wide displays.
        for (const side of [-1, 1]) {
            const phase = t * .58 + side * 1.8;
            const d = depth + (14 + side * 3.5 + 2.8 * Math.cos(phase)) * Math.min(1, 21.3 / width);
            const x = (portrait ? .515 + side * .305 : .692 + side * .164 * Math.min(1, 32 / width)) + Math.cos(phase * .73) * .018;
            const y = portrait ? (side < 0 ? .231 : .21) + .011 * Math.sin(phase) - side * bank * .061
                : (side < 0 ? .248 : .282) + Math.sin(phase * 1.17) * .02 - side * bank * .054;
            const p = eye.add(offset(x, y, d));
            const thrust = .18 + .62 * Math.max(0, -Math.sin(phase)) ** 4;
            this.ships[side < 0 ? 1 : 2].place(p, rail.heading(s + d - depth) - Math.sin(phase * .73) * .036,
                Math.cos(phase * 1.17) * .041, Math.sin(phase) * .4 + bank * .34, 0, thrust);
        }
        this.world.update(s - 30, t);
    }

    dispose() {
        this.world.dispose();
        for (const ship of this.ships) ship.dispose();
        this.hangar?.dispose();
    }
}
