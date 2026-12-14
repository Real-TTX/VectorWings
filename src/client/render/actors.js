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
        ship.glow.parent = this.model;
        this.model.rotationQuaternion = new Quaternion();
        this.exhaust = propulsion(stage, ship);
        this.exhaust.parent = this.model;
        this.power = 0;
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

    /** Places the ship: position (world), heading yaw, pitch, bank roll and an extra spin (barrel roll / loops). */
    place(position, yaw, pitch, roll, groundY = null, boost = 0) {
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
        const dt = Math.max(0, time - this.lastTime);
        this.lastTime = time;
        const throttle = boost > 0 ? 1 : boost < 0 ? -.48 : 0;
        this.power += (throttle - this.power) * (1 - Math.exp(-dt * (boost > 0 ? 14 : 8)));
        this.exhaust.material.setFloat('time', time + this.slot * .83).setFloat('power', this.power)
            .setFloat('bank', Math.min(1, Math.abs(Math.sin(roll)) * 1.65));
    }

    setVisible(visible) {
        if (visible === this.visible) return;
        this.visible = visible;
        this.root.setEnabled(visible);
        if (!visible) this.shadow?.setEnabled(false);
    }

    /** Blinking while invulnerable. */
    blink(on) {
        this.model.setEnabled(on);
    }

    dispose() {
        this.shadow?.dispose(false, true);
        this.exhaust.dispose(false, true);
        this.root.dispose(); // Body, glow and core materials belong to the stage.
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
