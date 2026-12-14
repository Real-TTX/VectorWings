// Boss 3 · Trägerfregatte: a capital ship that warps in ahead of the squadron. Phase 1 four deck turrets,
// phase 2 the hangar door in the bow (missiles and flak), phase 3 the bridge core behind its armour shells.
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Geo } from '../render/kit.js';
import { DRONE_BASE } from '../level.js';
import { BossBase, ease, every } from './base.js';

const GRAPHITE = '#181e34', VOID = '#090f23', KEEL = '#2c3651', STEEL = '#425572', SILVER = '#8598af', FROST = '#ccddee';
const CORAL = '#f6372b', RUBY = '#9b1d32', BRASS = '#ffae32', ICE = '#6adffe';
const TURRETS = [[-8, 3.4, 11], [8, 3.4, 11], [-14, 3.8, -4], [14, 3.8, -4]];
const HALF_PI = Math.PI / 2;

// Inset top face, bright bevel and shadowed skirt. Outline lies in the XZ plane.
function panel(g, outline, y, depth, face, rim, edge = GRAPHITE) {
    const n = outline.length;
    const cx = outline.reduce((s, p) => s + p[0], 0) / n;
    const cz = outline.reduce((s, p) => s + p[1], 0) / n;
    const inside = [cx, y - depth * .5, cz];
    const top = outline.map(([x, z]) => [x * .88 + cx * .12, y, z * .88 + cz * .12]);
    const shoulder = outline.map(([x, z]) => [x, y - depth * .28, z]);
    const base = outline.map(([x, z]) => [x, y - depth, z]);
    g.poly(top, face, inside).poly(base, edge, inside);
    for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        g.quad(top[i], top[j], shoulder[j], shoulder[i], rim, inside);
        g.quad(shoulder[i], shoulder[j], base[j], base[i], edge, inside);
    }
}

