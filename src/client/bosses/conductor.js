// Vesper · Der Dirigent. The two resonators set the beat. Their orbits collapse
// into the inner ring and the petals fold back, exposing the transmitter.
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Geo } from '../render/kit.js';
import { ease } from './base.js';
import { ring, SignalBoss, TAU } from './signal.js';

const BASALT = '#201831', SLATE = '#493656', BRASS = '#df8d4a', GILT = '#ffdb8d', RED = '#9b2548';
const BEAT = .76;

function choir() {
    const g = new Geo();
    ring(g, -3, 12.9, 10.1, 3.2, 16, SLATE, .09);
    ring(g, -1.32, 12.5, 12, .5, 16, BRASS, .09);
    ring(g, -1.28, 11.6, 10.4, .45, 16, BASALT, .14);
    for (let i = 0; i < 16; i++) g.at({ roll: i * TAU / 16 }, m => {
        const height = i % 4 === 0 ? 6.8 : i % 2 ? 1.8 : 3.4;
        m.box(0, 12 + height / 2, -3, 2.2, height, 3, BASALT, { front: RED, tx: .12, tz: .13 });
        m.box(0, 11.5, -1, 1, 2.6, 1.6, BRASS, { tx: .4, tz: .43, top: GILT });
    });
    return g;
}

function resonator(side) {
    const g = new Geo();
    g.at({ sx: side }, m => {
        m.loft([
            { z: -7, w: 3, h: 12 }, { z: -3, w: 7.7, h: 17 },
            { z: 1.7, w: 8, h: 10 }, { z: 4, w: 4.5, h: 5 }
        ], 6, BASALT, { colors: (_, face) => [SLATE, BASALT, RED, SLATE, RED, BASALT][face] });
        for (let i = 0; i < 3; i++) {
            const x = i * 2.25, length = 7 + 4 * i;
            m.box(x, 4 + length / 2, -2, 1.8, length, 4, BASALT, { tx: .64, tz: .5, front: SLATE });
            m.box(x, 5 + length, -2, 1.22, 2.6, 2.2, BRASS, { tx: .04, tz: .12, front: GILT });
            m.box(x, 4.5 + i * 1.5, .3, 2, .8, 2, BRASS);
        }
        m.box(3.2, -4.5, -1, .2, 12, 1, BASALT, { tx: 15, tz: 4, shiftX: .8, front: RED });
        m.at({ x: 4.9, y: .5, z: 0, roll: -.7 }, s => {
            s.box(0, 1, 0, 3.4, 9.5, 4, SLATE, { tx: .1, tz: .1, front: BRASS });
        });
    });
    return g;
}

export class Conductor extends SignalBoss {
    constructor(stage, def) {
        super(stage, def);
        this.halo = this.mesh(choir(), 'crown', this.root, stage.flatShiny);
        this.arc = this.glowMesh(ring(new Geo(), -.84, 11.51, 11.1, .34, 16, GILT, .22),
            'crown-filament', this.root, '#ff546e', 1.35);
        this.towers = [];
        for (const [i, side] of [1, -1].entries()) {
            const tower = this.node('resonator', this.root);
            const pipes = this.mesh(resonator(side), 'pipes', tower, stage.flatShiny);
            const stripe = new Geo();
            for (let j = 0; j < 3; j++) stripe.box(side * j * 2.25, 8.6 + j * 2.75, -.25, .48, 4.3 + j * 2, 1, GILT);
            const filament = this.glowMesh(stripe, 'strings', tower, '#ff4978', 1.4);
            this.socket(i, tower, 0, 0, 4.35, 3.4);
            this.shield(tower, 4.6, Vector3.Zero(), this.hull);
            this.towers.push({ tower, pipes, filament, side });
            // Alternating chords with a delayed downbeat.
            this.volley(i, BEAT * 4, (2 + 2 * i) * BEAT, (origin, k, emit) => {
                for (const j of [-2, -1, 1, 2])
                    emit({ origin, target: k + i, speed: 36, spreadX: .108 * j, spreadY: side * j * .045 });
            });
            this.volley(i, BEAT * 4, (2.55 + 2 * i) * BEAT, (origin, k, emit) =>
                emit({ origin, target: k + i, speed: 40, kind: 'big' }));
        }
        this.orbit = this.node('orbit');
        const wheel = new Geo();
        ring(wheel, 1.2, 9.9, 6.1, 3.4, 12, BASALT, .04);
        ring(wheel, 3.1, 9.3, 7.35, .9, 12, RED, .16);
        ring(wheel, 3.6, 8.6, 8.23, .3, 12, GILT, .16);
        this.mesh(wheel, 'inner-wheel', this.orbit, stage.flatShiny);
        for (const [i, side] of [1, -1].entries()) {
            this.socket(2 + i, this.orbit, 7.85 * side, 0, 4.8, 2.98);
            // A rotating cross. The far side fires on the off-beat.
            this.volley(2 + i, BEAT * 3, (1.5 + i) * BEAT, (origin, k, emit) => {
                const angle = k * .88 + i * Math.PI / 2;
                for (let j = -2; j <= 2; j++)
                    emit({ origin, target: k, speed: 37, spreadX: Math.sin(angle) * j * .106, spreadY: Math.cos(angle) * j * .106 });
            });
        }
        this.socket(4, this.root, 0, 0, 5.2, 4.25);
        this.shield(this.root, 6, new Vector3(0, 0, 1), this.hull);
        this.leaves = [];
        for (let i = 0; i < 4; i++) {
            const hinge = this.node('hinge');
            hinge.rotation.z = i * TAU / 4;
            const g = new Geo();
            g.box(0, -2.25, 0, .22, 4.35, 2, BASALT, { tx: 38, tz: 2, front: SLATE });
            g.box(0, -1.95, 1.9, .25, 3.68, .68, RED, { tx: 24 });
            g.box(0, .05, 2, 6.8, .65, .6, BRASS, { tx: .74 });
            g.box(0, -2.98, 2.3, .12, 2.8, .5, BRASS, { tx: 20, front: GILT });
            g.box(0, -1.15, 2.3, .62, .75, .5, GILT);
            g.box(0, -1.85, -1.62, .6, 3.45, .55, BRASS, { tx: 4 });
            this.leaves.push(this.mesh(g, 'petal', hinge, stage.flatShiny));
        }
        // Final five-beat cycle. There is a safe centre and a missing sector
        // in each wave. A late aimed note forces a move before the next cycle.
        for (let wave = 0; wave < 2; wave++) this.volley(4, 5 * BEAT, (1.6 + wave) * BEAT, (origin, k, emit) => {
            const gap = k * TAU / 5 + wave * TAU / 6;
            for (let j = -4; j <= 4; j++) {
                const a = gap + Math.PI + j * TAU / 12;
                emit({ origin, target: k, speed: 35, spreadX: Math.cos(a) * .17, spreadY: Math.sin(a) * .147 });
            }
        });
        this.volley(4, 5 * BEAT, 4 * BEAT, (origin, k, emit) =>
            emit({ origin, target: k, speed: 44, kind: 'big' }));
        this.applyScale(1);
    }

