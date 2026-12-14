// Boss 1 · Flusswächter: an armoured river gunboat. Phase 1 two bow cannons, phase 2 the missile bay, phase 3 the reactor
// behind its armour shells – then it rises on its hover jets and rams.
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js';
import { Geo } from '../render/kit.js';
import { DRONE_BASE } from '../level.js';
import { BossBase, ease, every } from './base.js';
import { hullAndLights, buildRadar, shell, INK, JOINT, ARMOR, TRIM, IVORY, CRIMSON, RED, GOLD } from './river-armor.js';
import { ring } from './carapace.js';

export class Warden extends BossBase {
    constructor(stage, def) {
        super(stage, def);
        const root = this.root;
        const { hull, lights } = hullAndLights();
        this.mesh(hull, 'warden-hull', root);
        this.glowMesh(lights, 'warden-lights', root, '#fff0d3', 1.13);
        const fans = new Geo();
        fans.mirror(g => {
            for (const z of [-5, 8.3]) {
                g.at({ x: 8.52, z, pitch: Math.PI }, jet => {
                    jet.cylinder(0, .48, 0, .96, .96, 9, '#adffff', { radiusTop: .65 });
                    jet.cone(0, 1.67, 0, .65, 1.5, 9, '#43bcff');
                    for (let i = 0; i < 6; i++) jet.at({ yaw: i * Math.PI / 3 }, p =>
                        p.cone(.78, .65, 0, .24, 1.35, 5, '#3778dc'));
                });
            }
        });
        this.jets = this.glowMesh(fans, 'lift-jets', root, '#80e7ff', 1.31);
        this.jets.position.y = -1.02;
        this.radar = this.mesh(buildRadar(), 'warden-radar', root);
        this.radar.position.set(0, 12.82, -10.2);

        this.cannons = [-1, 1].map((side, i) => {
            const node = this.node('cannon' + i, root, new Vector3(4.3 * side, 4.4, 7.6));
            const head = this.node('cannon-head' + i, node, new Vector3(0, 1.4, 0));
            const g = new Geo({ vary: .035, seed: 44 + i });
            const glow = new Geo({ vary: 0 });
            g.cylinder(0, -1.02, 0, 1.72, .62, 10, JOINT, { radiusTop: 1.48 });
            shell(g, [[-2.28, 2.64, 2.38, .36], [-1, 4.69, 3.34, .27], [1.32, 4.28, 2.77, .12], [1.83, 3.4, 2.16, .08]],
                [CRIMSON, RED, RED, CRIMSON, JOINT, INK, INK, JOINT], INK);
            g.box(0, 1.49, -.12, 3.31, .56, 4.21, CRIMSON, { top: RED, tx: .77 });
            g.box(0, 1.86, -.16, .73, .24, 4.23, TRIM, { top: IVORY });
            g.mirror(m => {
                m.box(1.96, .02, -.08, 1.3, 2.29, 3.28, ARMOR, { tx: .64, tz: .78, top: IVORY, front: TRIM });
                m.box(1.84, -.36, 1.54, .69, .93, .12, JOINT);
                for (let k = 0; k < 3; k++) m.box(1.84, -.69 + .3 * k, 1.64, .48, .13, .11, GOLD);
                m.at({ x: .79, y: -.22 }, b => {
                    shell(b, [[1.63, 1.55, 1.55], [2.26, 1.42, 1.42], [2.54, 1.08, 1.08], [3.53, 1.02, 1.02]]);
                    ring(b, 3.28, .71, .42, .61, 8, JOINT, .01);
                    ring(b, 3.62, .68, .49, .15, 8, TRIM, .014);
                    ring(b, 3.11, .77, .7, .23, 8, CRIMSON, .01);
                });
            });
            for (const x of [-.79, .79]) glow.ico(x, -.22, 3.56, .42, '#ff7514', { sz: .3 });
            glow.box(0, .8, 1.86, 2.31, .29, .12, '#ffc938');
            const mount = this.node('recoil', head);
            this.mesh(g, 'cannon-head', mount);
            const eyes = this.glowMesh(glow, 'cannon-eye', mount, '#ffe592', 1.33);
            const part = this.part(i, node, 2.4, new Vector3(0, 1.4, 0));
            return { node, head, mount, eyes, part };
        });

        this.bay = this.node('bay', root, new Vector3(0, 4.5, 1.5));
        const bay = new Geo({ vary: .035, seed: 51 });
        bay.box(0, -.2, 0, 5.86, 1.97, 5.7, INK, { top: JOINT, tx: .91, front: ARMOR });
        const tubes = new Geo({ vary: 0 });
        for (const x of [-1.25, 1.25]) for (const z of [-1.25, 1.25]) {
            bay.cylinder(x, .81, z, 1.11, .29, 8, CRIMSON, { top: INK });
            tubes.cylinder(x, .98, z, .77, .07, 8, '#ff8e31');
        }
        // A front-facing set of ports keeps the exposed bay visible from water level.
        for (let k = -1; k <= 1; k++) {
            bay.at({ x: 1.58 * k, y: .07 }, g => ring(g, 2.96, .78, .53, .42, 8, JOINT, .07));
            tubes.ico(1.58 * k, .07, 3, .56, '#ffc55e', { sz: .45 });
        }
        this.hatch = this.node('sliding-bay', this.bay);
        this.mesh(bay, 'bay', this.hatch);
        this.bayGlow = this.glowMesh(tubes, 'bay-glow', this.hatch, '#ffbe66', 1.42);
        this.lids = [-1, 1].map(side => {
            const lid = this.node('lid', this.hatch, new Vector3(side * 1.35, 1.18, 0));
            const g = new Geo({ vary: .03 });
            g.box(0, 0, 0, 2.69, .55, 5.97, ARMOR, { top: TRIM, tx: .82 });
            g.box(0, -.72, 3.27, 2.69, 2.12, .39, JOINT, { front: ARMOR });
            for (let k = -1; k <= 1; k++) g.box(.65 * k, -.73, 3.51, .33, 1.59, .11, GOLD, { shiftX: side * .45 });
            this.mesh(g, 'lid', lid);
            return { lid, side };
        });
        this.part(2, this.bay, 3, new Vector3(0, .6, 0));

        this.coreNode = this.node('core', root, new Vector3(0, 6.6, -3.2));
        const core = new Geo({ vary: .02 });
        shell(core, [[0, 4.52, 4.52], [1.36, 3.75, 3.75], [2, 2.39, 2.39], [2.28, 1.4, 1.4]],
            ['#ff4314', '#ff8d21', '#ffa326', '#ff5912', '#ff2c18', '#ff7410', '#ff9c26', '#ff4c11'], '#ffffbe');
        ring(core, 1.72, 2.49, 2.28, .41, 12, '#ff8720', .24);
        this.coreMesh = this.glowMesh(core, 'core', this.coreNode, '#ffe384', 1.51);
        const rotor = new Geo();
        ring(rotor, 1.21, 2.84, 1.98, 1, 12, JOINT);
        ring(rotor, 1.72, 2.21, 1.97, .29, 12, TRIM);
        for (let i = 0; i < 6; i++) rotor.at({ roll: i * Math.PI / 3 }, g =>
            g.box(0, 2.44, 1.88, .53, 1.2, .4, CRIMSON, { tx: 1.67, shiftX: .42, front: RED, top: TRIM }));
        this.rotor = this.mesh(rotor, 'core-impeller', this.coreNode);
        this.shells = [-1, 1].map(side => {
            const hinge = this.node('shell', root, new Vector3(side * 2.9, 5.2, -3.2));
            const plate = new Geo({ vary: .024 });
            plate.at({ sx: side }, g => {
                g.box(-1.04, 1.48, 0, 3.63, 4.79, 5.24, JOINT, { tx: .91, top: TRIM, front: INK });
                g.box(-1.04, 1.63, 2.55, 3.39, 4.31, .83, ARMOR, { tx: .9, front: CRIMSON, top: IVORY });
                g.box(-1, 2.6, 3.05, 2.98, 1.39, .4, CRIMSON, { shiftX: .28, top: RED, front: RED });
                for (let i = 0; i < 3; i++) g.box(-.98, .16 + .53 * i, 3.08, 2.34 - i * .21, .29, .44, INK, { top: ARMOR });
                g.box(-2.39, 1.62, 3.37, .27, 4.01, .22, TRIM);
                g.box(.46, 1.73, 3.24, .45, 3.97, .51, ARMOR, { shiftX: .46, top: IVORY });
            });
            this.mesh(plate, 'shell', hinge);
            return { hinge, side };
        });
        this.part(3, this.coreNode, 2.7);
        this.coreArmor = this.shield(this.coreNode, 3.4);
        this.shield(this.node('hull-a', root, new Vector3(0, 2.6, 9)), 5.2, Vector3.Zero(), this.hull);
        this.shield(this.node('hull-b', root, new Vector3(0, 3.2, 0)), 6.8, Vector3.Zero(), this.hull);
        this.shield(this.node('hull-c', root, new Vector3(0, 4.6, -9)), 6.4, Vector3.Zero(), this.hull);
        this.shield(this.node('bridge', root, new Vector3(0, 8, -10)), 3.6);
        this.applyScale(1.55);
        this.wash = Vector4.Zero();
    }

