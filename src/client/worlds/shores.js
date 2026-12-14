// The ferry route through the canyon. Local +X points up the bank, +Z downstream.
import { Geo, shade, rng } from '../render/kit.js';
import { site } from './environment.js';

const palette = ['#584456', '#854e52', '#a96350', '#c77857', '#eea16c'];
const caps = ['#666c34', '#638a43', '#88a54d'];

export function pine(g, h, rand) {
    const leaf = ['#30593a', '#254a41', '#426e36'][Math.floor(rand() * 3)];
    g.box(0, .13 * h, 0, h * .09, .41 * h, h * .09, '#51353a');
    for (let k = 0; k < 3; k++) {
        const r = h * (.31 - .072 * k);
        g.cone(0, (.39 + .2 * k) * h, 0, r, h * .53, 5, shade(leaf, .85 + k * .21));
    }
}

// Irregular, contiguous strata. The same fissures run up through each bench.
export function headland(g, r, h, rand) {
    const n = 7, points = [];
    for (let i = 0; i < n; i++) {
        const angle = (i + rand() * .28) * 2 * Math.PI / n;
        points.push([Math.cos(angle) * r * (.88 + rand() * .21), Math.sin(angle) * r * 1.33, rand()]);
    }
    const seam = .32 + rand() * .22;
    const strata = [[-3, 1.21, 0], [h * .17, 1, 0], [h * seam, .83, 1], [h * (seam + .04), .88, 1],
        [h * .76, .77, 2], [h * .93, .69, 3], [h, .51, 4]];
    const lean = r * (.24 + rand() * .52);
    let last;
    for (const [y, w, band] of strata) {
        const rim = points.map(([x, z, t]) => [x * w + lean * y / h, y + (t - .5) * 2 * w, z * w + t]);
        if (last) for (let i = 0; i < n; i++) {
            const j = (i + 1) % n, tint = .91 + .2 * points[i][2];
            const col = shade(palette[band], tint);
            g.tri(last[i], last[j], rim[i], col, [lean * y / h, y, 0]);
            g.tri(last[j], rim[j], rim[i], shade(col, 1.09), [lean * y / h, y, 0]);
        }
        last = rim;
    }
    g.poly(last, caps[Math.floor(rand() * 3)], [lean, 0, 0]);
    if (rand() > .48) g.at({ x: lean, y: h - .47 }, m => pine(m, r * .78, rand));
}

// A short pile quay with a ticket hall, a blue observation gallery and a windsock.
export function landing(g, high) {
    const wall = '#ffdda3', shadeWall = '#bf7851', trim = '#314463', roof = high ? '#d34a2c' : '#237d91';
    g.box(1, .95, 0, 10.6, .69, 16, '#584345', { top: '#cc9263' });
    for (let k = -2; k <= 2; k++) {
        g.box(-3.87, .04, k * 3.78, .68, 3.8, .68, '#442e38', { top: '#ffe6ad' });
        g.box(-3.87, 1.32, k * 3.78, .74, .36, .74, '#ffaa41');
    }
    g.box(1.7, 3.45, 0, 6.6, 4.5, 12.1, shadeWall, { front: wall, back: wall });
    g.box(1.6, 6.9, 0, 7.7, 2.67, 13.42, roof, { tx: .08, top: '#ffb971' });
    g.box(-1.68, 4.32, 0, .2, 1.66, 10.92, trim, { top: wall });
    g.box(-1.98, 3.11, 0, .8, .24, 11.6, '#f2b569');
    for (let i = -2; i <= 2; i++) g.box(-1.84, 4.26, i * 2.18, .24, 1.86, .23, wall);
    g.box(1.68, 4.1, -6.13, 4.82, 1.45, .2, trim);
    for (const x of [.67, 2.69]) g.box(x, 4.1, -6.27, .23, 1.48, .12, wall);
    if (!high) return;
    g.at({ x: 2, z: 3.1 }, m => {
        m.box(0, 6.9, 0, 4.31, 11.4, 4.18, wall, { tx: .79, tz: .78 });
        m.box(0, 10.8, 0, 3.9, 1.7, 3.89, roof);
        m.box(0, 12.56, 0, 6.37, .82, 6.27, trim, { top: '#ffbf52' });
        m.box(0, 14.19, 0, 4.48, 2.56, 4.56, '#224268', { tx: 1.22, tz: 1.22 });
        m.box(0, 15.62, 0, 6.27, .57, 6.27, roof);
        m.box(0, 16.4, 0, 5.34, 1.03, 5.34, roof, { tx: .25, tz: .25, top: wall });
        m.box(0, 18.7, 0, .23, 4.62, .23, trim);
        for (let i = 0; i < 4; i++) m.box(-i * .78 - .4, 20.25 - .23 * i, 0, .8, .91 - .13 * i, .6, i % 2 ? wall : '#f13c20');
    });
}