// The landing strip sits in a trench between two armoured launch rails.
function flightDeck(g, lamps) {
    g.loft([
        { z: -28, w: 29, h: 8, y: -1 }, { z: -19, w: 40, h: 10, y: -1 },
        { z: -5, w: 38, h: 9, y: -1 }, { z: 12, w: 28, h: 8, y: -.6 },
        { z: 21, w: 19, h: 7.2, y: -.3 }
    ], 6, KEEL, { twist: 0, colors: (r, f) => [STEEL, GRAPHITE, STEEL, GRAPHITE, VOID, GRAPHITE][f] });
    g.box(0, .9, 5, 12.5, 4.9, 37, GRAPHITE, { top: VOID });
    g.box(0, -2.96, 20, 13.8, 1, 10.8, GRAPHITE, { top: STEEL, tx: 1.16, tz: 1.04 });
    g.box(0, 2.67, 20, 14.5, 1.42, 10.8, STEEL, { top: KEEL, tx: .88 });
    for (const x of [-3.35, 0, 3.35]) {
        g.box(x, -.5, 23.54, 3.19, 4.25, .31, VOID);
        g.box(x, -2.39, 24.49, 2.79, .19, 1.74, GRAPHITE);
        for (const y of [-1.76, -.53, .7]) g.box(x, y, 23.71, 2.51, .38, .08, KEEL);
    }
    for (let i = 0; i < 6; i++) {
        const z = -4.5 + i * 5.3;
        g.box(0, 3.43, z, 9.6, .18, 5.15, KEEL, { top: i % 2 ? '#37455a' : '#414d63' });
        if (i < 4) g.box(0, 3.54, z, .24, .04, 3.5, SILVER);
    }
    g.mirror(b => {
        b.box(5.33, 3.47, 7.5, 1, .31, 31.7, STEEL, { tx: .65 });
        b.box(4.25, 3.55, 8, .14, .06, 30, BRASS);
        for (const z of [1, 6, 11, 16, 21]) {
            b.box(3.88, 3.54, z, .32, .05, 2.2, FROST);
            b.box(5.33, 3.62, z, .88, .18, 2, VOID);
        }
        for (const z of [15.7, 18.4]) {
            b.plate([[.02, z], [2.4, z - 1.6], [2.4, z - .4], [.02, z + 1.2]], .04, FROST, { y: 3.56 });
        }
        for (let i = 0; i < 6; i++) b.box(.4 + .62 * i, 3.55, 21.9, .34, .05, 1.8, i === 0 ? BRASS : SILVER);
        // Forecastle and split bow armour. The tips project beyond the doors.
        b.loft([
            { z: -7, x: 10, w: 14, h: 9, y: -.6 }, { z: 12, x: 9.5, w: 9.4, h: 7.8, y: -.45 },
            { z: 23, x: 9.1, w: 7.3, h: 7.8, y: -.6 }, { z: 28.5, x: 9.4, w: 4.2, h: 4.8, y: -.95 }
        ], 8, VOID, { colors: (r, f) => [GRAPHITE, KEEL, STEEL, KEEL, GRAPHITE, VOID, GRAPHITE, VOID][f] });
        panel(b, [[6, 7], [6.8, .5], [12.5, -2], [15, 2], [12, 12.8], [7, 14]], 3.4, 1.55, STEEL, SILVER);
        panel(b, [[5.97, 13.8], [12.5, 13.3], [12.1, 19.5], [9.4, 23], [6, 21.4]], 3.85, 1.25, SILVER, FROST);
        b.at({ x: 8.82, y: 3.89, z: 16.7, yaw: .46 }, c => {
            c.box(0, 0, 0, 1.66, .08, 3.85, STEEL);
            for (const z of [-1.14, 0, 1.14]) c.box(0, .06, z, 1.24, .12, .48, GRAPHITE);
        });
        b.at({ x: 9.15, y: 2.9, z: 24, pitch: .31 }, c => {
            panel(c, [[-3, -2.8], [.4, -4.4], [3.3, -3.2], [1.9, 4.5], [-2.1, 3.6]], .88, 1.6, STEEL, SILVER);
            c.box(.12, .91, -.7, 2.45, .09, 4.2, VOID);
            for (let i = 0; i < 4; i++) c.box(.12, 1.01, -2.25 + i, 2.18, .18, .44, KEEL);
        });
        b.box(9.4, -.95, 28.4, 3.6, 2.9, .55, KEEL, { front: VOID, tx: .82 });
        b.box(9.4, -.96, 28.72, 1.1, 2.65, .25, STEEL, { tx: 1.65 });
        b.at({ x: 13.6, y: -.4, z: 12, yaw: -.12 }, c => {
            panel(c, [[-1.6, -12], [1.5, -12], [2.25, -5], [1.1, 9], [-1, 14]], 1.6, 3.2, STEEL, SILVER);
            c.box(1.55, -.34, -.7, 1.41, 2.7, 15, GRAPHITE, { tx: 1.33, tz: .78 });
            for (const z of [-6.4, -2.55, 1.3, 5.15]) {
                c.box(2.33, -.31, z, .46, 2.21, 3.26, KEEL, { top: SILVER, shiftZ: -.91 });
                c.box(2.58, -.52, z, .1, .84, 3.2, RUBY, { shiftZ: -.37 });
            }
        });
    });
    lamps.mirror(l => {
        for (const z of [1, 6, 11, 16, 21]) l.box(5.33, 3.73, z, .36, .12, 1.18, z > 18 ? BRASS : ICE);
        for (const x of [8.14, 10.66]) l.box(x, -.95, 28.74, .34, 1.86, .18, ICE);
        l.box(9.4, -1.6, 28.9, .65, .28, .18, BRASS);
        for (const x of [.43, 1.4, 2.37, 4.65, 5.62]) l.box(x, 2.54, 25.44, .64, .25, .12, ICE);
    });
}

