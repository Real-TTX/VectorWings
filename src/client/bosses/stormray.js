// Pelagos · Sturmrochen. Each side has a shoulder and an independently folding tip.
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Geo } from '../render/kit.js';
import { ease } from './base.js';
import { SignalBoss } from './signal.js';
import { plate, ring, TAU } from './carapace.js';

const NIGHT = '#121332', INDIGO = '#323b82', AQUA = '#1198ab', ICE = '#b7fcff';
const STEEL = '#6979c0', JADE = '#4adad5', PEARL = '#d0d9eb', INK = '#070e24';

function carapace() {
    const body = new Geo({ vary: .04 });
    body.loft([
        { z: -16, w: 2, h: 2, y: 1 }, { z: -10, w: 6, h: 6, y: -1 },
        { z: -2, w: 17, h: 14 }, { z: 5, w: 14, h: 14 },
        { z: 6.21, w: 6, h: 10 }
    ], 8, NIGHT, { colors: (_, face) => [AQUA, INDIGO, AQUA, NIGHT, INDIGO, PEARL, INDIGO, NIGHT][face] });
    // The crown and cheek plates frame an uninterrupted band of dark glass.
    body.mirror(m => {
        m.loft([
            { z: -14, x: 4, w: 0, h: 0, y: 11 },
            { z: -5, x: 2, w: 3, h: 7, y: 7 },
            { z: 4, x: 1.1, w: 2.4, h: 3, y: 6.7 },
            { z: 7, x: 1.1, w: 1.1, h: .8, y: 6.2 }
        ], 6, INDIGO, { colors: (_, f) => [INDIGO, JADE, AQUA, NIGHT, NIGHT, INDIGO][f] });
        plate(m, [[.28, 4], [.54, 7.24], [5.4, 9.1], [4.5, 5.7]], 7.4, 4.1, INDIGO, STEEL);
        plate(m, [[2, 1], [2.4, 4.8], [7, 7.2], [6.8, 2.5], [5.4, 1]], 8.28, 4.7, INK, INDIGO);
        plate(m, [[2.3, 3.8], [3.5, 6.4], [9.4, 8.7], [7.3, 5.7], [3.4, 3.4]], 8.9, 3.7, INDIGO, AQUA);
        plate(m, [[3.52, 4.04], [3.75, 4.84], [8.52, 7.86], [7.3, 5.9]], 9.07, .83, PEARL, ICE);
        plate(m, [[1.94, -4.1], [2.7, 1.14], [6.92, 3.5], [7.8, -.41], [5.2, -4.57]], 8.46, 5.5, INDIGO, AQUA);
        plate(m, [[.05, -.13], [1.87, .85], [4.46, .63], [3.45, -1.24]], 7.25, 2, NIGHT, STEEL);
        // Rows of overlapping gills, seen most easily when the ray pitches up.
        for (let j = 0; j < 3; j++) m.at({ x: 4.84 - j * .5, y: -1.6 - j * 1.61, z: 8 - j * .32, roll: .69 }, s => {
            plate(s, [[-2, -.8], [-1.6, .69], [2.6, .5], [1.32, -.68]], .78, 4.4, NIGHT, STEEL);
            plate(s, [[-1.6, -.38], [-1.3, .03], [1.87, .21], [1.12, -.46]], .92, .4, AQUA, JADE);
        });
    });
    return body;
}

// A pair of cephalic fins unfurl as the storm eye begins to conduct.
function feeler(side) {
    return new Geo().at({ sx: side }, g => {
        g.loft([
            { z: -4, x: .5, w: 4, h: 6 }, { z: 1, x: .4, y: -.4, w: 3.6, h: 4.6 },
            { z: 4, x: 1.55, y: -2, w: 2.3, h: 2.7 }, { z: 8, x: 1.7, y: -3.4, w: 1.45, h: 1.45 },
            { z: 11, x: .25, y: -5, w: 0, h: 0 }
        ], 7, NIGHT, { colors: (i, face) => i === 3 ? JADE : [INDIGO, AQUA, PEARL, NIGHT, INDIGO, INK, STEEL][face] });
        g.loft([
            { z: 0, x: 1.6, y: -1.6, w: 1.8, h: 2.6 }, { z: 5, x: 3.3, y: -4, w: .88, h: 1.74 },
            { z: 8, x: 2.82, y: -7.3, w: 0, h: 0 }
        ], 5, AQUA, { colors: (_, face) => face === 2 ? ICE : INDIGO });
    });
}

