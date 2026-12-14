// Ground guardians. Each moving section is batched once, with its own local
// pivot. A station has two orange halos, a crawler has one, a walker has claws.
import { Geo } from './kit.js';
import { bearing, plate } from '../bosses/carapace.js';

const INK = '#101728', DARK = '#292f48', SLATE = '#495a79', STEEL = '#899cb4', IVORY = '#e0edee';
const WINE = '#7b1331', RED = '#d12138', FLARE = '#ff553c', GOLD = '#ffb52e';
const FACE = [RED, FLARE, RED, WINE, DARK, INK, DARK, WINE];
const METAL = [SLATE, STEEL, SLATE, DARK, INK, INK, INK, DARK];
const RIGHT = Math.PI / 2;

// Eight facets leave a flat spot on top for the insignia. Sections run from
// the tail to the nose so the front cap faces +Z.
function armor(g, sections, palette = FACE, end = INK) {
    g.loft(sections.map(([z, w, h, y]) => ({ z, w, h, y })), 8, end,
        { colors: (_, face) => palette[face] });
}

function halo(head, glow, x, y, z, size) {
    const pose = { x, y, z, s: size };
    head.at(pose, g => {
        armor(g, [[-2.1, 1.62, 1.62], [-1.25, 1.4, 1.4], [-.72, 1.44, 1.44], [-.58, 2, 2], [-.1, 2, 2]], METAL);
        bearing(g, 0, 1, .7, .36, STEEL, IVORY, 8);
        bearing(g, -.04, .69, .51, .21, INK, WINE, 8);
        g.box(0, .91, -.39, .57, .09, .43, GOLD);
    });
    glow.at(pose, g => {
        g.loft([{ z: -.08, w: 1.04, h: 1.04 }, { z: .02, w: .65, h: .65 },
            { z: .055, w: .38, h: .38 }], 8, '#fffac8', { colors: i => i ? '#ffb426' : '#ff4314' });
        g.at({ pitch: RIGHT }, a => a.cylinder(0, -.99, 0, .74, .22, 8, '#ff7514', { capTop: false, capBottom: false }));
    });
}

