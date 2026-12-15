// The same geography is seen on the chart and in the windows of the bridge.
// Chart models use the planet radius as their unit, with +Y as the spin axis.
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Geo, fbm, rgb, rng } from './kit.js';

const { sin, cos, PI, abs } = Math;
const TAU = 2 * PI;
const AIR = {
    river: '#38c8ff', desert: '#ff9041', orbit: '#898bff', city: '#ff8170',
    frost: '#65e2ff', tempest: '#44ffce', caldera: '#ff4415'
};
// Angular speed, inclination and bank for each equatorial structure.
const RINGS = {
    desert: [.29, -.145, .32], orbit: [.32, -.053, -.34],
    frost: [.22, .11, .36], caldera: [-.37, .035, .51]
};

// The opaque globe shader uses colour alpha to batch details with the terrain.
// 1 is ordinary ground, .75 reflective water, 0 a steady light, .1–.29 moving
// lights along a lane, .35–.45 storm clouds and negative values flying embers.
const lamp = (hex, phase = 0) => [...rgb(hex), phase];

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

export function planetSurface(key, seed, r, detail = 3, chart = false) {
    const g = new Geo({ vary: .05, seed });
    return g.ico(0, 0, 0, r, '#ffffff', { detail, colorAt: (x, y, z) => {
        const c = terrain(key, x, y, z, seed);
        if (chart && key === 'river' && (c === '#007dd9' || c === '#0c45b1' || c === '#00cfdf')) return lamp(c, .75);
        return c;
    } });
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
            const h = (.12 + .10 * random()) * (ice ? .85 : 1);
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
            for (const sign of [-1, 1]) {
                block.box(sign * .026, .057, sign * .118, .068, .059, .076, '#29294e', { top: amber });
                block.box(-sign * .12, .042, sign * .072, .077, .042, .076, '#5d3c6b', { top: '#933a50' });
            }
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
        // The phase follows each street, so a sequence of lamps lights up
        // towards each district even as the planet itself rotates.
        for (let j = 0; j < 15; j++) {
            onSphere(g, lon + j * .062, lat + sin(j * .31) * .14, 1.009, p => {
                p.quad([-.028, 0, -.018], [.028, 0, -.018], [.028, 0, .018], [-.028, 0, .018],
                    lamp('#ff9046', .1 + ((j + i * 6) % 20) / 100), [0, -1, 0]);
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
                    // Negative alpha is the start offset of this eruption.
                    p.ico((random() - .5) * .16, h, .04, .025 + random() * .019,
                        lamp(j ? '#ff8b19' : '#ffeb70', -.1 - (k * .413 + j * .21) % .9));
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
                b.box(1.84, .26, 0, .26, .12, .26, '#758dd6', { top: '#ecebfd' });
                b.box(1.84, .35, 0, .071, .128, .071, '#98b3dc', { top: beacon });
                b.box(2.07, 0, 0, .25, .085, .072, '#92addb');
                for (const side of [-1, 1]) for (let j = 0; j < 3; j++) {
                    b.box(2.16, 0, side * (j + .55) * .28, .34, .061, .259, '#777a9f', { top: '#317cff' });
                    b.box(2.16, .036, side * (j + .55) * .28, .026, .022, .252, '#74caff');
                }
            }
        });
        if (i % 6 > 1 && i % 6 < 5) {
            const d = 2.06 + random() * .27;
            g.ico(cos(a) * d, (random() - .5) * .6, sin(a) * d, .044 + random() * .086, '#b8a2a3', { jitter: .24 });
        }
    }
}

function cyclone(g, random) {
    // Each vortex rotates about the local normal, independent of the wind bands.
    const point = (angle, distance) => [
        cos(angle) * sin(distance) * 1.06, cos(distance) * 1.06, sin(angle) * sin(distance) * 1.06
    ];
    for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 25; i++) {
        const b = i * .193 + TAU * arm / 3, end = b + .193;
        const d = .096 + i * .029;
        const w = (.022 + .13 * sin(PI * (i + 2) / 27)) * (.68 + random() * .42);
        g.quad(point(b, d), point(end, d + .029), point(end, d + .029 + w), point(b, d + w),
            i < 13 ? '#efffff' : i < 21 ? '#89e7fa' : '#49edce', [0, 0, 0]);
        if (i > 3 && i < 22 && random() < .72) {
            g.ico(...point(b, d + w), .058 + random() * .051, lamp('#a5efff', .35 + arm * .05), { sy: .5, sz: .77 });
        }
    }
}

