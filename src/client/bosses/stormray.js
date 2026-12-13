// Pelagos · Sturmrochen. Each side has a shoulder and an independently folding tip.
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Geo } from '../render/kit.js';
import { ease } from './base.js';
import { ring, SignalBoss, TAU } from './signal.js';

const NIGHT = '#191937', INDIGO = '#4944a1', AQUA = '#25aebd', ICE = '#c9f8ff', GOLD = '#ffc767';

function carapace() {
    const body = new Geo();
    body.loft([
        { z: -25, w: .6, h: .6, y: 1 }, { z: -11, w: 4, h: 5, y: -1 },
        { z: -1, w: 17, h: 14 }, { z: 5, w: 13, h: 11 },
        { z: 8, w: 5, h: 4, y: 1 }
    ], 8, NIGHT, { colors: (_, face) => [AQUA, INDIGO, AQUA, NIGHT, INDIGO, ICE, INDIGO, NIGHT][face] });
    body.at({ pitch: -.58 }, g => g.box(0, 7, -2, 1.8, 12, 8, INDIGO, { tx: .08, tz: .13, front: GOLD }));
    body.mirror(m => {
        m.at({ x: 4.4, y: -3.2, z: 2, roll: -.7 }, g => {
            g.box(0, 0, 0, 4, 7, 6, NIGHT, { tx: 1.36, front: INDIGO });
            for (let j = 0; j < 3; j++) g.box(0, .6 - j * 1.4, 3.2, 4 - .54 * j, .71, .65, AQUA, { tx: 1.16, top: ICE });
        });
        m.loft([
            { z: -2, x: 5.2, w: 4, h: 7 }, { z: 5, x: 6.1, w: 3, h: 6 },
            { z: 11, x: 7.3, w: 1.7, h: 2, y: 2 }, { z: 15, x: 6.4, w: 0, h: 0, y: 5.3 }
        ], 6, GOLD, { colors: (i, face) => i === 2 || face === 2 ? GOLD : INDIGO });
        m.at({ x: 4.7, y: 4.5, z: 3, roll: .45 }, g => {
            g.box(0, 0, 0, 4.7, 1.4, 5, NIGHT, { tx: .8, tz: .92 });
            g.box(0, 1, -.25, 5, .82, 5.3, AQUA, { tx: .75 });
        });
        m.plate([[0, -20], [5, -24], [0, -15]], .65, AQUA, { edge: GOLD });
    });
    return body;
}

function wing(side) {
    return new Geo().at({ sx: side }, g => {
        g.loft([
            { z: -12, x: 9, w: 3, h: .7 }, { z: -2, x: 5, w: 16, h: 5 },
            { z: 3, x: 5, w: 13, h: 5.4 }, { z: 6, x: 6.6, w: 6, h: 4 }
        ], 6, INDIGO, { colors: (i, f) => f === 1 ? AQUA : i === 2 ? INDIGO : NIGHT });
        g.plate([[0, -3], [9, -9], [9, 0], [1, 4]], .55, AQUA, { y: 1.7, edge: GOLD });
        g.at({ x: 6.7, y: 3.6, z: 2.5, roll: -.47 }, m => {
            m.box(0, 1, 0, 2.7, 7.3, 5, AQUA, { tx: .3, tz: .5, front: INDIGO });
            m.box(0, 5.6, 0, .86, 3.2, 2.6, GOLD, { tx: .07, tz: .07 });
        });
        for (let i = 0; i < 3; i++)
            g.box(2.4 + 1.6 * i, 2.6, -.5 - i, .55, .4, 3.9, ICE);
    });
}

function fin(side) {
    return new Geo().at({ sx: side }, g => {
        g.plate([[-2, 4], [4, 3], [15, -3], [9, -6], [-2, -8]], 1.6, INDIGO, { edge: AQUA, under: NIGHT });
        g.plate([[-1, 3], [4, 2], [12, -3], [-1, -6]], .58, AQUA, { y: 1, edge: ICE });
        // Swept leading edge with layered facets, visible from below in a bank.
        g.loft([
            { z: -6, x: 7, y: -.3, w: 12, h: 1 }, { z: -2, x: 7, w: 16, h: 4.2 },
            { z: 2.4, x: 3, w: 8, h: 5.3 }, { z: 4.9, x: 1, w: 5, h: 1.5 }
        ], 6, INDIGO, { colors: (_, face) => [AQUA, INDIGO, GOLD, NIGHT, INDIGO, AQUA][face] });
        for (let j = 0; j < 3; j++) g.at({ x: 2.6 + j * 2.5, z: 3.4 - 1.23 * j, roll: -.6, yaw: .45 }, m =>
            m.box(0, -.38, 0, .7, 3.7 - .5 * j, .9, ICE, { tx: .44, front: GOLD }));
        for (let i = 0; i < 3; i++) g.at({ x: i * 3, y: -.3, z: i * .72 }, m => {
            m.plate([[0, -2], [4, -3], [5, -12], [2, -15]], .8, INDIGO, { edge: AQUA, under: NIGHT });
        });
        g.loft([
            { z: -9, x: 16, y: 5, w: 0, h: 0 }, { z: -4, x: 14, y: 1.4, w: 3, h: 3 },
            { z: 1, x: 10, w: 2, h: 1 }
        ], 5, GOLD);
    });
}

