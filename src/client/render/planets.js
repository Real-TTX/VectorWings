// The same geography is seen on the chart and in the windows of the bridge.
// Chart models use the planet radius as their unit, with +Y as the spin axis.
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { Quaternion } from '@babylonjs/core/Maths/math.vector.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Geo, fbm, rgb, rng } from './kit.js';

const { sin, cos, PI, abs } = Math;
const TAU = 2 * PI;
const AIR = {
    river: '#38c8ff', desert: '#ff9041', orbit: '#898bff', city: '#ff8170',
    frost: '#65e2ff', tempest: '#44ffce', caldera: '#ff4415'
};

// Preserve the colour of the windows and lava on the dark side. The custom
// shader interprets the fourth component as the fraction of light reflected.
const lamp = hex => [...rgb(hex), 0];

function field(x, y, z, seed) {
    // Two oblique samples avoid both a longitudinal seam and polar pinching.
    return .6 * fbm(x * 2.25 + 4, z * 2.25 - y * .92, seed) +
           .4 * fbm(y * 2.7 + 7, x + z * 2, seed + 2);
}

function terrain(key, x, y, z, seed) {
    const n = field(x, y, z, seed);
    switch (key) {
        case 'river':
            if (abs(y) > .94) return '#e8ffff';
            if (n < .46) return n < .36 ? '#0c45b1' : '#007dd9';
            if (n < .502) return '#00cfdf';
            if (n < .529) return '#ffdc89';
            return n > .66 ? '#a84a30' : n > .575 ? '#459436' : '#92c741';
        case 'desert': {
            const dune = sin(y * 12 + n * 6 + x - z * 1.6);
            if (n > .675) return '#98332a';
            if (dune < -.74) return '#b83c23';
            if (dune < .14) return '#ec5823';
            if (dune < .66) return '#ff9736';
            return n > .47 ? '#ffb048' : '#ffda85';
        }
        case 'orbit':
            return n > .63 ? '#343159' : n > .52 ? '#7773a2' : n > .42 ? '#aaa4c5' : '#dfd9e8';
        case 'city':
            return n < .43 ? '#192d69' : n < .56 ? '#4c325e' : '#9d4b68';
        case 'frost':
            if (abs(y) > .67 || n > .585) return '#f6ffff';
            if (n > .525) return '#a2e8ff';
            return n < .389 ? '#123097' : n < .46 ? '#1461dc' : '#18c6f9';
        case 'tempest': {
            const band = sin(y * 16 + n * 6 + 1.3 * z);
            if (band > .9) return '#b5ffed';
            if (band > .1) return '#37e2b9';
            return n > .5 ? '#00bab1' : '#026491';
        }
        case 'caldera': {
            const vent = abs(n - .505);
            if (vent < .017) return lamp('#ff8c18');
            if (vent < .055) return lamp('#ec2610');
            return vent < .09 ? '#9a1637' : vent < .15 ? '#462138' : '#241932';
        }
        default: return '#8293b6';
    }
}

export function planetSurface(key, seed, r, detail = 3) {
    const g = new Geo({ vary: .05, seed });
    return g.ico(0, 0, 0, r, '#ffffff', { detail, colorAt: (x, y, z) => terrain(key, x, y, z, seed) });
}

// Place a tiny model in its local tangent plane. Its up vector is the
// outward normal of the globe, so even the skyline turns over the horizon.
function onSphere(g, lon, lat, r, draw) {
    const d = r * cos(lat);
    g.at({ x: d * sin(lon), y: r * sin(lat), z: -d * cos(lon), yaw: -lon, pitch: lat - PI / 2 }, draw);
}

