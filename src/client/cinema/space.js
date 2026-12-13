import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Geo, rng } from '../render/kit.js';
import { ShipView } from '../render/actors.js';
import { ferry } from '../convoy.js';
import { planetSurface } from '../overworld.js';
import { LEVELS } from '../level.js';

const { sin, cos, PI, max, min } = Math;
const v = (...args) => new Vector3(...args);
const smooth = x => (x = max(0, min(1, x)), x * x * (3 - 2 * x));

function globe(stage, index) {
    const { key, seed } = LEVELS.missions[max(0, index - 1)];
    const mat = new ShaderMaterial('terminator', stage.scene, {
        vertexSource: `
            precision highp float;
            attribute vec3 position;
            attribute vec4 color;
            uniform mat4 worldViewProjection;
            uniform mat4 world;
            varying vec3 surface, terrain, ray;
            uniform vec3 eye;
            void main(){
                vec3 p = (world * vec4(position,1.)).xyz;
                surface = mat3(world)*position;
                terrain = color.rgb;
                ray = eye - p;
                gl_Position = worldViewProjection * vec4(position,1.);
            }`,
        fragmentSource: `
            precision highp float;
            varying vec3 surface, terrain, ray;
            uniform vec3 rim;
            uniform float clouds;
            float hash(vec2 p) {
                vec3 h = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
                h += dot(h,h.yzx + 33.33);
                return fract((h.x+h.y)*h.z);
            }
            float noise(vec2 p) {
                vec2 i = floor(p), f = fract(p);
                f = f*f*(3.-2.*f);
                return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                           mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
            }
            void main(){
                vec3 n = normalize(surface);
                float sun = dot(n, normalize(vec3(-.83,.47,.45)));
                float air = 1. - max(0., dot(n, normalize(ray)));
                vec3 twilight = vec3(.032,.036,.13) + .13 * terrain;
                vec2 p = vec2(n.x-.27*n.z,n.y+.16*n.x);
                p = vec2(5.,12.)*p;
                p.y += noise(p*.82)*1.6;
                float field = .51*noise(p) + .28*noise(p*2.7) + .15*noise(p*6.) + .06*noise(p*16.);
                float veil = clouds * (smoothstep(.59,.68,field)*.55 + smoothstep(.69,.74,field)*.4);
                vec3 land = mix(terrain*(.78 + field*.34),vec3(.88,.96,1.),veil);
                vec3 c = mix(twilight, land * (.65 + .44*sun), smoothstep(-.24,.31,sun));
                c += (rim * pow(air, 2.) + vec3(.9,.95,1.) * pow(air, 9.)) * (.6 + .5*sun);
                c += vec3(.23,.095,.07) * (1.-smoothstep(.0,.18,abs(sun)));
                gl_FragColor = vec4(c,1.);
            }`
    }, { attributes: ['position','color'], uniforms: ['worldViewProjection','world','eye','rim','clouds'] });
    mat.setFloat('clouds', key === 'orbit' ? 0 : key === 'caldera' ? .26 : .96);
    mat.setColor3('rim', Color3.FromHexString(['desert','caldera'].includes(key) ? '#ff8b57' : '#46b3ff'));
    return planetSurface(key, seed, 121, 4).build('horizon', stage.scene, mat);
}

function streaks(stage) {
    const lines = new Geo({ vary: 0 }), random = rng(713);
    for (let i = 0; i < 160; i++) {
        const a = i * 2.4, r = 6 + random() * 40;
        lines.box(cos(a) * r, sin(a) * r, random() * 132, .025, .025, 2 + random() * 13, i % 4 ? '#9cdaff' : '#fff3be');
    }
    const mesh = lines.build('star-streaks', stage.scene, stage.glowMaterial('#ffffff', 1.45));
    stage.addGlow(mesh);
    return mesh;
}

// All distances in exterior shots are relative to the lead ship. Background stays
// loaded through interior cuts so it can also be seen through the bridge windows.
export class Space {
    constructor(stage, index, script, design) {
        this.stage = stage;
        this.index = index;
        const sky = new StandardMaterial('deepSpace', stage.scene);
        sky.disableLighting = true;
        sky.emissiveColor = new Color3(.85, .86, 1);
        sky.diffuseTexture = new Texture('img/nebula.jpg', stage.scene);
        this.sky = CreatePlane('starfield', { size: 1 }, stage.scene);
        this.sky.material = sky;
        this.sky.parent = stage.camera;
        this.sky.position.z = 1200;
        this.sky.isPickable = false;
        this.planet = globe(stage, index);
        const cameras = script.shots.map(s => s.camera);
        this.fleet = cameras.includes('convoy') ? Array.from({ length: 12 }, () => ferry(stage)) : [];
        this.pilots = cameras.some(c => ['launch','home','orbit','escort'].includes(c)) ?
            [design, 2, 1, 0].map((ship, slot) => new ShipView(stage, ship, slot, { shadow: false })) : [];
        this.lines = cameras.includes('launch') ? streaks(stage) : null;
    }

