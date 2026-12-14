// Mission 3 · Orbitalwerft: an asteroid belt in deep space with a ringed gas giant, a moon, a nebula band,
// drifting rocks, station scaffolding and the three dock frames of the shipyard.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { ChunkStreamer, Geo, chunkRandom, finish, railPoint, shade } from './common.js';
import { fbm, mix, noise2, rng } from '../render/kit.js';
import { THEMES } from './themes.js';

// A touch more light on the hulls and a violet tint in the deep.
Object.assign(THEMES.orbit, {
    sky: { top: '#05061a', middle: '#0c1034', horizon: '#26205a', bottom: '#090b22' },
    sun: { dir: [.75, .5, -.45], color: '#cfe0ff', light: '#f2f5ff', intensity: 1.75, size: 1.6 },
    hemi: { sky: '#8f9ae0', ground: '#3a2f5a', intensity: .8 },
    fog: { color: '#171739', density: .0018 }
});

const ROCK = ['#6f6a70', '#7d7166', '#5a5560', '#8a7f76', '#655c58'];
const HULL = '#c9ced8', HULL_DARK = '#7e8796', STEEL = '#4a505e', HAZARD = '#f08a2c', DARK = '#22252e';
const DOCK_INNER = { x: 30, top: 25, bottom: -21 };

function rock(geo, x, y, z, size, color, random) {
    geo.at({ x, y, z, yaw: random() * 6, pitch: random() * 6 }, g => g.ico(0, 0, 0, size, color, {
        detail: 1, jitter: .24, sy: .75 + random() * .4,
        colorOf: dy => dy > size * .35 ? shade(color, 1.18) : dy < -size * .35 ? shade(color, .72) : color
    }));
}

