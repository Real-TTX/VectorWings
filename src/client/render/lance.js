// VW-3 Lanze. All moving surfaces are authored in ship coordinates. The two
// wing spars and their hinge lines share the same sweep and negative dihedral.
import { shade } from './kit.js';

const PEARL = '#edf4ff', SILVER = '#b7c8e8', ALLOY = '#7b8fae', STEEL = '#414f6b';
const INK = '#0a1532', NAVY = '#142d72', BLUE = '#1747be', AZURE = '#346bfa';
const ICE = '#78eeff';

function hull(g, rings, palette, cap = INK) {
    g.loft(rings.map(([z, w, h, y]) => ({ z, w, h, y })), 8, cap,
        { colors: (_, f) => palette[[1, 0, 1, 2, 3, 4, 3, 2][f]] });
}

const pearl = [PEARL, SILVER, ALLOY, STEEL, NAVY];
const blue = [AZURE, BLUE, NAVY, INK, NAVY];

// A narrow team stripe crosses the canopy sill. The dorsal fairing slopes down
// to the louvred central cooling bay facing the chase camera.
function spine(body, lamps, accent) {
    hull(body, [[-2.03, .76, .64, .02], [-1.6, 1.12, .95, .04], [-.63, 1.23, .99, .06],
        [.76, .93, .71, .06], [1.71, .53, .42, .02], [2.67, .06, .06, -.06]], pearl, ALLOY);
    hull(body, [[-.87, .39, .31, .49], [-.28, .84, .74, .44],
        [.53, .73, .71, .4], [1.32, .43, .21, .33], [1.64, .08, .08, .25]],
    ['#507cb6', '#1d4686', '#0a2245', INK, INK]);
    hull(body, [[-.36, .86, .77, .44], [-.27, .88, .78, .44]], [ALLOY, STEEL, NAVY, STEEL, NAVY]);
    hull(body, [[-1.99, .73, .34, .24], [-1.32, .94, .46, .32], [-.51, .79, .53, .46],
        [-.34, .62, .39, .48]], [PEARL, PEARL, SILVER, STEEL, INK]);
    body.at({ y: .537, z: -1.32, pitch: -.207 }, g => {
        g.plate([[-.17, -.64], [.17, -.64], [.105, .58], [-.105, .58]], .045, STEEL, { edge: SILVER });
        g.plate([[-.13, -.64], [.13, -.64], [.095, -.41], [-.095, -.41]], .027, accent, { y: .029 });
        for (let i = 0; i < 4; i++)
            g.box(0, .038, -.3 + .162 * i, .233 - i * .013, .043, .092, NAVY, { top: ALLOY, shiftZ: .028 });
    });
    body.box(0, .015, -2.046, .6, .48, .17, STEEL, { top: ALLOY, tx: .91, back: INK });
    for (let i = 0; i < 3; i++)
        body.box(0, .066 - .098 * i, -2.15, .37 + .05 * i, .049, .09, STEEL, { top: ALLOY, shiftZ: .059 });
    lamps.box(0, .176, -2.144, .36, .053, .04, ICE);
    body.mirror(g => {
        g.plate([[.24, 1.63], [.84, .76], [.64, .55], [.26, .86]], .136, BLUE, { edge: SILVER, under: NAVY });
        g.plate([[.23, 1.58], [.46, 1.25], [.46, 1.04], [.25, 1.29]], .044, accent, { y: .081 });
        g.box(.39, .21, -1.53, .18, .42, .75, SILVER, { shiftZ: .22, tx: .72, top: PEARL });
        g.box(.31, .23, -1.929, .088, .24, .26, BLUE, { back: accent });
    });
}

const height = x => .096 - .155 * (x - 1.16);
const sweep = x => -1.19 - .26 * (x - 1.16);

