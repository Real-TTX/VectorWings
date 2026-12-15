// The flight crew share a pressure suit, with different proportions and individual faces.
// Y up, forward -Z. All joint targets are in the pilot's local frame.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Geo } from '../render/kit.js';
import { makeFace } from './faces.js';

const ink = '#11132f', blue = '#293d98', bright = '#445fc9', steel = '#8d9cbe', white = '#ecebff', orange = '#ff7b18';
const sin = Math.sin, cos = Math.cos;

function node(name, parent, x = 0, y = 0, z = 0) {
    const n = new TransformNode(name, parent.getScene());
    n.parent = parent;
    n.position.set(x, y, z);
    return n;
}

function suit(g, width) {
    g.at({ sx: width }, t => {
        t.at({ pitch: -Math.PI / 2 }, f => f.loft([
            { z: .58, w: .4, h: .32 }, { z: .77, w: .39, h: .32 }, { z: 1.09, w: .62, h: .42 },
            { z: 1.2, w: .65, h: .34 }, { z: 1.265, w: .44, h: .25 }
        ], 10, blue, { colors: (i, face) => !i ? ink : face === 1 || face === 2 ? blue : '#1c2760' }));
        t.box(0, .74, 0, .44, .092, .36, ink, { tx: 1.07 });
        t.box(0, .74, -.192, .135, .075, .032, steel, { back: white });
        t.box(0, .974, -.188, .035, .39, .037, ink);
        t.box(0, 1.04, .175, .38, .44, .15, ink, { tx: 1.1 });
        t.mirror(f => {
            f.at({ x: .166, y: 1.014, z: -.173, roll: -.27 }, h => {
                h.box(0, 0, 0, .085, .467, .055, ink);
                h.box(0, .01, -.03, .065, .42, .022, steel, { back: '#ccd4ed' });
                h.box(0, -.092, -.049, .095, .081, .025, ink, { back: steel });
                h.box(0, -.09, -.064, .06, .038, .01, ink);
            });
            f.at({ x: .222, y: 1.217, z: -.056, roll: .12 }, h => {
                h.box(0, 0, 0, .134, .096, .347, steel, { top: white, tx: .76 });
            });
            f.box(.163, .798, -.148, .085, .135, .079, ink, { back: blue });
            f.box(.163, .84, -.191, .085, .04, .018, bright);
        });
        t.box(-.09, 1.089, -.211, .117, .07, .018, ink);
        t.box(-.09, 1.1, -.222, .095, .015, .009, orange);
        t.box(-.104, 1.075, -.222, .068, .009, .009, '#68daff');
        // Raised collar with segmented orange flotation pads.
        t.cylinder(0, 1.286, 0, .224, .139, 12, ink, { radiusTop: .24 });
        for (let i = -6; i <= 6; i++) {
            const a = i * .394;
            t.at({ x: sin(a) * .251, z: cos(a) * .21, y: 1.288, yaw: a, pitch: .22 }, h => {
                h.box(0, 0, 0, .09, .106, .069, '#cf4316', { top: '#ffac41', front: orange, tx: .92, tz: .78 });
            });
        }
        t.box(0, 1.236, -.206, .218, .127, .043, ink, { tx: 1.07, back: blue, top: bright });
        t.box(0, 1.202, -.232, .141, .028, .016, white);
    });
}

function legs(g, width) {
    g.mirror(f => {
        f.at({ x: .128 * width, y: .35, roll: .07 }, leg => {
            leg.cylinder(0, .12, 0, .097, .424, 8, blue, { radiusTop: .118 });
            leg.cylinder(0, -.099, 0, .091, .218, 8, ink, { top: bright });
            leg.box(0, -.012, -.081, .133, .143, .063, steel, { tx: 1.18, back: '#b8c5e8' });
            leg.box(0, .163, -.084, .151, .126, .065, '#202658', { top: bright });
            leg.box(0, .19, -.117, .146, .033, .018, steel);
        });
        f.box(.15 * width, .101, -.046, .183, .157, .308, ink, { tx: .89, tz: .68, shiftZ: .04, top: '#29325d' });
        f.box(.15 * width, .022, -.047, .191, .044, .318, '#090d20');
    });
}

function segment(mesh, a, b) {
    const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z;
    mesh.position.copyFrom(a);
    mesh.rotation.set(-Math.atan2(y, Math.hypot(x, z)), Math.atan2(x, z), 0);
    mesh.scaling.z = Math.hypot(x, y, z);
}