// Each corner of the pedestal has its own sloping brace and amber markings.
export function turret() {
    const body = new Geo({ vary: .025, seed: 5 });
    const head = new Geo({ vary: .03, seed: 6 }), glow = new Geo({ vary: 0 });
    body.cylinder(0, .23, 0, 2.19, .46, 12, INK, { radiusTop: 2.11, top: SLATE });
    body.cylinder(0, .67, 0, 1.96, .65, 12, DARK, { radiusTop: 1.65, top: STEEL });
    body.cylinder(0, 1.07, 0, 1.45, .34, 12, INK, { top: DARK });
    body.cylinder(0, 1.22, 0, 1.48, .16, 12, RED, { radiusTop: 1.32, top: WINE });
    body.cylinder(0, 1.37, 0, 1.07, .32, 12, SLATE, { radiusTop: 1.22, top: INK });
    for (let i = 0; i < 4; i++) body.at({ yaw: i * RIGHT }, g => {
        g.at({ yaw: RIGHT * .5 }, brace => {
            brace.box(0, .34, 2, 1.18, .68, 1.13, DARK, { tx: .84, tz: .91, top: INK, front: SLATE });
            brace.box(0, .77, 2.02, .99, .76, .78, SLATE, { shiftZ: -.67, tx: .71, top: STEEL });
            brace.box(0, .78, 2.42, .38, .77, .07, GOLD, { shiftZ: -.68 });
        });
        g.box(0, .65, 1.7, 1.6, .7, .6, SLATE, { front: DARK, shiftZ: -.26, tx: .86, top: STEEL });
        for (let k = -1; k <= 1; k++) g.box(k * .4, .64, 1.99, .22, .39, .1, INK, { shiftZ: -.14, shiftX: .14 });
    });
    // Raised central brow, a slit of hot glass and two heavy energy pods.
    armor(head, [[-1.42, 1.68, 1.43, .23], [-.76, 2.64, 1.82, .18], [.54, 2.68, 1.83, .14], [1.13, 1.84, 1.45, .08]]);
    head.box(0, 1.06, -.13, .57, .15, 1.41, IVORY, { tx: .8, tz: .85 });
    head.box(0, .32, -1.42, 1.38, .72, .29, INK, { tx: .68, top: DARK });
    for (let k = -1; k <= 1; k++) head.box(0, .32 + .19 * k, -1.59, .93, .09, .11, SLATE, { top: STEEL });
    plate(head, [[-.68, .21], [-.45, .63], [.45, .63], [.68, .21], [0, -.02]], 1.28, .39, RED, FLARE);
    head.box(0, -.07, 1.14, 1.34, .41, .15, INK, { tx: .89 });
    glow.box(0, -.065, 1.25, 1.02, .2, .08, '#ff4318');
    glow.box(0, -.06, 1.31, .45, .16, .04, '#ffdf65');
    head.mirror(g => {
        g.at({ x: 1.14 }, pod => {
            armor(pod, [[-1.69, .78, 1.31, .33], [-1.1, 1.67, 1.88, .2], [.48, 1.68, 1.72, .07],
                [.96, 1.25, 1.32, .04]], METAL);
            armor(pod, [[.75, 1.36, 1.44], [1.26, 1.25, 1.16], [1.56, .87, .87], [2.26, .75, .75]], METAL);
            armor(pod, [[1.14, 1.39, 1.4], [1.32, 1.28, 1.21], [1.5, 1.05, 1.02]]);
            pod.box(0, .62, -.4, 1.66, 1.12, 2.29, RED, { tx: .65, tz: .84, top: FLARE, front: WINE });
            pod.box(.15, 1.21, -.46, .38, .12, 1.93, IVORY, { tz: .9 });
            for (const z of [-.65, -.39, -.13]) pod.box(.75, .77, z, .13, .55, .12, INK, { shiftX: -.14, shiftZ: -.17 });
            pod.box(0, .36, -1.7, .52, .33, .11, DARK, { top: STEEL });
            pod.box(0, .36, -1.77, .31, .12, .09, GOLD);
            pod.box(.63, .85, -1.14, .26, 1.19, .94, WINE, { shiftX: .19, shiftZ: -.48, tz: .61, top: GOLD, front: RED });
            pod.at({ x: .79, yaw: RIGHT }, m => {
                bearing(m, .12, .48, .26, .27, SLATE, STEEL, 8);
                m.ico(0, 0, .05, .23, GOLD, { sz: .44 });
            });
        });
    });
    for (const x of [-1.14, 1.14]) halo(head, glow, x, 0, 2.91, .54);
    return { body, head, headY: 2.04, glow, radius: 2 };
}

