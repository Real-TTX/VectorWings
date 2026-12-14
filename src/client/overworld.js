// Each chapter is a stop on the same flight path, including when revisiting an earlier world.
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Geo, rng, shade } from './render/kit.js';
import { planetaryChart } from './render/planets.js';
import { ShipView } from './render/actors.js';
import { THEMES } from './worlds/themes.js';
import { LEVELS } from './level.js';

export { planetSurface } from './render/planets.js';

THEMES.space = {
    seed: 33,
    sky: { top: '#05061a', middle: '#0d1036', horizon: '#251a4e', bottom: '#080a22' },
    sun: { dir: [-.55, .55, -.4], color: '#ffe8c8', light: '#fff2e0', intensity: 1.25, size: 2.2 },
    hemi: { sky: '#7a84d8', ground: '#2a1d3d', intensity: .6 },
    fog: { color: '#0c0f2e', density: .0007 },
    stars: 1.2, water: null, mountains: null, clouds: null,
    exposure: 1.0, contrast: 1.2
};

const spacing = 54;
const NODES = LEVELS.missions.map(({ key, id, seed }) => {
    const radius = { river: 17, desert: 13, orbit: 11, city: 15, frost: 15, tempest: 16, caldera: 17 }[key];
    const center = new Vector3((id - (LEVELS.missions.length - 1) / 2) * spacing, Math.sin(id * 1.65 - .8) * 14, 0);
    return { center, radius, look: key, seed, pad: center.add(new Vector3(0, radius + 5, 0)),
        label: center.subtract(new Vector3(0, radius + (key === 'city' || key === 'caldera' ? 6.7 : 5), 0)) };
});

function pathPoint(location) {
    const i = Math.min(NODES.length - 2, Math.floor(location)), t = location - i;
    const point = Vector3.Lerp(NODES[i].pad, NODES[i + 1].pad, t);
    point.y += Math.sin(t * Math.PI) * 5;
    return point;
}

function station(geo, glow) {
    const c = new Vector3(-108, -119, 205);
    geo.cylinder(c.x, c.y, c.z, 3, 8, 8, '#b4bcc8', { top: '#d8dde6' });
    geo.cone(c.x, c.y + 6, c.z, 2.2, 4, 8, '#8d97a4');
    for (let i = 0; i < 24; i++) {
        const a0 = i / 24 * Math.PI * 2, a1 = (i + 1) / 24 * Math.PI * 2, d = 13;
        const p = (a, k, y) => [c.x + Math.cos(a) * d * k, c.y + y, c.z + Math.sin(a) * d * k];
        geo.quad(p(a0, 1, -1.2), p(a1, 1, -1.2), p(a1, 1, 1.2), p(a0, 1, 1.2), i % 6 ? '#c9d3df' : '#ff8a3d', [c.x, c.y, c.z]);
        geo.quad(p(a0, .86, 1.2), p(a1, .86, 1.2), p(a1, 1, 1.2), p(a0, 1, 1.2), '#8d97a4', [c.x, c.y - 5, c.z]);
        geo.quad(p(a0, .86, -1.2), p(a1, .86, -1.2), p(a1, 1, -1.2), p(a0, 1, -1.2), '#6c7682', [c.x, c.y + 5, c.z]);
        if (i % 2 === 0) glow.box(...p((a0 + a1) / 2, 1.01, 0), .5, .6, .5, '#7fe0ff');
    }
    for (let i = 0; i < 4; i++) {
        const a = i / 4 * Math.PI * 2;
        geo.at({ x: c.x + Math.cos(a) * 6, y: c.y, z: c.z + Math.sin(a) * 6, yaw: -a }, s => s.box(0, 0, 0, .8, .8, 12, '#8d97a4'));
    }
    for (const side of [-1, 1]) {
        geo.box(c.x + side * 24, c.y, c.z, 14, .3, 6, '#2b4f9a', { top: '#3d6fd8' });
        geo.box(c.x + side * 16, c.y, c.z, 4, .5, .5, '#8d97a4');
    }
}

