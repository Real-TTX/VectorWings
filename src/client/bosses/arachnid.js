// Boss 4 · Arachnida: a four-legged siege walker striding through the ruins of Altglanz.
// Phase 1 its two grabber arms with cannons, phase 2 the glowing eye shield, phase 3 the red core eye behind it.
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Geo } from '../render/kit.js';
import { DRONE_BASE } from '../level.js';
import { BossBase, ease, every, clamp } from './base.js';
import { bearing, plate } from './carapace.js';

const STEEL = '#514f6d', FACET = '#817d9c', EDGE = '#bbb6c7', DARK = '#26243b', GAP = '#100f21';
const RED = '#b62a46', RED_DARK = '#641731', COPPER = '#f78661';
const HEIGHT = 14;
const SENSORS = [[4, 1.63, .78], [5.57, 2.41, .56], [4.88, .37, .44]];
const LEGS = [
    { x: 6, z: 5, phase: 0 }, { x: -6, z: 5, phase: Math.PI },
    { x: 6, z: -6, phase: Math.PI }, { x: -6, z: -6, phase: 0 }
];
const THIGH = 12, SHIN = 22.95;
const FOOT = new Vector3(SHIN, 0, 0);

// Four soft contact shadows and the broad penumbra under the body in a single draw.
// The y coordinate selects a blob. Each anchor holds local x, height, z and opacity.
function streetShadow(stage, root, legs) {
    const vertexSource = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
uniform vec4 anchors[5];
varying vec3 mask;
void main() {
    vec4 a = anchors[int(position.y)];
    vec2 radius = position.y < 4. ? vec2(2.4, 3.8) : vec2(12., 22.);
    vec2 v = position.xz * radius + a.xz;
    mask = vec3(position.xz, a.w);
    gl_Position = worldViewProjection * vec4(v.x, a.y, v.y, 1.);
}`;
    const fragmentSource = `
precision highp float;
varying vec3 mask;
void main() {
    float falloff = 1. - smoothstep(.07, 1., dot(mask.xy, mask.xy));
    gl_FragColor = vec4(.006, .004, .022, mask.z * falloff);
}`;
    const material = new ShaderMaterial('walker-shadow', stage.scene, { vertexSource, fragmentSource }, {
        attributes: ['position'], uniforms: ['worldViewProjection', 'anchors'], needAlphaBlending: true
    });
    material.disableDepthWrite = true;
    const g = new Geo({ vary: 0 });
    for (let i = 0; i <= 4; i++) g.quad([-1, i, -1], [1, i, -1], [1, i, 1], [-1, i, 1], '#ffffff', [0, i - 1, 0]);
    const mesh = g.build('walker-shadow', stage.scene, material);
    mesh.parent = root;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.onDisposeObservable.addOnce(() => material.dispose());
    const anchors = [...legs.map(leg => leg.anchor), new Vector4(0, .07, 1, .41)];
    const values = new Float32Array(20);
    return (yaw, visible) => {
        mesh.setEnabled(visible);
        if (!visible) return;
        mesh.rotation.y = -yaw;
        anchors.forEach((v, i) => v.toArray(values, i * 4));
        material.setArray4('anchors', values);
    };
}

// Two-link inverse kinematics. Aim at the street, then transform the target back to the
// socket so that swaying sideways and rearing up don't pull the toes into the buildings.
function stepLeg(leg, stride, lateral, yaw, body, scale) {
    const { spec, hip, thigh, knee } = leg;
    const front = spec.z > 0;
    const phase = stride + spec.phase;
    const lift = Math.max(0, Math.sin(phase));
    const x = (Math.sign(spec.x) * (front ? 22.8 : 18.4) + lateral) / scale;
    const y = 4.1 * lift * lift - body.position.y;
    const z = (front ? 21 : -18) + Math.cos(phase) * 3.8;
    leg.anchor.set(x, front ? .32 : .07, z, .77 - .57 * lift);
    const dx = x * Math.cos(yaw) - z * Math.sin(yaw) - spec.x;
    const behind = x * Math.sin(yaw) + z * Math.cos(yaw);
    const dy = y * Math.cos(body.rotation.x) + behind * Math.sin(body.rotation.x) - hip.position.y;
    const dz = behind * Math.cos(body.rotation.x) - y * Math.sin(body.rotation.x) - spec.z;
    const span = Math.hypot(dx, dz);
    const cos = clamp((span * span + dy * dy - THIGH * THIGH - SHIN * SHIN) / (2 * THIGH * SHIN), -.98, .98);
    const bend = -Math.acos(cos);
    hip.rotation.y = Math.atan2(-dz, dx);
    thigh.rotation.z = Math.atan2(dy, span) - Math.atan2(SHIN * Math.sin(bend), THIGH + SHIN * cos);
    knee.rotation.z = bend;
    leg.landed = leg.airborne && lift === 0;
    leg.airborne = lift > 0;
}

// Long plates leave the inner piston and its collars visible at each joint.
function legPlate(g, start, end, size, color) {
    const length = end - start;
    g.at({ x: start, yaw: Math.PI / 2, sx: size, sy: size, sz: length }, m => {
        m.loft([
            { z: 0, w: 2, h: 2 }, { z: .22, w: 3.8, h: 4, y: .2 }, { z: .66, w: 3.2, h: 3.2, y: .4 },
            { z: 1, w: 1.8, h: 1.8, y: .3 }
        ], 8, DARK, { colors: (r, f) => f === 1 ? FACET : f >= 4 && f <= 6 ? DARK : r === 0 ? STEEL : color });
        m.mirror(s => s.at({ yaw: Math.PI / 2 }, p => {
            plate(p, [[-.21, -.76], [-.24, 1.15], [-.48, 1.26], [-.63, -.32], [-.56, -.8]], 1.88, .66, STEEL, FACET);
            for (let i = 0; i < 3; i++) p.box(-.29 - .073 * i, .24, 1.89, .04, 1.14, .04, i === 0 ? RED : GAP);
        }));
    });
}

function pivot(g, radius) {
    g.at({ s: radius }, joint => {
        joint.loft([{ z: -.92, w: 2, h: 2 }, { z: .92, w: 2, h: 2 }], 10, GAP);
        for (const sz of [-1, 1]) joint.at({ sz }, m => {
            bearing(m, 1.03, .94, .59, .25, STEEL, FACET, 10);
            m.loft([{ z: .9, w: 1.2, h: 1.2 }, { z: 1.12, w: .85, h: .85 }], 8, RED, { colors: () => RED_DARK });
            m.box(0, 0, 1.13, .52, .11, .04, COPPER);
        });
    });
}

function shin(g) {
    pivot(g, 2.15);
    legPlate(g, .45, 10.4, 1.22, STEEL);
    legPlate(g, 10.2, 20.7, .74, DARK);
    g.at({ yaw: Math.PI / 2 }, m => {
        m.loft([{ z: 5, w: 2.8, h: 2.6 }, { z: 18, w: 1.2, h: 1.8 }], 8, GAP);
        for (const z of [8.6, 9.5]) m.box(0, 0, z, 2.46, 2.42, .42, FACET, { top: EDGE });
        m.loft([{ z: 16.8, w: 1.8, h: 2 }, { z: 20.1, w: 2.5, h: 2.6 }, { z: 23, w: .24, h: .62, y: -.52 }], 6,
            DARK, { colors: (r, f) => r ? f === 1 ? EDGE : FACET : DARK });
        m.mirror(s => s.loft([{ z: 19, x: .6, w: .7, h: 1.3 }, { z: 20.8, x: 1, w: 1, h: 1.8 },
            { z: 22.8, x: 1.8, w: 0, h: 0, y: -.6 }], 5, STEEL));
    });
    // Hooked kneecap sweeps up over the skyline.
    g.loft([{ z: -1.6, w: 3.3, h: 1.5, y: 1.6 }, { z: 0, w: 6.6, h: 4.5, x: -.6, y: 2.1 },
        { z: 1.6, w: 3.3, h: 1.5, y: 1.6 }], 6, DARK, { colors: (r, f) => f === 0 ? FACET : f === 1 ? RED_DARK : STEEL });
}

export class Arachnid extends BossBase {
    constructor(stage, def) {
        super(stage, def);
        const root = this.root;
        this.body = this.node('body', root, new Vector3(0, HEIGHT, 0));

        // High vaulted crown, inset sensor mask and the ridges of the abdomen.
        const hull = new Geo({ vary: .05, seed: 71 });
        const lights = new Geo({ vary: 0 });
        hull.loft([
            { z: -26, w: 1.8, h: 2, y: 1 }, { z: -18, w: 14, h: 11, y: 3 }, { z: -11, w: 12, h: 10, y: 2.4 },
            { z: -7, w: 8, h: 5, y: .8 }, { z: 2, w: 15, h: 9 }, { z: 9, w: 13, h: 11, y: 1 }, { z: 12, w: 7, h: 6, y: .55 }
        ], 8, GAP, { colors: (r, f) => f === 1 ? STEEL : f >= 4 && f <= 6 ? GAP : DARK });
        for (let i = 0; i < 4; i++) hull.at({ y: 6.7 - .31 * i, z: -19 + i * 4.3, pitch: -.34 }, g => {
            g.box(0, 0, 0, 10.4, 3.2, 4.5, STEEL, { tx: .41, tz: .71, top: FACET, front: DARK });
            g.box(0, 1.72, 0, 1.4, .45, 2.6, RED_DARK, { top: RED });
        });
        hull.loft([{ z: -5, w: 2, h: 3.4, y: 6 }, { z: 4, w: 6.7, h: 7, y: 5.3 },
            { z: 10.6, w: 5, h: 5.2, y: 5.3 }, { z: 14.4, w: .65, h: 1, y: 3.2 }], 6, DARK,
            { colors: (r, f) => f === 1 ? FACET : f < 3 ? STEEL : DARK });
        hull.mirror(g => {
            // Swept temples and an asymmetric row of smaller sensor sockets below each brow.
            g.loft([{ z: -5, w: .8, h: 2, x: 8.7, y: 6.8 }, { z: 4.1, w: 6.3, h: 7.2, x: 5.6, y: 3.5 },
                { z: 10.6, w: 5, h: 4.5, x: 4.9, y: 3.3 }, { z: 14, w: 1.1, h: 1.3, x: 2.2, y: 2.3 }], 6, DARK,
                { colors: (r, f) => f === 1 ? FACET : f === 0 ? STEEL : f === 2 ? DARK : GAP });
            plate(g, [[1.8, 2], [4.1, 4.1], [6.8, 4.4], [6.8, .8], [4.6, -2.5], [2.4, -1.5]], 12.35, 3.75, GAP, STEEL);
            plate(g, [[2.55, 2.1], [5.15, 5], [7, 5.4], [6.1, 3.45]], 13.15, 2.25, STEEL, FACET);
            plate(g, [[3, -.9], [6.9, .8], [5.4, -2.8], [3.7, -3.1]], 12.8, 2.7, STEEL, FACET);
            for (const [x, y, r] of SENSORS) {
                g.ico(x, y, 12.4, r + .21, RED_DARK, { sz: .55 });
                g.at({ x, y }, s => bearing(s, 12.95, r + .26, r * .8, .64, DARK, STEEL, 8));
            }
            // Shoulder sockets stay on the body once the arms break away.
            g.at({ x: 5, y: -2.35 }, s => {
                s.ico(0, 0, 9.5, 2.5, GAP);
                bearing(s, 11.65, 2.29, 1.43, 2.5, DARK, FACET, 10);
                for (let i = -1; i < 2; i++) s.box(i * .6, 0, 11.57, .33, 1.4, .15, RED_DARK);
            });
        });
        lights.mirror(g => {
            for (const [x, y, r] of SENSORS)
                g.ico(x, y, 12.92, r * .76, '#ff3428', { sz: .6 });
        });
        bearing(hull, 12.95, 3.74, 2.64, 2.72, DARK, FACET);
        this.mesh(hull, 'arachnid-hull', this.body, stage.flatShiny);
        this.lights = this.glowMesh(lights, 'arachnid-lights', this.body, '#ff3020', 1);

        this.fangs = [-1, 1].map(side => {
            const fang = new Geo({ vary: .03 });
            fang.at({ sx: side }, g => {
                g.loft([{ z: -3.8, w: 1.4, h: 2 }, { z: 0, w: 2.35, h: 4, y: -.6 },
                    { z: 2, w: 1.46, h: 2.25, y: -2.07 }, { z: 3.6, w: 0, h: 0, x: -1.58, y: -3.18 }], 6, DARK,
                    { colors: (r, f) => r === 2 ? f < 3 ? EDGE : STEEL : f === 2 ? RED : STEEL });
                g.at({ y: -1.98, z: 1.8, pitch: -.53 }, s => s.box(0, 0, 0, 1.6, .38, 1.13, DARK));
            });
            const mesh = this.mesh(fang, 'fang', this.body);
            mesh.position.set(side * 3.15, -1.86, 11.8);
            return { side, mesh };
        });

        // Legs: hip (swing) → thigh (lift) → knee → shin down to the street
        this.legs = LEGS.map((spec, i) => {
            const hip = this.node('hip' + i, this.body, new Vector3(spec.x, -1, spec.z));
            const thigh = this.node('thigh' + i, hip);
            const width = spec.z > 0 ? 1.1 : 1.32;
            const t = new Geo({ vary: .05, seed: 80 + i });
            t.ico(0, 0, 0, 2.5, GAP);
            legPlate(t, .7, 9.6, 1.17, STEEL);
            t.at({ yaw: Math.PI / 2 }, m => {
                m.loft([{ z: 7.7, w: 2, h: 2 }, { z: 11.6, w: 2, h: 2 }], 8, DARK);
                for (const z of [8.4, 9.1]) m.box(0, .15, z, 2.72, 2.72, .35, RED, { top: COPPER });
                m.loft([{ z: 1, w: 1, h: 1, y: -1.2 }, { z: 8, w: .8, h: .8, y: -2 },
                    { z: 11.7, w: .65, h: .65, y: -1.15 }], 6, FACET);
            });
            this.mesh(t, 'thigh', thigh).scaling.set(1, width, width);
            const knee = this.node('knee' + i, thigh, new Vector3(THIGH, 0, 0));
            const k = new Geo({ vary: .05, seed: 90 + i });
            shin(k);
            this.mesh(k, 'shin', knee).scaling.set(1, width, width);
            return { spec, hip, thigh, knee, airborne: false, landed: false, anchor: Vector4.Zero() };
        });
        this.shadow = streetShadow(stage, root, this.legs);

        // Parts 0/1: grabber arms. Only their outer shells recoil, keeping the hit centres stable.
        this.arms = [-1, 1].map((side, i) => {
            const shoulder = this.node('shoulder' + i, this.body, new Vector3(5 * side, -2.4, 9.5));
            const a = new Geo({ vary: .05, seed: 100 + i });
            a.at({ pitch: .5 }, u => {
                u.loft([{ z: 0, w: 3.2, h: 3.2 }, { z: 3.8, w: 2.6, h: 3.2 }, { z: 6, w: 1.6, h: 1.8 },
                    { z: 8, w: 1.4, h: 1.5 }], 6, DARK, { colors: (r, f) => r === 2 ? FACET : f < 3 ? STEEL : DARK });
                for (const z of [3.8, 4.5]) u.box(0, 0, z, 2.6, 3.15, .29, RED_DARK, { top: RED });
            });
            this.mesh(a, 'upper-arm', shoulder);
            const fore = this.node('fore' + i, shoulder, new Vector3(0, -3.8, 7));
            const f = new Geo({ vary: .05, seed: 110 + i });
            f.loft([{ z: -.9, w: 2.5, h: 2.4 }, { z: 1, w: 4.6, h: 4.4 }, { z: 4, w: 5.3, h: 5 },
                { z: 6.3, w: 3.9, h: 3.9 }, { z: 8.25, w: 2.7, h: 2.7 }], 8, GAP,
                { colors: (r, n) => n === 1 ? RED : n < 4 ? RED_DARK : DARK });
            bearing(f, 7.55, 2.16, 1.48, 1.4, RED, COPPER, 10);
            bearing(f, 8.5, 1.56, 1.13, 1.3, DARK, FACET, 10);
            f.mirror(m => {
                m.loft([{ z: 2, x: 1.6, w: .8, h: 2.2 }, { z: 4, x: 2.28, w: 1.54, h: 3.22 },
                    { z: 7.9, x: 2.78, w: 1.15, h: 2.05 }, { z: 10, x: 2.39, w: .76, h: 1.44, y: -.58 },
                    { z: 11.65, x: 1.15, w: 0, h: 0, y: -1.65 }], 6, DARK,
                    { colors: (r, n) => r >= 2 ? n < 3 ? EDGE : STEEL : n === 1 ? FACET : DARK });
            });
            const casing = this.mesh(f, 'fore-arm', fore);
            const glow = new Geo({ vary: 0 });
            glow.ico(0, 0, 8.32, 1.08, '#ffe494', { sz: .62, detail: 1 });
            glow.mirror(g => g.at({ x: 1.43, y: 1.69, z: 4.4, roll: -.7 }, m => m.box(0, 0, 0, .48, .4, 2.1, '#ff531c')));
            const lens = this.glowMesh(glow, 'arm-light', fore, '#ff913a', 1.1);
            this.part(i, fore, 3.2, new Vector3(0, 0, 4));
            return { shoulder, fore, side, casing, lens };
        });

        // Parts 2/3: armoured shutter over the exposed iris. The inner focus traverses with the sweep.
        this.core = this.node('core', this.body, new Vector3(0, .8, 11.6));
        const eye = new Geo({ vary: 0 });
        eye.ico(0, 0, .58, 2.25, '#ff3824', { detail: 1, sz: .81 });
        eye.ico(0, 0, 1.98, 1.39, '#ffbb38', { sz: .52, detail: 1 });
        eye.ico(0, 0, 2.61, .65, '#fff3a5', { sy: 1.5, sz: .34 });
        this.eye = this.glowMesh(eye, 'core-eye', this.core, '#ff975d', 1.3);
        const iris = new Geo({ vary: .02 });
        for (let i = 0; i < 8; i++) iris.at({ roll: i * Math.PI / 4 }, g => {
            plate(g, [[-.8, 2.5], [0, 1.61], [.53, 1.74], [1, 2.51]], 2.42, 1.4, DARK, RED);
        });
        this.iris = this.mesh(iris, 'iris', this.core);
        this.visor = this.node('visor', this.body, new Vector3(0, .8, 12.4));
        const v = new Geo({ vary: .04, seed: 120 });
        v.loft([{ z: -.5, w: 6.7, h: 6.6 }, { z: 1.4, w: 6, h: 5.8 }], 10, GAP);
        bearing(v, 1.44, 3.37, 2.45, 1.23, RED_DARK, STEEL);
        this.mesh(v, 'visor', this.visor);
        this.shutters = [-1, 1].map(side => {
            const shell = new Geo({ vary: .03 });
            shell.at({ sy: side }, g => {
                plate(g, [[-3.1, .32], [3.1, .32], [2.4, 1.84], [1.08, 2.69], [-1.08, 2.69], [-2.4, 1.84]], 2.08, .96, STEEL, FACET);
                plate(g, [[-1.6, 2.1], [0, .38], [1.6, 2.1], [.68, 2.6], [-.68, 2.6]], 2.42, .62, DARK, STEEL);
            });
            return { side, mesh: this.mesh(shell, 'shutter', this.visor) };
        });
        const beam = new Geo({ vary: 0 });
        beam.ico(0, 0, 1.55, 1.25, '#ff4118', { sx: 1.38, sz: .45, detail: 1 });
        beam.ico(0, 0, 2.07, .58, '#fff89d', { sy: 1.52, sz: .3 });
        this.visorGlow = this.glowMesh(beam, 'visor-glow', this.visor, '#ff751b', 1.1);
        this.part(2, this.visor, 3.6, new Vector3(0, 0, .6));
        this.part(3, this.core, 2.8);

        // Armour against lasers and the hull the ships crash into
        this.shield(this.node('thorax', this.body, new Vector3(0, .5, 2)), 6.5);
        this.shield(this.node('abdomen', this.body, new Vector3(0, 2.8, -17)), 7);
        this.shield(this.body, 7, new Vector3(0, 0, 2), this.hull);
        this.shield(this.body, 7.5, new Vector3(0, 2.8, -17), this.hull);
        this.applyScale(1.45);
    }

    pose(info) {
        const { rail, sRail, introU, fightT, phase, phaseT, hp, downT } = info;
        const time = this.stage.time;
        let d = 70, x = 0, y = 0, yaw = 0, pitch = 0, roll = 0, gait = time * 5.5, crouch = 0, rear = 0;
        if (introU !== null) {
            // Rises out of the ruins: legs unfold, the body lifts, then it rears up and roars.
            const rise = ease(introU / .55);
            y = -30 + 30 * rise;
            crouch = 1 - rise;
            rear = Math.sin(Math.max(0, introU - .55) / .45 * Math.PI) * .45;
            gait = introU * 6;
        } else {
            d = 68 + Math.sin(fightT * .3) * 6;
            x = Math.sin(fightT * .36) * 7;
            yaw = Math.cos(fightT * .36) * .12;
            if (phase >= 2) {
                d -= 6;
                gait = time * 7.5;
                const c = (phaseT - 2) % 7.5;
                if (phaseT > 2) {
                    if (c < .8) { crouch = ease(c / .8) * .6; rear = ease(c / .8) * .35; }
                    else if (c < 1.8) { d -= 30 * ease((c - .8) / 1); crouch = .6 - ease((c - .8) / 1) * .6; }
                    else if (c < 2.4) d -= 30;
                    else if (c < 4) d -= 30 * (1 - ease((c - 2.4) / 1.6));
                }
            }
        }
        if (downT >= 0) {
            crouch = Math.min(1.4, downT * .6);
            roll = downT * .18;
            pitch = downT * .08;
            y = -downT * downT * 1.6;
            gait = 0;
        }
        this.placeOnRail(rail, sRail, d, x, y, yaw, 0, roll);
        // Body bob and the rearing pose
        this.body.position.y = HEIGHT - crouch * 7 + Math.abs(Math.sin(gait)) * .7;
        this.body.rotation.x = -rear + pitch;
        const stride = introU !== null ? gait : 6 + (fightT - Math.max(0, downT)) * 5.5 + (phase >= 2 ? phaseT * 2 : 0);
        for (const leg of this.legs) stepLeg(leg, stride, x, yaw, this.body, this.scale);
        this.shadow(yaw, downT < 0 && y > -.03);
        // Arms reach towards the squadron and recoil when they fire
        for (const [i, arm] of this.arms.entries()) {
            arm.shoulder.setEnabled(hp[i] > 0);
            arm.shoulder.rotation.x = .2 + Math.sin(time * 1.6 + i * 2) * .18 + (introU !== null ? (1 - introU) * .9 : 0);
            arm.shoulder.rotation.y = arm.side * (.15 + Math.sin(time * 1.1 + i) * .12);
            arm.fore.rotation.x = -.5 + Math.sin(time * 2.1 + i) * .15;
            const volley = (phaseT - i * 1.2 + 2.4) % 2.4;
            const kick = phase === 0 && introU === null && volley < .48 ? Math.sin(volley % .12 * Math.PI / .12) : 0;
            arm.casing.position.z = arm.lens.position.z = -.79 * kick;
            arm.lens.scaling.x = arm.lens.scaling.y = 1 + kick * .26;
        }
        const scan = phaseT % 3.8;
        const sweep = ease((scan - .9) / .86) * 2 - 1;
        const aperture = phase === 1 ? .55 + .7 * ease((scan - .25) / .64) * (1 - ease((scan - 1.67) / .53)) : 0;
        for (const { side, mesh } of this.shutters) mesh.position.y = side * aperture;
        this.visor.setEnabled(hp[2] > 0);
        this.visorGlow.scaling.y = .22 + aperture * .71;
        this.visorGlow.position.x = phase === 1 ? (Math.floor(phaseT / 3.8) % 2 ? 1 : -1) * sweep * (1 - ease((scan - 2) / .5)) * ease(scan / .5) : 0;
        const flare = phase >= 2 ? ease((phaseT % 2.6 - .35) / .64) * (1 - ease((phaseT % 2.6 - 1) / .42)) : 0;
        this.iris.rotation.z = time * .63 + flare;
        this.iris.scaling.x = this.iris.scaling.y = 1 + flare * .22;
        this.eye.scaling.setAll(1 + Math.sin(time * 9) * .04 + flare * .13);
        this.core.setEnabled(hp[2] <= 0 && (hp[3] > 0 || downT < 0));
        for (const { side, mesh } of this.fangs) {
            mesh.rotation.z = side * (.16 + .11 * Math.sin(time * 3.3) + rear + flare * .44);
            mesh.rotation.x = -.05 + .12 * Math.sin(time * 2.4) - flare * .28;
        }
        this.lights.setEnabled(downT < 0 || Math.sin(time * 30) > 0);
        this.refresh(this.def.bossDef.phases, phase, hp);
    }

    attacks(t0, t1, info, emit) {
        const { phase, phaseStart, hp } = info;
        if (info.downT >= 0) return;
        const stomp = k => {
            const origin = this.worldPoint(this.body, new Vector3(0, -6, 6));
            for (let j = 0; j < 14; j++) {
                const a = j / 14 * Math.PI * 2 + k * .4;
                emit({ origin, target: k, speed: 26, spreadX: Math.cos(a) * .42, spreadY: Math.sin(a) * .12 + .02 });
            }
        };
        if (phase === 0) {
            for (const [i, arm] of this.arms.entries()) {
                if (hp[i] <= 0) continue;
                for (let j = 0; j < 4; j++) every(t0, t1, phaseStart, 2.4, i * 1.2 + j * .12, k =>
                    emit({ origin: this.worldPoint(arm.fore, new Vector3(0, .4, 9.8)), target: k + i, speed: 42, spreadX: (j - 1.5) * .03 }));
            }
            every(t0, t1, phaseStart, 5.2, 2.6, stomp);
        } else if (phase === 1) {
            // Eye laser sweep: a dense line of shots swept across the avenue
            every(t0 - .8, t1, phaseStart, 3.8, 1, (k, start) => {
                const dir = k % 2 ? 1 : -1;
                for (let j = 0; j < 12; j++) every(t0, t1, start, 1000, j * .06, () =>
                    emit({ origin: this.worldPoint(this.visor, new Vector3(0, 0, 3.4)), target: k, speed: 52, spreadX: dir * (-.55 + j * .1), spreadY: -.04 }));
            });
            every(t0, t1, phaseStart, 5.6, 3.2, stomp);
        } else if (phase === 2) {
            every(t0, t1, phaseStart, 2.6, 1, k => {
                const origin = this.worldPoint(this.core, new Vector3(0, 0, 2.6));
                for (let j = 0; j < 10; j++) {
                    const a = j / 10 * Math.PI * 2 + k * .31;
                    emit({ origin, target: k, speed: 30, spreadX: Math.cos(a) * .34, spreadY: Math.sin(a) * .22 });
                }
            });
            every(t0, t1, phaseStart, 3.4, 2.2, k => {
                for (let j = 0; j < 2; j++)
                    emit({ kind: 'missile', id: DRONE_BASE + 40000 + k * 4 + j, origin: this.worldPoint(this.body, new Vector3(j ? 5 : -5, 5, -10)), target: k + j, speed: 30, side: j ? 1 : -1 });
            });
            every(t0, t1, phaseStart, 1.05, .5, k => emit({ origin: this.worldPoint(this.core, new Vector3(0, 0, 2.6)), target: k + 1, speed: 46 }));
        }
    }

    tick(dt, info, fx) {
        const random = Math.random;
        if (info.introU !== null && info.introU < .6 && random() < dt * 26)
            fx.burst(this.worldPoint(this.root, new Vector3((random() - .5) * 40, 1, (random() - .5) * 30)), 4, '#c9a48a', 18);
        // Dust where a foot touches the street
        if (info.introU === null && info.downT < 0) {
            for (const leg of this.legs) if (leg.landed) fx.burst(this.worldPoint(leg.knee, FOOT), 7, '#c89674', 12);
        }
        for (const part of this.parts) if (part && !part.alive && info.downT < 0 && random() < dt * 5)
            fx.burst(part.pos, 2, '#ff9a4a', 8);
    }

    /** Boss intro camera: low on the street watching it rise, then a sweep round its front. */
    introShot(u) {
        if (u < .5) return { eye: { d: 20, x: -10, y: 3 }, look: { d: 70, x: 0, y: 6 + u * 44 } };
        const a = -.75 + (u - .5) * 2.4;
        return { eye: { d: 70 - 64 * Math.cos(a), x: 64 * Math.sin(a), y: 12 + (u - .5) * 22 }, look: { d: 70, x: 0, y: 17 } };
    }

    explosionPoints() {
        return [...this.parts.map(p => p.pos), ...this.hull.map(h => h.pos), ...this.legs.map(l => this.worldPoint(l.knee, new Vector3(6, 0, 0)))];
    }
}