export function tank() {
    const body = new Geo({ vary: .035, seed: 7 });
    const head = new Geo({ vary: .025, seed: 8 }), glow = new Geo({ vary: 0 });
    armor(body, [[-2.36, 2.2, 1, .7], [-1.74, 3.06, 1.22, .68], [1.18, 3.1, 1.16, .7],
        [2.29, 2.06, .74, .6]], METAL);
    body.cylinder(0, 1.23, 0, 1.17, .24, 10, INK, { top: SLATE });
    body.mirror(g => {
        // A scalloped skirt sits above a dark, continuous track.
        g.at({ x: 1.53 }, track => {
            track.box(0, .5, 0, 1.16, 1, 4.12, INK, { tz: 1.12, top: DARK });
            for (let k = 0; k < 4; k++)
                track.box(0, .13 + k * .21, 2.1 + k * .044, 1.01, .1, .13, SLATE, { top: STEEL });
            for (let k = -2; k <= 2; k++) track.at({ x: .6, y: .44, z: k * .81, yaw: RIGHT }, hub => {
                hub.at({ pitch: RIGHT }, a => a.cylinder(0, 0, 0, .352, .11, 6, DARK, { top: SLATE }));
                hub.ico(0, 0, .07, .15, INK, { sz: .43 });
            });
            for (const z of [-1.52, -.08, 1.36]) {
                track.box(0, 1.1, z, 1.44, .6, 1.37, WINE, { front: RED, top: RED, tx: .75, tz: .87 });
                track.box(.68, .9, z, .21, .56, 1.16, SLATE, { shiftZ: -.21, top: STEEL, front: DARK });
                track.box(.79, .9, z, .05, .34, .18, GOLD, { shiftZ: -.14 });
            }
            track.box(0, 1.17, 1.82, 1.34, .4, 1, SLATE, { top: STEEL, tz: .88, tx: .82 });
            track.box(0, 1.16, 2.31, 1.05, .24, .12, INK);
            for (const x of [-.21, .21]) track.box(x, 1.16, 2.39, .29, .14, .08, GOLD);
            track.box(0, 1.42, 1.49, .43, .07, 1.45, IVORY);
        });
        g.box(.44, .64, 2.31, .79, .18, .1, GOLD, { shiftX: .17 });
        g.at({ x: .49, y: 1.12, z: 1.73, pitch: .22 }, m => m.box(0, 0, 0, .26, .08, 1.08, RED));
        g.box(1.46, 1.21, -2.22, .89, .14, .12, FLARE);
        for (const y of [.5, .76]) g.box(.44, y, -2.41, .65, .12, .19, SLATE, { top: STEEL });
    });
    armor(head, [[-1.72, 2.05, .92, .21], [-.93, 2.92, 1.42, .21], [.41, 2.9, 1.54, .19], [1.25, 1.95, 1.04, .19]]);
    armor(head, [[.86, 1.44, 1.17, .17], [1.44, 1.43, 1.03, .17], [2.03, 1.1, .94, .17]], METAL);
    head.mirror(g => {
        g.box(1.13, .44, -.41, .86, .98, 1.67, WINE, { front: RED, top: GOLD, tx: .75, shiftZ: -.51 });
        for (let k = 0; k < 3; k++) g.box(1.17, .96, -.4 - k * .41, .52, .12, .21, INK, { top: DARK, tx: .77 });
        g.box(1.49, .49, -.62, .14, .52, 1.13, INK, { shiftX: -.05, shiftZ: -.29 });
        for (let i = 0; i < 3; i++)
            g.box(1.56, .49, -.27 - i * .32, .03, .34, .14, FLARE, { shiftX: -.03, shiftZ: -.19 });
        g.box(.4, .26, -1.75, .6, .22, .13, SLATE, { top: STEEL });
    });
    head.box(0, .91, -.29, 1.21, .42, .99, DARK, { top: STEEL, tx: .78, shiftZ: -.21 });
    glow.box(0, 1, .11, .8, .12, .13, '#ff3310');
    halo(head, glow, 0, .17, 2.92, .68);
    return { body, head, headY: 1.49, glow, radius: 2.2 };
}

// The +X leg is mirrored by the actor. Its local origin is the hip.
function walkerLeg() {
    const g = new Geo({ vary: .033, seed: 10 });
    g.box(.06, -.45, -.31, .67, 1.21, .78, SLATE, { shiftX: -.23, shiftZ: .85, tx: 1.21, front: DARK });
    g.box(.06, -.5, .14, .58, .92, .21, RED, { shiftX: -.17, shiftZ: .65, tx: 1.34, top: FLARE });
    g.at({ x: .24, y: -.96, z: -.72, yaw: RIGHT }, knee => {
        knee.at({ pitch: RIGHT }, m => m.cylinder(0, 0, 0, .51, .93, 8, DARK, { top: INK }));
        bearing(knee, .49, .45, .24, .21, STEEL, IVORY, 8);
        knee.ico(0, 0, .46, .21, GOLD, { sz: .56 });
    });
    g.box(.18, -1.65, -.28, .63, 1.53, .78, DARK, { tx: 1.19, shiftZ: -.91 });
    g.box(.21, -1.57, .06, .84, 1.23, .6, SLATE, { front: STEEL, shiftZ: -.74, tx: 1.29 });
    g.box(.21, -1.38, .31, .73, .49, .24, RED, { shiftZ: -.29, tx: .84, top: FLARE });
    g.box(.21, -1.79, .54, .67, .2, .14, INK, { shiftZ: -.12 });
    for (const x of [-.13, .09, .31]) g.box(x + .12, -1.79, .61, .095, .14, .045, GOLD, { shiftZ: -.08 });
    g.box(.2, -2.38, .37, 1.02, .34, 1.79, INK, { tx: .95, tz: .88 });
    g.box(.2, -2.17, .46, .96, .37, 1.36, WINE, { top: RED, front: RED, tx: .82, tz: .63, shiftZ: -.29 });
    g.box(.2, -2.1, .95, .36, .23, .11, GOLD, { shiftZ: -.36 });
    return g;
}

