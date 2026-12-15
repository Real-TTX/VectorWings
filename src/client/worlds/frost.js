// Nivalis · midnight passage through the calving front and polar research outposts.
import { ChunkStreamer, Geo, chunkRandom, finish, mix, railPoint, terrainStrip } from './common.js';
import { fbm, noise2 } from '../render/kit.js';
import { foundations, site, skyArc } from './environment.js';

const AURORA = `
precision highp float;
varying vec3 vDir;
uniform float time;
vec3 curtain(float a, float h, float t) {
    float x = a + .04 * sin(t + a*10.);
    float base = .24 + .08 * sin(4.*x + t) + .032 * sin(13.*x - t);
    float y = h - base;
    float fold = sin(89.*x + 3.*sin(18.*x+t)) * .12 + .76 + .1 * sin(131.*x - 3.*t);
    vec3 tint = mix(vec3(.02,.85,.58), vec3(.46,.13,.8), smoothstep(.01,.19,y));
    return tint * fold * smoothstep(-.02,.022,y) * (1.-smoothstep(.012,.29,y));
}
void main() {
    float a = atan(vDir.x, vDir.z);
    float h = vDir.y / length(vDir.xz);
    vec3 ribbons = curtain(a, h, time*.37) + .38 * curtain(a+2.6, h-.084, -time*.21);
    gl_FragColor = vec4(ribbons, .83);
}`;

const SNOW = '#e6f8ff', ICE = '#79cfe4', NAVY = '#1c3455', METAL = '#97b9d1', ORANGE = '#f46728';

// A wave-cut opening through a blue pressure ridge. The lower edge follows the
// outside of the flight corridor. Hanging ice stops well above the flight ceiling.
function iceBridge(g, origin, random) {
    g.at(origin, b => {
        const sill = [[-32,-4],[-28,17],[-27,28],[-17,37],[-5,40],[11,39],[24,32],[28,23],[31,-4]];
        const crown = [[-62,-5],[-56,26],[-47,52],[-31,62],[-9,55],[16,57],[34,65],[53,46],[60,-5]];
        const profile = sill.map(([x, y], i) => {
            const u = crown[i][0], v = crown[i][1] + random() * 9;
            if (i > 0 && i < sill.length-1) y += random() * 6;
            const z = 9 + random() * 5;
            return [[x,y,-z],[x + (u-x)*.24,y + (v-y)*.24,-z-4],[x + (u-x)*.37,y + (v-y)*.37,-z-3],
                [u,v-4,-z+1],[u,v,-z-1],
                [u,v+2,9],[x,y+3,12],[x,y,4]];
        });
        const colors = ['#52dcec', '#337bbe', '#689fd6', SNOW, SNOW, '#5e90cb', '#204983', '#365ca9'];
        for (let i = 1; i < profile.length; i++) {
            const a = profile[i-1], c = profile[i], mid = [(a[0][0]+c[4][0])/2,(a[0][1]+c[4][1])/2,0];
            for (let j = 0; j < a.length; j++) {
                const k = (j+1) % a.length;
                b.quad(a[j], c[j], c[k], a[k], colors[j], mid);
            }
            if (i < 3 || i > 6) continue;
            for (let j = 0; j < 5; j++) {
                const u = (j+.25+random()*.5)/5, h = 1.6 + random() * 5.4;
                const x = a[0][0]*(1-u) + c[0][0]*u, y = a[0][1]*(1-u) + c[0][1]*u;
                b.cylinder(x, y-h/2+1, -8, .03, h+2, 5, j%2 ? '#aefbff' : '#71b4dd', { radiusTop: 1.49 });
            }
        }
    });
}