// Slotted outriggers carry the aft drives. Their swept fins frame the bridge in the chase view.
function outriggers(g, lamps) {
    g.mirror(b => {
        panel(b, [[5, 0], [5, -23], [16, -24], [20, -14], [18, -.4], [12, 3]], 3.75, 2, KEEL, STEEL);
        panel(b, [[6, -6], [10, -5], [11.4, 1.3], [7, 3.4], [6, 2.6]], 4.17, 1.2, SILVER, FROST);
        b.plate([[7, -4.1], [9.58, -3.2], [9.97, -1.62], [7, -2.36]], .09, KEEL, { y: 4.21 });
        for (const x of [7.28, 8.05]) b.box(x, 4.21, .03, .48, .1, 1.56, STEEL);
        for (const z of [-10.2, -13.1, -16]) b.box(13.5, 4, z, 6.4, .94, 2.3, GRAPHITE, { top: STEEL, tx: .79, tz: .74 });
        b.at({ x: 20.5, z: -17, yaw: -.34 }, s => {
            s.box(0, .1, 0, 12, 4.8, 10, KEEL, { top: STEEL, tx: .84, tz: .74 });
            for (const z of [-3, 0, 3]) s.box(0, 2.38, z, 11, .8, .88, GRAPHITE, { top: SILVER });
        });
        b.at({ x: 22.4, z: -15, yaw: -.1 }, s => {
            s.loft([
                { z: -15, w: 5.8, h: 5.8 }, { z: -11, w: 8.6, h: 8.6 },
                { z: 2, w: 8.6, h: 8.6 }, { z: 14, w: 5.8, h: 5.8 }, { z: 17, w: 2.3, h: 2.3 }
            ], 8, VOID, { colors: (r, f) => f === 1 ? KEEL : f === 7 || f === 3 ? VOID : r === 3 ? SILVER : GRAPHITE });
            panel(s, [[-3.1, -12], [3, -12], [4.1, 5], [.5, 12], [-2.7, 8]], 4.65, 2.5, STEEL, SILVER);
            s.at({ y: 4.4, z: 10, pitch: .27 }, c => {
                panel(c, [[-2.95, -2], [2.88, -3], [1.37, 5.4], [-1.4, 6.5]], .93, 2.1, SILVER, FROST);
                for (const z of [0, 1.2]) c.box(0, .95, z, 3.8, .12, .63, RUBY);
            });
            for (let i = 0; i < 5; i++) s.box(4, .3, -.75 - i * 2.4, .86, 4.9, 1.1, KEEL, { top: SILVER, shiftZ: -1 });
            s.at({ x: 2.5, y: 3, z: -7, roll: -.47 }, f => {
                f.box(0, 5.6, 0, 3.4, 12, 13, STEEL, { front: SILVER, top: FROST, tx: .35, tz: .18, shiftZ: -9 });
                f.box(0, 4, 1.45, 3.6, 8.1, 12, KEEL, { front: RUBY, tx: .57, tz: .4, shiftZ: -5.5 });
                f.box(0, 1, 2.35, 4.4, 5, 11, GRAPHITE, { front: STEEL, tx: .7, tz: .7, shiftZ: -3.2 });
                for (const y of [2.4, 4, 5.6]) f.box(0, y, 7.5 - y * 1.12, 3.68 - y * .21, .54, 2, KEEL, { front: SILVER, shiftZ: -.6 });
            });
            s.at({ x: 1.8, y: -3, z: -8, roll: .64 }, f =>
                f.box(0, -4, 0, 1, 8, 3, GRAPHITE, { front: STEEL, tx: 3, tz: 4, shiftZ: 5 }));
        });
    });
    lamps.mirror(l => l.at({ x: 22.4, z: -15, yaw: -.1 }, s => {
        s.box(0, 0, 17.1, 1.34, 1.34, .18, ICE);
        s.box(3.76, 0, 4.3, .68, .68, 6, ICE);
        s.box(7.7, 13.4, -16, .6, .53, .9, CORAL);
        for (let i = 0; i < 4; i++) s.box(1.8, 4.7, -7 + i * 2, .52, .12, 1.1, ICE);
    }));
}

