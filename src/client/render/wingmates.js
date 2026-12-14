// The forward-swept Sperber and the gull-wing Bastion. All hinges are in
// ship coordinates so that the lamps travel with their control surfaces.
import { shade } from './kit.js';

const PEARL = '#f3f9ff', ICE = '#b7cde9', STEEL = '#697f9e', SLATE = '#3e5178';
const INK = '#0c1631', NAVY = '#132968', BLUE = '#214cca', SKY = '#4d96fa';
const ION = '#75ecff';
const shell = [ICE, PEARL, ICE, STEEL, SLATE, INK, SLATE, STEEL];
const dark = [STEEL, SLATE, STEEL, INK, NAVY, INK, NAVY, INK];
const lacquer = [BLUE, SKY, BLUE, NAVY, NAVY, INK, NAVY, NAVY];
const glazing = ['#15529e', '#81dfff', '#2168bb', '#122658', INK, INK, INK, '#152b63'];
const livery = c => [c, shade(c, 1.18), c, shade(c, .72), NAVY, INK, NAVY, shade(c, .72)];

// Longitudinal stations run aft to nose, including the recessed rear bulkhead.
function fairing(g, rings, skins, cap = INK) {
    g.loft(rings.map(([z, w, h, y, x]) => ({ z, w, h, y, x })), 8, cap,
        { colors: (k, f) => skins[k][f] });
}

// Folded wings. Each station is x, height, leading edge, trailing edge,
// thickness and colours. The graphics are cut directly into the faces.
function wing(g, stations) {
    let edge;
    for (const [x, y, front, back, h, paint, leading = PEARL, rim = STEEL] of stations) {
        const chord = front - back;
        const next = [[x, y, front], [x, y + h * .5, front - .23 * chord],
            [x, y + h * .32, back], [x, y - h * .34, back], [x, y - h * .5, front - .32 * chord]];
        const mid = [x, y, .5 * (front + back)];
        if (edge) {
            const inside = mid.map((v, i) => (v + edge.mid[i]) / 2);
            const colors = [leading, paint, rim, NAVY, ICE];
            for (let k = 0; k < 5; k++) {
                const j = (k + 1) % 5;
                g.quad(edge.points[k], edge.points[j], next[j], next[k], colors[k], inside);
            }
        } else g.poly(next, STEEL, [x + 1, y, back]);
        edge = { points: next, mid };
    }
    const [x, y, z] = edge.mid;
    g.poly(edge.points, INK, [x - 1, y, z]);
}

// Both trailing edges rotate up around +X. The spanwise slope reverses
// across the ship, so the left pivot runs from tip to root.
function elevon(hinge, side, a, b, accent) {
    const [x, y, z] = a;
    const dx = b[0] - x, dy = b[1] - y, dz = b[2] - z;
    const length = Math.hypot(dx, dy, dz);
    const axis = [dx / length, side * dy / length, side * dz / length];
    hinge('flap', side, [side * x, y, z], axis, (g, lights) => {
        const section = (t, paint, trim) => {
            const fore = z + dz * t;
            return [x + dx * t, y + dy * t, fore, fore - a[3] * (1 - t) - b[3] * t,
                .119 - t * .042, paint, trim, paint === accent ? accent : SLATE];
        };
        g.at({ sx: side }, m => wing(m, [section(0), section(.22, BLUE, INK), section(.25, INK, INK),
            section(.7, ICE, PEARL), section(.86, accent, PEARL), section(1, NAVY, BLUE)]));
        const [u, v, , w] = section(.28), [p, q, , r] = section(.66);
        lights.at({ sx: side }, m => m.quad([u, v + .019, w - .006], [p, q + .019, r - .006],
            [p, q - .021, r - .006], [u, v - .021, w - .006], ION, [u, v, w + 1]));
    });
}

