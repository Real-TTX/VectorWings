// Perspective cross-sections of the instrument panel. Coordinates are in
// half-screen heights, with depth measured from the pilot's eye.
import { Geo, rgb, shade } from './kit.js';
import { canopy } from './canopy.js';

const BLACK = '#080f1c', RUBBER = '#141e31', SLATE = '#273652', FACE = '#354869';
const ALLOY = '#667e9a', STEEL = '#97afc2', BLUE = '#2452a2', ICE = '#7fe6ff';
const BACK = [0, 0, 3];
const point = (x, y, z) => [x * z, y * z, z];
const lamp = (color, id) => [...rgb(color), id];

function rim(x, y, w, h, cut, z, slope = 0) {
    const a = w / 2, b = h / 2;
    return [[-a+cut,b],[a-cut,b],[a,b-cut],[a,-b+cut],[a-cut,-b],[-a+cut,-b],[-a,-b+cut],[-a,b-cut]]
        .map(([u,v]) => point(x + u, y + v + slope * u, z + v * .16));
}

function band(g, outer, inner, colors) {
    for (let i = 0; i < outer.length; i++) {
        const j = (i + 1) % outer.length;
        g.quad(outer[i], outer[j], inner[j], inner[i], colors[i], BACK);
    }
}

function button(g, x, y, w, h, z, color, bevel = .006) {
    const cutting = Math.min(w, h) * .17;
    const a = rim(x, y, w, h, cutting, z);
    const b = rim(x, y, w - bevel, h - bevel, cutting * .72, z - .012);
    band(g, a, b, [ALLOY, FACE, RUBBER, BLACK, BLACK, BLACK, RUBBER, ALLOY]);
    g.poly(b, color, BACK);
}

function fastener(g, x, y, z, radius) {
    const outer = [], inner = [];
    for (let i = 0; i < 6; i++) {
        const a = Math.PI * i / 3;
        const u = radius * Math.cos(a), v = radius * Math.sin(a);
        outer.push(point(x + u, y + v, z));
        inner.push(point(x + .72*u, y + .72*v, z - .009));
    }
    band(g, outer, inner, [ALLOY, STEEL, ALLOY, RUBBER, BLACK, RUBBER]);
    g.poly(inner, SLATE, BACK);
    g.poly(rim(x, y, radius, .31 * radius, 0, z - .015, .35), BLACK, BACK);
}

// Touch controls occupy the lower corners. Centre the short stack in the
// remaining space, measured only on resize or when changing input method.
export function layout(aspect, padLeft = 0, padRight = 0) {
    const available = 2 * aspect - padLeft - padRight;
    const compact = available < 2.56;
    const h = Math.min(.333, available / (compact ? 5.85 : 8.15));
    const sideH = h * (compact ? .94 : .843);
    const x = (padLeft - padRight) * .5;
    const y = -1 + h * .79;
    const sideW = sideH * (compact ? 1.04 : 2.1);
    const offset = h * 1.5 + sideW / 2 + h * .362;
    const center = { x, y, w: 3 * h, h, u: 420, size: 600 };
    const side = { y: y - .145 * h, w: sideW, h: sideH, size: compact ? 208 : 420 };
    const left = { ...side, x: x - offset, u: 0 };
    const right = { ...side, x: x + offset, u: 1020 };
    return { center, left, right, compact, aspect };
}

function housing(g, panel, central, accent) {
    const { x, y, w, h } = panel;
    const a = central ? .78 : .84, k = h / .33;
    const shell = (size, d, cut = .025, lift = 0) =>
        rim(x, y + lift*k, w + size*k, h + size*k, cut*k, a + d);
    const shoulder = shell(.166, .154, .078, .008);
    const hood = shell(.133, .036, .056);
    const edge = shell(.105, -.026, .047);
    const ring = shell(.047, -.032, .027);
    const seal = shell(.015, -.013, .015);
    const glass = shell(-.01, .01, .014);
    band(g, shoulder, hood, [FACE, ALLOY, SLATE, RUBBER, BLACK, RUBBER, SLATE, ALLOY]);
    band(g, hood, edge, [ALLOY, STEEL, FACE, SLATE, BLACK, SLATE, FACE, STEEL]);
    band(g, edge, ring, [SLATE, FACE, SLATE, RUBBER, RUBBER, RUBBER, SLATE, FACE]);
    band(g, ring, seal, [BLACK, RUBBER, RUBBER, SLATE, ALLOY, SLATE, RUBBER, RUBBER]);
    band(g, seal, glass, [BLACK, BLACK, BLACK, BLACK, SLATE, BLACK, BLACK, BLACK]);
    for (const sign of [-1, 1]) {
        for (const dir of [-1, 1]) fastener(g, x + sign * (w*.5+.034*k), y + dir * (h*.5-.006*k), a-.067, .012*k);
        // Stripes on the upper lip and luminous, recessed annunciators.
        const top = y + h*.5;
        const span = w * .17;
        g.poly(rim(x + sign*w*.37, top+.06*k, span, .011*k, .004*k, a-.02), accent, BACK);
        for (let i = 0; i < 4; i++) {
            const color = central ? lamp(ICE, 2 + i * .2) : lamp('#58ecbd', 3 + i * .2);
            button(g, x + sign * w * (.065 + .055*i), top+.038*k, w*.047, .017*k, a-.043, color, .003*k);
        }
    }
}

