// Command bridge. Measurements are in metres, with the crew looking down -Z.
// Static parts share a hull mesh. The illuminated instruments share one shader.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Geo, rgb } from '../render/kit.js';

const BLACK = '#080f22', INK = '#122039', BLUE = '#263d61', STEEL = '#506887';
const SILVER = '#98acc9', WHITE = '#d7e4f6', AMBER = '#fe7c26';
const AQUA = '#63f9ff', ICE = '#bcefff', AZURE = '#2785ff', SUN = '#ff992a';
const Z_TABLE = -1.62, TAU = Math.PI * 2;

// The fourth colour channel selects the timing circuit of the lamps, not opacity.
const running = color => [...rgb(color), .15];
const warning = color => [...rgb(color), .4];
const scope = color => [...rgb(color), .65];
const signal = color => [...rgb(color), .85];

function lamps(stage) {
    return new ShaderMaterial('bridge-illumination', stage.scene, {
        vertexSource: `
            precision highp float;
            attribute vec3 position;
            attribute vec4 color;
            uniform mat4 worldViewProjection;
            varying vec4 vColor;
            varying vec3 vPoint;
            void main() {
                vColor = color;
                vPoint = position;
                gl_Position = worldViewProjection * vec4(position,1.);
            }`,
        fragmentSource: `
            precision highp float;
            varying vec4 vColor;
            varying vec3 vPoint;
            uniform float time;
            uniform float alarm;
            uniform float power;
            void main() {
                float id = vColor.a;
                vec3 light = vColor.rgb;
                float gain = 1.;
                if (id < .25) {
                    float f = fract(.58*time + abs(vPoint.x)*.59 - vPoint.z*.23);
                    gain = .31 + .74*smoothstep(.35,1.,f);
                } else if (id < .5) {
                    float pulse = .5 + .5*sin(6.6*time);
                    light = mix(light,vec3(1.,.11,.025),alarm);
                    gain = mix(.94,.58 + pulse*.79,alarm);
                } else if (id < .75) {
                    float phase = atan(vPoint.x,vPoint.z+1.62);
                    float sweep = fract(phase*.15915 - time*.19);
                    gain = .43 + .82*smoothstep(.36,1.,sweep);
                } else if (id < .95) {
                    float seed = floor(vPoint.x * 17.) + floor(vPoint.y * 13.);
                    gain = .18 + .92*smoothstep(-.4,.15,sin(time*(4.+sin(seed)) + seed*4.62));
                }
                gl_FragColor = vec4(light * gain * (.065+.935*power),1.);
            }`
    }, { attributes: ['position','color'], uniforms: ['worldViewProjection','time','alarm','power'] });
}

function assembly(g, l, pose, draw) {
    g.at(pose, a => l.at(pose, b => draw(a,b)));
}

// Keep the centre clear for the exterior scene. Reflections of the light strips
// slide along the outer edges of the glass as the camera moves between seats.
function glazing(stage, parent) {
    const glass = new ShaderMaterial('bridge-glazing', stage.scene, {
        vertexSource: `
            precision highp float;
            attribute vec3 position;
            uniform mat4 worldViewProjection;
            varying vec2 uv;
            void main() {
                uv = position.xy;
                gl_Position = worldViewProjection * vec4(position,1.);
            }`,
        fragmentSource: `
            precision highp float;
            varying vec2 uv;
            uniform float viewX;
            uniform float power;
            uniform float alarm;
            void main() {
                float x = abs(uv.x + .14 * viewX);
                float edge = smoothstep(2.42,3.25,uv.y) + 1. - smoothstep(.7,1.08,uv.y);
                float bar = x + .56*uv.y;
                float strip = (1. - smoothstep(.038,.063,abs(bar-3.94)))
                            + (1. - smoothstep(.008,.022,abs(bar-3.79)));
                float reflection = (.16*edge + (.056+.18*strip)*smoothstep(2.06,3.04,x)) * power;
                gl_FragColor = vec4(mix(vec3(.14,.55,1.),vec3(1.,.21,.09),alarm),reflection);
            }`
    }, { attributes: ['position'], uniforms: ['worldViewProjection','viewX','power','alarm'], needAlphaBlending: true });
    glass.alphaMode = 1;
    glass.disableDepthWrite = true;
    const pane = new Geo();
    pane.quad([-5,.69,2.7],[5,.69,2.7],[5,3.21,2.7],[-5,3.21,2.7],WHITE,[0,1,3]);
    pane.build('bridge-viewport',stage.scene,glass).parent = parent;
    return glass;
}