export function riverside(geo, rail, side, s0, k, width, clear, rand) {
    const dock = s0 + 29;
    const period = ((k + (side < 0 ? 1 : 5)) % 9 + 9) % 9;
    if (period <= 1 && clear(dock)) {
        const x = Math.max(30, width(dock) + 1.5);
        geo.at({ ...site(rail, dock, side * x), sx: side }, g => landing(g, period === 0));
    }
    for (let i = 0; i < 4; i++) {
        const s = s0 + 4 + rand() * 10 + 15 * i;
        if (period <= 1 && Math.abs(s - dock) < 11) continue;
        const x = width(s) + 2.4 + rand() * 3.2;
        geo.at({ ...site(rail, s, side * x), sx: side }, g => {
            const green = i % 2 ? '#829332' : '#506c37';
            g.ico(2.4, 1.08, 0, 3.5, green, { sx: 1.16, sy: .39, sz: 1.56, jitter: .24 });
            if (rand() < .72) pine(g, 3 + rand() * 5, rand);
            for (let j = 0; j < (i % 3 === 0 ? 3 : 1); j++) {
                const r = .8 + rand() * 1.52;
                g.ico(-1 - rand() * 2, .28, j * 2.31 - 1.6, r, palette[1],
                    { jitter: .15, sy: .74, colorOf: dy => dy > .04 ? palette[2] : palette[0] });
            }
        });
    }
}

// Water pours from a break in the cliff. The moving foam runs downhill in
// one small mesh per cascade. Only the closest visible sites are enabled.
export function sprayFalls(stage, rail, width) {
    const layout = [[498, -1], [937, 1], [1515, -1], [2320, 1], [2846, -1], [3440, 1], [3978, 1], [4880, -1]];
    const rand = rng(855);
    const sites = layout.map(([s, side]) => {
        const x = Math.max(29, width(s) + 2);
        const rock = new Geo({ seed: s, vary: .06 }), flow = new Geo({ seed: s, vary: .04 });
        const h = 21 + rand() * 14;
        const local = { ...site(rail, s, side * x), sx: side };
        rock.at(local, g => {
            g.box(14, h / 2 - 1, 0, 25, h + 2, 18, '#614354', { tx: .78, top: '#617b40' });
            for (const sign of [-1, 1]) {
                g.at({ x: 10, z: sign * 13, sz: .85 }, m => headland(m, 9.4, h * 1.19, rand));
                g.at({ x: 2.5, z: sign * 9.4, sz: .8 }, m => headland(m, 5.6, h * .44, rand));
            }
            g.box(12, h + .14, 0, 17.4, .44, 9, '#b8edff');
            for (let k = 0; k < 11; k++) {
                const z = (k - 5) * .81, dx = rand() * .45;
                g.box(-1.09 + dx, h * .49, z, .77, h + .8, 1.04, k % 3 ? '#70c8ee' : '#b5e7ff',
                    { shiftX: 4.6, shiftZ: -z * .19, tz: .9 });
                g.ico(dx - 1, .95, z * 1.31, 1.54 + rand(), '#ccf3ff', { sy: .63, jitter: .14 });
            }
        });
        flow.at(local, g => {
            // Moving foam tiles repeat every five metres, behind the spray at the bottom.
            for (let j = 0; j < 7; j++) {
                const z = j * 1.13 - 3.39;
                for (let y = .4; y < h - 4.9; y += 5) {
                    const u = y + (j % 3) * .91;
                    g.box(-1.54 + 4.6 * u / h, u, z, .18, 1 + .43 * (j % 3), .46, '#e8ffff', { shiftX: .25 });
                }
            }
        });
        const mesh = rock.build('falls-cliff', stage.scene, stage.flat);
        const foam = flow.build('falls-foam', stage.scene, stage.unlit);
        return { s, side, mesh, foam, h, yaw: local.yaw };
    });
    return {
        near: (s, side) => sites.some(c => c.side === side && Math.abs(c.s - s) < 22),
        update(cam, t) {
            for (const c of sites) {
                const visible = c.s > cam - 50 && c.s < cam + 820;
                c.mesh.setEnabled(visible);
                c.foam.setEnabled(visible);
                if (!visible) continue;
                const y = 5 - (t * 13 % 5), x = c.side * y * 4.6 / c.h;
                c.foam.position.set(x * Math.cos(c.yaw), y, -x * Math.sin(c.yaw));
            }
        },
        dispose() { for (const c of sites) { c.mesh.dispose(); c.foam.dispose(); } }
    };
}