export class Overworld {
    constructor(stage, { design = 0, slot = 0, unlocked = [0], cleared = [], medals = [], selected = 0, viewport }) {
        this.stage = stage;
        stage.setTheme(THEMES.space);
        const random = rng(57);
        this.unlocked = new Set(unlocked);
        this.cleared = new Set(cleared);
        this.medals = new Set(medals);
        const geo = new Geo({ vary: .05, seed: 8 });
        const glow = new Geo({ vary: 0 });
        this.chart = planetaryChart(stage, NODES);
        station(geo, glow);
        // A broken belt behind the nodes. Its rocks can never drift in front
        // of a planet as the camera tracks the ship on narrow displays.
        for (let i = 0; i < 56; i++) {
            const x = (random() - .5) * 510, z = 86 + random() * 112;
            const y = -z * .29 - 45 + 17 * Math.sin(x * .016) + (random() - .5) * 21;
            if (Math.abs(x + 108) < 47) continue;
            geo.ico(x, y, z, .4 + random() ** 3 * 3.9, ['#54557f', '#595280', '#6b5b79'][i % 3], { jitter: .27 });
        }
        // Sparsely scattered stars on a nearer plane than the distant nebula.
        for (let i = 0; i < 390; i++) {
            const x = (random() - .5) * 930, z = 245 + random() * 410;
            const y = (random() - .5) * 462 - z * .29;
            const size = .15 + random() ** 3 * .58;
            const color = i % 11 ? '#8195d9' : '#fff3ce';
            glow.quad([x-size,y,z], [x,y+size,z], [x+size,y,z], [x,y-size,z], color, [x,y,z+1]);
            if (i % 23 === 0) glow.quad([x-.31,y,z], [x,y+2,z], [x+.31,y,z], [x,y-2,z], '#c3eaff', [x,y,z+1]);
        }
        this.mesh = geo.build('overworld', stage.scene, stage.flat);
        const nebula = new StandardMaterial('nebula', stage.scene);
        nebula.disableLighting = true;
        nebula.emissiveColor = new Color3(.75, .8, 1);
        nebula.diffuseTexture = new Texture('img/nebula.jpg', stage.scene);
        this.nebula = CreatePlane('nebula', { size: 1 }, stage.scene);
        this.nebula.material = nebula;
        this.nebula.parent = stage.camera;
        this.nebula.position.z = 1200;
        this.nebula.isPickable = false;
        this.nebula.applyFog = false;
        this.glowMesh = glow.empty ? null : glow.build('overworld-glow', stage.scene, stage.glowMaterial('#ffffff', 1.1));
        if (this.glowMesh) stage.addGlow(this.glowMesh);
        this.buildRoutes();
        this.ship = new ShipView(stage, design, slot, { shadow: false });
        this.ship.root.scaling.setAll(3.1);
        this.index = NODES[selected] ? selected : 0;
        this.location = this.index;
        this.resize = new ResizeObserver(() => {
            this.areaHeight = viewport.clientHeight;
            this.areaTop = viewport.offsetTop;
        });
        this.resize.observe(viewport);
        this.position = pathPoint(this.index);
        this.route = null;
        this.time = 0;
        this.heading = .98;
    }

    buildRoutes() {
        const open = new Geo({ vary: 0 }), closed = new Geo({ vary: 0 }), pads = new Geo({ vary: .03, seed: 4 });
        let continuous = true;
        for (let i = 1; i < NODES.length; i++) {
            continuous = continuous && this.unlocked.has(i);
            for (let k = 1; k < 13; k++) {
                const p = pathPoint(i - 1 + k / 13);
                (continuous ? open : closed).ico(p.x, p.y, p.z, continuous ? .78 : .55, continuous ? '#ffe199' : '#bad6ff');
            }
        }
        NODES.forEach((node, i) => {
            const p = node.pad, done = this.cleared.has(i), reachable = this.unlocked.has(i);
            const color = !reachable ? '#5a6274' : this.medals.has(i) ? '#ffd34a' : done ? '#3d8bff' : '#ff6a3a';
            for (let k = 0; k < 6; k++) {
                const a0 = k / 6 * Math.PI * 2, a1 = (k + 1) / 6 * Math.PI * 2;
                const q = (a, d) => [p.x + Math.cos(a) * d, p.y, p.z + Math.sin(a) * d];
                pads.quad(q(a0, 3.2), q(a1, 3.2), q(a1, 4.4), q(a0, 4.4), color, [p.x, p.y - 5, p.z]);
                pads.quad(q(a0, 3.2), q(a1, 3.2), q(a1, 4.4), q(a0, 4.4), shade(color, .6), [p.x, p.y + 5, p.z]);
            }
            const pole = p.y - node.center.y - node.radius;
            pads.cylinder(p.x, p.y - pole / 2, p.z, .25, pole, 4, '#9aa3b2');
            if (done) {
                pads.box(p.x + 3.8, p.y + 2.5, p.z, .2, 5, .2, '#e6e6e6');
                pads.box(p.x + 5, p.y + 4.4, p.z, 2.2, 1.4, .12, this.medals.has(i) ? '#ffd34a' : '#ff8a3d');
            }
        });
        this.pathOpen = open.empty ? null : open.build('lanes-open', this.stage.scene, this.stage.glowMaterial('#fff2a8', 1));
        if (this.pathOpen) this.stage.addGlow(this.pathOpen);
        this.pathClosed = closed.empty ? null : closed.build('lanes-closed', this.stage.scene, this.stage.glowMaterial('#ffffff', 1));
        this.pads = pads.build('pads', this.stage.scene, this.stage.glowMaterial('#ffffff', .9));
    }