function highlands(g, key, seed, random) {
    const ice = key === 'frost';
    // Peak groups are planted on elevated land, with a second, smaller ridge.
    for (let i = 0; i < 80; i++) {
        const a = i * 2.4, b = 1.14 - 2.28 * i / 80;
        const n = field(cos(b) * sin(a), sin(b), -cos(b) * cos(a), seed);
        if (ice ? n < .52 && abs(b) < .78 : n < .55) continue;
        onSphere(g, a, b, .977, ridge => {
            const h = .12 + .10 * random();
            const rock = ice ? '#346acc' : '#ad4931', light = ice ? '#a4e8ff' : '#ef9460';
            for (const sign of [-1, 1]) {
                const scale = sign < 0 ? 1 : .65;
                ridge.at({ x: sign * .07, z: sign * .04, s: scale }, p => {
                    p.cylinder(0, h * .33, 0, .146, h * .68, 5, rock, { radiusTop: .058, capBottom: false, capTop: false });
                    p.cone(0, h * .89, 0, .062, h * .46, 5, ice || h > .175 ? '#ffffff' : light);
                });
            }
            if (!ice) {
                ridge.cone(.125, .063, -.065, .049, .155, 5, '#126842');
                ridge.cone(.03, .055, -.12, .036, .119, 5, '#3ba037');
            }
        });
    }
}

function mesas(g, random) {
    for (let i = 0; i < 23; i++) {
        const a = i * 2.4, b = .96 - i * .092;
        onSphere(g, a, b, .97, mesa => {
            const h = .125 + random() * .115;
            mesa.cylinder(0, h * .35, 0, .16, h * .7, 6, '#922735', { radiusTop: .085, capBottom: false });
            mesa.cylinder(0, h * .81, 0, .1, h * .29, 6, '#e95c2a', { radiusTop: .083, top: '#ffcd72' });
            mesa.cylinder(.14, .04, .02, .065, h * .76, 5, '#c53322', { radiusTop: .036, top: '#ffae4d' });
        });
    }
}

function metropolis(g, random) {
    const gold = lamp('#ffb54d'), amber = lamp('#ff6529'), ivory = lamp('#fff0ad');
    for (let i = 0; i < 26; i++) {
        const lon = i * 2.4, lat = 1.22 - 2.44 * i / 25;
        onSphere(g, lon, lat, .979, block => {
            block.cylinder(0, .002, 0, .193, .065, 8, '#312643', { top: '#704053', capBottom: false });
            for (let j = -1; j <= 1; j++) {
                const h = j === 0 ? .19 + random() * .16 : .1 + random() * .08;
                block.at({ x: j * .113, z: j * .06 }, b => {
                    b.box(0, h / 2, 0, .103, h, .102, '#302445', { top: '#c5604c' });
                    b.box(0, h * .73, 0, .107, .026, .106, j ? amber : ivory);
                    b.box(0, h + .006, 0, .066, .048, .067, '#591d45', { top: gold });
                    if (!j) b.cone(0, h + .061, 0, .026, .12, 4, gold);
                });
            }
        });
        // Streets of light curve along the surface instead of floating above it.
        for (let j = 0; j < 15; j++) {
            onSphere(g, lon + j * .062, lat + sin(j * .31) * .14, 1.009, p => {
                p.quad([-.025, 0, -.013], [.025, 0, -.013], [.025, 0, .013], [-.025, 0, .013],
                    j % 3 ? gold : ivory, [0, -1, 0]);
            });
        }
    }
}

function calderas(g, random) {
    const glow = lamp('#ffb22a'), molten = lamp('#ff430d');
    for (let k = 0; k < 15; k++) {
        onSphere(g, k * 2.4, 1.1 - k * .156, .964, cone => {
            const h = .156 + random() * .106;
            cone.cylinder(0, h * .5, 0, .245, h, 7, '#32162e', { radiusTop: .1, top: molten, capBottom: false });
            cone.cylinder(0, h * .97, 0, .107, .029, 7, molten, { top: glow });
            for (let j = 0; j < 3; j++) {
                cone.at({ yaw: TAU * j / 3 }, p => {
                    p.box(0, h * .5, .164, .033, h, .035, molten, { shiftZ: -.137, tx: .55 });
                    p.ico((random() - .5) * .18, h + .026 + random() * .069, .037, .022, glow);
                });
            }
        });
    }
}

function craterField(g) {
    for (let i = 0; i < 14; i++) onSphere(g, i * 2.4, 1.16 - .172 * i, .977, p => {
        p.cylinder(0, .022, 0, .217, .063, 8, '#a09eca', { radiusTop: .163, top: '#615e8b', capBottom: false });
        p.cylinder(0, .036, 0, .11, .049, 8, '#393558', { capBottom: false });
    });
}

