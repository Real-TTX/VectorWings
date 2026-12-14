// Vesper · Der Dirigent. The two resonators set the beat. Their orbits collapse
// into the inner ring and the petals fold back, exposing the transmitter.
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Geo } from '../render/kit.js';
import { ease } from './base.js';
import { SignalBoss } from './signal.js';
import { plate, ring, TAU } from './carapace.js';

const BASALT = '#171126', SLATE = '#483c69', BRASS = '#cb7935', GILT = '#ffdb88', RED = '#9b2149';
const BONE = '#fff1de', ROSE = '#ff467d', ONYX = '#09091d', LILAC = '#ac9bc4';
const BEAT = .76;

function choir() {
    // The escapement turns against the inner wheel. The spaces between the
    // alabaster ribs let the sky show through on the horizon.
    const g = new Geo({ vary: .038 });
    ring(g, -3, 13.42, 10.77, 3.2, 20, BASALT, .073);
    ring(g, -1.32, 13.19, 12.62, .5, 20, BRASS, .08);
    ring(g, -1.15, 11.59, 10.64, .62, 20, SLATE, .11);
    for (let i = 0; i < 20; i++) g.at({ roll: i * TAU / 20 }, m => {
        const height = i % 5 === 0 ? 8.6 : i % 5 === 2 || i % 5 === 3 ? 4.65 : 2.26;
        m.at({ y: 12.78, sy: height / 5 }, q => {
            plate(q, [[-1.42, -.14], [-1.22, 2.26], [0, 5], [1.22, 2.26], [1.42, -.14]], -1.12, 3.37, SLATE, LILAC, .28);
            plate(q, [[-1.25, .6], [0, 5.07], [1.25, .6], [0, .14]], -.97, 1.71, RED, BRASS, .31);
            plate(q, [[-.5, 1.07], [0, 4.72], [.5, 1.07], [0, .37]], -.74, .83, BONE, GILT);
        });
        plate(m, [[-1.09, 12.71], [0, 14.19], [1.09, 12.71], [0, 10.41]], -.44, 1.71, BASALT, BRASS, .27);
        m.ico(0, 12.65, -.45, .55, GILT, { sy: 1.38, sz: .73 });
    });
    return g;
}

function resonator(side) {
    const g = new Geo({ vary: .04 });
    g.at({ sx: side }, m => {
        m.loft([
            { z: -7, w: 3, h: 12 }, { z: -3, w: 9.7, h: 17 },
            { z: 1.7, w: 8, h: 10 }, { z: 4, w: 4.5, h: 5 }
        ], 6, BASALT, { colors: (_, face) => [SLATE, BASALT, RED, SLATE, RED, BASALT][face] });
        // Three fluted spires at different pitches rise from each resonator.
        for (let i = 0; i < 3; i++) {
            const x = i * 2.26 - .72, height = 11 + 3.44 * i;
            m.at({ x, z: -.55 - i * .41, roll: -.06 * i }, s => {
                plate(s, [[-1.35, 2], [-.91, height], [0, height + 3], [.91, height], [1.35, 3.26]], 1.25, 4.34, BASALT, LILAC, .26);
                plate(s, [[-.91, height - 1.45], [0, height + 3.08], [.91, height - 1.45]], 1.46, 1.5, BRASS, GILT);
                plate(s, [[-.84, height - 1.48], [0, height - .53], [.84, height - 1.48], [0, height - 2.25]], 1.52, .87, BONE, GILT);
                for (const y of [height - 2.86, 5.6 + i * 1.58]) s.box(0, y, .64, 2.2, .47, 2.11, BRASS, { top: GILT });
            });
        }
        plate(m, [[-3, .46], [1.93, 7.72], [9.44, 11.85], [7, 3.46], [3.19, -.46]], 1.65, 4, RED, BRASS);
        plate(m, [[1.82, 4.95], [9.76, 11.95], [6.91, 4.81], [3.11, 2]], 2.1, 2, BONE, GILT);
        plate(m, [[.2, 2.27], [5.36, 4.72], [11.48, 5.88], [6.71, .61], [2, -.75]], 2.4, 3.49, SLATE, LILAC);
        plate(m, [[3.14, 2.41], [11.6, 6], [6.71, 2.28], [4, 1.67]], 2.61, .83, BONE, GILT);
        // Long, forked counterweights balance the spires.
        plate(m, [[-2.1, 2.71], [5, .57], [2.83, -8.7], [-.95, -14.96]], 1.64, 4.1, SLATE, LILAC);
        plate(m, [[-1.91, -.71], [3.6, -.43], [-.95, -14.96]], 1.91, 2.24, RED, BRASS, .33);
        plate(m, [[-.6, -2.91], [1.74, -3.76], [-.54, -11.81]], 2.24, 1.63, BONE, GILT);
        plate(m, [[2.34, -1.46], [6.62, .79], [6.5, -4.51], [4.1, -8.94]], .86, 4.45, RED, BRASS);
        plate(m, [[2.78, -.57], [6.77, 1.46], [5.82, -.55], [2.43, -2.41]], 1.08, .74, BONE, GILT);
        for (const sign of [-1, 1]) m.at({ sy: sign }, s => {
            plate(s, [[-3.68, .69], [-2.7, 5.1], [.57, 6.46], [4.76, 3.3], [4, .21]], 3.16, 2.68, BASALT, BRASS);
            plate(s, [[-2.71, 3.05], [.46, 5.64], [3.13, 3.48], [.42, 4.1]], 3.44, 1.49, BONE, GILT);
        });
    });
    return g;
}

