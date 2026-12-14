// The heavy craft share the squadron's steel frames. The bomber shows its
// paired red intakes head-on, the freighter crosses broadside with its cargo.
import { Geo } from './kit.js';
import { bearing, plate, TAU } from '../bosses/carapace.js';

const INK = '#101326', SLATE = '#292a45', STEEL = '#565b78', RIM = '#98a9c8', FROST = '#d5e0ed';
const GARNET = '#821938', SCARLET = '#e02639', FLARE = '#ff5539', AMBER = '#ffab3d';
const RUST = '#a3331a', ORANGE = '#f87816', GOLD = '#ffc04b', MINT = '#4dff96';

// Octagonal shell. The upper facets catch the sky, the keel is left in shade.
function casing(g, stations, palette, cap = INK) {
    g.loft(stations.map(([z, w, h, y]) => ({ z, w, h, y })), 8, cap, {
        colors: (_, face) => palette[[1, 0, 1, 2, 3, 4, 3, 2][face]]
    });
}

const metal = [RIM, STEEL, SLATE, INK, SLATE];
const red = [FLARE, SCARLET, GARNET, SLATE, INK];
const cargo = [GOLD, ORANGE, ORANGE, RUST, SLATE];

// Two concentric colour bands share an edge so the exhaust stays legible
// at oblique angles. The lighter centre faces the chase camera.
function exhaust(g, x, y, z, outer, inner) {
    g.loft([{ x, y, z: z - .86, w: 0, h: 0 }, { x, y, z: z - .49, w: .42, h: .42 },
        { x, y, z: z - .29, w: .59, h: .59 }, { x, y, z, w: .95, h: .95 }], 8, inner,
        { colors: k => k === 1 ? inner : outer });
}

export function bomber() {
    const body = new Geo({ vary: .034, seed: 4 });
    const glow = new Geo({ vary: 0 });
    casing(body, [[-2.15, 1.73, 1.1], [-1.15, 2.64, 1.67], [1.01, 2.28, 1.77], [2.12, 1.28, 1.07, -.15]], metal);
    // Stepped flight deck under a heavy overhanging brow.
    casing(body, [[-1.6, 1.05, .72, .67], [-.72, 1.39, .93, .69], [.84, 1.19, .79, .76], [1.88, 1.22, .59, .47]], red);
    body.box(0, .56, 1.93, 1.32, .53, .59, SLATE, { front: INK, top: GARNET, tx: .74, shiftZ: -.22 });
    body.box(0, .86, 1.48, 1.57, .19, 1.39, SCARLET, { tx: .77, top: FLARE, shiftZ: -.17 });
    plate(body, [[-.68, .21], [.68, .21], [.44, -.51], [0, -.91], [-.44, -.51]], 2.48, .54, GARNET, SCARLET);
    body.box(0, -.23, 2.53, .15, .95, .15, RIM, { tx: 1.48, front: STEEL });
    glow.box(0, .58, 2.26, 1.11, .13, .11, AMBER);
    for (let k = 0; k < 3; k++) body.box(0, 1.14, -.98 + k * .42, .94, .18, .27, INK, { top: RIM, tx: .85 });
    body.mirror(g => {
        // Swept root plates bridge the gap to the twin nacelles.
        g.plate([[.63, 1.32], [2.66, .53], [2.82, -1.26], [.56, -1.87]], .69, STEEL, { y: .04, edge: SLATE, under: INK });
        g.plate([[.75, 1.56], [2.58, .86], [2.44, -.41], [.73, -1.41]], .26, SCARLET, { y: .47, edge: GARNET });
        g.plate([[.9, 1.59], [1.12, 1.51], [1.31, -.98], [1.07, -1.14]], .07, FROST, { y: .62, edge: RIM });
        plate(g, [[.44, .23], [1.14, .6], [1.86, .38], [1.14, -.13], [.76, -.22]], 1.7, .74, SCARLET, FLARE);
        for (let k = 0; k < 3; k++) g.box(.31 - k * .044, -.05 - k * .16, 2.51, .32 - k * .06, .08, .1, INK, { top: RIM });
        g.at({ x: 1.49, y: .43, z: -1.02, roll: 1.13 }, fin => {
            fin.plate([[0, .61], [1.47, -.11], [1.66, -.92], [0, -.74]], .28, SLATE, { under: STEEL, edge: RIM });
            fin.plate([[.94, .16], [1.53, -.13], [1.68, -.94], [1.17, -.88]], .33, SCARLET, { under: GARNET, edge: FLARE });
        });
        // A short upturned vane pivots just beyond each armoured intake.
        g.at({ x: 2.98, y: .06, roll: .33 }, vane => {
            vane.plate([[-.21, .5], [1.33, -.47], [1.16, -1.73], [-.29, -1.35]], .32, STEEL, { under: SLATE, edge: RIM });
            vane.plate([[.21, .26], [.88, -.2], [.69, -1.5], [.35, -1.39]], .38, SCARLET, { edge: GARNET, under: SCARLET });
            vane.box(1.19, .43, -1.19, .29, 1.16, 1.29, GARNET, { shiftZ: -.32, tx: .7, tz: .44, front: SCARLET, top: FROST });
        });
        g.at({ x: 2.31, y: -.22 }, pod => {
            casing(pod, [[-2.27, 1.28, 1.28], [-1.73, 1.73, 1.66], [.23, 1.98, 1.9], [1.36, 1.56, 1.56]], metal);
            casing(pod, [[-.94, 1.83, 1.79], [.37, 2.13, 2.08], [1.05, 1.81, 1.84]], red);
            casing(pod, [[-.83, 1.91, 1.88], [-.6, 1.95, 1.91]], [FROST, RIM, RIM, STEEL, SLATE]);
            bearing(pod, 1.52, .81, .59, .42, STEEL, FROST, 8);
            pod.at({ yaw: Math.PI }, rear => bearing(rear, 2.45, .68, .47, .39, SLATE, RIM, 8));
            for (let i = 0; i < 3; i++) pod.box(0, -.26 + .26 * i, 1.46, 1.05, .08, .1, INK, { top: RIM });
        });
        g.at({ x: .49, z: -2.12, yaw: Math.PI }, rear => bearing(rear, .24, .45, .33, .39, SLATE, STEEL, 7));
    });
    glow.mirror(g => {
        g.at({ x: 2.31, y: -.22 }, pod => {
            pod.ico(0, 0, 1.37, .57, FLARE, { sz: .11 });
            exhaust(pod, 0, 0, -2.37, '#ff7827', '#ffed8e');
        });
        g.ico(.49, 0, -2.32, .34, AMBER, { sz: .68 });
        g.at({ x: 1.13, y: .05, z: 1.73, roll: .39 }, m => m.box(0, 0, 0, .76, .11, .08, '#ff3824'));
        g.box(3.92, .74, -.72, .23, .14, .19, AMBER);
    });
    return { body, glow, radius: 3.4, wingStart: 2.98, wingY: .06, exhaustZ: -2.37 };
}

