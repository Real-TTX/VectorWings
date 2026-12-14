// The pilots' ships with trails, cores and soft shadows, and pickups.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { flightShadow, propulsion } from './propulsion.js';
import { PICKUP_MODELS, TEAM, buildShip } from './models.js';
import { Geo, rgb } from './kit.js';

/** One pilot's ship as seen: model, engine trails, projected shadow, battle cores. */
export class ShipView {
    constructor(stage, design, slot, { shadow = true } = {}) {
        this.stage = stage;
        this.design = design;
        this.slot = slot;
        const ship = this.ship = buildShip(stage, design, slot, 'pilot' + slot);
        this.root = ship.root;
        this.root.rotationQuaternion = new Quaternion();
        this.model = new TransformNode('model' + slot, stage.scene);
        this.model.parent = this.root;
        ship.body.parent = this.model;
        this.model.rotationQuaternion = new Quaternion();
        this.exhaust = propulsion(stage, ship);
        this.exhaust.parent = this.model;
        this.power = 0;
        this.surge = 0;
        this.boosting = false;
        this.spin = slot * .6;
        this.lastTime = stage.time;
        this.shadow = shadow ? flightShadow(stage, design) : null;
        this.cores = [];
        this.coreRoot = new TransformNode('cores' + slot, stage.scene);
        this.coreRoot.parent = this.root;
        this.flash = 0;
        this.visible = true;
    }

    setCores(count) {
        while (this.cores.length < count) {
            const geo = new Geo({ vary: 0 });
            geo.ico(0, 0, 0, .42, TEAM[this.slot]);
            const mesh = geo.build('core', this.stage.scene, this.stage.glowMaterial(TEAM[this.slot], 1.4));
            mesh.parent = this.coreRoot;
            this.stage.addGlow(mesh);
            this.cores.push(mesh);
        }
        while (this.cores.length > count) this.cores.pop().dispose();
    }

    /** The root follows flight physics. The control surfaces and recoil are purely visual. */
    place(position, yaw, pitch, roll, groundY = null, thrust = 0, damage = 0, charging = false, invulnerable = false) {
        this.root.position.copyFrom(position);
        Quaternion.RotationYawPitchRollToRef(yaw, pitch, roll, this.root.rotationQuaternion);
        const time = this.stage.time;
        if (this.cores.length) this.coreRoot.rotationQuaternion = Quaternion.Inverse(this.root.rotationQuaternion);
        this.cores.forEach((core, i) => {
            const a = time * 2.2 + i / this.cores.length * Math.PI * 2;
            core.position.set(Math.cos(a) * 2.6, .6 + Math.sin(time * 3 + i) * .2, Math.sin(a) * 2.6);
        });
        if (this.shadow) {
            if (groundY === null || position.y - groundY > 30) this.shadow.setEnabled(false);
            else {
                const shadow = this.shadow;
                const water = groundY === 0 && this.stage.theme?.water;
                const level = water ? water.level ?? 0 : groundY;
                const h = Math.min(30, Math.max(0, position.y - level));
                const offset = Math.min(3.2, h * .38);
                const sun = this.stage.sunDir;
                shadow.setEnabled(this.visible);
                shadow.position.set(position.x - sun.x * offset, level + .105, position.z - sun.z * offset);
                shadow.rotation.y = yaw;
                shadow.scaling.set(.42 + .58 * Math.abs(Math.cos(roll)), 1, .53 + .47 * Math.abs(Math.cos(pitch)));
                shadow.material.setFloat('height', h).setFloat('time', time)
                    .setFloat('stepSize', this.stage.waterStep ?? 1).setFloat('amplitude', water ? water.amplitude ?? .6 : 0);
            }
        }
        const dt = Math.min(.1, Math.max(0, time - this.lastTime));
        this.lastTime = time;
        const t = time + this.slot * .83;
        const { trim, drive, condition } = this.ship;
        const turn = Math.max(-1, Math.min(1, -Math.sin(roll) * 1.48));
        const lift = -Math.sin(pitch) * .63 + .022 * Math.sin(t * 3);
        const flap = 1 - Math.exp(-dt * 16);
        const brake = 1 - Math.exp(-dt * (thrust < 0 ? 10 : 7));
        const limit = a => Math.max(-.57, Math.min(.57, a));
        trim.x += (limit(lift - turn * .46) - trim.x) * flap;
        trim.y += (limit(lift + turn * .46) - trim.y) * flap;
        trim.z += ((thrust < 0 ? 1.05 : 0) - trim.z) * brake;
        trim.w += (turn * .34 - trim.w) * flap;

        // Cinematic launches ramp from formation speed to full thrust.
        const throttle = thrust < 0 ? -.48 : thrust;
        this.power += (throttle - this.power) * (1 - Math.exp(-dt * (thrust > 0 ? 14 : 8)));
        const boosting = thrust > .6;
        this.surge = boosting && !this.boosting ? 1 : this.surge * Math.exp(-dt * 5);
        this.boosting = boosting;
        this.spin = (this.spin + dt * (2.1 + this.power * 2.85)) % (2 * Math.PI);
        drive.set(t, this.power, this.surge, this.spin);
        this.flash = Math.max(0, this.flash - dt * 3.8);
        condition.set(this.flash, damage, condition.z + ((charging ? 1 : 0) - condition.z) * (1 - Math.exp(-dt * 7)),
            invulnerable ? .42 + Math.sin(t * 29) * .28 : 0);
        const kick = this.flash * Math.sin(this.flash * 13);
        Quaternion.RotationYawPitchRollToRef(0, kick * .07, kick * .19, this.model.rotationQuaternion);
        this.exhaust.material.setFloat('time', t).setFloat('power', this.power)
            .setFloat('turn', turn).setFloat('surge', this.surge).setFloat('bank', Math.abs(turn));
    }

