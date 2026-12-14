// Mission 1 · Flusshafen: a turquoise river in a red sandstone canyon, green plateaus, stone arches and the harbour at the end.
import { ChunkStreamer, Geo, boulder, chunkRandom, finish, railPoint, shade, terrainStrip } from './common.js';
import { fbm, mix, noise2 } from '../render/kit.js';
import { foundations, site } from './environment.js';
import { headland, riverside, sprayFalls, pine } from './shores.js';
import { Vector4 } from '@babylonjs/core/Maths/math.vector.js';

const STRATA = ['#56495d', '#84555b', '#a76556', '#c47659', '#da8862', '#efa477'];
const GRASS = ['#6e9c45', '#7cab4f', '#5f8d3c'];

export function riverWidth(s) {
    return 27 + Math.sin(s / 170) * 5 + Math.sin(s / 61) * 2;
}

function cliffBase(s, side) {
    return 46 + fbm(s / 140, side * 3.1, 21) * 22;
}

function cliffHeight(s, side) {
    return 24 + fbm(s / 100, side * 5.7, 33) * 44 + 9 * Math.sin(s / 87 + side * 2.2);
}

function profile(s, side, w, apron) {
    const c = cliffBase(s, side) + apron, h = cliffHeight(s, side);
    const j = (k, a) => (noise2(s / 14, k * 7.3 + side * 31, 5) - .5) * a;
    const lip = c + 14 * (noise2(s / 38, side * 13, 36) - .54);
    const seam = h * .53 + j(5, 6);
    return [
        [w - 4, -2.6], [w + 2 + j(1, 1.5), .33], [w + 5.2 + j(2, 2), 1.23], [w + 9 + j(3, 3), 1.72],
        [c - 8 + j(4, 3), 2.24], [lip - 3 + j(5, 6), h * .23], [lip + j(6, 8), seam],
        [lip - 1 + j(6, 8), seam + 1.64], [lip + 2 + j(7, 10), h * .75], [lip + 4 + j(8, 5), h * .89],
        [lip + 10 + j(9, 6), h], [c + 27 + j(11, 6), h + 2 + j(12, 2)], [c + 69, h + 9 + j(14, 8)], [c + 160, h + 29]
    ].map(([x, y]) => [x * side, y]);
}

function color(y, flat, s, band) {
    if (band < 2) return band === 0 ? '#b88659' : '#f2cc91';
    if (band < 4 || band >= 10) return GRASS[Math.floor(Math.abs(y * 7)) % GRASS.length];
    const stratum = [0, 1, 1, 2, 3, 4][band - 4];
    return mix(STRATA[stratum], STRATA[stratum + 1], noise2(s / 35, y / 16, 21));
}

/** The inner edge of an arch at lateral x (relative to its centre). */
export function archInner(prop, x, s) {
    const half = Math.min(cliffBase(s, -1), cliffBase(s, 1)) + 2;
    const u = (x - prop.x) / half;
    if (Math.abs(u) >= 1) return 0;
    // Keep the entire playable corridor (including the wing span) unchanged.
    // Outside it the buttresses flare down to meet the river banks.
    const bank = Math.min(1, Math.max(0, (Math.abs(x) - 24) / 12));
    return prop.y * Math.pow(1 - u * u, .42) * (1 - bank * bank);
}

function buildArch(geo, rail, prop) {
    const random = chunkRandom(prop.s | 0, 3);
    const xs = [-76, -57, -43, -36, -34, -31, -28, -24, -18, -11, -5, 1, 8, 15, 21, 24, 28, 31, 34, 36, 44, 58, 76];
    const sections = xs.map(x => {
        const edge = Math.abs(x);
        const y = edge >= 36 ? -3 : archInner(prop, x, prop.s);
        const spread = Math.max(-1, Math.min(1, x / 22));
        const lean = spread * (8 + 4 * random());
        const height = 9 + 3.8 * random() + 7 * Math.max(0, 1 - edge / 22) + Math.max(0, Math.min(30, (edge - 27) * 2.6));
        const point = (rise, depth, shift = 0) => railPoint(rail, prop.s + depth, x + lean * rise + shift, y + height * rise);
        const ridge = [
            point(0, -7), point(.27, -8.3 - random(), random() - .5),
            point(.62, -8 - random() * 4, random() * 2 - 1), point(1, -3 - random() * 3),
            point(.93, 4 + random() * 2), point(.45, 8 + random() * 2), point(0, 7)
        ];
        return { ridge, center: point(.5, 0) };
    });
    for (let i = 1; i < sections.length; i++) {
        const a = sections[i - 1], b = sections[i];
        const inside = a.center.map((v, k) => (v + b.center[k]) * .5);
        // Dark purple underside, chipped lower rim, warm sunlit cap.
        const variation = random();
        const tint = k => mix(STRATA[k], STRATA[k + 1], variation);
        const rock = [mix(tint(1), '#758496', .39), tint(2), tint(3), tint(4), tint(3), tint(1), '#675464'];
        for (let j = 0; j < rock.length; j++) {
            const n = (j + 1) % rock.length;
            geo.tri(a.ridge[j], b.ridge[j], b.ridge[n], rock[j], inside);
            geo.tri(a.ridge[j], b.ridge[n], a.ridge[n], shade(rock[j], .83 + random() * .22), inside);
        }
    }
    for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
            const p = railPoint(rail, prop.s - 6 - random() * 5, side * (34 + random() * 10), 1.5);
            boulder(geo, ...p, 2.5 + random() * 4, STRATA[i % 3]);
        }
    }
}