// Paint a two-sided ring at a fixed inclination. Bands are split by real gaps.
function band(g, inner, outer, color) {
    const p = (a, r) => [cos(a) * r, 0, sin(a) * r];
    for (let i = 0; i < 48; i++) {
        const a = i * TAU / 48, b = (i + 1) * TAU / 48;
        for (const sign of [-1, 1]) g.quad(p(a, inner), p(b, inner), p(b, outer), p(a, outer), color, [0, sign, 0]);
    }
}

function shipyard(g, random) {
    const beacon = lamp('#65e7ff');
    for (let i = 0; i < 24; i++) {
        const a = i * TAU / 24;
        g.at({ yaw: -a }, b => {
            b.box(1.69, 0, 0, .23, .14, .45, i % 4 ? '#7988bb' : '#f96523', { top: i % 4 ? '#b9c9ee' : '#ffc235' });
            b.box(1.81, .02, 0, .016, .055, .23, beacon);
            if (i % 6 === 0) {
                b.box(1.37, 0, 0, .82, .1, .1, '#657095');
                b.box(1.84, 0, 0, .39, .42, .42, '#635b89', { top: '#d1eafe' });
                b.box(1.84, .09, 0, .412, .05, .43, beacon);
                b.box(2.07, 0, 0, .25, .085, .072, '#92addb');
                for (const side of [-1, 1]) for (let j = 0; j < 3; j++) {
                    b.box(2.21, 0, side * (j + .55) * .28, .36, .061, .259, '#777a9f', { top: '#317cff' });
                }
            }
        });
        const d = 2.45 + random() * .35;
        g.ico(cos(a) * d, (random() - .5) * .6, sin(a) * d, .044 + random() * .086, '#b8a2a3', { jitter: .24 });
    }
}

function weather(g, key, random) {
    const storm = key === 'tempest';
    if (storm) {
        // Wind bands spiral around two eyes, one on either side of Pelagos.
        for (const a of [.28, 3.64]) onSphere(g, a, .31, 0, eye => {
            const point = (angle, distance) => [cos(angle) * sin(distance) * 1.054, cos(distance) * 1.054, sin(angle) * sin(distance) * 1.054];
            for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 25; i++) {
                const b = i * .193 + TAU * arm / 3, end = b + .193;
                const d = .092 + i * .03;
                const w = (.022 + .13 * sin(PI * (i + 2) / 27)) * (.68 + random() * .42);
                eye.quad(point(b, d), point(end, d + .03), point(end, d + .03 + w), point(b, d + w),
                    i < 13 ? '#efffff' : i < 21 ? '#89e7fa' : '#49edce', [0, 0, 0]);
                if (i > 3 && i < 22 && random() < .72) {
                    const p = point(b, d + w);
                    eye.ico(...p, .058 + random() * .051, '#d7feff', { sy: .5, sz: .77 });
                }
            }
        });
    }
    for (let i = 0; i < (storm ? 9 : 15); i++) {
        const lon = i * 2.4, lat = sin(i * 19.68) * .85;
        onSphere(g, lon, lat, 1.075, cloud => {
            const w = random() * .102 + .116;
            cloud.ico(0, 0, 0, w, '#efffff', { sy: .24, sz: .55 });
            cloud.ico(w * .86, -.008, w * .17, w * .76, '#b7e5ff', { sy: .23, sz: .43 });
        });
    }
}

