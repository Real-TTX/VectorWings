// One transparent draw per ship. Vertex rows along the jets and wingtip
// vortices let them bend and twist without updating buffers during flight.
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Constants } from '@babylonjs/core/Engines/constants.js';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { waterWaves } from './stage.js';

const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec2 uv, uv2;
uniform mat4 worldView, projection;
uniform float time, power, radius, bank, turn, surge;
varying vec2 vUV;
varying float vKind, vPhase, vPulse;

vec3 ribbonSide(vec3 axis, vec3 base) {
    vec3 side = cross(axis, base);
    return dot(side,side) < .00001 ? vec3(1.,0.,0.) : normalize(side);
}

// Keep the pulse ring centred on the bending wake throughout a turn.
vec3 jetOffset(float t, float phase, float reach) {
    float a = t * 9. - time * 10. + phase;
    float x = .011 * sin(a) - turn * .047;
    float y = .007 * cos(a) - .047;
    vec3 bend = worldView[0].xyz * x + worldView[1].xyz * y;
    return (bend * t - worldView[2].xyz) * (t * reach);
}

void main() {
    float t = uv.y, kind = uv2.x;
    float boost = max(power, 0.), brake = max(-power * 2., 0.);
    float phase = position.x * 4.7;
    float pulse = .68 * sin(11. * time + phase) + .32 * sin(28. * time + phase * 1.7);
    vec3 base = (worldView * vec4(position, 1.)).xyz;
    vec3 axis = -worldView[2].xyz;
    vec3 right = worldView[0].xyz, up = worldView[1].xyz;
    float scale = length(axis);
    // Keep the tip clear of the near plane during close camera passes.
    float limit = max(.01, .86 * (base.z - .4) / max(.001, -axis.z));
    float reach = (2.43 + radius * 2.4 + boost * 2.55 + surge * .81 - 1.92 * brake) * (1. + pulse * .064);
    reach = min(reach, limit);
    vec3 p = base;
    if (kind < .5) {
        p += jetOffset(t, phase, reach);
        float width = .64 + .36 * smoothstep(0., .12, t);
        p += ribbonSide(axis, base) * uv.x * radius * (1.56 + .25 * boost + .19 * surge) * scale * width;
    } else if (kind < 1.5) {
        // The small corona still reads in a completely axial rear view.
        p.xy += vec2(uv.x, t * 2. - 1.) * radius * scale * (.92 + .28 * boost + .13 * pulse);
    } else if (kind < 2.5) {
        // A compression ring rides the front of a fresh burst of thrust.
        vec2 q = vec2(uv.x, t * 2. - 1.);
        p += jetOffset(.12 + (1. - surge) * .75, phase, reach);
        p += (right * q.x + up * q.y) * radius * (2.31 - 1.17 * surge) * min(1., surge * 9.);
    } else {
        // Counter-rotating filaments at the tips. Their centres start at the
        // actual wing lights and diverge gradually, never crossing the fuselage.
        float signX = sign(position.x);
        float curl = time * 8. - 12. * t + uv2.y * 3.14159;
        float arc = t * t * (bank + .37 * boost);
        float reachTip = min(limit, 1.67 + 3.6 * boost + 2.45 * bank);
        float twist = (.027 + t * .19) * t;
        float x = signX * (.22 * arc + twist * cos(curl)) - .83 * turn * arc;
        float y = .14 * arc + twist * sin(curl);
        p += axis * (reachTip * t) + right * x + up * y;
        float wind = min(1., (boost + max(0., bank - .2)) * 18.);
        p += ribbonSide(axis, base) * uv.x * scale * (.079 + t * .045) * (1. - .43 * uv2.y) * wind;
    }
    gl_Position = projection * vec4(p, 1.);
    vUV = uv;
    vKind = kind + uv2.y;
    vPhase = phase;
    vPulse = pulse;
}`;

const fragmentSource = `
precision highp float;
uniform float time, power, bank, surge;
uniform vec3 accent;
varying vec2 vUV;
varying float vKind, vPhase, vPulse;