    pose(info) {
        const { rail, sRail, introU, fightT, phase, phaseT, hp, downT } = info;
        let d = 66, x = 0, y = 1.4, roll = 0, pitch = 0, yaw = 0;
        if (introU !== null) {
            y = -21 + 22.4 * ease(introU / .53);
            roll = Math.sin(introU * 9) * .04 * (1 - introU);
            pitch = (1 - ease(introU / .55)) * -.25;
        } else {
            d = 64 + Math.sin(fightT * .33) * 6;
            x = Math.sin(fightT * .42) * 9;
            y = 1.4 + Math.sin(fightT * 1.6) * .3;
            roll = Math.sin(fightT * .42 + 1) * .05;
            if (phase >= 2) {
                y += 5 * ease(phaseT / 1.5);
                x = Math.sin(fightT * .6) * 11;
                const c = (phaseT - 2) % 7;
                if (phaseT > 2) {
                    if (c < .7) roll += Math.sin(c * 60) * .03;
                    else if (c < 1.6) d = 64 - 26 * ease((c - .7) / .9);
                    else if (c < 2.2) d = 38;
                    else if (c < 3.7) d = 38 + 26 * ease((c - 2.2) / 1.5);
                    yaw = c > .7 && c < 2.2 ? Math.sin(fightT * 3) * .05 : 0;
                }
            }
        }
        if (downT >= 0) {
            y -= downT * downT * 2.2;
            roll += downT * .22;
            pitch -= downT * .1;
        }
        this.placeOnRail(rail, sRail, d, x, y, yaw, pitch, roll);
        // Project a waterline shadow and wake onto the river, fading as the ship rises.
        const h = rail.heading(sRail + d) + yaw;
        this.wash.set(this.root.position.x, this.root.position.z, Math.sin(h), Math.cos(h));
        this.stage.waterMaterial?.setVector4('wake', this.wash);
        this.stage.waterMaterial?.setFloat('draft', ease((y + 6) / 7) * (1 - ease((y - 2) / 5)));
        this.radar.rotation.y = info.t * 2.44;
        this.jets.setEnabled(phase >= 2 && downT < 0);
        this.jets.scaling.y = (.29 + .67 * ease(phaseT / 1.44)) * (1 + .14 * Math.sin(info.t * 26));
        // Cannons track their target, the bay lids open in phase 2, the shells in phase 3.
        for (const [i, c] of this.cannons.entries()) {
            c.node.setEnabled(hp[i] > 0);
            const sweep = Math.sin(fightT * 1.3 + i * 2);
            c.head.rotation.y = sweep * .4;
            const volley = (fightT + 2.6 - i * 1.3) % 2.6;
            const kick = introU === null && volley < .48 ? 1 - ease((volley % .16) / .16) : 0;
            c.mount.rotation.x = -.06 * kick - Math.cos(fightT * 1.9 + i) * .04;
            c.mount.position.z = -.45 * kick - c.part.hit * 2;
            c.part.charge = introU === null ? ease((volley - 1.93) / .67) : 0;
            c.eyes.scaling.x = 1 + .11 * (kick + c.part.charge);
        }
        const transition = info.opening;
        const bayOpen = phase === 1 ? ease(transition / .95) : 0;
        for (const { lid, side } of this.lids) {
            lid.position.x = side * (1.35 + bayOpen * 2.82);
            lid.rotation.z = -side * bayOpen * .35;
        }
        this.hatch.position.y = bayOpen * .61;
        this.bayGlow.setEnabled(phase === 1 && bayOpen > .35);
        this.bayGlow.scaling.y = 1 + .11 * Math.sin(phaseT * 6);
        this.bay.setEnabled(hp[2] > 0 || phase < 1);
        const shellOpen = phase >= 2 ? ease(transition / 1.2) : 0;
        for (const { hinge, side } of this.shells) hinge.rotation.z = -side * shellOpen * 1.31;
        this.coreArmor.radius = phase >= 2 ? 0 : this.coreArmor.baseRadius;
        this.coreMesh.scaling.setAll(1 + Math.sin(this.stage.time * 8) * .06 * (phase >= 2 ? 1 : .3));
        this.rotor.rotation.z = phaseT * 1.9 + .32 * Math.sin(phaseT * 4);
        this.coreMesh.rotation.z = -phaseT * 1.37;
        this.coreNode.setEnabled(phase >= 2 && hp[3] > 0);
        this.coreMesh.setEnabled(shellOpen > .13);
        this.refresh(this.def.bossDef.phases, phase, hp);
    }

