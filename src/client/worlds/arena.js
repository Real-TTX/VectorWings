// The all-range arena "Smaragdsee": a mountain lake with stone arches, sea stacks, floating islands and the old beacon tower.
import { Geo, fbm, rng, shade } from '../render/kit.js';
import { boulder } from './common.js';
import { landing, pine } from './shores.js';

const ROCK = ['#6d6174', '#907887', '#564d65', '#aa8f82'];
const GRASS = ['#5f9a48', '#6eaa52', '#558a40'];

function stack(g, w, h, random) {
    const n = 8;
    const axis = Array.from({ length: n }, (_, i) => {
        const a = i * Math.PI / 4;
        return [Math.cos(a), Math.sin(a), .86 + random() * .23];
    });
    let last;
    const tilt = random() * .52 - .26;
    const strata = [[-3, 1.24, '#283d53'], [h * .24, 1.07, '#414861'], [h * .34, .89, '#62617a'],
        [h * .54, .82, '#6f6480'], [h * .61, .98, '#434965'], [h * .89, .9, '#977e82'],
        [h - .97, .79, '#bb9689'], [h, .67, '#689749']];
    for (const [y, r, color] of strata) {
        const rim = axis.map(([x, z, k]) => [(x * k * r + tilt * y / h) * w, y + (k - 1) * 2, z * k * r * w]);
        if (last) for (let i = 0; i < n; i++) {
            const j = (i + 1) % n;
            g.quad(last[i], last[j], rim[j], rim[i], color, [0, y, 0]);
        }
        last = rim;
    }
    g.poly(last, GRASS[1], [0, 0, 0]);
    for (let i = 0; i < 7; i++) {
        const a = Math.PI * 2 * i / 7;
        boulder(g, Math.sin(a) * w, .4, Math.cos(a) * w, 1 + random() * 1.68, ROCK[i % 4]);
    }
    for (let i = 0; i < 3; i++)
        g.at({ x: (i - 1) * w * .3, y: h - .35, z: (i % 2 - .5) * w * .39 }, m => pine(m, 3 + random() * 3, random));
}

function beaconTower(g) {
    const red = '#d14132', blue = '#213753', cream = '#fff2cb', trim = '#db9446';
    g.cylinder(0, -1.5, 0, 23, 12, 12, ROCK[2], { top: GRASS[0], radiusTop: 16 });
    g.cylinder(0, 5, 0, 12, 3.5, 12, blue, { radiusTop: 10, top: '#c4b498' });
    g.cylinder(0, 8, 0, 8.3, 3.5, 12, '#5e5764', { radiusTop: 7.7, top: trim });
    for (let i = 0; i < 5; i++) {
        const r = 7.45 - .58 * i;
        g.cylinder(0, 12 + i * 6, 0, r, 6, 12, i % 2 ? red : cream, { radiusTop: r - .58 });
    }
    g.cylinder(0, 38.6, 0, 4.8, 2.4, 12, blue, { radiusTop: 7, top: trim });
    g.cylinder(0, 39.9, 0, 7.2, .61, 12, '#46536a');
    g.cylinder(0, 42, 0, 3.81, 3.8, 12, '#ffb642');
    g.cylinder(0, 44.16, 0, 6.5, .76, 12, blue, { top: red });
    g.cone(0, 46.3, 0, 6.31, 3.8, 12, red);
    const rand = rng(773);
    for (let i = 0; i < 12; i++) g.at({ yaw: i * Math.PI / 6 }, m => {
        m.box(0, 42, 4.52, .43, 4.1, .52, blue);
        m.box(0, 41, 6.36, .17, 1.88, .17, blue);
        m.box(1.7, 41.92, 6.22, 3.81, .21, .22, trim);
        if (i % 3 === 0) {
            for (let k = 0; k < 4; k++) {
                const z = 6.86 - k * .57, y = 12.22 + 6 * k;
                m.box(0, y, z, 1.61, 2.96, .55, blue);
                m.box(0, y, z + .34, 1.02, 2.02, .22, '#ffc86b');
                m.box(0, y - 1.56, z, 1.96, .36, 1.21, trim);
            }
        }
        boulder(m, 0, 1.3, 18.6, 2.75 + rand() * 1.5, ROCK[i % 4]);
        if (i % 3) m.at({ y: 4.2, z: 13.42 }, t => pine(t, 4.83, rand));
        else m.box(0, 5.31, 13.6, 4.3, 1.62, 4.37, blue, { top: trim });
    });
}