function weather(g, key, random) {
    const storm = key === 'tempest', dust = key === 'desert';
    for (let i = 0; i < (storm ? 9 : 15); i++) {
        const lon = i * 2.4, lat = sin(i * 19.68) * .85;
        onSphere(g, lon, lat, dust ? 1.12 : 1.085, cloud => {
            const w = random() * .102 + .116;
            if (dust) {
                // Short tapered sand streamers on the prevailing wind.
                cloud.loft([
                    { z: -.025, w: w * 1.8, h: .01, x: -w * .5 },
                    { z: 0, w: w * 2.6, h: .032 },
                    { z: .038, w: .02, h: .01, x: w }
                ], 4, '#ffd785');
            } else {
                cloud.ico(0, 0, 0, w, '#efffff', { sy: .24, sz: .55 });
                cloud.ico(w * .86, -.008, w * .17, w * .76, '#b7e5ff', { sy: .23, sz: .43 });
                cloud.ico(-w * .83, .009, -w * .16, w * .67, '#d7f6ff', { sy: .21, sz: .38 });
            }
        });
    }
}

// The transports and their glowing trails follow a circular orbit.
function transports(g, city) {
    const radius = city ? 1.58 : 1.31;
    const wake = city ? '#ff8b38' : '#2adfff';
    for (let i = 0; i < 3; i++) g.at({ yaw: i * TAU / 3 }, path => {
        path.at({ x: radius, s: .84 }, ship => {
            ship.loft([{ z: -.2, w: 0, h: 0 }, { z: .04, w: .19, h: .14 }, { z: .13, w: .123, h: .112 }], 5, '#dbeaff');
            ship.plate([[-.23,.14], [0,-.076], [.23,.14], [0,.084]], .041, city ? '#ffe485' : '#43abff', { under: '#2692e4' });
            ship.ico(0, 0, .132, .056, lamp('#fbffff'), { sy: .84 });
        });
        for (let k = 0; k < 5; k++) path.at({ yaw: -(.19 + k * .093) / radius }, part => {
            part.ico(radius, 0, 0, .046 - k * .006, lamp(wake), { sz: 1.65 });
        });
    });
}

function moons(g, key) {
    const ice = key === 'frost', green = key === 'river';
    // The craters are fixed to the moon, giving its orbital motion a silhouette.
    g.at({ x: green ? 1.43 : 1.52, s: green ? .17 : .196 }, moon => {
        moon.ico(0, 0, 0, 1, ice ? '#ffb968' : green ? '#d2e0ff' : '#abebff', { detail: 1 });
        for (let i = 0; i < 9; i++) onSphere(moon, i * 2.4, .94 - i * .235, .909, p => {
            p.cylinder(0, .032, 0, .23, .102, 6, '#bbabd6', { radiusTop: .19, top: ice ? '#cd6534' : '#686ea6', capBottom: false });
        });
    });
    if (!green) g.ico(-1.39, .03, -.3, .108, '#aedaff', { detail: 1 });
}

