// The canopy is part of the cockpit's single opaque mesh. Stations on the bow
// are specified in the same camera plane as the console, with a separate depth
// for each facet so the metal has real edges and picks up the outside light.
const SEAL = '#091023', INK = '#101a32', DECK = '#202e4c', RIB = '#354867';
const STEEL = '#667e9f', EDGE = '#a1bbd5', BLUE = '#3154a4', GLASS = '#7fe6ff';

// Section through the canopy frame, from inner seal to outer gasket.
// Each band begins at [lateral offset, relief, colour].
const SECTION = [
    [-1, 0, SEAL], [-.91, .017, STEEL], [-.83, .033, EDGE], [-.78, .039, DECK],
    [-.67, .045, INK], [-.6, .055, BLUE], [-.32, .073, RIB], [-.25, .079, DECK],
    [.29, .079, SEAL], [.39, .061, INK], [.51, .061, RIB], [.61, .075, DECK],
    [.77, .063, INK], [.92, .03, SEAL], [1, 0]
];

function project(x, y, z) {
    return [x * z, y * z, z];
}

export function canopy(g, accent, aspect) {
    const scale = Math.min(1.13, aspect * .7);
    const height = Math.min(1, scale);
    // Only the pilot-facing surfaces of the canopy are visible. A point on
    // the same ray behind the first vertex orients each polygon on both sides.
    const face = (color, ...p) => g.poly(p, color, p[0].map(v => 2 * v));

    // Offset a profile along the local outward normal. The normal swings from
    // horizontal at the sill to vertical across the roof.
    function station(x, y, z, width, slope) {
        const w = width * scale / Math.hypot(1, slope);
        return (u, lift) => project(x * aspect + u * w, y + u * w * slope, z - lift);
    }

    // Wrap the glass channel, bevels and recessed cable run around each bend.
    function beam(a, b) {
        for (let i = 1; i < SECTION.length; i++) {
            const [u, d, color] = SECTION[i - 1], [v, e] = SECTION[i];
            face(color, a(u, d), b(u, d), b(v, e), a(v, e));
        }
    }

    // A socket with a dark hexagonal recess, a burnished rim and a screw head.
    function socket(x, y, z, radius) {
        const point = (n, r, h) => {
            const angle = n * Math.PI / 3;
            return project(x + Math.cos(angle) * r * radius, y + Math.sin(angle) * r * radius, z - h);
        };
        const lid = [];
        for (let i = 0; i < 6; i++) {
            const a = point(i, 1, 0), b = point(i + 1, 1, 0);
            const c = point(i + 1, .63, .009), d = point(i, .63, .009);
            face(i < 3 ? STEEL : INK, a, b, c, d);
            lid.push(d);
        }
        face(SEAL, ...lid);
    }

    g.mirror(() => {
        const foot = station(.974, -.76, 1.15, .108, .17);
        const elbow = station(.84, .39, 1.302, .071, .31);
        const knee = station(.778, .63, 1.25, .068, .72);
        const arch = station(.576, .924, 1.17, .055, 2.5);
        const brow = station(.421, .982 + .025 * height, 1.14, .052, 6);
        beam(foot, elbow);
        beam(elbow, knee);
        beam(knee, arch);
        beam(arch, brow);
        const middle = (u, lift) => project(0, .989 + .035 * height + u * .055 * scale, 1.13 - lift);
        beam(brow, middle);
        face(SEAL, brow(1, 0), middle(1, 0), project(0, 1.13, 1.16), project(.45 * aspect, 1.13, 1.16));

        // A short second brace leaves a triangular side window above the hinge.
        const fork = station(.811, .52, 1.24, .047, -.3);
        const roof = station(.916, 1.13, 1.105, .055, -.26);
        beam(fork, roof);
        const joint = (x, y, d) => project(.811 * aspect + x * scale, .52 + y * height, d);
        const a = joint(-.065, .04, 1.142), b = joint(.04, .09, 1.133);
        const c = joint(.068, .04, 1.115), d = joint(.05, -.062, 1.137);
        const e = joint(-.023, -.062, 1.132), f = joint(-.05, .02, 1.118);
        face(STEEL, a, b, c, f);
        face(INK, a, f, e);
        face(DECK, f, c, d, e);
        socket(.819 * aspect, .52, 1.109, .025 * scale);

        // Local coordinates along the main pillar. Cuffs, conduit, lamps and
        // the colour bands follow its taper at any display aspect ratio.
        const point = (t, u, lift) => {
            const a = foot(u, lift), b = elbow(u, lift);
            return a.map((v, i) => v + t * (b[i] - v));
        };
        const strip = (t, end, u, v, lift, color) =>
            face(color, point(t, u, lift), point(end, u, lift), point(end, v, lift), point(t, v, lift));
        strip(.23, .88, -.16, .15, .084, SEAL);
        strip(.23, .88, -.13, -.038, .088, STEEL);
        strip(.23, .88, -.038, .125, .088, RIB);
        for (const t of [.44, .73]) {
            strip(t, t + .024, -.24, .27, .098, INK);
            strip(t + .017, t + .024, -.24, .27, .099, STEEL);
        }

        // Chamfered collars keep the window seals and loom beneath them.
        for (const t of [.223, .89]) {
            const outline = [[-.8, -.077], [.78, -.077], [1.14, -.045], [1.14, .055],
                [.8, .075], [-.72, .075], [-1.17, .044], [-1.17, -.045]];
            const ring = (w, h, lift) => outline.map(([x, y]) => point(t + y * h * height, x * w, lift));
            const outer = ring(1, 1, .104), inner = ring(.79, .84, .144);
            const bevel = [INK, INK, RIB, STEEL, EDGE, STEEL, RIB, INK];
            for (let i = 0; i < outer.length; i++) {
                const j = (i + 1) % outer.length;
                face(bevel[i], outer[i], outer[j], inner[j], inner[i]);
            }
            face(DECK, ...inner);
            const p = point(t + .022 * height, 0, .15);
            socket(p[0] / p[2], p[1] / p[2], p[2], .031 * scale);
            strip(t - .05 * height, t - .035 * height, -.6, .6, .146, accent);
            strip(t - .027 * height, t - .021 * height, -.6, .6, .146, STEEL);
        }
        // A narrow recessed light and three diagonal slots between the cuffs.
        strip(.3, .405, -.37, .38, .103, SEAL);
        strip(.312, .385, -.2, .2, .112, GLASS);
        for (const t of [.59, .626, .662]) {
            face(SEAL, point(t, -.46, .098), point(t + .014, -.46, .098),
                point(t + .03, .4, .098), point(t + .016, .4, .098));
        }

        // Flush overhead latch. Leave room for the wide boss health strip.
        const tab = (x, y, z) => project(x * scale, 1 + (y - 1) * Math.max(.58, height), z);
        face(DECK, tab(0, .933, .969), tab(.175, .933, .969), tab(.24, .995, 1.03),
            tab(.24, 1.1, 1.03), tab(0, 1.1, .969));
        face(INK, tab(0, .933, .969), tab(.175, .933, .969), tab(.156, .95, .955), tab(0, .95, .955));
        face(RIB, tab(.175, .933, .969), tab(.24, .995, 1.03), tab(.187, .978, .955), tab(.156, .95, .955));
        face(SEAL, tab(0, .952, .954), tab(.15, .952, .954), tab(.17, .98, .954), tab(0, .98, .954));
        face(GLASS, tab(.012, .96, .95), tab(.114, .96, .95), tab(.123, .971, .95), tab(.012, .971, .95));
    });
}
