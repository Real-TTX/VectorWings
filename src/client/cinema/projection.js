// Miniature tactical models for the bridge projector. Animation is evaluated from
// film time, so jumping between shots never leaves staggered timers behind.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Geo, rgb, rng } from '../render/kit.js';

const SKY = '#4deaff', BLUE = '#1c8bff', NAVY = '#1054ae', PALE = '#dbffff';
const AMBER = '#ff8b23', GOLD = '#ffe575', RED = '#fe4332', MINT = '#46ffc7';
const TAU = Math.PI * 2;
const clamp = x => Math.max(0, Math.min(1,x));
const ease = x => { x = clamp(x); return x*x*(3-2*x); };
const phase = x => x - Math.floor(x);
const light = color => [...rgb(color), .55];

function hologram(stage) {
    // All models share this material. Scan lines follow the table's frame, not
    // individual moving pieces. Fresnel highlights keep small silhouettes legible.
    const material = new ShaderMaterial('projection-light', stage.scene, {
        vertexSource: `
            precision highp float;
            attribute vec3 position;
            attribute vec3 normal;
            attribute vec4 color;
            uniform mat4 world;
            uniform mat4 worldViewProjection;
            varying vec4 vColor;
            varying vec3 vPoint;
            varying vec3 vNormal;
            void main() {
                vPoint = (world * vec4(position,1.)).xyz;
                vNormal = normalize(mat3(world)*normal);
                vColor = color;
                gl_Position = worldViewProjection * vec4(position,1.);
            }`,
        fragmentSource: `
            precision highp float;
            varying vec4 vColor;
            varying vec3 vPoint;
            varying vec3 vNormal;
            uniform vec3 eye;
            uniform float time;
            uniform float alarm;
            uniform float power;
            void main() {
                if (power < .005) discard;
                vec3 n = normalize(vNormal);
                float y = vPoint.y - .952;
                float a = atan(vPoint.x,vPoint.z+1.62);
                float band = pow(.5+.5*cos(y*10.2-time*3.1),16.);
                float stripe = sin(y*342. - time*5.8);
                vec3 base = vColor.rgb;
                float gain = 1.;
                float opacity = .92;
                if (vColor.a < .25) {
                    // Ghost of the projector cone and its twelve fine light shafts.
                    float shaft = pow(.5+.5*sin(a*12.+time*.6),19.);
                    opacity = (.18 + .4*shaft) * (1.-smoothstep(.0,.27,y));
                    gain = .9;
                } else if (vColor.a < .75) {
                    gain = 1.18 + .24*cos(a*3.+time*3.);
                    opacity = .97;
                } else {
                    float rim = pow(1.-abs(dot(n,normalize(eye-vPoint))),2.);
                    float key = max(0.,dot(n,normalize(vec3(.4,.8,-.52))));
                    gain = .52 + .52*key + .37*rim + .42*band + .101*stripe;
                    opacity = .85 + .15*rim + .036*stripe;
                }
                base = mix(base,vec3(1.,.28,.13),.18*alarm);
                #ifdef LINEAR_POST
                base *= base;
                #endif
                gl_FragColor = vec4(base * gain * (.78+.22*power),opacity*power);
            }`
    }, { attributes: ['position','normal','color'], uniforms: ['world','worldViewProjection','eye','time','alarm','power'],
        defines: stage.pipeline ? ['#define LINEAR_POST'] : [], needAlphaBlending: true });
    material.forceDepthWrite = true;
    return material;
}

// A band in the local XZ plane, made of separated facets or solid arcs.
function band(g, y, radius, width, color, count = 48, gap = 0, sweep = TAU) {
    for (let i=0; i<count; i++) {
        const a = i * sweep/count, b = (i+1-gap) * sweep/count;
        g.plate([[Math.sin(a)*radius,Math.cos(a)*radius],[Math.sin(b)*radius,Math.cos(b)*radius],
            [Math.sin(b)*(radius-width),Math.cos(b)*(radius-width)],
            [Math.sin(a)*(radius-width),Math.cos(a)*(radius-width)]],.006,color,{y});
    }
}