function orbit(g, key, random) {
    if (key === 'desert') {
        band(g, 1.24, 1.30, '#db7236');
        band(g, 1.33, 1.54, '#ffc379');
        band(g, 1.55, 1.60, '#fff3be');
        band(g, 1.66, 1.72, '#ffb650');
        for (let i = 0; i < 21; i++) {
            const a = i * TAU / 21, d = 1.61 + .09 * sin(i * 2.42);
            g.ico(cos(a) * d, .05 + random() * .052, sin(a) * d, .032 + random() * .063, '#ffb154', { jitter: .2 });
        }
    }
    if (key === 'orbit') g.at({ s: .92 }, p => shipyard(p, random));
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
            uniform float time;
            varying vec3 vRadius, vNormal, vEye;
            varying vec4 paint;
            void main() {
                vec3 p = position;
                if (color.a < 0.) {
                    float age = fract(time * .65 - color.a);
                    float height = age * (1.-age) * 1.02 - .049;
                    p += normalize(p) * height + vec3(.106,-.066,.084) * age;
                }
                vRadius = mat3(world) * p / length(world[0].xyz);
                vNormal = normalize(mat3(world) * normal);
                vEye = eye - (world * vec4(p,1.)).xyz;
                paint = color;
                gl_Position = worldViewProjection * vec4(p,1.);
            }`,
        fragmentSource: `
            precision highp float;
            varying vec3 vRadius, vNormal, vEye;
            varying vec4 paint;
            uniform vec3 air;
            #ifdef DESERT_RING
            uniform vec3 axis;
            #endif
            uniform float time;
            void main() {
                vec3 sun = normalize(vec3(-.81,.62,-.375));
                vec3 radial = normalize(vRadius);
                float day = dot(radial, sun);
                float facet = dot(sun, normalize(vNormal));
                float transition = smoothstep(-.25, .24, day);
                vec3 lit = paint.rgb * (.174 + .49 * transition + .46 * max(0.,facet));
                lit += vec3(.022,.038,.16) * (1.-transition);
                lit += vec3(.21,.045,.009) * (1.-smoothstep(.0,.21,abs(day)));
                vec3 view = normalize(vEye);
                float limb = 1. - clamp(dot(radial, view), 0., 1.);
                float radius = length(vRadius);
                float atmosphere = 1.-smoothstep(1.02,1.15,radius);
                #ifdef DESERT_RING
                // Project the shadow of the inclined ring onto Sirok.
                float t = -dot(vRadius, axis) / dot(axis, sun);
                float d = length(vRadius + t * sun);
                float band = smoothstep(1.23, 1.33, d) * (1.-smoothstep(1.55,1.65,d));
                lit *= 1. - .31 * band * step(0., t) * (1.-smoothstep(1.13,1.25,radius));
                #endif
                lit += atmosphere * (air * (.32+.53*transition) * pow(limb,2.1) + vec3(.61)*pow(limb,10.));
                // The moon casts a shadow across the shipyard and ring system.
                float shadow = (1.-smoothstep(.89,1.04,length(cross(vRadius,sun)))) * (1.-step(0.,day));
                vec3 metal = paint.rgb * (.51+.64*max(0.,facet)) * (1.-shadow*.67) + vec3(.02,.025,.089);
                lit = mix(lit,metal,smoothstep(1.12,1.32,radius));
                if (paint.a < .05) {
                    float wave = sin(3.2 * time + dot(vRadius, vec3(7., 13., 4.)));
                    lit = paint.rgb * (1.29 + .23 * wave);
                } else if (paint.a < .31) {
                    float flare = smoothstep(.52, 1., cos(3.8*time - 31.416*paint.a));
                    lit = paint.rgb * (.66 + flare*.79) + flare * vec3(.6,.58,.45);
                } else if (paint.a < .5) {
                    // A wave of light runs between the three arms of a cyclone.
                    float pulse = smoothstep(.77, 1., sin(2.4*time - 19.*paint.a));
                    lit += pulse * vec3(.36,.63,.95);
                } else if (paint.a < .9) {
                    // Faceted sun glitter travels over the sea as the continents turn.
                    vec3 halfVector = normalize(sun + view);
                    float ripple = sin(26.*radial.y+time*3.1 + 4.*radial.x);
                    float spec = dot(normalize(radial + .46*vNormal + vec3(.04*ripple)),halfVector);
                    lit += vec3(.68, .95, 1.) * smoothstep(.9, 1., spec) * (.4 + .25*ripple);
                }
                #ifdef LINEAR_POST
                lit *= lit;
                #endif
                gl_FragColor = vec4(lit,1.);
            }`
    }, { attributes: ['position','normal','color'], uniforms: ['world','worldViewProjection','eye','air','time','axis'],
        defines: [stage.pipeline && '#define LINEAR_POST', key === 'desert' && '#define DESERT_RING'].filter(Boolean) });
    m.setVector3('eye', stage.camera.position);
    m.setColor3('air', Color3.FromHexString(AIR[key]));
    if (key === 'desert') {
        const [, pitch, tilt] = RINGS.desert;
        m.setVector3('axis', Vector3.Up().applyRotationQuaternion(Quaternion.RotationYawPitchRoll(0, pitch, tilt)));
    }
    return m;
}

// One batch for the seven atmospheric haloes. Distance to the camera ray
// keeps the limb attached to the globe at the edges of a widescreen view.
// Each corner carries the reciprocal of the rest radius in its alpha slot.
function atmosphere(stage, nodes) {
    const g = new Geo({ vary: 0 }), centers = [];
    const radii = nodes.map(node => node.radius);
    for (const [index, { center: c, radius: r, look }] of nodes.entries()) {
        const d = 1.7 * r;
        g.quad([c.x-d,c.y-d,c.z], [c.x+d,c.y-d,c.z], [c.x+d,c.y+d,c.z], [c.x-d,c.y+d,c.z],
            [...rgb(AIR[look]), 1 / r], [c.x,c.y,c.z+1]);
        for (let i = 0; i < 6; i++) centers.push(c.x,c.y,c.z,index);
    }
    const mat = new ShaderMaterial('airglow', stage.scene, {
        vertexSource: `
            precision highp float;
            attribute vec3 position;
            attribute vec4 color, sphere;
            uniform float radii[${nodes.length}];
            uniform mat4 worldViewProjection;
            uniform vec3 eye;
            varying vec3 dir, delta, air;
            void main() {
                float radius = radii[int(sphere.w)];
                vec3 p = sphere.xyz + (position - sphere.xyz) * (radius * color.a);
                dir = p-eye;
                delta = (sphere.xyz-eye)/radius;
                air = color.rgb;
                gl_Position = worldViewProjection*vec4(p,1.);
            }`,
        fragmentSource: `
            precision highp float;
            varying vec3 dir, delta, air;
            void main() {
                float d = max(0., length(cross(normalize(dir),delta)) - .99);
                float glow = .51 * exp(-d * 37.) + .154 * exp(-d * 9.);
                gl_FragColor = vec4(air, glow * (1.-smoothstep(.3,.48,d)));
            }`
    }, { attributes: ['position','color','sphere'], uniforms: ['worldViewProjection','eye','radii'], needAlphaBlending: true });
    mat.alphaMode = Constants.ALPHA_ADD;
    mat.setVector3('eye', stage.camera.position);
    const mesh = g.build('upper-atmospheres', stage.scene, mat);
    // Keep the vertex buffer immutable. Updating it while the previous frame
    // still uses it can stall the entire frame during the focus transition.
    mesh.setVerticesData('sphere', Float32Array.from(centers), false, 4);
    mat.setFloats('radii', radii);
    return {
        resize(index, radius) { radii[index] = radius; },
        dispose: () => mesh.dispose(false, true)
    };
}

// A pair of translucent polar curtains for Nivalis. Each vertex travels
// along a warped latitude and fades into the sky above the ice.
function aurora(stage) {
    const g = new Geo({ vary: 0 });
    for (const sign of [-1, 1]) for (let i = 0; i < 80; i++) {
        const point = (index, h) => [sin(index * TAU / 80), sign * h, cos(index * TAU / 80)];
        g.quad(point(i, 1), point(i + 1, 1), point(i + 1, 1.4), point(i, 1.4), '#ffffff');
    }
    const mat = new ShaderMaterial('polar-light', stage.scene, {
        vertexSource: `
            precision highp float;
            attribute vec3 position;
            uniform mat4 worldViewProjection;
            uniform float time;
            varying vec2 uv;
            void main() {
                float a = atan(position.x,position.z);
                float h = (abs(position.y)-1.) * 2.5;
                float curtain = .63 + .24 * sin(7.*a - time*1.7) + .13 * cos(13.*a + time*2.);
                float lat = 1.02 + .12 * sin(a*3.+time) + .07 * cos(a*5.-time);
                vec3 pole = vec3(position.x * cos(lat), sign(position.y) * sin(lat), position.z * cos(lat));
                vec3 p = pole * (1.04 + (.17 + .23*curtain) * h);
                uv = vec2(curtain,h);
                gl_Position = worldViewProjection * vec4(p,1.);
            }`,
        fragmentSource: `
            precision highp float;
            varying vec2 uv;
            void main() {
                vec3 colour = mix(vec3(.05,1.,.67), vec3(.54,.18,1.), smoothstep(.08,.72,uv.y));
                float opacity = smoothstep(.01,.17,uv.y) * (1.-smoothstep(.19,1.,uv.y));
                gl_FragColor = vec4(colour,uv.x * opacity * .84);
            }`
    }, { attributes: ['position'], uniforms: ['worldViewProjection','time'], needAlphaBlending: true });
    mat.alphaMode = Constants.ALPHA_ADD;
    mat.backFaceCulling = false;
    return g.build('frost-aurora', stage.scene, mat);
}

export function planetaryChart(stage, nodes) {
    const halo = atmosphere(stage, nodes);
    const layers = nodes.map(() => []);
    const satellites = [];
    const curtains = [];
    const globes = nodes.map(({ center, look: key, seed, radius }, index) => {
        const random = rng(seed);
        const material = worldPaint(stage, key);
        const detailed = stage.quality !== 'low' && ['river', 'desert', 'frost', 'caldera'].includes(key);
        const surface = planetSurface(key, seed, 1, detailed ? 4 : 3, true);
        if (key === 'river' || key === 'frost') highlands(surface, key, seed, random);
        if (key === 'desert') mesas(surface, random);
        if (key === 'city') metropolis(surface, random);
        if (key === 'orbit') craterField(surface);
        if (key === 'caldera') calderas(surface, random);
        const attach = mesh => {
            mesh.position.copyFrom(center);
            mesh.scaling.setAll(radius);
            layers[index].push(mesh);
            return mesh;
        };
        const layer = (name, speed, pitch, tilt, draw, yaw = 0) => {
            const geo = new Geo({ vary: .045, seed });
            draw(geo);
            const mesh = attach(geo.build(key + '-' + name, stage.scene, material));
            // Compose inclination before spin so the ring stays in its own plane.
            mesh.rotationQuaternion = Quaternion.RotationYawPitchRoll(yaw, pitch, tilt);
            satellites.push({ mesh, speed, index });
        };
        if (key === 'river' || key === 'desert' || key === 'tempest') {
            layer('clouds', key === 'river' ? .26 : .43, .06, -.15, g => weather(g, key, random));
        }
        if (key === 'tempest') {
            layer('vortex-north', 1.13, .33 - PI/2, 0, g => cyclone(g, random), -.28);
            layer('vortex-south', -.92, -.17 - PI/2, 0, g => cyclone(g, random), -3.64);
        }
        if (key === 'river' || key === 'frost' || key === 'tempest') {
            layer('moons', key === 'frost' ? -.64 : .55, .28, key === 'river' ? -.46 : .17, g => moons(g, key));
        }
        if (key === 'city' || key === 'orbit') {
            layer('transports', key === 'city' ? .82 : -1.03, .44, key === 'city' ? .18 : -.36, g => transports(g, key === 'city'));
        }
        if (RINGS[key]) layer('orbit', ...RINGS[key], g => orbit(g, key, random));
        if (key === 'frost') curtains.push(attach(aurora(stage)));
        const globe = attach(surface.build(key, stage.scene, material));
        if (key === 'river') globe.rotation.y = 1.7;
        return globe;
    });
    const spin = new Quaternion();
    let time = 0;
    return {
        focus(index, scale) {
            const radius = nodes[index].radius * scale;
            if (globes[index].scaling.x === radius) return;
            for (const mesh of layers[index]) mesh.scaling.setAll(radius);
            halo.resize(index, radius);
        },
        tick(dt, current) {
            time += dt;
            for (const curtain of curtains) curtain.material.setFloat('time', time);
            for (let i = 0; i < globes.length; i++) {
                globes[i].rotation.y += dt * (i === current ? .25 : .132);
                globes[i].material.setFloat('time', time);
            }
            for (const { mesh, speed, index } of satellites) {
                Quaternion.RotationYawPitchRollToRef(dt * speed * (index === current ? 1.22 : 1), 0, 0, spin);
                mesh.rotationQuaternion.multiplyInPlace(spin);
            }
        },
        dispose() {
            halo.dispose();
            for (const curtain of curtains) curtain.dispose(false, true);
            for (const { mesh } of satellites) mesh.dispose();
            for (const globe of globes) globe.dispose(false, true);
        }
    };
}