// Horizontal annular segment with an optional gap between neighbouring facets.
function arc(g, cx, y, cz, r, width, n, color, gap = 0, from = 0, sweep = TAU) {
    const point = (a, radius) => [cx + Math.sin(a) * radius, y, cz + Math.cos(a) * radius];
    const inside = [cx, y - 1, cz];
    for (let i = 0; i < n; i++) {
        const a = from + (i + gap / 2) * sweep / n, b = from + (i + 1 - gap / 2) * sweep / n;
        g.quad(point(a,r), point(b,r), point(b,r-width), point(a,r-width), color, inside);
    }
}

// A different telemetry readout at each crew position. The calling transform also
// turns this layout upright for the two wall instruments.
function telemetry(l, index) {
    const accent = index % 2 ? AQUA : AZURE;
    const tile = (x,z,w,h,color) => l.quad([x-w/2,0,z-h/2],[x+w/2,0,z-h/2],
        [x+w/2,0,z+h/2],[x-w/2,0,z+h/2],color,[0,-1,0]);
    tile(0,-.139,.58,.009,accent);
    tile(.231,-.119,.09,.009,SUN);
    if (index % 2) {
        for (const r of [.107,.068,.028]) arc(l,-.117,0,.013,r,.006,24,accent);
        tile(-.117,.013,.25,.006,AQUA);
        tile(-.117,.013,.006,.24,AQUA);
        tile(-.065,.077,.022,.017,signal(SUN));
        tile(-.159,-.034,.018,.018,ICE);
    } else {
        for (let i = 0; i < 17; i++) {
            const h = .028 + .08 * (1 + Math.cos(i*.72 + index)) * .7;
            tile(-.268 + i*.015,.086 - h*.5,.009,h, i === 9 ? SUN : running(AQUA));
        }
        tile(-.15,.106,.266,.007,AZURE);
        tile(-.149,-.089,.265,.008,AQUA);
    }
    for (let i = 0; i < 6; i++) {
        const z = i * .034 - .073, w = .094 + .08 * (.5 + .5*Math.sin(i * 3.8 + index));
        tile(.058 + w/2,z,w,.012,i === 2 ? ICE : AZURE);
        tile(.264,z,.027,.013,signal(i === 3 ? SUN : AQUA));
    }
}

function consoleBay(g, l, index) {
    // All keys and paddles stay at or below .92 for the pilot's hand contact.
    g.box(0,.35,0,1.24,.7,.5,INK,{ tx: .82, tz: .63 });
    g.box(0,.15,0,1.36,.27,.54,BLUE,{ tx:.9, top:STEEL });
    g.box(0,.625,0,1.17,.23,.39,STEEL,{tx:1.28,tz:1.5});
    g.box(0,.77,0,1.59,.18,.64,BLUE,{top:SILVER,tx:1.01,tz:1.09});
    g.box(0,.851,0,1.58,.082,.66,STEEL,{top:INK,tx:.975,tz:.95});
    g.box(0,.896,.005,.694,.018,.387,BLACK,{top:'#061d39'});
    l.at({ y:.906, z:.005 }, a => telemetry(a,index));
    // Keyboard, volume sliders and the two manual steering grips.
    for (const side of [-1,1]) {
        g.box(.491*side,.897,0,.24,.016,.42,BLACK);
        for (let i=0;i<3;i++) for (let j=0;j<3;j++) {
            const x = .49*side + .065*(j-1), z = .018 + .067*i;
            g.box(x,.91,z,.056,.014,.052,BLUE);
            l.box(x,.918,z,.043,.003,.026,i === 0 && j === 0 ? SUN : j === 1 ? signal(AQUA) : AZURE);
        }
        for (let j = 0; j < 3; j++) {
            const x = side * .49 + (j-1)*.063;
            l.box(x,.907,-.111,.013,.002,.112,running(AQUA));
            g.box(x,.914,-.093 + Math.cos(j+index) * .028,.04,.011,.029,SILVER);
        }
        g.box(side*.676,.902,0,.074,.029,.42,STEEL,{tx:.74,top:SILVER});
        l.box(side*.676,.917,-.143,.031,.004,.09,SUN);
        g.box(side*.52,.405,-.23,.077,.46,.075,SILVER,{shiftX:side*.12});
        for (let j=0;j<5;j++) {
            g.box(side*(.21 + j*.048),.39,-.235,.026,.148,.029,BLACK,{shiftX:.036*side});
        }
        g.box(side*.663,.773,-.345,.147,.117,.037,BLACK);
        l.box(side*.663,.775,-.365,.086,.036,.009,warning(SUN));
    }
    g.box(0,.777,-.347,1.09,.106,.034,BLACK);
    l.box(0,.785,-.366,.89,.018,.006,warning(AQUA));
    for (let j=0;j<9;j++) l.box((j-4)*.105,.748,-.366,.076,.011,.005,running(AZURE));
    g.box(0,.884,.284,1.45,.052,.082,SILVER,{top:WHITE});
    g.box(0,.885,-.278,1.45,.052,.08,BLUE);
    l.box(0,.912,-.277,.68,.004,.013,AQUA);
}

