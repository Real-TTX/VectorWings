// A camera-local cockpit. Keep the angular size independent of the boost FOV
// and the projection independent of the camera's distance from the world origin.
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js';
import { TEAM } from './models.js';
import { dashboard, layout } from './dashboard.js';
import { Displays, scan } from './avionics.js';

const vertexSource = `
precision highp float;
attribute vec3 position, normal;
attribute vec4 color;
attribute vec2 uv;
uniform vec4 motion, drive, status;
uniform vec3 sun, sky;
varying vec3 vPaint;
varying vec2 vUV;

void main() {
    float aspect = motion.x, angle = motion.w;
    float c = cos(angle), s = sin(angle);
    vec3 p = position;
    p.xy = mat2(c, s, -s, c) * p.xy;
    p.xy += motion.yz;
    gl_Position = vec4(p.x / aspect, p.y, .95 * p.z - .65, p.z);
    vUV = uv;
    vec3 n = normal;
    float light = max(0., dot(sun, n));
    float bounce = .5 + .5 * n.y;
    float specular = pow(max(dot(reflect(normalize(position), n), sun), 0.), 18.);
    float rear = 1. - smoothstep(-.86, -.46, p.y / p.z);
    vec3 paint = color.rgb * (.76 + bounce * .16 + .26 * light);
    paint += sky * (specular * .19 + .038 * bounce);
    float pulse = .5 + .5 * sin(drive.x * 11.);
    float caution = max(status.z, status.w);
    paint += rear * vec3(.005, .044, .079) * (.56 + .48 * drive.y + .17 * bounce);
    paint += vec3(.33, .037, .014) * (drive.w + caution * pulse * .32);
    // Lamp groups are stored in the fourth component of the face colour.
    float id = color.a;
    vec3 hot = vec3(1.34,.23,.09), cyan = vec3(.28,.92,1.14);
    if (id > 7.) {
        paint = fract(id) <= status.y ? vec3(.4,1.28,.6) : vec3(.05,.12,.17);
    } else if (id > 6.) {
        vec3 level = mix(cyan, vec3(1.28,.78,.26), max(drive.y, drive.z));
        if (status.z > .5) level = hot;
        paint = fract(id) <= status.x ? level : vec3(.106,.21,.31);
    } else if (id > 4.5) {
        paint = caution > .5 ? hot * (.72 + .5 * pulse) : vec3(1.,.55,.14);
    } else if (id > 3.9) {
        paint = cyan * (.56 + drive.y * .35);
    } else if (id > 2.9) {
        paint = status.w > .5 ? hot * (.59 + pulse) : color.rgb * (fract(id) <= status.x ? .99 : .21);
    } else if (id > 1.9) {
        float open = .46 + .08 * sin(drive.x * 6. + position.x * 6.) + drive.y - .37 * drive.z;
        paint = mix(cyan, vec3(1.,.57,.14), drive.z) * (.17 + smoothstep(fract(id), fract(id)+.13, open));
        if (status.z > .5) paint = hot * (.48 + pulse);
    } else if (color.g > .79 && color.r < .59 && color.b > .9) {
        paint = mix(cyan * (.78 + .34 * drive.y), hot, max(drive.w, caution * pulse));
    }
    vPaint = paint;
}`;

const fragmentSource = `
precision highp float;
varying vec3 vPaint;
varying vec2 vUV;
uniform sampler2D panels;
void main() {
    vec3 rgb = vPaint;
    if (vUV.x > 0.) {
        rgb = texture2D(panels, vUV).rgb;
        rgb += vec3(.017,.046,.069) * max(0., .9 - vUV.y * 1.75);
    }
    #ifdef LINEAR_POST
    rgb *= rgb;
    #endif
    gl_FragColor = vec4(rgb, 1.);
}`;

function panelLayout(aspect, touch) {
    if (!touch || aspect < 1) return layout(aspect);
    const stick = document.getElementById('stick');
    const keys = document.querySelector('.touch-buttons');
    const unit = 2 / innerHeight;
    // Measure the resting stick, even if the player is dragging it.
    return layout(aspect, Math.min(.61 * aspect, (stick.offsetLeft + stick.offsetWidth) * unit),
        Math.min(.84 * aspect, (innerWidth - keys.offsetLeft) * unit));
}

export class Cockpit {
    constructor(stage, slot = 0) {
        this.stage = stage;
        this.accent = TEAM[slot % TEAM.length];
        this.visible = false;
        this.motion = Vector4.Zero();
        this.drive = Vector4.Zero();
        this.status = Vector4.Zero();
        this.sun = Vector3.Zero();
        this.previous = Vector3.Zero();
        this.data = { contacts: [], accent: this.accent };
    }