// The four overlapping pieces of the mask fold clear of the transmitter.
function petal(index) {
    const g = new Geo({ vary: .032 });
    plate(g, [[-4.33, -.23], [0, -4.58], [4.33, -.23], [3.57, 1.13], [-3.57, 1.13]], 1.28, 3.84, BASALT, BRASS, .1);
    plate(g, [[-3.26, .97], [0, -4.22], [3.26, .97]], 1.68, 1.27, RED, BRASS);
    // On the last beat the polished backs of all four leaves turn towards the pilot.
    g.at({ sz: -1 }, m => {
        plate(m, [[-3.77, .31], [0, -4.1], [3.77, .31]], 2.73, 1.07, SLATE, BRASS);
        plate(m, [[-2.67, .1], [0, -3.76], [2.67, .1]], 2.96, .67, RED, GILT);
        plate(m, [[-.9, -.37], [0, -2.91], [.9, -.37]], 3.15, .41, BONE, GILT);
        m.box(0, .66, 2.21, 6.89, .6, 1.45, BRASS, { top: GILT });
    });
    if (index % 2 === 0) {
        const top = index === 0;
        g.mirror(m => {
            plate(m, [[.15, -.57], [4.11, -.45], [top ? 3.22 : 2.36, top ? 4.23 : 2.5], [.74, 1.73]], 1.96, 2.75, SLATE, LILAC);
            plate(m, [[.82, -.57], [2.25, .12], [top ? 3.22 : 2.36, top ? 4.24 : 2.51]], 2.21, 1.69, BONE, GILT);
        });
        plate(g, [[0, -4.58], [-1.72, .76], [0, top ? 6.21 : 3.75], [1.72, .76]], 2.55, 2.23, BRASS, GILT);
        plate(g, [[0, -3.73], [-1.22, .72], [0, top ? 4.5 : 2.99], [1.22, .72]], 2.84, 1.48, BASALT, BONE);
        g.ico(0, .64, 2.86, .73, ROSE, { sy: 2, sz: .72 });
    } else {
        g.at({ sx: index === 1 ? 1 : -1 }, m => {
            plate(m, [[-3.6, -.11], [1.69, -3.1], [3.78, -2.61], [4.3, 1.66], [1.5, 2.82]], 1.99, 2.38, SLATE, LILAC);
            plate(m, [[-2.24, -2.74], [1.24, -4.1], [3.2, 1.73], [2.89, 3.72]], 2.34, 1.57, ONYX, BRASS);
            plate(m, [[-.58, -3.72], [1.27, -2.76], [3.06, 3.47], [.88, .97]], 2.82, 1.7, BONE, GILT);
            plate(m, [[-1.28, -3.31], [1.55, 2.1], [-.73, .37]], 2.74, 1.22, ROSE, RED);
            plate(m, [[-3.22, -.56], [-1.34, -2.22], [-.46, 1.8], [-2.21, 3.57]], 2.41, 1.74, RED, BRASS);
            plate(m, [[-2.99, -.23], [-1.8, -1.27], [-1.97, 2.99]], 2.74, .97, BONE, GILT);
        });
    }
    return g;
}