// A pair of independently opening heat vanes over the exhaust plenum.
function shutter(hinge, side, x, y, z, width, length, accent) {
    const pose = { x: x * side, y, z, sx: side * width, sz: length };
    hinge('brake', side, [x * side, y, z], [1, 0, 0], (g, lights) => {
        g.at(pose, m => {
            m.plate([[-.48, .02], [.41, .02], [.5, -.8], [.31, -1], [-.46, -.93]], .082, BLUE,
                { edge: STEEL, under: INK });
            m.plate([[-.47, -.66], [.44, -.56], [.46, -.76], [-.47, -.86]], .012, accent, { y: .045 });
            for (let i = 0; i < 3; i++) {
                const station = -.16 - i * .145;
                m.box(-.03, .048, station, .64, .022, .078, NAVY, { top: INK });
                m.box(-.03, -.047, station, .61, .032, .072, STEEL, { bottom: SLATE, back: ICE });
            }
        });
        lights.at(pose, m => m.box(-.04, -.04, -.77, .59, .018, .11, '#ff7827'));
    });
}

// VW-5 Sperber. A narrow central spine, canted fork tail and forward-reaching
// wings frame a single large outlet. The canards echo the tips in plan view.
export function sparrow({ body, lamps, accent, hinge }) {
    const team = livery(accent);
    fairing(body, [[-2.11, .94, .94], [-1.89, 1.06, 1.06], [-1.78, 1.05, 1.08],
        [-.94, .91, .9, .034], [.32, .82, .64, .054], [1.32, .67, .5], [1.82, .52, .43],
        [2.02, .44, .36], [2.74, .18, .16, -.066], [3, 0, 0, -.09]],
    [dark, team, lacquer, shell, shell, lacquer, team, shell, dark]);
    fairing(body, [[-.65, .21, .22, .39], [-.03, .58, .48, .41], [.12, .59, .49, .41],
        [.76, .53, .47, .4], [1.38, .32, .27, .32], [1.7, 0, 0, .21]],
    [shell, dark, glazing, glazing, lacquer]);
    body.box(0, .47, -1.32, .37, .168, 1.13, INK, { tx: .66, top: SLATE });
    for (let i = 0; i < 4; i++) body.box(0, .559, -1.01 - .174 * i, .23, .046, .075, ICE, { top: PEARL });
    lamps.box(0, .502, -1.89, .22, .034, .028, ION);
    body.mirror(g => {
        wing(g, [[.24, -.031, 1.77, 1.16, .15], [.64, .04, 1.53, 1.14, .11, PEARL],
            [.84, .065, 1.43, 1.1, .088, accent, SKY], [1.04, .1, 1.27, 1.08, .036, NAVY, BLUE]]);
        wing(g, [[.31, -.12, -.18, -1.84, .29], [.79, -.118, .02, -1.51, .246, BLUE, ICE],
            [1.06, -.143, .17, -1.321, .218, accent], [1.12, -.148, .206, -1.279, .21, INK, NAVY],
            [1.72, -.204, .51, -.858, .17, PEARL], [2, -.23, .65, -.661, .15, accent, accent],
            [2.09, -.24, .69, -.598, .14, NAVY, BLUE], [2.38, -.264, .86, -.395, .126, ICE],
            [2.57, -.28, .99, -.262, .096, BLUE, SKY]]);
        // The winglet has its own swept facet and wraparound cap.
        g.at({ x: 2.45, y: -.246, z: .14, roll: 1.06 }, m =>
            wing(m, [[0, 0, .79, -.42, .159], [.38, 0, .38, -.46, .107, BLUE, ICE],
                [.53, 0, .18, -.48, .082, accent, accent], [.65, 0, -.03, -.48, .047, NAVY, BLUE]]));
        // Recessed cooling cassettes on each side of the main engine.
        fairing(g, [[-2.07, .323, .33, .009, .578], [-1.94, .459, .465, .02, .58],
            [-1.38, .56, .57, .025, .571], [-.31, .46, .44, .042, .42], [.43, 0, 0, .049, .31]],
        [dark, shell, lacquer, shell]);
        g.box(.573, .01, -2.078, .16, .237, .03, NAVY);
        for (let i = 0; i < 3; i++) g.box(.594, .09 - .08 * i, -2.103, .23, .027, .048, ICE);
        g.box(.79, .019, -1.46, .087, .16, .49, INK, { tx: .7 });
        for (let i = 0; i < 3; i++) g.box(.834, .028, -1.29 - .16 * i, .031, .172, .075, STEEL, { shiftZ: -.038 });
        g.at({ x: .502, y: .117, z: -1.186, roll: .98 }, f => wing(f, [
            [0, 0, .96, -.649, .3], [.41, .005, .492, -.751, .23, BLUE, ICE],
            [.72, .014, .124, -.829, .19, NAVY, SKY], [.97, .024, -.17, -.889, .145, accent, PEARL, accent],
            [1.02, .03, -.23, -.903, .126, PEARL], [1.26, .04, -.596, -.97, .059, BLUE, SKY]
        ]));
        g.box(.345, .333, -1.298, .36, .27, .777, SLATE, { top: INK, tx: .71 });
        g.box(.314, .462, -.977, .302, .11, .13, STEEL, { top: ICE, tx: .8 });
    });
    lamps.mirror(g => {
        g.box(.59, .185, -1.922, .196, .043, .095, accent);
        g.box(.667, .01, -2.109, .044, .218, .025, ION);
        g.box(2.51, -.211, -.29, .156, .063, .056, accent);
    });
    for (const side of [-1, 1]) {
        elevon(hinge, side, [.864, -.125, -1.446, .451], [2.37, -.263, -.388, .303], accent);
        shutter(hinge, side, .306, .501, -.97, .3, .837, accent);
    }
    return { wingtips: [[-2.51, -.211, -.29], [2.51, -.211, -.29]] };
}

