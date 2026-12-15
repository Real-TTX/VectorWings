// Vesper · rivers of obsidian, erupting vents and the signal citadel.
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { ChunkStreamer, Geo, chunkRandom, finish, mix, terrainStrip } from './common.js';
import { fbm, noise2 } from '../render/kit.js';
import { foundations, site } from './environment.js';

const BASALT = '#272137', STONE = '#482e44', STEEL = '#231e37', ARMOR = '#604052';
const EMBER = '#ff6221', FIRE = '#ffbb35', SIGNAL = '#ff3550';

// Three bands of molten ore run down stepped spillways between the flutes
// of the cliff. The colour attribute carries the cross-stream and fall distances.
function spillMaterial(stage) {
    const material = new ShaderMaterial('lava-falls', stage.scene, {
        vertexSource: `
            precision highp float;
            attribute vec3 position;
            attribute vec4 color;
            uniform mat4 worldViewProjection;
            varying vec3 vStream;
            varying float depth;
            void main() {
                vStream = color.rgb;
                gl_Position = worldViewProjection * vec4(position,1.);
                depth = gl_Position.w;
            }`,
        fragmentSource: `
            precision highp float;
            uniform float time;
            uniform vec3 haze;
            uniform float density;
            varying vec3 vStream;
            varying float depth;
            void main() {
                float t = time*2.9 + vStream.z * 36.;
                float x = vStream.x;
                float y = vStream.y * 13. - t;
                float flow = sin(y + 7.*x) + .47*sin(y*2.3 - 13.*x);
                float w = x + sin(y*1.1 + x*9.) * .021;
                float lava = clamp(.58 + flow*.17 + .13*cos(24.*w - .32*y), 0., 1.);
                float core = smoothstep(.02,.23,min(w,1.-w));
                vec3 col = mix(vec3(.66,.035,.01),vec3(1.,.28,.013),core);
                col += vec3(.3,.57,.17) * step(.37,lava) * lava * core;
                float d = depth*density;
                gl_FragColor = vec4(mix(haze,col,exp(-d*d)),1.);
            }`
    }, { attributes: ['position','color'], uniforms: ['worldViewProjection','time','haze','density'] });
    material.setColor3('haze', stage.scene.fogColor);
    material.setFloat('density', stage.scene.fogDensity);
    return material;
}

function falls(g, streams, particles, origin, random) {
    g.at(origin, b => streams.at(origin, river => {
        const height = 33 + random()*29;
        const wall = [[23,.09,15],[29,2.1,10],[34,13,9],[39,13.3,8],[42,height-2,7],[49,height,8],[68,height+4,10]];
        for (const sign of [-1,1]) {
            for (let i = 0; i < 6; i++) {
                const h = (i === 0 ? 8 : i < 3 ? 17 : height-4) * (.9+random()*.32);
                const x = 28+i*6;
                b.cylinder(x,h/2-2,sign*(14+random()*5),7.3,h+4,6,i%2 ? '#763647' : STONE,{top:'#af4940'});
                b.cylinder(x,h/2-3,sign*(9+random()*2),5,h+2,6,'#a13e32',{top:'#db612d'});
            }
        }
        // A burnt-red bed shows through the gaps between the luminous ribbons.
        for (let j = 0; j < wall.length-1; j++) {
            const [x,y,w] = wall[j], [u,v,r] = wall[j+1];
            b.quad([x+1,y-.28,-w-2],[x+1,y-.28,w+2],[u+1,v-.28,r+2],[u+1,v-.28,-r-2],'#bb361c',[x+15,y-6,0]);
        }
        // Orient the quads here to keep the UVs in vertex order on both banks.
        for (const [left,right] of [[-.94,-.68],[-.59,.48],[.55,.93]]) {
            const phase = random();
            const a = origin.sx > 0 ? right : left, c = origin.sx > 0 ? left : right;
            for (let j = 0; j < wall.length-1; j++) {
                const [x,y,w] = wall[j], [u,v,r] = wall[j+1];
                const start = river.colors.length;
                river.quad([x,y,w*a],[x,y,w*c],[u,v,r*c],[u,v,r*a],[0,0,phase]);
                const low = 1 - j/(wall.length-1), high = 1 - (j+1)/(wall.length-1);
                const uv = [[0,low],[1,low],[1,high],[0,low],[1,high],[0,high]];
                for (let k = 0; k < uv.length; k++) {
                    river.colors[start+k*4] = uv[k][0];
                    river.colors[start+k*4+1] = uv[k][1];
                }
            }
        }
        particles.at(origin, s => sparks(s, { x: 28, y: .2 }, 8, 63, random));
    }));
}

