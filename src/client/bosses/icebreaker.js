// Nivalis · Eisbrecher. Two counter-rotating cutter drums guard an armoured bow.
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Geo } from '../render/kit.js';
import { ease } from './base.js';
import { SignalBoss } from './signal.js';
import { plate, ring, TAU } from './carapace.js';

const IRON = '#435471', SHADOW = '#141c32', SNOW = '#e9f4ff', RUST = '#bb381f', GOLD = '#ffb733';
const ALLOY = '#8da6bf', EMBER = '#ff6935', SEAM = '#090f23';

function hull() {
    const g = new Geo();
    g.loft([
        { z: -13, w: 17, h: 12 }, { z: -7, w: 24, h: 14 },
        { z: 3, w: 18, h: 14 }, { z: 9, w: 10, h: 10 }
    ], 8, IRON, { colors: (i, face) => face === 1 ? SNOW : face >= 4 ? SHADOW : i === 1 ? RUST : IRON });
    // A broad overhanging ice-class bridge over a stepped deckhouse.
    g.box(0, 8, -3, 14, 9, 11, RUST, { tx: .86, tz: .94 });
    g.box(0, 11.6, -2, 15, 1, 11.6, IRON, { tx: 1.09, top: SNOW });
    g.box(0, 13.3, -2, 15.6, 2.8, 11, SEAM, { tx: 1.05, tz: 1.11 });
    g.box(0, 14.7, -2, 17.4, .58, 12.9, SHADOW);
    g.box(0, 15.4, -2, 17.8, 1, 13.3, SNOW, { tx: .9, tz: .86 });
    g.box(0, 16.3, -3, 8.6, 1.75, 7, IRON, { tx: .76, tz: .66, front: RUST, top: SNOW });
    g.box(0, 17.7, -3, 1.1, 2, 1, IRON, { tx: .68 });
    g.loft([
        { z: -13, w: 26, h: 11, y: -6 }, { z: 2, w: 24, h: 10, y: -6 },
        { z: 11, w: 10, h: 8, y: -6 }, { z: 14, w: 1.8, h: 4, y: -6 }
    ], 8, IRON, { colors: (_, face) => face >= 4 ? SHADOW : RUST });
    g.mirror(m => {
        m.box(12.6, -6.2, -.8, 5.2, 9.6, 15, RUST, { tx: 1.46, tz: 1.2, front: IRON });
        m.box(12.6, -5.3, 7.6, 5.6, 2.5, 1, SHADOW, { tx: 1.2 });
        for (let j = -1; j <= 1; j++) m.box(12.6, -5.3 + .58 * j, 8.15, 5.2, .22, .45, '#a3b8c2');
        m.box(6.4, 16.9, -4, .32, 3.6, .32, SHADOW);
        m.box(6.4, 17.3, -4, 1.8, .26, .3, SNOW);
        // Paired insulated exhaust stacks with split heat shields.
        m.at({ x: 10.7, y: 10.6, z: -6, roll: -.16 }, s => {
            s.cylinder(0, 0, 0, 2, 11.6, 8, SHADOW, { radiusTop: 1.65, top: SEAM });
            s.cylinder(0, .6, 0, 2.1, 7, 8, RUST);
            s.cylinder(0, 3.4, 0, 2.13, 1.4, 8, SNOW);
            s.cylinder(0, 4.86, 0, 1.88, .44, 8, ALLOY);
            for (let i = 0; i < 4; i++) s.box(0, 2.1 - i * .69, 1.96, 1.6, .35, .29, SHADOW);
        });
        // The visible drum housings remain bolted to the hull when a cutter is lost.
        m.box(12, 1, -2, 11, 12, 14, SHADOW, { tx: .87, tz: .81 });
        m.at({ x: 12.6, y: -.6, z: 6.1 }, s => {
            ring(s, -.54, 7.7, 5.7, 5.8, 16, RUST);
            ring(s, .69, 5.62, 3.28, 2.14, 16, SHADOW);
            ring(s, 1.84, 5, 4.79, .22, 16, ALLOY);
        });
        m.box(12.4, 7, -2, 11.2, 5, 15, RUST, { tx: .73, tz: .72, top: SNOW });
        plate(m, [[6, 4], [8, 10.7], [15, 10.7], [18.6, 7], [18, 3]], 6.2, 4, RUST, EMBER);
        plate(m, [[8.1, 8.7], [9, 10.8], [15.2, 10.8], [17.6, 8.4]], 6.4, 1.8, SNOW, SNOW);
        plate(m, [[8, 6.7], [8.6, 8.4], [14.5, 8.4], [15, 6.7]], 6.5, .8, SEAM, IRON);
        for (let j = 0; j < 5; j++) m.box(9.2 + j * 1.15, 7.55, 6.6, .42, 1.27, .32, ALLOY, { shiftX: .37 });
        // Ice-plough cheeks and dark recessed seams around the central shield.
        plate(m, [[3, 5], [4.1, 11.2], [6.9, 12], [8, 4], [6, 2]], 6.18, 4, SNOW, ALLOY);
        plate(m, [[3.5, -5], [4.8, 6.5], [6.8, 6], [8.4, -5]], 9.2, 4, IRON, ALLOY);
        m.at({ x: 5.7, z: 9.49 }, s => {
            s.box(0, 0, 0, 1.6, 8, 1.4, SHADOW);
            s.cylinder(0, 0, .7, .36, 7.8, 6, ALLOY);
            for (const y of [-3.6, 3.6]) s.cylinder(0, y, .7, .55, 1.1, 6, RUST, { top: EMBER });
        });
        plate(m, [[0, -9.1], [0, -4.5], [6, -4.7], [5.5, -6.5]], 13.1, 3, RUST, EMBER);
        m.box(.54, -6.6, 13.5, 1, 4.6, 2.2, IRON, { tx: 1.6, shiftX: .3, top: SNOW });
    });
    return g;
}