export class Stormray extends SignalBoss {
    constructor(stage, def) {
        super(stage, def);
        this.mesh(carapace(), 'ray', this.root, stage.flatShiny);
        const eyes = new Geo().mirror(g => {
            g.at({ x: 4.7, y: 4.5, z: 5.6, roll: .45 }, m => m.box(0, 0, 0, 3.2, .54, .24, ICE));
        });
        this.glowMesh(eyes, 'eyes', this.root, '#54faff', 1.2);
        this.shield(this.root, 6.6, Vector3.Zero(), this.hull);
        this.wings = [];
        for (const [i, side] of [1, -1].entries()) {
            const joint = this.node('shoulder', this.root, new Vector3(side * 5, 0, 0));
            const tip = this.node('tip', joint, new Vector3(side * 11, 0, -1));
            this.mesh(wing(side), 'flipper', joint, stage.flatShiny);
            this.mesh(fin(side), 'fin', tip, stage.flatShiny);
            this.socket(i, joint, side * 6.6, 0, 6.1, 3.3);
            this.shield(joint, 4.6, new Vector3(side * 6, 0, 1), this.hull);
            const stripe = new Geo().at({ sx: side, yaw: side * .48, x: side * 8.5, z: .7 }, m =>
                m.box(0, 0, 0, 10.2, .48, .55, ICE));
            const light = this.glowMesh(stripe, 'wing-edge', tip, '#59f8ff', 1.4);
            this.wings.push({ joint, tip, light, side });
            // Mirrored diagonals, fired half a beat apart.
            this.volley(i, 3.25, 1 + .68 * i, (origin, k, emit) => {
                for (let j = -2; j <= 2; j++) emit({ origin, target: k, speed: 38, spreadX: .104 * j, spreadY: side * .081 * j });
            });
        }
        this.socket(2, this.root, 0, 3.75, 8.2, 3.35);
        this.socket(3, this.root, 0, -3.8, 7.2, 3.65);
        this.eyeRing = this.mesh(ring(new Geo(), 0, 4.35, 3.45, .68, 7, GOLD, .22), 'iris', this.parts[2].node, stage.flatShiny);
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
        frame.loft([{ z: -.91, w: 1.85, h: 1.85 }, { z: -.14, w: 2.45, h: 2.45 },
            { z: .01, w: 1.71, h: 1.71 }], 6, NIGHT, { colors: (i, face) => !i ? NIGHT : face % 2 ? INDIGO : AQUA });
        ring(frame, .065, .91, .77, .12, 6, GOLD, .28);
        frame.ico(0, 0, .035, .73, INDIGO, { sz: .32, colorOf: y => y > .15 ? AQUA : y < -.1 ? INDIGO : NIGHT });
        frame.ico(0, 0, .195, .23, ICE, { sy: .4, sz: .3 });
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
        for (const [i, { joint, tip, light, side }] of this.wings.entries()) {
            const limp = phase === 0 ? 0 : phase === 1 ? .13 * ease(phaseT / .85) : .13;
            joint.rotation.z = side * (.28 * Math.sin(t * 2.1) - limp + .37 * enter);
            tip.rotation.z = side * (.46 * Math.sin(t * 2.1 - 1.05) - limp + .15);
            light.setEnabled(hp[i] > 0);
        }
        this.eyeRing.rotation.z = t * 1.25;
        this.eyeRing.setEnabled(hp[2] > 0);
        this.refreshSignals(info);
    }

    introShot(u) {
        if (u < .52) return { eye: { d: 23, x: 16, y: 4 }, look: { d: this.rail.d, x: this.rail.x, y: this.rail.y } };
        const v = ease((u - .52) / .48);
        return { eye: { d: 42 - v * 49, x: -18 * (1 - v), y: 7 + 7 * v }, look: { d: this.rail.d, x: this.rail.x - 6 * (1 - v), y: this.rail.y } };
    }
}
