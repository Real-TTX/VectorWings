// Mission 4 · Abendstadt: a broad avenue through the ruined old town of Altglanz at sunset. Stone and brick blocks with
// broken roofs and warm windows line the lane, clock towers stand beside it, monumental gateways span it, dark spires
// fill the horizon.
import { ChunkStreamer, Geo, chunkRandom, finish, railPoint, shade, terrainStrip } from './common.js';
import { mix, rng } from '../render/kit.js';
import { foundations, site } from './environment.js';
import { THEMES } from './themes.js';

// The skyline below replaces the theme's hills; a little more haze makes the far blocks melt into the evening sky.
THEMES.city.mountains = null;
THEMES.city.fog = { color: '#ee8162', density: .00355 };
THEMES.city.hemi = { sky: '#f4b4c8', ground: '#724569', intensity: .72 };

const STONE = ['#b8957c', '#a8826c', '#c4a284', '#9a7a68'];
const BRICK = ['#9a5444', '#8a4a3e', '#a86452', '#7e4638'];
const PLASTER = ['#c9a48a', '#b99079', '#d2b092'];
const DARK = ['#5a4252', '#4c3848', '#644a58'];
const ROOF = ['#5a3a3e', '#4a3440', '#6a4446'];
const WINDOW_DARK = '#2a1f2c';
const WINDOW_LIT = ['#ffcf7a', '#ffb45a', '#ffe2a0'];
const PATINA = '#246a74', JADE = '#4d9d93', INK = '#32243c', GOLD = '#f39946', AMBER = '#ffcb68';

function pick(list, random) { return list[Math.floor(random() * list.length)]; }

/** Inner edge (bottom) of a gateway at lateral x. */
export function gateInner(prop, x) {
    const u = Math.min(1, Math.abs(x - prop.x) / 21);
    return prop.y + 2.6 * (1 - u * u);
}

/**
 * One building block in rail-aligned local space (x across, z along the rail, y up), facing the lane on `side`.
 * Windows on the lane facade: dark ones in `geo`, lit ones in `glow`.
 */
