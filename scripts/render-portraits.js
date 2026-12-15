// Film close-ups for the in-flight portrait animation. Every frame is a fresh
// 3D pose of the skeleton, jaw, brows, eyelids and gaze, lit in camera space.
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Color4 } from '@babylonjs/core/Maths/math.color.js';
import { CrewMember } from '../src/client/cinema/crew.js';

const cell = 128;
const canvas = document.createElement('canvas');
canvas.width = canvas.height = cell * 3;
const engine = new Engine(canvas, true, { alpha: true, preserveDrawingBuffer: true });
engine.setSize(cell * 3, cell * 3);
const scene = new Scene(engine);
scene.clearColor = new Color4(0,0,0,0);
const camera = new FreeCamera('lens', new Vector3(0,1.55,-2.15), scene);
camera.minZ = .1;
camera.fov = .374;
const vertexSource = `
precision highp float;
attribute vec3 position, normal;
attribute vec4 color;
uniform mat4 world, worldViewProjection;
varying vec3 paint;
void main() {
    gl_Position = worldViewProjection * vec4(position,1.);
    vec3 n = normalize(mat3(world)*normal);
    vec3 p = (world * vec4(position,1.)).xyz;
    float key = max(0.,dot(n,normalize(vec3(.66,.65,-.62))));
    float blue = max(0.,dot(n,normalize(vec3(-.86,.34,.61))));
    float rim = pow(1.-clamp(-n.z,0.,1.),3.);
    vec3 sun = vec3(1.,.72,.38);
    vec3 ice = vec3(.33,.64,1.);
    paint = color.rgb * (vec3(.61,.65,.79) + vec3(.62,.53,.42)*key);
    paint += ice * (.26*blue + .32*rim*max(-n.x,0.));
    paint += sun * (.56*max(0.,n.x+.43*n.y)*rim + .16*max(n.y,0.));
    paint += ice*.12*max(-n.y,0.);
    // Soft shoulder for white fur without losing the angular facets.
    vec3 excess = max(paint - .83, vec3(0.));
    paint = min(paint,vec3(.83)) + .17*(1.-exp(-excess*5.9));
    paint *= .73 + .27*smoothstep(1.13,1.46,p.y);
}`;
const fragmentSource = `
precision highp float;
varying vec3 paint;
void main(){ gl_FragColor=vec4(paint,1.); }`;
const flat = new ShaderMaterial('portrait', scene, {vertexSource, fragmentSource}, {
    attributes: ['position','normal','color'], uniforms: ['world','worldViewProjection']
});
const stage = { scene, flat, unlit: flat };
const sheet = document.createElement('canvas');
sheet.width = cell*8;
sheet.height = cell*6;
const ctx = sheet.getContext('2d');
ctx.imageSmoothingQuality = 'high';

// Frames 0–8 look around, 9–11 blink, then six frames per expression.
function pose(pilot, i) {
    const u = (i % 6) / 5;
    let look = 0, tilt = -.015, roll = 0, mood = 'calm', talk = 0, blink = 1;
    if (i <= 8) {
        look = (i-4) * .112;
        roll = -look*.18;
        tilt += look*.1;
    } else if (i <= 11) {
        blink = [ .6, .28, 0 ][i-9];
        tilt -= .04 * (1-blink);
    } else if (i <= 17) {
        mood = 'angry';
        roll = -.24*u;
        tilt += .23*u;
        look = -.19*u;
        blink = 1-u;
        talk = u*.82;
    } else if (i <= 23) {
        talk = u;
        tilt += .1*u;
        look = -.15*u;
        roll = .065*u;
    } else if (i <= 29) {
        mood = 'concerned';
        talk = .12+.27*u;
        look = -.35+.6*u;
        tilt -= .055;
        roll = .2*u-.1;
    } else if (i <= 35) {
        mood = 'happy';
        talk = .51*u;
        tilt += .17*u;
        roll = -.15*u;
        look = .17*u;
    } else if (i <= 41) {
        mood = 'angry';
        tilt -= .21*u;
        look += .34*u;
        roll = .11*u;
    } else {
        tilt += (u-.5)*.62;
        look += .12;
    }
    const time = blink < 1 ? 1.57 + blink / 11 : .48;
    pilot.pose(time - pilot.phase, { mood, look, tilt, talk });
    pilot.head.rotation.z += roll;
}

export async function render(key) {
    const pilot = new CrewMember(stage, key);
    pilot.root.rotation.y = -.38;
    camera.setTarget(new Vector3(.045, key === 'sola' || key === 'nima' ? 1.66 : 1.627, 0));
    ctx.clearRect(0,0,sheet.width,sheet.height);
    await scene.whenReadyAsync();
    for (let i=0; i<48; i++) {
        pose(pilot,i);
        scene.render();
        ctx.drawImage(canvas, i%8*cell, Math.floor(i/8)*cell, cell, cell);
    }
    pilot.dispose();
    return sheet.toDataURL('image/webp', .84);
}