// The orange airlocks lead to the archive's galleries cut into the glacier.
function gallery(g, lights, origin, dome) {
    g.at(origin, b => lights.at(origin, l => {
        b.box(14, 1, 0, 29, 4.7, 42, NAVY, { top: SNOW });
        b.box(16, 11, 0, 29, 16, 35, '#243963', { tz: .71, top: SNOW });
        b.box(1.48, 10, 0, 1.18, 12, 21, METAL);
        b.box(.74, 10, 0, .56, 10, 19, NAVY);
        l.box(.42, 11, 0, .18, 2, 18, '#ffd88a');
        for (let z = -8; z <= 8; z += 4) b.box(.29, 10, z, .65, 12, .53, NAVY);
        for (const sign of [-1,1]) {
            b.box(1.6, 11, sign*14, 5, 20, 6, ORANGE, { shiftZ: -sign*4, top: SNOW });
            b.box(-1.3, 5, sign*14, 2, 6, 6, NAVY, { top: METAL });
            l.box(-.98, 13, sign*13.8, .36, 10, .71, '#5effff', { shiftZ: -sign*2 });
        }
        b.box(9, 20, 0, 20, 2, 28, METAL, { top: SNOW });
        // A projecting observation deck breaks up the end wall seen on approach.
        b.box(9, 8, -16, 10, 13, 6, '#526b93', { top: SNOW });
        b.box(9, 12, -16.8, 12, 4, 6, NAVY, { tx: .88 });
        b.box(9, 14, -16.8, 12, .65, 6.5, METAL, { top: SNOW });
        for (let i = 0; i < 4; i++) l.box(5.25+i*2.5, 12, -19.86, 2, 1.84, .23, '#ffca68');
        for (const x of [5,13]) b.box(x, 6, -19, 1, 8, 1.6, ORANGE, { shiftZ: -.75 });
        if (dome) {
            b.cylinder(7, 22, 0, 6, 3, 10, ORANGE);
            l.cylinder(7, 23, 0, 6.1, .52, 10, '#7ce5ff');
            b.ico(7, 23, 0, 5.85, SNOW, { detail: 1 });
        } else {
            b.box(3, 23, -8, 3, 5, 4, ORANGE, { top: SNOW });
            b.box(3, 30, -8, .32, 11, .38, NAVY);
            l.ico(3, 35, -8, .85, '#ff793a');
        }
    }));
}

// The ice splits into broad shelves and tall, fractured seracs. Both ends of every
// strip evaluate the same continuous profile, including cutbacks at the outposts.
function shelf(s, side, posts) {
    const n = (length, i) => noise2(s / length, side * 4 + i * 20, 91);
    const open = Math.sin(s / 137 + side * 1.15) * .5 + .5;
    let bay = 0;
    for (const p of posts) {
        if (p.x * side > 0) bay = Math.max(bay, 1 - Math.min(1, Math.max(0, Math.abs(s - p.s) - 46) / 75));
    }
    const edge = 25 + open * 13 + n(12, 0) * 5 + bay * 29;
    const h = 6 + (open * 8 + (1 - open) * 49 + 21 * n(32, 1)) * (1 - bay * .72);
    return [
        [edge - 2, -3], [edge, 1.2 + n(13, 3)], [edge + 4, 2.8 + n(31, 4)],
        [edge + 8 + n(9, 5) * 4, h * .32], [edge + 7 + n(9, 5) * 4, h * .32 + 1.1],
        [edge + 6 + n(9, 5) * 6, h * .74], [edge + 4 + n(11, 6) * 9, h],
        [edge + 9 + n(10, 7) * 7, h + 2], [edge + 23, h * .83 + 3],
        [edge + 32, h * .72], [edge + 48, h * .92 + n(37, 8) * 24],
        [edge + 92, 12 + fbm(s / 74, side, 56) * 112], [edge + 170, -10]
    ].map(([x, y]) => [x * side, y]);
}

function iceColor(y, flat, s, i) {
    if (i === 0) return '#32649b';
    if (i === 1 || i === 6 || i === 7 || (flat > .81 && y > 9)) return SNOW;
    if (i === 3) return '#38a8dd';
    if (i > 8) return flat > .59 ? '#b7dbee' : '#658fc7';
    return mix('#254096', '#81fff6', .077 * i + noise2(s / 18, i, 45) * .57);
}