function building(geo, glow, rail, s, x, side, width, depth, height, random, { ruined = false, back = false, pad = false } = {}) {
    const p = railPoint(rail, s, x, 0);
    const heading = rail.heading(s);
    const palette = back ? DARK : pick([STONE, BRICK, PLASTER], random);
    const wall = pick(palette, random);
    const roof = back ? shade(wall, .8) : pick(ROOF, random);
    const face = -side * width / 2;
    const lit = [];
    const place = g => {
        g.box(0, height / 2, 0, width, height, depth, wall, { top: roof });
        if (!back) {
            // Cornice and ground-floor plinth
            g.box(0, height + .4, 0, width + .8, .8, depth + .8, shade(wall, .82));
            g.box(face - side * .15, 1.4, 0, .3, 2.8, depth + .3, shade(wall, .7));
        }
        if (ruined) {
            // Broken crown: stepped stumps of the upper floors, a gap where the roof fell in.
            const stumps = 2 + Math.floor(random() * 3);
            for (let i = 0; i < stumps; i++) {
                const w = width * (.25 + random() * .35), dz = depth * (.2 + random() * .3), h = 2 + random() * 7;
                const ox = (random() - .5) * (width - w), oz = (random() - .5) * (depth - dz);
                g.box(ox, height + h / 2, oz, w, h, dz, wall, { top: shade(wall, .75), tx: .7 + random() * .3 });
            }
        } else if (!back && !pad) {
            if (random() < .5) g.box((random() - .5) * width * .4, height + 1.6, (random() - .5) * depth * .4, 2, 3.2, 2, shade(roof, .9));
            if (random() < .35) g.box(0, height + 2.2, 0, width * .6, 3.6, depth * .8, roof, { tx: .1 });
        }
        // The tall buildings carry gilded Art Deco fins. Along the avenue,
        // lower facades have stepped bays, striped awnings and corner piers.
        const h = height;
        const z = -depth / 2;
        if (back) {
            g.box(0, h + 2.5, 0, width * .74, 6, depth * .69, roof, { tx: .77 });
            if (!ruined) {
                g.box(0, h + 8, 0, width * .38, 8, depth * .48, roof, { tx: .58 });
                g.box(0, h + 14, 0, 1, 13, 1, INK);
            }
            // Long lit strips group the far windows at phone resolution.
            for (const dx of [-.3, 0, .3]) {
                const x = width * dx, base = h * .41;
                const y = h * (dx === 0 ? 1 : .86);
                lit.push([[x - .45, base, z - .12], [x + .45, base, z - .12], [x + .45, y, z - .12],
                    [x - .45, y, z - .12], '#fc985f', [0, 0, 0]]);
            }
            return;
        }
        const trim = shade(wall, 1.24);
        for (const dx of [-1, 1]) g.box(dx * (width / 2 - .53), h / 2, z, .92, h + .72, 1, trim);
        for (const dz of [-1, 1]) g.box(face, h / 2, dz * (depth / 2 - .37), .96, h, .84, trim);
        if (pad) {
            // The narrow end faces the pilot on approach.
            g.box(0, h * .53, z, 4.9, h * .96, .37, '#58415a');
            g.box(0, h * .87, z - .29, 5.5, .47, .64, '#ffba58');
            for (let y = 2.6; y < h * .81; y += 2.25) {
                for (const x of [-1.46, 0, 1.46]) {
                    g.box(x, y, z - .28, .98, 1.37, .31, '#251e3b');
                    g.box(x, y + .36, z - .48, .82, .44, .14, '#ffc477');
                }
            }
        }
        if (!pad) {
            const trimY = h - 2.1;
            g.box(0, trimY, 0, width + .72, .64, depth + .72, roof, { top: trim });
            if (!ruined) {
                g.box(0, h + 1.65, 0, width + .1, 2.3, depth + .11, PATINA, { tx: .74, tz: .78, top: JADE });
                g.box(0, h + 3, 0, width * .75, .41, depth * .8, GOLD);
            }
            for (let j = -1; j <= 1; j++) {
                const dx = j * width * .205, y = h * (j ? .65 : .77);
                g.box(dx, y / 2, z, width * .18, y, 1.7, shade(wall, .8), { top: trim });
                g.box(dx, y * .61, z - .87, width * .09, y * .69, .16, INK);
                lit.push([[dx - .26, y * .25, z - 1], [dx + .26, y * .25, z - 1], [dx + .26, y * .91, z - 1],
                    [dx - .26, y * .91, z - 1], j === 0 ? '#ffc057' : '#f7884e', [0, 0, 0]]);
            }
            g.box(face, 2, 0, .8, 4, depth * .87, INK);
            g.box(face - side * .7, 4.4, 0, 2.5, .82, depth * .96, ruined ? roof : PATINA, { shiftX: side, top: JADE });
            for (const dz of [-1, 0, 1]) {
                g.box(face - side * .21, 2, dz * depth * .4, 1.07, 4.6, .76, trim);
            }
        }
        // Windows on the facade towards the lane
        const floors = Math.floor((height - 3) / 3.4);
        const columns = Math.max(1, Math.floor(depth / 3.4));
        for (let f = 1; f < floors; f++) {
            for (let c = 0; c < columns; c++) {
                const y = 3.4 + f * 3.4, z = -depth / 2 + (c + .5) * depth / columns;
                const on = random() < .39 && !(ruined && f >= floors - 1);
                const xf = face - side * .08, h = 2.05, w = .89;
                const quad = [[xf, y, z - w], [xf, y, z + w], [xf, y + h, z + w], [xf, y + h, z - w], on ? pick(WINDOW_LIT, random) : WINDOW_DARK, [0, y, z]];
                if (on) lit.push(quad);
                else g.quad(...quad);
            }
        }
    };
    geo.at({ x: p[0], y: 0, z: p[2], yaw: heading }, place);
    // The lit windows live in their own mesh (unlit material) with the same transform.
    if (lit.length) glow.at({ x: p[0], y: 0, z: p[2], yaw: heading }, g => { for (const quad of lit) g.quad(...quad); });
}