/** Scaffolding: a lattice of girders, optionally with a solar wing. */
function girders(geo, x, y, z, length, random) {
    const yaw = random() * Math.PI, roll = (random() - .5) * .8;
    geo.at({ x, y, z, yaw, roll }, g => {
        for (const [gy, gz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) g.box(0, gy, gz, length, .5, .5, HULL_DARK);
        for (let k = -length / 2; k <= length / 2; k += 5) {
            g.box(k, 0, -1.6, .4, 3.2, .4, STEEL);
            g.box(k, 0, 1.6, .4, 3.2, .4, STEEL);
            g.box(k, 1.6, 0, .4, .4, 3.2, STEEL);
        }
        if (random() < .5) {
            g.box(length / 2 + 6, 0, 0, 12, .2, 7, '#2f4d9a', { top: '#3d64c4', bottom: '#1d2b55' });
            g.box(-length / 2 - 6, 0, 0, 12, .2, 7, '#2f4d9a', { top: '#3d64c4', bottom: '#1d2b55' });
        }
        if (random() < .4) g.box((random() - .5) * length, 3.4, 0, 4, 3, 7, ['#d9553f', '#3f7fd9', '#e7b23c'][Math.floor(random() * 3)]);
    });
}

/** A station module: drum with docking ring and solar panels. */
function module(geo, x, y, z, random) {
    geo.at({ x, y, z, pitch: Math.PI / 2, roll: random() * .6 }, g => {
        g.cylinder(0, 0, 0, 6, 22, 8, HULL, { top: HULL_DARK });
        g.cylinder(0, 12, 0, 3.4, 3, 8, STEEL);
        g.cylinder(0, -8, 0, 7.5, 2, 8, HAZARD);
        for (const side of [-1, 1]) {
            g.box(side * 9, 2, 0, 6, .3, .3, STEEL);
            g.box(side * 18, 2, 0, 14, 8, .2, '#2f4d9a', { front: '#3d64c4', back: '#1d2b55' });
        }
    });
}

// Rotating habitation rings. All stations instance one rigid, detailed wheel.
// The docked core and its array of solar sails remain fixed to the shipyard.
function habitat(stage) {
    const wheel = new Geo({ vary: .035 });
    const panel = '#7b8ab1', inset = '#1d2341';
    for (let i = 0; i < 16; i++) wheel.at({ roll: i * Math.PI / 8 }, g => {
        g.box(0, 29, 0, 10.1, 7.6, 9.4, i % 4 === 0 ? HAZARD : HULL, { tx: 1.28, top: panel });
        g.box(0, 29, -4.81, 9.92, 3.64, .48, inset, { tx: 1.12 });
        g.box(0, 29.5, -5.14, 8.53, 1.14, .21, '#abffff');
        g.box(0, 26.4, -4.79, 7, .61, .38, panel);
        if (i % 4 === 0) {
            g.box(0, 15, 0, 4.8, 24, 5, STEEL, { tx: 1.64, tz: 1.48 });
            g.box(0, 15, -3.1, 2.6, 20, .8, HULL, { tx: 1.64 });
            g.box(0, 34, 0, 6, 3.5, 6, panel);
        }
    });
    wheel.at({ pitch: Math.PI / 2 }, g => {
        g.cylinder(0, 0, 0, 9.3, 10, 12, HULL, { radiusTop: 7 });
        for (const [i, color] of [panel, HAZARD, inset].entries()) g.cylinder(0, -6.4 - i * 1.6, 0, 8 - i * 1.5, 2.1, 12, color);
        g.cylinder(0, -10.6, 0, 3.38, 1.4, 10, '#63eaff');
    });
    const mesh = wheel.build('habitat-wheel', stage.scene, stage.flat);
    mesh.setEnabled(false);
    return mesh;
}

function station(geo, glow, rail, s, side, habitatMesh) {
    const pos = railPoint(rail, s, side * 85, 6);
    const spot = { x: pos[0], y: pos[1], z: pos[2], yaw: rail.heading(s) + side * .56 };
    const wheel = habitatMesh.createInstance('orbital-habitat');
    wheel.position.set(...pos);
    wheel.rotation.y = spot.yaw;
    wheel.metadata = { spin: side * .14 };
    geo.at(spot, g => {
        g.at({ pitch: Math.PI / 2 }, core => {
            core.cylinder(0, 22, 0, 7, 42, 10, STEEL, { radiusTop: 6 });
            core.cylinder(0, 42, 0, 10, 18, 8, HULL);
            for (const z of [35, 46]) core.cylinder(0, z, 0, 10.5, 3, 8, HAZARD);
            core.cylinder(0, 53, 0, 7.46, 8, 8, STEEL, { radiusTop: 4 });
        });
        for (const sign of [-1, 1]) {
            g.box(0, sign * 36, 41, 2.61, 58, 4.6, HULL_DARK);
            for (const x of [-14, 14]) {
                g.box(x, sign * 46, 41, 24, 36, 2, '#1b2552');
                for (let j = 0; j < 5; j++) {
                    g.box(x, sign * (32 + j * 7), 39.9, 22.4, 6.4, .45, j % 2 ? '#4e67c0' : '#2a4d96');
                }
                g.box(x, sign * 46, 39.46, .74, 36, .51, HULL_DARK);
            }
        }
        // Three freight drums hung from the end of the pier.
        g.box(side * 28, 0, 39, 48, 3.4, 4.4, STEEL);
        for (const x of [22, 36, 50]) {
            g.box(side * x, 0, 39, 11, 16, 23, HULL_DARK, { tx: .81, back: HULL });
            g.box(side * x, 0, 30, 11.6, 16.7, 3.7, HAZARD, { tx: .81 });
            g.box(side * x, 0, 27, 8, 12, 1.2, DARK);
        }
    });
    glow.at(spot, g => {
        for (const x of [22, 36, 50]) g.box(side * x, 1, 26, 6.2, 1.35, 1.1, '#81edff');
        for (const sign of [-1, 1]) g.box(0, sign * 66, 41, 2.2, 2, 2.2, '#ff863d');
    });
    return wheel;
}

/** The dock frames of the shipyard: an octagonal ring around the lane, with a beam to dodge. */
function dockFrame(geo, glow, rail, prop, index) {
    const s0 = prop.s - 5, s1 = prop.s + 5;
    const cy = (DOCK_INNER.top + DOCK_INNER.bottom) / 2;
    const hx = DOCK_INNER.x, hy = (DOCK_INNER.top - DOCK_INNER.bottom) / 2;
    const octagon = scale => {
        const c = .42;
        return [[-hx, -hy * c], [-hx * c, -hy], [hx * c, -hy], [hx, -hy * c], [hx, hy * c], [hx * c, hy], [-hx * c, hy], [-hx, hy * c]]
            .map(([x, y]) => [x * scale, cy + y * scale]);
    };
    const inner = octagon(1), outer = octagon(1.32);
    const center = railPoint(rail, prop.s, 0, cy);
    for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        const p = (s, q) => railPoint(rail, s, q[0], q[1]);
        const color = i % 2 ? HULL : HULL_DARK;
        // front, back, inner, outer faces; the inner face must look into the opening
        geo.quad(p(s0, inner[i]), p(s0, inner[j]), p(s0, outer[j]), p(s0, outer[i]), color, center);
        geo.quad(p(s1, inner[i]), p(s1, inner[j]), p(s1, outer[j]), p(s1, outer[i]), shade(color, .85), center);
        geo.quad(p(s0, outer[i]), p(s0, outer[j]), p(s1, outer[j]), p(s1, outer[i]), STEEL, center);
        const away = railPoint(rail, prop.s, outer[i][0] * 3 + outer[j][0] * 3, cy + (outer[i][1] + outer[j][1] - 2 * cy) * 3);
        geo.quad(p(s0, inner[i]), p(s0, inner[j]), p(s1, inner[j]), p(s1, inner[i]), i % 2 ? HAZARD : DARK, away);
        // lights on the front rim
        const m = [(inner[i][0] + inner[j][0]) / 2, (inner[i][1] + inner[j][1]) / 2];
        const lp = railPoint(rail, s0 - .2, m[0] * 1.08, cy + (m[1] - cy) * 1.08);
        const dx = inner[j][0] - inner[i][0], dy = inner[j][1] - inner[i][1];
        const span = Math.hypot(dx, dy);
        const frame = { x: lp[0], y: lp[1], z: lp[2], yaw: rail.heading(s0), roll: Math.atan2(dy, dx) };
        geo.at(frame, g => {
            g.box(0, -1.42, 0, span, 5.61, 2.43, STEEL);
            g.box(0, -1.3, -1.1, span * .68, 3, 1.6, DARK);
            for (const sign of [-1, 1]) {
                g.box(sign * span * .43, -1.5, -1, 3.74, 7.21, 3.6, HULL_DARK, { tx: .69 });
                g.box(sign * span * .43, -1.5, -2.95, 1.38, 5.91, .55, HAZARD);
                for (let q = 0; q < 3; q++) {
                    g.box(sign * (span * .2 - q * 1.1), -3.48, -1.24, .69, .76, .35, HULL, { shiftX: .45 });
                }
            }
        });
        glow.at(frame, g => {
            g.box(0, -.62, -1.92, span * .57, .81, .3, '#6ce8ff');
            for (const sign of [-1, 1]) g.box(sign * span * .43, .25, -3.24, .84, 1.61, .24, '#ffe4a3');
        });
    }
    // Pylons that hold the frame
    for (const side of [-1, 1]) {
        const a = railPoint(rail, prop.s, side * hx * 1.6, cy);
        geo.box(a[0], a[1], a[2], hx * .9, 3, 3, STEEL);
    }
    // Beams to dodge (inside the lane, collisions in collide())
    for (const beam of DOCK_BEAMS[index % 3]) {
        const a = railPoint(rail, prop.s, beam.x, beam.y);
        geo.box(a[0], a[1], a[2], beam.w, beam.h, 4, HULL_DARK, { top: HULL, front: HAZARD });
        const l = railPoint(rail, prop.s - 2.2, beam.x, beam.y);
        glow.box(l[0], l[1], l[2], Math.max(.6, beam.w * .8), Math.max(.6, beam.h * .8), .2, '#ff5a3a');
    }
}