    init() {
        const stage = this.stage;
        this.screens = new Displays(stage);
        const mat = this.material = new ShaderMaterial('canopy', stage.scene,
            { vertexSource, fragmentSource }, {
                attributes: ['position', 'color', 'normal', 'uv'],
                uniforms: ['motion', 'drive', 'status', 'sun', 'sky'],
                samplers: ['panels'], defines: stage.pipeline ? ['#define LINEAR_POST'] : []
            });
        mat.setVector4('motion', this.motion).setVector4('drive', this.drive).setVector4('status', this.status);
        mat.setVector3('sun', this.sun).setColor3('sky', stage.hemi.diffuse);
        mat.setTexture('panels', this.screens.texture);
        mat.backFaceCulling = false;
    }

    setVisible(on) {
        if (this.visible === on) return;
        this.visible = on;
        this.body?.setEnabled(on);
        this.sampleAt = this.previousTime = undefined;
    }

    update(game, own, dt, t, sRail) {
        const { stage, data, motion } = this;
        const sim = own.sim, state = own.cur, pos = own.view.root.position;
        const aspect = stage.engine.getRenderWidth() / Math.max(1, stage.engine.getRenderHeight());
        const touch = document.body.classList.contains('touch');
        if (!this.material) this.init();
        if (aspect !== this.aspect || touch !== this.touch || innerWidth !== this.width) {
            this.aspect = aspect;
            this.touch = touch;
            this.width = innerWidth;
            const plan = panelLayout(aspect, touch);
            this.body?.dispose();
            this.body = dashboard(stage, plan, this.accent, this.material);
            data.compact = plan.compact;
            this.sampleAt = undefined;
        }
        const { info } = own;
        const bank = state[5], pitch = state[4];
        const boost = !!sim?.boosting, brake = !!sim?.braking;
        const health = Math.max(0, Math.min(1, game.mode === 'Battle' ? info.cores / 3 : info.shield / info.maxShield));
        const meter = sim?.meter ?? 1, charge = sim?.charge ?? 0;
        const thrust = own.view.power;
        const hit = own.view.flash;
        const lean = Math.sin(bank);
        const relax = 1 - Math.exp(-dt * 10);
        motion.x = aspect;
        motion.y += (.021 * lean + hit * .013 * Math.sin(t*53) - motion.y) * relax;
        motion.z += (.019 * Math.sin(pitch) - .012 * thrust + hit * .017 * Math.cos(t*58) - motion.z) * relax;
        motion.w += (.014 * lean - motion.w) * relax;
        Vector3.TransformNormalToRef(stage.sunDir, stage.camera.getViewMatrix(), this.sun);
        this.drive.set(t, Math.max(0, thrust), Math.max(0, -2*thrust), hit);
        this.status.set(meter, charge, sim?.overheat ? 1 : 0, health <= .25 ? 1 : 0);

        // Ground speed includes the curve of the rail, climbs and lateral motion.
        const elapsed = t - this.previousTime;
        if (elapsed > .0001 && elapsed < .15) {
            const velocity = Vector3.Distance(pos, this.previous) / elapsed;
            data.speed += (velocity * 3.6 - data.speed) * (1 - Math.exp(-elapsed * 7));
        } else if (this.previousTime === undefined || elapsed > .15 || elapsed < 0) {
            data.speed = (game.arena ? sim?.speed ?? 0 : game.rail.speed) * 3.6;
        }
        this.previous.copyFrom(pos);
        this.previousTime = t;
        // Limit canvas uploads. Lamps, charge and the energy bar stay at frame rate.
        const period = 1 / (stage.quality === 'low' ? 20 : 30);
        if (this.sampleAt !== undefined && t >= this.sampleAt && t - this.sampleAt < period - .001 &&
            data.health === health && data.boost === boost && data.brake === brake && data.overheat === !!sim?.overheat) return;
        this.sampleAt = t;
        data.time = t;
        data.alt = state[1];
        data.space = game.def?.key === 'orbit';
        data.heading = state[3] + (game.arena ? 0 : game.rail.heading(sRail + state[2]));
        data.bank = bank;
        data.pitch = pitch;
        data.design = info.ship;
        data.health = health;
        data.cores = game.mode === 'Battle';
        data.boost = boost;
        data.brake = brake;
        data.overheat = !!sim?.overheat;
        data.thrust = thrust;
        data.meter = meter;
        scan(data, game, own);
        this.screens.draw(data);
    }

    dispose() {
        this.body?.dispose();
        this.material?.dispose(false, true);
    }
}