function emitter(part, accent) {
    const ring = part('range-finder',g => {
        band(g,.008,.599,.009,light(BLUE),64,.14);
        band(g,.013,.55,.013,light(SKY),36,.32);
        for (let j=0; j<4; j++) g.at({ yaw: j*TAU/4 }, m => {
            band(m,.014,.631,.014,light(accent),8,0,.53);
            m.box(0,.022,.609,.048,.01,.024,light(PALE));
        });
    });
    const cone = part('rays',g => g.cylinder(0,.134,0,.578,.268,48,[...rgb(BLUE),.11],
        { radiusTop:.392,capTop:false,capBottom:false }));
    // The models write depth to keep near surfaces readable. Composite the cone
    // last so its transparent skirt never clips the projected scene.
    cone.alphaIndex = 2;
    return t => { ring.rotation.y = t*.34; };
}

function ferry(g, accent = SKY) {
    g.loft([{ z:-.12,w:.124,h:.093 },{ z:.043,w:.131,h:.111 },{ z:.125,w:.063,h:.052 }],6,accent);
    g.box(0,.049,.03,.084,.045,.112,NAVY,{tx:.71,tz:.68,top:PALE});
    g.box(0,.023,.1,.062,.025,.04,light(GOLD));
    for (const s of [-1,1]) {
        g.plate([[s*.04,.07],[s*.14,-.037],[s*.14,-.095],[s*.044,-.068]],.023,BLUE);
        g.box(s*.114,.0,-.045,.047,.045,.141,accent,{top:PALE});
        g.box(s*.114,0,-.13,.027,.029,.039,light(SKY));
    }
}

// In the opening film the first ferry banks away on the false command. In the
// last film the missing ferry returns to the formation as Sola spots it.
function convoy(part, home) {
    const boats = Array.from({length:12},(_,i) =>
        part('ferry-'+i, g => ferry(g,i === 0 ? (home ? MINT : AMBER) : SKY)));
    let globe;
    if (home) {
        globe = part('homeworld',g => {
            g.ico(0,0,0,.245,BLUE,{detail:2,colorAt:(x,y,z) => {
                if (Math.abs(y) > .84) return PALE;
                return Math.sin(x*11+z)*Math.cos(y*7+z*2) + .4*Math.cos(z*10) > .31 ? MINT : NAVY;
            }});
            band(g,0,.294,.008,light(SKY),48,.1);
        });
    }
    return t => {
        if (globe) {
            globe.rotation.set(.28,t*.33,-.28);
            globe.position.y = .308;
        }
        for (let i=0;i<boats.length;i++) {
            const b = boats[i];
            if (home) {
                const arrival = i ? 1 : ease((t-8.2)/1.4);
                const a = i*TAU/12 + t*.49, r = .476 + (1-arrival)*.17;
                b.scaling.setAll(Math.max(.001,arrival*(i ? .434 : .61)));
                b.position.set(Math.sin(a)*r,.319 + Math.cos(a)*.151 + (1-arrival)*.14,Math.cos(a)*r);
                b.rotation.set(.18*Math.sin(a),a+Math.PI/2,.27);
            } else {
                const row = Math.floor(i/3), lane = i%3-1;
                const turn = ease((t-23.55-i*.125)/1.68);
                const a = .45*Math.sin(t*.52) + turn*Math.PI;
                const z = (row - 1.5)*.212 + .04 * Math.sin(t*1.4-row);
                b.scaling.setAll(i === 0 ? .887 : .691);
                b.position.set(lane*.306 + Math.sin(t*.83 + row)*.048,
                    .225 + .078*row + .022*Math.sin(t*2.7+i) + .075*Math.sin(turn*Math.PI), z);
                b.rotation.set(.074*Math.sin(t*1.53+row),Math.PI+a,.18*Math.cos(t*2.11+lane) + .74*Math.sin(turn*Math.PI));
            }
        }
    };
}