// Auburn trees on limestone planters break up the repeating facade rhythms.
function avenue(geo, rail, s, side, random) {
    const spot = { ...site(rail, s, side * 24), sx: side };
    geo.at(spot, g => {
        g.box(0, .62, 0, 3.45, .76, 4.5, '#855665', { top: '#edb883' });
        const h = 5.2 + random() * 2.8;
        g.box(0, h / 2, 0, .74, h, .78, '#43283d', { tx: .46 });
        const leaves = pick(['#ad362f', '#dc6128', '#b33244', '#e39732'], random);
        for (const dz of [-1, 0, 1]) g.ico(dz * .38, h - Math.abs(dz) * 1.42, dz * 1.74, dz ? 1.93 : 2.81,
            leaves, { jitter: .16, sy: 1.31, colorOf: dy => dy < -.2 ? shade(leaves, .64) : leaves });
    });
}

function lamp(geo, light, rail, s, side) {
    const p = railPoint(rail, s, side * 23, 0);
    const heading = rail.heading(s);
    geo.at({ x: p[0], y: 0, z: p[2], yaw: heading }, g => {
        g.box(0, 3.6, 0, .35, 7.2, .35, '#2c2630');
        g.box(-side * .9, 7.1, 0, 1.9, .29, .45, INK);
        g.box(0, 1.11, 0, .89, 1.8, .89, INK, { tx: .5, tz: .5 });
        g.box(-side * 1.7, 7.52, 0, 1.36, .65, 1.36, PATINA, { tx: .18, tz: .18 });
        g.box(-side * 1.7, 5.6, 0, .48, .5, .48, INK);
    });
    light.at({ x: p[0], y: 0, z: p[2], yaw: heading }, g => g.box(-side * 1.7, 6.45, 0, .88, 1.41, .88, '#ffd890'));
}

function clockTower(geo, light, rail, prop) {
    const side = prop.x < 0 ? -1 : 1;
    const p = railPoint(rail, prop.s, side * 31, 0);
    const heading = rail.heading(prop.s);
    const wall = '#a88670', trim = '#7a5a4c';
    const build = g => {
        g.box(0, 3, 0, 14, 6, 14, trim);
        for (const x of [-4.6, 4.6]) for (const z of [-4.6, 4.6]) g.box(x, 30, z, 1.6, 51, 1.6, '#d7b08b');
        for (const y of [8, 24]) {
            g.box(0, y + 4, -5.15, 2.4, 8, .38, INK);
            g.box(-side * 5.15, y + 4, 0, .38, 8, 2.4, INK);
        }
        g.box(0, 30, 0, 10, 50, 10, wall, { top: trim });
        for (const y of [18, 36]) g.box(0, y, 0, 10.8, .9, 10.8, trim);
        g.box(0, 58, 0, 11, 4, 11, trim);
        // Belfry: four pillars around a dark room
        g.box(0, 64, 0, 7, 8, 7, '#2a1f2c');
        for (const [cx, cz] of [[-4.6, -4.6], [4.6, -4.6], [-4.6, 4.6], [4.6, 4.6]]) g.box(cx, 64, cz, 1.6, 8, 1.6, wall);
        g.box(0, 68.6, 0, 11.4, 1.4, 11.4, trim);
        g.cone(0, 77, 0, 7.6, 16, 6, PATINA);
        g.box(0, 69.25, 0, 13, .57, 13, GOLD);
        g.box(0, 53.8, 0, 11.6, 1.24, 11.6, PATINA);
        g.box(0, 86, 0, .3, 3, .3, '#2c2630');
    };
    geo.at({ x: p[0], y: 0, z: p[2], yaw: heading }, build);
    light.at({ x: p[0], y: 0, z: p[2], yaw: heading }, g => {
        // Clock faces towards the incoming squadron and towards the avenue
        g.at({ y: 45, z: -5.15, pitch: Math.PI / 2 }, c => c.cylinder(0, 0, 0, 3.6, .12, 12, '#ffe6b0'));
        g.at({ y: 45, x: -side * 5.15, roll: Math.PI / 2 }, c => c.cylinder(0, 0, 0, 3.6, .12, 12, '#ffe6b0'));
        g.box(0, 64, 0, 1.4, 1.4, 1.4, '#ffcf6a');
    });
    // Hands of the clock (dark, on the lit face)
    geo.at({ x: p[0], y: 0, z: p[2], yaw: heading }, g => {
        g.box(0, 46.2, -5.3, .35, 2.6, .1, '#2a1f24');
        g.at({ y: 45, z: -5.3, roll: 1.1 }, h => h.box(0, .9, 0, .3, 1.9, .1, '#2a1f24'));
    });
}