function orbit(g, key, random) {
    if (key === 'desert') {
        band(g, 1.27, 1.35, '#db7236');
        band(g, 1.38, 1.66, '#ffc379');
        band(g, 1.67, 1.72, '#fff3be');
        band(g, 1.79, 1.85, '#ffb650');
    }
    if (key === 'orbit') shipyard(g, random);
    if (key === 'frost' || key === 'tempest') {
        g.ico(1.37, .1, 0, .174, key === 'frost' ? '#ffd893' : '#c9f1fb', { detail: 1 });
        g.ico(-1.4, 0, .15, .108, '#aedaff', { detail: 1 });
    }
    if (key === 'caldera' || key === 'frost') {
        const lava = key === 'caldera';
        if (lava) band(g, 1.437, 1.457, lamp('#f55a26'));
        for (let i = 0; i < 47; i++) {
            const a = i * TAU / 47, d = (lava ? 1.45 : 1.26) + (random() - .5) * .19;
            g.ico(cos(a) * d, (random() - .5) * .18, sin(a) * d, .022 + random() * .052,
                lava ? i % 3 ? '#a92c20' : lamp('#ff8c17') : '#9feaff', { jitter: .23, sy: lava ? .8 : 1.5 });
        }
    }
}

// Preserve the triangles in the local lighting. Atmospheric scattering and
// the day/night boundary follow the full sphere, even over mountain ridges.
function worldPaint(stage, key) {
    const m = new ShaderMaterial('planet-' + key, stage.scene, {
        vertexSource: `
            precision highp float;
            attribute vec3 position, normal;
            attribute vec4 color;
            uniform mat4 world, worldViewProjection;
            uniform vec3 eye;
            varying vec3 vRadius, vNormal, vEye;
            varying vec4 paint;
            void main() {
                vRadius = mat3(world) * position / length(world[0].xyz);
                vNormal = normalize(mat3(world) * normal);
                vEye = eye - (world * vec4(position,1.)).xyz;
                paint = color;
                gl_Position = worldViewProjection * vec4(position,1.);
            }`,
        fragmentSource: `
            precision highp float;
            varying vec3 vRadius, vNormal, vEye;
            varying vec4 paint;
            uniform vec3 air;
            uniform float time;
            void main() {
                vec3 sun = normalize(vec3(-.81,.62,-.375));
                vec3 radial = normalize(vRadius);
                float day = dot(radial, sun);
                float facet = dot(sun, normalize(vNormal));
                float transition = smoothstep(-.23, .26, day);
                vec3 lit = paint.rgb * (.174 + .49 * transition + .46 * max(0.,facet));
                lit += vec3(.035,.048,.155) * (1.-transition);
                lit += vec3(.21,.045,.009) * (1.-smoothstep(.0,.21,abs(day)));
                float limb = 1. - clamp(dot(radial, normalize(vEye)), 0., 1.);
                float radius = length(vRadius);
                float atmosphere = 1.-smoothstep(1.02,1.15,radius);
                lit += atmosphere * (air * (.24+.43*transition) * pow(limb,2.4) + vec3(.4)*pow(limb,11.));
                // The moon casts a shadow across the shipyard and ring system.
                float shadow = (1.-smoothstep(.89,1.04,length(cross(vRadius,sun)))) * (1.-step(0.,day));
                vec3 metal = paint.rgb * (.51+.64*max(0.,facet)) * (1.-shadow*.67) + vec3(.02,.025,.089);
                lit = mix(lit,metal,smoothstep(1.12,1.32,radius));
                if (paint.a < .5) {
                    float wave = sin(4. * time + dot(vRadius, vec3(7., 13., 4.)));
                    lit = paint.rgb * (1.29 + .17 * wave);
                }
                #ifdef LINEAR_POST
                lit *= lit;
                #endif
                gl_FragColor = vec4(lit,1.);
            }`
    }, { attributes: ['position','normal','color'], uniforms: ['world','worldViewProjection','eye','air','time'],
        defines: stage.pipeline ? ['#define LINEAR_POST'] : [] });
    m.setVector3('eye', stage.camera.position);
    m.setColor3('air', Color3.FromHexString(AIR[key]));
    return m;
}

