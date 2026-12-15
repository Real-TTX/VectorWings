// Boss 2 · Sandbohrer: a giant segmented drill worm that breaches the sand ahead of the squadron and swims in arcs.
// Phase 1 the three glowing vent plates on its back, phase 2 the spinning drill head, phase 3 the glowing core inside the
// opened head – then it lunges at the squadron.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Geo } from '../render/kit.js';
import { DRONE_BASE } from '../level.js';
import { BossBase, ease, every } from './base.js';
import { bearing, plate } from './carapace.js';

const COPPER = '#b75c39', BRONZE = '#89412e', GOLD = '#efa856', EDGE = '#ffdb91';
const OIL = '#192033', METAL = '#38425a', STEEL = '#8994a3', DARK = '#101321';
const SEGMENTS = 11;
const VENTS = [2, 3, 5];
const SCALE = 1.7;
const LENGTH = 70;
const THIRD = 2 * Math.PI / 3;

function radiusOf(i) {
    return i === 0 ? 4.3 : 4.0 - (i - 1) * .2;
}

// Flattened collar with a ribbed neck, overlapping scales and swept fins. The shaft stays
// continuous even when successive plates are at their maximum separation during a lunge.
function shell(g, r, hasVent) {
    g.loft([{ z: -3.2, w: r * 1.24, h: r * 1.24 }, { z: 3.35, w: r * 1.24, h: r * 1.24 }], 10, DARK);
    g.loft([{ z: -2.35, w: r * 1.54, h: r * 1.49 }, { z: -2.14, w: r * 1.85, h: r * 1.81 },
        { z: -.95, w: r * 2.08, h: r * 1.99 }, { z: .91, w: r * 1.97, h: r * 1.88 },
        { z: 1.37, w: r * 1.64, h: r * 1.57 }, { z: 2.35, w: r * 1.56, h: r * 1.49 }], 10, DARK,
        { colors: (k, f) => k === 4 ? OIL : k === 3 ? METAL : k === 0 ? STEEL : f > 5 && f < 9 ? BRONZE : COPPER });
    g.loft([{ z: 1.57, w: r * 1.73, h: r * 1.66 }, { z: 1.93, w: r * 1.73, h: r * 1.66 }], 10, GOLD, { caps: false });
    if (!hasVent) {
        g.loft([{ z: -3.6, y: r * 1.42, w: 0, h: 0 }, { z: -1.15, y: r, w: r * .93, h: r * .9 },
            { z: 1.3, y: r * .83, w: r * .57, h: r * .42 }], 6, METAL,
            { colors: (k, f) => f === 1 ? GOLD : f < 3 ? METAL : OIL });
    }
    g.mirror(m => {
        m.at({ x: r * .89, yaw: Math.PI / 2, sx: .95, sy: r / 4, sz: r / 4 }, s => {
            plate(s, [[-1.32, .3], [-.81, -1.62], [1.71, -2.09], [2.83, .91], [1.35, 1.85], [-.44, 1.39]], .64, .98, OIL, METAL);
            plate(s, [[-.97, .44], [-.36, -1.2], [1.64, -1.46], [2.46, 1.05], [.82, 1.24]], .94, .6, BRONZE, GOLD);
            // Shovel-shaped lateral spurs rake backwards along the moving spine.
            s.loft([{ z: .66, w: 1.5, h: 2.23, x: .73 }, { z: 1.24, w: 1.51, h: 1.47, x: 1.13, y: -.22 },
                { z: 2.47, w: 0, h: 0, x: 3.81, y: -.14 }], 5, METAL,
                { colors: (k, f) => f === 1 ? STEEL : f > 2 ? OIL : METAL });
        });
        if (!hasVent) m.at({ x: r * .63, y: r * .71, roll: -.78 }, s => {
            s.box(0, 0, -.62, r * .69, r * .18, 3.24, COPPER, { top: GOLD, tx: .77, tz: .83 });
            s.box(0, .1 * r, -.83, r * .28, .18, 2.34, METAL);
        });
    });
}

