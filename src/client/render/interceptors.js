// Hostile interceptors face +Z. Folded skins, markings and lamps all travel
// with the instanced hull, including the outboard panels that articulate.
import { Geo } from './kit.js';

const INK = '#101528', NAVY = '#252f4b', STEEL = '#51627e', RIM = '#a4bed1';
const WINE = '#78152f', RED = '#ed2b27', SCARLET = '#ff5928', GOLD = '#ffb522';

// Each station gives x, rise, sweep, chord and thickness. Changing the colour
// between stations puts stripes on the folded skin with no overlapping decals.
function blade(g, stations) {
    let previous;
    for (const [x, y, z, chord, h, top, under, trim] of stations) {
        const edge = [
            [x, y, z + chord * .58], [x, y + h * .54, z + chord * .24],
            [x, y + h * .28, z - chord * .42], [x, y - h * .36, z - chord * .42],
            [x, y - h * .46, z + chord * .3]
        ];
        if (previous) {
            const center = [(x + previous.x) / 2, (y + previous.y) / 2, (z + previous.z) / 2];
            const colors = [trim, top, under, under, trim];
            for (let j = 0; j < edge.length; j++) {
                const k = (j + 1) % edge.length;
                g.quad(previous.edge[j], edge[j], edge[k], previous.edge[k], colors[j], center);
            }
        } else {
            g.poly(edge, NAVY, [x + 1, y, z]);
        }
        previous = { x, y, z, edge };
    }
    g.poly(previous.edge, INK, [previous.x - 1, previous.y, previous.z]);
}

// A bevel catches the sun, then a dark inset separates the exhaust from
// the hull. The rear remains distinct in crossing and overtaking formations.
function exhaust(body, glow, x, y, z, r) {
    const point = (i, radius, depth) => {
        const a = (i + .5) * Math.PI / 4;
        return [x + Math.cos(a) * radius * r, y + Math.sin(a) * radius * r, z + depth * r];
    };
    const inside = [x, y, z + r];
    for (let i = 0; i < 8; i++) {
        const band = (g, a, b, c, d, color) =>
            g.quad(point(i, a, b), point(i + 1, a, b), point(i + 1, c, d), point(i, c, d), color, inside);
        band(body, 1.08, .68, 1, .14, i % 2 ? STEEL : NAVY);
        band(body, 1, .14, .92, 0, RIM);
        band(body, .92, 0, .68, 0, INK);
        band(glow, .68, 0, .46, -.26, '#ff4714');
        glow.tri(point(i, .46, -.26), point(i + 1, .46, -.26), [x, y, z - r * .88], '#ffe9a1', inside);
    }
}

function wings(g, ace) {
    const root = [.74, .03, -.34, 1.46, .32];
    if (ace) {
        // Opposed swept blades give the squadron leader its X silhouette.
        blade(g, [root, [1.05, .03, -.42, 1.36, .34, RED, WINE, GOLD],
            [1.39, .26, -.62, 1.08, .34, RED, RED, GOLD], [1.51, .38, -.73, .94, .3, INK, NAVY, RIM],
            [1.63, .51, -.86, .79, .27, GOLD, GOLD, GOLD], [2.14, 1.1, -1.44, 0, 0, RED, RED, GOLD]]);
        blade(g, [[.76, -.04, -.11, .96, .24], [1.05, -.13, -.09, .88, .22, NAVY, INK, STEEL],
            [1.37, -.37, .1, .71, .23, RED, WINE, GOLD], [1.64, -.6, .38, .39, .19, WINE, RED, SCARLET],
            [1.86, -.83, .67, 0, 0, GOLD, GOLD, GOLD]]);
    } else {
        blade(g, [root, [1.05, .03, -.37, 1.37, .32, NAVY, INK, STEEL],
            [1.32, .13, -.45, 1.16, .33, RED, WINE, SCARLET], [1.41, .15, -.5, 1.09, .31, RIM, STEEL, RIM],
            [1.56, .17, -.59, .93, .28, NAVY, INK, STEEL], [2.21, .36, -1.1, 0, 0, RED, RED, SCARLET]]);
        blade(g, [[.81, -.07, -.5, .76, .25], [1.06, -.22, -.57, .68, .2, STEEL, INK, NAVY],
            [1.44, -.72, -1.11, 0, 0, RED, RED, RED]]);
        g.loft([{ z: -1.06, x: 1.54, y: .16, w: .18, h: .16 },
            { z: -.33, x: 1.54, y: .17, w: .25, h: .37 }, { z: .27, x: 1.54, y: .17, w: 0, h: 0 }],
        5, INK, { colors: (k, i) => i <= 1 ? (k ? SCARLET : RED) : NAVY });
    }
}