function tower(g, lamps) {
    g.box(0, 4.2, -16.7, 18, 3.9, 15, GRAPHITE, { top: STEEL, front: KEEL, tx: .74, tz: .8 });
    g.box(0, 9.2, -16.6, 12, 10.1, 10.4, KEEL, { tx: .78, tz: .86 });
    g.at({ y: 9.5, z: -11.2, pitch: HALF_PI }, b => {
        b.cylinder(0, .3, 0, 4.28, 1.28, 12, STEEL, { top: VOID, radiusTop: 3.87 });
        b.cylinder(0, 1, 0, 3.15, .55, 12, RUBY, { top: GRAPHITE });
    });
    g.mirror(b => {
        b.box(6.7, 9.8, -15.7, 4, 12, 9.4, STEEL, { top: SILVER, tx: .56, tz: .62, shiftX: -.75, shiftZ: -2 });
        for (const z of [-18, -15, -12]) b.box(7.85, 7.5, z, 2.4, 7.3, 1.75, KEEL, { top: SILVER, tx: .6, shiftZ: -2 });
        b.box(5.5, 9.6, -11.7, 2, 8, 3.2, GRAPHITE, { top: SILVER, tx: .64 });
        for (let i = 0; i < 4; i++) b.box(5.46, 7.3 + i * 1.18, -10.04, 1.82, .64, .4, STEEL, { top: SILVER });
    });
    // The bridge roof shades two narrow banks of illuminated windows.
    g.box(0, 13.74, -15.2, 13, 1.8, 9, KEEL, { front: STEEL, tx: 1.55, tz: 1.24 });
    g.box(0, 15.43, -15.2, 17.4, 1.8, 10.3, VOID);
    panel(g, [[-10.9, -18.1], [-7.8, -21.4], [7.8, -21.4], [10.9, -18.1],
        [9.5, -10], [4.1, -8.7], [-4.1, -8.7], [-9.5, -10]], 17.76, 1.64, SILVER, FROST, STEEL);
    g.box(0, 18.5, -17.2, 9.5, 2.2, 6, KEEL, { top: SILVER, front: STEEL, tx: .64, tz: .73 });
    g.cylinder(0, 20, -17.6, 2.6, 1.4, 8, GRAPHITE, { radiusTop: 1.9 });
    g.mirror((b, side) => {
        b.box(8.82, 16.3, -15.7, 3.35, 4.1, 7.3, STEEL, { tx: .58, top: SILVER, tz: .6, shiftZ: -1 });
        const height = side > 0 ? 8.2 : 5.3;
        b.box(8.82, 18 + height * .5, -16.6, .77, height, 1.15, KEEL, { front: SILVER, tx: .26, tz: .5 });
        b.box(8.82, 19.2, -16.6, 1.6, 3.3, 2.7, GRAPHITE, { front: STEEL, tx: .72, tz: .54 });
        lamps.box(side * 8.82, 18 + height, -16.6, .44, .63, .49, CORAL);
        for (let i = 0; i < 6; i++) {
            lamps.box(side * (.62 + i * 1.13), 15.61, -9.97, .86, .57, .22, i === 4 ? '#387eae' : ICE);
            lamps.box(side * (.62 + i * 1.13), 15, -9.97, .86, .21, .22, '#597eb9');
        }
    });
}

function sensorArray() {
    const g = new Geo({ seed: 58 });
    g.cylinder(0, .08, 0, 1.24, 2, 8, STEEL, { radiusTop: .92, top: SILVER });
    g.mirror(b => {
        b.box(2.92, .74, 0, 6, 1.72, 1.33, KEEL, { top: SILVER, front: GRAPHITE, tx: .81, shiftX: .86 });
        for (const y of [.36, 1.08]) b.box(3.57, y, .73, 4.3, .31, .12, FROST);
    });
    return g;
}