    go(target) {
        if (!NODES[target] || target === (this.route?.target ?? this.index)) return;
        this.route = { target, speed: 2.9 + Math.abs(target - this.location) * .85 };
        this.onMove?.(target);
    }

    tick(dt) {
        this.time += dt;
        this.chart.tick(dt, this.index);
        if (this.route) {
            const { target, speed } = this.route;
            const delta = target - this.location;
            const direction = Math.sign(delta);
            this.location += direction * Math.min(Math.abs(delta), dt * speed);
            const next = pathPoint(this.location);
            const turn = direction * Math.PI / 2 - this.heading;
            this.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 12);
            this.bank = -.42 * Math.sin(turn);
            this.pitch = -Math.atan2(next.y - this.position.y, Math.abs(next.x - this.position.x)) * .7;
            this.position = next;
            if (Math.abs(delta) <= dt * speed) {
                this.index = target;
                this.route = null;
                this.onArrive?.(target);
            }
        } else {
            this.bank = (this.bank ?? 0) * .9;
            this.pitch = (this.pitch ?? 0) * .9;
            this.heading += dt * .3;
        }
        const bob = Math.sin(this.time * 2.2) * .5;
        this.ship.place(this.position.add(new Vector3(0, 6 + bob, 0)), this.heading, this.pitch ?? 0, this.bank ?? 0, null, this.route ? 1 : 0);
        // Fit the chain between the header and briefing. Pan with the ship when the labels need more room.
        const area = this.areaHeight || innerHeight * .52;
        const scale = Math.min(innerWidth / (NODES.at(-1).center.x * 2 + 88), area / 104);
        const pixels = Math.min(area / 98, Math.max(scale, 115 / spacing));
        const halfWidth = innerWidth / (2 * pixels);
        const limit = Math.max(0, NODES.at(-1).center.x + 42 - halfWidth);
        const x = Math.max(-limit, Math.min(limit, this.position.x));
        const distance = Math.min(innerWidth, innerHeight) / (2 * pixels * Math.tan(.38));
        const offset = ((this.areaTop || 0) + area / 2 - innerHeight / 2) / pixels + 5;
        const look = new Vector3(x, offset * .96, offset * .28);
        const eye = look.add(new Vector3(0, distance * .28, -distance * .96));
        this.stage.view(eye, look, 0, .76);
        const unit = 2400 * Math.tan(.38) / Math.min(innerWidth, innerHeight);
        const size = unit * Math.max(innerWidth / 16, innerHeight / 9) * 1.06;
        this.nebula.scaling.set(size * 16, size * 9, 1);
        this.nebula.position.x = -x * .1 + Math.sin(this.time * .08) * 9;
    }

    badges() {
        return NODES.map(node => this.stage.project(node.label));
    }

    dispose() {
        this.resize.disconnect();
        this.nebula.dispose(false, true);
        for (const mesh of [this.mesh, this.glowMesh, this.pathOpen, this.pathClosed, this.pads]) mesh?.dispose();
        this.chart.dispose();
        this.ship.dispose();
    }
}