// Smelters on either bank carry an elevated transfer gantry. It is well
// above the route even for the heaviest ships.
function foundry(g, lights, particles, origin, random) {
    g.at(origin, b => lights.at(origin, l => {
        for (const side of [-1,1]) {
            const bank = { sx: side };
            b.at(bank, a => l.at(bank, glow => {
                a.box(42, 18, 0, 29, 42, 34, STEEL, { tx: .77, tz: .77 });
                a.box(41, 40, 0, 24, 6, 33, ARMOR, { tx: 1.21, tz: 1.19 });
                a.box(42, 48, 0, 28, 12, 32, '#3f2a40', { tx: .84, tz: .79 });
                for (let j = 0; j < 3; j++) {
                    const z = (j-1)*11;
                    a.box(30, 18, z, 7, 37, 5, ARMOR, { shiftX: 4, tz: .72 });
                    glow.box(26.65, 17, z, .45, 28, 1, EMBER, { shiftX: 3 });
                }
                for (let j = 0; j < 5; j++) {
                    const x = 34+j*3.5;
                    glow.box(x, 41, -18.3, 2, 1, 1.2, FIRE);
                    a.box(x, 21, -16.7, 3.2, 25, 4, '#36213c', { shiftZ: 2 });
                    glow.box(x, 21, -18.45, 1.7, 12+j*2, 2.4, j%2 ? EMBER : '#ff4120', { shiftZ: 1.6 });
                }
                for (const z of [-6,7]) {
                    const h = (z > 0 ? 36 : 17) + random()*16;
                    a.cylinder(42, 54+h/2, z, 6.4, h, 8, '#382032', { radiusTop: 4.1 });
                    a.cylinder(42, 52+h, z, 5.3, 6, 8, ARMOR);
                    glow.cylinder(42, 51+h, z, 5.4, 1.54, 8, EMBER);
                    glow.cylinder(42, 55+h, z, 3.5, .2, 8, FIRE);
                    if (z > 0) {
                        particles.at(origin, m => sparks(m, { x: 42*side, y: 55+h, z }, 3, 41, random));
                        for (let i = 0; i < 6; i++) {
                            a.ico(42+side*i*i*.7, 59+h+i*5, z, 5+i*1.9, STONE, {
                                jitter: .26, sy: .86, colorOf: dy => dy < 0 && i < 2 ? '#ac4036' : '#613347'
                            });
                        }
                    }
                }
                a.box(32, 34, 0, 5, 23, 9, ARMOR, { shiftX: -16 });
                glow.box(32, 34, -4.6, 1.1, 23, .42, EMBER, { shiftX: -16 });
                for (const y of [5,32]) a.box(41, y, -16.9, 21, 1.5, 5.9, ARMOR, { tx: 1.14 });
            }));
        }
        b.box(0, 43, 0, 68, 6, 7, STEEL);
        b.box(0, 48, 0, 71, 3.8, 9, ARMOR);
        l.box(0, 42, -3.64, 69, 1.27, .61, '#ff7827');
        for (let x = -24; x <= 24; x += 6) b.box(x, 44, -4.54, 2.1, 9.5, 1.6, '#9d4c47', { shiftX: x < 0 ? 4 : -4 });
        b.box(0, 38, 0, 18, 6, 11, '#542638', { tx: 1.32 });
        l.box(0, 37, -5.56, 14, .87, .6, FIRE);
    }));
}