// Pigment boundaries follow the shape of the six-sided airfoil. No coplanar
// decal polygons, even where the white chevron meets the wingtip strip.
function wing(g, accent) {
    let last;
    for (const [x, top, trim] of [[.62], [1.18, SILVER, PEARL], [1.91, PEARL, SILVER],
        [2, NAVY, BLUE], [2.26, accent, shade(accent, 1.16)], [2.33, NAVY, NAVY],
        [2.75, PEARL, SILVER], [2.782, SILVER, ALLOY], [3.12, PEARL, SILVER], [3.36, BLUE, AZURE]]) {
        const y = height(x), front = .68 - .98 * (x - .62), back = x < 2.76 ? sweep(x) : x < 3.36 ? -1.993 : front;
        const chord = front - back, thickness = Math.min(1, chord * 1.42);
        const ring = [
            [x, y, front], [x, y + .083 * thickness, front - .12 * chord],
            [x, y + .124 * thickness, front - .41 * chord], [x, y + .038 * thickness, back],
            [x, y - .084 * thickness, back], [x, y - .096 * thickness, front - .27 * chord]
        ];
        if (last) {
            const inside = ring.map((v, i) => v.map((c, j) => (c + last[i][j]) / 2))
                .reduce((a, p) => a.map((v, j) => v + p[j] / 6), [0, 0, 0]);
            const colors = [SILVER, top, trim, INK, NAVY, ALLOY];
            for (let k = 0; k < ring.length; k++) {
                const n = (k + 1) % ring.length;
                g.quad(last[k], last[n], ring[n], ring[k], colors[k], inside);
            }
        }
        last = ring;
    }
    // A structural shoulder plate bridges the two roots.
    g.plate([[.24, 1.23], [1.25, -.016], [1.18, -1.48], [.24, -1.68]], .25, SILVER,
        { y: -.022, edge: ALLOY, under: NAVY });
    for (const x of [1.451, 1.735])
        g.box(x, height(x) + .128, sweep(x) + .568, .083, .098, .249, STEEL, { shiftZ: .049, top: SILVER });
    g.at({ x: 3.05, y: height(3.05), z: -1.9, roll: -.16 }, m => {
        m.loft([{ z: -.14, w: .13, h: .09 }, { z: .12, w: .17, h: .14 }, { z: .32, w: 0, h: 0 }], 5, NAVY);
    });
}

// Octagonal intake lips, silver heat shields and an underslung cobalt keel
// frame each nozzle. The dark gap at the rear separates the rings from the hull.
function housing(g, accent) {
    hull(g, [[-2.085, .789, .79, -.02], [-1.92, .99, 1, -.02],
        [-1.1, 1.08, 1.14, -.022], [-.24, .95, .81, .02], [.41, .68, .47, .06]], blue);
    hull(g, [[.41, .72, .52, .06], [.51, .624, .427, .06]], [PEARL, SILVER, STEEL, STEEL, NAVY]);
    hull(g, [[.505, .46, .33, .06], [.516, .44, .31, .06]], blue);
    hull(g, [[-2.067, .817, .84, -.02], [-1.968, .953, .962, -.02]], [ALLOY, STEEL, ALLOY, INK, STEEL]);
    g.box(.43, .035, -1.54, .23, .47, .94, STEEL, { tx: .69, tz: .91, top: SILVER, back: NAVY });
    for (let j = 0; j < 3; j++)
        g.box(.452, .277, -1.68 + j * .152, .104, .039, .099, INK, { shiftZ: .04 });
    g.box(.04, -.548, -1.318, .11, .689, .47, NAVY, { shiftZ: .16, tx: 3.39, tz: 2.83, back: BLUE });
    g.box(.038, -.777, -1.434, .147, .118, .225, accent, { shiftZ: -.038, tx: 1.25, tz: 1.44 });
}

// Wide sapphire blades with two faces meeting at a hard central fold.
// A distinct trailing rudder on each blade turns about the tilted rear spar.
function blade(g, accent) {
    g.box(.82, .798, -1.08, .412, 1.073, 1.54, BLUE,
        { tx: .18, tz: .18, shiftX: .345, shiftZ: -.71, front: AZURE, back: NAVY });
    for (const t of [.283, .694])
        g.box(.82 + .345 * t, .261 + t * 1.073, -1.85 - t * .079, .18 - .14 * t, .085, .127, STEEL, { shiftX: .027 });
    for (const face of [-1, 1]) {
        const a = [.82 + .206 * face, .262, -.31], b = [1.165 + .037 * face, 1.334, -1.65];
        const c = [b[0], b[1], -1.93], d = [a[0], a[1], -1.85], rib = [.95 + .197 * face, .69, -1.32];
        const center = [.965, .72, -1.31];
        g.tri(a, b, rib, AZURE, center);
        g.tri(b, c, rib, accent, center);
        g.tri(c, d, rib, BLUE, center);
        g.tri(d, a, rib, NAVY, center);
    }
}

