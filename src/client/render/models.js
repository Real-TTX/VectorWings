// Every model of VectorWings, built from the low-poly kit: the three player ships, the enemy craft, ground units and pickups.
// Axes: +z is the nose, +y up, +x the right wing. One unit is about one metre.
import { airframe } from './airframe.js';
import { Geo, mix, shade } from './kit.js';
import { drone, fighter } from './interceptors.js';
import { bomber, carrier, mine } from './heavies.js';
import { tank, turret, walker } from './sentinels.js';

export const TEAM = ['#ff8a3d', '#3fb8ff', '#8fdc4a', '#ff5fa2'];
export const TEAM_NAMES = ['Orange', 'Blau', 'Grün', 'Rosa'];

export const SHIPS = [
    { id: 0, name: 'Lanze', model: 'VW-3 Lanze', text: 'Ausgewogen: solide Panzerung, drei Smart-Bomben an Bord.', speed: .7, power: .6, agility: .65, shield: 100, bombs: 3 },
    { id: 1, name: 'Sperber', model: 'VW-5 Sperber', text: 'Schnell und wendig, lädt den Zielsuchschuss schneller – nur zwei Bomben.', speed: .9, power: .45, agility: .9, shield: 85, bombs: 2 },
    { id: 2, name: 'Bastion', model: 'VW-9 Bastion', text: 'Schwer gepanzert und träge, startet mit Doppellaser.', speed: .5, power: .9, agility: .45, shield: 130, bombs: 3 }
];

function torus(geo, radius, tube, segments, sides, color, colorOf) {
    for (let i = 0; i < segments; i++) {
        const a0 = i / segments * Math.PI * 2, a1 = (i + 1) / segments * Math.PI * 2;
        for (let j = 0; j < sides; j++) {
            const b0 = j / sides * Math.PI * 2, b1 = (j + 1) / sides * Math.PI * 2;
            const p = (a, b) => [Math.cos(a) * (radius + Math.cos(b) * tube), Math.sin(b) * tube, Math.sin(a) * (radius + Math.cos(b) * tube)];
            const center = [Math.cos((a0 + a1) / 2) * radius, 0, Math.sin((a0 + a1) / 2) * radius];
            geo.quad(p(a0, b0), p(a1, b0), p(a1, b1), p(a0, b1), colorOf ? colorOf(j) : color, center);
        }
    }
}

export function buildShip(stage, design, slot, name = 'ship') {
    return airframe(stage, design, TEAM[slot % TEAM.length], name);
}

/** Single-use geometry recipes, combined into instanced meshes by EnemyViews. */
const RED = '#c2283a';

export const ENEMY_MODELS = {
    fighter, ace: () => fighter(1), drone, bomber, carrier, mine,
    turret, tank, walker,
    rock(variant = 0) {
        const g = new Geo({ vary: .1, seed: 12 + variant });
        const color = ['#8a7f76', '#6f6a70', '#9b6b4f'][variant % 3];
        g.ico(0, 0, 0, 2.2, color, { detail: 1, jitter: .22, colorOf: y => y > .6 ? shade(color, 1.15) : y < -.6 ? shade(color, .75) : color });
        return { body: g, radius: 2.2 };
    },
    missile() {
        const g = new Geo({ vary: .04, seed: 16 });
        g.loft([{ z: 1.3, w: 0, h: 0 }, { z: .8, w: .5, h: .5 }, { z: -1.1, w: .55, h: .55 }], 6, '#d9dde4', { colors: (r, f) => r === 0 ? RED : '#d9dde4' });
        g.mirror(m => { m.plate([[.2, -.4], [.7, -1.0], [.7, -1.2], [.2, -1.1]], .05, RED); m.at({ roll: Math.PI / 2 }, f => f.plate([[.2, -.4], [.7, -1.0], [.7, -1.2], [.2, -1.1]], .05, RED)); });
        const e = new Geo({ vary: 0 });
        e.at({ z: -1.2, pitch: Math.PI / 2 }, c => c.cylinder(0, 0, 0, .3, .1, 6, '#ffb347'));
        return { body: g, glow: e, radius: 1.2 };
    }
};

export const PICKUP_MODELS = {
    ring() {
        const g = new Geo({ vary: 0 });
        torus(g, 2.2, .28, 14, 5, '#e9f1ff', j => j % 2 ? '#c6d7f0' : '#f4f8ff');
        return { glow: g, radius: 2.4, color: '#e9f1ff' };
    },
    gold() {
        const g = new Geo({ vary: 0 });
        torus(g, 2.2, .32, 14, 5, '#ffd34a', j => j % 2 ? '#e6a92a' : '#ffe27a');
        return { glow: g, radius: 2.4, color: '#ffd34a' };
    },
    bomb() {
        const b = new Geo({ vary: .03, seed: 2 });
        b.loft([{ z: .9, w: 0, h: 0 }, { z: .6, w: .9, h: .9 }, { z: -.6, w: .9, h: .9 }, { z: -.9, w: 0, h: 0 }], 8, '#e8edf3',
            { colors: (r, f) => r === 1 ? '#e0313d' : '#e8edf3' });
        const g = new Geo({ vary: 0 });
        g.ico(0, 0, 0, .3, '#ff5050');
        return { body: b, glow: g, radius: 1.6, color: '#ff6060' };
    },
    laser() {
        const b = new Geo({ vary: .03, seed: 3 });
        b.loft([{ z: .9, w: 0, h: 0 }, { z: .6, w: .9, h: .9 }, { z: -.6, w: .9, h: .9 }, { z: -.9, w: 0, h: 0 }], 8, '#e8edf3',
            { colors: (r, f) => r === 1 ? '#2d8bff' : '#e8edf3' });
        const g = new Geo({ vary: 0 });
        g.ico(0, 0, 0, .3, '#6fd8ff');
        return { body: b, glow: g, radius: 1.6, color: '#6fd8ff' };
    },
    gate() {
        const g = new Geo({ vary: 0 });
        torus(g, 7, .45, 20, 5, '#7dffb0', j => j % 2 ? '#43d987' : '#a9ffd0');
        return { glow: g, radius: 7, color: '#7dffb0' };
    }
};

export { mix, shade };