function gateway(geo, light, rail, prop) {
    const s0 = prop.s - 6, s1 = prop.s + 6;
    const top = prop.y + 13;
    const stone = '#b08c74', dark = '#7c5e50';
    const center = railPoint(rail, prop.s, prop.x, prop.y + 6);
    // Pylons
    for (const side of [-1, 1]) {
        const p = railPoint(rail, prop.s, prop.x + side * 27, 0);
        geo.at({ x: p[0], y: 0, z: p[2], yaw: rail.heading(prop.s) }, g => {
            g.box(0, top / 2, 0, 12, top, 13, stone, { top: dark });
            g.box(0, top + 1.5, 0, 13.5, 3, 14.5, dark);
            g.box(0, top + 5, 0, 4, 4, 4, stone);
            g.box(-side * 6.1, 8, 0, .3, 12, 7, dark);
            g.box(0, 3.5, 0, 12.6, 7, 14, dark);
            g.box(0, top, 0, 13.8, 1.5, 15, PATINA);
            g.box(0, top + 5, 0, 10, 5, 10, JADE, { tx: .5, tz: .5, top: GOLD });
            for (const x of [-4.7, 4.7]) g.box(x, top / 2, -6.68, 1.1, top, 1.17, '#d9ac77');
            g.box(0, top * .64, -6.85, 6.7, top * .62, .7, '#ac3239', { tx: 1.1 });
        });
        const q = railPoint(rail, prop.s, prop.x + side * 27, 0);
        light.at({ x: q[0], y: 0, z: q[2], yaw: rail.heading(prop.s) }, g => {
            g.box(0, top + 7.6, 0, 1.4, 1.4, 1.4, AMBER);
            g.at({ y: top * .71, z: -7.3, roll: .785 }, b => b.box(0, 0, 0, 3.3, 3.3, .41, AMBER));
            for (const y of [.36, .41]) g.box(0, top * y, -7.29, 6.98, .73, .41, GOLD);
        });
    }
    // Lintel with a shallow arched underside
    const steps = 12;
    for (let i = 0; i < steps; i++) {
        const x0 = prop.x - 22 + 44 * i / steps, x1 = prop.x - 22 + 44 * (i + 1) / steps;
        const y0 = gateInner(prop, x0), y1 = gateInner(prop, x1);
        const color = i % 2 ? stone : shade(stone, .94);
        const P = (s, x, y) => railPoint(rail, s, x, y);
        geo.quad(P(s0, x0, y0), P(s0, x1, y1), P(s0, x1, top), P(s0, x0, top), color, center);
        geo.quad(P(s1, x0, y0), P(s1, x1, y1), P(s1, x1, top), P(s1, x0, top), shade(color, .9), center);
        geo.quad(P(s0, x0, y0), P(s0, x1, y1), P(s1, x1, y1), P(s1, x0, y0), shade(stone, .62), center);
        geo.quad(P(s0, x0, top), P(s0, x1, top), P(s1, x1, top), P(s1, x0, top), dark, center);
    }
    // Frieze and an emblem facing the squadron
    const f = railPoint(rail, s0 - .1, prop.x, prop.y + 8.5);
    light.at({ x: f[0], y: f[1], z: f[2], yaw: rail.heading(prop.s) }, g => {
        g.at({ pitch: Math.PI / 2 }, c => c.cylinder(0, -1.55, 0, 2.8, .5, 8, AMBER));
        for (const x of [-1, 1]) for (let j = 0; j < 3; j++) {
            g.box(x * (10.4 - j * 1.34), .92 - j * 1.12, -1, 12 - j * 2.6, .54, .23, GOLD, { shiftX: x * 1.3 });
        }
    });
    geo.at({ x: f[0], y: f[1], z: f[2], yaw: rail.heading(prop.s) }, g => {
        g.box(0, 0, -.2, 42, 4.7, .85, PATINA);
        g.at({ pitch: Math.PI / 2 }, c => c.cylinder(0, -.87, 0, 3.7, 1.26, 8, INK));
        g.at({ roll: .785, z: -1.9 }, b => b.box(0, 0, 0, 1.91, 1.91, .35, PATINA));
        g.box(0, 3.4, -.15, 40, .6, .3, dark);
    });
}