// One batch for the seven atmospheric haloes. Distance to the camera ray
// keeps the limb attached to the globe at the edges of a widescreen view.
function atmosphere(stage, nodes) {
    const g = new Geo({ vary: 0 }), centers = [];
    for (const { center: c, radius: r, look } of nodes) {
        const d = 1.58 * r;
        g.quad([c.x-d,c.y-d,c.z], [c.x+d,c.y-d,c.z], [c.x+d,c.y+d,c.z], [c.x-d,c.y+d,c.z],
            AIR[look], [c.x,c.y,c.z+1]);
        for (let i = 0; i < 6; i++) centers.push(c.x,c.y,c.z,r);
    }
    const mat = new ShaderMaterial('airglow', stage.scene, {
        vertexSource: `
            precision highp float;
            attribute vec3 position;
            attribute vec4 color, sphere;
            uniform mat4 worldViewProjection;
            uniform vec3 eye;
            varying vec3 dir, delta, air;
            void main() {
                dir = position-eye;
                delta = (sphere.xyz-eye)/sphere.w;
                air = color.rgb;
                gl_Position = worldViewProjection*vec4(position,1.);
            }`,
        fragmentSource: `
            precision highp float;
            varying vec3 dir, delta, air;
            void main() {
                float d = max(0., length(cross(normalize(dir),delta)) - .99);
                float glow = .28 * exp(-d * 41.) + .095 * exp(-d * 9.);
                gl_FragColor = vec4(air, glow * (1.-smoothstep(.3,.48,d)));
            }`
    }, { attributes: ['position','color','sphere'], uniforms: ['worldViewProjection','eye'], needAlphaBlending: true });
    mat.alphaMode = Constants.ALPHA_ADD;
    mat.setVector3('eye', stage.camera.position);
    const mesh = g.build('upper-atmospheres', stage.scene, mat);
    mesh.setVerticesData('sphere', centers, false, 4);
    return mesh;
}

export function planetaryChart(stage, nodes) {
    const halo = atmosphere(stage, nodes);
    const satellites = [];
    const globes = nodes.map(({ center, look: key, seed, radius }) => {
        const random = rng(seed);
        const material = worldPaint(stage, key);
        const surface = planetSurface(key, seed, 1);
        if (key === 'river' || key === 'frost') highlands(surface, key, seed, random);
        if (key === 'desert') mesas(surface, random);
        if (key === 'city') metropolis(surface, random);
        if (key === 'orbit') craterField(surface);
        if (key === 'caldera') calderas(surface, random);
        const build = (geo, name) => {
            const mesh = geo.build(name, stage.scene, material);
            mesh.position.copyFrom(center);
            mesh.scaling.setAll(radius);
            return mesh;
        };
        if (key === 'river' || key === 'tempest') {
            const sky = new Geo({ vary: .03, seed });
            weather(sky, key, random);
            satellites.push({ mesh: build(sky, key + '-clouds'), speed: key === 'tempest' ? .125 : .085 });
        }
        const ring = new Geo({ vary: .045, seed });
        orbit(ring, key, random);
        if (!ring.empty) {
            const tilt = { desert: .32, orbit: -.34, frost: .36, tempest: -.23, caldera: .51 }[key];
            const mesh = build(ring, key + '-orbit');
            // Compose inclination before spin so the ring stays in its own plane.
            const pitch = { desert: -.145, orbit: -.053, frost: .11, tempest: .23, caldera: .035 }[key];
            mesh.rotationQuaternion = Quaternion.RotationYawPitchRoll(0, pitch, tilt);
            satellites.push({ mesh, speed: key === 'orbit' ? .125 : .086 });
        }
        const globe = build(surface, key);
        if (key === 'river') globe.rotation.y = 1.7;
        return globe;
    });
    const spin = new Quaternion();
    let time = 0;
    return {
        tick(dt, current) {
            time += dt;
            for (let i = 0; i < globes.length; i++) {
                globes[i].rotation.y += dt * (i === current ? .115 : .04);
                globes[i].material.setFloat('time', time);
            }
            for (const layer of satellites) {
                const q = layer.mesh.rotationQuaternion;
                if (q) {
                    Quaternion.RotationYawPitchRollToRef(dt * layer.speed, 0, 0, spin);
                    q.multiplyInPlace(spin);
                } else layer.mesh.rotation.y += dt * layer.speed;
            }
        },
        dispose() {
            halo.dispose(false, true);
            for (const { mesh } of satellites) mesh.dispose();
            for (const globe of globes) globe.dispose(false, true);
        }
    };
}