// Vents and paired guarded switches occupy the end panels beyond the glass.
function sideConsole(g, dir, panel, aspect, accent) {
    const start = dir * panel.x + panel.w / 2 + .066;
    const gap = aspect - start;
    if (gap < .13) return;
    const k = Math.min(1, gap / .46, panel.h / .24);
    const x = dir * (start + .244 * k), y = panel.y;
    const tile = (w,h,d) => rim(x, y, w*k, h*k, .035*k, d);
    const front = tile(.409, .282, .803);
    band(g, tile(.465, .34, .905), front, [ALLOY, FACE, SLATE, BLACK, BLACK, BLACK, SLATE, FACE]);
    g.poly(front, SLATE, BACK);
    for (let i = 0; i < 5; i++) {
        const y0 = y + (.10 - .027*i)*k;
        button(g, x, y0, .344*k, .026*k, .767, BLACK, .006*k);
        g.poly(rim(x, y0-.006*k, .31*k, .004*k, .002*k, .734), FACE, BACK);
    }
    for (let i = -1; i <= 1; i++) {
        const x0 = x + .113*i*k;
        button(g, x0, y-.072*k, .103*k, .097*k, .755, RUBBER, .009*k);
        button(g, x0, y-.06*k, .073*k, .052*k, .717, i ? FACE : accent, .011*k);
        g.poly(rim(x0, y-.053*k, .039*k, .008*k, .002*k, .693), i ? STEEL : '#fff3b1', BACK);
        g.poly(rim(x0, y-.108*k, .056*k, .009*k, .003*k, .716), lamp(ICE, i ? 4 : 5), BACK);
    }
    for (let i = 0; i < 3; i++) {
        const xi = x + dir * (.305 + .073*i) * k;
        button(g, xi, y, .064*k, .26*k, .85, i === 1 ? BLUE : RUBBER, .014*k);
        fastener(g, xi, y + .08*k, .78, .016*k);
        fastener(g, xi, y - .08*k, .78, .016*k);
    }
}

export function dashboard(stage, plan, accent, material) {
    const { center, left, right, aspect } = plan;
    const g = new Geo({ seed: 53, vary: .019 });
    canopy(g, accent, aspect);
    // One continuous sill beneath the three pods. Depth recedes at the top.
    const top = center.y + .38 * center.h;
    const xs = [-aspect-.22, -aspect*.76, center.x, aspect*.76, aspect+.22];
    const sill = (i, offset, z) => point(xs[i], top + offset + Math.abs(i-2)*.027, z);
    for (let i = 0; i < 4; i++) {
        for (const [a,b,z1,z2,c] of [[.018,0,1.18,1.1,ALLOY],[0,-.045,1.1,1.02,BLUE],
            [-.045,-.06,1.02,.99,BLACK],[-.06,-.13,.99,.97,FACE],[-.13,-.65,.97,.86,RUBBER]]) {
            g.quad(sill(i,a,z1), sill(i+1,a,z1), sill(i+1,b,z2), sill(i,b,z2), c, BACK);
        }
    }
    for (const sign of [-1, 1]) {
        const panel = sign < 0 ? left : right;
        sideConsole(g, sign, panel, aspect, accent);
        housing(g, panel, false, shade(accent, .85));
    }
    housing(g, center, true, accent);
    // The energy strip turns into a second green band while charging.
    const { x,y,w,h } = center;
    const py = y - h*.687;
    button(g, x, py, w*.89, h*.135, .69, BLACK, .009*h);
    for (let i = 0; i < 24; i++) {
        const cx = x + (i-11.5)*w*.035;
        g.poly(rim(cx, py+h*.016, w*.030, h*.051, 0, .66), lamp(ICE, 6 + (i+.5)/24), BACK);
        g.poly(rim(cx, py-h*.026, w*.030, h*.019, 0, .66), lamp('#6dffaf', 7 + (i+.5)/24), BACK);
    }
    // Draw the LCDs in the same pass as the housing. The UV coordinates
    // are reconstructed from the projected corners, independent of winding.
    const first = g.positions.length;
    for (const p of [left, center, right]) {
        const z = p === center ? .78 : .84;
        g.poly(rim(p.x,p.y,p.w,p.h,p.h*.04,z), '#ffffff', BACK);
    }
    const uv = new Float32Array(g.positions.length / 3 * 2);
    for (let i = first; i < g.positions.length; i += 3) {
        const px = g.positions[i] / g.positions[i+2], py = g.positions[i+1] / g.positions[i+2];
        const p = px < center.x - w*.5 - .002 ? left : px > center.x + w*.5 + .002 ? right : center;
        uv[i/3*2] = (p.u + 1 + (.5 + (px-p.x)/p.w) * (p.size - 2)) / 1440;
        uv[i/3*2+1] = .005 + (.5 - (py-p.y)/p.h) * .99;
    }
    const mesh = g.build('cockpit', stage.scene, material);
    mesh.setVerticesData('uv', uv, false, 2);
    mesh.renderingGroupId = 2;
    mesh.alwaysSelectAsActiveMesh = true;
    return mesh;
}