export function walker() {
    const body = new Geo({ vary: .025, seed: 9 });
    const head = new Geo({ vary: .028, seed: 11 }), glow = new Geo({ vary: 0 });
    body.box(0, 2.58, 0, 1.41, .69, 1.12, SLATE, { tx: 1.22, tz: 1.12, front: DARK });
    body.cylinder(0, 2.88, 0, .71, .35, 10, INK, { radiusTop: .89 });
    body.box(0, 2.62, .55, .89, .26, .19, GOLD, { tx: .67 });
    body.mirror(g => g.box(.92, 2.55, .16, .98, .73, 1.09, WINE, { top: RED, front: RED, tx: .81, shiftX: -.11 }));

    armor(head, [[-1.09, 1.77, 1.4, .17], [-.31, 2.59, 2.11, .19], [.64, 2.49, 1.88, .19], [1.21, 1.65, 1.45, .18]], METAL);
    plate(head, [[-1.02, .53], [-.72, 1.1], [0, 1.34], [.72, 1.1], [1.02, .53], [0, .38]], 1.36, 1.19, RED, FLARE);
    plate(head, [[-.21, .92], [0, 1.13], [.21, .92], [0, .6]], 1.42, .11, GOLD, IVORY);
    head.box(0, .07, 1.21, 1.42, .68, .16, INK, { tx: 1.25 });
    glow.ico(0, .11, 1.35, .42, '#ff4021', { sx: 1.53, sy: .76, sz: .42 });
    glow.ico(0, .11, 1.49, .24, '#ffe867', { sx: .51, sy: 1.15, sz: .47 });
    head.mirror(g => {
        plate(g, [[.07, -.5], [.15, -.23], [.91, -.06], [.65, -.57]], 1.37, .82, IVORY, STEEL);
        // Tall raised shoulder plates give the walker a horned silhouette.
        g.box(1.35, .32, -.21, 1.21, 1.06, 1.63, DARK, { tx: .82, top: STEEL });
        g.box(1.4, .97, -.27, .93, 1.15, 1.82, WINE, { front: RED, top: FLARE, tx: .46, tz: .33, shiftX: .59, shiftZ: -.95 });
        g.box(1.61, 1.06, -.03, .41, .71, .15, GOLD, { shiftX: .36, shiftZ: -.96, tx: .58 });
        g.box(1.92, .31, -.18, .21, .62, 1.42, SLATE, { tx: .9, shiftX: -.07, top: STEEL });
        for (const z of [-.54, -.17, .2]) g.box(2, .31, z, .095, .38, .17, INK, { shiftX: -.04, shiftZ: -.14 });
        g.box(.66, .11, -1.09, .56, 1.21, .59, DARK, { top: STEEL, tx: .67 });
        for (let k = 0; k < 3; k++) g.box(.66, -.18 + k * .25, -1.4, .34, .11, .13, RED);
        g.at({ x: 1.56, y: -.36 }, claw => {
            armor(claw, [[-.85, .98, 1.21], [.36, 1.47, 1.53], [.89, 1.09, 1.21]]);
            bearing(claw, .99, .55, .31, .21, SLATE, IVORY, 8);
            for (const side of [-1, 1]) claw.at({ x: side * .41 }, talon => {
                armor(talon, [[.79, .44, .67], [1.24, .52, .62, -.08], [1.71, .06, .13, .05]], METAL, IVORY);
            });
        });
    });
    glow.mirror(g => g.ico(1.56, -.36, .94, .34, '#ff9625', { sz: .69 }));
    return { body, head, headY: 3.52, glow, radius: 2.2, leg: walkerLeg(), legX: .85, legY: 2.55 };
}