// A single camera-relative plane. World coordinates anchor the cooled plates and
// let the brighter veins flow between them as the camera travels down the valley.
function magma(stage) {
    const material = new ShaderMaterial('magma', stage.scene, {
        vertexSource: `
            precision highp float;
            attribute vec3 position;
            uniform mat4 world;
            uniform mat4 worldViewProjection;
            varying vec3 vWorld;
            void main() {
                vWorld = (world * vec4(position,1.)).xyz;
                gl_Position = worldViewProjection * vec4(position,1.);
            }`,
        fragmentSource: `
            precision highp float;
            uniform vec3 eye;
            uniform vec3 haze;
            uniform float density;
            uniform float time;
            varying vec3 vWorld;
            float hash(vec2 p) {
                vec3 r = fract(vec3(p.xyx) * vec3(.1031,.103,.0973));
                r += dot(r,r.yzx+33.33);
                return fract((r.x+r.y)*r.z);
            }
            // Interpolate on triangles so the molten surface shares the facets of the rock.
            float ridges(vec2 uv) {
                vec2 p = floor(uv), f = fract(uv);
                vec2 corner = f.x > f.y ? vec2(1.,0.) : vec2(0.,1.);
                return (1.-max(f.x,f.y))*hash(p) + abs(f.x-f.y)*hash(p+corner) + min(f.x,f.y)*hash(p+1.);
            }
            void main() {
                float d = distance(vWorld, eye);
                vec2 p = vec2(vWorld.x*.18, (vWorld.z+time*1.6)*.116);
                p.x += .63*sin(p.y*.59+time*.34);
                float band = ridges(p*.41);
                float detail = ridges(p * 4.9 - time*.25);
                float crack = abs(ridges(p) + .21*ridges(p*2.7 + time*.18) + band*.33 + .09*detail - .795);
                float hot = 1.-smoothstep(.008,.139,crack);
                vec3 crust = mix(vec3(.015,.006,.02),vec3(.39,.027,.039),band * detail);
                vec3 lava = mix(vec3(.88,.082,.009),vec3(1.,.72,.085),hot*hot);
                vec3 col = mix(crust, lava, smoothstep(.05,.98, hot + band*.26 + .1*detail));
                col = mix(col,vec3(.9,.19,.04),.29*smoothstep(64.,250.,d));
                gl_FragColor = vec4(mix(haze,col,exp(-d*d*density*density)),1.);
            }`
    }, { attributes: ['position'], uniforms: ['world', 'worldViewProjection', 'time', 'eye', 'haze', 'density'] });
    material.setColor3('haze', stage.scene.fogColor);
    material.setFloat('density', stage.scene.fogDensity);
    const g = new Geo();
    g.quad([-870,0,-870],[870,0,-870],[870,0,870],[-870,0,870], FIRE, [0,-1,0]);
    const mesh = g.build('molten-river', stage.scene, material);
    mesh.parent = stage.backdrop;
    return {
        update() {
            material.setFloat('time', stage.time);
            material.setVector3('eye', stage.camera.position);
        },
        dispose() { mesh.dispose(); material.dispose(); }
    };
}

// One particle draw per visible chunk. Store phase, lift and wind in vertex colours
// so there are no per-spark transforms or allocations in the render loop.
function sparkMaterial(stage) {
    const m = new ShaderMaterial('firebrands', stage.scene, {
        vertexSource: `
            precision highp float;
            attribute vec3 position;
            attribute vec4 color;
            uniform mat4 worldViewProjection;
            uniform float time;
            varying float heat;
            void main() {
                float u = fract(time*(.28+color.r*.25)+color.r);
                vec3 p = position;
                p.y += u * (1.-.72*u) * color.g * 79.;
                p.x += sin(u*5.+color.b*12.)*1.65 + u*2.;
                p.z -= u * 5.;
                heat = min(1.,1.7*(1.-u)) * smoothstep(0.,.1,u);
                gl_Position = worldViewProjection * vec4(p,1.);
            }`,
        fragmentSource: `
            precision highp float;
            varying float heat;
            void main() { gl_FragColor = vec4(1.,.32+.6*heat,.09,heat); }`
    }, { attributes: ['position','color'], uniforms: ['worldViewProjection','time'], needAlphaBlending: true });
    m.backFaceCulling = false;
    m.disableDepthWrite = true;
    m.alphaMode = 1;
    return m;
}

