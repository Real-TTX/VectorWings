// The Warden is seen bow first. Keep three levels legible even at a distance:
// a dark split keel, vermilion hydrofoils and the pale observation deck.
import { Geo } from '../render/kit.js';

export const INK = '#101827', JOINT = '#253146', ARMOR = '#465775', TRIM = '#8faac1',
    IVORY = '#d7e5ea', CRIMSON = '#a81732', RED = '#eb3830', GOLD = '#ffae32';
const steel = [ARMOR, ARMOR, TRIM, ARMOR, JOINT, INK, INK, JOINT];
const enamel = [CRIMSON, RED, RED, CRIMSON, '#71132b', INK, INK, '#71132b'];

// A run of octagonal plates, with a bright shoulder and a recessed lower edge.
export function shell(g, rings, palette = steel, nose = JOINT) {
    g.loft(rings.map(([z, w, h, y, x]) => ({ z, w, h, y, x })), 8, nose,
        { twist: 0, colors: (_, face) => palette[face] });
}

export function hullAndLights() {
    const hull = new Geo({ vary: .028, seed: 31 }), lights = new Geo({ vary: 0 });
    shell(hull, [[-14, 11, 5, 1.5], [-8, 15, 5.4, 1.4], [6.8, 15.6, 5.1, 1.3],
        [12.6, 9.6, 3.9, 1.2], [15.2, 3.5, 3, 1.1]], [JOINT, JOINT, JOINT, JOINT, INK, INK, INK, INK], INK);
    // The ram rises out of a shadowed groove. Leave a sight line to the opening bay.
    shell(hull, [[6, 5.1, 1.2, 3.15], [12.6, 5.8, 1.75, 2.67], [16, 2.4, 1.9, 2.25]], steel, ARMOR);
    shell(hull, [[12, 6.7, 1.4, .4], [15.9, 2.7, 1.15, .16]], enamel, CRIMSON);
    shell(hull, [[9, 1, .6, 3.56], [13, 1.24, .45, 3.47], [16.12, .28, .5, 3.02]], [IVORY, IVORY, IVORY, IVORY, TRIM, TRIM, TRIM, TRIM], IVORY);
    for (let i = 0; i < 4; i++) hull.box(0, .86 + i * .29, 15.32, 2.42 - i * .16, .105, .29, ARMOR, { top: TRIM });
    lights.box(0, 2.42, 16.02, 1.27, .16, .12, '#ffc149');

    hull.mirror(g => {
        // Swept cheek plates, alternating hard edges and deep gaps.
        g.box(5.1, 2.8, 6.5, 4.9, 1.48, 7.6, JOINT, { tx: .77, tz: .83, top: ARMOR });
        g.at({ x: 4.1, z: 12.2, yaw: -.58, roll: .12 }, cheek => {
            shell(cheek, [[-4.9, 4.7, 2.8, 2.45], [-.7, 3.85, 2.54, 2.38], [3.8, 1.49, 1.55, 2.09]], steel, JOINT);
            shell(cheek, [[-3.4, 3.56, 1.12, 3.15], [-.65, 3.72, 1.48, 3.04], [3.92, 1.19, .74, 2.74]], enamel, RED);
            for (let k = 0; k < 3; k++) cheek.box(1.43 - .1 * k, 2.3, -.29 + k * .67, .5, 1.11, .26, INK, { top: TRIM, shiftZ: -.39 });
        });
        // The circular mounts remain as charred sockets when the heads break away.
        g.cylinder(4.3, 3.95, 7.6, 2.24, 1.28, 12, INK, { radiusTop: 1.84, top: JOINT });
        g.cylinder(4.3, 4.28, 7.6, 2.08, .18, 12, TRIM);
        g.cylinder(4.3, 4.6, 7.6, 1.45, .16, 12, INK);
        // Long, separately armoured outriggers with a ram intake and striped brows.
        shell(g, [[-13, 3.6, 4.4, 1.6, 8], [-7, 5.3, 6, 1.8, 8.3], [6.1, 5.8, 5.6, 1.62, 8.6],
            [10.5, 4.08, 4.15, 1.56, 8.6]], steel, INK);
        shell(g, [[-9.5, 4.5, 3.04, 3.7, 8.9], [.4, 5.05, 2.66, 3.97, 8.7], [8, 4.93, 2.19, 3.37, 8.58],
            [11.77, 3.5, 1.39, 3.09, 8.65]], enamel, CRIMSON);
        shell(g, [[7.31, 4.97, 2.21, 3.47, 8.58], [7.95, 4.96, 2.25, 3.38, 8.58]], [IVORY, IVORY, IVORY, IVORY, TRIM, TRIM, TRIM, TRIM], IVORY);
        g.box(8.6, 1.58, 10.48, 3.45, 2.87, .46, INK, { tx: .79 });
        for (let k = 0; k < 4; k++) g.box(8.6, .43 + k * .44, 10.78, 2.3 + k * .21, .22, .42, JOINT, { top: TRIM, shiftZ: -.18 });
        g.box(8.6, .09, 10.31, 2.45, .75, 2.1, ARMOR, { tx: 1.36, top: TRIM, tz: .81 });
        g.box(8.6, 3.22, 11.79, 2.77, .44, .12, INK);
        for (const z of [-5, 8.3]) {
            g.cylinder(8.52, -.29, z, 1.68, 1.21, 12, INK, { radiusTop: 1.92 });
            g.cylinder(8.52, -.87, z, 1.47, .24, 12, TRIM, { radiusTop: 1.76 });
            g.cylinder(8.52, -1.04, z, 1.28, .24, 12, JOINT, { radiusTop: 1.45 });
        }
        // Raised fins cant out and back, breaking up the silhouette in front view.
        g.box(9.54, 5.98, -5.3, 1.65, 5.7, 7.96, JOINT, { shiftX: 2.1, shiftZ: -3.1, tx: .42, tz: .33, front: ARMOR, top: TRIM });
        g.box(10.49, 7.33, -5.97, 1.12, 3.38, 4.1, RED, { shiftX: 1.28, shiftZ: -1.96, tx: .56, tz: .54, front: CRIMSON });
        for (let i = 0; i < 4; i++) {
            g.box(8.53 + .11 * i, 5.05, -2.95 + i * 1.02, 2.63, .51, .6, INK, { tx: .86, top: ARMOR, front: JOINT });
            g.box(10.7, 1.88, 5.7 - 3.92 * i, .95, 3.96, 3.65, JOINT, { tx: .72, top: ARMOR, shiftX: .38 });
        }
        // Stepped exhaust stacks frame the command tower.
        g.box(5.04, 5.6, -6.5, 2.21, 5.6, 3.08, JOINT, { shiftX: .65, shiftZ: -1.13, tx: .82, tz: .72, top: INK });
        g.box(5.35, 8.24, -6.94, 2.06, 1.24, 2.29, CRIMSON, { top: ARMOR });
        for (let i = 0; i < 3; i++) g.box(5.33, 7.82 + i * .32, -5.76, 1.62, .18, .16, INK);
        g.box(3.55, 8.38, -9.98, 1.5, 3.6, 2.3, ARMOR, { shiftX: .34, tx: .64 });
    });
    lights.mirror(g => {
        g.box(8.6, 3.22, 11.88, 2.4, .18, .11, '#ff9528');
        for (let i = 0; i < 3; i++) g.box(8.6, .65 + i * .44, 10.77, 2.24, .11, .07, '#ff4b1b');
        g.box(5.35, 8.31, -5.75, 1.21, .12, .1, '#ff8b21');
        g.box(11.13, 9.12, -6.92, .35, .29, .45, '#ff3922');
    });

    // Recessed wraparound glazing, segmented light bars and overhanging sun visor.
    hull.box(0, 5.2, -8.7, 10.8, 5.4, 9, JOINT, { tx: .71, tz: .75, shiftZ: -1, top: ARMOR });
    hull.box(0, 8.42, -9.3, 6.45, 3.5, 5.25, ARMOR, { tx: .8, tz: .85, front: JOINT });
    hull.box(0, 9.54, -9.2, 8.42, .78, 5.55, TRIM, { tx: 1.08, top: IVORY });
    hull.box(0, 10.52, -9.2, 8.31, 1.27, 5.22, INK, { tx: 1.14, tz: 1.08 });
    hull.box(0, 11.26, -9.26, 10.01, .68, 6.21, ARMOR, { tx: .85, tz: .84, front: TRIM, top: IVORY });
    hull.box(0, 11.99, -10.2, 5.44, 1.59, 3.8, JOINT, { tx: .46, tz: .57, top: TRIM });
    for (let k = -4; k <= 4; k++) lights.box(k * .91, 10.44, -6.39, .78, .53, .14, k % 3 ? '#ffc25e' : '#ff8720');
    hull.mirror(g => {
        g.box(3.42, 12.71, -10.64, .48, 2.96, .6, ARMOR, { shiftX: .27, tx: .56, tz: .54 });
        g.box(3.66, 14.43, -10.64, .11, 1.93, .12, TRIM);
        g.box(3.51, 13.51, -10.6, .6, .54, .77, RED);
    });
    return { hull, lights };
}

export function buildRadar() {
    const g = new Geo();
    g.cylinder(0, .15, 0, .59, 1.4, 8, INK, { top: TRIM });
    g.box(0, 1.05, 0, 5.34, .87, .67, JOINT, { front: ARMOR, top: IVORY, tx: .92 });
    for (const x of [-2.27, 2.27]) g.box(x, 1.07, 0, .44, .98, .74, RED);
    return g;
}
