// Nivalis · Eisbrecher. Two counter-rotating cutter drums guard an armoured bow.
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Geo } from '../render/kit.js';
import { ease } from './base.js';
import { ring, SignalBoss, TAU } from './signal.js';

const IRON = '#34445e', SHADOW = '#1a2339', SNOW = '#dfedff', RUST = '#b34324', GOLD = '#ffae32';

function hull() {
    const g = new Geo();
    g.loft([
        { z: -13, w: 17, h: 12 }, { z: -7, w: 24, h: 14 },
        { z: 3, w: 18, h: 14 }, { z: 9, w: 10, h: 10 }
    ], 8, IRON, { colors: (i, face) => face === 1 ? SNOW : face >= 4 ? SHADOW : i === 1 ? RUST : IRON });
    // Stepped bridge with a band of inset windows, mast and exhaust stacks.
    g.box(0, 8, -4, 12, 9, 10, RUST, { tx: .66, tz: .8 });
    g.box(0, 12, -3, 10, 4, 9, SHADOW, { tx: 1.25, tz: 1.18 });
    g.box(0, 14.2, -3, 14, .9, 12, SNOW, { tx: .88 });
    g.box(0, 17, -4, .45, 6, .5, IRON).box(0, 19, -4, 5, .45, .6, RUST);
    g.loft([
        { z: -13, w: 26, h: 11, y: -6 }, { z: 2, w: 24, h: 10, y: -6 },
        { z: 11, w: 10, h: 8, y: -6 }, { z: 14, w: 1.8, h: 4, y: -6 }
    ], 8, IRON, { colors: (_, face) => face >= 4 ? SHADOW : RUST });
    g.mirror(m => {
        m.box(12.6, -6.2, -.8, 5.2, 9.6, 15, RUST, { tx: 1.46, tz: 1.2, front: IRON });
        m.box(12.6, -5.3, 7.6, 5.6, 2.5, 1, SHADOW, { tx: 1.2 });
        for (let j = -1; j <= 1; j++) m.box(12.6, -5.3 + .58 * j, 8.15, 5.2, .22, .45, '#a3b8c2');
        m.box(4.9, 10.5, 1.4, .55, 2.9, 2.5, RUST, { tx: 1.4, shiftX: .8 });
        m.box(6.6, 4, 1, 3.4, 6, 10, SNOW, { tx: .55, shiftX: -.75 });
        m.box(10.6, .3, -3, 8.5, 6, 15, SHADOW, { tx: .84, tz: .8 });
        m.box(12, 3.5, -4, 6, 2.5, 12, RUST, { top: GOLD, tx: .8 });
        m.cylinder(8.7, 8, -9, 1.55, 9, 8, IRON);
        m.cylinder(8.7, 11, -9, 1.7, .8, 8, GOLD);
        m.cylinder(8.7, 13, -9, 1.8, 1.4, 8, SNOW, { top: SHADOW });
        for (let i = 0; i < 4; i++) m.box(8.2, 1 + i * .92, 4, 1, .34, 3.4, SHADOW);
        m.at({ x: 14.6, y: 1, z: 0, roll: -.42 }, s => {
            s.box(0, 2, 0, 1.8, 8.3, 6.4, IRON, { tx: .6 });
            s.box(0, 6.5, 0, 1.6, 2.8, 5, GOLD, { tx: .5, tz: .48 });
        });
    });
    return g;
}

function cutter() {
    const g = new Geo();
    ring(g, -1.6, 6.3, 3.3, 4, 12, IRON);
    ring(g, .45, 5.85, 3.8, .45, 12, RUST);
    ring(g, .72, 4.65, 4.3, .18, 12, GOLD);
    for (let i = 0; i < 12; i++) g.at({ roll: i * TAU / 12 }, m => {
        m.box(0, 6.2, -1, 2.6, 2.3, 3.4, '#a8bdce', { tx: .19, shiftX: 1.4, shiftZ: .85, front: SNOW });
        m.box(0, 5.26, .79, .58, .58, .32, SHADOW);
    });
    return g;
}

export class Icebreaker extends SignalBoss {
    constructor(stage, def) {
        super(stage, def);
        this.mesh(hull(), 'breaker', this.root, stage.flatShiny);
        const lights = new Geo();
        for (let i = -3; i <= 3; i++) lights.box(i * 1.55, 12.5, 2, 1.27, 1.4, .4, SNOW);
        lights.box(0, 20, -4, .8, .8, .8, SNOW);
        this.glowMesh(lights, 'bridge-lights', this.root, '#70ebff', 1.2);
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
            const saw = this.mesh(cutter(), 'teeth', hub, stage.flatShiny);
            this.saws.push(saw);
            this.socket(i, hub, 0, 0, 1, 3.7);
            this.shield(hub, 6.3, Vector3.Zero(), this.hull);
            const g = new Geo();
            g.box(0, 0, 0, 4.5, 8.8, 1.3, IRON, { top: SNOW });
            for (let j = -1; j <= 1; j++) g.at({ y: j * 2.1, roll: side * .38 }, m =>
                m.box(0, 0, .7, 4.3, .84, .19, GOLD));
            this.doors.push(this.mesh(g, 'furnace-door', this.root, stage.flatShiny));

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
        ring(frame, .015, 1, .76, .1, 12, '#728397');
        ring(frame, .08, .96, .84, .035, 6, GOLD, .5);
        for (let i = 0; i < 8; i++) frame.at({ roll: i * TAU / 8 }, g =>
            g.box(0, .45, .012, .12, .55, .07, '#657285', { tx: 3, shiftX: .12 }));
        frame.ico(0, 0, 0, .27, '#384358', { sz: .64 });
    }

    pose(info) {
        const { rail, sRail, introU, fightT, phase, phaseT, downT, hp } = info;
        const u = introU ?? 1, t = fightT + 7 * (u - 1), sink = ease(downT / 4);
        const rush = phase >= 2 ? ease(phaseT / 2) * (1 - Math.cos(phaseT * 1.33)) : 0;
        const d = 72 + 28 * (1 - ease(u)) - 6 * rush;
        this.placeOnRail(rail, sRail, d, 3.3 * Math.sin(t * .53),
            8.4 + .55 * Math.sin(t * 1.6) - 14 * (1 - ease(u / .42)) - 17 * sink,
            .04 * Math.sin(t * .77), -.25 * sink, .025 * Math.sin(t * 1.9) + .62 * sink);
        const open = phase >= 2 ? ease(phaseT / .7) : 0;
        this.wake.position.y = -this.rail.y + Math.sin(7 * t) * .17;
        this.wake.scaling.x = 1 + .095 * Math.sin(5.2 * t);
        this.wake.scaling.z = 1 + .035 * Math.cos(7.5 * t);
        this.wake.setEnabled(downT < .2 && u > .16);
        for (const [i, side] of [1, -1].entries()) {
            const saw = this.saws[i];
            saw.rotation.z = side * t * 1.55;
            saw.setEnabled(hp[i] > 0);
            this.doors[i].position.set(side * (2.31 + 4.7 * open), -.2, 11 - 3 * open);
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