export function fighter(variant = 0) {
    const ace = variant === 1;
    const body = new Geo({ vary: .028, seed: 33 + variant });
    const glow = new Geo({ vary: 0 });
    const edge = ace ? GOLD : SCARLET;
    const armor = ace ? RED : STEEL;
    // Chiselled nose, smoked canopy, and a keel that shields the belly.
    body.loft([
        { z: -1.27, w: .65, h: .58 }, { z: -.56, w: 1.26, h: .94, y: .04 },
        { z: .7, w: 1.06, h: .84 }, { z: 1.08, w: .74, h: .6, y: -.06 },
        { z: 1.64, w: .05, h: .14, y: -.2 }
    ], 8, INK, { colors: (k, i) => i > 3 && i < 7 ? NAVY : i === 1 ? armor : k === 3 ? STEEL : INK });
    body.loft([
        { z: -.87, w: .06, h: .15, y: .33 }, { z: -.23, w: .76, h: .65, y: .34 },
        { z: .47, w: .62, h: .49, y: .39 }, { z: 1.02, w: 0, h: 0, y: .21 }
    ], 6, NAVY, { colors: (k, i) => k === 0 ? armor : i === 1 ? '#789bcc' : '#203155' });
    body.loft([{ z: -.77, w: .33, h: .14, y: -.36 }, { z: .07, w: .51, h: .42, y: -.39 },
        { z: 1.43, w: 0, h: 0, y: -.27 }], 5, NAVY, { colors: (_, i) => i === 3 ? INK : armor });
    for (let i = 0; i < 3; i++) body.box(0, .16 - .14 * i, -1.302, .46 - i * .06, .06, .1, STEEL, { top: RIM });
    if (ace) body.loft([
        { z: -1.44, w: 0, h: 0, y: .18 }, { z: -.84, w: .26, h: .55, y: .49 },
        { z: -.4, w: .21, h: .34, y: .48 }, { z: -.12, w: 0, h: 0, y: .55 }
    ], 4, WINE, { twist: 0, colors: (_, i) => i < 2 ? GOLD : RED });
    body.mirror(g => {
        wings(g, ace);
        // Angular shoulders frame the recessed red visor.
        g.loft([{ z: -1.32, x: .66, w: .65, h: .66 }, { z: -.64, x: .66, w: .8, h: .92 },
            { z: .46, x: .66, w: .72, h: .72, y: .03 }, { z: .82, x: .66, w: .59, h: .51 }],
        8, INK, { colors: (k, i) => i >= 4 && i <= 6 ? NAVY : i === 1 ? edge : k === 1 ? RED : WINE });
        g.loft([{ z: .41, x: .58, w: .54, h: .42, y: -.23 }, { z: .99, x: .55, w: .39, h: .28, y: -.28 },
            { z: 1.45, x: .42, w: 0, h: 0, y: -.37 }], 5, STEEL, { colors: (_, i) => i < 2 ? armor : INK });
        g.at({ x: .6, y: .24, z: -.7, roll: ace ? 1.88 : 1.18 }, m => {
            m.plate([[0, .75], [.68, -.3], [.7, -.64], [0, -.49]], .13, RED, { edge, under: WINE });
            m.plate([[.19, .23], [.47, -.16], [.5, -.43], [.19, -.19]], .15, NAVY, { edge: STEEL, under: NAVY });
        });
        for (let i = 0; i < 2; i++) g.box(.98, .02, -.38 + i * .28, .12, .38, .12, NAVY, { shiftZ: -.17, top: RIM });
        for (let i = 0; i < 2; i++) g.box(.65, .392 - i * .019, -.14 + i * .23, .3, .07, .13, STEEL,
            { tx: .8, top: INK, front: STEEL });
        g.at({ x: .66, y: .21, z: .78, roll: .33 }, m =>
            m.box(0, 0, 0, .7, .14, .31, WINE, { top: RED, front: edge, tx: .84 }));
    });
    glow.mirror(g => {
        g.at({ x: .655, y: .025, z: .834, roll: .33 }, m => {
            m.box(0, 0, 0, .45, .146, .054, '#ff241c', { tx: 1.17 });
            m.box(-.04, .015, .034, .27, .066, .029, '#ffdc77');
        });
        g.at({ x: .3, y: .2, z: 1.03, yaw: .45, roll: .29 }, m => m.box(0, 0, 0, .35, .074, .1, '#ff3c18'));
    });
    for (const side of [-1, 1]) exhaust(body, glow, side * .66, 0, -1.49, .332);
    return { body, glow, radius: 1.7, wingStart: 1.05, wingY: .03, exhaustZ: -1.49 };
}