    /** Deterministic attacks in (t0, t1]; `emit` takes { origin, target, speed, spreadX, spreadY, kind, id }. */
    attacks(t0, t1, info, emit) {
        const { phase, phaseStart, hp } = info;
        if (info.downT >= 0) return;
        if (phase === 0) {
            for (const [i, c] of this.cannons.entries()) {
                if (hp[i] <= 0) continue;
                for (let j = 0; j < 3; j++) every(t0, t1, phaseStart, 2.6, i * 1.3 + j * .16, k =>
                    emit({ origin: this.worldPoint(c.head, new Vector3(0, .3, 3.2)), target: k + i, speed: 42 }));
            }
            every(t0, t1, phaseStart, 6.5, 3, k => {
                const origin = this.worldPoint(this.root, new Vector3(0, 3, 14));
                for (let j = -3; j <= 3; j++) emit({ origin, target: k, speed: 34, spreadX: j * .14 });
            });
        } else if (phase === 1) {
            every(t0, t1, phaseStart, 3.2, 1, k => {
                for (let j = 0; j < 2; j++)
                    emit({ kind: 'missile', id: DRONE_BASE + 10000 + k * 4 + j, origin: this.worldPoint(this.bay, new Vector3(j ? 1.2 : -1.2, 1, 0)), target: k + j, speed: 30, side: j ? 1 : -1 });
            });
            every(t0, t1, phaseStart, 1.5, .4, k => emit({ origin: this.worldPoint(this.root, new Vector3(0, 9, -8)), target: k, speed: 40 }));
        } else if (phase === 2) {
            every(t0, t1, phaseStart, 2.9, 1.2, k => {
                const origin = this.worldPoint(this.coreNode, new Vector3(0, 0, 2.5));
                for (let j = 0; j < 10; j++) {
                    const a = j / 10 * Math.PI * 2 + k * .3;
                    emit({ origin, target: k, speed: 30, spreadX: Math.cos(a) * .32, spreadY: Math.sin(a) * .22 });
                }
            });
            every(t0, t1, phaseStart, 1.1, .5, k => emit({ origin: this.worldPoint(this.coreNode, new Vector3(0, 0, 2.5)), target: k + 1, speed: 44 }));
        }
    }

