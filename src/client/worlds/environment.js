// Helpers for rail scenery with a sea or lava surface.
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Geo, railPoint } from './common.js';

export function site(rail, s, offset, y = 0) {
    const [x, , z] = railPoint(rail, s, offset, y);
    return { x, y, z, yaw: rail.heading(s) };
}

// Chamfered pads share the terrain batch. Long patrol decks cover the entire
// four-metre travel in both directions, including the corners of the treads.
function deckLayer(g, half, y, depth, cut, inset, wall, top) {
    const ring = (w, d, h) => [
        [-w + cut, h, -d], [w - cut, h, -d], [w, h, -d + cut], [w, h, d - cut],
        [w - cut, h, d], [-w + cut, h, d], [-w, h, d - cut], [-w, h, -d + cut]
    ];
    const a = ring(half + inset, 3.64 + inset, y - depth);
    const b = ring(half, 3.64, y);
    const inside = [0, y - depth / 2, 0];
    for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        g.quad(a[i], a[j], b[j], b[i], wall, inside);
    }
    if (top) g.poly(b, top, inside);
}

export function foundations(geo, rail, level, s0, s1, rock, deck, accent) {
    for (const p of level.grounds) {
        if (p.s < s0 || p.s >= s1 || p.y === 0) continue;
        geo.at(site(rail, p.s, p.x, p.y), g => {
            const patrol = p.kind === 'tank', half = patrol ? 7.65 : 3.64;
            const cut = patrol ? .84 : 1.4;
            if (p.y < 2) deckLayer(g, half, -.49, 3.1, cut, .46, rock);
            deckLayer(g, half, -.26, .33, cut, 0, '#212338');
            deckLayer(g, half, 0, .26, cut, .12, '#525975', deck);
            if (patrol) {
                for (const z of [-1.52, 1.52]) {
                    g.box(0, -.014, z, 14.2, .06, 1.25, '#564853');
                    g.box(0, 0, z, 14.2, .055, .92, '#353342');
                }
            } else {
                g.cylinder(0, -.06, 0, 2.96, .16, 12, '#393b51', { top: '#494961', capBottom: false });
                g.cylinder(0, 0, 0, 2.63, .065, 12, '#25263b', { capBottom: false });
            }
            // Inlaid approach markings, collision strips and edge lights.
            for (const side of [-1, 1]) {
                g.box(side * (half - .28), -.02, 0, .27, .12, 4.1, '#302d45', { top: accent });
                g.box(0, -.02, side * 3.42, 2 * (half - cut), .115, .29, '#242537');
                for (const x of [-1, 1]) {
                    const end = x * (half - cut - .49);
                    g.box(end, -.22, side * 3.61, 1, .41, .32, '#303149', { top: '#a3aabc' });
                    g.box(end, -.17, side * 3.78, .65, .135, .04, '#ffb64a', { top: '#fff3a6' });
                    for (let k = 0; k < 3; k++) {
                        g.box(x * (.36 + k * .32), .035, side * 3.42, .16, .025, .28, accent, { shiftX: .09 * x });
                    }
                }
            }
        });
    }
}

// One sky effect follows the eye with the distant mountains and is occluded by terrain.
export function skyArc(stage, name, fragmentSource) {
    const material = new ShaderMaterial(name, stage.scene, {
        vertexSource: `
            precision highp float;
            attribute vec3 position;
            uniform mat4 worldViewProjection;
            varying vec3 vDir;
            void main() {
                vDir = position;
                gl_Position = worldViewProjection * vec4(position, 1.);
            }`,
        fragmentSource
    }, { attributes: ['position'], uniforms: ['worldViewProjection', 'time'], needAlphaBlending: true });
    material.backFaceCulling = false;
    material.disableDepthWrite = true;
    material.alphaMode = 1; // ALPHA_ADD
    const arc = new Geo();
    const point = (i, h) => [Math.sin(i * Math.PI / 12) * 950, h, Math.cos(i * Math.PI / 12) * 950];
    for (let i = -12; i < 12; i++) {
        arc.quad(point(i, 0), point(i + 1, 0), point(i + 1, 820), point(i, 820), '#ffffff');
    }
    const mesh = arc.build(name, stage.scene, material);
    mesh.parent = stage.backdrop;
    return {
        update: () => material.setFloat('time', stage.time),
        dispose() { mesh.dispose(); material.dispose(); }
    };
}