function buildHarbour(geo, rail, s0, s1, random, width) {
    for (const side of [-1, 1]) {
        for (let s = s0 + 10; s < s1; s += 26) {
            const w = width(s);
            // Pier into the river
            const pier = railPoint(rail, s, side * w, .6);
            const heading = rail.heading(s);
            geo.at({ x: pier[0], y: pier[1], z: pier[2], yaw: heading }, g => {
                g.box(0, 0, 0, 8, 1.2, 5, '#545362', { top: '#89868b' });
                g.box(side * -4, .45, 0, .45, .35, 4.85, '#ffc24a');
                for (const dz of [-2, 2]) {
                    g.box(side * -3.4, -1.2, dz, .96, 5, .91, '#252e45', { top: '#e4ebec' });
                    g.box(side * -3.4, 1.04, dz, 1.01, .22, .97, '#fbae46');
                }
            });
            const yard = railPoint(rail, s, side * (w + 12), 2.45);
            geo.at({ x: yard[0], y: yard[1], z: yard[2], yaw: heading }, g => {
                const colors = ['#d9553f', '#3f7fd9', '#e7b23c', '#4fa36b', '#ececec'];
                g.box(side * 3, -1.32, 0, 20, 2.64, 22, '#564951', { top: '#777584' });
                g.box(-side * 6.62, .05, 0, .45, .16, 21.93, '#ffb52e');
                const pile = side * (1 + random() * 4);
                for (let k = 0; k < 4; k++) {
                    const c = colors[Math.floor(random() * colors.length)];
                    const y = 1.3 + Math.floor(k / 2) * 2.6, z = (k % 2) * 6 - 3;
                    g.box(pile, y, z, 2.6, 2.6, 5.8, c, { top: shade(c, 1.15), back: shade(c, .81) });
                    for (const dz of [-2.57, 0, 2.57])
                        g.box(pile - side * 1.31, y, z + dz, .16, 2.59, .24, shade(c, .73));
                }
                if (random() < .55) {
                    // Crane
                    g.box(side * -4, 7, 0, 1.2, 14, 1.2, '#f0b429');
                    g.box(side * -9, 14, 0, 13, 1, 1, '#f0b429');
                    g.box(side * -4.7, 12.9, 0, 3.2, 1.79, 2.4, '#30415a', { top: '#ffcb57', front: '#405776' });
                    g.box(side * -7.7, 10.1, 0, .76, 6.7, .69, '#b97134', { shiftX: side * -6.1 });
                    g.box(side * -14, 10, 0, .3, 7, .3, '#3a3a3a');
                    g.box(side * -14, 6.4, 0, 2.6, 2.4, 4.6, colors[Math.floor(random() * 5)]);
                }
            });
            if (random() < .6) {
                const hall = railPoint(rail, s + 8, side * (w + 26), 1.6);
                geo.at({ x: hall[0], y: hall[1], z: hall[2], yaw: heading }, g => {
                    g.box(0, 4, 0, 14, 8, 18, '#c9b79c', { top: '#3f5f8f' });
                    g.box(0, 9.5, 0, 14, 3, 18, '#3f5f8f', { tx: .1 });
                    g.box(0, 2.75, -9.1, 8, 5.8, .42, '#354767');
                    g.box(0, 6.3, -9.1, 9, .8, .48, '#ffbf56');
                    for (const dz of [-5, 0, 5]) {
                        g.box(-side * 7, 4.7, dz, .5, 2, 4.4, '#243758');
                        g.box(-side * 7, 6, dz, .62, .63, 4.5, '#d07445');
                    }
                });
            }
        }
    }
}