function sentry(side) {
    const g = new Geo({ seed: 84 });
    g.box(0, 0, 0, 4.52, 2.33, 3.88, RUBY, { top: CORAL, front: GRAPHITE, tx: .76, tz: .74, shiftZ: -.26 });
    g.box(0, 1.14, -.45, 2.26, .44, 2.46, KEEL, { top: STEEL, tx: .88 });
    g.box(.52 * side, 1.37, -.45, .34, .06, 2.18, BRASS);
    g.mirror(b => {
        b.box(2.07, -.27, -.72, .43, 1.91, 1.76, GRAPHITE, { top: STEEL, tx: .74, shiftX: -.29 });
        for (const z of [-1.17, -.5]) b.box(2.2, -.28, z, .24, 1.26, .28, SILVER, { shiftX: -.24 });
        b.box(1.7, -.1, 1.16, 1.45, 2.74, 2.09, RUBY, { top: CORAL, front: CORAL, tx: .65, shiftX: -.41, tz: .6 });
        b.box(1.46, 1.31, 1.01, .4, .11, .83, BRASS);
        b.at({ x: .79, y: -.22, z: 1, pitch: HALF_PI }, c => {
            c.cylinder(0, 1.6, 0, .59, 2.5, 8, KEEL, { radiusTop: .4, top: VOID });
            c.cylinder(0, 2.53, 0, .56, .42, 8, SILVER, { top: GRAPHITE });
        });
    });
    return g;
}

