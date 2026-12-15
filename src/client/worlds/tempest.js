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
                b.ico((j - 2) * 54, height + random() * 29, 660 + 150 * random(), r, STEEL, {
                    jitter: .12, sy: .36 + random() * .31, sx: 1.49,
                    colorAt: (x, y, z) => y < -.54 ? '#524979' : y > .48 ? '#929ab9'
                        : x < -.37 && z < -.35 ? '#ae8ea2' : z < -.34 ? '#656c94' : '#747c9e'
                });
                if (j === 0) b.ico(-48, height-39, 658, 109, '#464368', {
                    sx: 1.68, sy: .21, sz: .8, colorAt: (_,y) => y < -.2 ? '#584d79' : '#615881'
                });
            }
        });
    }
    const bank = g.build('storm-front', stage.scene, stage.unlit);
    bank.parent = stage.backdrop;
    bank.applyFog = false;
    return bank;
}

// Skiffs use a dark keel and a bright two-tone sail. The triangle is visible
// from both the approach and the reverse angle during the boss entrance.
function skiff(stage) {
    const b = new Geo(), color = '#ffa027';
    b.box(0, .08, 0, 7.3, 2.5, 2.3, STEEL, { tx: 1.4, tz: 1.26, top: WHITE });
    b.box(0, 1, 0, 10.1, .41, 2.9, color);
    b.box(0, 7, 0, .32, 13, .33, '#503837');
    for (const z of [-1,1]) {
        const face = [0, 0, z];
        b.tri([-3.67,4,0],[0,4,0],[0,12.9,0], WHITE, face);
        b.tri([4,3.8,0],[.39,3,0],[.39,11,0], color, face);
        b.quad([-4.48,2,0],[0,2,0],[0,4,0],[-3.67,4,0], color, face);
    }
    const mesh = b.build('moored-skiff', stage.scene, stage.flat);
    mesh.isVisible = false;
    return mesh;
}

// Gulls ride the updraft at the headlands. A small flock banks as one
// instance and stays outside the play lane, above the boats and palm trees.
function seabirds(stage) {
    const b = new Geo();
    for (const [x,y,z,roll] of [[0,0,0,.2],[5,1.3,-4,-.14],[-4,2,-7,.32],[7,-.64,-11,-.23]]) {
        b.at({ x,y,z,roll }, bird => {
            bird.ico(0,0,0,.34,WHITE,{ sx:.72, sy:.64, sz:2.1 });
            bird.mirror(wing => {
                for (const side of [-1,1]) {
                    const inside = [0,side,0];
                    wing.quad([0,0,.26],[0,0,-.3],[1.23,.51,-.39],[1.12,.51,.19],WHITE,inside);
                    wing.tri([1.23,.51,-.39],[1.12,.51,.19],[2.25,.18,-.61],'#697d9a',inside);
                }
            });
        });
    }
    const mesh = b.build('gull-flock',stage.scene,stage.flat);
    mesh.isVisible = false;
    return mesh;
}

// Pelagos fishing villages lean out over the surf. The huts share piles
// with the jetty and are built in one batch with the island's terrain.
function port(g, origin, color) {
    g.at(origin, b => {
        b.box(7, 2.6, 0, 16, .95, 29, '#895041', { top: '#c27544' });
        for (const z of [-14,-8,0,8,14]) b.box(-.5, 1, z, .92, 6, 1, '#4b3b44', { top: WHITE });
        for (let j = 0; j < 3; j++) {
            const x = 4+j%2*4, z = (j-1)*9, height = j%2 ? 8 : 5;
            const tile = j % 2 ? '#159299' : color;
            b.box(x, 3+height/2, z, 7, height, 7.7, '#ffd392', { front: WHITE });
            b.box(x, 4, z, 7.1, 2.1, 7.8, tile);
            b.box(x, height+4.4, z, 9.3, 3.86, 8.53, tile, { tx: .07, top: '#efb582' });
            b.box(x-3.57, height+1, z, .28, 1.53, 5, STEEL);
            b.box(x, height+1, z-3.91, 4.7, 1.53, .25, '#643c42');
            b.box(x, height+1, z-4.1, 3.78, .92, .23, '#ffbe5a');
        }
    });
}