// Parabolic dish, tripod feed, red/white lattice mast and warning lights.
function relay(g, lights, height) {
    g.cylinder(0, 3, 0, 4.8, 7, 8, NAVY, { radiusTop: 3.3, top: METAL });
    const steps = 6, dy = height / steps;
    for (let j = 0; j < steps; j++) {
        const y = 6 + dy * (j + .5), col = j % 2 ? SNOW : ORANGE;
        for (const side of [-1, 1]) {
            g.box(side * 1.8, y, 0, .56, dy, 2.2, col);
            g.box(-side * 1.7, y, -1.12, .43, dy, .34, METAL, { shiftX: side * 3.4 });
        }
        g.box(0, y + dy * .5, 0, 4.8, .36, 3, NAVY);
    }
    const crown = height + 6;
    g.box(0, crown + 3, 0, .54, 6, .54, METAL);
    lights.ico(0, crown + 6.2, 0, .89, '#ff764c');
    g.at({ y: crown - 6, z: -2, pitch: .42, yaw: -.45 }, m => {
        m.loft([{ z: -2, w: 12, h: 12 }, { z: -.4, w: 5, h: 5 }, { z: 1.5, w: 2, h: 2 }], 12, '#a7c3d6', { caps: false });
        m.loft([{ z: -2.05, w: 11.8, h: 11.8 }, { z: -.61, w: 5, h: 5 }], 12, SNOW);
        for (let i = 0; i < 3; i++) m.at({ roll: i * 2 * Math.PI / 3 }, r =>
            r.box(0, 2.5, -6.5, .2, 5, .27, NAVY, { shiftZ: 4.5 }));
        m.ico(0, 0, -6.5, .74, ORANGE);
    });
}

function outpost(g, lights, station) {
    g.cylinder(0, -.5, 0, 17, 7, 8, '#387bbb', { radiusTop: 14, top: SNOW });
    g.cylinder(0, 3.4, 0, 12, 1.1, 8, NAVY, { top: METAL });
    if (!station) return relay(g, lights, 42);
    // Warm habitat windows beneath the faceted radar dome.
    g.cylinder(0, 7.5, 0, 10.1, 7.4, 12, ORANGE, { radiusTop: 9.5 });
    g.cylinder(0, 10.5, 0, 10.4, 1.7, 12, NAVY);
    g.cylinder(0, 12.2, 0, 11, 1.7, 12, METAL, { radiusTop: 9, top: SNOW });
    for (let j = 0; j < 12; j++) lights.at({ yaw: j * Math.PI / 6 }, l =>
        l.box(0, 10.5, -10.1, 4.2, .88, .15, '#ffdc89'));
    g.ico(0, 14, 0, 7.8, SNOW, { detail: 1, colorAt: (_, y) => y < 0 ? NAVY : SNOW });
    for (const side of [-1, 1]) {
        const z = 18 * side;
        g.box(0, 4, z, 10, 11, 14, ORANGE, { tx: .84, tz: .91, top: SNOW });
        g.box(0, 6, z, 9.6, 2, 14, NAVY);
        g.box(0, 10, z, 10, 1.2, 15, SNOW);
        g.box(0, 4.5, 11 * side, 5, 5, 9, METAL);
        lights.box(0, 6, z, 9.75, .9, 11.5, '#ffc66b');
        lights.box(0, 6, z, 6.4, .9, 14.2, '#ffc66b');
        for (const x of [-4, 4]) g.box(x, 1.6, z, .8, 7, 14.6, NAVY);
    }
    const tower = { x: 8, z: 12, s: .82 };
    g.at(tower, a => lights.at(tower, b => relay(a, b, 36)));
}

// Archive vaults on the two banks share an elevated, enclosed transfer tube.
function archive(g, lights, origin) {
    g.at(origin, b => lights.at(origin, l => {
        b.box(0, 40, 0, 96, 7, 7, NAVY, { top: METAL });
        b.box(0, 44, 0, 96, 1.5, 9, ORANGE, { top: SNOW });
        l.box(0, 41, -3.58, 95, 1.56, .26, '#ffc868');
        for (let x = -32; x <= 32; x += 8) {
            b.box(x, 40, -3.9, 1.6, 8, .83, METAL, { shiftX: x < 0 ? 3 : -3 });
        }
        for (const side of [-1, 1]) {
            const x = side * 48, top = side > 0 ? 61 : 75;
            b.cylinder(x, 9, 0, 18, 22, 10, NAVY, { radiusTop: 13.6 });
            b.cylinder(x, (top + 20) / 2, 0, 12, top - 20, 10, METAL);
            for (let y = 22; y < top - 3; y += 7) {
                b.cylinder(x, y, 0, 13, 4, 10, NAVY, { top: SNOW });
                l.cylinder(x, y, 0, 13.1, 1.1, 10, '#60eaff');
            }
            for (const dx of [-9, 9]) b.box(x + dx, top * .5, -8, 3.8, top, 5, ORANGE, { tx: .59 });
            b.cylinder(x, top, 0, 14, 3, 10, METAL, { top: SNOW, radiusTop: 9.5 });
            b.ico(x, top + .5, 0, 8, SNOW, { detail: 1 });
        }
    }));
}