function sparks(g, origin, r, count, random) {
    g.at(origin, b => {
        for (let j = 0; j < count; j++) {
            const x = (random() * 2 - 1) * r, z = (random() * 2 - 1) * r;
            const size = (.09 + random() * .23) * (origin.y > 20 ? 2.45 : 1);
            b.tri([x,0,z],[x + size,0,z],[x + size * 1.8,size * 3.2,z], [random(),.4 + random() * .6,random()]);
        }
    });
}

function bank(s, side, inCity) {
    const width = 25 + 18 * noise2(s / 66, side, 55) + inCity * 34;
    const h = 15 + Math.pow(fbm(s / 95, side, 74), 2) * 112;
    const fall = noise2(s / 14, side, 35);
    return [
        [width, -3], [width + 3, 1 + fall], [width + 11, 3 + fall * 3],
        [width + 20, h * .33], [width + 35, h * .46], [width + 44, h * .82 + fall * 15],
        [width + 59, h + 18], [width + 84, h * .78],
        [width + 125, h * 1.45 + fbm(s / 60, side, 38) * 106], [width + 210, 0]
    ].map(([x,y]) => [x * side,y]);
}

function basalt(y, flat, s, i) {
    if (i === 0) return '#f35221';
    if (i === 1) return '#954133';
    if (flat > .81) return '#72343f';
    return mix(BASALT, '#723448', noise2(s / 34, i, 51));
}

function vent(g, lights, origin, random) {
    // Narrow streams follow the same irregular slope as the rock faces.
    const ribs = [], count = 21;
    for (let i = 0; i < count; i++) {
        const angle = i * Math.PI * 2 / count;
        const pt = (r, y, twist) => [Math.cos(angle + twist) * r, y, Math.sin(angle + twist) * r];
        ribs.push([pt(23 + random(), -2, 0), pt(16 + random() * 5, 8, .14),
            pt(10 + random() * 4, 17 + random() * 3, -.075), pt(8 + random() * 3, 24 + random() * 5, .04)]);
    }
    const center = [0, 8, 0];
    g.at(origin, b => lights.at(origin, l => {
        for (let i = 0; i < count; i++) {
            const a = ribs[i], next = ribs[(i + 1) % count], stream = i % 5 === 1;
            for (let j = 0; j < 3; j++) {
                (stream ? l : b).quad(a[j], next[j], next[j + 1], a[j + 1],
                    stream ? (j === 2 ? FIRE : EMBER) : i % 2 ? STONE : BASALT, center);
            }
            l.tri(a[3], next[3], [0, 25, 0], FIRE, center);
            if (!stream && i % 3 === 1) b.ico(...a[1], 3.8, STONE, { jitter: .24, sy: 1.65 });
        }
    }));
}

function spire(g, lights, transform) {
    g.at(transform, b => {
        b.box(0, 15, 0, 23, 35, 29, STEEL, { tx: .76, tz: .71 });
        b.box(0, 42, 0, 16, 38, 21, ARMOR, { tx: .69, tz: .92 });
        b.box(0, 71, 0, 13, 28, 20, STEEL, { tx: .34, tz: .31, shiftZ: 5 });
        b.box(0, 44, -10.6, 4, 46, 3, STEEL, { tx: .6 });
        for (const x of [-7,7]) {
            b.box(x, 32, -8, 4, 68, 11, '#413046', { tx: .36, tz: .52, shiftZ: 4 });
            b.box(x, 64, -4, 1.6, 29, 1.55, STEEL);
        }
        for (let i = 0; i < 5; i++) b.box(0, 19 + i * 2.2, -13.6, 11, 1.1, 2.2, ARMOR);
    });
    lights.at(transform, b => {
        b.box(0, 47, -12.35, 1.28, 37, .55, SIGNAL);
        for (const x of [-7,7]) b.ico(x, 78.9, -4, .99, SIGNAL);
        for (const x of [-5,5]) for (let j = 0; j < 5; j++) b.box(x, 37 + j * 2.8, -10.65, 1.5, .82, .95, EMBER);
    });
}