    frame(camera, u, time) {
        const convoy = ['convoy','turn','escort','home'].includes(camera);
        const fly = ['launch','home','orbit','escort'].includes(camera);
        this.pilots.forEach(p => p.setVisible(fly));
        this.fleet.forEach(f => f.setEnabled(convoy));
        this.lines?.setEnabled(false);
        if (!convoy && !fly) return false;

        const portrait = innerWidth < innerHeight;
        if (camera === 'convoy' || camera === 'turn') {
            const turn = camera === 'turn';
            this.fleet.forEach((f,i) => {
                const row = Math.ceil(i / 2), side = i % 2 ? -1 : 1;
                // Stagger the recall through the entire formation.
                const a = turn ? PI * smooth(u * 1.33 - i * .077) : 0;
                f.position.set(side * row * 11 + 10 * (1 - cos(a)), sin(i * 5 + time) * .6 + row * 2.1 - a * 2,
                    row * 18 + 10 * sin(a));
                f.rotation.set(.13 * sin(a), a - .16, -.73 * sin(a) + .035 * cos(i + time));
            });
            this.stage.view(turn ? v(15 - 9*u, 7 - u*2, -25) : v(-16 + u*10, 4 + 5*u, -13 - 21*u),
                v(turn ? 16*u : -1, turn ? -u*6 : 1.2, 1), .13 - u * .14, portrait ? .94 : .74);
        } else {
            const launch = camera === 'launch', home = camera === 'home', escort = camera === 'escort';
            const signal = this.index === 6 && launch;
            const warp = launch ? smooth((u - .55) * 2.3) : 0;
            const offsets = [[0,0,0],[-8,2,10],[9,1,13],[-2,5,21]];
            this.pilots.forEach((p,i) => {
                const [x,y,z] = offsets[i];
                const dash = launch ? max(0, u - .56 + i * .055) : 0;
                const bank = signal && !i ? -.62 * sin(4*PI*min(1,u/.62)) : .18 * sin(time*1.6 + i);
                p.place(v(x + sin(time+i)*.45, y + sin(time*1.6+i*2)*.34 + 8*dash*dash, z + 650*dash**3),
                    -.045 * sin(time + i), -.03 - dash * .13, bank, null, .35 + .65*warp);
            });
            this.fleet.forEach((f,i) => {
                f.setEnabled(home || (escort && i < 2));
                f.position.set((i % 2 ? -1 : 1) * (14 + (i % 3) * 7), -2 + (i % 4) * 3, 26 + 15*i + u*7);
                f.rotation.set(0, -.11, sin(time+i)*.08);
            });
            if (launch) {
                this.stage.view(v(-5*(1-u)**2, 2.6 - u*2.7, -8 - 7*u), v(0, 1.4 + warp, 2 + warp*29),
                    -.21*(1-u), (portrait ? .97 : .77) + warp*.28);
                this.lines.setEnabled(warp > 0);
                this.lines.position.z = 112 - (warp*290 % 132) - 78 * smooth(warp*5);
            } else {
                const d = home ? 13 + 36 * smooth(u) : 12;
                this.stage.view(v(home ? -10 + 16*u : -19 + 14*u, 4 + 8*u, home ? -d : 5 - 24*u),
                    v(1, home ? 4.5 : 1.1, home ? 15 : 4), .16 - u*.24, portrait ? 1 : .79);
            }
        }
        return true;
    }

    background(t, outside) {
        const camera = this.stage.camera;
        const size = 2600 * Math.tan(camera.fov / 2) * max(innerWidth/16, innerHeight/9) / min(innerWidth,innerHeight);
        this.sky.scaling.set(16*size,9*size,1);
        this.sky.position.x = size * sin(t*.18) * .4;
        this.planet.position.set(outside ? 72 - 7*sin(t*.4) : 83, outside ? -119 : -100, 207);
        this.planet.rotation.set(.12, .028*t, -.43);
        this.planet.material.setVector3('eye', camera.position);
    }

    dispose() {
        this.sky.dispose(false,true);
        this.planet.dispose(false,true);
        this.pilots.forEach(p => p.dispose());
        this.fleet.forEach(f => f.dispose());
        this.lines?.dispose();
    }
}