function scanner() {
    const g = new Geo();
    g.box(0, 0, 0, 7.4, 1.18, 1.3, RUST, { tx: .92, top: SNOW, front: SHADOW });
    for (let i = -3; i <= 3; i++) g.box(i, 0, .72, .62, .86, .16, ALLOY);
    return g;
}

function cutter(side) {
    const g = new Geo({ vary: .035 });
    ring(g, -1.6, 6.38, 3.3, 4, 12, SHADOW);
    ring(g, .48, 5.93, 3.8, .55, 12, RUST);
    ring(g, .86, 4.75, 4.39, .32, 12, ALLOY);
    for (let i = 0; i < 12; i++) g.at({ roll: i * TAU / 12 }, m => {
        // Opposite-handed sweeping teeth with a pale cutting edge.
        m.at({ sx: side }, s => {
            plate(s, [[-1.6, 5.6], [-.84, 7.4], [1.73, 8.1], [1.23, 6.27], [.15, 5.63]], 1.39, 3.76, ALLOY, SNOW);
            plate(s, [[-.68, 7.21], [1.73, 8.1], [1.23, 6.48]], 1.58, .78, SNOW, SNOW);
        });
        m.box(0, 5.14, .92, 1.7, 1.07, .48, i % 3 === 0 ? GOLD : IRON, { tx: .73 });
        m.at({ pitch: Math.PI / 2 }, s => s.cylinder(0, 1.21, -5.14, .34, .27, 6, SHADOW, { top: i % 3 ? SNOW : SHADOW }));
    });
    return g;
}