// The flight corridor remains open below the gate. The same pylons continue
// past the boss entrance so the formation can carry on flying inside the city.
function citadel(g, lights, transform) {
    g.at(transform, a => lights.at(transform, b => {
        for (const side of [-1,1]) {
            spire(a, b, { x: 41 * side, s: 1.47 });
            spire(a, b, { x: 72 * side, z: 15, s: 1.09 });
            a.box(39 * side, 44, 0, 10, 29, 12, ARMOR, { shiftX: -26 * side });
            b.box(39 * side, 44, -6.3, 1, 29, .6, SIGNAL, { shiftX: -26 * side });
        }
        a.box(0, 61, 0, 95, 10, 15, STEEL, { tx: .85 });
        b.box(0, 58, -7.6, 74, .92, .48, EMBER);
        // Faceted signal lens and a crown of suspended radial conductors.
        a.at({ y: 62, z: -11, pitch: Math.PI / 2 }, m =>
            m.cylinder(0, 0, 0, 16, 9, 12, ARMOR, { radiusTop: 13 }));
        for (let i = 0; i < 12; i++) {
            const rot = { y: 62, z: -16, roll: i * Math.PI / 6 };
            a.at(rot, l => l.box(0, 16, 0, 4, i % 3 ? 5 : 11, 3, STEEL, { tx: .47 }));
            b.at(rot, l => l.box(0, 10, 0, 4.8, 1.24, 1.32, SIGNAL));
        }
        b.ico(0, 62, -16, 6.7, SIGNAL, { sz: .71 });
        b.ico(0, 62, -19, 4.8, '#fff3a7', { sz: .62 });
        b.box(0, 185, -10, 1.4, 222, 1.4, SIGNAL, { tx: .07, tz: .07 });
    }));
}

function blastDoor(stage, side) {
    const g = new Geo({ vary: .038 });
    g.box(0, 25, 0, 30, 55, 6, STEEL);
    for (let j = 0; j < 4; j++) {
        g.box(0, 6 + j * 13, -3.2, 28, 12, 1.5, ARMOR, { tx: .92 });
        g.box(-side * 6, 6 + j * 13, -4.1, 3, 10, .45, EMBER, { shiftX: side * 6 });
    }
    g.box(-side * 14, 25, -4.2, 1.3, 54, 1.2, SIGNAL);
    return g.build('citadel-door', stage.scene, stage.flat);
}

