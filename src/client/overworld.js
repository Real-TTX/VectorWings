// Each chapter is a stop on the same flight path, including when revisiting an earlier world.
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { Geo, rng } from './render/kit.js';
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
    const zoom = { river: 1.32, desert: 1.38, orbit: 1.48, city: 1.34, frost: 1.34, tempest: 1.31, caldera: 1.27 }[key];
    return { center, radius, zoom, look: key, seed, pad: center.add(new Vector3(0, radius * zoom + 8.5, 0)) };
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
        this.ship.root.scaling.setAll(3.9);
        this.index = NODES[selected] ? selected : 0;
        this.location = this.index;
        this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
        this.scales = NODES.map((node, i) => i === this.index ? node.zoom : .94);
        this.scales.forEach((s, i) => this.chart.focus(i, s));
        this.bank = this.pitch = 0;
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

    // A single flight lane connects every world in chapter order. Travelling
    // lights mark the open part. The still, dim dashes lead to locked chapters.
    buildRoutes() {
        const lanes = new Geo({ vary: 0 });
        const beacons = new Geo({ vary: 0 });
        const light = new Geo({ vary: 0 });
        let continuous = true;
        this.hops = [];
        for (let i = 1; i < NODES.length; i++) {
            continuous = continuous && this.unlocked.has(i);
            if (continuous) this.hops.push(i - 1);
            for (let k = 1; k < 18; k++) {
                const u = i - 1 + k / 18;
                const p = pathPoint(u), q = pathPoint(u + (continuous ? .044 : .027));
                const w = continuous ? .34 : .25;
                lanes.quad([p.x,p.y-w,p.z],[p.x,p.y+w,p.z],[q.x,q.y+w,q.z],[q.x,q.y-w,q.z],
                    continuous ? '#ffb755' : '#6689c1', [p.x,p.y,p.z+1]);
            }
        }
        NODES.forEach(({pad: p}, i) => {
            const color = this.medals.has(i) ? '#ffd65e' : this.cleared.has(i) ? '#65fddf'
                : this.unlocked.has(i) ? '#ffc564' : '#7b91b6';
            for (let k = 0; k < 4; k++) {
                const point = (angle, r) => [p.x + Math.cos(angle) * r,p.y + Math.sin(angle) * r,p.z];
                const a = k * Math.PI / 2, b = a + Math.PI / 2;
                beacons.quad(point(a, 2.7), point(a, 1.8), point(b, 1.8), point(b, 2.7),
                    color, [p.x,p.y,p.z+1]);
            }
            beacons.ico(p.x, p.y, p.z, .82, color);
        });
        this.path = lanes.build('lanes', this.stage.scene, this.stage.glowMaterial('#ffffff', 1));
        this.pads = beacons.build('beacons', this.stage.scene, this.stage.glowMaterial('#ffffff', 1.2));
        this.stage.addGlow(this.pads);
        if (!this.hops.length) return;
        light.ico(0,0,0,.92,'#fff9cf');
        const material = this.stage.glowMaterial('#ffffff', 1.55);
        this.pulses = this.hops.map(() => {
            const pulse = light.build('route-light', this.stage.scene, material);
            this.stage.addGlow(pulse);
            return pulse;
        });
    }

    go(target) {
        if (!NODES[target] || target === (this.route?.target ?? this.index)) return;
        const distance = Math.abs(target - this.location);
        this.route = { target, from: this.location, elapsed: 0, duration: .32 + .19 * distance };
        this.onMove?.(target);
    }

    move(dt) {
        const route = this.route;
        if (!route) {
            this.bank *= Math.exp(-7 * dt);
            this.pitch *= Math.exp(-7 * dt);
            this.heading += .25 * dt;
            return;
        }
        route.elapsed += dt;
        const u = this.reduced.matches ? 1 : Math.min(1, route.elapsed / route.duration);
        const travel = route.target - route.from;
        this.location = route.from + travel * (u*u*(3 - 2*u));
        const next = pathPoint(this.location);
        const turn = Math.sign(travel) * Math.PI / 2 - this.heading;
        this.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 14));
        this.bank = -.54 * Math.sin(turn) - Math.sin(Math.PI * 2 * u) * .28;
        const slope = Math.atan2(next.y - this.position.y, Math.abs(next.x - this.position.x));
        this.pitch += (-slope * .72 - this.pitch) * (1 - Math.exp(-12 * dt));
        this.position = next;
        if (u === 1) {
            this.index = route.target;
            this.route = null;
            this.onArrive?.(this.index);
        }
    }

    tick(dt) {
        if (this.reduced.matches) dt = 0;
        this.time += dt;
        this.move(dt);
        this.chart.tick(dt, this.index);
        const target = this.route?.target ?? this.index;
        const response = this.reduced.matches ? 1 : 1 - Math.exp(-7 * dt);
        for (const [i, node] of NODES.entries()) {
            const next = target === i ? node.zoom : .94;
            if (this.scales[i] === next) continue;
            const delta = next - this.scales[i];
            this.scales[i] = Math.abs(delta) < .001 ? next : this.scales[i] + delta * response;
            this.chart.focus(i, this.scales[i]);
        }
        this.pulses?.forEach((pulse, j) => {
            const t = (this.time * .56 + j * .23) % 1;
            pulse.position.copyFrom(pathPoint(this.hops[j] + t));
            pulse.scaling.setAll(Math.min(1, t*9, (1-t)*9));
        });
        const bob = Math.sin(this.time * 2.2) * .7;
        this.ship.place(this.position.add(new Vector3(0, 5 + bob, -1.5)), this.heading, this.pitch,
            this.bank + .17 * Math.sin(this.time * 1.1), null, this.route ? 1 : 0);

        // Reserve room above the route for the wings and below each globe for its name.
        const area = this.areaHeight || innerHeight * .52;
        const compact = innerHeight <= 520;
        const usable = Math.max(100, area - (compact ? 27 : 44));
        const portrait = innerWidth <= innerHeight;
        const fit = innerWidth / (NODES.at(-1).center.x * 2 + 99);
        const pixels = this.pixels = Math.min(usable / 106, Math.max(fit, compact ? 1.85 : 3.18));
        const halfWidth = innerWidth / (2 * pixels);
        const limit = Math.max(0, NODES.at(-1).center.x + 46 - halfWidth);
        const x = Math.max(-limit, Math.min(limit, this.position.x));
        const distance = Math.min(innerWidth, innerHeight) / (2 * pixels * Math.tan(.38));
        const offset = ((this.areaTop || 0) + usable / 2 - innerHeight / 2) / pixels + (portrait ? 12 : 7);
        const look = new Vector3(x, offset * .96, offset * .28);
        const eye = look.add(new Vector3(0, distance * .28, -distance * .96));
        this.stage.view(eye, look, 0, .76);
        const unit = 2400 * Math.tan(.38) / Math.min(innerWidth, innerHeight);
        const size = unit * Math.max(innerWidth / 16, innerHeight / 9) * 1.08;
        this.nebula.scaling.set(size * 16, size * 9, 1);
        this.nebula.position.x = -x * .1 + Math.sin(this.time * .08) * 9;
    }

    badges() {
        return NODES.map(({center, radius}, i) => {
            const point = this.stage.project(center);
            point.radius = radius * this.scales[i] * this.pixels;
            return point;
        });
    }

    dispose() {
        this.resize.disconnect();
        this.nebula.dispose(false, true);
        for (const mesh of [this.mesh, this.glowMesh, this.path, this.pads, ...(this.pulses ?? [])]) mesh?.dispose();
        this.chart.dispose();
        this.ship.dispose();
    }
}