function radiator(g, lights, r) {
    g.box(0, -.13, 0, r * 1.57, 1.41, 3.84, METAL, { top: DARK, tx: .84, tz: .95 });
    for (const z of [-1.15, 0, 1.15]) {
        g.box(0, .66, z, r * 1.2, .5, .99, COPPER, { top: BRONZE, tx: .86, tz: .71 });
        lights.box(0, .92, z, r, .18, .46, '#ffec68');
    }
    g.mirror(m => m.at({ x: r * .74, yaw: Math.PI / 2 }, s => {
        plate(s, [[-1.9, -.29], [-1.36, -1.91], [1.68, -1.53], [2.22, .89], [-.76, 1.09]], .65, .95, COPPER, EDGE);
        plate(s, [[-1.48, -.35], [-.91, -1.54], [1.31, -1.24], [1.81, .61], [-.65, .71]], .79, .29, DARK, METAL);
    }));
    lights.mirror(m => {
        for (const z of [-.88, 0, .88]) m.at({ x: r * .74 + .78, y: -.36, z, pitch: .31 }, s => s.box(0, 0, 0, .19, 1.62, .43, '#ffbf40'));
        m.box(r * .52, -.31, 1.92, r * .31, .76, .13, '#ffb72a');
    });
}

// One interlocking jaw of the shroud. Local y=0 is the bearing at the perimeter.
function shroud(g) {
    const profile = [
        { z: -.49, w: 6.72, h: 2.33, y: -.46 }, { z: .66, w: 7.07, h: 2.78, y: -.28 },
        { z: 2.66, w: 5.67, h: 2.32, y: -1.04 }, { z: 5.36, w: 2.85, h: 1.44, y: -2.42 },
        { z: 7.34, w: .51, h: .69, y: -3.74 }
    ];
    g.loft(profile, 8, OIL, { colors: (k, f) => f >= 4 && f <= 6 ? OIL : f === 1 ? METAL : k === 3 ? STEEL : BRONZE });
    g.loft([{ z: -.3, w: 3.3, h: 1.23, y: .57 }, { z: 1.17, w: 4.74, h: 2.14, y: .52 },
        { z: 3.25, w: 3.27, h: 1.4, y: -.45 }, { z: 5.88, w: .86, h: .63, y: -2.19 }], 6, BRONZE,
        { colors: (k, f) => f === 1 ? COPPER : f < 3 ? GOLD : BRONZE });
    g.at({ y: .58, z: 2.63, pitch: .48 }, m => {
        m.box(0, 0, 0, 1.34, .66, 3.11, OIL, { tx: .81, tz: .89 });
        for (let j = 0; j < 4; j++) m.box(0, .37, j * .61 - 1.02, .87, .1, .25, j === 0 ? EDGE : COPPER);
    });
    g.mirror(m => {
        m.loft([{ z: 0, x: 2.81, y: -.36, w: .76, h: 1.28 }, { z: 1.42, x: 2.91, y: -.71, w: .91, h: 1.42 },
            { z: 5.71, x: .99, y: -2.6, w: .6, h: .81 }, { z: 6.93, x: .55, y: -3.29, w: 0, h: 0 }], 5,
            OIL, { colors: (k, f) => f === 1 ? EDGE : f === 0 ? GOLD : DARK });
        m.at({ x: 1.63, y: -1.98, z: 1.7, pitch: .42 }, s => {
            for (let i = 0; i < 3; i++) s.box(-i * .27, -.12, i * 1.17, .7, .68, .68, STEEL, { top: OIL, tx: 1.35, tz: 1.18 });
        });
    });
}

// A pair of continuous twisted cutting faces, each built as a strip to catch the sunset when it spins.
function auger(g) {
    g.loft([{ z: 0, w: 5.38, h: 5.38 }, { z: 7.72, w: 1.24, h: 1.24 }, { z: 9.36, w: 0, h: 0 }], 10,
        METAL, { colors: (k, f) => k ? f % 2 ? EDGE : GOLD : f % 2 ? OIL : METAL });
    function section(i) {
        const u = i / 30;
        const radius = 2.69 - 2.15 * u;
        const a = u * Math.PI * 3.5;
        const point = (r, h) => [Math.cos(a) * r, Math.sin(a) * r, 7.7 * u + h];
        const rise = .95 - .46 * u;
        return [point(radius - .2, -.4), point(radius + rise, -.12), point(radius + rise, .21), point(radius - .2, .69)];
    }
    for (const roll of [0, Math.PI]) g.at({ roll }, m => {
        let p = section(0);
        for (let i = 1; i <= 30; i++) {
            const q = section(i);
            const inside = p[1].map((v, j) => (v + q[3][j]) * .5);
            for (let k = 0; k < 3; k++) m.quad(p[k], q[k], q[k + 1], p[k + 1], [METAL, EDGE, STEEL][k], inside);
            p = q;
        }
    });
}