function lighthouse(g, origin, stage) {
    g.at(origin, b => {
        b.ico(0, -2, 0, 14, '#3a515c', { sy: .62, jitter: .13, colorOf: y => y > 4 ? '#53844a' : '#355762' });
        b.cylinder(0, 5.2, 0, 7.8, 4.1, 9, STEEL, { radiusTop: 6.7, top: GOLD });
        for (let i = 0; i < 5; i++) {
            b.cylinder(0, 10+i*5.5, 0, 5.3-i*.41, 5.5, 9, i%2 ? '#e34829' : WHITE,
                { radiusTop: 4.89-i*.41, capBottom: false, capTop: false });
        }
        b.cylinder(0, 35, 0, 4.2, 1.3, 10, STEEL, { radiusTop: 5.63 });
        b.cylinder(0, 38.3, 0, 2.42, 5.6, 10, '#d58a45');
        for (let j = 0; j < 6; j++) {
            const a = j * TAU / 6;
            b.box(3.2*Math.sin(a), 38.3, 3.2*Math.cos(a), .38, 6, .38, STEEL);
        }
        b.cylinder(0, 42, 0, 4.7, 2.5, 10, '#ed5128', { radiusTop: 1.46 });
        b.box(0, 45, 0, .45, 4.6, .45, STEEL);
        b.tri([0,47,0],[5,46,.3],[0,45,0], GOLD, [0,0,1]);
        b.box(-4, 9, -4, 5, 5, 6, '#eee8d4');
        b.box(-4, 12, -4, 6.3, 2.6, 7, '#ed5128', { tx: .03 });
        b.box(-4, 9, -7, 1.64, 3.7, .4, STEEL);
    });
    const lens = new Geo();
    for (const z of [-2.4,2.4]) lens.ico(0, 0, z, 2.24, '#fff5a8', { sz: .35 });
    const lamp = lens.build('beacon', stage.scene, stage.unlit);
    lamp.position.set(origin.x, 38.3, origin.z);
    lamp.metadata = { beacon: true };
    return lamp;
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
            rings.push([point(1.19, -1.4), point(1.12, -.11), point(1.07, .16), point(1, .84), point(.83, 2.3),
                point(.62 + random() * .09, h * relief * .21 + 2), point(.53, h * relief * .67, r * .04),
                point(.49, h * relief * .69, r * .04), point(.46, h * relief * .9, r * .08), point(.34, h * relief, r * .1)]);
        }
        const mid = [0, -3, 0];
        for (let i = 0; i < n; i++) {
            const a = rings[i], b1 = rings[(i + 1) % n];
            const cliff = mix('#4a5368', '#245b58', random());
            const colors = ['#25bbbe','#94f9eb','#dfc083','#fed689','#72a83f',cliff,'#4d9839',cliff,'#23734b'];
            for (let j = 0; j < colors.length; j++) b.quad(a[j], b1[j], b1[j + 1], a[j + 1], colors[j], mid);
            b.tri(a[9], b1[9], [r * .12, h * 1.15, 0], '#568c34', mid);
            if (!near || i < 4 || i > 9) continue;
            b.ico(...a[5], 3.2 + random() * 2.7, '#215d3c', {
                jitter: .16, sy: .85, colorOf: y => y > .48 ? '#689e33' : '#21673d'
            });
            const p = a[4];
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
    const boat = skiff(stage);
    const birds = seabirds(stage);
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
                const harbour = k%5 === (side < 0 ? 1 : 3);
                const tower = k%10 === (side < 0 ? 9 : 5);
                const free = !collectors.some(nearby) && !turbines.some(nearby);
                if (free && tower) {
                    moving.push(lighthouse(g, { ...site(rail, s, side*42), sx: side }, stage));
                    const flock = birds.createInstance('gliding-gulls');
                    flock.metadata = { flight: site(rail, s-37, side*44, 26) };
                    moving.push(flock);
                } else if (free && (harbour || random() < .7)) {
                    const radius = 23 + random() * 23;
                    const spot = site(rail, s, side * (26 + radius * 1.15));
                    spot.sx = side;
                    island(g, spot, radius, 10 + Math.pow(random(), 2) * 55, random, true);
                    if (harbour) {
                        port(g, { ...site(rail, s-3, side*26), sx: side }, k%2 ? '#e65237' : '#d4434e');
                        const skiff = boat.createInstance('fishing-boat');
                        rail.toWorld(s-24, side*28, 0, skiff.position);
                        skiff.rotation.y = spot.yaw + side*.82;
                        skiff.metadata = { moored: true, phase: s };
                        moving.push(skiff);
                    }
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
                if (m?.flight) {
                    const f = m.flight, a = stage.time*.63 + f.z;
                    mesh.position.set(f.x + 10*Math.cos(a), f.y + 2.1*Math.sin(a*2), f.z + 13*Math.sin(a));
                    mesh.rotation.set(.1*Math.cos(a*2), -a, .37+.23*Math.sin(a));
                }
                if (m?.beacon) mesh.rotation.y = stage.time * 1.86;
                if (m?.moored) {
                    mesh.position.y = .34 * Math.sin(stage.time * 1.96 + m.phase);
                    mesh.rotation.z = .088 * Math.cos(stage.time * 1.59 + m.phase);
                }
                if (m?.speed) mesh.rotation.z = m.spin + stage.time * m.speed;
                if (m?.baseY) mesh.position.y = m.baseY + Math.sin(m.phase + stage.time * 1.52) * 1.25;
            }
        },
        dispose() { streamer.dispose(); storm.dispose(); rotor.dispose(); boat.dispose(); birds.dispose(); bank.dispose(); }
    };
}