function railway(part) {
    const track = part('viaduct',g => {
        for (const side of [-1,1]) {
            g.cylinder(.43*side,.093,0,.183,.183,7,NAVY,{radiusTop:.126,top:BLUE});
            g.cylinder(.437*side,.209,.029,.128,.092,7,BLUE,{radiusTop:.11,top:SKY});
            g.box(0,.265,.071*side,1.097,.025,.023,light(SKY));
            for (let j=-2;j<=2;j++) {
                const x = j*.172;
                g.box(x,.143,side*.052,.023,.22,.022,BLUE);
                g.box(x-.078,.183,.052*side,.018,.137,.018,SKY,{shiftX:.153});
                g.box(x+.078,.183,.052*side,.018,.137,.018,BLUE,{shiftX:-.153});
            }
        }
        for (let j=-10;j<=10;j++) g.box(j*.051,.279,0,.019,.016,.174,BLUE);
    });
    const cars = Array.from({length:5},(_,i) => part('wagon-'+i,g => {
        g.box(0,.028,0,.168,.044,.126,NAVY);
        if (!i) {
            g.box(0,.084,0,.159,.079,.13,SKY,{tx:.75,shiftX:-.016});
            g.box(-.032,.137,0,.091,.056,.127,NAVY,{tx:.87,top:PALE});
            g.box(.001,.131,0,.051,.035,.13,light(GOLD));
            g.box(.078,.062,0,.016,.028,.112,light(AMBER));
            g.cylinder(.034,.143,0,.019,.069,6,BLUE,{top:GOLD});
        } else {
            g.box(0,.087,0,.157,.088,.131,i === 2 ? AMBER : BLUE,{tx:.93,top:i === 2 ? GOLD : SKY});
            for (let j=-2;j<=2;j++) g.box(j*.03,.086,0,.006,.078,.135,i === 2 ? GOLD : SKY);
        }
        for (const side of [-1,1]) g.at({ x:side*.05, pitch:Math.PI/2 },w =>
            w.cylinder(0,0,0,.025,.143,8,light(SKY)));
    }));
    return t => {
        track.rotation.y = .39*Math.sin(t*.52-.98);
        for (let i=0;i<cars.length;i++) {
            const x = phase(t/8.9-.243)*2.12 - .59 - i*.187;
            const size = Math.max(.001,ease((.592-Math.abs(x))/.114));
            cars[i].position.set(x*Math.cos(track.rotation.y),.296,-x*Math.sin(track.rotation.y));
            cars[i].rotation.y = track.rotation.y;
            cars[i].scaling.setAll(size);
        }
    };
}

function tug(part) {
    const pad = part('dock',g => {
        g.cylinder(0,.047,0,.414,.071,8,BLUE,{radiusTop:.491,top:NAVY});
        band(g,.092,.424,.028,light(SKY),20,.12);
        for (let i=0;i<8;i++) g.at({ yaw:i*TAU/8 },a => a.box(0,.087,.445,.069,.096,.041,SKY,{top:GOLD}));
    });
    const tug = part('orbital-tug',g => {
        g.box(0,0,0,.665,.1,.286,BLUE,{tx:.92,tz:.86,top:SKY});
        g.box(.219,.071,0,.192,.117,.213,SKY,{shiftX:-.036,tx:.69,top:PALE});
        g.box(.269,.083,0,.082,.046,.223,NAVY,{shiftX:-.03});
        g.box(-.183,.074,0,.192,.052,.126,NAVY);
        for (const side of [-1,1]) {
            g.box(-.053,.017,.19*side,.476,.084,.117,SKY,{tx:.84,top:PALE});
            g.box(-.305,.013,.19*side,.076,.106,.133,NAVY);
            g.box(-.357,.013,.19*side,.045,.076,.093,light(SKY));
            for (let j=-1;j<=1;j++) g.box(-.168+j*.042,.088,side*.064,.019,.062,.028,BLUE);
            for (const x of [-.143,.143]) g.box(x,-.098,.104*side,.031,.13,.036,BLUE);
        }
        g.box(0,-.145,0,.354,.158,.2,AMBER,{top:GOLD});
        for (let j=-3;j<=3;j++) g.box(j*.047,-.145,0,.018,.132,.209,light(GOLD));
    });
    return t => {
        pad.rotation.y = t*.25;
        const lift = ease((t-10.18)/2.85);
        tug.position.y = .321 + lift*.133 + .016*Math.sin(t*3);
        tug.rotation.set(.08*Math.sin(t*1.7),.68*Math.sin(t*.89-9.16),lift*.09);
    };
}

