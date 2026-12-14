// Mission 2 · Wüstenbahn: a sand floor with low dunes in a red sandstone canyon at sunset, the railway of the convoy along the
// route (with the escorted train), cacti and rocks, mesas with hoodoo spires and the trestle bridges of the old line.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { ChunkStreamer, Geo, boulder, chunkRandom, finish, railPoint, shade, terrainStrip } from './common.js';
import { fbm, mix, noise2 } from '../render/kit.js';
import { foundations, site } from './environment.js';
import { THEMES } from './themes.js';

// A touch warmer and clearer than the shared default.
Object.assign(THEMES.desert, {
    sky: { top: '#3a3a8c', middle: '#a36aa0', horizon: '#ffb877', bottom: '#eaa47a' },
    fog: { color: '#f6af94', density: .0031 },
    hemi: { sky: '#f2c4dd', ground: '#99556a', intensity: .79 }
});

const STRATA = ['#b4553a', '#cf6a42', '#e08a55', '#c25d3d', '#eba36a', '#9c4632', '#d7774a'];
const SAND = ['#eabd82', '#d9a263'];
const PLATEAU = ['#d49a5c', '#c88b4f', '#dca56a'];
const CACTUS = '#5f8f4a', WOOD = '#6b4a33', IRON = '#4a4148';

function dune(s, x) {
    const flat = Math.min(1, Math.max(0, (Math.abs(x) - 4) / 10));
    return -.35 + (noise2(s / 26, x / 15, 41) - .45) * 1.8 * flat + Math.sin(s / 37 + x / 21) * .35 * flat;
}

function cliffBase(s, side) {
    return 54 + fbm(s / 78, side * 4.3, 51) * 23;
}

function cliffHeight(s, side) {
    return 22 + fbm(s / 81, side * 7.9, 63) * 66;
}

function profile(s, side) {
    const c = cliffBase(s, side), h = cliffHeight(s, side);
    const j = (k, a) => (noise2(s / 9, k * 5.1 + side * 17, 9) - .5) * a;
    // Wide scoured aprons and overhanging layers. Keep the stratum continuous
    // around a bend rather than switching material within a pair of triangles.
    const rib = (noise2(s / 17, side * 6.8, 41) - .5) * 13;
    const shelf = c + rib;
    const floor = [0, 6, 13, 21, 30, 39].map(x => [x, dune(s, x * side)]);
    return [
        ...floor,
        [c - 11, 2.2 + j(1, 2)], [shelf - 4, h * .17 + j(2, 2)], [shelf - 3, h * .31 + j(3, 3)],
        [shelf + 1, h * .37], [shelf + 1.5, h * .43], [shelf + 7, h * .45],
        [c + 10 + j(4, 3), h * .66], [c + 9 + j(5, 2), h * .71], [c + 15 + j(6, 3), h * .74],
        [c + 16 + j(7, 3), h], [c + 50, h + 1], [c + 120, h + 9]
    ].map(([x, y]) => [x * side, y]);
}

const CLIFF = ['#d58a57', '#ae5945', '#884144', '#c3694d', '#df875d', '#efa36b',
    '#b15a46', '#8b4040', '#ed965e', '#da7045', '#ffb371', '#e58d63'];

function color(_y, _flat, s, i) {
    if (i >= 5) return CLIFF[i - 5];
    const wind = noise2(s / 41, i * .72 + s / 75, 43);
    return mix(SAND[0], SAND[1], Math.min(1, wind + (i > 3 ? .22 : 0)));
}

// Freestanding buttes are deliberately asymmetric, with a windward scar
// under the cap, and retreat in size toward the next railway stop.
function butte(g, size, h, r) {
    const shift = (r() - .5) * .43;
    const tiers = [[-3, 1.18], [.18 * h, .86], [.34 * h, .82], [.39 * h, .65], [.69 * h, .58],
        [.76 * h, .48], [.9 * h, .43], [.93 * h, .51], [h, .48]];
    g.at({ sz: 1.19 + r() * .52 }, b => {
        for (let i = 1; i < tiers.length; i++) {
            const [y, a] = tiers[i - 1], [top, z] = tiers[i];
            b.cylinder(0, (top + y) / 2, 0, size * a, top - y, 7,
                ['#cb8052', '#b65642', '#8f4640', '#e88a55', '#bc5c3c', '#d46942', '#a04d42', '#f99158'][i - 1],
                { radiusTop: size * z, capBottom: false, capTop: i === 8, top: '#ffc480' });
        }
        b.ico(size * shift, .08 * h, size * .96, size * .5, '#a8503e', { sy: .76 });
    });
}

