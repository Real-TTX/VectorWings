// Pilot craft are drawn in two passes: articulated solid hull including its
// lights, then the translucent exhaust. No per-frame vertex uploads.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js';
import { Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector.js';
import { Geo } from './kit.js';
import { lance } from './lance.js';
import { sparrow, bastion } from './wingmates.js';
import { markFolds, paintedMetal } from './paint.js';

const DESIGNS = [
    { build: lance, radius: .34, outlets: [[-.82, -.02, -2.3], [.82, -.02, -2.3]] },
    { build: sparrow, radius: .44, outlets: [[0, 0, -2.3]] },
    { build: bastion, radius: .264, outlets: [-1.82, -1.15, 1.15, 1.82].map(x => [x, -.42, -1.9]) }
];

// Absolute joint numbers match the vertex shader. The sign selects the wing
// on the pilot's left or right, and reverses the second turbine's spin.
const JOINT = { flap: 1, brake: 2, rudder: 3, iris: 4, rotor: 5 };
const BLUE = '#214dbc', NIGHT = '#0a1531', SLATE = '#41537c', ALLOY = '#8fa6c3', PEARL = '#c9e2ef';
const STILL = [0, 0, 0];

// All measurements below are in outlet radii. The moving segments overlap
// the stationary dark sleeve even when the engine opens for a burst.
function outlet(body, lamps, hinge, origin, r, count) {
    const { x, y, z } = origin, side = Math.sign(x) || 1;
    const step = Math.PI * 2 / count;
    const p = (i, radius, depth) => [x + Math.cos(i * step) * r * radius,
        y + Math.sin(i * step) * r * radius, z + depth * r];
    const inside = [x, y, z + r];
    const strip = (mesh, i, r1, d1, r2, d2, color) =>
        mesh.quad(p(i, r1, d1), p(i + 1, r1, d1), p(i + 1, r2, d2), p(i, r2, d2), color, inside);

    for (let i = 0; i < count; i++) {
        const k = i - .5;
        strip(body, k, .96, 1.12, 1.1, .83, SLATE);
        strip(body, k, 1.1, .83, 1.11, .65, i % 2 ? ALLOY : PEARL);
        strip(body, k, 1.11, .65, .94, .55, BLUE);
        strip(body, k, .94, .55, .91, .02, NIGHT);
        strip(body, k, .91, .02, .75, .02, NIGHT);
        strip(lamps, k, .745, .023, .674, .024, '#55e6ff');
        strip(body, k, .677, .025, .57, .17, BLUE);
        lamps.tri(p(k, .57, .17), p(k + 1, .57, .17), [x, y, z + .18 * r], '#b4faff', inside);
        const tangent = [-Math.sin(i * step), Math.cos(i * step), 0];
        hinge('iris', side, p(i, 1.01, .62), tangent, (g, light) => {
            const edge = (a, b, d) => [p(i - a, b, d), p(i + a, b, d)];
            const [a, b] = edge(.47, 1.08, .68), [c, d] = edge(.4, 1, -.06);
            const [e, f] = edge(.36, .86, -.12);
            g.quad(a, b, d, c, i % 2 ? SLATE : ALLOY, inside);
            g.quad(c, d, f, e, i % 2 ? ALLOY : PEARL, inside);
            g.quad(e, f, p(i + .36, .79, .29), p(i - .36, .79, .29), NIGHT, inside);
            if (!(i % 2)) {
                const [u, v] = edge(.13, 1.09, .59), [w, q] = edge(.13, 1.045, .12);
                light.quad(u, v, q, w, '#5cdcff', inside);
            }
        });
    }
    hinge('rotor', side, [x, y, z], [0, 0, 1], (g, light) => {
        for (let j = 0; j < count; j++) {
            g.quad(p(j, .6, .115), p(j + .56, .6, .115), p(j + .83, .33, .09), p(j + .46, .33, .09),
                j % 2 ? SLATE : NIGHT, inside);
            light.tri(p(j, .34, .094), p(j + 1, .34, .094), [x, y, z], '#f3ffff', inside);
        }
    });
}

export function airframe(stage, design, accent, name) {
    const spec = DESIGNS[design];
    const body = new Geo({ vary: .022, seed: 11 + design }), lamps = new Geo({ vary: 0 });
    const parts = [];
    function hinge(kind, side, center, axis, draw) {
        const shell = new Geo({ vary: .012 }), light = new Geo({ vary: 0 });
        draw(shell, light);
        const length = Math.hypot(...axis);
        const normal = axis.map(n => n / length);
        const id = JOINT[kind] * side;
        parts.push({ geo: shell, id, center, normal, lamp: 0 });
        if (!light.empty) parts.push({ geo: light, id, center, normal, lamp: kind === 'brake' ? 4 : kind === 'rotor' ? 2 : 1 });
    }
    const { wingtips } = spec.build({ body, lamps, accent, hinge });
    const engines = spec.outlets.map(v => Vector3.FromArray(v));
    const segments = stage.quality === 'low' || design === 2 ? 8 : 12;
    for (const center of engines) outlet(body, lamps, hinge, center, spec.radius, segments);
    parts.push({ geo: lamps, id: 0, center: STILL, normal: STILL, lamp: 1 });
    const count = parts.reduce((n, part) => n + part.geo.colors.length, body.colors.length);
    const pivot = new Float32Array(count), shaft = new Float32Array(count);
    for (const { geo, id, center, normal, lamp } of parts) {
        const start = body.colors.length;
        body.append(geo);
        const a = [...center, id], b = [...normal, lamp];
        for (let i = start; i < body.colors.length; i += 4) {
            pivot.set(a, i);
            shaft.set(b, i);
        }
    }
    const root = new TransformNode(name, stage.scene);
    const paint = paintedMetal(stage, 'pilot');
    const trim = Vector4.Zero(), drive = Vector4.Zero(), condition = Vector4.Zero();
    paint.setVector4('trim', trim).setVector4('drive', drive).setVector4('condition', condition);
    const mesh = body.build(name + '-body', stage.scene, paint);
    mesh.parent = root;
    mesh.setVerticesData('pivot', pivot, false, 4);
    mesh.setVerticesData('shaft', shaft, false, 4);
    markFolds(mesh, body, .225);
    return { root, body: mesh, trim, drive, condition, engines, wingtips: wingtips.map(v => Vector3.FromArray(v)),
        accent, nozzleRadius: spec.radius };
}
