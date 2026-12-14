// Painted metal for the guardians. All rigid sections use one shader, including
// the local light reflected onto nearby plates by the exposed targets.
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Vector4 } from '@babylonjs/core/Maths/math.vector.js';

const vertexSource = `
precision highp float;
attribute vec3 position, normal, edgeDistance;
attribute vec4 color;
uniform mat4 world, viewProjection;
varying vec3 vWorld, vNormal, vPaint, vEdge, vLocal;
void main() {
    vec4 p = world * vec4(position, 1.);
    vWorld = p.xyz;
    vLocal = position;
    vNormal = normalize(mat3(world) * normal);
    vEdge = edgeDistance;
    vPaint = color.rgb;
    gl_Position = viewProjection * p;
}`;

const fragmentSource = `
precision highp float;
varying vec3 vWorld, vNormal, vPaint, vEdge, vLocal;
uniform vec3 eye, sun, sky, ground, horizon, light;
uniform vec4 socket0, socket1, socket2, socket3;
uniform vec4 power, damage;
uniform float fogDensity;

// The paint chips are anchored in the animated part's own coordinates.
float grain(vec3 p) {
    p = fract(floor(p) * vec3(.1031, .11369, .13787));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
}

// w is the inverse squared reach of this light.
float spill(vec4 socket) {
    vec3 d = socket.xyz - vWorld;
    float falloff = max(0., 1. - dot(d, d) * socket.w);
    return falloff * falloff;
}
void main() {
    vec3 v = eye - vWorld;
    float dist = length(v);
    v /= max(dist, .001);
    vec3 n = normalize(vNormal);
    vec3 r = reflect(-v, n);
    float rim = pow(1. - clamp(dot(n, v), 0., 1.), 3.);
    float key = max(0., dot(n, normalize(vec3(-.57, .81, -.48))));
    float day = max(dot(n, sun), 0.);
    vec3 ambient = mix(ground, sky, .5 + .5 * n.y);
    vec3 lit = vPaint * (.39 + ambient * .48 + vec3(.32, .37, .44) * key + light * day * .59);
    // Broad sky and narrow horizon reflections, drawn across the moving facets.
    float band = max(0., 1. - abs(r.y - .16) * 5.);
    float specular = pow(max(dot(r, sun), 0.), 32.);
    lit += sky * (.08 * max(r.y, 0.) + .073 * band * band);
    lit += light * (.51 * specular + rim * (.12 + .45 * day));
    // Keep contour glints subtle on small, distant panels.
    float edge = min(vEdge.x, min(vEdge.y, vEdge.z));
    float bevel = 1. - smoothstep(.007, .048 + .00053 * dist, edge);
    float near = 1. - smoothstep(32., 96., dist);
    float wear = grain(vLocal * 5.);
    lit *= 1. + near * ((wear - .5) * .046 - .14 * exp(-edge * 5.));
    lit += mix(sky, light, day) * bevel * (.09 + .2 * key + .21 * day) * near * (.74 + wear * .65);
    vec4 zones = vec4(spill(socket0), spill(socket1), spill(socket2), spill(socket3));
    float soot = smoothstep(.05, .72, dot(damage, zones) * (.79 + .42 * wear));
    lit *= 1. - vec3(.46, .67, .69) * soot;
    float heat = dot(power, zones);
    lit += vec3(1., .24, .046) * heat + vec3(.14, .38, .56) * max(0., heat - .44);
    float fog = dist * fogDensity;
    lit = mix(horizon, lit, exp(-fog * fog));
    #ifdef LINEAR_POST
    lit *= lit;
    #endif
    gl_FragColor = vec4(lit, 1.);
}`;

// Bake distances to real folds only, never drawing a diagonal across a quad.
// Geo stores a distinct set of three vertices for every face. For each sharp
// edge set one channel to zero at both ends and to the altitude at the apex.
function markFolds(mesh, { positions: p, normals: n }) {
    const edges = new Map(), values = new Float32Array(p.length).fill(10);
    const point = i => Math.round(p[i] * 1000) + ',' + Math.round(p[i + 1] * 1000) + ',' + Math.round(p[i + 2] * 1000);
    function mark(face, slot) {
        const a = face + slot * 3, b = face + (slot + 1) % 3 * 3, c = face + (slot + 2) % 3 * 3;
        const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2];
        const u = p[c] - p[a], v = p[c + 1] - p[a + 1], w = p[c + 2] - p[a + 2];
        const len = Math.hypot(x, y, z);
        if (len < .38) return;
        const altitude = Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / len;
        if (altitude < .15) return;
        values[a + slot] = values[b + slot] = 0;
        values[c + slot] = altitude;
    }
    for (let i = 0; i < p.length; i += 9) {
        const ids = [point(i), point(i + 3), point(i + 6)];
        for (let slot = 0; slot < 3; slot++) {
            const a = ids[slot], b = ids[(slot + 1) % 3];
            const key = a < b ? a + ':' + b : b + ':' + a;
            const prev = edges.get(key);
            if (!prev) { edges.set(key, { i, slot }); continue; }
            const j = prev.i;
            if (n[i] * n[j] + n[i + 1] * n[j + 1] + n[i + 2] * n[j + 2] < .91) {
                mark(i, slot);
                mark(j, prev.slot);
            }
        }
    }
    mesh.setVerticesData('edgeDistance', values, false, 3);
}

export class BossFinish {
    constructor(stage) {
        this.lamps = Array.from({ length: 4 }, () => Vector4.Zero());
        this.power = Vector4.Zero();
        this.damage = Vector4.Zero();
        const material = this.metal = new ShaderMaterial('boss-paint', stage.scene, { vertexSource, fragmentSource }, {
            attributes: ['position', 'normal', 'color', 'edgeDistance'],
            uniforms: ['world', 'viewProjection', 'eye', 'sun', 'sky', 'ground', 'light', 'horizon', 'fogDensity',
                'socket0', 'socket1', 'socket2', 'socket3', 'power', 'damage'],
            defines: stage.pipeline ? ['#define LINEAR_POST'] : []
        });
        material.setVector3('eye', stage.camera.position);
        material.setVector3('sun', stage.sunDir);
        material.setColor3('sky', stage.hemi.diffuse);
        material.setColor3('ground', stage.hemi.groundColor);
        material.setColor3('light', stage.sun.diffuse);
        material.setColor3('horizon', stage.scene.fogColor);
        material.setFloat('fogDensity', stage.scene.fogDensity * .78);
        this.lamps.forEach((lamp, i) => material.setVector4('socket' + i, lamp));
        material.setVector4('power', this.power);
        material.setVector4('damage', this.damage);
    }

    build(geo, name, stage) {
        const mesh = geo.build(name, stage.scene, this.metal);
        markFolds(mesh, geo);
        return mesh;
    }

    update(parts, dt, { t, hp, max }) {
        this.power.setAll(0);
        this.damage.setAll(0);
        let i = 0;
        for (const part of parts) {
            if (part.active && i < this.lamps.length) {
                const { x, y, z } = part.pos;
                this.lamps[i].set(x, y, z, .35 / (part.radius * part.radius));
                const channel = 'xyzw'[i];
                this.power[channel] = .19 + Math.sin(t * 5 + i) * .026 + (part.charge ?? 0) * .23 + part.hit * 6;
                this.damage[channel] = 1 - hp[part.index] / Math.max(1, max[part.index]);
                i++;
            }
            part.hit = Math.max(0, part.hit - dt);
        }
    }
}