export class Borer extends BossBase {
    constructor(stage, def) {
        super(stage, def);
        this.segments = [];
        for (let i = 1; i < SEGMENTS; i++) {
            const node = this.node('seg' + i);
            node.rotationQuaternion = new Quaternion();
            const r = radiusOf(i);
            const g = new Geo({ vary: .06, seed: 70 + i });
            const ventIndex = VENTS.indexOf(i);
            shell(g, r, ventIndex >= 0);
            this.mesh(g, 'seg', node, stage.flatShiny);
            const entry = { node, r, vent: null };
            if (ventIndex >= 0) {
                const vent = this.node('vent' + i, node, new Vector3(0, r * 1.05, 0));
                const frame = new Geo({ vary: .04, seed: 90 + i });
                const glow = new Geo({ vary: 0 });
                radiator(frame, glow, r);
                entry.frame = this.mesh(frame, 'vent-frame', vent);
                entry.ventGlow = this.glowMesh(glow, 'vent-glow', vent, '#ffb84c', 1.5);
                entry.vent = vent;
                this.part(ventIndex, vent, 3.0, new Vector3(0, .3, 0));
            }
            this.shield(node, r * .75, Vector3.Zero(), this.hull);
            this.segments.push(entry);
        }

        // Head: scalloped collar, three hinged jaws, the double spiral and the molten core inside.
        const head = this.head = this.node('head');
        head.rotationQuaternion = new Quaternion();
        const r = radiusOf(0);
        const collar = new Geo({ vary: .04, seed: 80 });
        collar.loft([{ z: -3.4, w: 6.7, h: 6.7 }, { z: -2.37, w: 9.16, h: 9.16 },
            { z: -.47, w: 10.77, h: 10.77 }, { z: .5, w: 9.34, h: 9.34 }], 12, DARK,
            { colors: (k, f) => k === 2 ? METAL : f % 2 ? OIL : BRONZE });
        bearing(collar, .96, 4.65, 3.47, 1.37, GOLD, EDGE);
        bearing(collar, 1.34, 3.47, 2.84, 1.22, METAL, STEEL);
        const marker = new Geo({ vary: 0 });
        for (let k = 0; k < 6; k++) {
            const roll = k * THIRD / 2;
            collar.at({ roll }, m => {
                // Three scythe-shaped vanes between the jaws and three mounting blocks.
                if (k % 2) {
                    m.loft([{ z: -4.85, w: 0, h: 0, y: 7 }, { z: -1.35, w: 2.97, h: 2.82, y: 5.2 },
                        { z: .96, w: 2.47, h: 1.75, y: 4.51 }, { z: 2.21, w: .5, h: .43, y: 3.91 }], 6,
                        BRONZE, { colors: (j, f) => f === 1 ? GOLD : f < 3 ? COPPER : OIL });
                    m.at({ y: 5.24, z: .47, pitch: .41 }, a => a.box(0, 0, 0, 1.5, 1.15, 2, OIL, { tx: .7, tz: .77 }));
                } else {
                    m.box(0, 4.55, -1.63, 3.13, 1.88, 2.67, METAL, { top: GOLD, tz: .71 });
                    for (const z of [-2.7, -2.07, -1.44]) m.box(0, 5.44, z, 2.37, .37, .29, METAL);
                }
            });
            if (k % 2) marker.at({ roll }, m => m.at({ y: 5.81, z: .74, pitch: .41 }, s => {
                for (const z of [-.36, .29]) s.box(0, 0, z, .84, .15, .29, '#ff742c');
            }));
        }
        this.mesh(collar, 'collar', head, stage.flatShiny);
        this.glowMesh(marker, 'locator', head, '#ff722a', 1.1);
        this.petals = [0, 1, 2].map(k => {
            const hinge = this.node('petal' + k, head, new Vector3(0, 0, .6));
            hinge.rotation.z = k * THIRD;
            const leaf = this.node('leaf', hinge, new Vector3(0, r, 0));
            const g = new Geo({ vary: .04, seed: 84 + k });
            shroud(g);
            this.mesh(g, 'petal', leaf, stage.flatShiny);
            return { hinge, leaf };
        });

        this.drill = this.node('drill', head, new Vector3(0, 0, .8));
        const drill = new Geo({ vary: .03, seed: 88 });
        auger(drill);
        this.drillMesh = this.mesh(drill, 'drill', this.drill, stage.flatShiny);
        this.part(3, this.drill, 3.8, new Vector3(0, 0, 3.2));
        this.coreNode = this.node('core', head, new Vector3(0, 0, 1.6));
        const core = new Geo({ vary: 0 });
        core.ico(0, 0, 0, 2.58, '#ff4a19', { detail: 1, sz: .73 });
        core.ico(0, 0, 1.16, 1.68, '#ffb221', { detail: 1, sz: .84 });
        core.ico(0, 0, 2.29, .96, '#fff3a2', { detail: 1, sz: .56 });
        this.coreMesh = this.glowMesh(core, 'core', this.coreNode, '#ffe973', 1.4);
        const rotor = new Geo({ vary: .03 });
        for (let i = 0; i < 9; i++) rotor.at({ roll: i * THIRD / 3 }, g => {
            plate(g, [[-1.11, 2.91], [.31, 1.46], [.97, 1.51], [.52, 2.97]], 2.13, 2.25, BRONZE, GOLD);
        });
        this.rotor = this.mesh(rotor, 'rotor', this.coreNode);
        this.part(4, this.coreNode, 2.8);
        this.coreArmor = this.shield(this.coreNode, 3.4);
        this.shield(head, r * 1.05, new Vector3(0, 0, -1), this.hull);

        this.spine = Array.from({ length: SEGMENTS }, () => new Vector3());
        this.applyScale(SCALE);
    }