// The freight crane carries a separate orange chassis slung under the bridge.
// Both sides show the same bright green pickup diamond as the ship passes by.
export function carrier() {
    const body = new Geo({ vary: .029, seed: 14 });
    const glow = new Geo({ vary: 0 });
    casing(body, [[-3.02, 2.29, 1.47, .17], [-2.18, 2.97, 2.32, .22], [1.95, 2.87, 2.14, .26], [3.05, 1.92, 1.53, .11]], metal);
    casing(body, [[-1.94, 3.61, 2.11, -.29], [1.74, 3.61, 2.11, -.29]], cargo, RUST);
    casing(body, [[1.14, 2.5, 1.29, .75], [2.38, 2.38, 1.39, .77], [3.19, 1.9, 1.04, .52]], cargo, SLATE);
    body.box(0, 1.14, 2.34, 2.25, .28, 1.8, ORANGE, { tx: .8, top: GOLD, shiftZ: -.21 });
    body.box(0, .11, 3.18, 1.72, .39, .34, RUST, { top: ORANGE, bottom: SLATE });
    body.box(0, .7, 3.28, .13, .72, .15, SLATE, { front: FROST });
    glow.box(0, .69, 3.2, 1.32, .31, .06, '#77edff', { tx: .84 });
    for (let i = 0; i < 3; i++) {
        body.box(0, 1.25, -1.43 + i * .73, 1.6, .29, .59, STEEL, { tx: .8, top: RIM });
        body.box(0, 1.41, -1.43 + i * .73, .98, .07, .35, ORANGE);
    }
    // A diamond beacon crowns the spine so the drop cue is visible from above.
    body.box(0, 1.51, .84, 1.25, .55, .91, INK, { top: STEEL, tx: .66 });
    glow.ico(0, 1.89, .84, .43, MINT, { sy: 1.21 });
    body.mirror(g => {
        for (const z of [-1.81, 1.61]) {
            g.box(1.41, -.22, z, .77, 2.22, .45, SLATE, { tx: .67, shiftX: -.32, top: RIM, bottom: INK });
            g.box(1.25, 1.17, z, .46, .71, .47, INK, { shiftX: -.58, top: FROST });
        }
        g.box(1.55, .62, -.08, .54, .38, 3.14, ORANGE, { top: GOLD, shiftX: -.23 });
        // Side seals face away from the keel in each direction.
        g.at({ x: 1.7, y: -.26, yaw: Math.PI / 2 }, side => {
            plate(side, [[-.93, 0], [0, .89], [.93, 0], [0, -.89]], .22, .39, INK, GOLD);
            for (const x of [-1.22, 1.22]) {
                side.box(x, 0, .04, .39, 1.38, .22, RUST, { front: ORANGE });
                for (let i = 0; i < 3; i++) side.box(x, -.28 + .28 * i, .16, .29, .12, .08, RUST);
            }
        });
        g.at({ x: 1.72, y: .76, z: -1.5 }, arm => {
            arm.plate([[-.65, 1.18], [1.18, .31], [1.22, -.8], [-.69, -.94]], .47, RIM, { under: INK, edge: SLATE });
            arm.box(.41, .61, -.47, .31, 1.45, 1.64, ORANGE, { tx: .69, tz: .43, shiftX: .32, shiftZ: -.42, top: GOLD, front: RUST });
            arm.box(.53, .94, -.66, .34, .27, 1.15, FROST, { tz: .82, shiftX: .08, shiftZ: -.08 });
        });
        // Outboard lift pods leave the broad cargo doors unobscured.
        g.at({ x: 2.51, y: .39, z: -1.92 }, pod => {
            casing(pod, [[-1.27, 1.23, 1.23], [-.39, 1.62, 1.53], [.65, 1.49, 1.43], [1.17, 1.13, 1.04]], metal);
            casing(pod, [[-.44, 1.69, 1.59], [.44, 1.59, 1.56]], cargo);
            pod.at({ yaw: Math.PI }, rear => bearing(rear, 1.46, .69, .48, .39, STEEL, RIM, 8));
            for (let k = -1; k <= 1; k++) pod.box(0, .26 * k, 1.21, .8, .13, .19, SLATE, { top: RIM });
            for (const z of [-.24, 0, .24]) pod.box(.765, .02, z, .09, .58, .1, RUST, { shiftZ: -.17 });
        });
        g.at({ x: .55, y: .11, yaw: Math.PI }, rear => bearing(rear, 3.17, .53, .39, .46, SLATE, RIM, 8));
    });
    glow.mirror(g => {
        g.at({ x: 1.97, y: -.26, yaw: Math.PI / 2, roll: Math.PI / 4 }, seal => {
            seal.box(0, 0, 0, .91, .91, .17, MINT);
            seal.box(0, 0, .13, .39, .39, .12, '#deffad');
        });
        exhaust(g, 2.51, .39, -3.32, '#41ccff', '#c2fbff');
        g.ico(.55, .11, -3.11, .39, '#41ccff');
        g.at({ x: .993, y: .57, z: 2.68, yaw: -.29 }, panel =>
            panel.box(0, 0, 0, .09, .32, .78, '#77edff'));
        g.box(2.29, 2.1, -2.38, .15, .11, .36, MINT);
    });
    return { body, glow, radius: 3.2, exhaustZ: -3.32 };
}