export function createArena(stage, { field }) {
    const random = rng(field.seed ?? 77);
    const lit = new Geo({ vary: .07, seed: 5 });
    const solids = [];

    // Shore and hills: a ring of terrain around the lake.
    const ringHeight = (angle, r) => {
        const rise = Math.max(0, r - 215);
        const n = fbm(Math.cos(angle) * 5 + r / 95, Math.sin(angle) * 5 + 9, 31, 3);
        return -3 + rise * (.17 + n * n * 1.11 + .16 * Math.cos(9 * angle));
    };
    const rings = [150, 215, 226, 238, 260, 287, 310, 340, 380, 425, 480];
    const steps = 112;
    for (let i = 0; i < rings.length - 1; i++) {
        for (let k = 0; k < steps; k++) {
            const a0 = k / steps * Math.PI * 2, a1 = (k + 1) / steps * Math.PI * 2;
            const p = (a, r) => [Math.cos(a) * r, ringHeight(a, r), Math.sin(a) * r];
            const A = p(a0, rings[i]), B = p(a1, rings[i]), C = p(a1, rings[i + 1]), D = p(a0, rings[i + 1]);
            const color = y => y < 2 ? '#eece97' : y > 115 ? '#d6e5fa' : y > 73 ? '#7980a2' :
                y > 41 ? '#646589' : y > 24 ? '#456465' : GRASS[(k + i) % 3];
            lit.tri(A, B, C, color((A[1] + B[1] + C[1]) / 3), [0, -1000, 0], true);
            lit.tri(A, C, D, color((A[1] + C[1] + D[1]) / 3), [0, -1000, 0], true);
        }
    }
    for (let i = 0; i < 220; i++) {
        const a = random() * Math.PI * 2, r = 222 + random() * 110;
        const y = ringHeight(a, r);
        if (y < 1 || y > 40) continue;
        lit.at({ x: Math.cos(a) * r, y: y - 2, z: Math.sin(a) * r }, g => pine(g, 7 + random() * 11, random));
    }

    // Beacon tower on the central island.
    for (let i = 0; i < 11; i++) {
        const a = i * 2 * Math.PI / 11, r = 220;
        lit.at({ x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: a - Math.PI / 2 }, g => {
            landing(g, i % 2 === 0);
            g.at({ z: 19, x: 3 }, m => landing(m, false));
        });
    }
    beaconTower(lit);
    solids.push({ x: 0, z: 0, r: 20, top: 9 }, { x: 0, z: 0, r: 7.5, top: 48 });
    const beacon = new Geo({ vary: 0 });
    beacon.cylinder(0, 0, 0, 4.18, 3.4, 12, '#ffd34a');

    // Stone arches over the water.
    for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        const cx = Math.cos(a) * 95, cz = Math.sin(a) * 95;
        lit.at({ x: cx, z: cz, yaw: Math.PI / 2 - a }, g => {
            const span = 26, height = 30;
            for (let k = 0; k < 14; k++) {
                const u0 = k / 14, u1 = (k + 1) / 14;
                const pt = (u, off) => [Math.cos(Math.PI * u) * (span + off), Math.sin(Math.PI * u) * (height + off), 0];
                const i0 = pt(u0, 0), i1 = pt(u1, 0), o0 = pt(u0, 9), o1 = pt(u1, 9);
                const color = ROCK[(k + i) % 4];
                const f = z => p => [p[0], p[1], z];
                const c = pt((u0 + u1) / 2, 4.5);
                g.quad(f(-5)(i0), f(-5)(i1), f(-5)(o1), f(-5)(o0), color, c);
                g.quad(f(5)(i0), f(5)(i1), f(5)(o1), f(5)(o0), shade(color, .9), c);
                g.quad(f(-5)(i0), f(-5)(i1), f(5)(i1), f(5)(i0), shade(color, .75), c);
                const cap = k >= 4 && k <= 9 ? GRASS[k % 3] : shade(color, 1.06);
                g.quad(f(-5)(o0), f(-5)(o1), f(5)(o1), f(5)(o0), cap, c);
            }
            for (let j = 1; j < 8; j++) {
                const a = j * Math.PI / 8;
                g.at({ x: Math.cos(a) * (span + 8.5), y: Math.sin(a) * (height + 8.5) }, m => {
                    boulder(m, 0, -1, 0, 3 + random() * 3, ROCK[j % 4]);
                    if (j >= 3 && j <= 5) pine(m, 5 + random() * 3, random);
                });
            }
            g.cylinder(-span - 4.5, -4, 0, 8, 10, 7, ROCK[2], { radiusTop: 6 });
            g.cylinder(span + 4.5, -4, 0, 8, 10, 7, ROCK[2], { radiusTop: 6 });
        });
        // Collision: the two legs and the crown of the arch.
        for (let k = 0; k <= 10; k++) {
            const u = k / 10;
            const lx = Math.cos(Math.PI * u) * 30.5, ly = Math.sin(Math.PI * u) * 34.5;
            solids.push({ x: cx + Math.sin(a) * lx, z: cz - Math.cos(a) * lx, y: ly, sphere: 6 });
        }
    }

    // Sea stacks
    for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2 + (i === 5 ? .52 : .3), r = 55 + (i % 3) * 30;
        const x = Math.cos(a) * r, z = Math.sin(a) * r, h = 22 + (i % 4) * 9, w = 5 + (i % 3) * 1.5;
        lit.at({ x, z }, g => stack(g, w, h, random));
        solids.push({ x, z, r: w * 1.2, top: h + 4 });
    }

    // Floating islands
    for (let i = 0; i < 3; i++) {
        const a = i / 3 * Math.PI * 2 + 1, r = 120;
        const x = Math.cos(a) * r, z = Math.sin(a) * r, y = 58 + i * 6;
        lit.ico(x, y - 4, z, 13, ROCK[i], { detail: 1, jitter: .2, sy: .9, colorOf: dy => dy > 4 ? GRASS[i] : ROCK[(i + 1) % 4] });
        lit.cylinder(x, y + 3, z, 12, 2, 8, GRASS[i], { radiusTop: 10 });
        lit.at({ x: x + 3, y: y + 4, z: z - 2 }, g => pine(g, 7.4, random));
        lit.at({ x: x - 4, y: y + 4, z: z + 3 }, g => pine(g, 5.3, random));
        for (let j = 0; j < 6; j++) {
            const a = j * Math.PI / 3;
            lit.at({ x: x + 5.7 * Math.sin(a), y: y - 11, z: z + 5.7 * Math.cos(a), roll: Math.PI },
                m => m.cone(0, 0, 0, 2.4, 7, 6, ROCK[j % 4]));
        }
        solids.push({ x, z, y: y - 2, sphere: 13 });
    }
    for (let i = 0; i < 30; i++) {
        const a = random() * Math.PI * 2, r = 212 + random() * 8;
        boulder(lit, Math.cos(a) * r, 0, Math.sin(a) * r, 2 + random() * 3, ROCK[i % 4]);
    }

    const mesh = lit.build('arena', stage.scene, stage.flat);
    const glow = beacon.build('beacon', stage.scene, stage.glowMaterial('#ffd34a', 1.6));
    glow.position.y = 42;
    stage.addGlow(glow);

    return {
        groundY(position) {
            const r = Math.hypot(position.x, position.z);
            if (r < 215) return 0;
            return Math.max(0, ringHeight(Math.atan2(position.z, position.x), r));
        },
        collide(x, y, z) {
            for (const s of solids) {
                if (s.sphere) { if ((x - s.x) ** 2 + (y - s.y) ** 2 + (z - s.z) ** 2 < s.sphere * s.sphere) return true; }
                else if ((x - s.x) ** 2 + (z - s.z) ** 2 < s.r * s.r && y < s.top) return true;
            }
            const r = Math.hypot(x, z);
            return r > 215 && y < ringHeight(Math.atan2(z, x), r) + 1;
        },
        update(_, t) { glow.scaling.y = 1 + .11 * Math.sin((t ?? 0) * 4); },
        dispose() { mesh.dispose(); glow.dispose(); }
    };
}