export function createFrost(stage, { rail, level }) {
    const seed = level.def.seed;
    const aurora = skyArc(stage, 'polar-aurora', AURORA);
    const posts = level.props.filter(p => p.kind === 'station' || p.kind === 'relay');
    const vault = posts.filter(p => p.kind === 'station').at(-1);
    const bays = vault ? [...posts, { s: vault.s + 44, x: -vault.x }] : posts;
    const streamer = new ChunkStreamer(stage, {
        length: 72,
        build(k, s0, s1) {
            const random = chunkRandom(seed, k);
            const g = new Geo({ seed: seed + k, vary: .085 }), lights = new Geo();
            const mid = s0 + 36;
            const passage = k % 7 === 6 && !bays.some(p => Math.abs(p.s-mid) < 70);
            if (passage) iceBridge(g, site(rail, mid, 0), chunkRandom(seed + 3, k));
            for (const side of [-1, 1]) {
                terrainStrip(g, rail, s0, s1, 6, s => shelf(s, side, bays), iceColor, side);
                const lock = !passage && k % 4 === (side < 0 ? 1 : 3)
                    && !bays.some(p => side*p.x > 0 && Math.abs(mid-p.s) < 86);
                if (lock) gallery(g, lights, { ...site(rail, mid, side*27), sx: side }, k%3 === 1);
                // Cracked drift ice is low enough to skim, even at minimum altitude.
                for (let i = 0; i < 5 + noise2(k / 3, side, seed) * 9; i++) {
                    const s = s0 + 72 * random(), r = 1 + random() * 4;
                    const x = (7 + random() * 20) * side;
                    const p = railPoint(rail, s, x, 0);
                    if (level.grounds.some(o => Math.abs(o.s - s) < 8 && Math.abs(o.x - x) < 8)) continue;
                    g.at({ x: p[0], z: p[2], yaw: random() * 3, sx: .4 + random() * .76 }, b => {
                        b.cylinder(0, 0, 0, r, .42 + r * .19, 5 + i % 3, ICE, { radiusTop: r * .9, top: SNOW });
                    });
                }
                for (let j = 0; j < (passage || lock ? 0 : 3); j++) {
                    const s = s0 + 72 * random();
                    if (bays.some(p => side * p.x > 0 && Math.abs(p.s - s) < 76)) continue;
                    const origin = site(rail, s, (31 + random() * 7) * side);
                    g.at(origin, b => {
                        const h = 7 + random() * 20;
                        b.at({ pitch: -Math.PI / 2 }, m => m.loft([
                            { z: -2, w: 14, h: 14 },
                            { z: h * .71, w: 8, h: 11, x: -side * 3, y: 1.8 },
                            { z: h, w: 3, h: 4, x: -side * 4, y: random() * 5 }
                        ], 5, SNOW, { colors: (i, face) => i ? '#9addf7' : ['#6bd7ec', '#58a4d6', '#63bbd5'][face % 3] }));
                        b.ico(-side * 4, .5, -5, 4, ICE, { jitter: .16, sy: .76, colorOf: y => y > .3 ? SNOW : ICE });
                    });
                }
            }
            for (const post of posts) if (post.s >= s0 && post.s < s1) {
                const origin = site(rail, post.s, post.x * 42);
                origin.sx = post.x;
                g.at(origin, a => lights.at(origin, b => outpost(a, b, post.kind === 'station')));
                if (post === vault) archive(g, lights, site(rail, post.s + 44, 0));
            }
            foundations(g, rail, level, s0, s1, ICE, SNOW, ORANGE);
            return [finish(g, 'glacier'+k, stage), finish(lights, 'post-lights'+k, stage, stage.unlit)];
        }
    });
    return {
        streamer, bounds: level.def.bounds, floor: () => 1.6, groundY: () => 0,
        update(sCam) { streamer.update(sCam); aurora.update(); },
        dispose() { streamer.dispose(); aurora.dispose(); }
    };
}
