// Painted metal for the guardians. All rigid sections use one shader, including
// the local light reflected onto nearby plates by the exposed targets.
import { markFolds, paintedMetal } from '../render/paint.js';
import { Vector4 } from '@babylonjs/core/Maths/math.vector.js';

export class BossFinish {
    constructor(stage) {
        this.lamps = Array.from({ length: 4 }, () => Vector4.Zero());
        this.power = Vector4.Zero();
        this.damage = Vector4.Zero();
        const material = this.metal = paintedMetal(stage);
        this.lamps.forEach((lamp, i) => material.setVector4('socket' + i, lamp));
        material.setVector4('power', this.power);
        material.setVector4('damage', this.damage);
    }

    build(geo, name, stage) {
        const mesh = geo.build(name, stage.scene, this.metal);
        markFolds(mesh, geo);
        return mesh;
    }

    update(parts, dt, { t, hp, max }) {
        this.power.setAll(0);
        this.damage.setAll(0);
        let i = 0;
        for (const part of parts) {
            if (part.active && i < this.lamps.length) {
                const { x, y, z } = part.pos;
                this.lamps[i].set(x, y, z, .35 / (part.radius * part.radius));
                const channel = 'xyzw'[i];
                this.power[channel] = .19 + Math.sin(t * 5 + i) * .026 + (part.charge ?? 0) * .23 + part.hit * 6;
                this.damage[channel] = 1 - hp[part.index] / Math.max(1, max[part.index]);
                i++;
            }
            part.hit = Math.max(0, part.hit - dt);
        }
    }
}