    /** Spine of the worm in rail-relative coordinates: index 0 = head. */
    shape(info) {
        const { introU, fightT, phase, phaseT, downT } = info;
        const tau = introU !== null ? introU * 7 : fightT;
        let dHead = 60 + Math.sin(tau * .3) * 6, xHead = Math.sin(tau * .45) * 12, height = 20 + Math.sin(tau * 1.1) * 2.2, lean = 0;
        if (introU !== null) {
            const rise = ease((introU - .22) / .5);
            height = -18 + 38 * rise;
            dHead = 64;
            xHead = Math.sin(introU * 3) * 3;
        } else if (phase >= 1) {
            xHead = Math.sin(tau * .6) * 13;
            height += Math.sin(tau * 2.3) * 1.5;
        }
        if (introU === null && phase >= 2 && phaseT > 2) {
            const c = (phaseT - 2) % 7;
            if (c < .7) lean = Math.sin(c * 50) * .6;
            else if (c < 1.5) dHead = 60 - 32 * ease((c - .7) / .8);
            else if (c < 2.1) dHead = 28;
            else if (c < 3.6) dHead = 28 + 32 * ease((c - 2.1) / 1.5);
            if (c > .7 && c < 2.1) height -= 4;
        }
        if (downT >= 0) height -= downT * downT * 5;
        const sweep = introU !== null ? .8 : Math.sin(tau * .22 + .9);
        const points = [];
        for (let i = 0; i < SEGMENTS; i++) {
            const u = i / (SEGMENTS - 1);
            // The body arcs sideways across the canyon, so the chase camera sees the worm in profile.
            const d = dHead + u * LENGTH * .8;
            const y = height * Math.sin(Math.PI * (.32 + .68 * u)) - (u > .82 ? (u - .82) * 40 : 0) + Math.sin(u * 6 - tau * 2.4) * 1.6 * u;
            const x = xHead * (1 - u * .7) + sweep * Math.sin(u * Math.PI * .85) * 28 + Math.sin(u * 4.2 + tau * 1.3) * 3 * u + lean * (1 - u);
            points.push({ d, x, y });
        }
        return { points, dHead, xHead };
    }

