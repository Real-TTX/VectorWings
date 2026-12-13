// The three relay guardians share a visual language. A dark socket resists fire,
// an amber lens takes damage, and a white-hot expanding lens is about to fire.
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Geo, shade } from '../render/kit.js';
import { BossBase, ease, every } from './base.js';

export const TAU = Math.PI * 2;

/** Segmented annulus in the XY plane. The breaks reveal the gears behind it. */
export function ring(g, z, outer, inner, depth, count, color, gap = .035) {
    const side = shade(color, .6), bevel = shade(color, 1.28);
    for (let i = 0; i < count; i++) {
        const a = TAU * (i + gap / 2) / count, b = TAU * (i + 1 - gap / 2) / count;
        const p = (t, r, h) => [Math.cos(t) * r, Math.sin(t) * r, z + depth * h];
        const center = p((a + b) / 2, (inner + outer) * .5 * Math.cos((b - a) / 2), 0);
        const front = [p(a, outer, .5), p(b, outer, .5), p(b, inner, .5), p(a, inner, .5)];
        const back = [p(a, outer, -.5), p(b, outer, -.5), p(b, inner, -.5), p(a, inner, -.5)];
        g.quad(...front, color, center).quad(...back, side, center);
        for (let j = 0; j < 4; j++) {
            const k = (j + 1) % 4;
            g.quad(front[j], front[k], back[k], back[j], j === 0 ? bevel : side, center);
        }
    }
    return g;
}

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
        const lens = new Geo({ vary: 0 });
        lens.ico(0, 0, 0, radius * .71, '#fc3709', { sz: .62, detail: 1 });
        lens.ico(0, 0, radius * .31, radius * .39, '#fff3a9', { sz: .55 });
        ring(lens, .35, radius * .81, radius * .72, .14, 8, '#ffb929', .26);
        part.lens = this.glowMesh(lens, 'signal', node, '#ffae65', 1.1);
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
            p.rim.rotation.z = p.alive ? -fightT * .64 : 0;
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
            p.hit = Math.max(0, p.hit - dt);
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
