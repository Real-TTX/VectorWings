// Pelagos · sail through the storm belt, between the wind farms and collector islands.
import { ChunkStreamer, Geo, chunkRandom, finish, mix } from './common.js';
import { foundations, site, skyArc } from './environment.js';

const STEEL = '#223456', WHITE = '#dae7f0', GOLD = '#ffae2f', POWER = '#74feff';
const TAU = 2 * Math.PI;

// Distant lightning under the cloud shelf. Only the narrow bolt brightens, never
// the whole view. The angle in the arc shader keeps it fixed against the horizon.
const LIGHTNING = `
precision highp float;
varying vec3 vDir;
uniform float time;
float bolt(float x, float y, float t) {
    float a = x + sin(43.*y+t)*.015 + sin(134.*y-t)*.007 + sin(491.*y)*.003;
    return exp(-abs(a)*410.) + .19*exp(-abs(a)*45.);
}
void main() {
    float f = time / 5.7;
    float id = floor(f);
    float t = fract(f);
    float x = atan(vDir.x, vDir.z) - .55*sin(11.*id+.69);
    float y = vDir.y/length(vDir.xz);
    float ray = bolt(x, y, id) + .43*bolt(x+.58*(y-.18), y, id+2.) * (1.-smoothstep(.15,.17,y));
    float glow = exp(-12.*length(vec2(x,y-.2))) * .4;
    float pulse = smoothstep(.014,.019,t) * (1.-smoothstep(.019,.065,t)) + .7*smoothstep(.072,.081,t)*(1.-smoothstep(.081,.16,t));
    float fade = smoothstep(.042,.083,y) * (1.-smoothstep(.22,.37,y));
    gl_FragColor = vec4(vec3(.71,.81,1.) * (glow + ray*fade), pulse);
}`;

function stormFront(stage, seed) {
    const g = new Geo({ seed, vary: .06 }), random = chunkRandom(seed, 1009);
    for (let i = 0; i < 36; i++) {
        const yaw = i * TAU / 36, height = 201 + 42 * Math.sin(yaw * 4) + random() * 40;
        g.at({ yaw }, b => {
            for (let j = 0; j < 5; j++) {
                const r = 63 + random() * 54;
                b.ico((j - 2) * 55, height + random() * 34, 660 + 150 * random(), r, STEEL, {
                    jitter: .16, sy: .5 + random() * .28,
                    colorAt: (_, y, z) => y < -.54 ? '#4e4f78' : y > .48 ? '#8891b3' : z < -.34 ? '#626887' : '#747c9e'
                });
            }
        });
    }
    const bank = g.build('storm-front', stage.scene, stage.unlit);
    bank.parent = stage.backdrop;
    bank.applyFog = false;
    return bank;
}

function palm(g, x, y, z, size, random) {
    g.at({ x, y, z, s: size, yaw: random() * TAU }, t => {
        t.box(0, 2.4, 0, .66, 6, .58, '#86522b', { shiftX: .86, tx: .66 });
        t.box(.86, 7.3, 0, .42, 3.8, .48, '#ab723d', { shiftX: -.36 });
        // Each leaf is folded along the midrib.
        for (let i = 0; i < 7; i++) t.at({ x: .5, y: 9.2, yaw: i * TAU / 7 }, b => {
            const tip = [0, -2.3 + random() * 3, 5 + random()];
            const root = [0, 0, 0], middle = [0, 1.2, 2.8], under = [0, -5, 1];
            for (const sign of [-1, 1]) {
                const edge = [sign, .35, 2.5];
                b.tri(root, middle, edge, '#47973c', under);
                b.tri(tip, edge, middle, sign > 0 ? '#69b539' : '#2c8438', under);
                b.tri(root, middle, edge, '#15583a', [0, 5, 1]);
                b.tri(tip, edge, middle, '#226536', [0, 5, 1]);
            }
        });
    });
}