// Beams across the opening of each dock frame (rail x/y centre, width/height).
const DOCK_BEAMS = [
    [{ x: 0, y: 2, w: 2 * DOCK_INNER.x, h: 3.2 }],
    [{ x: 0, y: 2, w: 4, h: DOCK_INNER.top - DOCK_INNER.bottom }],
    [{ x: -11, y: 2, w: 4, h: DOCK_INNER.top - DOCK_INNER.bottom }, { x: 11, y: 2, w: 4, h: DOCK_INNER.top - DOCK_INNER.bottom }]
];

// A curved, faceted star field. The interstellar clouds use colours baked to
// a distant mesh once on entry, so the sky has no full-screen noise shader.
function starField(stage) {
    const field = new Geo({ vary: 0 });
    const random = rng(21);
    const point = (angle, elevation, radius) => {
        const d = radius / Math.hypot(1, elevation);
        return [Math.sin(angle) * d, elevation * d, Math.cos(angle) * d];
    };
    function sample(a, b) {
        const ridge = b - .28 * Math.sin(2.8 * a - .7) - .24;
        const dust = fbm(a * 4.8 + 2, b * 4.3, 83, 4);
        const cloud = Math.max(0, 1 - 2.45 * Math.abs(ridge + dust * .44 - .22));
        const nebula = mix('#1453a8', '#b449a3', noise2(a * 3, b * 3, 63));
        const dark = mix('#03061a', '#151337', .65 + Math.sin(b * 5) * .32);
        return mix(dark, nebula, cloud * cloud * dust * .82);
    }
    function vertex(a, b) {
        const x = a / 31 + (random() - .5) * .014, y = b / 27 + (random() - .5) * .013;
        return { pos: point(x, y, 2990), color: sample(x, y) };
    }
    function face(a, b, c) {
        const mid = mix(mix(a.color, b.color, .5), c.color, .333);
        field.tri(a.pos, c.pos, b.pos, mid);
        const points = [a, c, b];
        for (let j = 0; j < 3; j++) {
            const p = points[j];
            const tint = mix(p.color, mid, .33);
            const offset = field.colors.length - 12 + j * 4;
            for (let i = 0; i < 3; i++) field.colors[offset + i] = tint[i];
        }
    }
    let prev;
    for (let a = -44; a <= 44; a++) {
        const row = [];
        for (let b = -26; b <= 27; b++) {
            const j = row.length;
            row.push(vertex(a, b));
            if (prev && j) {
                face(prev[j - 1], prev[j], row[j]);
                face(prev[j - 1], row[j], row[j - 1]);
            }
        }
        prev = row;
    }
    for (let i = 0; i < 2660; i++) {
        const a = random() * 3 - 1.5;
        const [x, y, z] = point(a, random() * 1.68 - .84, 2790);
        const size = 2.45 + random() ** 3 * 3.9;
        const tint = random() < .72 ? '#95bffb' : '#ffe5df';
        const glyph = (w, h) => {
            const dx = Math.cos(a) * w, dz = -Math.sin(a) * w;
            field.quad([x + dx, y, z + dz], [x, y + h, z], [x - dx, y, z - dz],
                [x, y - h, z], tint);
        };
        glyph(size, size);
        if (i % 41 === 0) { glyph(3.1, 19); glyph(13, 3.1); }
    }
    return field.build('orbital-nebula', stage.scene, stage.unlit);
}

