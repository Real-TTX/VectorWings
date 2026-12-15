// The three instrument faces share a canvas. Only the two-dimensional display
// artwork is sampled at instrument rate. The mechanical parts animate every frame.
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { TEAM } from './models.js';
import { attitude } from './attitude.js';

const BLUE = '#53ddff', WHITE = '#edfbff', GREEN = '#47ffba', RED = '#ff5341', GOLD = '#ffc044';
const TAU = Math.PI * 2;
const unit = n => Math.max(0, Math.min(1, n));

// A pilot-centred horizontal projection. A square-root range scale gives
// wingmates in close formation room around the aircraft symbol.
export function scan(data, game, own) {
    const origin = own.view.root.position;
    const h = data.heading, c = Math.cos(h), s = Math.sin(h);
    const contacts = data.contacts;
    const range = game.arena ? 160 : 240;
    let count = 0, nearest = Infinity, enemies = 0;
    function contact(pos, color, type) {
        const dx = pos.x - origin.x, dz = pos.z - origin.z;
        const distance = Math.hypot(dx, dz);
        if (!game.arena && distance > range) return;
        const scale = Math.max(.1, distance, Math.sqrt(distance * range));
        const dot = contacts[count] ??= {};
        dot.x = (dx * c - dz * s) / scale;
        dot.y = (dx * s + dz * c) / scale;
        dot.type = type;
        dot.color = color;
        if (type !== 'wing') {
            enemies++;
            nearest = Math.min(nearest, Math.hypot(distance, pos.y - origin.y));
        }
        count++;
    }
    for (const p of game.pilots.values()) {
        if (p !== own && p.alive && p.cur) contact(p.view.root.position, TEAM[p.slot], game.arena ? 'rival' : 'wing');
    }
    for (const e of game.activeEnemies) {
        const view = game.enemyViews.views.get(e.id);
        if (view && e.e.kind !== 'rock') contact(view.root.position, RED, 'hostile');
    }
    if (game.phase === 'boss' && game.boss?.root) contact(game.boss.root.position, GOLD, 'boss');
    contacts.length = count;
    data.nearest = nearest;
    data.enemies = enemies;
}

function text(g, s, x, y, size, color, align = 'left') {
    g.font = 'bold ' + size + 'px Arial, sans-serif';
    g.textBaseline = 'middle';
    g.textAlign = align;
    g.fillStyle = color;
    g.fillText(s, x, y);
}

function line(g, points, stroke, weight, fill) {
    g.beginPath();
    for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i+1]);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = weight; g.stroke(); }
}

function radar(g, data) {
    g.save();
    g.translate(100, 100);
    g.strokeStyle = '#206b81';
    g.lineWidth = 2;
    g.fillStyle = '#073042';
    for (const r of [94, 63, 32]) {
        g.beginPath();
        g.arc(0, 0, r, 0, TAU);
        if (r === 94) g.fill();
        g.stroke();
    }
    line(g, [-92,0,92,0], '#25839a', 1.5);
    line(g, [0,-94,0,94], '#25839a', 1.5);
    line(g, [-65,-65,0,0,65,-65], '#298297', 2);
    g.save();
    g.rotate(data.time * 2.45);
    for (let i = 0; i < 12; i++) {
        g.fillStyle = 'rgba(27,255,194,' + (.025 * (12-i)) + ')';
        g.beginPath();
        g.moveTo(0,0);
        g.arc(0,0,92,-.09*(i+1),-.09*i);
        g.fill();
    }
    line(g, [0,0,94,0], GREEN, 3);
    g.restore();
    for (const dot of data.contacts) {
        const x = 85 * dot.x, y = -85 * dot.y;
        g.fillStyle = dot.color;
        if (dot.type === 'wing') {
            g.beginPath();
            g.arc(x, y, 5, 0, TAU);
            g.fill();
        } else {
            const h = dot.type === 'boss' ? 13 : 8;
            line(g, [x-h,y, x,y-h, x+h,y, x,y+h, x-h,y], '#300c28', 1, dot.color);
        }
    }
    line(g, [0,-13,11,10,0,5,-11,10,0,-13], '#062235', 2, WHITE);
    g.restore();
    if (data.compact) return;
    text(g, 'RADAR', 218, 26, 28, GREEN);
    text(g, String(data.enemies).padStart(2,'0'), 408, 26, 33, WHITE, 'right');
    g.fillStyle = '#104162';
    g.fillRect(220, 49, 184, 3);
    const nearest = Number.isFinite(data.nearest) ? Math.round(data.nearest) : '–';
    text(g, nearest, 342, 90, 57, WHITE, 'right');
    text(g, 'm', 350, 99, 31, BLUE);
    // Heading ribbon with fixed index and sliding graduations.
    const degrees = (data.heading * 180 / Math.PI % 360 + 360) % 360;
    g.fillStyle = BLUE;
    for (let i = -4; i <= 4; i++) {
        const x = 310 + (i * 5 - degrees % 5) * 4;
        const h = (Math.floor(degrees / 5) + i) % 3 ? 9 : 16;
        g.fillRect(x, 128, 3, h);
    }
    line(g, [300,124,310,138,320,124], null, 0, GOLD);
    text(g, String(Math.round(degrees) % 360).padStart(3,'0') + '°', 310, 173, 35, BLUE, 'center');
}

