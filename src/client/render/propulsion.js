// One transparent draw for every exhaust, nozzle flare and wingtip streamer on a ship.
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder.js';
import { waterWaves } from './stage.js';

const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec2 uv, uv2;
uniform mat4 worldView, projection;
uniform float time, power, radius, bank;
varying vec2 vUV;
varying float vKind, vPhase;
void main() {
    // Keep the ribbon aligned to the axis of thrust, even in a roll or side view.
    vec3 base = (worldView * vec4(position, 1.)).xyz;
    vec3 axis = normalize(-worldView[2].xyz);
    vec3 normal = cross(axis, normalize(base));
    vec3 side = dot(normal,normal) < .00001 ? vec3(1.,0.,0.) : normalize(normal);
    float phase = position.x * 6.1;
    float pulse = sin(time * 22. + phase) + .4 * sin(time * 37. - phase);
    if (uv2.x < .5) {
        float reach = (1.62 + radius * 2.7 + power * 2.5) * (1. + pulse * .058);
        base += axis * uv.y * reach + side * uv.x * radius * (1.48 + .32 * power);
    } else if (uv2.x < 1.5) {
        base.xy += vec2(uv.x, uv.y * 2. - 1.) * radius * (1.45 + .22 * power);
    } else {
        float span = uv.y * (1.3 + power * 3.8 + bank * 1.5);
        base += axis * span + side * uv.x * (.06 + uv.y * .12);
        base.y += .035 * uv.y * sin(time * 14. + phase);
    }
    gl_Position = projection * vec4(base, 1.);
    vUV = uv;
    vKind = uv2.x;
    vPhase = phase;
}`;

const fragmentSource = `
precision highp float;
uniform float time, power, bank;
varying vec2 vUV;
varying float vKind, vPhase;
void main() {
    float t = vUV.y;
    float edge = abs(vUV.x);
    vec3 light;
    float opacity = 0.;
    if (vKind < .5) {
        // Bright expansion cells move down the white core inside a softer blue plume.
        float flicker = t * 32. - time * 25. + vPhase;
        float cell = sin(flicker + .6 * sin(t * 15. + time * 8.));
        float w = edge / max(.035, 1. - t * .9);
        float core = 1. - smoothstep(.04, .35 + .055 * cell, w);
        float sheath = 1. - smoothstep(.05, .62, w);
        float haze = (1. - smoothstep(0., 1., edge)) * (1. - t);
        float fade = 1. - smoothstep(.08, 1., t);
        light = vec3(.004, .095, .47) * haze + vec3(.005, .55, 1.06) * sheath;
        light += vec3(.68, 1.23, .79) * core * (1.1 + .21 * cell - t);
        light *= fade * (.91 + power * .32);
        opacity = (.82 * sheath + .17 * haze) * fade;
    } else if (vKind < 1.5) {
        vec2 p = vec2(vUV.x, t * 2. - 1.);
        float flare = max(0., 1. - dot(p,p));
        light = vec3(.01, .4, .94) * flare * flare * flare * (.83 + .45 * power);
    } else {
        float line = 1. - smoothstep(0., .72, edge);
        light = vec3(.47, .78, 1.) * line * line * (1. - t) * (power * .8 + bank * .36);
    }
    gl_FragColor = vec4(light, opacity);
}`;

export function propulsion(stage, ship) {
    const data = new VertexData();
    data.positions = []; data.uvs = []; data.uvs2 = []; data.indices = [];
    function ribbon(origin, kind) {
        const base = data.positions.length / 3;
        for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
            data.positions.push(origin.x, origin.y, origin.z);
            data.uvs.push(x, y);
            data.uvs2.push(kind, 0);
        }
        data.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    for (const engine of ship.engines) {
        ribbon(engine, 0);
        ribbon(engine, 1);
    }
    for (const tip of ship.wingtips) ribbon(tip, 2);
    const mesh = new Mesh('exhaust', stage.scene);
    data.applyToMesh(mesh);
    mesh.isPickable = false;
    const material = new ShaderMaterial('ion', stage.scene, { vertexSource, fragmentSource }, {
        attributes: ['position', 'uv', 'uv2'],
        uniforms: ['worldView', 'projection', 'time', 'power', 'radius', 'bank'],
        needAlphaBlending: true
    });
    material.setFloat('radius', ship.nozzleRadius);
    material.backFaceCulling = false;
    material.disableDepthWrite = true;
    // Keep an opaque core over bright skies while the very edges remain additive.
    material.alphaMode = Constants.ALPHA_PREMULTIPLIED_PORTERDUFF;
    mesh.material = material;
    return mesh;
}

// Project a compact, soft silhouette. The water is triangulated on a coarse grid,
// so sampling the continuous waves directly would make the shadow dip below them.
export function flightShadow(stage, design) {
    const vertexSource = `
precision highp float;
attribute vec3 position;
uniform mat4 world, viewProjection;
uniform float stepSize, amplitude, time;
varying vec2 p;
${waterWaves}
void main() {
    p = position.xz;
    vec4 w = world * vec4(position, 1.);
    if (amplitude > 0.) {
        vec2 cell = w.xz / stepSize;
        vec2 f = fract(cell);
        vec2 anchor = floor(cell) * stepSize;
        float s = stepSize;
        if (f.x + f.y > 1.) {
            anchor += vec2(stepSize);
            s *= -1.;
            f = 1. - f;
        }
        float wave = (1. - f.x - f.y) * waves(anchor)
            + f.x * waves(anchor + vec2(s, 0.)) + f.y * waves(anchor + vec2(0., s));
        w.y += amplitude * wave;
    }
    gl_Position = viewProjection * w;
}`;
    const fragmentSource = `
precision highp float;
varying vec2 p;
uniform float height, sweep;
void main() {
    float x = abs(p.x);
    float body = length(vec2(x * .86, (p.y + .1) * .32)) - .76;
    float wing = max(x - 2.77, abs(p.y + .61 + (x - 1.4) * sweep) - .98 + x * .26);
    float soft = .22 + height * .062;
    float opacity = 1. - smoothstep(-soft, soft, min(body, wing));
    float penumbra = max(0., 1. - dot(p,p) * .079);
    gl_FragColor = vec4(.008, .015, .048, (opacity * .38 + penumbra * .18) * (1. - height / 30.));
}`;
    const mesh = CreateGround('flightShadow', { width: 8, height: 8, subdivisions: 6 }, stage.scene);
    const material = new ShaderMaterial('shadow', stage.scene, { vertexSource, fragmentSource }, {
        attributes: ['position'], needAlphaBlending: true,
        uniforms: ['world', 'viewProjection', 'amplitude', 'stepSize', 'time', 'height', 'sweep']
    });
    material.setFloat('sweep', [.63, -.65, .21][design]);
    material.disableDepthWrite = true;
    mesh.material = material;
    mesh.isPickable = false;
    return mesh;
}