// The last shuttles leave the old quarter on elevated copper viaducts.
function tramCar(stage) {
    const g = new Geo({ vary: .018 });
    for (const x of [-14, 0, 14]) {
        g.box(x, 1.24, 0, 13.95, 1.8, 4, PATINA, { top: JADE });
        g.box(x, 3.36, 0, 13.4, 2.5, 3.79, '#ffd27e', { tx: .94, tz: .89 });
        g.box(x, 4.91, 0, 13.08, .74, 4.05, PATINA, { tx: .89, top: JADE });
        for (let i = -3; i <= 3; i++) g.box(x + i * 2.06, 3.4, 0, .32, 2.65, 3.84, INK);
    }
    const mesh = g.build('city-tram', stage.scene, stage.unlit);
    mesh.setEnabled(false);
    return mesh;
}

function viaduct(geo, light, rail, s, tram) {
    const arch = site(rail, s, 0, 33);
    geo.at(arch, g => {
        g.box(0, 1.4, 0, 81, 3, 6, INK);
        g.box(0, 2.9, 0, 84, .64, 6.42, JADE);
        g.mirror(b => {
            b.box(25, -16.3, 0, 3.1, 33.5, 4, '#88545b', { tx: .85 });
            b.box(20, -.58, 0, 13.8, 4, 5.8, PATINA, { tx: 1.82, shiftX: -4 });
            b.box(25, -11.2, -2.44, 2.36, 17.5, .6, '#963043', { tx: 1.6 });
            b.box(25, -18.5, -2.78, 2.7, .8, .31, GOLD);
        });
    });
    light.at(arch, g => {
        g.box(0, .31, -3.1, 52, .33, .28, AMBER);
        g.mirror(b => b.at({ x: 25, y: -8.7, z: -2.86, roll: .785 }, d => d.box(0, 0, 0, 1.82, 1.82, .42, AMBER)));
    });
    const car = tram.createInstance('passing-tram');
    car.rotation.y = arch.yaw;
    car.metadata = { s };
    return car;
}