export class Frigate extends BossBase {
    constructor(stage, def) {
        super(stage, def);
        const root = this.root;
        const hull = new Geo({ vary: .036, seed: 71 });
        const lamps = new Geo({ vary: 0 });
        flightDeck(hull, lamps);
        outriggers(hull, lamps);
        tower(hull, lamps);
        this.radar = this.mesh(sensorArray(), 'frigate-radar', root);
        this.radar.position.set(0, 21.1, -17.6);

        // A disabled turret leaves a dark circular well in the flight deck.
        this.turrets = TURRETS.map(([x, y, z], i) => {
            const node = this.node('turret' + i, root, new Vector3(x, y, z));
            hull.cylinder(x, y - .2, z, 2.92, .88, 10, GRAPHITE, { top: SILVER, radiusTop: 2.5 });
            hull.cylinder(x, y + .24, z, 2.18, .16, 10, VOID);
            const head = this.node('turret-head' + i, node, new Vector3(0, 1.6, 0));
            const emitter = this.mesh(sentry(Math.sign(x)), 'turret-head', head);
            const eye = new Geo({ vary: 0 });
            eye.box(0, .65, 1.75, 2.4, .58, .36, '#ff8317');
            eye.box(0, .65, 1.95, 1.3, .38, .11, '#fff1aa');
            eye.mirror(b => b.box(.79, -.22, 3.87, .43, .43, .14, '#ff4126'));
            const lens = this.glowMesh(eye, 'turret-eye', emitter, '#ffab79', 1.25);
            this.part(i, node, 2.6, new Vector3(0, 1.6, 0));
            return { node, head, emitter, lens };
        });
        this.mesh(hull, 'frigate-hull', root, stage.flatShiny);
        this.mesh(lamps, 'frigate-windows', root, stage.unlit);
        this.hot = stage.glowMaterial('#ffecb4', 1.56);
        this.idle = this.turrets[0].lens.material;

        // Bow doors retract into the outriggers, revealing three lit launch slots.
        this.hangar = this.node('hangar', root, new Vector3(0, -.6, 24.1));
        const mouth = new Geo({ vary: 0 });
        for (const x of [-3.35, 0, 3.35]) {
            mouth.box(x, .12, -.46, 2.9, 3.81, .25, '#b42c11');
            mouth.box(x, .12, -.27, 2.41, 3.13, .2, '#fa5422');
            mouth.box(x, .12, -.1, 1.52, 2.4, .23, '#ffcb63');
            mouth.box(x, .12, .06, .56, 2.09, .2, '#fff6db');
        }
        this.hangarGlow = this.glowMesh(mouth, 'hangar-glow', this.hangar, '#ffbf93', 1.13);
        this.doors = [-1, 1].map(side => {
            const door = this.node('door', this.hangar, new Vector3(side * 2.85, 0, .1));
            const g = new Geo({ vary: .03, seed: 90 });
            g.at({ sx: side }, b => {
                b.box(0, 0, 0, 5.7, 4.6, .6, KEEL, { front: GRAPHITE });
                b.at({ pitch: HALF_PI }, f => panel(f, [[-2.7, -2.07], [1.73, -2.07], [2.67, -1.03], [2.67, 1.87],
                    [-2.7, 1.87]], .83, .67, STEEL, SILVER));
                for (const sign of [-1, 1]) b.at({ pitch: HALF_PI, sz: sign },
                    f => f.plate([[-.1, 0], [.98, 0], [-.88, 1.52], [-1.96, 1.52]], .11, BRASS, { y: .9 }));
                for (const x of [1.46, 2.14]) b.box(x, -.12, .87, .38, 2.78, .21, GRAPHITE);
            });
            this.mesh(g, 'door', door, stage.flatShiny);
            return { door, side };
        });
        this.part(4, this.hangar, 4.2, new Vector3(0, 0, .4));

        // Bridge shutters unfold like a pair of wings. The segmented collar spins up before a pulse.
        this.coreNode = this.node('core', root, new Vector3(0, 9.5, -10.6));
        const core = new Geo({ vary: 0 });
        core.ico(0, 0, 1, 2.03, '#ff5a0d', { detail: 1, sz: .74 });
        core.ico(0, 0, 1.86, 1.37, '#ffbe37', { detail: 1, sz: .67 });
        core.ico(0, 0, 2.56, .82, '#fffdeb', { sz: .56 });
        const collar = new Geo({ vary: .035, seed: 93 });
        for (let j = 0; j < 8; j++) {
            const roll = j * Math.PI / 4;
            collar.at({ roll }, b => b.box(0, 2.39, 1.36, 1.69, .79, 2.17, STEEL, { front: SILVER, tx: 1.25, tz: .72 }));
            core.at({ roll }, b => b.box(0, 2.39, 2.44, 1.43, .32, .26, '#ffab35'));
        }
        this.rotor = this.mesh(collar, 'core-collar', this.coreNode);
        this.coreMesh = this.glowMesh(core, 'frigate-core', this.rotor, '#ffb987', 1.36);
        this.shells = [-1, 1].map(side => {
            const hinge = this.node('shell', root, new Vector3(side * 3.6, 9.5, -10.9));
            const g = new Geo({ vary: .04, seed: 95 });
            g.at({ sx: side, pitch: HALF_PI }, b => {
                panel(b, [[-3.59, -3.48], [-1.6, -3.48], [.45, -1.68], [.45, 1.62], [-1.54, 3.42],
                    [-3.59, 3.42]], 3.35, 1.75, STEEL, SILVER);
                panel(b, [[-3.35, -2.83], [-.21, -1.3], [-.21, .1], [-3.35, 2.82]], 3.61, .54, GRAPHITE, KEEL);
                b.plate([[-3.4, .36], [-.53, -1.03], [-3.4, 1.95]], .12, BRASS, { y: 3.67 });
            });
            this.mesh(g, 'shell', hinge, stage.flatShiny);
            return { hinge, side };
        });
        this.part(5, this.coreNode, 3.0);
        this.coreArmor = this.shield(this.coreNode, 4.0, new Vector3(0, 0, 1));

        // Hull spheres below the deck: they stop lasers and ram ships, the parts stick out above/in front.
        for (const [x, z, r] of [[0, 14, 5.5], [-9, 4, 5.5], [9, 4, 5.5], [0, 4, 5.5], [-14, -10, 5.5], [0, -10, 5.5], [14, -10, 5.5], [-12, -22, 5], [0, -22, 5], [12, -22, 5]])
            this.shield(this.node('hull', root, new Vector3(x, -2.2, z)), r, Vector3.Zero(), this.hull);
        this.shield(this.node('tower', root, new Vector3(0, 9, -17.5)), 5.2);
        this.applyScale(1.5);
        this.lastIntro = null;
    }