    socketFrame(frame) {
        frame.at({ pitch: Math.PI / 2 }, g => g.cylinder(0, -.38, 0, 1.09, .7, 8, BASALT, { top: SLATE }));
        ring(frame, 0, 1.04, .76, .18, 8, BRASS, .14);
        for (let j = 0; j < 4; j++) frame.at({ roll: j * TAU / 4 }, g => {
            g.box(0, .93, .12, .44, .62, .2, RED, { tx: .05, front: GILT });
            g.box(0, .39, .03, .07, .56, .12, RED, { tx: 5, front: '#cf526e' });
        });
        frame.ico(0, 0, .09, .26, BRASS, { sz: .5 });
    }

    pose(info) {
        const { rail, sRail, introU, fightT, phase, phaseT, downT, hp } = info;
        const u = introU ?? 1, t = fightT + 7 * (u - 1), fall = ease(downT / 4);
        const enter = 1 - ease(u / .72), open = phase >= 2 ? ease(phaseT / .85) : 0;
        const beat = Math.pow(.5 + .5 * Math.cos(phaseT * TAU / BEAT), 6);
        this.placeOnRail(rail, sRail, 77 + enter * 34 - 10 * open + 3 * Math.sin(t * .81),
            1.4 * Math.sin(t * .54), 13 + .46 * Math.sin(t * 1.18) + 18 * enter - fall * 21,
            .05 * Math.sin(t * .61), .38 * fall, .5 * fall);
        this.halo.rotation.z = this.arc.rotation.z = -.16 * t + 2 * enter - fall * 4;
        this.halo.scaling.setAll(1 + .025 * beat - .64 * fall);
        this.arc.scaling.copyFrom(this.halo.scaling);
        this.orbit.rotation.z = .39 * t - enter * 3 + fall * 6;
        this.arc.setEnabled(downT < 0);
        for (const [i, { tower, pipes, filament, side }] of this.towers.entries()) {
            tower.position.set(side * (15.25 + 15 * enter + 4 * open), 3.5 * side * Math.sin(t * 1.06) - 13 * fall, -6 * open);
            tower.rotation.z = side * (-.13 + .09 * Math.sin(t * 1.06) - .65 * enter - fall);
            pipes.position.y = .3 * beat;
            filament.position.y = pipes.position.y;
            filament.setEnabled(hp[i] > 0);
        }
        for (const leaf of this.leaves) {
            leaf.position.set(0, 4.58 + open * 2.45, 8.3 - open * 2.1);
            leaf.rotation.x = open * 2.14;
        }
        this.refreshSignals(info);
    }

    introShot(u) {
        if (u < .38) return { eye: { d: 49, x: -18, y: 7 }, look: { d: this.rail.d, x: 0, y: this.rail.y } };
        if (u < .68) return { eye: { d: 50, x: 9, y: 17 }, look: { d: 76, x: 3, y: 15 } };
        const v = ease((u - .68) / .32);
        return { eye: { d: 19 - 28 * v, x: 0, y: 4 + 8 * v }, look: { d: 76, x: 0, y: 14 } };
    }
}
