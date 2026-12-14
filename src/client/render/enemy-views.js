// One instance per craft. The body, wing lights and exhaust share geometry,
// material and animation state. Only independently turning heads need a second mesh.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import '@babylonjs/core/Meshes/instancedMesh.js';
import { Quaternion, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js';
import { ENEMY_MODELS } from './models.js';
import { paintedMetal, markFolds } from './paint.js';

const SCALE = { fighter: 1.35, ace: 1.4, drone: 1.2 };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// Mirroring only once in the template avoids negative-scale instances, which
// Babylon would have to draw separately with reversed winding.
function addFeet(body, { leg, legX, legY }) {
    const p = leg.positions;
    for (const sign of [-1, 1]) {
        for (let i = 0; i < p.length; i += 9) {
            for (let j = 0; j < 3; j++) {
                const k = i + (sign < 0 ? 2 - j : j) * 3;
                body.positions.push(sign * (p[k] + legX), p[k + 1] + legY, p[k + 2]);
                body.normals.push(sign * leg.normals[k], leg.normals[k + 1], leg.normals[k + 2]);
                const c = k / 3 * 4;
                body.colors.push(leg.colors[c], leg.colors[c + 1], leg.colors[c + 2], leg.colors[c + 3]);
            }
        }
    }
}

function templateMesh(stage, metal, name, geo, model, glow) {
    const { leg, wingStart, wingY } = model;
    const footStart = geo.positions.length / 3;
    if (leg && geo === model.body) addFeet(geo, model);
    const lampStart = geo.positions.length / 3;
    if (glow) geo.append(glow);
    const mesh = geo.build(name, stage.scene, metal);
    mesh.setEnabled(false);
    markFolds(mesh, geo, .38);
    const rig = new Float32Array(geo.colors.length);
    for (let i = 0; i < geo.positions.length / 3; i++) {
        const x = geo.positions[i * 3];
        if (wingStart && Math.abs(x) >= wingStart) {
            rig[i * 4] = wingStart;
            rig[i * 4 + 1] = wingY;
        }
        if (i >= lampStart) {
            // Values above one encode distance behind the nozzle in the same lamp channel.
            const plume = model.exhaustZ === undefined ? 0 : Math.max(0, model.exhaustZ - geo.positions[i * 3 + 2]);
            rig[i * 4 + 2] = 1 + plume;
        }
        if (i >= footStart && i < lampStart) rig[i * 4 + 3] = Math.sign(x);
    }
    mesh.setVerticesData('rig', rig, false, 4);
    mesh.registerInstancedBuffer('motion', 4);
    mesh.instancedBuffers.motion = Vector4.Zero();
    return mesh;
}

function instance(template, root, motion) {
    const mesh = template.createInstance(template.name + '-instance');
    mesh.parent = root;
    mesh.instancedBuffers.motion = motion;
    return mesh;
}

export class EnemyViews {
    constructor(stage) {
        this.stage = stage;
        this.templates = new Map();
        this.free = new Map();
        this.views = new Map();
        this.target = new Vector3();
    }

    template(kind) {
        if (this.templates.has(kind)) return this.templates.get(kind);
        const model = ENEMY_MODELS[kind]();
        const name = 'e-' + kind;
        const metal = this.metal ??= paintedMetal(this.stage, 'enemy');
        const body = templateMesh(this.stage, metal, name, model.body, model, model.head ? null : model.glow);
        const head = model.head ? templateMesh(this.stage, metal, name + '-head', model.head, model, model.glow) : null;
        const t = { body, head, headY: model.headY ?? 0, radius: model.radius };
        this.templates.set(kind, t);
        return t;
    }

    show(id, kind) {
        let view = this.views.get(id);
        if (view) return view;
        view = this.free.get(kind)?.pop();
        if (!view) {
            const t = this.template(kind);
            const root = new TransformNode('enemy', this.stage.scene);
            root.rotationQuaternion = new Quaternion();
            root.scaling.setAll(SCALE[kind] ?? 1);
            const motion = Vector4.Zero();
            const body = instance(t.body, root, motion);
            const head = t.head ? instance(t.head, root, motion) : null;
            if (head) head.rotationQuaternion = new Quaternion();
            view = { kind, root, body, head, motion, headY: t.headY };
        }
        view.flash = 0;
        view.motion.setAll(0);
        view.root.setEnabled(true);
        view.yaw = null;
        view.pitch = 0;
        this.views.set(id, view);
        return view;
    }

    // Visual pose only. Gameplay and impacts continue to use Level's positions.
    place(e, pose, rail, t, dt, pilot, hp) {
        const view = this.show(e.id, e.kind);
        const { root, head } = view;
        const pos = rail.toWorld(pose.s, pose.x, pose.y, root.position);
        const yaw = rail.heading(pose.s) + pose.yaw;
        const phase = t * 5 + e.id * 2.4;
        const hit = smooth(view.flash / .12);
        view.flash = Math.max(0, view.flash - dt);
        const damage = 1 - hp / e.hp;
        let charge = 0, kick = 0;
        for (const time of e.fireTimes) {
            const until = time - t;
            if (until > .5 || until < -.24) continue;
            const distance = pose.d - (e.pattern.world ? rail.speed * until : 0);
            if (distance <= 14 || distance >= 170) continue;
            charge = until > 0 ? smooth(1 - until * 2) : 1 - smooth(-until / .17);
            if (until <= 0) kick = 1 - smooth(-until / .24);
        }
        const walk = e.kind === 'walker';
        const motion = walk ? Math.sin(phase * .81) : .084 * Math.sin(phase) - .16 * charge + .12 * hit;
        const pulse = e.kind === 'mine' ? .43 + .35 * Math.sin(phase + 2 * t) : .08 + .06 * Math.sin(phase * 2.7);
        view.motion.set(hit, pulse + charge, motion, damage);
        if (!head) {
            const wobble = e.kind === 'mine' || e.kind === 'rock' ? 0 : .055 * Math.sin(phase * .78);
            Quaternion.RotationYawPitchRollToRef(yaw, pose.pitch + wobble * .48 + hit * .08,
                pose.roll + wobble + hit * Math.sin(phase * 7) * .17, root.rotationQuaternion);
            return;
        }

        Quaternion.RotationYawPitchRollToRef(yaw, pose.pitch, pose.roll, root.rotationQuaternion);
        const bob = walk ? .09 * Math.abs(motion) : 0;
        const y = view.headY + bob - .09 * hit;
        if (pilot) {
            const target = rail.toWorld(rail.speed * t + pilot[2], pilot[0], pilot[1], this.target);
            const dx = target.x - pos.x, dz = target.z - pos.z;
            const aim = Math.atan2(dx, dz) - yaw;
            const elevation = -Math.atan2(target.y - pos.y - y, Math.hypot(dx, dz));
            const weight = view.yaw === null ? 1 : 1 - Math.exp(-dt * 14);
            view.yaw ??= aim;
            const delta = aim - view.yaw;
            view.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * weight;
            view.pitch += (clamp(elevation, -.54, .24) - view.pitch) * weight;
        }
        const turn = view.yaw ?? 0;
        head.position.set(-Math.sin(turn) * kick * .26, y, -Math.cos(turn) * kick * .26);
        Quaternion.RotationYawPitchRollToRef(turn, view.pitch - kick * .073,
            (walk ? motion * .055 : 0) + hit * .06, head.rotationQuaternion);
    }

    hide(id) {
        const view = this.views.get(id);
        if (!view) return;
        this.views.delete(id);
        view.root.setEnabled(false);
        const list = this.free.get(view.kind) ?? [];
        list.push(view);
        this.free.set(view.kind, list);
    }

    hideAll(keep) {
        for (const id of this.views.keys()) if (!keep?.has(id)) this.hide(id);
    }

    dispose() {
        this.hideAll();
        for (const list of this.free.values()) for (const v of list) v.root.dispose();
        for (const t of this.templates.values()) { t.body.dispose(); t.head?.dispose(); }
        this.free.clear();
        this.templates.clear();
        this.metal?.dispose();
    }
}