const PLANFORMS = [
    [0,-65, 16,-31, 25,-42, 33,-20, 92,41, 52,36, 27,26, 24,48, 0,42],
    [0,-68, 11,-24, 58,-46, 83,-58, 65,-14, 28,19, 20,37, 10,34, 0,49],
    [0,-64, 21,-19, 38,-50, 57,-27, 62,1, 84,-8, 92,24, 57,42, 0,46]
];

function systems(g, data) {
    const critical = data.health <= .25;
    const hot = data.overheat;
    const shield = critical ? RED : data.health < .5 ? GOLD : GREEN;
    const energy = hot ? RED : data.brake ? GOLD : data.boost ? WHITE : BLUE;
    const pulse = .5 + .5 * Math.sin(data.time * 13);
    if (!data.compact) {
        g.save();
        g.translate(314, 88);
        g.strokeStyle = shield;
        g.lineWidth = 4;
        g.globalAlpha = critical ? .5 + .5 * pulse : .7;
        g.beginPath();
        g.ellipse(0, 0, 98, 79, 0, -Math.PI / 2, TAU * data.health - Math.PI / 2);
        g.stroke();
        g.globalAlpha = 1;
        g.rotate(-Math.sin(data.bank) * .16);
        g.scale(.88, .9);
        for (let i = 0; i < 2; i++) {
            g.scale(-1, 1);
            line(g, PLANFORMS[data.design], BLUE, 3, '#174975');
            line(g, [0,-49,14,9,13,35,0,40], WHITE, 2, '#5798c9');
            line(g, [16,9,26,3,37,19,16,24,16,9], BLUE, 2, '#356490');
        }
        const jets = data.design === 2 ? [-48,-30,30,48] : data.design === 1 ? [0] : [-23,23];
        for (const x of jets) {
            const y = data.design === 1 ? 46 : 41;
            const size = 17 + 21 * data.thrust + 4 * Math.sin(data.time * 21 + x);
            line(g, [x-7,y, x,y+size, x+7,y], null, 0, energy);
        }
        g.restore();
        text(g, ['VW-3','VW-5','VW-9'][data.design], 313, 184, 26, WHITE, 'center');
    }
    function indicator(y, title, value, ratio, color, blink) {
        if (data.compact) {
            if (!y) {
                line(g, [12,14,34,8,56,14,52,41,34,56,16,41,12,14], color, 5, '#165775');
            } else {
                line(g, [34,107,55,107,41,126,56,126,23,156,29,135,13,135], null, 0, color);
            }
            text(g, hot && y ? 'HEISS' : value, 199, y+33, 44, hot && y ? RED : WHITE, 'right');
        } else {
            text(g, title, 13, y+33, 26, color);
            text(g, value, 197, y+34, 33, WHITE, 'right');
        }
        for (let i = 0; i < 10; i++) {
            g.fillStyle = i < Math.round(ratio * 10) ? color : '#204360';
            g.globalAlpha = blink ? .56 + pulse * .44 : 1;
            g.fillRect(14 + i*18.5, y+61, 15, 23);
        }
        g.globalAlpha = 1;
    }
    const percent = v => Math.round(unit(v) * 100) + '%';
    indicator(0, data.cores ? 'KERNE' : 'SCHILD', data.cores ? Math.round(data.health * 3) + '/3' : percent(data.health),
        data.health, shield, critical);
    indicator(99, hot ? 'HEISS' : 'ANTR.', percent(data.meter), data.meter, energy, hot);
}

// Widths in the atlas: radar 420, artificial horizon 600, systems 420.
export class Displays {
    constructor(stage) {
        const scale = stage.quality === 'low' ? .6 : stage.quality === 'medium' ? .8 : 1;
        this.texture = new DynamicTexture('instruments', { width: 1440 * scale, height: 200 * scale },
            stage.scene, false, Texture.BILINEAR_SAMPLINGMODE);
        this.texture.wrapU = this.texture.wrapV = Texture.CLAMP_ADDRESSMODE;
        this.ctx = this.texture.getContext();
        this.ctx.scale(scale, scale);
    }

    draw(data) {
        const g = this.ctx;
        g.fillStyle = '#041326';
        g.fillRect(0, 0, 1440, 200);
        radar(g, data);
        g.save();
        g.translate(420, 0);
        attitude(g, data);
        g.translate(600, 0);
        systems(g, data);
        g.restore();
        this.texture.update(false);
    }
}