    pose(info) {
        const { rail, sRail, phase, phaseT, hp, downT } = info;
        const { points, dHead, xHead } = this.shape(info);
        this.placeOnRail(rail, sRail, dHead, xHead, 0, 0, 0, downT >= 0 ? downT * .15 : 0);
        this.points = points;
        const S = SCALE;
        for (let i = 0; i < SEGMENTS; i++) {
            const p = points[i];
            this.spine[i].set(-(p.x - xHead) / S, p.y / S, -(p.d - dHead) / S);
        }
        const look = (node, from, to, roll = 0) => {
            const dir = to.subtract(from);
            const yaw = Math.atan2(dir.x, dir.z);
            const pitch = -Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
            Quaternion.RotationYawPitchRollToRef(yaw, pitch, roll, node.rotationQuaternion);
        };
        this.segments.forEach((seg, k) => {
            const i = k + 1;
            seg.node.position.copyFrom(this.spine[i]);
            look(seg.node, this.spine[i], this.spine[i - 1], Math.sin(this.stage.time * 1.5 + i) * .08);
            if (seg.vent) {
                const index = VENTS.indexOf(i);
                seg.vent.setEnabled(hp[index] > 0);
                const beat = (phaseT - index * .8 + 2.5) % 2.5;
                const pulse = ease((beat - 2) / .5) + 1 - ease(beat / .36);
                seg.frame.position.y = seg.ventGlow.position.y = .58 * pulse;
                seg.frame.rotation.x = seg.ventGlow.rotation.x = -.08 - pulse * .21;
            }
        });
        // Head: in front of segment 1, looking down at the squadron
        const head = this.spine[0];
        this.head.position.copyFrom(head);
        const ahead = head.add(head.subtract(this.spine[1]));
        ahead.y -= .8;
        look(this.head, head, ahead);
        const beat = phaseT % 2.2;
        const surge = ease(beat / .56) * (1 - ease((beat - .61) / .73));
        this.drill.rotation.z = this.stage.time * 3 + (phase === 1 ? phaseT * 4.2 + surge : 0);
        this.drillMesh.position.z = phase === 1 ? .75 + surge * .97 : 0;
        this.drill.setEnabled(hp[3] > 0 || phase < 1);
        const heat = ease((phaseT % 2.7 - .36) / .7) * (1 - ease((phaseT % 2.7 - 1.09) / .6));
        const open = phase >= 2 ? .4 + .69 * ease(info.opening / 1.2) + .13 * heat
            : phase === 1 ? .1 + .3 * ease(info.opening / .48) + surge * .19 : .1 + Math.sin(this.stage.time * 3) * .022;
        for (const { leaf } of this.petals) leaf.rotation.x = -open;
        this.coreArmor.radius = phase >= 2 ? 0 : this.coreArmor.baseRadius;
        this.coreMesh.scaling.setAll(1 + Math.sin(this.stage.time * 8) * .045 + heat * .11);
        this.rotor.rotation.z = -this.stage.time * 1.21 - heat * .77;
        this.rotor.scaling.x = this.rotor.scaling.y = 1 + heat * .29;
        this.coreNode.setEnabled(phase >= 2 && (hp[4] > 0 || downT < 0));
        this.refresh(this.def.bossDef.phases, phase, hp);
    }