function lock(side) {
    const g = new Geo();
    g.at({ sx: side }, m => {
        plate(m, [[-2.25, -4.5], [-2.25, 4.5], [1.62, 4.5], [2.4, 2.8], [2.4, -2.8], [1.55, -4.5]], .98, 1.95, IRON, ALLOY);
        plate(m, [[-2.18, -3.72], [-2.18, 3.92], [1.17, 3.92], [1.6, 2.8], [1.6, -3.7]], 1.24, .69, SEAM, SHADOW);
        for (const y of [-2.6, -.63, 1.34]) {
            m.box(-.38, y, 1.47, 3.42, 1.35, .76, IRON, { shiftZ: -.39, top: ALLOY });
            m.at({ x: -.42, y: y + .24, z: 1.94, roll: .33 }, s =>
                s.box(0, 0, 0, 3.36, .51, .28, GOLD, { top: '#ffdd83' }));
        }
        for (const y of [-3.73, 3.73]) m.box(-.45, y, 1.25, 3.75, .73, .62, RUST, { top: EMBER });
    });
    return g;
}

export class Icebreaker extends SignalBoss {
    constructor(stage, def) {
        super(stage, def);
        this.mesh(hull(), 'breaker', this.root, stage.flatShiny);
        const lights = new Geo();
        for (let i = -4; i <= 4; i++) lights.box(i * 1.68, 13.37, 3.99, 1.39, 1.16, .43, SNOW,
            { shiftX: i * .08, shiftZ: .27 });
        lights.mirror(g => {
            g.box(6.4, 18.8, -4, .48, .54, .48, SNOW);
            g.box(5.43, 9, 6.24, 1.1, 1.38, .44, SNOW);
            g.box(5.69, 7.67, 6.24, .78, .45, .44, SNOW);
        });
        this.glowMesh(lights, 'bridge-lights', this.root, '#70ebff', 1.2);
        this.radar = this.mesh(scanner(), 'radar', this.root, stage.flatShiny);
        this.radar.position.set(0, 18.7, -3);
        this.shield(this.root, 7.3, new Vector3(0, 1, 1), this.hull);
        this.shield(this.root, 5, new Vector3(0, 10, -3), this.hull);
        this.saws = [];
        this.doors = [];
        const foam = new Geo({ seed: 39, vary: .12 });
        foam.mirror(g => {
            for (let i = 0; i < 21; i++) {
                const x = .9 * i, z = 14.6 - x * .49;
                g.ico(x, g.random() * .5, z, .6 + g.random() * 1.25, i % 3 ? '#9addff' : SNOW,
                    { sx: 1.5, sy: .42, jitter: .38 });
            }
        });
        this.wake = this.mesh(foam, 'bow-wave', this.root);
        for (const [i, side] of [1, -1].entries()) {
            const hub = this.node('drum', this.root, new Vector3(side * 12.6, -.6, 9));
            const saw = this.mesh(cutter(side), 'teeth', hub, stage.flatShiny);
            this.saws.push(saw);
            this.socket(i, hub, 0, 0, 1, 3.7);
            this.shield(hub, 6.3, Vector3.Zero(), this.hull);
            this.doors.push(this.mesh(lock(side), 'furnace-door', this.root, stage.flatShiny));

            // Alternating horizontal sweeps: climb above the drum tracks.
            this.volley(i, 3.6, 1 + i * 1.8, (origin, k, emit) => {
                for (let j = -3; j <= 3; j++) emit({ origin, target: k + i, speed: 34, spreadX: j * .092 });
            });
        }
        this.socket(2, this.root, 0, 8.7, 4.8, 3.55);
        this.socket(3, this.root, 0, -.2, 10, 4.4);
        // The vent exhales a vertical column, followed by two wider jets.
        this.volley(2, 3.2, 1, (origin, k, emit) => {
            for (let j = -2; j <= 2; j++) emit({ origin, target: k, speed: 37, spreadY: j * .106, kind: 'big' });
        });
        this.volley(2, 3.2, 2.4, (origin, k, emit) => {
            for (const side of [-1, 1]) emit({ origin, target: k, speed: 41, spreadX: side * .14 });
        });
        // The exposed furnace alternates a level and an inclined cross.
        this.volley(3, 2.35, 1.25, (origin, k, emit) => {
            emit({ origin, target: k, speed: 42, kind: 'big' });
            for (let j = 0; j < 8; j++) {
                const a = (k % 2 + j * 2) * TAU / 8, r = j < 4 ? .12 : .24;
                emit({ origin, target: k, speed: 34, spreadX: Math.cos(a) * r, spreadY: Math.sin(a) * r });
            }
        });
        this.applyScale(1);
    }