// The gas giant has a bright sunlit limb and an indigo night side. Surface
// normals remain faceted, while the thin atmosphere follows the globe.
function atmosphere(stage) {
    const material = new ShaderMaterial('orbital-atmosphere', stage.scene, {
        vertexSource: `
            precision highp float;
            attribute vec3 position, normal;
            attribute vec4 color;
            uniform mat4 worldViewProjection, world;
            varying vec3 vPaint, vNormal, vRadial, vPosition;
            void main() {
                vNormal = mat3(world) * normal;
                vRadial = mat3(world) * position;
                vPaint = color.rgb;
                vPosition = (world * vec4(position, 1.)).xyz;
                gl_Position = worldViewProjection * vec4(position, 1.);
            }`,
        fragmentSource: `
            precision highp float;
            uniform vec3 eye;
            varying vec3 vPaint, vNormal, vRadial, vPosition;
            void main() {
                vec3 ray = normalize(eye - vPosition);
                vec3 n = normalize(vRadial);
                vec3 sun = normalize(vec3(.77,.83,.31));
                float light = smoothstep(-.13, .82, dot(sun, mix(n, normalize(vNormal), .43)));
                float edge = 1. - clamp(dot(ray, n), 0., 1.);
                vec3 col = mix(vec3(.025,.038,.16) + vPaint * .18, vPaint, light);
                col += pow(edge, 2.9) * mix(vec3(.13,.21,.53), vec3(.71,1.,1.29), light);
                ${stage.pipeline ? 'col *= col;' : ''}
                gl_FragColor = vec4(col, 1.);
            }`
    }, { attributes: ['position', 'normal', 'color'], uniforms: ['worldViewProjection', 'world', 'eye'] });
    material.setVector3('eye', stage.camera.position);
    return material;
}