function city(part) {
    const random = rng(33);
    const town = part('south-terminal', g => {
        g.cylinder(0,.036,0,.465,.05,12,BLUE,{radiusTop:.517,top:NAVY});
        for (let j=0;j<20;j++) {
            const a = (j%10)*TAU/10 + .14;
            const r = j < 10 ? .404 : .252;
            const x = Math.sin(a)*r, z = Math.cos(a)*r;
            const h = .073 + random()*.191 + (j < 10 ? 0 : .085) + z*.102;
            g.box(x,.06+h/2,z,.085,h,.081,BLUE,{tx:.78,top:SKY});
            for(let k=0;k<Math.floor(h/.036)-1;k++) {
                g.box(x,.091+k*.036,z,.048,.009,.085,k%3 === 1 ? PALE : SKY);
            }
            if (j%3 === 0) g.box(x,.066+h,z,.012,.097,.012,light(SKY));
        }
        g.cylinder(0,.286,0,.092,.454,8,SKY,{radiusTop:.037});
        g.cylinder(0,.407,0,.062,.054,8,AMBER,{radiusTop:.144});
        g.cylinder(0,.45,0,.144,.043,8,NAVY,{top:GOLD});
        g.cylinder(0,.497,0,.126,.055,8,AMBER,{radiusTop:.048});
        g.box(0,.546,0,.021,.113,.021,light(GOLD));
        for (let i=0;i<5;i++) g.at({ yaw:i*TAU/5 },b => b.box(0,.111,.285,.019,.016,.359,SKY));
    });
    const ship = part('shuttle',g => ferry(g,PALE));
    const ping = part('broadcast',g => band(g,0,.183,.017,light(GOLD),28,.129));
    return t => {
        const a = t*.77, u = phase(t*.87);
        town.rotation.y = t*.29;
        ship.scaling.setAll(.47);
        ship.position.set(.387*Math.sin(a),.348 + .123*Math.cos(a),.39*Math.cos(a));
        ship.rotation.set(.132,a+Math.PI/2,.27);
        ping.position.y = .495 + .158*u;
        ping.scaling.setAll(.39+u);
    };
}

function archive(part) {
    const towers = part('ice-archive', g => {
        for (const sign of [-1,1]) {
            const x = .29*sign;
            g.cylinder(x,.071,0,.142,.135,8,NAVY,{radiusTop:.115});
            g.cylinder(x,.266,0,.093,.3,10,BLUE);
            for (let i=0;i<6;i++) g.cylinder(x,.151+i*.047,0,.103,.015,10,SKY);
            g.ico(x,.413,0,.092,PALE,{detail:1});
            g.box(x-.078*sign,.292,-.073,.025,.291,.029,AMBER);
            for (let i=0;i<4;i++) g.ico(x + sign*.15,.093,i*.121-.181,.096,SKY,
                { jitter:.16,sy:1.04+.6*Math.sin(i),colorOf:y=> y > .045 ? PALE : BLUE });
        }
        g.box(0,.184,0,.596,.07,.092,NAVY,{top:PALE});
        g.box(0,.181,-.048,.512,.018,.012,SKY);
    });
    const bars = Array.from({length:15},(_,i) => part('voice-'+i,g =>
        g.box(0,0,0,.016,.122,.021,light(i%3 === 0 ? GOLD : AMBER))));
    return t => {
        const a = .42*Math.cos(t*1.14);
        towers.rotation.y = a;
        for (let i=0;i<bars.length;i++) {
            const x = (i-7)*.022;
            bars[i].position.set(x*Math.cos(a),.342,-x*Math.sin(a));
            bars[i].rotation.y = a;
            bars[i].scaling.y = .15 + (1.-.103*Math.abs(i-7)) * Math.abs(.97*Math.sin(t*8+i*1.79) + .52*Math.cos(4.62*t+i*.54));
        }
    };
}