export function createCaldera(stage, { rail, level }) {
    const seed = level.def.seed;
    const vents = level.props.filter(p => p.kind === 'vent');
    const gate = level.props.find(p => p.kind === 'citadel')?.s ?? (level.def.bossAt - 3) * level.def.speed;
    const flow = magma(stage);
    const embers = sparkMaterial(stage);
    const spill = spillMaterial(stage);
    const doors = [];
    const streamer = new ChunkStreamer(stage, {
        length: 84,
        build(k, s0, s1) {
            const random = chunkRandom(seed, k), g = new Geo({ seed: seed + k, vary: .085 });
            const lights = new Geo({ vary: .04 }), particles = new Geo({ vary: 0 });
            const streams = new Geo({ vary: 0 });
            const mid = s0+42;
            const detail = chunkRandom(seed+77,k);
            const plant = k%7 === 6 && mid < gate-250 && !vents.some(p => Math.abs(p.s-mid) < 70);
            if (plant) foundry(g, lights, particles, site(rail,mid,0), detail);
            for (const side of [-1, 1]) {
                terrainStrip(g, rail, s0, s1, 7, s => bank(s, side, Math.min(1, Math.max(0, (s - gate + 215) / 140))), basalt, side);
                if (plant) continue;
                if (k%4 === (side > 0 ? 1 : 3) && Math.abs(mid-gate)>100
                    && !vents.some(p => p.x === side && Math.abs(p.s-mid)<72)) {
                    falls(g, streams, particles, { ...site(rail,mid,0), sx: side }, detail);
                    continue;
                }
                if (s0 > gate + 16) {
                    const spot = site(rail, s0 + 34, side * (44 + random() * 9));
                    spot.s = .55 + random() * .62;
                    spire(g, lights, spot);
                }
                const s = s0 + 18 + random() * 46;
                if (vents.some(p => side * p.x > 0 && Math.abs(p.s - s) < 33) || Math.abs(gate - s) < 60) continue;
                // Groups of exposed hexagonal basalt columns lit from the river.
                const h = 6 + random() * 28;
                const origin = site(rail, s, side * (31 + random() * 9));
                g.at(origin, b => {
                    for (let j = 0; j < 8; j++) {
                        const hh = h * (.34 + .8 * random());
                        const x = side * random() * 7, z = j * 5 - 17.5;
                        b.cylinder(x, hh * .5 - 1, z, 4.4, hh + 2, 6, j % 3 ? BASALT : STONE, { top: '#8a4450' });
                        b.cylinder(x, .92, z, 4.62, 2.5, 6, '#963431', { radiusTop: 4.42 });
                        if (j%3 === 1) b.cylinder(x, hh*.65, z, 4.5, .81, 6, '#a73b37');
                        b.ico(x-side*5, .52, z, 3+detail()*2, BASALT, { sy: .74, jitter: .24, colorOf: y => y < 0 ? '#a82e23' : '#522231' });
                    }
                });
                sparks(particles, site(rail, s, side * 22, .1), 8, 32, random);
            }
            for (const p of vents) if (p.s >= s0 && p.s < s1) {
                const spot = site(rail, p.s, p.x * 46);
                vent(g, lights, spot, random);
                sparks(particles, { ...spot, y: 26.3 }, 9, 155, random);
            }
            const panels = [];
            if (gate >= s0 && gate < s1) {
                citadel(g, lights, site(rail, gate, 0));
                for (const side of [-1, 1]) {
                    const door = blastDoor(stage, side);
                    door.rotation.y = rail.heading(gate);
                    doors.push({ door, side });
                    panels.push(door);
                }
            }
            foundations(g, rail, level, s0, s1, BASALT, ARMOR, EMBER);
            return [finish(g, 'basalt'+k, stage), finish(lights, 'signal'+k, stage, stage.unlit),
                finish(particles, 'cinders'+k, stage, embers), finish(streams, 'falls'+k, stage, spill), ...panels];
        }
    });
    return {
        streamer, bounds: level.def.bounds, floor: () => 1.6, groundY: () => 0,
        update(sCam) {
            streamer.update(sCam);
            flow.update();
            embers.setFloat('time', stage.time);
            spill.setFloat('time', stage.time);
            // The approach radio reports the doors at seven seconds out. Open
            // early enough that the last fighter wave always clears the entrance.
            for (let i = doors.length - 1; i >= 0; i--) {
                const { door, side } = doors[i];
                if (door.isDisposed()) { doors.splice(i, 1); continue; }
                const u = Math.max(0, Math.min(1, (sCam - gate + level.def.speed * 7.5) / (level.def.speed * 3.2)));
                rail.toWorld(gate, side * (15 + 31 * u * u * (3 - 2 * u)), 0, door.position);
            }
        },
        dispose() { streamer.dispose(); flow.dispose(); embers.dispose(); spill.dispose(); }
    };
}
