// Helpers for rail scenery with a sea or lava surface.
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js';
import { Geo, railPoint } from './common.js';

export function site(rail, s, offset, y = 0) {
    const [x, , z] = railPoint(rail, s, offset, y);
    return { x, y, z, yaw: rail.heading(s) };
}

// Keep the centre of each platform at the enemy's authored elevation.
export function foundations(geo, rail, level, s0, s1, rock, deck, accent) {
    for (const p of level.grounds) {
        if (p.s < s0 || p.s >= s1) continue;
        geo.at(site(rail, p.s, p.x, p.y), g => {
            g.cylinder(0, -1.15, 0, 5.3, 2.4, 8, rock, { radiusTop: 4.1 });
            g.cylinder(0, .12, 0, 3.65, .35, 8, '#273855', { top: deck });
            for (const x of [-2.7, 2.7]) {
                g.box(x, .35, 0, .45, .2, 4, accent);
                g.box(x, .53, -1.9, .5, .6, .4, '#243155', { top: accent });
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
