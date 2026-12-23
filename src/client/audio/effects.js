// The sounds of the flight, made in code: layers of tone and noise that slide from one frequency to another, rendered once into a sample.
import { random } from './instruments.js';
const RATE = 32000;

function layer(from, to, seconds, level, shape = 'sine', delay = 0, attack = .004) {
    return { from, to, seconds, level, shape, delay, attack };
}

export const EFFECTS = {
    scan: [layer(330, 1320, .66, .095, 'sine', 0, .1), layer(850, 4300, .6, .055, 'air'),
        layer(1320, 1320, .28, .065, 'sine', .48), layer(1760, 1760, .32, .045, 'sine', .56)],
    signal: [layer(2200, 760, .91, .095, 'air'), layer(438, 293, .62, .13, 'radio', .046),
        layer(714, 575, .5, .08, 'radio', .27), layer(4400, 240, .24, .085, 'air', .68)],
    warp: [layer(68, 182, 1.48, .17, 'buzz', 0, .9), layer(116, 3400, 1.33, .07, 'metal', .04, .85),
        layer(540, 8600, 1.37, .1, 'air', .06, .82), layer(168, 32, 1.06, .19, 'sine', .98),
        layer(6800, 150, 1.14, .12, 'air', .98), layer(1175, 587, .93, .044, 'sine', 1.04)],
    hatch: [layer(650, 114, .095, .17, 'metal'), layer(2750, 370, .73, .135, 'air', .065),
        layer(154, 83, .63, .125, 'buzz', .09, .11), layer(132, 42, .34, .235, 'sine', .56),
        layer(1350, 260, .098, .105, 'metal', .59)],
    ping: [layer(880, 880, .39, .09), layer(1320, 1320, .36, .05, 'sine', .037), layer(1760, 1760, .17, .024)],
    pass: [layer(190, 71, 1.35, .18, 'buzz', 0, .63), layer(2700, 370, 1.43, .17, 'air', .025, .57),
        layer(520, 146, .97, .066, 'pulse', .18, .4), layer(86, 45, .87, .13, 'sine', .45, .12)],
    laser: [layer(3300, 420, .13, .3, 'zap'), layer(1500, 260, .09, .16, 'pulse'), layer(6200, 1500, .035, .22, 'air')],
    twin: [layer(3000, 390, .13, .28, 'zap'), layer(3700, 520, .12, .2, 'zap', .016), layer(1250, 230, .1, .16, 'pulse'), layer(6400, 1500, .04, .22, 'air')],
    hyper: [layer(4300, 520, .16, .3, 'zap'), layer(2150, 260, .18, .24, 'zap', .008), layer(210, 70, .16, .3, 'sine'), layer(7200, 1200, .06, .3, 'air')],
    enemy: [layer(1250, 210, .2, .26, 'zap'), layer(420, 130, .16, .18, 'buzz')],
    hit: [layer(1450, 420, .07, .22, 'metal'), layer(5200, 700, .07, .34, 'air'), layer(260, 90, .06, .24)],
    armor: [layer(1830, 1760, .17, .15, 'metal'), layer(2710, 2650, .12, .1, 'metal', .004), layer(5200, 1600, .03, .22, 'air')],
    kill: [layer(880, 1320, .09, .2), layer(1320, 1760, .12, .18, 'sine', .07)],
    explode: [layer(150, 34, .5, .62), layer(3600, 70, .62, .95, 'boom'), layer(5200, 900, .5, .32, 'spark', .04), layer(8000, 700, .05, .5, 'air')],
    explodeBig: [layer(118, 25, 1.1, .8), layer(2700, 45, 1.35, 1, 'boom'), layer(1700, 60, .7, .65, 'boom', .16), layer(5200, 700, 1.1, .4, 'spark', .06), layer(9000, 500, .07, .6, 'air')],
    blast: [layer(95, 19, 1.9, .9), layer(4200, 38, 2.1, 1.05, 'boom'), layer(900, 40, 1.2, .5, 'boom', .3), layer(6200, 600, 1.7, .45, 'spark', .1), layer(9000, 300, .1, .7, 'air')],
    bombLaunch: [layer(300, 900, .35, .35, 'buzz'), layer(1800, 400, .4, .3, 'air')],
    reflect: [layer(420, 1500, .15, .3, 'metal'), layer(260, 640, .12, .18)],
    damage: [layer(300, 46, .34, .6, 'buzz'), layer(3400, 150, .34, .7, 'boom'), layer(900, 230, .16, .22, 'metal'), layer(6000, 900, .3, .3, 'spark', .02)],
    scrape: [layer(3000, 800, .35, .45, 'air'), layer(180, 90, .3, .3, 'metal')],
    pickup: [layer(784, 784, .08, .24, 'pulse'), layer(1047, 1047, .08, .24, 'pulse', .07), layer(1568, 1568, .24, .26, 'pulse', .14), layer(3136, 3136, .2, .07, 'sine', .14)],
    ring: [layer(1175, 1175, .16, .22), layer(1480, 1480, .16, .2, 'sine', .055), layer(1760, 1760, .2, .2, 'sine', .11), layer(2349, 2349, .5, .17, 'sine', .165), layer(4699, 4699, .4, .05, 'sine', .165)],
    roll: [layer(380, 2200, .2, .4, 'air'), layer(2200, 260, .3, .35, 'air', .16)],
    loop: [layer(200, 900, .9, .3, 'air'), layer(140, 220, .9, .25, 'buzz')],
    charge: [layer(300, 1200, .7, .18, 'pulse')],
    charged: [layer(1760, 1760, .08, .2), layer(2349, 2349, .12, .2, 'sine', .06)],
    chargeShot: [layer(2300, 190, .5, .34, 'zap'), layer(160, 52, .45, .5), layer(5200, 260, .5, .5, 'air')],
    missile: [layer(600, 1400, .5, .25, 'air'), layer(220, 300, .5, .15, 'buzz')],
    warning: [layer(660, 660, .16, .25, 'pulse'), layer(880, 880, .16, .25, 'pulse', .2)],
    alarm: [layer(440, 660, .35, .3, 'pulse'), layer(440, 660, .35, .3, 'pulse', .5), layer(440, 660, .35, .3, 'pulse', 1.0), layer(440, 660, .35, .3, 'pulse', 1.5)],
    pop: [layer(2100, 260, .24, .34, 'metal'), layer(3400, 220, .3, .7, 'boom'), layer(170, 50, .25, .45)],
    ram: [layer(200, 80, .3, .5, 'buzz'), layer(4000, 300, .3, .6, 'air')],
    respawn: [layer(440, 880, .4, .25), layer(660, 1320, .4, .2, 'sine', .1)],
    empty: [layer(220, 200, .08, .25, 'buzz')],
    go: [layer(880, 880, .12, .3, 'pulse'), layer(1760, 1760, .4, .3, 'pulse', .14)],
    click: [layer(1200, 900, .04, .2)],
    select: [layer(660, 990, .08, .2), layer(990, 1320, .1, .18, 'sine', .05)],
    // the shield is nearly empty: twice, like a heartbeat
    low: [layer(988, 988, .07, .2, 'pulse'), layer(988, 988, .09, .2, 'pulse', .12)],
    boost: [layer(240, 2900, .5, .55, 'air', 0, .12), layer(62, 150, .5, .3, 'buzz', 0, .08)],
    brake: [layer(2600, 300, .42, .45, 'air', 0, .03), layer(170, 70, .4, .18, 'buzz')],
    lock: [layer(1865, 1865, .05, .2, 'pulse'), layer(2489, 2489, .11, .2, 'pulse', .055)],
    combo: [layer(1319, 1319, .07, .2, 'pulse'), layer(1661, 1661, .07, .2, 'pulse', .06), layer(1976, 1976, .07, .2, 'pulse', .12), layer(2637, 2637, .22, .2, 'pulse', .18)],
    weak: [layer(1480, 1480, .06, .16, 'pulse'), layer(1109, 1109, .1, .16, 'pulse', .07)]
};