function buildBackdrop(stage) {
    const node = new TransformNode('orbit-sky', stage.scene);
    const meshes = [];
    // Ringed gas giant, lit by the sun so it shows a terminator.
    const planet = new Geo({ vary: .05, seed: 3 });
    const R = 501, lat = 33, lon = 50;
    const bands = ['#406cc5', '#4b8fd4', '#91d8fa', '#5db7ec', '#476acf', '#3c4598', '#395abe', '#3f6ad4'];
    const point = (i, j) => {
        const theta = i / lat * Math.PI, phi = j / lon * Math.PI * 2;
        return [Math.sin(theta) * Math.cos(phi) * R, Math.cos(theta) * R, Math.sin(theta) * Math.sin(phi) * R];
    };
    for (let i = 0; i < lat; i++)
        for (let j = 0; j < lon; j++) {
            const band = Math.floor(i + noise2(j * .4, i * .7, 9) * 1.6) % bands.length;
            const color = bands[band];
            const a = point(i, j), b = point(i, j + 1), c = point(i + 1, j + 1), d = point(i + 1, j);
            if (i > 0) planet.tri(a, b, c, color, [0, 0, 0]);
            if (i < lat - 1) planet.tri(a, c, d, shade(color, .97), [0, 0, 0]);
        }
    const air = atmosphere(stage);
    const planetMesh = planet.build('planet', stage.scene, air);
    planetMesh.position.set(-1050, -320, 1375);
    planetMesh.rotation.set(.33, .1, .12);
    // Ring: two-sided bands, unlit with baked shading.
    const ring = new Geo({ vary: .03, seed: 4 });
    const ringColors = ['#9686d4', '#7465aa', '#453877', '#fff1ca', '#e5c4ad', '#6359a9', '#b69fdb'];
    for (let band = 0; band < ringColors.length; band++) {
        const r0 = R * (1.25 + band * .087), r1 = r0 + R * (band === 3 || band === 5 ? .031 : .083);
        for (let k = 0; k < 48; k++) {
            const a0 = k / 48 * Math.PI * 2, a1 = (k + 1) / 48 * Math.PI * 2;
            const q = [[Math.cos(a0) * r0, 0, Math.sin(a0) * r0], [Math.cos(a1) * r0, 0, Math.sin(a1) * r0], [Math.cos(a1) * r1, 0, Math.sin(a1) * r1], [Math.cos(a0) * r1, 0, Math.sin(a0) * r1]];
            ring.quad(q[0], q[1], q[2], q[3], ringColors[band], [0, -10, 0]);
            ring.quad(q[0], q[1], q[2], q[3], shade(ringColors[band], .7), [0, 10, 0]);
        }
    }
    const ringMesh = ring.build('planet-ring', stage.scene, stage.unlit);
    ringMesh.parent = planetMesh;
    // Moon
    const moon = new Geo({ vary: .08, seed: 6 });
    moon.ico(0, 0, 0, 89, '#7d7a8c', { detail: 2, jitter: .06, colorOf: dy => dy > 25 ? '#928fa2' : dy < -25 ? '#5e5b6c' : '#7d7a8c' });
    const moonMesh = moon.build('moon', stage.scene, air);
    moonMesh.position.set(820, 230, 1550);
    const nebulaMesh = starField(stage);
    // Keep the entire sky disc behind the last active chunk and within the sky dome.
    node.scaling.setAll(.629);
    for (const mesh of [planetMesh, moonMesh, nebulaMesh]) {
        mesh.parent = node;
        mesh.applyFog = false;
        meshes.push(mesh);
    }
    ringMesh.applyFog = false;
    meshes.push(ringMesh);
    return { node, meshes, planet: planetMesh, air };
}