    tick(dt, info, fx) {
        if (info.introU !== null && info.introU < .6 && Math.random() < dt * 30)
            fx.burst(this.worldPoint(this.root, new Vector3((Math.random() - .5) * 16, 1, (Math.random() - .5) * 26)), 3, '#dff6ff', 16);
        if (info.introU === null && info.downT < 0 && Math.random() < dt * 14)
            fx.burst(this.worldPoint(this.root, new Vector3((Math.random() - .5) * 14, -.5, -13)), 2, '#e6fbff', 10);
        for (const part of this.parts) if (!part.alive && info.downT < 0 && Math.random() < dt * 3)
            fx.burst(part.pos, 3, '#ff7827', 8);
    }

    /** Camera of the boss intro (u = 0..1): rail-relative eye and look points. */
    introShot(u) {
        if (u < .46) {
            const v = ease(u / .46);
            return { eye: { d: 23 - v * 13, x: -19 + 10 * v, y: 1.8 + v * 1.6 }, look: { d: 58, x: -2, y: 2 + 7 * v } };
        }
        const v = ease((u - .46) / .5), a = .62 - v * .86;
        const radius = 44 + 12 * v;
        return { eye: { d: 66 - radius * Math.cos(a), x: radius * Math.sin(a), y: 16 - 8 * v }, look: { d: 60, x: 0, y: 9.2 } };
    }

    explosionPoints() {
        return [...this.parts.map(p => p.pos), ...this.hull.map(h => h.pos)];
    }
}