export const EFFECT_RATE = RATE;
export function renderEffect(name) {
    const layers = EFFECTS[name];
    const duration = Math.max(...layers.map(l => l.delay + l.seconds));
    const pcm = new Float32Array(Math.ceil(duration * RATE) + 1), rnd = random(0x2c9277b5);
    for (const { from, to, seconds, level, shape, delay, attack } of layers) {
        const offset = Math.round(delay * RATE);
        const count = Math.min(Math.round(seconds * RATE), pcm.length - offset);
        let phase = 0, low = 0, lower = 0, hz = from, spark = 0;
        const sweep = Math.pow(to / from, 1 / count);
        for (let i = 0; i < count; i++) {
            const t = i / count;
            phase += 2 * Math.PI * hz / RATE;
            let value;
            if (shape === 'air' || shape === 'boom') {
                const k = 1 - Math.exp(-2 * Math.PI * hz / RATE);
                low += (rnd() * 2 - 1 - low) * k;
                lower += (low - lower) * k;
                // boom: twice as steep, uneven and driven, that is what makes it heavy
                value = shape === 'air' ? low * 2.1 : Math.tanh(lower * (3.4 + 2.4 * Math.sin(i / RATE * 61) * Math.sin(i / RATE * 23)) * Math.min(3, Math.sqrt(3600 / hz)));
            } else if (shape === 'spark') {
                if (rnd() < .004) spark = rnd() * 2 - 1;
                spark *= .982;
                value = spark * Math.sin(phase) * 1.6;
            } else if (shape === 'zap') value = Math.sin(phase + 2.6 * (1 - t) * Math.sin(phase * .502));
            else if (shape === 'radio') {
                const flutter = Math.sin(t * 43) + .37 * Math.sin(t * 119);
                value = Math.tanh(2.4 * Math.sin(phase + Math.sin(phase * 1.38))) * (.25 + .75 * Math.max(0, flutter));
            } else if (shape === 'metal') value = .6 * Math.sin(phase) + .4 * Math.sin(phase * 2.713);
            else if (shape === 'pulse') value = .68 * Math.sin(phase) + .24 * Math.sin(phase * 3) + .08 * Math.sin(phase * 5);
            else if (shape === 'buzz') value = .66 * Math.sin(phase) + .23 * Math.sin(phase * 2) + .11 * Math.sin(phase * 3);
            else value = Math.sin(phase);
            const rise = Math.min(1, i / (RATE * attack));
            const tail = attack === .004 ? 1 - t : Math.min(1, (1 - t) / (1 - attack / seconds));
            pcm[offset + i] += value * level * rise * tail * tail;
            hz *= sweep;
        }
    }
    for (let i = 0; i < pcm.length; i++) pcm[i] = .96 * Math.tanh(pcm[i] / .96);
    return pcm;
}