    pose(info) {
        const { rail, sRail, introU, fightT, phase, phaseT, hp, downT } = info;
        // The room enables the new target 1.5 s before the first attack.
        const opening = info.opening;
        let d = 92, x = 0, y = -6, roll = 0, pitch = .3, yaw = .38, stretch = 1;
        if (introU !== null) {
            const warp = ease(introU / .35);
            d = 900 - 808 * warp;
            stretch = 1 + 7 * (1 - warp) * (1 - warp);
            const turn = ease((introU - .35) / .45);
            yaw = .38 * turn;
            pitch = .3 * turn;
            roll = Math.sin(introU * 6) * .06 * (1 - turn);
            y = -6 - 3 * (1 - turn);
        } else {
            d = 92 + Math.sin(fightT * .3) * 6;
            x = Math.sin(fightT * .25) * 8;
            y = -6 + Math.sin(fightT * .4) * 2;
            roll = Math.sin(fightT * .2) * .08;
            yaw = .38 + Math.sin(fightT * .15) * .14;
            if (phase >= 2) {
                d = 92 - 12 * ease(phaseT / 2) + Math.sin(fightT * .5) * 5;
                roll += Math.sin(fightT * .7) * .06;
                x = Math.sin(fightT * .35) * 10;
            }
        }
        if (downT >= 0) {
            y -= downT * downT * 1.6;
            roll += downT * .16;
            pitch += downT * .08;
        }
        this.placeOnRail(rail, sRail, d, x, y, yaw, pitch, roll);
        const s = this.scale ?? 1;
        this.root.scaling.set(s, s, s * stretch);
        this.radar.rotation.y = this.stage.time * 1.36;
        for (const [i, t] of this.turrets.entries()) {
            t.node.setEnabled(hp[i] > 0);
            t.head.rotation.y = Math.sin((fightT ?? 0) * 1.1 + i * 1.7) * .5;
            // Recoil only the visible upper assembly. Attack origins stay on the original node.
            const volley = (phaseT - i * .7 + 2.8) % 2.8;
            const firing = introU === null && phase === 0 && volley < .45;
            const recoil = firing ? 1 - ease(volley % .15 / .15) : 0;
            t.emitter.position.z = -.55 * recoil;
            t.emitter.rotation.x = -.12 * recoil;
            t.lens.material = recoil > .42 || this.parts[i].hit > 0 ? this.hot : this.idle;
            this.parts[i].charge = recoil;
        }
        const open = phase === 1 ? ease(opening) : phase > 1 ? 1 : 0;
        for (const { door, side } of this.doors) {
            door.position.x = side * (2.85 + open * 5.4);
            door.setEnabled(hp[4] > 0 || phase < 1);
        }
        this.hangarGlow.setEnabled(open > .05 && hp[4] > 0);
        const pulse = .5 + .5 * Math.cos((phaseT - 1.2) * Math.PI * 2 / 3);
        this.parts[4].charge = pulse ** 4;
        this.hangarGlow.scaling.y = .75 + .24 * pulse;
        const shellOpen = phase >= 2 ? ease(opening / 1.2) : 0;
        for (const { hinge, side } of this.shells) hinge.rotation.y = side * shellOpen * 1.32;
        this.coreArmor.radius = phase >= 2 ? 0 : this.coreArmor.baseRadius;
        const cycle = (phaseT - 1.2) * Math.PI * 2 / 2.6;
        this.parts[5].charge = (.5 + .5 * Math.cos(cycle)) ** 4;
        this.rotor.rotation.z = cycle + .68 * Math.sin(cycle);
        this.rotor.setEnabled(shellOpen > .05);
        this.coreMesh.setEnabled(shellOpen > .45);
        this.coreMesh.scaling.setAll(.92 + .12 * Math.cos(cycle) + this.parts[5].hit);
        this.coreNode.setEnabled(hp[5] > 0 || downT < 0);
        this.refresh(this.def.bossDef.phases, phase, hp);
    }