function island(g, origin, r, h, random, near) {
    g.at(origin, b => {
        // Irregular concentric shore, beach, jungle and steep, green-crowned karst.
        const rings = [], n = near ? 13 : 9;
        for (let i = 0; i < n; i++) {
            const a = i * TAU / n, d = r * (.81 + .18 * random());
            const point = (radius, y, dx = 0) => [Math.cos(a) * d * radius + dx, y, Math.sin(a) * d * radius];
            const relief = .68 + .46 * random();
            rings.push([point(1.13, -3), point(1, .84), point(.83, 2.3), point(.62 + random() * .09, h * relief * .21 + 2),
                point(.48, h * relief * .85, r * .08), point(.34, h * relief, r * .1)]);
        }
        const mid = [0, -3, 0];
        for (let i = 0; i < n; i++) {
            const a = rings[i], b1 = rings[(i + 1) % n];
            const colors = ['#e5bf7c', '#fed689', '#72a83f', mix('#344259', '#205d53', random()), '#216145'];
            for (let j = 0; j < colors.length; j++) b.quad(a[j], b1[j], b1[j + 1], a[j + 1], colors[j], mid);
            b.tri(a[5], b1[5], [r * .12, h * 1.15, 0], '#568c34', mid);
            if (!near || i < 4 || i > 9) continue;
            b.ico(...a[3], 3.2 + random() * 2.7, '#215d3c', {
                jitter: .16, sy: .85, colorOf: y => y > .48 ? '#689e33' : '#21673d'
            });
            const p = a[2];
            if (random() > .33) palm(b, ...p, .74 + random() * .75, random);
            b.ico(p[0], 2.4, p[2], 3.4, '#478638', { jitter: .2, sy: .74 });
            b.ico(p[0] * 1.2, -.4, p[2] * 1.2, random() * 3 + 1, '#5e6272', { jitter: .2 });
        }
    });
}

function rotorMesh(stage) {
    const g = new Geo({ vary: .025 });
    for (let i = 0; i < 3; i++) g.at({ roll: i * TAU / 3 }, b => {
        b.box(0, 3, 0, .9, 5.9, .92, WHITE, { tx: 2.3, tz: .59, shiftX: -.46 });
        b.box(-.46, 10.1, 0, 2.07, 8.5, .54, WHITE, { tx: .49, shiftX: 1.04 });
        b.box(.58, 15.18, 0, 1.01, 1.67, .54, '#f35431', { tx: .72, shiftX: .23 });
        b.box(.81, 16.9, 0, .73, 1.8, .54, WHITE, { tx: .47, shiftX: .27 });
    });
    g.loft([{ z: -2.7, w: 1.25, h: 1.25 }, { z: -.9, w: 3.8, h: 3.8 }, { z: .89, w: 3.8, h: 3.8 }], 8, GOLD);
    const mesh = g.build('wind-rotor', stage.scene, stage.flat);
    mesh.isVisible = false;
    return mesh;
}

function turbine(g, origin, rotor, speed, spin) {
    g.at(origin, b => {
        b.cylinder(0, 1, 0, 5.4, 7, 8, STEEL, { radiusTop: 4, top: GOLD });
        b.cylinder(0, 5, 0, 3.3, 1.1, 8, GOLD);
        b.cylinder(0, 18, 0, 2.25, 26, 8, WHITE, { radiusTop: 1 });
        b.cylinder(0, 9.1, 0, 2.3, 1.23, 8, '#f35431');
        b.box(0, 31, .57, 4, 3.6, 8, WHITE, { tx: .74, tz: .88 });
        b.box(0, 31.6, 3.6, 4.1, 1.2, 1.3, STEEL);
    });
    const instance = rotor.createInstance('blades');
    const offset = 4 * origin.s;
    instance.position.set(origin.x - offset * Math.sin(origin.yaw), 31 * origin.s, origin.z - offset * Math.cos(origin.yaw));
    instance.rotation.y = origin.yaw;
    instance.scaling.setAll(origin.s);
    instance.metadata = { speed, spin };
    return instance;
}