const BLUE = '#168e99', TEAL = '#165064', IVORY = '#ffe2ae', SHADE = '#4c3541';

function pumpWheel(stage) {
    const wheel = new Geo({ vary: .035 });
    for (let k = 0; k < 10; k++) wheel.at({ roll: k * Math.PI / 5 }, g => {
        g.box(0, 3, 0, .28, 6, .35, SHADE);
        g.box(0, 6, 0, 1.24, 4.5, .47, IVORY, { tx: 2, front: '#ccfafa' });
        g.box(0, 8.31, 0, 2.52, .78, .5, '#ff5334');
    });
    wheel.at({ pitch: Math.PI / 2 }, g => g.cylinder(0, 0, 0, 1.4, 1.6, 8, TEAL));
    const mesh = wheel.build('pump-wheel', stage.scene, stage.flat);
    mesh.setEnabled(false);
    return mesh;
}

function waystation(geo, spot, pump, type) {
    let rotor;
    geo.at(spot, g => {
        // Raised platforms and flat-roofed sandstone dwellings.
        g.box(0, -.6, 0, 23, 3.6, 41, '#945249', { top: '#c27a53', tx: .91, tz: .95 });
        for (let j = -1; j <= 1; j++) {
            const h = (j === 0 ? 8 : 5) + type;
            const z = j * 11;
            g.box(3, 1 + h / 2, z, 12, h, 10.7, '#c5744e', { tx: .95 });
            g.box(3, h + 1, z, 12.6, .6, 11.1, IVORY);
            g.box(3, h + 2.2, z, 6, 2, 6, '#d58a62');
            g.box(3, h + 3.3, z, 6.5, .5, 6.4, TEAL);
            g.box(-3, 3, z, .24, 4, 5, SHADE);
            g.box(-4.3, 5, z, 4.5, .36, 9.5, j === 0 ? IVORY : BLUE, { shiftX: .5, shiftZ: -.17 });
            for (const dz of [-3.6, 3.6]) g.box(-6, 3.1, z + dz, .25, 4.2, .25, WOOD);
            g.box(3, h - 1, z - 5.32, 7, 1.4, .18, TEAL);
        }
        if (type === 1) {
            for (const z of [-2, 2]) g.box(-7.3, 12, z, .78, 22, .78, SHADE, { shiftZ: -.88 * z });
            rotor = pump.createInstance('wind-pump');
            rotor.position.set(...g.point([-7.3, 23, -1.3]));
            rotor.rotation.y = spot.yaw + spot.sx * .52;
        } else {
            // Painted water tower, funnel and tapering copper roof.
            for (const z of [-2.4, 2.4]) for (const x of [-2.4, 2.4]) {
                g.box(x, 15, z, .7, 12, .7, SHADE, { shiftX: -.32 * x, shiftZ: -.32 * z });
            }
            g.cylinder(0, 19, 0, 2.7, 3.8, 10, TEAL, { radiusTop: 5.5 });
            g.cylinder(0, 24.3, 0, 5.5, 7, 10, BLUE);
            for (const y of [21.4, 26.9]) g.cylinder(0, y, 0, 5.68, .71, 10, IVORY);
            g.cylinder(0, 29, 0, 6.2, 2.9, 10, '#b75135', { radiusTop: 1.4, top: IVORY });
            g.box(0, 32, 0, .4, 4, .4, SHADE);
            g.box(1.95, 33.2, 0, 4, 1.5, .24, '#ff5236', { shiftX: -.5 });
        }
    });
    return rotor;
}

function cactus(geo, x, y, z, size, random) {
    geo.box(x, y + size * .9, z, size * .32, size * 1.8, size * .32, CACTUS, { top: shade(CACTUS, 1.15) });
    if (random() < .8) {
        const side = random() < .5 ? -1 : 1;
        geo.box(x + side * size * .35, y + size * .9, z, size * .4, size * .2, size * .24, CACTUS);
        geo.box(x + side * size * .55, y + size * 1.25, z, size * .22, size * .7, size * .22, shade(CACTUS, 1.08));
    }
    if (random() < .5) {
        const side = random() < .5 ? -1 : 1;
        geo.box(x, y + size * .7, z + side * size * .3, size * .2, size * .18, size * .35, CACTUS);
        geo.box(x, y + size * 1.0, z + side * size * .48, size * .2, size * .55, size * .2, CACTUS);
    }
}