void main() {
    float t = vUV.y;
    float edge = abs(vUV.x);
    float boost = max(power, 0.);
    float brake = max(-power * 2., 0.);
    vec3 light;
    float opacity = 0.;
    if (vKind < .5) {
        // A train of hot diamonds expands inside the cobalt sheath. Offset
        // each jet so even the four outlets on the Bastion breathe separately.
        float flow = t * (3.4 + boost) - time * 3.17 + vPhase;
        float cell = 1. - abs(fract(flow) * 2. - 1.);
        float taper = max(.023, 1. - .977 * t);
        float w = edge / taper;
        float envelope = .33 + .127 * cell + .017 * vPulse;
        float core = 1. - smoothstep(.025, .09 + .24 * cell, w);
        float hot = 1. - smoothstep(.08, .23, abs(fract(flow) - .5) + .79 * w);
        float skin = 1. - smoothstep(envelope - .08, envelope, w);
        float halo = 1. - smoothstep(.1, .95, edge + t * .71);
        float rim = 1. - smoothstep(.02, .09, abs(w - envelope));
        float fade = 1. - smoothstep(.35, 1., t);
        float tongue = 1. - smoothstep(.29, .75, t - .08 * cell);
        light = vec3(.002,.07,.29) * halo + vec3(.009,.17,.92) * skin * fade;
        light += vec3(.002,.61,.51) * skin * tongue + vec3(.008,.33,.62) * rim * fade;
        light += vec3(.4,1.68,.54) * (core * (.44 + .55 * tongue) + hot * 2.3) * fade;
        light *= (1. + .24 * boost + .33 * surge - .34 * brake + .06 * vPulse);
        opacity = (.91 * skin + .06 * halo) * fade;
    } else if (vKind < 1.5) {
        vec2 q = vec2(vUV.x, t * 2. - 1.);
        float d = dot(q,q);
        float flare = max(0., 1. - d);
        float centre = 1. - smoothstep(0., .18, d);
        light = (vec3(.01,.23,.69) * flare * flare * flare + vec3(.27,.75,.66) * centre)
            * (.76 + .47 * boost + .36 * surge + .19 * vPulse - .42 * brake);
    } else if (vKind < 2.5) {
        float d = length(vec2(vUV.x, t * 2. - 1.));
        float wave = 1. - smoothstep(.025,.16,abs(d - .76));
        light = vec3(.042,.68,1.32) * wave * surge;
    } else {
        float wind = clamp(boost + .72 * smoothstep(.2, 1., bank), 0., 1.) * (1. - .6 * brake);
        float strand = 1. - smoothstep(.04, .72, edge);
        float steam = (1. - t) * wind * (.73 + .18 * sin(t * 19. - time * 13. + vPhase));
        vec3 color = vKind < 3.5 ? vec3(.36,.88,1.) : mix(vec3(.23,.52,.94), accent, .45) * .57;
        light = color * strand * steam;
        opacity = .23 * strand * steam;
    }
    gl_FragColor = vec4(light, opacity);
}`;

export function propulsion(stage, ship) {
    const data = new VertexData();
    data.positions = []; data.uvs = []; data.uvs2 = []; data.indices = [];
    function ribbon(origin, kind, rows, strand = 0) {
        for (let i = 0; i <= rows; i++) {
            const base = data.positions.length / 3;
            for (const x of [-1, 1]) {
                data.positions.push(origin.x, origin.y, origin.z);
                data.uvs.push(x, i / rows);
                data.uvs2.push(kind, strand);
            }
            if (i < rows) data.indices.push(base, base + 1, base + 3, base, base + 3, base + 2);
        }
    }
    for (const engine of ship.engines) {
        ribbon(engine, 0, 9);
        ribbon(engine, 1, 1);
        ribbon(engine, 2, 1);
    }
    for (const tip of ship.wingtips) {
        ribbon(tip, 3, 14);
        ribbon(tip, 3, 14, 1);
    }
    const mesh = new Mesh('exhaust', stage.scene);
    data.applyToMesh(mesh);
    // The CPU vertices sit at the outlets. Include full boost so a teammate's
    // wake stays visible while its hull passes out of frame.
    mesh.getBoundingInfo().reConstruct(new Vector3(-5, -2, -11), new Vector3(5, 2, 0));
    mesh.isPickable = false;
    const material = new ShaderMaterial('ion', stage.scene, { vertexSource, fragmentSource }, {
        attributes: ['position', 'uv', 'uv2'],
        uniforms: ['worldView', 'projection', 'time', 'power', 'radius', 'bank', 'turn', 'surge', 'accent'],
        needAlphaBlending: true
    });
    material.setFloat('radius', ship.nozzleRadius);
    material.setFloat('turn', 0).setFloat('surge', 0);
    material.setColor3('accent', Color3.FromHexString(ship.accent));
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
