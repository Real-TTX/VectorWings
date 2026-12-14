// Shared surface treatment for boss sections and instanced enemies. Fold distances
// are baked once per template. In a squadron, only four numbers vary per instance.
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';

const vertexSource = `
precision highp float;
attribute vec3 position, normal, edgeDistance;
attribute vec4 color;
uniform mat4 world, viewProjection;
#ifdef SQUADRON
attribute vec4 rig;
varying vec4 vState;
varying float vLamp;
#ifdef INSTANCES
attribute vec4 world0, world1, world2, world3, motion;
#endif
#endif
varying vec3 vWorld, vNormal, vPaint, vEdge, vLocal;
void main() {
    vec3 local = position, N = normal;
    mat4 transform = world;
    #ifdef SQUADRON
    vLamp = min(1., rig.z);
    #ifdef INSTANCES
    transform = mat4(world0, world1, world2, world3);
    vState = motion;
    #else
    vState = vec4(0.);
    #endif
    // Let the hot exhaust expand from its fixed rim, using each engine's light pulse.
    local.z -= max(0., rig.z - 1.) * (.53 + min(vState.y * 6., 1.46));
    // Fold each wing around its own hinge. Engine markings use the same transform.
    if (rig.x > 0.) {
        float a = vState.z * sign(local.x);
        mat2 turn = mat2(cos(a), sin(a), -sin(a), cos(a));
        vec2 hinge = vec2(sign(local.x) * rig.x, rig.y);
        local.xy = hinge + turn * (local.xy - hinge);
        N.xy = turn * N.xy;
    }
    // A walker shifts its weight over alternating planted feet. Displacement
    // tapers to zero at the hip so the seam stays attached to the torso.
    if (rig.w != 0.) {
        float shift = vState.z * rig.w;
        float foot = 1. - smoothstep(.45, 2.55, local.y);
        local.y += max(0., shift) * foot * .17;
        local.z += shift * foot * .31;
    }
    #endif
    vec4 p = transform * vec4(local, 1.);
    vWorld = p.xyz;
    vLocal = position;
    vNormal = normalize(mat3(transform) * N);
    vEdge = edgeDistance;
    vPaint = color.rgb;
    gl_Position = viewProjection * p;
}`;

const fragmentSource = `
precision highp float;
varying vec3 vWorld, vNormal, vPaint, vEdge, vLocal;
uniform vec3 eye, sun, sky, ground, horizon, light;
#ifdef SQUADRON
varying vec4 vState; // hit, charge, wing angle, damage
varying float vLamp;
#else
uniform vec4 socket0, socket1, socket2, socket3;
uniform vec4 power, damage;
#endif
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
    #ifdef SQUADRON
    float damage = vState.w * smoothstep(.08, .73, wear);
    lit *= 1. - vec3(.38, .55, .57) * damage;
    // Signals use the painted vertex colour. They stay crisp and can be
    // occluded by an armour lip, even without the full-screen bloom pass.
    float flash = vState.x;
    float power = vState.y;
    vec3 emitter = vPaint * (1.23 + power * .78);
    emitter += vec3(.93, .64, .19) * max(0., power - .52);
    lit += vec3(.32, .073, .012) * power * clamp(n.y + .56, .12, 1.);
    lit = mix(lit, emitter, vLamp);
    lit = mix(lit, vec3(1.46, 1.03, .57), flash * .88);
    #else
    vec4 zones = vec4(spill(socket0), spill(socket1), spill(socket2), spill(socket3));
    float soot = smoothstep(.05, .72, dot(damage, zones) * (.79 + .42 * wear));
    lit *= 1. - vec3(.46, .67, .69) * soot;
    float heat = dot(power, zones);
    lit += vec3(1., .24, .046) * heat + vec3(.14, .38, .56) * max(0., heat - .44);
    #endif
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
export function markFolds(mesh, { positions: p, normals: n }, scale = 1) {
    const edges = new Map(), values = new Float32Array(p.length).fill(10);
    const point = i => Math.round(p[i] * 1000) + ',' + Math.round(p[i + 1] * 1000) + ',' + Math.round(p[i + 2] * 1000);
    function mark(face, slot) {
        const a = face + slot * 3, b = face + (slot + 1) % 3 * 3, c = face + (slot + 2) % 3 * 3;
        const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2];
        const u = p[c] - p[a], v = p[c + 1] - p[a + 1], w = p[c + 2] - p[a + 2];
        const len = Math.hypot(x, y, z);
        if (len < .38 * scale) return;
        const altitude = Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / len;
        if (altitude < .15 * scale) return;
        values[a + slot] = values[b + slot] = 0;
        values[c + slot] = altitude / scale;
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

export function paintedMetal(stage, squadron = false) {
    const attributes = ['position', 'normal', 'color', 'edgeDistance'];
    const uniforms = ['world', 'viewProjection', 'eye', 'sun', 'sky', 'ground', 'light', 'horizon', 'fogDensity'];
    const defines = stage.pipeline ? ['#define LINEAR_POST'] : [];
    if (squadron) {
        attributes.push('rig', 'motion');
        defines.push('#define SQUADRON');
    } else uniforms.push('socket0', 'socket1', 'socket2', 'socket3', 'power', 'damage');
    const material = new ShaderMaterial(squadron ? 'enemy-paint' : 'boss-paint', stage.scene,
        { vertexSource, fragmentSource }, { attributes, uniforms, defines });
    material.setVector3('eye', stage.camera.position);
    material.setVector3('sun', stage.sunDir);
    material.setColor3('sky', stage.hemi.diffuse);
    material.setColor3('ground', stage.hemi.groundColor);
    material.setColor3('light', stage.sun.diffuse);
    material.setColor3('horizon', stage.scene.fogColor);
    material.setFloat('fogDensity', stage.scene.fogDensity * .78);
    return material;
}