function deadTree(geo, x, y, z, size, random) {
    geo.box(x, y + size * .6, z, size * .16, size * 1.2, size * .16, '#7a5a42');
    for (let k = 0; k < 3; k++) {
        const a = random() * Math.PI * 2;
        geo.at({ x: x + Math.cos(a) * size * .2, y: y + size * (.9 + k * .15), z: z + Math.sin(a) * size * .2, yaw: a, roll: .8 }, g =>
            g.box(0, size * .25, 0, size * .08, size * .55, size * .08, '#6f5038'));
    }
}

/** One stepped mesa (2–3 tiers with strata) at world point p. */
function mesa(geo, p, radius, height, random) {
    let r = radius, y = -2, tier = 0;
    while (y < height - 2) {
        const h = Math.min(height - y, height * (.35 + random() * .2));
        const top = tier === 0 ? r * .82 : r * .78;
        geo.cylinder(p[0], y + h / 2, p[2], r, h, 7, STRATA[(tier * 2 + 1) % STRATA.length], { radiusTop: top, top: PLATEAU[tier % 3] });
        y += h;
        r = top * (.72 + random() * .12);
        tier++;
        if (tier > 2) break;
    }
}

function hoodoo(geo, p, radius, height) {
    geo.cylinder(p[0], height * .3, p[2], radius, height * .6, 6, STRATA[1], { radiusTop: radius * .72 });
    geo.cylinder(p[0], height * .72, p[2], radius * .72, height * .25, 6, STRATA[3], { radiusTop: radius * .55 });
    geo.cylinder(p[0], height * .92, p[2], radius * 1.25, height * .16, 6, STRATA[5], { radiusTop: radius * 1.05, top: PLATEAU[0] });
}

const LEG_X = 13;

function bridge(geo, rail, prop) {
    const s = prop.s, deck = prop.y;
    const heading = rail.heading(s);
    const center = railPoint(rail, s, 0, 0);
    geo.at({ x: center[0], y: 0, z: center[2], yaw: heading }, g => {
        // Deck and rails on top
        g.box(0, deck + 1.2, 0, 190, 2.4, 6, '#8a5a3c', { top: '#6e4a34' });
        g.box(0, deck + 2.55, -1.1, 190, .3, .25, IRON);
        g.box(0, deck + 2.55, 1.1, 190, .3, .25, IRON);
        // Old freight trestle and the abandoned ore cars on the high line.
        g.box(0, deck + .42, -3.08, 163, .51, .38, TEAL);
        for (let x = -72; x <= 72; x += 12) {
            g.box(x, deck + 2.77, -2.82, .25, 2.3, .32, SHADE);
            if (Math.abs(x) < 14) continue;
            const y = deck - 2.2;
            g.box(x, y, -2.56, 12, 4.4, .52, '#95563b');
            for (const sign of [-1, 1]) {
                g.at({ x: x + sign * 3, y, z: -2.9, roll: -.94 * sign }, b =>
                    b.box(0, 0, 0, .73, 7.61, .65, SHADE));
            }
        }
        g.box(0, deck + 3.78, -2.8, 151, .35, .39, SHADE);
        for (const side of [-1, 1]) {
            g.box(side * 46, deck - 4.6, 0, 56, .5, 6, SHADE);
            for (let j = 0; j < 3; j++) {
                const x = side * (26 + j * 10);
                g.box(x, deck + 3.4, 0, 9.5, 1.24, 3.3, SHADE);
                g.box(x, deck + 5.67, 0, 7.3, 3.49, 3.5, j === 1 ? TEAL : '#a73839', { tx: 1.28 });
                g.box(x, deck + 7.31, 0, 9.45, .55, 3.8, IVORY);
            }
            const x = side * LEG_X;
            g.box(x, deck + 1.32, -3.28, 4.3, 3.2, .62, TEAL, { top: IVORY });
            for (const k of [-1, 1]) g.box(x + k * 1.17, deck + 1.36, -3.68, .68, 2.32, .25, IVORY, { shiftX: .92 * side });
        }
        // Legs: two inside the flight lane, more outside
        for (const x of [-LEG_X, LEG_X, -40, 40, -68, 68]) {
            g.box(x, deck / 2 - .5, -2.2, 1.4, deck + 1, 1.4, '#7a4c34', { top: '#6e4a34' });
            g.box(x, deck / 2 - .5, 2.2, 1.4, deck + 1, 1.4, '#7a4c34', { top: '#6e4a34' });
            g.box(x, deck * .45, 0, 1, 1, 5.4, '#5a3a2a');
            for (const y of [2.4, deck * .51, deck - 1.2]) {
                g.box(x, y, 0, 1.8, .87, 6.35, TEAL, { top: BLUE });
                g.box(x, y, -3.21, 1.6, .48, .2, IVORY);
            }
            g.box(x, -1, 0, 4.2, 2.5, 7, STRATA[2], { top: PLATEAU[1] });
        }
    });
}