function controls(g,l) {
    g.box(0,.69,-.8,6.34,.16,.34,INK);
    for (const [i,x] of [-2.4,-.8,.8,2.4].entries()) {
        assembly(g,l,{ x,z: Math.abs(x) > 1 ? -.972 : -.76 },(a,b) => consoleBay(a,b,i));
    }
    for (const side of [-1,1]) {
        g.box(side*1.6,.793,-.864,.116,.208,.828,INK,{top:SILVER,tx:.84,tz:.89});
        g.box(side*3.22,.727,-.975,.107,.342,.697,SILVER,{tx:.85});
        l.box(side*3.22,.901,-.975,.055,.006,.42,warning(AQUA));
    }
}

function holoTable(g,l) {
    const cylinder = (geo,y,r,h,top,color) => geo.cylinder(0,y,Z_TABLE,r,h,48,color,{radiusTop:top});
    cylinder(g,.055,.72,.11,.633,STEEL);
    cylinder(g,.124,.58,.046,.56,BLACK);
    cylinder(l,.152,.532,.035,.532,warning(AZURE));
    cylinder(g,.401,.545,.463,.392,INK);
    cylinder(g,.625,.405,.16,.63,STEEL);
    cylinder(g,.732,.65,.094,.807,BLUE);
    cylinder(l,.788,.818,.04,.835,scope(AQUA));
    cylinder(g,.852,.835,.09,.85,INK);
    cylinder(g,.903,.85,.042,.834,SILVER);
    cylinder(g,.931,.793,.032,.786,BLACK);
    for (let j=0;j<12;j++) assembly(g,l,{z:Z_TABLE,yaw:j*TAU/12},(a,b) => {
        a.box(0,.373,.522,.141,.466,.056,STEEL,{shiftZ:-.147,tx:.75});
        a.box(0,.647,.424,.129,.19,.072,SILVER,{shiftZ:.213,tx:1.86});
        b.box(0,.414,.52,.028,.157,.021,AZURE,{shiftZ:-.05});
        a.box(0,.847,.831,.071,.097,.022,STEEL);
        b.box(0,.853,.847,.037,.036,.014,j%3===0 ? SUN : scope(AQUA));
    });
    arc(l,0,.949,Z_TABLE,.777,.024,48,scope(AQUA),.09);
    arc(l,0,.949,Z_TABLE,.71,.043,84,scope(AZURE),.36);
    arc(l,0,.949,Z_TABLE,.628,.006,60,AQUA);
    arc(l,0,.949,Z_TABLE,.466,.008,48,scope(AZURE),.13);
    arc(l,0,.949,Z_TABLE,.235,.009,36,scope(AQUA),.15);
    for (let i=0;i<4;i++) arc(l,0,.949,Z_TABLE,.667,.012,6,SUN,0,TAU*i/4,.24);
}