// One spanwise row of hinged panels made from a folded front edge and a
// bevelled rear. Their axes follow the sweep to keep the bearings attached.
function panel(g, x0, x1, z, y, d0, d1, upper, aft, under) {
    const section = (x, d) => {
        const a = height(x) + y, f = sweep(x) + z, b = f - d;
        return [[x, a, f], [x, a + .055, f - .061], [x, a + .007, b], [x, a - .064, b], [x, a - .066, f - .05]];
    };
    const a = section(x0, d0), b = section(x1, d1);
    const x = .5 * (x0 + x1), center = [x, height(x) + y - .014, sweep(x) + z - .25 * (d0 + d1)];
    g.poly(a, STEEL, center);
    g.poly(b, STEEL, center);
    const tones = [ALLOY, upper, aft, under, INK];
    for (let j = 0; j < 5; j++) {
        const k = (j + 1) % 5;
        g.quad(a[j], a[k], b[k], b[j], tones[j], center);
    }
}

function controls(hinge, accent, side) {
    const axis = [1, -.155 * side, -.26 * side];
    hinge('flap', side, [side * 1.3, height(1.3), sweep(1.3)], axis, (body, lamps) => {
        body.at({ sx: side }, g => {
            panel(g, 1.323, 1.92, -.014, 0, .494, .427, PEARL, ALLOY, NAVY);
            panel(g, 1.948, 2.246, -.014, 0, .427, .378, accent, shade(accent, .85), BLUE);
            panel(g, 2.27, 2.753, -.014, 0, .375, .315, SILVER, NAVY, BLUE);
            g.box(1.41, -.002, -1.6, .107, .139, .53, STEEL, { tx: .84, top: SILVER, back: INK });
        });
        lamps.at({ sx: side }, g => panel(g, 1.544, 1.822, -.408, -.019, .113, .078, ICE, ICE, BLUE));
    });
    hinge('brake', side, [side * 1.38, height(1.38) + .178, sweep(1.38) + .597], axis, (body, lamps) => {
        body.at({ sx: side }, g => {
            panel(g, 1.354, 1.831, .596, .178, .61, .526, BLUE, SILVER, STEEL);
            panel(g, 1.414, 1.753, .453, .202, .413, .363, PEARL, accent, NAVY);
        });
        lamps.at({ sx: side }, g => panel(g, 1.407, 1.757, .075, .163, .107, .061, accent, accent, accent));
    });
    hinge('rudder', side, [.82 * side, .27, -1.85], [.345 * side, 1.073, -.079], (body, lamps) => {
        body.at({ sx: side }, g => {
            g.box(.88, .808, -2.065, .24, .817, .373, NAVY,
                { shiftX: .263, shiftZ: .069, tx: .305, tz: .319, back: BLUE, top: accent });
            g.box(1.073, 1.101, -2.011, .122, .138, .157, accent, { shiftX: .044, shiftZ: .024, tx: .756, tz: .783 });
        });
        lamps.at({ sx: side }, g => g.box(.925, .621, -2.233, .078, .214, .059, ICE, { shiftX: .069, shiftZ: .056 }));
    });
}

export function lance({ body, lamps, accent, hinge }) {
    spine(body, lamps, accent);
    body.mirror(g => {
        wing(g, accent);
        g.at({ x: .82 }, m => housing(m, accent));
        blade(g, accent);
    });
    lamps.mirror(g => {
        g.box(3.05, height(3.05), -2.046, .103, .077, .042, ICE);
        g.box(1.247, .049, -2.02, .129, .064, .052, ICE);
        g.box(.82, .051, .526, .372, .056, .025, ICE);
    });
    for (const side of [-1, 1]) controls(hinge, accent, side);
    return { wingtips: [-1, 1].map(side => [3.05 * side, height(3.05), -2.066]) };
}