    attacks(t0, t1, info, emit) {
        const { phase, phaseStart, hp } = info;
        if (info.downT >= 0) return;
        if (phase === 0) {
            this.segments.forEach(seg => {
                if (!seg.vent) return;
                const index = VENTS.indexOf(this.segments.indexOf(seg) + 1);
                if (hp[index] <= 0) return;
                every(t0, t1, phaseStart, 2.5, index * .8, k => {
                    const origin = this.worldPoint(seg.vent, new Vector3(0, 1, 0));
                    for (let j = -2; j <= 2; j++) emit({ origin, target: k + index, speed: 32, spreadX: j * .13, spreadY: .05 });
                });
            });
            every(t0, t1, phaseStart, 3.6, 1.7, k => {
                const origin = this.worldPoint(this.head, new Vector3(0, -1, 3));
                for (let j = 0; j < 3; j++) emit({ origin, target: k, speed: 40, spreadY: (j - 1) * .05 });
            });
        } else if (phase === 1) {
            every(t0, t1, phaseStart, 2.2, .6, k => {
                const origin = this.worldPoint(this.head, new Vector3(0, 0, 5));
                for (let j = -1; j <= 1; j++) emit({ origin, target: k + j + 1, speed: 34, kind: 'big', spreadX: j * .06 });
            });
            every(t0, t1, phaseStart, 4, 1.3, k => {
                for (let j = 0; j < 2; j++) {
                    const seg = this.segments[j ? 4 : 2];
                    emit({ kind: 'missile', id: DRONE_BASE + 20000 + k * 4 + j, origin: this.worldPoint(seg.node, new Vector3(0, seg.r + 1, 0)), target: k + j, speed: 30, side: j ? 1 : -1 });
                }
            });
        } else if (phase === 2) {
            every(t0, t1, phaseStart, 2.7, 1.1, k => {
                const origin = this.worldPoint(this.coreNode, new Vector3(0, 0, 2));
                for (let j = 0; j < 12; j++) {
                    const a = j / 12 * Math.PI * 2 + k * .25;
                    emit({ origin, target: k, speed: 29, spreadX: Math.cos(a) * .3, spreadY: Math.sin(a) * .22 });
                }
            });
            every(t0, t1, phaseStart, 1.3, .4, k => emit({ origin: this.worldPoint(this.coreNode, new Vector3(0, 0, 2)), target: k + 1, speed: 42, kind: 'big' }));
        }
    }

    /** World point where the body meets the sand (for dust). */
    sandPoint() {
        const pts = this.points;
        if (!pts) return null;
        for (let i = 1; i < pts.length; i++) {
            if (pts[i - 1].y > 0 && pts[i].y <= 0) {
                const seg = this.segments[i - 1];
                return seg ? seg.node.getAbsolutePosition() : null;
            }
        }
        return null;
    }

    tick(dt, info, fx) {
        const sand = '#e8c08a';
        if (info.introU !== null) {
            const u = info.introU;
            if (u < .8 && Math.random() < dt * 40) {
                const p = this.worldPoint(this.root, new Vector3((Math.random() - .5) * 14, 0, (Math.random() - .3) * 20));
                p.y = .3;
                fx.burst(p, 4, sand, 26);
            }
            if (u > .15 && u < .7) this.stage.shake = Math.max(this.stage.shake, .5);
            if (u > .25 && u < .3 && !this.erupted) {
                this.erupted = true;
                const p = this.root.getAbsolutePosition().clone();
                p.y = 1;
                fx.explode(p, 3, Vector3.ZeroReadOnly, '#c9925e');
                fx.shockwave(p, 30, sand, .8);
            }
        } else this.erupted = false;
        if (info.downT < 0) {
            const p = this.sandPoint();
            if (p && Math.random() < dt * 18) { const q = p.clone(); q.y = .4; fx.burst(q, 3, sand, 18); }
            if (info.phase >= 2 && Math.random() < dt * 10) fx.burst(this.coreNode.getAbsolutePosition(), 2, '#ffcf5a', 12);
        } else if (Math.random() < dt * 20) {
            const p = this.root.getAbsolutePosition().clone();
            p.x += (Math.random() - .5) * 20; p.y = .5;
            fx.burst(p, 4, sand, 22);
        }
        for (const part of this.parts) if (part && !part.alive && part.index < 3 && Math.random() < dt * 3) fx.burst(part.pos, 2, '#ff9a4a', 8);
    }

    introShot(u) {
        if (u < .45) return { eye: { d: 16, x: -15, y: 3 }, look: { d: 62, x: 0, y: 4 + u * 34 } };
        const a = -.75 + (u - .45) * 2.3;
        return { eye: { d: 78 - 62 * Math.cos(a), x: 62 * Math.sin(a), y: 8 + (u - .45) * 22 }, look: { d: 82, x: 0, y: 15 } };
    }

    explosionPoints() {
        return [...this.parts.map(p => p.pos), ...this.hull.map(h => h.pos)];
    }
}