function wing(side) {
    return new Geo().at({ sx: side }, g => {
        g.loft([
            { z: -16, x: 10, y: -1.6, w: .6, h: .7 }, { z: -5, x: 5, w: 16, h: 5 },
            { z: 1, x: 5.3, w: 15, h: 7.4 }, { z: 5.7, x: 6.6, w: 9, h: 5.65 }
        ], 8, INDIGO, { colors: (i, f) => f === 5 ? STEEL : i === 2 ? INDIGO : NIGHT });
        // Swept scapula tapering up to the shoulder blades.
        plate(g, [[1, .2], [3, 4.21], [11, 6.04], [9, 1.54]], 4.12, 4.1, INDIGO, AQUA);
        g.loft([
            { z: -10, x: 12, y: 9, w: 0, h: 0 }, { z: -4, x: 8.2, y: 5.7, w: 5.8, h: 4.7 },
            { z: 1, x: 6.9, y: 3.7, w: 5.87, h: 4.32 }, { z: 5.6, x: 6.4, y: 2.15, w: 2.3, h: 2 }
        ], 6, INDIGO, { colors: (_, f) => [AQUA, JADE, AQUA, NIGHT, NIGHT, INDIGO][f] });
        for (const sign of [-1, 1]) g.at({ x: 6.6, z: 5.05, sy: sign }, m => {
            plate(m, [[-3.8, 1.5], [-2.7, 4.7], [1.24, 4.4], [4.57, 2.8], [3.8, .2]], .7, 3.21, INDIGO, STEEL);
            plate(m, [[-2.36, 3.5], [-2.49, 4.4], [1.43, 4.1], [4.08, 2.72]], .91, .55, AQUA, JADE);
        });
    });
}

function fin(side) {
    return new Geo().at({ sx: side }, g => {
        // Sweeping double curve with a slim pale leading edge and a raised tip.
        g.loft([
            { z: -13.1, x: 19.8, y: 6, w: 0, h: 0 },
            { z: -8.7, x: 15, y: 2, w: 6.8, h: 2.82 },
            { z: -5, x: 8.2, y: -.42, w: 16.7, h: 3.53 },
            { z: -1.3, x: 6, y: -.4, w: 15, h: 4.75 },
            { z: 3.25, x: 3.5, y: .2, w: 9, h: 5.3 },
            { z: 5.7, x: .3, y: .25, w: 4.5, h: 3.15 }
        ], 8, INDIGO, { colors: (_, f) => [AQUA, INDIGO, NIGHT, NIGHT, INDIGO, STEEL, INDIGO, PEARL][f] });
        g.at({ yaw: .59, x: .28, z: 4.5 }, m => {
            plate(m, [[0, 1.5], [1, 3.1], [12, 2.24], [15.3, 1], [6, -.2]], 1.16, 2.1, INDIGO, STEEL);
            plate(m, [[-.5, -2.6], [1.8, -.45], [12, -.86], [9.8, -2.52], [3.8, -3.4]], 1.14, 2.7, INDIGO, AQUA);
            for (let j = 0; j < 4; j++) m.at({ x: .86 + j * 1.99, y: -.9 - j * .14, z: 1.26 }, s =>
                plate(s, [[0, .3], [1.2, .22], [2.1, -1.14], [1.66, -1.55]], .72, 1.72, AQUA, JADE));
        });
        // Separate vanes along the trailing edge read as a fan in a bank.
        for (let i = 0; i < 4; i++) g.at({ x: i * 3.18, y: -.5, z: -1 - i * .29, pitch: -.11 * i + .22 }, m => {
            m.plate([[0, -2], [4, -3], [6.2, -11.5], [2.7, -15.21]], .92, INDIGO, { edge: AQUA, under: NIGHT });
            m.plate([[2.5, -5], [5.5, -11.65], [2.92, -14.27]], .27, AQUA, { y: .52, edge: JADE });
        });
        g.loft([
            { z: -13.1, x: 19.8, y: 6, w: 0, h: 0 }, { z: -7, x: 16.6, y: 2.5, w: 2.8, h: 2.83 },
            { z: -3, x: 13.6, w: 2.9, h: 2.1 }, { z: 1, x: 9, w: 1, h: 1 }
        ], 6, PEARL, { colors: (i, f) => !i ? ICE : f < 3 ? AQUA : PEARL });
    });
}