function track(geo, rail, s0, s1) {
    for (let s = s0; s < s1; s += 3) {
        const p = railPoint(rail, s + 1.5, 0, 0);
        const heading = rail.heading(s + 1.5);
        geo.at({ x: p[0], y: 0, z: p[2], yaw: heading }, g => {
            g.box(0, -.3, 0, 4.4, .5, 3.05, '#b48c66', { top: '#c29b74' });
            g.box(0, .02, 0, 3.4, .16, .7, WOOD);
            g.box(-.78, .18, 0, .2, .2, 3.05, IRON, { top: '#b8bec8' });
            g.box(.78, .18, 0, .2, .2, 3.05, IRON, { top: '#b8bec8' });
        });
    }
}

/** The escorted train: locomotive + wagons, each its own mesh so they follow the curve of the track. */
function buildTrain(stage) {
    const cars = [];
    const loco = new Geo({ vary: .04, seed: 61 });
    loco.box(0, 2.1, 0, 3.1, 2.4, 8, '#2d5aa0', { top: '#3b6dbb', tx: .95 });
    loco.box(0, 3.6, -1.8, 3.0, 1.4, 4.2, '#24497f', { top: '#e7b23c' });
    loco.box(0, 2.0, 4.05, 2.6, 1.6, .2, '#e7b23c');
    loco.box(0, 1.1, 0, 3.2, .35, 8.2, '#e7b23c');
    loco.box(0, .5, 0, 2.4, .7, 7.4, '#2a2a30');
    loco.box(0, 4.6, 2.2, .7, 1.4, .7, '#2a2a30');
    cars.push(loco.build('train-loco', stage.scene, stage.flatShiny));
    for (let i = 0; i < 3; i++) {
        const wagon = new Geo({ vary: .04, seed: 62 + i });
        const body = ['#e8dcc4', '#3f8f86', '#e8dcc4'][i];
        wagon.box(0, 2.2, 0, 3.0, 2.6, 8.2, body, { top: '#9a6a4a', tx: .96 });
        wagon.box(0, 3.65, 0, 2.6, .35, 8.0, '#7a5038');
        for (const z of [-2.6, 0, 2.6]) for (const x of [-1.52, 1.52]) wagon.box(x, 2.6, z, .05, .9, 1.6, '#2b3550');
        wagon.box(0, 1.2, 0, 3.1, .3, 8.3, '#c9503a');
        wagon.box(0, .5, 0, 2.2, .7, 7.4, '#2a2a30');
        for (const x of [-.78, .78]) {
            wagon.box(x, 2.6, -4.13, 1.04, .98, .15, '#1b324c');
            wagon.box(x, 1.34, -4.22, .39, .33, .29, '#ffbe3a');
        }
        wagon.box(0, 3.99, 0, 1.88, .33, 3.49, TEAL, { tx: .76 });
        for (let j = -1; j <= 1; j++) wagon.box(0, 4.2, j, 1.45, .18, .4, '#151e31');
        cars.push(wagon.build('train-wagon', stage.scene, stage.flatShiny));
    }
    for (const car of cars) car.rotationQuaternion = new Quaternion();
    return cars;
}