    socketFrame(frame) {
        frame.at({ pitch: Math.PI / 2 }, g => g.cylinder(0, -.38, 0, 1.13, .7, 12, IRON, { top: SHADOW }));
        ring(frame, .015, 1.04, .76, .1, 12, ALLOY);
        ring(frame, .08, .98, .83, .085, 6, GOLD, .46);
        for (let i = 0; i < 8; i++) frame.at({ roll: i * TAU / 8 }, g =>
            g.box(0, .44, .012, .09, .55, .095, IRON, { tx: 3.5, shiftX: .19, top: ALLOY }));
        ring(frame, .065, .31, .19, .12, 8, ALLOY);
        frame.ico(0, 0, .05, .2, SEAM, { sz: .64 });
    }

    pose(info) {
        const { rail, sRail, introU, fightT, phase, phaseT, downT, hp } = info;
        const u = introU ?? 1, t = fightT + 7 * (u - 1), sink = ease(downT / 4);
        const rush = phase >= 2 ? ease(phaseT / 2) * (1 - Math.cos(phaseT * 1.33)) : 0;
        const d = 72 + 28 * (1 - ease(u)) - 6 * rush;
        this.placeOnRail(rail, sRail, d, 3.3 * Math.sin(t * .53),
            8.4 + .55 * Math.sin(t * 1.6) - 14 * (1 - ease(u / .42)) - 17 * sink,
            .04 * Math.sin(t * .77), -.25 * sink, .025 * Math.sin(t * 1.9) + .62 * sink);
        const open = phase >= 2 ? ease(info.opening / .7) : 0;
        this.radar.rotation.y = t * 1.68 - sink * 3;
        this.wake.position.y = -this.rail.y + Math.sin(7 * t) * .17;
        this.wake.scaling.x = 1 + .095 * Math.sin(5.2 * t);
        this.wake.scaling.z = 1 + .035 * Math.cos(7.5 * t);
        this.wake.setEnabled(downT < .2 && u > .16);
        for (const [i, side] of [1, -1].entries()) {
            const saw = this.saws[i];
            saw.rotation.z = side * (t * 1.55 + .17 * Math.sin(t * 3.2));
            saw.setEnabled(hp[i] > 0);
            this.doors[i].position.set(side * (2.31 + 4.6 * open), -.2, 11 + 1.26 * Math.sin(open * Math.PI) - 3 * open);
            this.doors[i].rotation.y = side * open * .46;
        }
        this.refreshSignals(info);
    }

    tick(dt, info, fx) {
        super.tick(dt, info, fx);
        if (info.downT >= 0) return;
        for (const [i, saw] of this.saws.entries()) {
            if (info.hp[i] > 0 && Math.random() < dt * 13)
                fx.burst(this.worldPoint(saw.parent, new Vector3(0, -6.5, 0)), 3, '#cbf5ff', 14);
        }
    }

    introShot(u) {
        if (u < .42) return { eye: { d: 36, x: -18, y: 3 }, look: { d: 90, x: 0, y: 8 } };
        if (u < .67) return { eye: { d: 45, x: 17, y: 5 }, look: { d: 69, x: 8, y: 10 } };
        const v = ease((u - .67) / .33);
        return { eye: { d: 23 - 28 * v, x: 17 * (1 - v), y: 19 - 8 * v }, look: { d: 70, x: 0, y: 11 } };
    }
}