function skyline(stage) {
    const geo = new Geo({ vary: .04, seed: 41 });
    const random = rng(404);
    const horizon = '#f48f6c';
    const rings = [{ r: 1050, count: 118, h: 128, color: mix('#945174', horizon, .82) },
        { r: 760, count: 67, h: 76, color: mix('#89527a', horizon, .52) }];
    for (const ring of rings) {
        for (let i = 0; i < ring.count; i++) {
            const a = i / ring.count * Math.PI * 2 + random() * .05;
            const r = ring.r * (1 + (random() - .5) * .06);
            const w = 22 + random() * 40, h = ring.h * (.35 + random() * .75);
            const x = Math.cos(a) * r, z = Math.sin(a) * r;
            geo.at({ x, z, yaw: -a + Math.PI / 2 }, g => {
                g.box(0, h / 2 - 10, 0, w, h + 20, 14, ring.color);
                const sw = w * (.35 + random() * .28), sh = h * (.19 + random() * .26);
                g.box(0, h + sh / 2 - 2, 0, sw, sh, 10, ring.color, { tx: .77 });
                if (random() < .39) {
                    const tip = 15 + random() * 32;
                    g.cone(0, h + sh + tip / 2 - 3, 0, sw * .58, tip, 4, ring.color);
                }
            });
        }
    }
    const mesh = geo.build('city-skyline', stage.scene, stage.unlit);
    mesh.applyFog = false;
    mesh.alwaysSelectAsActiveMesh = true;
    return mesh;
}