function director(part) {
    const core = part('signal-core',g => g.ico(0,0,0,.124,RED,{detail:1,
        colorAt: (x,y,z) => y>.53 || Math.abs(z)<.115 ? GOLD : x>0 ? AMBER : RED
    }));
    const rings = [0,1,2].map(i => part('gyroscope-'+i, g => {
        const r = .167+i*.063;
        band(g,0,r,.024,i===0 ? light(GOLD) : i===1 ? SKY : BLUE,40,.068);
        for (let j=0;j<4;j++) g.at({yaw:j*TAU/4}, m => {
            m.box(0,0,r-.012,.067,.039,.037,light(i === 2 ? AMBER : PALE));
            m.box(0,0,r+.01,.038,.025,.016,BLUE);
        });
    }));
    return t => {
        const h = .338 + Math.sin(t*2.7)*.013;
        core.position.y = h;
        core.scaling.setAll(.91 + .129*Math.sin(t*6.28));
        core.rotation.set(.25*t,-2.16*t,.51*t);
        for (let i=0;i<rings.length;i++) {
            rings[i].position.y = h;
            rings[i].rotation.set(.46+i*.61+Math.sin(t*1.09+i)*.676,t*(.55+i*.28),i*.19-t*.39);
        }
    };
}

function crater(part) {
    const valley = part('caldera',g => {
        const radial = (a,r,y) => [Math.sin(a)*r,y,Math.cos(a)*r];
        for (let i=0;i<24;i++) {
            const a = i*TAU/24, b = (i+1)*TAU/24;
            const outside = angle => radial(angle,.465+.05*Math.sin(7*angle),.062);
            const lip = angle => radial(angle,.244+.025*Math.cos(5*angle),.228+.045*Math.sin(angle*4));
            const rim = [0,.088,0];
            g.quad(outside(a),outside(b),lip(b),lip(a), i%7===0 ? RED : NAVY,rim);
            g.quad(lip(a),lip(b),radial(b,.17,.112),radial(a,.17,.112),AMBER,[0,.36,0]);
            g.tri(lip(a),lip(b),radial(a,.218,.2),light(GOLD),rim);
        }
        g.cylinder(0,.097,0,.198,.039,16,RED,{top:GOLD});
        g.cylinder(0,.038,0,.43,.048,16,BLUE,{radiusTop:.471,top:NAVY});
    });
    const boats = Array.from({length:12},(_,i) => part('falling-ferry-'+i, g => ferry(g,i ? SKY : AMBER)));
    return t => {
        valley.rotation.y = -.204*t;
        const descend = ease((t-3.68)/12.1);
        for (let i=0; i<boats.length; i++) {
            const a = t*.67 + i*TAU/12;
            const r = .447 - .239*descend + .042*Math.sin(i*7);
            boats[i].position.set(Math.sin(a)*r,.475-.188*descend + .125*i/12 + .023*Math.sin(t*3+i),Math.cos(a)*r);
            boats[i].rotation.set(.27,a+Math.PI/2,.38);
            boats[i].scaling.setAll(i === 0 ? .579 : .368);
        }
    };
}

const MODELS = {
    fleet: part => convoy(part,false),
    train: railway,
    cargo: tug,
    city,
    archive,
    core: director,
    crater,
    home: part => convoy(part,true)
};

export class Projection {
    constructor(stage, projection) {
        this.root = new TransformNode('projection-'+projection,stage.scene);
        this.root.position.set(0,.952,-1.62);
        this.camera = stage.camera;
        this.material = hologram(stage);
        const part = (name,draw) => {
            const g = new Geo({vary:0});
            draw(g);
            const mesh = g.build('holo-'+name,stage.scene,this.material);
            mesh.parent = this.root;
            mesh.alphaIndex = 1;
            return mesh;
        };
        this.pulse = emitter(part,projection === 'home' ? MINT : AMBER);
        this.animate = MODELS[projection](part);
        this.tick(0,0,1);
    }

    tick(t,alarm,power) {
        this.pulse(t);
        this.animate(t);
        this.material.setVector3('eye',this.camera.position);
        this.material.setFloat('time',t);
        this.material.setFloat('power',power);
        this.material.setFloat('alarm',alarm);
    }

    dispose() {
        this.root.dispose();
        this.material.dispose();
    }
}