// The viewport is deliberately open through the middle. Recessed ribs, glazing
// seals and navigation marks hug its edges, keeping the actors against the sky.
function viewport(g,l) {
    g.box(0,.29,2.77,11.44,.58,.52,BLUE);
    g.box(0,.596,2.6,11.3,.114,.48,STEEL,{tx:.99,top:SILVER});
    g.box(0,.681,2.636,11.33,.066,.244,BLACK);
    g.box(0,3.54,2.73,11.46,.44,.55,BLUE);
    g.box(0,3.296,2.67,11.46,.114,.42,SILVER);
    g.box(0,3.212,2.66,11.4,.076,.25,BLACK);
    for (let j=-4;j<=4;j++) {
        const x = j * 1.214;
        g.box(x,.332,2.487,1.187,.345,.129,STEEL,{tx:.88});
        g.box(x,.327,2.413,.96,.186,.077,INK,{tx:.87});
        for (let i=0;i<8;i++) g.box(x+(i-3.5)*.084,.325,2.369,.037,.106,.022,BLACK,{shiftX:.047});
        l.box(x,.674,2.51,1.1,.022,.03,warning(ICE));
        l.box(x,3.218,2.526,1.14,.026,.026,warning(AQUA));
    }
    for (const side of [-1,1]) {
        // Outer braces rake out towards the ceiling. Small secondary mullions
        // suggest a panoramic pressure window without dividing the centre.
        const strut = (x,lower,upper,dx,w,depth,z,color) =>
            g.box(side*x,(lower+upper)/2,z,w,upper-lower,depth,color,{shiftX:dx*side});
        strut(3.22,.55,3.35,.78,.32,.38,2.685,BLACK);
        strut(3.22,.59,3.32,.78,.216,.29,2.54,SILVER);
        strut(3.22,.7,3.22,.74,.132,.096,2.366,BLUE);
        strut(3.72,.59,3.26,.77,.066,.087,2.65,STEEL);
        strut(3.24,.57,1.045,.141,.428,.451,2.469,STEEL);
        strut(3.88,2.86,3.36,.129,.426,.422,2.47,STEEL);
        strut(4.95,.53,3.4,.46,.88,.61,2.53,INK);
        strut(4.77,.58,3.36,.46,.142,.248,2.251,SILVER);
        l.box(side*3.268,1.915,2.31,.03,1.87,.027,warning(AQUA),{shiftX:.55*side});
        strut(3.95,2.765,3.344,-.95,.306,.32,2.594,BLUE);
        strut(3.789,2.804,3.322,-.83,.098,.295,2.492,SILVER);
        for (let j=0;j<7;j++) {
            const x = side*(2.055+j*.124);
            l.box(x,3.121,2.636,.017,j%3===0 ? .086 : .043,.016,j===0 ? SUN : AZURE);
        }
        // Perimeter station with a raised, slightly reclined chart display.
        assembly(g,l,{ x:4.176*side,z:1.75,yaw:side*.48 },(a,b) => {
            a.box(0,.49,0,1.59,1.06,.7,BLUE,{tx:.86,tz:.79});
            a.box(0,.59,-.34,1.21,.632,.067,INK);
            for (let j=0;j<6;j++) a.box(0,.398+j*.068,-.383,.85,.028,.022,STEEL);
            a.box(0,1.063,0,1.54,.148,.87,SILVER,{top:INK});
            a.box(0,1.491,.196,1.485,.788,.147,BLACK,{tx:.93,shiftZ:.105});
            for (const dir of [-1,1]) a.box(.711*dir,1.5,.148,.068,.797,.218,STEEL,{shiftZ:.105});
            b.at({y:1.517,z:.145,pitch:-1.43,s:2.08}, m => telemetry(m,side === -1 ? 1 : 0));
            b.box(0,1.857,.2,.961,.024,.044,warning(AQUA));
            for (let j=0;j<12;j++) {
                b.box((j-5.5)*.098,1.142,-.26,.069,.018,.099,j%4 ? signal(AZURE) : SUN);
            }
            b.box(0,1.087,-.444,1.087,.031,.023,running(AQUA));
        });
    }
}

function airlock(g,l) {
    // Door local -Z faces into the habitable part of the bridge.
    g.box(0,1.56,0,2.62,3.168,.253,BLACK);
    for (const d of [-1,1]) {
        g.box(.501*d,1.42,-.123,.976,2.683,.221,STEEL);
        g.box(.492*d,1.573,-.25,.81,2.172,.081,BLUE,{tx:.88});
        g.box(.48*d,1.746,-.292,.724,.357,.034,BLACK,{tx:.78});
        g.box(.476*d,1.752,-.318,.554,.277,.033,'#123c65');
        g.box(.485*d,.502,-.301,.637,.067,.042,AMBER);
        g.box(1.165*d,1.23,-.217,.334,2.49,.398,SILVER,{tx:.88});
        g.box(1.165*d,2.696,-.217,.35,.519,.396,SILVER,{shiftX:-.395*d});
        l.box(1.165*d,1.384,-.424,.049,1.994,.027,warning(AQUA));
        l.box(.102*d,1.1,-.324,.058,.298,.05,signal(SUN));
    }
    g.box(0,2.957,-.203,1.86,.239,.39,STEEL);
    l.box(0,2.943,-.413,1.17,.053,.025,warning(ICE));
}

