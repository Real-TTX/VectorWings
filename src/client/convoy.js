// Civilian transports in the flight cinematics. Follow the same rail and mission clock on every client.
import { Geo } from './render/kit.js';

export function ferry(stage) {
    const hull = new Geo({ seed: 145, vary: .035 }), lights = new Geo({ vary: 0 });
    const white = '#edeee8', navy = '#193959', amber = '#ffaa38';
    hull.loft([
        { z: -6, w: 3.8, h: 2.7 }, { z: -4.7, w: 5, h: 3.9 }, { z: 3.4, w: 5, h: 3.9 },
        { z: 5.5, w: 4.2, h: 2.9, y: -.22 }, { z: 6.7, w: 2.5, h: 1.5, y: -.45 }
    ], 8, navy, { colors: (k, side) => k === 0 ? amber : side >= 4 && side <= 6 ? '#828ea2' :
        k === 2 && side < 3 ? navy : white });
    hull.box(0, 1.87, -.9, 2.8, .65, 5, amber, { tx: .77, tz: .78 });
    // Pressure door, ribbed ramp and navigation beacons visible on the fly-by.
    hull.box(0, -.1, -6.06, 2.18, 1.99, .21, white);
    hull.box(0, -.1, -6.2, 1.87, 1.72, .12, '#34516c');
    hull.box(0, -.18, -6.28, 1.62, 1.42, .07, '#17243d');
    for (let i = 0; i < 5; i++) hull.box(0, -.78 + .19*i, -6.33, 1.49, .14, .09, '#657888');
    lights.box(0, .34, -6.34, 1.21, .11, .13, '#79eaff');
    for (let i = 0; i < 6; i++) hull.box(0, 2.21, -2.57 + .39*i, 1.48, .06, .23, navy);
    hull.box(0, 1.89, 2.23, .54, .31, .74, navy);
    lights.box(0, 2.08, 2.23, .32, .13, .52, '#ff6241');
    for (const sign of [-1, 1]) {
        for (let i = 0; i < 7; i++) {
            hull.box(sign * 2.31, .3, -3.72 + i * 1.03, .14, .8, .8, navy);
            lights.box(sign * 2.4, .3, -3.72 + i * 1.03, .06, .53, .58, '#fff3ae');
        }
        hull.box(sign * 3.8, -.56, -1.6, 3.7, .55, 4.8, white, { tz: .81 });
        hull.box(sign * 4.6, .9, -4.35, .39, 3.4, 2.8, amber, { tz: .35, shiftZ: -1 });
        hull.loft([-5.7, -4.8, -.3, 1.6].map((z, i) => ({
            x: sign * 4.6, y: -.14, z, w: [1.6, 2.4, 2.1, 1][i], h: [1.6, 2.4, 2.1, 1][i]
        })), 8, navy, { colors: k => [navy, amber, white][k] });
        hull.loft([-6.08, -5.95, -5.45, -5.31].map((z,i) => ({
            x: sign*4.6, y: -.14, z, w: [1.73,1.97,1.88,1.72][i], h: [1.73,1.97,1.88,1.72][i]
        })), 10, navy, { colors: k => ['#647891','#122541','#829ca4'][k] });
        lights.loft([-7.8, -6.5, -6.1].map((z,i) => ({
            x: sign*4.6, y: -.14, z, w: [.06,.65,1.12][i], h: [.06,.65,1.12][i]
        })), 8, '#73eaff', { colors: k => k ? '#b7ffff' : '#2988ff' });
        hull.box(sign*4.6, 1.97, -4.81, .415, .36, 1.19, navy);
        lights.box(sign*4.6, 2.44, -5.14, .415, .135, .94, sign > 0 ? '#6dffb4' : '#ff5735');
        hull.box(sign*1.52, -.29, -6, .33, .63, .22, '#081633');
        lights.box(sign*1.52, -.29, -6.14, .155, .45, .08, '#ff782f');
        hull.box(sign*2.35, -.36, -.81, .14, .19, 7.24, amber);
        hull.box(sign*1.28, 1.77, 1.1, .49, .31, 3.26, '#b8ccd6', { tx: .81, tz: .71 });
        lights.ico(sign * 2.1, -.25, 5.48, .19, '#ffffd5');
    }
    const body = hull.build('ferry', stage.scene, stage.flat);
    const windows = lights.build('ferry-lights', stage.scene, stage.glowMaterial('#ffffff', 1.1));
    windows.parent = body;
    stage.addGlow(windows);
    return body;
}

export class Convoy {
    constructor(stage, rail, key) {
        this.rail = rail;
        this.key = key;
        this.ships = Array.from({ length: 3 }, () => ferry(stage));
    }

    update(t, s, down) {
        const elapsed = down >= 0 ? t - down : -1;
        const inbound = this.key === 'river' && t < 11;
        const approach = this.key === 'caldera' && t < 17;
        const escape = elapsed > 3.6;
        for (let i = 0; i < this.ships.length; i++) {
            const ship = this.ships[i], side = i === 1 ? -1 : 1;
            ship.setEnabled(inbound || approach || escape);
            if (!ship.isEnabled()) continue;
            let x, y, d, pitch, bank;
            if (inbound) {
                // Three recalled ferries pass the squadron on their way back into the gorge.
                d = 316 + 66 * i - t * 57;
                x = side * (13 + Math.sin(t + i) * 2);
                y = 17 + 2.5 * i;
                pitch = 0;
                bank = side * .14;
            } else if (approach) {
                d = 122 + i * 37 - t * 14;
                x = side * 16;
                y = 36 - Math.min(12, t) + i * 1.7;
                pitch = .05;
                bank = side * -.13;
            } else {
                // The convoy pulls up after the squadron, one ship at a time.
                const u = elapsed - 5.6 - i * .42;
                d = u * 22;
                x = i === 2 ? 0 : side * (15 - Math.max(0, u));
                y = 15 + i * 2.5 + Math.max(0, u) ** 2 * 1.35;
                pitch = -.09 * Math.max(0, u);
                bank = side * Math.sin(elapsed * 1.4 + i) * .17;
            }
            this.rail.toWorld(s + d, x, y, ship.position);
            ship.rotation.set(pitch, this.rail.heading(s + d) + (inbound ? Math.PI : 0), bank);
        }
    }

    dispose() {
        for (const ship of this.ships) ship.dispose();
    }
}