    attacks(t0, t1, info, emit) {
        const { phase, phaseStart, hp } = info;
        if (info.downT >= 0) return;
        if (phase === 0) {
            for (const [i, t] of this.turrets.entries()) {
                if (hp[i] <= 0) continue;
                for (let j = 0; j < 3; j++) every(t0, t1, phaseStart, 2.8, i * .7 + j * .15, k =>
                    emit({ origin: this.worldPoint(t.head, new Vector3(0, .3, 3.6)), target: k + i, speed: 40 }));
            }
            every(t0, t1, phaseStart, 6, 3, k => {
                const origin = this.worldPoint(this.root, new Vector3(0, 2, 25));
                for (let j = -4; j <= 4; j++) emit({ origin, target: k, speed: 32, spreadX: j * .12 });
            });
        } else if (phase === 1) {
            every(t0, t1, phaseStart, 3, 1.2, k => {
                for (let j = 0; j < 3; j++)
                    emit({ kind: 'missile', id: DRONE_BASE + 30000 + k * 4 + j, origin: this.worldPoint(this.hangar, new Vector3((j - 1) * 3, 0, 1)),
                        target: k + j, speed: 28, side: j === 1 ? (k % 2 ? 1 : -1) : j - 1 });
            });
            every(t0, t1, phaseStart, 1.3, .4, k => {
                const origin = this.worldPoint(this.root, new Vector3((k % 2 ? 1 : -1) * 14, 6, -4));
                emit({ origin, target: k, speed: 38, spreadY: .08 });
                emit({ origin, target: k, speed: 38, spreadY: -.08 });
            });
        } else if (phase === 2) {
            every(t0, t1, phaseStart, 2.6, 1.2, k => {
                const origin = this.worldPoint(this.coreNode, new Vector3(0, 0, 3));
                for (let j = 0; j < 12; j++) {
                    const a = j / 12 * Math.PI * 2 + k * .26;
                    emit({ origin, target: k, speed: 30, spreadX: Math.cos(a) * .34, spreadY: Math.sin(a) * .24 });
                }
            });
            // Sweeping wall: a line of shots fired from one flank to the other.
            for (let j = 0; j < 9; j++) every(t0, t1, phaseStart, 5.2, 3 + j * .09, k => {
                const dir = k % 2 ? 1 : -1;
                emit({ origin: this.worldPoint(this.root, new Vector3(0, 3, 25)), target: k, speed: 34, spreadX: dir * (j - 4) * .11, kind: 'big' });
            });
            every(t0, t1, phaseStart, 1, .5, k => emit({ origin: this.worldPoint(this.coreNode, new Vector3(0, 0, 3)), target: k + 1, speed: 44 }));
        }
    }

    tick(dt, info, fx) {
        const u = info.introU;
        if (u !== null) {
            if (u < .35 && Math.random() < dt * 40)
                fx.burst(this.worldPoint(this.root, new Vector3((Math.random() - .5) * 30, (Math.random() - .5) * 8, -20 - Math.random() * 20)), 2, '#bfe6ff', 40);
            if (this.lastIntro !== null && this.lastIntro < .35 && u >= .35) {
                const center = this.root.getAbsolutePosition().clone();
                fx.shockwave(center, 70, '#bfe0ff', .9);
                fx.shockwave(center, 45, '#7fb8ff', .6);
                fx.burst(center, 40, '#e6f4ff', 70);
                this.stage.flash = Math.max(this.stage.flash, .85);
                this.stage.shake = Math.max(this.stage.shake, 1.2);
            }
        }
        this.lastIntro = u;
        if (info.downT < 0) for (const part of this.parts)
            if (part && !part.alive && Math.random() < dt * 6) fx.burst(part.pos, 2, '#ff9a4a', 9);
    }

    introShot(u) {
        if (u < .35) return { eye: { d: -4, x: 9, y: 9 }, look: { d: 120 + 500 * (1 - ease(u / .35)), x: 0, y: -2 } };
        if (u < .62) {
            const track = (u - .35) / .27;
            return { eye: { d: 34 - 6 * track, x: -36 - 8 * track, y: -14 + 10 * track }, look: { d: 92, x: 0, y: -2 + 5 * track } };
        }
        const orbit = (u - .62) / .38, a = -.75 + orbit * 1.3;
        const radius = 73 + 23 * orbit;
        return { eye: { d: 92 - radius * Math.cos(a), x: radius * Math.sin(a), y: 10 + orbit * 18 }, look: { d: 92, x: 0, y: 5 } };
    }

    explosionPoints() {
        return [...this.parts.filter(Boolean).map(p => p.pos), ...this.hull.map(h => h.pos)];
    }
}