export class Stormray extends SignalBoss {
    constructor(stage, def) {
        super(stage, def);
        this.mesh(carapace(), 'ray', this.root, stage.flatShiny);
        const eyes = new Geo().mirror(g => {
            plate(g, [[3.31, 2.45], [3.51, 3.56], [6.8, 5.24], [5.66, 3.07]], 8.79, 1, ICE, AQUA);
            plate(g, [[4.8, 2.52], [6.51, 3.47], [6.02, 2.65]], 8.67, .82, JADE, JADE);
        });
        this.glowMesh(eyes, 'eyes', this.root, '#54faff', 1.2);
        this.shield(this.root, 6.6, Vector3.Zero(), this.hull);
        this.wings = [];
        for (const [i, side] of [1, -1].entries()) {
            const joint = this.node('shoulder', this.root, new Vector3(side * 5, 0, 0));
            const tip = this.node('tip', joint, new Vector3(side * 11, 0, -1));
            const jaw = this.mesh(feeler(side), 'cephalic-fin', this.root, stage.flatShiny);
            jaw.position.set(side * 5.72, -.76, 8.91);
            this.mesh(wing(side), 'flipper', joint, stage.flatShiny);
            this.mesh(fin(side), 'fin', tip, stage.flatShiny);
            this.socket(i, joint, side * 6.6, 0, 6.1, 3.3);
            this.shield(joint, 4.6, new Vector3(side * 6, 0, 1), this.hull);
            const stripe = new Geo().at({ sx: side, yaw: side * .59, x: side * .28, z: 4.5 }, m => {
                plate(m, [[.23, .07], [.83, 1.15], [6.27, .33], [5.74, -.14]], 1.83, .92, ICE, JADE);
                plate(m, [[6.4, -.22], [6.9, .38], [15.32, .94], [10, -.25]], 1.79, .84, ICE, JADE);
                for (let j = 0; j < 3; j++) m.box(2.5 + j * 1.42, 1.75, 1.38, .68, .47, .6, ICE, { shiftX: -.29 });
            });
            const light = this.glowMesh(stripe, 'wing-edge', tip, '#59f8ff', 1.4);
            this.wings.push({ joint, tip, light, jaw, side });
            // Mirrored diagonals, fired half a beat apart.
            this.volley(i, 3.25, 1 + .68 * i, (origin, k, emit) => {
                for (let j = -2; j <= 2; j++) emit({ origin, target: k, speed: 38, spreadX: .104 * j, spreadY: side * .081 * j });
            });
        }
        this.socket(2, this.root, 0, 3.75, 8.2, 3.35);
        this.socket(3, this.root, 0, -3.8, 7.2, 3.65);
        const iris = new Geo();
        for (let i = 0; i < 6; i++) iris.at({ roll: i * TAU / 6 }, g =>
            plate(g, [[-2.16, 3.1], [-.72, 4.51], [2.4, 3.72], [.41, 3.03]], .71, 1.62, INDIGO, JADE));
        this.eyeRing = this.mesh(iris, 'iris', this.parts[2].node, stage.flatShiny);
        // A rotating corridor splits a storm front. Stay in the gap, then sidestep the bolt.
        this.volley(2, 3.6, 1, (origin, k, emit) => {
            const angle = k * .92;
            for (let j = -3; j <= 3; j++) {
                if (!j) continue;
                emit({ origin, target: k, speed: 33, spreadX: .115 * j * Math.cos(angle), spreadY: .115 * j * Math.sin(angle), kind: 'big' });
            }
        });
        this.volley(2, 3.6, 2.5, (origin, k, emit) => emit({ origin, target: k, speed: 45, kind: 'big' }));
        // A double spiral winds clockwise, then anticlockwise on the next pass.
        for (let j = 0; j < 5; j++) this.volley(3, 3.6, 1 + .19 * j, (origin, k, emit) => {
            const a = (k % 2 ? 1 : -1) * j * TAU / 10 + k * .38;
            for (const side of [-1, 1])
                emit({ origin, target: k, speed: 36, spreadX: side * .152 * Math.cos(a), spreadY: side * .152 * Math.sin(a) });
            if (j === 4) emit({ origin, target: k, speed: 39, kind: 'big' });
        });
        this.applyScale(1);
    }