export class Conductor extends SignalBoss {
    constructor(stage, def) {
        super(stage, def);
        this.halo = this.mesh(choir(), 'crown', this.root, stage.flatShiny);
        const arc = ring(new Geo(), -.84, 12.35, 11.91, .34, 20, BONE, .26);
        for (let i = 0; i < 20; i++) arc.at({ roll: i * TAU / 20 }, g => {
            g.ico(0, 12.65, -.11, .26, BONE, { sy: 1.35 });
            if (i % 5 === 0) g.ico(0, 16.56, -.62, .32, BONE, { sy: 3.84 });
        });
        this.arc = this.glowMesh(arc, 'crown-filament', this.root, '#ff5189', 1.4);
        this.towers = [];
        for (const [i, side] of [1, -1].entries()) {
            const tower = this.node('resonator', this.root);
            const pipes = this.mesh(resonator(side), 'pipes', tower, stage.flatShiny);
            const stripe = new Geo();
            for (let j = 0; j < 3; j++) {
                const low = 6 + j * 1.58, high = 8.02 + j * 3.44;
                stripe.at({ x: side * (j * 2.26 - .72), z: .8 - j * .41, roll: -side * .06 * j }, m =>
                    m.box(0, (high + low) / 2, 0, .54, high - low, .45, BONE));
            }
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
        ring(wheel, 1.2, 10.1, 5.2, 3.4, 16, BASALT, .023);
        ring(wheel, 3.1, 9.56, 6.28, .9, 16, SLATE, .19);
        ring(wheel, 3.68, 9.17, 8.71, .4, 16, BRASS, .11);
        ring(wheel, 3.71, 7.36, 6.61, .54, 16, RED, .12);
        for (let i = 0; i < 16; i++) wheel.at({ roll: i * TAU / 16 }, m => {
            plate(m, [[-.68, 7.22], [-.81, 9.2], [0, 10.62], [.81, 9.2], [.68, 7.22]], 4.21, 1.68, RED, BRASS);
            m.ico(0, 8.62, 4.19, .45, BONE, { sy: 1.72, sz: .7 });
        });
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
            this.leaves.push(this.mesh(petal(i), 'petal', hinge, stage.flatShiny));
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
        frame.at({ pitch: Math.PI / 2 }, g => g.cylinder(0, -.38, 0, 1.12, .7, 12, BASALT, { top: ONYX }));
        ring(frame, 0, 1.04, .76, .18, 12, BRASS, .12);
        for (let j = 0; j < 6; j++) frame.at({ roll: j * TAU / 6 }, g => {
            plate(g, [[-.27, .92], [0, 1.24], [.27, .92], [0, .77]], .18, .24, BONE, BRASS, .33);
            plate(g, [[-.23, .65], [.15, .66], [.25, .38], [.04, .13]], .046, .14, RED, BRASS);
        });
        ring(frame, .065, .29, .21, .1, 6, BRASS);
        frame.ico(0, 0, .05, .18, SLATE, { sz: .5 });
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
        this.halo.scaling.setAll(1 + .025 * beat - .64 * fall + .17 * open);
        this.arc.scaling.copyFrom(this.halo.scaling);
        this.orbit.rotation.z = .39 * t - enter * 3 + fall * 6;
        this.arc.setEnabled(downT < 0);
        for (const { tower, side } of this.towers) {
            tower.position.set(side * (15.25 + 15 * enter + 4 * open), 3.5 * side * Math.sin(t * 1.06) - 13 * fall, -6 * open);
            tower.rotation.z = side * (-.13 + .09 * Math.sin(t * 1.06) - .65 * enter - fall);
        }
        this.refreshSignals(info);
        for (const [i, { pipes, filament, side }] of this.towers.entries()) {
            const lift = this.parts[i].charge;
            pipes.position.y = .35 * beat + .43 * lift;
            pipes.rotation.z = side * (-.21 * open + .07 * lift);
            filament.position.y = pipes.position.y + .44 * beat;
            filament.rotation.z = pipes.rotation.z;
            filament.setEnabled(hp[i] > 0);
        }
        // Telescope the mask before the wheel activates so its lamps stay
        // readable throughout their orbit, even behind the long top crest.
        const retract = phase === 0 ? 0 : phase === 1 ? ease(info.opening / .48) : 1;
        for (const [i, leaf] of this.leaves.entries()) {
            const fan = phase >= 2 ? ease((info.opening - (i % 2) * .17) / .81) : 0;
            const fold = retract * (1 - fan);
            leaf.scaling.set(1 - .34 * fold, 1 - .49 * fold, 1);
            leaf.position.set(0, 4.63 * leaf.scaling.y + fan * 3.4 + beat * .11, 8.3 - fan * 2.44 + (i % 2) * .26);
            leaf.rotation.x = fan * 2.39 - this.parts[4].charge * .28;
        }
    }

    introShot(u) {
        if (u < .38) return { eye: { d: 49, x: -18, y: 7 }, look: { d: this.rail.d, x: 0, y: this.rail.y } };
        if (u < .68) return { eye: { d: 50, x: 9, y: 17 }, look: { d: 76, x: 3, y: 15 } };
        const v = ease((u - .68) / .32);
        return { eye: { d: 19 - 28 * v, x: 0, y: 4 + 8 * v }, look: { d: 76, x: 0, y: 14 } };
    }
}