export function createCity(stage, { rail, level }) {
    const seed = level.def.seed;
    const towers = level.props.filter(p => p.kind === 'tower');
    const gates = level.props.filter(p => p.kind === 'gateway');
    const roofs = level.grounds.filter(g => g.y > 1);
    const sky = skyline(stage), tram = tramCar(stage);

    const streamer = new ChunkStreamer(stage, {
        length: 60,
        ahead: 820,
        build(k, s0, s1) {
            const geo = new Geo({ vary: .06, seed: seed + k });
            const glow = new Geo({ vary: .1, seed: seed + k * 3 });
            const random = chunkRandom(seed, k);
            const moving = [];
            const district = chunkRandom(seed + 500, k);
            if ((k + 3) % 7 === 0 && !gates.some(g => Math.abs(g.s - s0 - 30) < 70) &&
                !towers.some(t => Math.abs(t.s - s0 - 30) < 16)) {
                moving.push(viaduct(geo, glow, rail, s0 + 30, tram));
            }
            // Street, kerb, pavement and the ground behind the blocks
            for (const side of [-1, 1]) {
                terrainStrip(geo, rail, s0, s1, 12, () => [[0, 0], [21, 0], [21.1, .35], [25.5, .35], [25.6, 0], [700, 0]].map(([x, y]) => [x * side, y]),
                    (y, flat, s, i) => ['#3b3240', '#7a6a72', '#8e7a7a', '#7a6a72', '#4a3a44'][i] ?? '#4a3a44', side);
            }
            // Twin tram tracks and gold inlay following the curve.
            for (const side of [-1, 1]) {
                const rows = [[0, '#5d4354'], [3.7, '#c8875b'], [3.96, '#302439'], [5.1, '#a59791'],
                    [5.36, '#453040'], [7.6, '#ac9291'], [7.86, '#302439'], [8.98, '#ca8656'], [9.24, null]];
                terrainStrip(geo, rail, s0, s1, 12, () => rows.map(([x]) => [x * side, .044]),
                    (y, flat, s, i) => rows[i][1], side);
                if (k % 3 === 0) for (let i = 0; i < 7; i++) {
                    const x = side * (i * 2.9 + 1.6);
                    geo.at(site(rail, s0 + 44, x, .076), g => g.box(0, 0, 0, 1.37, .04, 4, '#bc9884'));
                }
            }
            // Lane markings
            for (let s = s0; s < s1; s += 10) {
                const a = railPoint(rail, s, -.3, .082), b = railPoint(rail, s, .3, .082), c = railPoint(rail, s + 4.5, .3, .082), d = railPoint(rail, s + 4.5, -.3, .082);
                geo.quad(a, b, c, d, '#d9c8a0', [a[0], -10, a[2]]);
            }
            for (const side of [-1, 1]) {
                // Front row: the blocks along the avenue
                let s = s0 + random() * 6;
                while (s < s1) {
                    const depth = 10 + random() * 10;
                    const gate = gates.find(g => Math.abs(g.s - (s + depth / 2)) < 12) || towers.find(t => Math.abs(t.s - (s + depth / 2)) < 12 && Math.sign(t.x) === side);
                    if (!gate) {
                        const width = 10 + random() * 8;
                        const across = moving.length && Math.abs(s + depth / 2 - s0 - 30) < depth / 2 + 5;
                        const height = 12 + random() * (across ? 10 : 25);
                        building(geo, glow, rail, s + depth / 2, side * (27 + width / 2 + random() * 2), side, width, depth, height, random, { ruined: random() < .38 });
                        const treeS = s + .5 * depth;
                        if (district() < .62 && Math.abs(((treeS + (side > 0 ? 11 : 0) + 11) % 22) - 11) > 4)
                            avenue(geo, rail, treeS, side, district);
                    }
                    s += depth + .5 + random() * 3;
                }
                // Back rows: taller dark blocks with a few warm windows
                s = s0 + random() * 10;
                while (s < s1) {
                    const depth = 14 + random() * 16, width = 16 + random() * 20;
                    building(geo, glow, rail, s + depth / 2, side * (58 + random() * 40 + width / 2), side, width, depth, 28 + random() * 55, random, { back: true, ruined: random() < .25 });
                    s += depth + 4 + random() * 10;
                }
                for (let ls = Math.ceil(s0 / 22) * 22; ls < s1; ls += 22) lamp(geo, glow, rail, ls + (side > 0 ? 11 : 0), side);
                // Wrecks and rubble at the kerb
                if (random() < .45) {
                    const q = railPoint(rail, s0 + random() * 60, side * (15 + random() * 4), 0);
                    geo.at({ x: q[0], y: 0, z: q[2], yaw: rail.heading(s0) + (random() - .5) }, g => {
                        g.box(0, .7, 0, 2.2, 1.2, 4.4, '#4a3c42', { top: '#3a2f36' });
                        g.box(0, 1.6, -.3, 1.8, .8, 2.2, '#2f262c');
                    });
                }
            }
            // Rooftop gun posts: a narrow block under every turret
            for (const g of roofs) {
                if (g.s < s0 || g.s >= s1) continue;
                const side = Math.sign(g.x) || 1;
                building(geo, glow, rail, g.s, g.x, side, 7.6, 9, g.y - 1.35, random, { pad: true });
            }
            foundations(geo, rail, level, s0, s1, '#54404a', '#8e7c86', '#ffd06b');
            for (const t of towers) if (t.s >= s0 && t.s < s1) clockTower(geo, glow, rail, t);
            for (const gate of gates) if (gate.s >= s0 && gate.s < s1) gateway(geo, glow, rail, gate);
            return [finish(geo, 'city' + k, stage), finish(glow, 'city-lights' + k, stage, stage.unlit), ...moving];
        }
    });

    return {
        streamer,
        bounds: level.def.bounds,
        floor: () => 3.2,
        groundY: () => 0,
        collide(s, x, y) {
            for (const gate of gates) {
                if (Math.abs(s - gate.s) > 6.6) continue;
                if (y > gateInner(gate, x) - 1.3) return { x: 0, y: -1 };
            }
            for (const g of roofs) {
                if (Math.abs(s - g.s) < 5 && Math.abs(x - g.x) < 4.2 && y < g.y + .5) return { x: -Math.sign(g.x), y: .4 };
            }
            return null;
        },
        update(sCam) {
            streamer.update(sCam);
            rail.toWorld(sCam, 0, 0, sky.position);
            sky.position.y = 0;
            for (const chunk of streamer.chunks.values()) for (const m of chunk) if (m.metadata?.s != null) {
                const s = m.metadata.s;
                const phase = stage.time * .41 + s * .016;
                rail.toWorld(s, Math.sin(phase) * 39, 36.12, m.position);
            }
        },
        dispose() { streamer.dispose(); sky.dispose(); tram.dispose(); }
    };
}