export function createDesert(stage, { rail, level }) {
    const seed = level.def.seed;
    const mesas = level.props.filter(p => p.kind === 'mesa');
    const bridges = level.props.filter(p => p.kind === 'bridge');
    // Every other mesa puts a sandstone spire into the lane.
    const spires = mesas.filter((_, i) => i % 2 === 0).map((m, i) => ({ s: m.s + 14, x: i % 2 ? -10 : 9, r: 3.4, h: 34 }));
    const pump = pumpWheel(stage);
    const streamer = new ChunkStreamer(stage, {
        length: 60,
        build(k, s0, s1) {
            const geo = new Geo({ vary: .07, seed: seed + k });
            const random = chunkRandom(seed, k);
            const moving = [];
            for (const side of [-1, 1]) {
                terrainStrip(geo, rail, s0, s1, 6, s => profile(s, side), color, side);
                const r = chunkRandom(seed + 83 * side, k);
                const s = s0 + 30;
                const reserved = [...bridges, ...mesas].some(m => Math.abs(m.s - s) < 52);
                const district = (k + (side < 0 ? 4 : 0) + 99) % 9;
                if (!reserved && (district === 0 || district === 1)) {
                    const spot = { ...site(rail, s, side * 37), sx: side };
                    moving.push(waystation(geo, spot, pump, district + 1));
                } else if (!reserved && r() < .77) {
                    const spot = site(rail, s, side * (43 + r() * 8));
                    geo.at(spot, g => {
                        const h = 16 + r() ** 2 * 64;
                        butte(g, 9 + r() * 6, h, r);
                        if (r() > .38) g.at({ x: side * 7, z: -16 }, b => butte(b, 7, h * .61, r));
                    });
                }
                for (let i = 0; i < 6; i++) {
                    const s = s0 + random() * (s1 - s0);
                    const c = cliffBase(s, side);
                    const top = random() < .35;
                    const x = top ? c + 22 + random() * 20 : 23 + random() * 6;
                    const y = top ? cliffHeight(s, side) + 1.5 : dune(s, x * side);
                    const p = railPoint(rail, s, side * x, y);
                    const roll = random();
                    if (roll < .45) cactus(geo, p[0], p[1], p[2], 1.6 + random() * 1.6, random);
                    else if (roll < .6) deadTree(geo, p[0], p[1], p[2], 2.4 + random() * 1.6, random);
                    else boulder(geo, p[0], p[1] + .4, p[2], 1.2 + random() * 2.4, STRATA[Math.floor(random() * STRATA.length)]);
                }
                if (random() < .5) {
                    // Telegraph pole of the old line
                    const s = s0 + random() * (s1 - s0);
                    const p = railPoint(rail, s, side * 33, dune(s, side * 33));
                    geo.box(p[0], p[1] + 4, p[2], .35, 8, .35, WOOD);
                    geo.at({ x: p[0], y: p[1] + 7.4, z: p[2], yaw: rail.heading(s) }, g => g.box(0, 0, 0, 2.4, .25, .25, WOOD));
                }
            }
            track(geo, rail, s0, s1);
            foundations(geo, rail, level, s0, s1, STRATA[2], '#aa8774', '#ffc350');
            mesas.forEach((m, i) => {
                if (m.s < s0 || m.s >= s1) return;
                const r = chunkRandom(seed + 7, i);
                for (const side of [-1, 1]) {
                    const p = railPoint(rail, m.s + side * 6, side * (34 + r() * 6), 0);
                    mesa(geo, p, 9 + r() * 3, 48 + r() * 26, r);
                }
            });
            for (const spire of spires) if (spire.s >= s0 && spire.s < s1) hoodoo(geo, railPoint(rail, spire.s, spire.x, 0), spire.r, spire.h);
            for (const b of bridges) if (b.s >= s0 && b.s < s1) bridge(geo, rail, b);
            return [finish(geo, 'desert' + k, stage), ...moving];
        }
    });
    const train = buildTrain(stage);
    const haltAt = level.def.speed * (level.def.bossAt - 5) + 110;
    const position = new Vector3();

    return {
        streamer,
        bounds: level.def.bounds,
        floor: () => 1.6,
        groundY: () => 0,
        collide(s, x, y) {
            for (const b of bridges) {
                if (Math.abs(s - b.s) > 3.8) continue;
                if (y > b.y - 1.4 && y < b.y + 3.8) return { x: 0, y: y < b.y + 1.2 ? -1 : 1 };
                for (const leg of [-LEG_X, LEG_X]) if (Math.abs(x - leg) < 1.9 && y < b.y) return { x: Math.sign(x - leg) || 1, y: 0 };
            }
            for (const spire of spires) {
                if (Math.abs(s - spire.s) > spire.r + 1 || y > spire.h) continue;
                if ((s - spire.s) ** 2 + (x - spire.x) ** 2 < (spire.r + 1.1) ** 2) return { x: Math.sign(x - spire.x) || 1, y: 0 };
            }
            return null;
        },
        update(sCam) {
            streamer.update(sCam);
            for (const chunk of streamer.chunks.values()) {
                for (let i = 1; i < chunk.length; i++) chunk[i].rotation.z = stage.time * .94;
            }
            // The train rolls along with the squadron, a little ahead.
            // The train halts before the worm breaches; the squadron flies on over it.
            const front = Math.min(sCam + 120, haltAt);
            train.forEach((car, i) => {
                const s = front - i * 9;
                rail.toWorld(s, 0, .2, position);
                car.position.copyFrom(position);
                Quaternion.RotationYawPitchRollToRef(rail.heading(s), 0, 0, car.rotationQuaternion);
            });
        },
        dispose() {
            streamer.dispose();
            pump.dispose();
            for (const car of train) car.dispose();
        }
    };
}