    socketFrame(frame) {
        frame.loft([{ z: -.91, w: 1.85, h: 1.85 }, { z: -.22, w: 2.36, h: 2.36 },
            { z: -.01, w: 1.83, h: 1.83 }], 10, INK, { colors: (i, face) => !i ? NIGHT : face % 2 ? INDIGO : AQUA });
        ring(frame, .065, .91, .78, .12, 10, STEEL, .14);
        for (let j = 0; j < 5; j++) frame.at({ roll: j * TAU / 5 }, g =>
            plate(g, [[-.14, .21], [-.43, .64], [-.04, .72], [.47, .58], [.24, .26]], .067, .15, NIGHT, INDIGO));
        frame.ico(0, 0, .07, .32, INK, { sz: .52 });
        frame.ico(0, 0, .214, .18, AQUA, { sx: .51, sz: .41 });
    }

    pose(info) {
        const { rail, sRail, introU, fightT, phase, phaseT, downT, hp } = info;
        const u = introU ?? 1, t = fightT + 7 * (u - 1), fall = ease(downT / 4);
        const plunge = phase >= 2 ? ease(phaseT / 2) * Math.sin(phaseT * 1.62) : 0;
        const enter = 1 - ease(u / .85);
        const drift = phase === 0 ? 4 : phase === 1 ? 4 + 4 * ease(phaseT / 3) : 8;
        this.placeOnRail(rail, sRail, 71 + 6 * Math.sin(t * .92) + enter * 52 + 6 * plunge,
            drift * Math.sin(t * .72) - 25 * enter,
            13.2 + 2.4 * Math.sin(t * 1.17) + enter * 28 + plunge * 1.5 - fall * 18,
            .115 * Math.sin(t * .72), .085 * Math.cos(t * 1.17) + .36 * enter,
            -.205 * Math.cos(t * .72) + 1.2 * enter + fall * 4.5);
        const limp = phase === 0 ? 0 : phase === 1 ? .13 * ease(phaseT / .85) : .13;
        for (const { joint, tip, side } of this.wings) {
            joint.rotation.z = side * (.28 * Math.sin(t * 2.1) - limp + .37 * enter);
            tip.rotation.z = side * (.46 * Math.sin(t * 2.1 - 1.05) - limp + .15);
            tip.rotation.x = .18 * Math.sin(t * 2.1 - 1.84) - .22 * enter;
        }
        this.refreshSignals(info);
        for (const [i, { light, jaw, side }] of this.wings.entries()) {
            const surge = this.parts[phase === 0 ? i : phase === 1 ? 2 : 3].charge;
            jaw.rotation.x = .12 * Math.sin(2.1 * t + .7) - .24 * surge;
            jaw.rotation.y = side * (.07 * Math.cos(2.1 * t) + .21 * surge + limp);
            light.setEnabled(hp[i] > 0);
            light.scaling.y = .87 + .12 * Math.sin(t * 4.2) + .18 * surge;
        }
        this.eyeRing.rotation.z = t * .88 + this.parts[2].charge * .33;
        this.eyeRing.scaling.setAll(1 + .11 * this.parts[2].charge);
        this.eyeRing.setEnabled(hp[2] > 0);
    }

    introShot(u) {
        if (u < .52) return { eye: { d: 23, x: 16, y: 4 }, look: { d: this.rail.d, x: this.rail.x, y: this.rail.y } };
        const v = ease((u - .52) / .48);
        return { eye: { d: 42 - v * 49, x: -18 * (1 - v), y: 7 + 7 * v }, look: { d: this.rail.d, x: this.rail.x - 6 * (1 - v), y: this.rail.y } };
    }
}