function cabin(g,l) {
    // Deck inlays and contact pads. Only surfaces at or below deck level extend
    // under the moving camera. There is no front wall on the camera side.
    g.box(0,-.116,-4.58,11.78,.19,14.96,BLACK);
    for (let row=0; row<8; row++) for (let col=-3;col<=3;col++) {
        const x = col*1.63, z = 1.723 - row*1.92;
        g.box(x,-.011,z,1.612,.022,1.902,(row+col)%2 ? BLUE : '#213656');
        if (row > 3) continue;
        g.box(x,.001,z-.785,1.32,.002,.013,STEEL);
        for (const d of [-1,1]) g.box(x+.662*d,.001,z-.72,.025,.002,.128,STEEL);
    }
    arc(g,0,.003,Z_TABLE,1.082,.041,64,STEEL);
    arc(l,0,.004,Z_TABLE,1.015,.009,64,running(AZURE),.11);
    g.box(0,3.825,-4.56,11.9,.26,15.2,INK);
    for (let i=0;i<7;i++) {
        const z=1.57-i*2.08;
        g.box(0,3.664,z,3.18,.114,2.032,BLUE,{tx:1.17});
        g.box(0,3.53,z+.44,1.573,.178,.665,STEEL,{tx:1.38,tz:1.34});
        g.box(0,3.435,z+.44,1.28,.052,.538,BLACK);
        l.box(0,3.399,z+.44,1.144,.034,.32,ICE);
        for (const side of [-1,1]) {
            g.box(3.41*side,3.628,z,2.43,.123,2.028,STEEL);
            g.box(1.87*side,3.558,z,.341,.14,2.04,BLACK);
            l.box(1.87*side,3.49,z,.163,.024,1.898,warning(ICE));
            l.box(2.121*side,3.529,z,.029,.03,1.957,AZURE);
            g.box(4.73*side,3.436,z,.488,.57,2.066,BLUE,{shiftX:-.608*side,tx:1.46});
            l.box(4.506*side,3.392,z,.071,.38,1.957,AQUA,{shiftX:-.518*side});
        }
    }
    for (const side of [-1,1]) {
        g.box(5.709*side,1.85,-4.497,.313,3.73,14.702,BLUE);
        for (let i=0;i<7;i++) {
            const z=1.63-i*2.04;
            g.box(5.506*side,1.716,z,.134,3.18,1.984,STEEL);
            g.box(5.376*side,1.672,z,.22,2.653,1.625,INK,{tz:.83});
            g.box(5.211*side,1.634,z,.165,2.045,1.317,BLUE,{tz:.81});
            l.box(5.11*side,2.342,z,.086,.055,.975,warning(AQUA));
            g.box(5.09*side,1.06,z+.944,.18,2.12,.129,BLACK);
        }
        assembly(g,l,{x:5.21*side,z:-.682,yaw:side*Math.PI/2},airlock);
        g.box(4.833*side,.11,-3.6,.231,.22,12.41,STEEL,{tx:.71});
        l.box(4.696*side,.099,-3.6,.054,.041,12.205,warning(AQUA));
        l.box(3.864*side,.002,-3.513,.025,.003,11.872,running(AZURE));
    }
    viewport(g,l);
}

export class Bridge {
    constructor(stage) {
        this.root = new TransformNode('command-bridge',stage.scene);
        this.camera = stage.camera;
        this.illumination = lamps(stage);
        this.glass = glazing(stage, this.root);
        const g = new Geo({seed:322,vary:.021}), l = new Geo({vary:0});
        cabin(g,l);
        controls(g,l);
        holoTable(g,l);
        g.build('bridge-hull',stage.scene,stage.flat).parent = this.root;
        l.build('bridge-instruments',stage.scene,this.illumination).parent = this.root;
        this.tick(0,0,1);
    }

    tick(t,alarm,power) {
        this.illumination.setFloat('time',t);
        this.illumination.setFloat('alarm',alarm);
        this.illumination.setFloat('power',power);
        this.glass.setFloat('viewX',this.camera.position.x);
        this.glass.setFloat('power',power);
        this.glass.setFloat('alarm',alarm);
    }

    dispose() {
        this.root.dispose();
        this.illumination.dispose();
        this.glass.dispose();
    }
}