// Six matching crystal mounts surround an incandescent core. The gaps between
// them show a danger colour even when the object tumbles side-on.
export function mine() {
    const body = new Geo({ vary: .032, seed: 10 });
    const glow = new Geo({ vary: 0 });
    glow.ico(0, 0, 0, .9, FLARE, { detail: 1, colorAt: (x, y, z) => Math.abs(x * y * z) > .09 ? '#ffb22e' : '#f5152c' });
    for (let i = 0; i < 6; i++) {
        const axis = i < 4 ? { yaw: i * TAU / 4 } : { pitch: i === 4 ? Math.PI / 2 : -Math.PI / 2 };
        body.at(axis, face => {
            casing(face, [[.59, 1.04, 1.04], [.88, 1.19, 1.19], [1.07, .95, .95]], [RIM, STEEL, SLATE, SLATE, STEEL]);
            face.loft([{ z: 1.04, w: .95, h: .95 }, { z: 1.16, w: .76, h: .76 }], 8, INK, { colors: () => GARNET });
        });
        glow.at(axis, gem => gem.loft([{ z: 1.12, w: .57, h: .57 }, { z: 1.48, w: 0, h: 0 }], 6, FLARE,
            { colors: (_, j) => j % 2 ? '#ff3451' : '#ffae45' }));
    }
    return { body, glow, radius: 1.4 };
}
