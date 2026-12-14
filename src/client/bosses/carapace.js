// Faceted bearings and cast plates. Both are modelled facing +z and batched with their parent.
import { shade } from '../render/kit.js';

export function bearing(g, z, outer, inner, depth, color, edge, sides = 12) {
    const point = (i, radius, height) => {
        const a = (i + .5) * 2 * Math.PI / sides;
        return [Math.sin(a) * radius, Math.cos(a) * radius, height];
    };
    const lip = (outer - inner) * .28;
    const profile = [[outer, z - depth], [outer, z - depth * .38], [outer - lip, z],
        [inner + lip, z], [inner, z - depth * .24], [inner, z - depth]];
    const colors = [shade(color, .6), edge, color, shade(edge, .75), shade(color, .36)];
    for (let i = 0; i < sides; i++) {
        const a = (i + 1) * 2 * Math.PI / sides;
        const inside = [Math.sin(a) * (inner + outer) * .5, Math.cos(a) * (inner + outer) * .5, z - depth * .65];
        for (let j = 0; j < colors.length; j++) {
            const p = profile[j], q = profile[j + 1];
            g.quad(point(i, ...p), point(i + 1, ...p), point(i + 1, ...q), point(i, ...q), colors[j], inside);
        }
    }
}

export const TAU = Math.PI * 2;

// Relief plate facing +Z. One bevel catches the key light, the opposite bevel
// falls into shadow. Plates and their inlays all stay in the parent's mesh.
export function plate(g, outline, z, depth, paint, trim, inset = .18) {
    let x = 0, y = 0;
    for (const point of outline) { x += point[0]; y += point[1]; }
    x /= outline.length;
    y /= outline.length;
    const center = [x, y, z - depth * .5];
    const back = outline.map(([a, b]) => [a, b, z - depth]);
    const edge = outline.map(([a, b]) => [a, b, z - depth * .28]);
    const face = outline.map(([a, b]) => [a + inset * (x - a), b + inset * (y - b), z]);
    const wall = shade(paint, .47);
    g.poly(back, wall, center).poly(face, paint, center);
    for (let i = 0; i < edge.length; i++) {
        const j = (i + 1) % edge.length;
        const raised = edge[i][1] + edge[j][1] > 2 * y;
        g.quad(back[i], back[j], edge[j], edge[i], wall, center);
        g.quad(edge[i], edge[j], face[j], face[i], raised ? trim : shade(trim, .62), center);
    }
}

/** Segmented annulus in the XY plane. The breaks reveal the gears behind it. */
export function ring(g, z, outer, inner, depth, count, color, gap = .035) {
    const side = shade(color, .6), bevel = shade(color, 1.28);
    for (let i = 0; i < count; i++) {
        const a = TAU * (i + gap / 2) / count, b = TAU * (i + 1 - gap / 2) / count;
        const p = (t, r, h) => [Math.cos(t) * r, Math.sin(t) * r, z + depth * h];
        const center = p((a + b) / 2, (inner + outer) * .5 * Math.cos((b - a) / 2), 0);
        const front = [p(a, outer, .5), p(b, outer, .5), p(b, inner, .5), p(a, inner, .5)];
        const back = [p(a, outer, -.5), p(b, outer, -.5), p(b, inner, -.5), p(a, inner, -.5)];
        g.quad(...front, color, center).quad(...back, side, center);
        for (let j = 0; j < 4; j++) {
            const k = (j + 1) % 4;
            g.quad(front[j], front[k], back[k], back[j], j === 0 ? bevel : side, center);
        }
    }
    return g;
}
