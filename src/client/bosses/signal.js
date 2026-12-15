// The three relay guardians share a visual language. A dark socket resists fire,
// an amber lens takes damage, and a white-hot expanding lens is about to fire.
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Geo } from '../render/kit.js';
import { BossBase, ease, every } from './base.js';
import { ring, TAU } from './carapace.js';

export class SignalBoss extends BossBase {
    constructor(stage, def) {
        super(stage, def);
        this.volleys = [];
        this.chargedLens = stage.glowMaterial('#ffecb4', 1.56);
    }

    socket(index, parent, x, y, z, radius) {
        const node = this.node('socket' + index, parent, new Vector3(x, y, z));
        const part = this.part(index, node, radius);
        const frame = new Geo().at({ s: radius }, g => this.socketFrame(g));
        part.rim = this.mesh(frame, 'socket-rim', node, this.stage.flatShiny);
        const lens = new Geo({ vary: .05 }).at({ s: radius }, g => {
            // Concentric glass facets and a small white focus instead of an
            // equally bright disk. Dark gaps remain visible through bloom.
            g.loft([
                { z: -.14, w: 1, h: 1 }, { z: .12, w: 1.4, h: 1.4 },
                { z: .31, w: 1.1, h: 1.1 }, { z: .44, w: .65, h: .65 },
                { z: .49, w: .39, h: .39 }
            ], 12, '#fff9cb', { colors: (k, i) => ['#8c0f1b', '#e21c12', i % 3 ? '#ff4a0b' : '#ff8521', '#ffbc3e'][k] });
            ring(g, .21, .86, .77, .05, 12, '#ffb336', .32);
            for (let i = 0; i < 6; i++) g.at({ roll: TAU * i / 6 }, m =>
                m.tri([-.058, .2, .5], [.058, .2, .5], [0, .52, .35], '#ffef96', [0, 0, 0]));
        });
        part.lens = this.glowMesh(lens, 'signal', node, '#ffe6ad', 1.22);
        part.idleLens = part.lens.material;
        return part;
    }

    // Both the timed cue and the shots read the same phase-relative schedule.
    volley(index, period, offset, fire) {
        this.volleys.push({ part: this.parts[index], period, offset, fire });
    }

    refreshSignals({ phase, phaseT, hp, fightT, downT }) {
        this.refresh(this.def.bossDef.phases, phase, hp);
        for (const part of this.parts) part.charge = 0;
        for (const { part, period, offset } of this.volleys) {
            if (!part.active || downT >= 0) continue;
            const k = Math.max(0, Math.ceil((phaseT - offset) / period));
            const timeLeft = offset + k * period - phaseT;
            part.charge = Math.max(part.charge, ease(1 - timeLeft / .8));
        }
        for (const p of this.parts) {
            p.rim.rotation.z = p.alive ? (p.index % 2 ? 1 : -1) * (fightT * .42 + p.charge * .28) : 0;
            p.rim.position.z = p.alive ? p.charge * .23 - p.hit * 2 : -.61;
            p.lens.setEnabled(p.active && downT < 0);
            if (!p.active) continue;
            const pulse = .88 + .04 * Math.sin(fightT * 5) + .39 * p.charge;
            const hot = p.charge > .75 || p.hit > .07;
            p.lens.material = hot ? this.chargedLens : p.idleLens;
            p.lens.scaling.setAll(pulse + p.hit);
            p.lens.rotation.z = fightT * 1.6;
        }
    }

    attacks(t0, t1, { phaseStart, downT }, emit) {
        if (downT >= 0) return;
        for (const { part, period, offset, fire } of this.volleys) {
            if (!part.active) continue;
            every(t0, t1, phaseStart, period, offset, k => {
                const origin = this.worldPoint(part.node, new Vector3(0, 0, part.radius * .6));
                fire(origin, k, emit);
            });
        }
    }

    tick(dt, info, fx) {
        if (info.downT >= 0) return;
        for (const p of this.parts) {
            if (p.wasAlive && !p.alive) {
                fx.burst(p.pos, 22, '#ff9e43', 26);
                fx.shockwave(p.pos, 9, '#ffc868', .4);
            }
            if (!p.alive && Math.random() < dt * 2.5) fx.burst(p.pos, 2, '#ff8c43', 10);
            if (p.charge > .95 && !p.charging) fx.shockwave(p.pos, 6, '#fff5aa', .28);
            p.charging = p.charge > .95;
            p.wasAlive = p.alive;
        }
    }

    explosionPoints() {
        return [...this.parts, ...this.hull].map(p => p.pos);
    }
}