// VW-9 Bastion. Heavy shoulders saddle the four low-mounted pods. Their
// louvred covers open independently of the trailing gull-wing surfaces.
export function bastion({ body, lamps, accent, hinge }) {
    const team = livery(accent);
    fairing(body, [[-2.25, .825, .592, .06], [-2.117, 1.058, .82, .069],
        [-1.46, 1.54, 1.08, .08], [-.67, 1.73, 1.21, .051], [.51, 1.53, 1.08],
        [1.32, 1.182, .81], [1.57, 1.01, .62], [2.28, .36, .34, -.113], [2.414, .168, .17, -.119]],
    [dark, shell, lacquer, shell, shell, team, shell, dark]);
    fairing(body, [[-.871, .38, .32, .534], [-.432, .808, .544, .553], [-.28, .832, .584, .56],
        [.626, .72, .557, .546], [1.19, .472, .366, .514], [1.53, 0, 0, .292]],
    [shell, dark, glazing, glazing, lacquer]);
    // Raised central thermal spine and deep-set, stacked rear louvers.
    body.box(0, .536, -1.353, .75, .27, 1.45, NAVY, { tx: .66, top: SLATE, back: BLUE });
    body.box(0, .678, -1.378, .4, .041, 1.16, INK);
    for (let i = 0; i < 5; i++)
        body.box(0, .707, -.963 - .224 * i, .419, .064, .116, STEEL, { top: ICE, shiftZ: -.038 });
    body.box(0, .046, -2.265, .54, .456, .072, INK);
    for (let i = 0; i < 4; i++) body.box(0, .182 - i * .092, -2.321, .543 - i * .045, .045, .065, STEEL, { top: ICE });
    lamps.box(0, .51, -2.083, .438, .064, .034, ION);
    body.mirror(g => {
        wing(g, [[.51, .021, .723, -1.66, .351], [1.005, -.077, .444, -1.56, .292, BLUE, SKY],
            [1.426, -.171, .18, -1.49, .24, ICE], [1.93, -.26, -.095, -1.416, .23, accent, PEARL]]);
        wing(g, [[1.82, -.232, -.054, -1.42, .236], [2.063, -.118, -.171, -1.398, .21, BLUE, ICE],
            [2.41, .045, -.329, -1.367, .172, PEARL], [2.666, .166, -.457, -1.345, .152, accent, accent],
            [2.745, .203, -.494, -1.338, .138, NAVY, BLUE], [3, .32, -.63, -1.316, .107, ICE]]);
        fairing(g, [[-1.54, .154, .171, .299, 2.95], [-1.14, .239, .26, .337, 2.93],
            [-.6, .187, .17, .343, 2.941], [-.297, 0, 0, .324, 2.95]], [dark, lacquer, team]);
        // Individual pod shells. Intakes are embedded under the leading edge.
        for (const x of [1.15, 1.82]) {
            g.at({ x, y: -.42 }, pod => {
                fairing(pod, [[-1.779, .59, .599], [-1.567, .73, .774], [-1.426, .746, .78],
                    [-.741, .753, .816], [-.08, .638, .648], [.222, .384, .442]], [dark, team, shell, lacquer, shell]);
                for (let i = -1; i <= 1; i++)
                    pod.box(0, i * .092, .233, .294 - .06 * Math.abs(i), .032, .046, SLATE, { top: ICE });
                pod.box(0, .294, -1.341, .446, .219, .704, STEEL, { tx: .68, top: INK, back: SLATE });
                for (const side of [-1, 1])
                    pod.box(side * .232, .266, -1.376, .07, .107, .586, NAVY, { top: ICE });
            });
        }
        g.box(1.48, -.057, -.773, 1.02, .285, .163, SLATE, { tx: .82, top: ICE, front: STEEL });
        // Segmented shoulders lead to a pair of tall dorsal fins.
        fairing(g, [[-1.975, .433, .584, .118, .671], [-1.53, .58, .77, .135, .721],
            [-.801, .662, .71, .128, .776], [.111, .55, .536, .125, .763], [.863, 0, 0, .079, .51]],
        [shell, lacquer, team, shell]);
        g.at({ x: .691, y: .321, z: -1.21, roll: 1.26 }, f => wing(f, [
            [0, 0, 1.158, -.582, .351], [.35, .02, .807, -.654, .256, BLUE, SKY],
            [.825, .04, .175, -.753, .155, NAVY, ICE], [.98, .048, -.011, -.789, .132, accent, accent, accent],
            [1.19, .056, -.312, -.717, .101, PEARL, ICE]
        ]));
        g.box(.644, .138, -1.99, .28, .357, .099, NAVY, { back: INK, tx: .78 });
        g.box(.642, .117, -2.051, .19, .048, .052, STEEL);
        g.box(.356, -.058, -2.159, .167, .383, .219, BLUE, { top: PEARL, back: accent, tx: 1.41 });
        g.plate([[.342, 1.18], [.865, .569], [.93, -.253], [.48, -.6]], .124, BLUE,
            { edge: ICE, y: -.146, under: NAVY });
    });
    lamps.mirror(g => {
        for (const x of [1.15, 1.82]) g.box(x, -.1, -1.706, .205, .047, .057, ION);
        g.box(.644, .214, -2.055, .185, .091, .043, accent, { tx: .74 });
        g.box(.644, .04, -2.055, .188, .039, .043, ION);
        g.box(2.95, .296, -1.553, .121, .119, .061, accent);
    });
    for (const side of [-1, 1]) {
        elevon(hinge, side, [2.096, -.106, -1.386, .451], [2.884, .267, -1.32, .305], accent);
        shutter(hinge, side, 1.48, .066, -.771, 1.026, .87, accent);
    }
    return { wingtips: [[-2.95, .296, -1.553], [2.95, .296, -1.553]] };
}