function arm(parent, side, width, part) {
    const start = new Vector3(side * .32 * width, 1.17, 0);
    const elbow = new Vector3(), wrist = new Vector3(), target = new Vector3(), pole = new Vector3(), direction = new Vector3();
    const sleeve = part(parent, 'sleeve', g => {
        g.loft([{ z: 0, w: .205, h: .21 }, { z: .56, w: .172, h: .18 }, { z: 1, w: .145, h: .14 }], 8, blue);
        g.loft([{ z: -.16, w: .184, h: .2 }, { z: .16, w: .258, h: .247 }, { z: .43, w: .216, h: .209 }],
            8, steel, { colors: (r, f) => r ? (f % 4 === 3 ? steel : white) : bright });
        g.loft([{ z: .48, w: .188, h: .194 }, { z: .55, w: .186, h: .187 }], 8, orange);
        g.ico(0, 0, .986, .079, ink, { sz: 2.8 });
    });
    const cuff = part(parent, 'cuff', g => {
        g.loft([{ z: 0, w: .141, h: .14 }, { z: .29, w: .176, h: .172 }, { z: .78, w: .144, h: .146 },
            { z: .845, w: .157, h: .159 }, { z: 1, w: .131, h: .136 }], 8, ink,
            { colors: (i, f) => [blue, f === 2 || f === 3 ? steel : white, orange, ink][i] });
    });
    const glove = node('hand', parent);
    part(glove, 'glove', g => {
        g.box(0, 0, .057, .108, .078, .125, ink, { tx: .87, top: '#39416b' });
        g.box(-side * .055, .002, .075, .039, .05, .081, ink, { tx: .73 });
        g.box(0, .04, .05, .072, .011, .06, steel);
    });
    const fingers = node('fingers', glove, 0, 0, .094);
    part(fingers, 'knuckles', g => {
        for (let i = 0; i < 3; i++) g.box(side * (i * .027 - .013), 0, .038, .024, .053, .083 - .009 * i, ink, { tx: .77 });
    });
    const index = node('index', glove, -.04 * side, 0, .097);
    part(index, 'finger', g => g.box(0, 0, .041, .029, .044, .088, '#191b37', { tx: .8 }));
    return (t, gesture, amount, headYaw) => {
        const active = side === 1 || gesture === 'console';
        const k = active ? amount : 0;
        const x = side * .362 * width;
        const y = .566 + .008 * sin(t * 1.9 + side), z = -.127 + .014 * sin(t * 1.4);
        let elevation = -1.32, yaw = .14 * side, curl = .87;
        switch (gesture) {
            case 'point':
                target.set(.22 + .066 * sin(t*2.7), 1.255 + .046 * cos(t*4.4), -.598);
                elevation = .095; yaw = .17; curl = 1.13;
                break;
            case 'salute': target.set(.391, 1.577, -.218); elevation = .59; yaw = 1.35; curl = .02; break;
            case 'ear':
                target.set(.421 * cos(headYaw), 1.442, -.041 - .421 * sin(headYaw));
                elevation = 1.31; yaw = 1.23 + headYaw; curl = .12; break;
            case 'console':
                target.set(side * (.22 + .038 * sin(t * 3.2)), .951 + .018 * sin(t * 5 + side), -.516);
                elevation = -.45 + .07 * sin(t * 5 + side); yaw = .27 * side; curl = .31; break;
            default: target.set(x, y, z); curl = .87;
        }
        wrist.set(x + (target.x - x) * k, y + (target.y - y) * k, z + (target.z - z) * k);
        // Two equal length bones meet on the circle perpendicular to shoulder–wrist.
        wrist.subtractToRef(start, direction);
        const length = direction.length();
        direction.normalize();
        pole.set(side * (.56 + .48 * k), -.88 * k, .96 - k);
        direction.scaleToRef(Vector3.Dot(pole, direction), elbow);
        pole.subtractInPlace(elbow).normalize().scaleInPlace(Math.sqrt(Math.max(0, .336 ** 2 - length ** 2 * .25)));
        Vector3.LerpToRef(start, wrist, .5, elbow);
        elbow.addInPlace(pole);
        segment(sleeve, start, elbow);
        segment(cuff, elbow, wrist);
        glove.position.copyFrom(wrist);
        glove.rotation.set(1.32 - (elevation + 1.32) * k, Math.PI + yaw * k, 0);
        fingers.rotation.x = .87 + k * (curl - .87);
        index.rotation.x = gesture === 'point' && active ? .8 * (1 - k) : fingers.rotation.x;
    };
}

export class CrewMember {
    constructor(stage, key) {
        const width = { mira: 1, brakk: 1.17, sola: .93, pip: .91 }[key] ?? 1;
        this.phase = { mira: .1, brakk: 2.6, sola: 4.1, pip: 5.7 }[key] ?? 0;
        this.root = new TransformNode('crew-' + key, stage.scene);
        const part = (parent, name, draw, mat = stage.flat) => {
            const geo = new Geo({ vary: .022 });
            draw(geo);
            const mesh = geo.build(key + '-' + name, stage.scene, mat);
            mesh.parent = parent;
            return mesh;
        };
        this.body = node('torso', this.root);
        part(this.root, 'legs', g => legs(g, width));
        part(this.body, 'suit', g => suit(g, width));
        this.arms = [-1, 1].map(s => arm(this.body, s, width, part));
        this.head = node('head', this.body, 0, 1.66, -.026);
        this.animateFace = makeFace(key, this.head, part, node, stage);
        this.pose(0);
    }

    pose(time, { talk = 0, look = 0, tilt = 0, gesture = 'rest', amount = 0, mood = 'calm' } = {}) {
        const t = time + this.phase;
        const breath = sin(t * 2.09) * .005;
        // The torso pivots at the hips as the pilot reaches over the console.
        const lean = amount * (gesture === 'point' ? .098 : gesture === 'console' ? .046 : 0);
        this.body.position.set(.014 * sin(t * .93), breath - .022*lean, .008 * cos(t * 1.43) + .78*lean);
        this.body.rotation.set(-lean, -look * .17, .01 * sin(t * 1.7));
        this.head.rotation.set(tilt + .018 * sin(t * 1.71) - talk * .029, -look * .83 + .019 * sin(t * 1.12),
            .025 * sin(t * 1.56) + (mood === 'concerned' ? .06 : 0));
        this.animateFace(t, talk, mood, look, tilt);
        for (const pose of this.arms) pose(t, gesture, amount, this.head.rotation.y);
    }

    dispose() { this.root.dispose(); }
}