export function drone() {
    const body = new Geo({ vary: .024, seed: 15 });
    const glow = new Geo({ vary: 0 });
    // A suspended optic sits between segmented, open crescents. Negative
    // space keeps it recognisable against the terrain as it rolls.
    body.loft([{ z: -.59, w: .69, h: .7 }, { z: -.08, w: 1.23, h: 1.18 },
        { z: .36, w: 1.08, h: 1.02 }, { z: .53, w: .85, h: .82 }],
    8, INK, { colors: (k, i) => k === 1 ? NAVY : k === 2 ? (i % 2 ? RIM : STEEL) : STEEL });
    body.mirror(g => {
        g.box(.74, 0, -.1, .75, .26, .5, STEEL, { top: RIM, bottom: INK, front: NAVY });
        for (const sz of [-1, 1]) g.at({ sz, pitch: Math.PI / 2 }, m => {
            m.plate([[.75, -.05], [1.12, -.16], [.87, -.74], [.53, -.68]], .42, NAVY, { under: RED, edge: STEEL });
            m.plate([[.91, -.69], [.34, -1.12], [.53, -.68]], .4, RED, { under: SCARLET, edge: RED });
            m.plate([[.92, -.2], [1.12, -.16], [.91, -.61], [.75, -.57]], .46, RED, { under: RED, edge: SCARLET });
            m.plate([[.75, -.17], [.85, -.2], [.68, -.54], [.57, -.52]], .43, STEEL, { under: RIM, edge: STEEL });
        });
        blade(g, [[.77, 0, -.11, .59, .45], [1.15, .12, -.17, .45, .33, RED, WINE, SCARLET],
            [1.62, .59, -.53, 0, 0, NAVY, INK, RIM]]);
    });
    glow.loft([{ z: .5, w: .73, h: .72 }, { z: .64, w: .57, h: .57 }, { z: .78, w: .21, h: .41 }],
        8, '#fff3a6', { colors: k => k === 0 ? '#ff1c29' : '#ff6b15' });
    glow.mirror(g => {
        g.box(.91, 0, .218, .24, .12, .082, '#ffb82b');
        for (const sign of [-1, 1]) g.at({ x: .75, y: sign * .7, roll: sign * .58 }, m =>
            m.box(0, 0, .222, .23, .068, .045, '#ffa226'));
    });
    exhaust(body, glow, 0, 0, -.74, .36);
    return { body, glow, radius: 1.3, exhaustZ: -.74 };
}