    setVisible(visible) {
        if (visible === this.visible) return;
        this.visible = visible;
        this.root.setEnabled(visible);
        if (!visible) this.shadow?.setEnabled(false);
    }

    impact() {
        this.flash = 1;
    }

    dispose() {
        this.shadow?.dispose(false, true);
        this.exhaust.dispose(false, true);
        this.ship.body.dispose(false, true);
        this.root.dispose(); // Core materials belong to the stage.
    }
}

export class PickupViews {
    constructor(stage) {
        this.stage = stage;
        this.templates = new Map();
        this.views = new Map();
    }

    template(kind) {
        let t = this.templates.get(kind);
        if (!t) {
            const model = PICKUP_MODELS[kind]();
            const body = model.body ? model.body.build('p-' + kind, this.stage.scene, this.stage.flatShiny) : null;
            const glow = model.glow.build('p-' + kind + '-glow', this.stage.scene, this.stage.glowMaterial(model.color, 1.15));
            body?.setEnabled(false);
            glow.setEnabled(false);
            this.stage.addGlow(glow);
            t = { body, glow, radius: model.radius };
            this.templates.set(kind, t);
        }
        return t;
    }

    show(id, kind) {
        let view = this.views.get(id);
        if (view) return view;
        const t = this.template(kind);
        const root = new TransformNode('pickup', this.stage.scene);
        if (t.body) { const b = t.body.createInstance('pb'); b.parent = root; }
        const g = t.glow.createInstance('pg');
        g.parent = root;
        this.stage.addGlow(g);
        view = { root, kind };
        this.views.set(id, view);
        return view;
    }

    hide(id) {
        const view = this.views.get(id);
        if (!view) return;
        view.root.dispose(false, false);
        this.views.delete(id);
    }

    hideAll(keep) {
        for (const id of [...this.views.keys()]) if (!keep?.has(id)) this.hide(id);
    }
}

/** A glowing bomb in flight. */
export function bombMesh(stage) {
    const geo = new Geo({ vary: 0 });
    geo.ico(0, 0, 0, .55, '#ff6a4a', { detail: 1 });
    const mesh = geo.build('bomb', stage.scene, stage.glowMaterial('#ff7050', 1.6));
    stage.addGlow(mesh);
    return mesh;
}

export { Mesh, Vector3, rgb };