function collector(stage, origin) {
    const g = new Geo(), lights = new Geo();
    g.cylinder(0, 0, 0, 9, 5, 8, STEEL, { radiusTop: 15 });
    g.cylinder(0, 2.65, 0, 15.2, .91, 8, GOLD, { top: WHITE });
    g.cylinder(0, 4, 0, 11, 2.1, 8, STEEL);
    lights.cylinder(0, 5.3, 0, 8.8, .73, 8, POWER);
    for (let j = 0; j < 8; j++) {
        const a = { yaw: j * TAU / 8 };
        g.at(a, b => {
            b.box(0, 8, 8, 2.6, 12, 3.3, WHITE, { shiftZ: -3, tx: .55 });
            b.box(0, 14.5, 5, 1.6, 1.1, 2.9, GOLD);
            b.cylinder(0, -2, 8, 2.3, 3, 6, STEEL, { radiusTop: 2 });
        });
        lights.at(a, b => {
            b.box(0, 1.47, 13.19, 7.2, .45, .45, POWER);
            b.cylinder(0, -4.5, 8, .6, 2, 6, POWER, { radiusTop: 1.7 });
        });
    }
    lights.ico(0, 12, 0, 4.7, POWER, { detail: 1, sy: 1.36 });
    const hull = g.build('collector', stage.scene, stage.flat);
    hull.position.set(origin.x, origin.y, origin.z);
    hull.metadata = { baseY: origin.y, phase: origin.z };
    const glow = lights.build('collector-core', stage.scene, stage.unlit);
    glow.parent = hull;
    return hull;
}

export function createTempest(stage, { rail, level }) {
    const seed = level.def.seed;
    const storm = skyArc(stage, 'lightning', LIGHTNING);
    const bank = stormFront(stage, seed);
    const rotor = rotorMesh(stage);
    const turbines = [];
    for (const p of level.props) if (p.kind === 'windfarm') {
        for (let j = -2; j <= 2; j++) turbines.push({ s: p.s + j * 69, x: (49 + (j % 2 ? 19 : 0)) * p.x });
    }
    const collectors = level.props.filter(p => p.kind === 'platform');
    const streamer = new ChunkStreamer(stage, {
        length: 84,
        build(k, s0, s1) {
            const random = chunkRandom(seed, k), g = new Geo({ vary: .08, seed: seed + k });
            const moving = [];
            for (const side of [-1, 1]) {
                const s = s0 + 14 + random() * 56;
                const nearby = p => side * p.x > 0 && Math.abs(p.s - s) < 70;
                if (random() < .7 && !collectors.some(nearby) && !turbines.some(nearby)) {
                    const radius = 23 + random() * 26;
                    const spot = site(rail, s, side * (26 + radius * 1.15));
                    spot.sx = side;
                    island(g, spot, radius, 10 + Math.pow(random(), 2) * 55, random, true);
                }
                if (random() < .84) {
                    const spot = site(rail, s, (174 + random() * 119) * side);
                    spot.sx = side;
                    island(g, spot, 55 + random() * 60, 33 + random() * 105, random, false);
                }
            }
            for (const p of turbines) if (p.s >= s0 && p.s < s1) {
                const spot = site(rail, p.s, p.x);
                spot.s = .82 + random() * .42;
                spot.yaw += Math.sign(p.x) * .28;
                moving.push(turbine(g, spot, rotor, .66 + random() * .67, random() * TAU));
            }
            for (const p of collectors) if (p.s >= s0 && p.s < s1) {
                moving.push(collector(stage, site(rail, p.s, p.x * 47, 14 + random() * 6)));
            }
            foundations(g, rail, level, s0, s1, '#504f61', WHITE, GOLD);
            return [finish(g, 'archipelago'+k, stage), ...moving];
        }
    });
    return {
        streamer, bounds: level.def.bounds, floor: () => 1.6, groundY: () => 0,
        update(sCam) {
            streamer.update(sCam);
            storm.update();
            bank.rotation.y = stage.time * .014;
            for (const chunk of streamer.chunks.values()) for (const mesh of chunk) {
                const m = mesh.metadata;
                if (m?.speed) mesh.rotation.z = m.spin + stage.time * m.speed;
                if (m?.baseY) mesh.position.y = m.baseY + Math.sin(m.phase + stage.time * 1.52) * 1.25;
            }
        },
        dispose() { streamer.dispose(); storm.dispose(); rotor.dispose(); bank.dispose(); }
    };
}