export function createOrbit(stage, { rail, level }) {
    const seed = level.def?.seed ?? 303;
    const docks = (level.props ?? []).filter(p => p.kind === 'dock').map((p, index) => ({ ...p, index }));
    const yardFrom = docks.length ? docks[0].s - 600 : Infinity, yardTo = docks.length ? docks[docks.length - 1].s + 500 : -Infinity;
    const backdrop = buildBackdrop(stage);
    const spinners = new Set();
    const habitatMesh = habitat(stage);
    const streamer = new ChunkStreamer(stage, {
        length: 60, ahead: 980, behind: 90,
        build(k, s0, s1) {
            const random = chunkRandom(seed, k);
            const lit = new Geo({ vary: .08, seed: seed + k });
            const glow = new Geo({ vary: 0 });
            const dust = new Geo({ vary: 0 });
            const yard = s1 > yardFrom && s0 < yardTo;
            // Rocks around the lane (decor only, outside the bounds)
            const count = yard ? 2 : 5;
            for (let i = 0; i < count; i++) {
                const side = random() < .5 ? -1 : 1;
                const x = side * (48 + random() * 120), y = -55 + random() * 115;
                const size = 1.8 + random() * random() * 10;
                const p = railPoint(rail, s0 + random() * (s1 - s0), x, y);
                rock(lit, p[0], p[1], p[2], size, ROCK[Math.floor(random() * ROCK.length)], random);
            }
            // Space dust streaking past (tiny and unlit)
            for (let i = 0; i < 26; i++) {
                const p = railPoint(rail, s0 + random() * (s1 - s0), (random() - .5) * 110, (random() - .5) * 80);
                const c = random() < .2 ? '#ffd9b0' : '#9fb3e8';
                dust.box(p[0], p[1], p[2], .14, .14, .14 + random() * .5, c);
            }
            // Lane beacons every chunk
            if (k % 2 === 0) for (const [x, y] of [[-27, -17], [27, -17], [-27, 21], [27, 21]]) {
                const p = railPoint(rail, s0, x, y);
                glow.box(p[0], p[1], p[2], .8, .8, .8, (k / 2) % 2 ? '#5fd8ff' : '#ff8a3d');
                lit.box(p[0], p[1] - .9, p[2], .3, 1.2, .3, STEEL);
            }
            // Scaffolding and debris, more of it in the shipyard
            if (random() < (yard ? .7 : .23)) {
                const side = random() < .5 ? -1 : 1;
                const p = railPoint(rail, s0 + random() * 60, side * (67 + random() * 75), -20 + random() * 50);
                girders(lit, p[0], p[1], p[2], 18 + random() * 30, random);
            }
            if (yard && random() < .7) {
                const side = random() < .5 ? -1 : 1;
                const p = railPoint(rail, s0 + 30, side * (75 + random() * 50), -10 + random() * 40);
                module(lit, p[0], p[1], p[2], random);
            }
            for (const dock of docks) if (dock.s >= s0 && dock.s < s1) dockFrame(lit, glow, rail, dock, dock.index);
            const post = k % 9 === 2 || (yard && k % 9 === 6);
            const hub = post ? station(lit, glow, rail, s0 + 29, yard && k % 9 === 6 ? -1 : 1, habitatMesh) : null;
            const meshes = [hub, finish(lit, 'orbit' + k, stage), finish(glow, 'orbit-glow' + k, stage, stage.unlit), finish(dust, 'orbit-dust' + k, stage, stage.unlit)];
            // One big tumbling asteroid far out
            if (random() < .6) {
                const big = new Geo({ vary: .1, seed: k });
                const color = ROCK[Math.floor(random() * ROCK.length)];
                rock(big, 0, 0, 0, 14 + random() * 18, color, random);
                const mesh = finish(big, 'orbit-big' + k, stage);
                const side = random() < .5 ? -1 : 1;
                const p = railPoint(rail, s0 + random() * 60, side * (110 + random() * 120), -40 + random() * 100);
                mesh.position.set(p[0], p[1], p[2]);
                mesh.metadata = { spin: (random() - .5) * .3, tilt: (random() - .5) * .2 };
                spinners.add(mesh);
                meshes.push(mesh);
            }
            return meshes;
        }
    });

    return {
        streamer,
        bounds: level.def?.bounds ?? [22, -14, 18],
        floor: () => (level.def?.bounds ?? [22, -14, 18])[1],
        collide(s, x, y) {
            for (const dock of docks) {
                if (Math.abs(s - dock.s) > 6.5) continue;
                for (const beam of DOCK_BEAMS[dock.index % 3]) {
                    const dx = x - beam.x, dy = y - beam.y;
                    if (Math.abs(dx) < beam.w / 2 + 1 && Math.abs(dy) < beam.h / 2 + 1) {
                        // Push out along the shorter way
                        const ox = beam.w / 2 + 1 - Math.abs(dx), oy = beam.h / 2 + 1 - Math.abs(dy);
                        return ox < oy ? { x: Math.sign(dx) || 1, y: 0 } : { x: 0, y: Math.sign(dy) || 1 };
                    }
                }
            }
            return null;
        },
        update(sCam) {
            streamer.update(sCam);
            backdrop.node.position.copyFrom(stage.camera.position);
            backdrop.planet.rotation.y = stage.time * .005 + .1;
            const dt = Math.min(.05, stage.engine.getDeltaTime() / 1000);
            for (const chunk of streamer.chunks.values()) {
                const hub = chunk[0];
                if (hub?.sourceMesh === habitatMesh) hub.rotation.z = stage.time * hub.metadata.spin;
            }
            for (const mesh of spinners) {
                if (mesh.isDisposed()) { spinners.delete(mesh); continue; }
                mesh.rotation.y += mesh.metadata.spin * dt;
                mesh.rotation.x += mesh.metadata.tilt * dt;
            }
        },
        dispose() {
            streamer.dispose();
            for (const mesh of backdrop.meshes) mesh.dispose();
            habitatMesh.dispose();
            backdrop.air.dispose();
            backdrop.node.dispose();
        }
    };
}