export function createRiver(stage, { rail, level }) {
    const seed = level.def.seed;
    const arches = level.props.filter(p => p.kind === 'arch');
    // At most one arch is near enough to cast a visible shadow on the river.
    const shadows = arches.map(arch => {
        const point = rail.toWorld(arch.s, 0, 0);
        const heading = rail.heading(arch.s);
        return { s: arch.s, plane: new Vector4(point.x, point.z, Math.sin(heading), Math.cos(heading)) };
    });
    const clear = Vector4.Zero();
    const harbour = level.props.find(p => p.kind === 'harbour');
    // The Warden slides up to 11 m off centre. Give its outriggers and the
    // quays room to pass each other, even at the narrowest bend of the river.
    const width = s => {
        const w = riverWidth(s);
        if (!harbour || s <= harbour.s) return w;
        const u = Math.min(1, (s - harbour.s) / 160);
        return w + (34 + 1.25 * Math.sin(s / 83) - w) * u * u * (3 - 2 * u);
    };
    const falls = sprayFalls(stage, rail, width);
    // Recess both banks behind the warehouses, starting before the first quay.
    const apron = s => harbour ? Math.min(31, Math.max(0, (s - harbour.s + 120) * .28)) : 0;
    const bankAxis = Vector4.Zero(), bankWidth = Vector4.Zero();
    let bankOrigin;
    const streamer = new ChunkStreamer(stage, {
        length: 60,
        build(k, s0, s1) {
            const geo = new Geo({ vary: .07, seed: seed + k });
            const random = chunkRandom(seed, k);
            for (const side of [-1, 1]) {
                terrainStrip(geo, rail, s0, s1, 10, s => profile(s, side, width(s), apron(s)), color, side);
                const quay = harbour && s0 > harbour.s - 60;
                for (let i = 0; i < 3; i++) {
                    const s = s0 + 8 + 20 * i + random() * 6;
                    const x = cliffBase(s, side) + apron(s);
                    const w = width(s), h = cliffHeight(s, side);
                    const r = 5 + random() * 6;
                    // Cut steep fingers into the coast, alternating with sheltered coves.
                    const bay = noise2(s / 86, side, 43);
                    const reach = quay || falls.near(s, side) ? x + 7 : Math.max(30 + r, w + r + 18 - 26 * bay);
                    geo.at({ ...site(rail, s, side * reach), sx: side }, g =>
                        headland(g, r, h * (.23 + random() * .65 + .37 * bay), random));
                    if (!quay && reach > w + r + 2) {
                        geo.at(site(rail, s, side * (w + 7), 1.2), g => pine(g, 4 + 8 * random(), random));
                    }
                    geo.at(site(rail, s, side * (x + 19), h - 1), g => pine(g, 7 + random() * 7, random));
                }
                if (!quay) {
                    const clear = s => !arches.some(a => Math.abs(a.s - s) < 20) && !falls.near(s, side);
                    riverside(geo, rail, side, s0, k, width, clear, random);
                }
            }
            foundations(geo, rail, level, s0, s1, '#854338', '#7586a2', '#ffb431');
            for (const arch of arches) if (arch.s >= s0 && arch.s < s1) buildArch(geo, rail, arch);
            if (harbour && s1 > harbour.s) {
                if (k % 5 < 3) buildHarbour(geo, rail, Math.max(s0, harbour.s), s1, random, width);
                else for (const side of [-1, 1]) {
                    riverside(geo, rail, side, s0, k, width, () => true, random);
                }
            }
            return [finish(geo, 'river' + k, stage)];
        }
    });

    return {
        streamer,
        prewarm(s) {
            // The reverse camera looks upstream during the launch fly-by.
            streamer.behind = s < 340 ? 445 : 90;
            streamer.update(s - 20, 26);
            this.update(s - 20, s / rail.speed);
        },
        bounds: level.def.bounds,
        floor: () => 1.4,
        /** Solid scenery at rail position (s, x, y)? Returns the push direction or null. */
        collide(s, x, y) {
            for (const arch of arches) {
                if (Math.abs(s - arch.s) > 7.6) continue;
                const inner = archInner(arch, x, s);
                if (y > inner - 1.3) return { x: 0, y: -1 };
            }
            return null;
        },
        update(sCam, t = 0) {
            if (t > 8) streamer.behind = 90;
            streamer.update(sCam);
            falls.update(sCam, t);
            // Reuse world-aligned samples as the water grid follows the camera.
            const start = 48 * Math.floor((sCam - 3) / 48);
            if (start !== bankOrigin) {
                bankOrigin = start;
                bankAxis.set(rail.x(start), rail.x(start + 48), rail.x(start + 96), rail.x(start + 144));
                bankWidth.set(width(start), width(start + 48), width(start + 96), width(start + 144));
                stage.waterMaterial?.setFloat('bankOrigin', start);
                stage.waterMaterial?.setVector4('bankAxis', bankAxis);
                stage.waterMaterial?.setVector4('bankWidth', bankWidth);
            }
            const arch = shadows.find(a => a.s > sCam - 45);
            stage.waterMaterial?.setVector4('overpass', arch?.plane ?? clear);
        },
        dispose() { streamer.dispose(); falls.dispose(); }
    };
}
