import { mix, shade } from '../render/kit.js';

const ink = '#170f24', black = '#090919', silver = '#d7e3ff';
const coats = {
    mira: ['#833c2d', '#b25a35', '#f4c095', '#89aa40'],
    brakk: ['#252136', '#777183', '#eee1da', '#ac5742'],
    sola: ['#e4791e', '#f69538', '#ffe1b5', '#ffc332'],
    pip: ['#b77859', '#e4aa80', '#ffe8d6', '#ffbd23'],
    rico: ['#514963', '#908297', '#fff1db', '#ef981d'],
    penny: ['#15162c', '#292741', '#f4efff', '#7584e3'],
    bo: ['#683322', '#ad5735', '#efa874', '#f2a026'],
    nima: ['#b33a22', '#f66a2c', '#fff1db', '#ffb522']
};
const ball = (g, x, y, z, rx, ry, rz, color, detail = 0) => g.ico(x, y, z, 1, color, { sx: rx, sy: ry, sz: rz, detail });
const spike = (g, a, b, point, c, color) => {
    const inside = a.map((v, i) => (v + b[i] + point[i] + c[i]) / 4);
    g.tri(a, b, point, color, inside);
    g.tri(b, c, point, shade(color, .75), inside);
    g.tri(a, c, point, shade(color, 1.13), inside);
    g.tri(a, b, c, color, inside);
};

function skull(g, key, coat) {
    const [base, light, cream] = coat;
    const badger = key === 'brakk', owl = key === 'pip', cat = key === 'sola';
    const bear = key === 'bo', penguin = key === 'penny', raccoon = key === 'rico', panda = key === 'nima';
    const profile = [
        [-.29, .094, .123], [-.244, .184, .185], [-.188, .244, .219], [-.11, .286, .238],
        [-.056, .304, .251], [.011, .303, .244], [.065, .299, .24], [.127, .275, .221],
        [.183, .239, .188], [.235, .167, .142], [.264, .08, .08], [.273, 0, 0]
    ];
    // Broaden Bo's jaw and Nima's ruff, but taper Penny's cap above her bib.
    for (const [j, section] of profile.entries()) {
        if (bear) section[1] *= j <= 4 ? 1.15 : 1.04;
        if (penguin) {
            section[1] *= j <= 3 ? 1.12 : .93;
            if (j < 4) section[2] *= 1.12;
        }
        if (panda && j < 5) section[1] *= 1.1;
    }
    const ring = profile.map(([y, w, d], j) => Array.from({ length: 28 }, (_, i) => {
        const u = Math.min(i, 28 - i);
        const axis = j > 6 && j < 10 && u > 0;
        const a = (i + (axis ? Math.sign(14 - i) * .27 * Math.sin(j * 7.9 + u) : 0)) * Math.PI / 14;
        const lift = j === 7 ? Math.min(.047, .011 * u) - .019 : j > 7 && j < 10 ? .008 * Math.cos(i * 3.2) : 0;
        return [w * Math.sin(a), y + lift, .025 - Math.cos(a) * d];
    }));
    for (let j = 0; j < ring.length - 1; j++) for (let i = 0; i < 28; i++) {
        const k = (i + 1) % 28;
        const u = Math.min(i, 27 - i);
        const stripe = [2, 2, 3, 5, 6, 6, 4, 3, 2, 1, 1][j];
        let tint = j <= 2 && u < 5 ? cream : u < 4 ? light : base;
        if (badger) tint = u === 0 && j < 7 ? cream : (j >= 3 && j < 7 && u < stripe || j >= 7 && u === 0 || j < 2) ? base : u < 6 ? cream : light;
        if (cat && j >= 7 && j < 10 && (u === 1 || u === 3 && j < 9)) tint = ink;
        if (owl) tint = j === 8 && u % 2 === 1 || u === 5 && j < 5 ? base : u < 5 ? cream : light;
        if (penguin) tint = (j <= 3 && u < 7) || (j === 4 && u >= 3 && u < 6) ? cream : j > 7 ? light : base;
        if (raccoon && j >= 3 && j < 6 && u <= 6) tint = ink;
        if (raccoon && j === 6 && u > 0 && u < 5) tint = cream;
        if (panda) tint = j <= 4 && u >= 3 && u <= 5 ? cream : u < 3 && j <= 5 ? '#8a271e' : light;
        const breakUp = (owl && j === 8 || cat && j === 7 || badger && j === 7 || !badger && j === 9);
        const bright = breakUp ? (badger || owl ? cream : light) : tint;
        const a = ring[j][i], b = ring[j][k], c = ring[j + 1][k], d = ring[j + 1][i];
        const core = [0, 0, 0];
        if (i < 14) { g.tri(a, b, c, bright, core); g.tri(a, c, d, tint, core); }
        else { g.tri(a, b, d, bright, core); g.tri(b, c, d, tint, core); }
    }
    // Sculpted guard hairs break the silhouette and carry the markings around the cheek.
    g.mirror(f => {
        if (penguin) {
            // Feather patch tapering into the dark cap.
            spike(f, [.125, -.081, -.208], [.23, -.113, -.172], [.217, .041, -.157], [.243, -.068, -.117], cream);
            return;
        }
        if (raccoon || panda) {
            const mask = raccoon ? ink : '#812125';
            spike(f, [.035, -.032, -.227], [.12, .067, -.22], [.277, .027, -.119], [.196, -.107, -.20], mask);
            spike(f, [.041, .058, -.224], [.127, .145, -.19], [.22, .077, -.156], [.099, .072, -.235], cream);
            if (raccoon) spike(f, [.071, .094, -.218], [.119, .152, -.192], [.296, .073, -.093], [.211, .071, -.169], cream);
            spike(f, [.106, -.085, -.233], [.198, -.08, -.216], [.313, .011, -.124], [.28, -.17, -.11], cream);
        }
        if (panda || bear) {
            for (let i = 0; i < 4; i++) {
                const x = .104 + i * .041;
                spike(f, [x - .066, -.139, -.215], [x + .064, -.12, -.16], [x + .04, -.302 + .018*i, -.112],
                    [x, -.13, -.061], panda && i < 3 ? cream : base);
            }
        }
        for (let i = 0; i < 6; i++) {
            const x = .195 + .032 * Math.sin(i * 1.5);
            const y = .095 - .052 * i;
            const tip = (bear || raccoon || panda ? .359 : cat || owl ? .337 : .286) - Math.max(0, i - 3) * .027 + .012 * Math.sin(i * 9);
            let color = owl ? (i % 3 ? cream : light) : badger ? (i < 3 ? base : cream) : i >= 4 ? cream : cat && i % 2 ? ink : light;
            if (raccoon) color = i === 0 ? cream : i <= 2 ? ink : cream;
            if (panda) color = i <= 1 || i === 5 ? light : cream;
            if (bear) color = i < 2 ? light : base;
            spike(f, [x, y + .064, -.136], [x, y - .054, -.137], [tip, y - .074, -.07], [.239, y, .055], color);
        }
        for (let i = 0; i < 4; i++) {
            const x = i * .041;
            const y = .249 - x * x;
            spike(f, [x, y - .047, -.138], [x + .069, y - .05, -.104],
                [x + .07, y + .047 - i * .007, .01], [x + .028, y - .033, .115], badger ? (i ? cream : base) : owl ? light : base);
            spike(f, [x, y - .058, -.166 + x * .26], [x + .023, y - .048, -.139 + x * .26],
                [x + .062, y + .013 - i * .004, -.086], [x + .035, y - .039, -.1], owl ? base : badger ? cream : light);
        }
        if (owl || cat) for (let i = 0; i < 4; i++) {
            const x = .055 + i * .048, y = -.18 + i * .014;
            spike(f, [x - .046, y, -.198], [x + .048, y, -.168],
                [x + .025, y - .116 + i * .008, -.125], [x, y, -.079], i % 2 ? cream : mix(light, cream, .7));
        }
        if (badger) {
            spike(f, [.057, .082, -.219], [.074, .131, -.173], [.236, .17, -.112], [.211, .11, -.151], '#30233c');
            spike(f, [.08, .069, -.218], [.12, .148, -.173], [.237, .178, -.092], [.166, .095, -.172], '#30233c');
        }
    });
}

function ear(g, key, coat) {
    const [base, light, cream] = coat;
    if (key === 'nima') {
        ball(g, 0, .04, 0, .118, .122, .06, cream, 1);
        ball(g, .007, .044, -.032, .086, .088, .049, '#482333', 1);
        ball(g, 0, .018, -.07, .054, .052, .02, '#a83d35', 1);
        for (let i = 0; i < 3; i++) {
            spike(g, [-.11, -.014, -.046], [-.05 + i * .047, .01, -.08],
                [-.04 + i * .048, .086 - i * .019, -.1], [0, -.025, -.106], cream);
        }
    } else if (key === 'rico') {
        spike(g, [-.137, .01, -.077], [.098, -.056, -.056], [.063, .2, 0], [.002, .004, .102], light);
        spike(g, [-.102, .006, -.09], [.07, -.043, -.075], [.06, .16, -.04], [.016, .07, -.09], ink);
        spike(g, [-.07, 0, -.098], [.046, -.021, -.097], [.022, .073, -.092], [.013, .04, -.109], '#914850');
        spike(g, [.05, .06, -.037], [.063, .2, 0], [.096, .095, .003], [.006, .084, .048], light);
        spike(g, [-.078, -.021, -.075], [.035, -.06, -.087], [.06, .016, -.108], [.032, .002, .025], cream);
    } else if (key === 'sola') {
        spike(g, [-.106, -.015, -.067], [.097, -.046, -.052], [.091, .218, -.01], [0, .004, .103], base);
        spike(g, [-.094, -.004, -.075], [.076, -.017, -.064], [.084, .193, -.022], [.022, .027, -.09], '#422239');
        spike(g, [-.066, -.007, -.092], [.064, -.012, -.079], [.067, .136, -.06], [.018, .026, -.116], '#e9afa0');
        spike(g, [.049, .167, -.021], [.097, .155, -.014], [.132, .265, .02], [.08, .163, .039], ink);
        spike(g, [-.082, -.034, -.09], [.014, -.03, -.123], [.062, .06, -.102], [0, .003, -.06], cream);
    } else {
        ball(g, 0, 0, 0, .094, .096, .058, base, 1);
        ball(g, .007, .01, -.026, .078, .077, .042, light, 1);
        ball(g, .01, .012, -.049, .062, .063, .024, '#442135', 1);
        ball(g, .005, -.001, -.059, .037, .04, .02, '#965052');
    }
}

function headset(g) {
    g.mirror(f => {
        f.at({ x: .285, y: -.063, z: .012, roll: -Math.PI / 2 }, h => {
            h.cylinder(0, .018, 0, .141, .074, 10, '#141631');
            h.cylinder(0, .063, 0, .133, .043, 10, '#7884a8', { radiusTop: .117, top: silver });
            h.cylinder(0, .089, 0, .095, .023, 8, '#eb5413', { top: '#ff9027' });
            h.cylinder(0, .104, 0, .077, .021, 8, '#596282', { top: '#242c56' });
            h.cylinder(0, .118, 0, .041, .009, 8, '#5e6f98', { top: '#71dfff' });
        });
        f.at({ x: .276, y: .045, z: .073, roll: .34 }, h => h.box(0, 0, 0, .054, .178, .063, ink, { top: silver }));
        f.box(.32, -.035, -.122, .032, .044, .014, '#ff7915');
        f.box(.322, -.029, -.131, .016, .005, .006, '#ffde8d');
        f.box(.322, -.042, -.131, .016, .005, .006, '#ffde8d');
        f.box(.313, .021, -.088, .019, .025, .017, silver);
    });
    g.at({ x: .331, y: -.132, z: -.095, pitch: -.269, yaw: .47 }, h => {
        h.box(0, 0, -.125, .017, .017, .272, '#313456');
        h.box(0, 0, -.042, .027, .027, .044, silver);
        h.box(0, 0, -.225, .03, .028, .054, '#596282');
    });
    g.at({ x: .18, y: -.205, z: -.345, yaw: .31 }, h => {
        h.box(0, 0, 0, .108, .038, .046, '#16193a', { top: '#596282', tx: .83 });
        h.box(-.033, 0, -.024, .012, .021, .007, '#ffac42');
    });
}

function muzzle(g, key, coat) {
    const [base, light, cream] = coat;
    if (key === 'penny') {
        g.loft([{ z: -.452, y: -.11, w: .012, h: .013 }, { z: -.397, y: -.078, w: .12, h: .065 },
            { z: -.256, y: -.059, w: .198, h: .119 }, { z: -.183, y: -.065, w: .262, h: .12 }],
            8, '#eb720d', { colors: (_, i) => i <= 2 ? '#ffb715' : i === 3 || i === 7 ? '#ff8700' : '#57252a' });
        g.mirror(f => {
            ball(f, .044, -.032, -.306, .01, .008, .023, '#90370a');
            spike(f, [.108, -.095, -.224], [.09, -.074, -.277], [.168, -.065, -.212], [.065, -.068, -.125], '#fa9113');
        });
        return;
    }
    if (key === 'pip') {
        g.loft([{ z: -.383, y: -.112, w: 0, h: 0 }, { z: -.348, y: -.061, w: .094, h: .114 },
            { z: -.301, y: -.046, w: .128, h: .134 }, { z: -.225, y: -.041, w: .131, h: .109 }], 8, ink,
            { colors: (i, k) => k === 1 ? '#796179' : k === 2 ? '#42304d' : ink });
        g.mirror(f => {
            ball(f, .124, -.068, -.187, .154, .143, .075, cream, 1);
            ball(f, .033, -.021, -.345, .013, .008, .008, black);
            for (let i = 0; i < 3; i++) {
                const x = .093 + i * .036;
                f.tri([x, -.092, -.267], [x + .021, -.096, -.263], [x + .031, -.119, -.253], base, [0, 0, 0]);
            }
        });
        return;
    }
    if (key === 'bo') {
        g.loft([{ z: -.424, y: -.11, w: .174, h: .109 }, { z: -.369, y: -.109, w: .283, h: .148 },
            { z: -.198, y: -.132, w: .402, h: .227 }, { z: -.118, y: -.148, w: .47, h: .243 }], 12, cream);
        g.loft([{ z: -.488, y: -.085, w: .103, h: .086 }, { z: -.454, y: -.072, w: .192, h: .118 },
            { z: -.395, y: -.08, w: .138, h: .089 }], 9, ink, { colors: (_, i) => i < 3 ? '#5b3842' : ink });
        g.mirror(f => {
            ball(f, .052, -.082, -.484, .023, .017, .014, black);
            ball(f, .129, -.147, -.211, .131, .094, .078, light, 1);
            spike(f, [.132, .055, -.207], [.12, .116, -.192], [.255, .112, -.131], [.246, .069, -.177], base);
        });
        g.box(0, -.14, -.425, .011, .065, .007, '#542734');
        return;
    }
    const badger = key === 'brakk', cat = key === 'sola';
    const tip = badger ? -.462 : cat || key === 'nima' ? -.362 : -.398;
    g.loft([{ z: tip + .039, y: -.088, w: .155, h: .113 }, { z: -.257, y: -.062, w: .244, h: .161 },
        { z: -.137, y: -.07, w: .36, h: .224 }], 10, cream, { colors: (i, k) => k < 4 ? badger ? cream : light : cream });
    g.mirror(f => {
        ball(f, .132, -.124, -.176, .131, .087, .068, cream, 1);
        f.loft([{ z: tip + .008, x: .028, y: -.114, w: .083, h: .09 },
            { z: tip + .058, x: .056, y: -.119, w: .145, h: .103 },
            { z: -.222, x: .086, y: -.127, w: .203, h: .111 }], 9, cream);
        for (let i = 0; i < 3; i++) {
            const y = -.102 - .013 * i;
            ball(f, .087 + .009 * i, y, tip + .04, .005, .004, .005, '#68372d');
            ball(f, .068 + .008 * i, y + .006, tip + .027, .004, .003, .005, '#713a34');
            if (!badger) {
                const a = [.086, y, tip + .043];
                const b = [.26, y + .019 - .018 * i, tip + .013];
                const c = [.37 + i * .019, y + .03 - .032 * i, tip + .02];
                f.quad(a, [a[0], y + .0026, a[2]], [b[0], b[1] + .002, b[2]], b, '#ffebcf', [0, 0, 0]);
                f.tri(b, [b[0], b[1] + .002, b[2]], c, '#ffebcf', [0, 0, 0]);
            }
        }
        if (cat) {
            for (let i = 0; i < 3; i++) ball(f, .182 + .022 * i, -.052 - .012 * i, -.225 + i * .013, .014, .009, .009, ink);
            spike(f, [.128, .093, -.203], [.116, .11, -.202], [.207, .135, -.137], [.125, .12, -.155], ink);
            spike(f, [.185, -.087, -.228], [.209, -.106, -.225], [.275, -.058, -.128], [.167, -.061, -.14], ink);
        }
    });
    g.loft([{ z: tip - .025, y: -.072, w: .068, h: .054 }, { z: tip + .008, y: -.066, w: .14, h: .083 },
        { z: tip + .048, y: -.075, w: .12, h: .055 }], 7, ink, { colors: (i, k) => k === 1 ? '#684055' : '#311a2c' });
    g.mirror(f => ball(f, .037, -.071, tip - .018, .015, .011, .009, black));
    g.box(0, -.123, tip + .006, .006, .063, .006, '#482333');
}

export function makeFace(key, head, part, node, stage) {
    const coat = coats[key] ?? coats.mira;
    const owl = key === 'pip', cat = key === 'sola', badger = key === 'brakk';
    const bear = key === 'bo', penguin = key === 'penny';
    const chin = penguin ? -.077 : bear ? -.169 : owl ? -.075 : -.148;
    const [, , cream, iris] = coat;
    part(head, 'coat', g => {
        g.cylinder(0, -.253, .01, .156, .222, 11, owl || penguin ? cream : coat[0], { radiusTop: .212 });
        skull(g, key, coat);
        muzzle(g, key, coat);
        headset(g);
    });
    const jaw = node('jaw', head, 0, owl ? -.075 : -.153, -.205);
    part(jaw, 'chin', g => {
        if (penguin) {
            g.loft([{ z: -.238, y: -.026, w: .014, h: .01 }, { z: -.143, y: -.042, w: .124, h: .051 },
                { z: .013, y: -.028, w: .199, h: .095 }], 7, '#ec6909', { colors: (_, i) => i <= 2 ? '#613433' : '#ffa51a' });
        } else if (owl) {
            g.loft([{ z: -.154, w: .016, h: .025 }, { z: -.093, w: .104, h: .063 }, { z: 0, w: .12, h: .095 }], 7, '#392840');
        } else {
            const d = badger ? .25 : bear ? .219 : cat || key === 'nima' ? .15 : .186;
            g.loft([{ z: -d, w: .073, y: -.038, h: .05 }, { z: -d * .8, w: .194, y: -.049, h: .082 },
                { z: -.037, w: .304, y: -.043, h: .129 }, { z: .13, w: .328, y: -.048, h: .139 }], 10, cream);
            ball(g, 0, -.004, -d * .52, .124, .022, d * .505, '#37182a', 1);
            ball(g, 0, .006, -d * .59, .064, .013, d * .256, '#b84b54', 1);
        }
    });
    const eyes = [-1, 1].map(side => {
        const socket = node('socket', head, side * (owl ? .124 : .117), owl ? .011 : .001, owl ? -.239 : -.221);
        socket.rotation.y = side * -.255;
        socket.scaling.x = side;
        const eye = node('eye', socket);
        const h = owl ? .075 : badger ? .037 : .046;
        const radius = owl ? .061 : badger ? .031 : .04;
        part(eye, 'eye', g => {
            ball(g, 0, 0, 0, .094, h + .013, .028, ink, 1);
            ball(g, 0, 0, -.009, .081, h, .024, owl ? '#e08b34' : '#fff1de', 1);
            spike(g, [.022, h, -.016], [.061, -.009, -.012], [.124, h * 1.1, .011], [.055, h + .011, .016], ink);
        });
        const pupil = node('gaze', eye, 0, 0, -.03);
        part(pupil, 'iris', g => {
            ball(g, 0, 0, 0, radius + .005, radius + .005, .011, ink, 1);
            ball(g, 0, 0, -.006, radius, radius, .011, iris, 1);
            ball(g, 0, .004, -.012, radius * (cat ? .34 : .61), radius * .7, .01, black, 1);
        });
        part(pupil, 'glint', g => {
            ball(g, -.011 * side, .013, -.023, .008, .008, .004, '#ffffff');
            ball(g, .011 * side, -.011, -.022, .003, .003, .003, '#ffffff');
        }, stage.unlit);
        const brow = node('brow', socket, 0, h, -.032);
        part(brow, 'brow', g => {
            const color = badger || key === 'rico' ? '#21192d' : owl || penguin ? cream : '#351923';
            g.loft([{ z: -.012, w: .157, h: .023 }, { z: .023, w: .192, h: .042 }, { z: .056, w: .155, h: .053 }], 6, color);
            spike(g, [.023, .024, -.005], [.062, -.014, -.009], [.121, .016, .038], [.07, .032, .047], color);
        });
        const pinna = node('ear', head, side * (cat ? .193 : .223), cat ? .148 : bear ? .212 : .169, .035);
        pinna.scaling.x = side;
        if (!owl && !penguin) part(pinna, 'ear', g => ear(g, key, coat));
        return { side, eye, pupil, brow, pinna };
    });
    return (t, talk, mood, look, tilt) => {
        const cycle = t % 4.6;
        const happy = mood === 'happy', worry = mood === 'concerned', stern = mood === 'angry';
        const blink = Math.min(1, Math.abs(cycle - 1.57) * 11, Math.abs(cycle - 4.16) * 14);
        jaw.rotation.x = -talk * (owl ? .42 : badger ? .17 : .235);
        jaw.position.y = chin - talk * .009;
        for (const { side, eye, pupil, brow, pinna } of eyes) {
            eye.scaling.y = .056 + .944 * blink * (stern ? .72 : happy ? .83 : 1);
            eye.rotation.z = stern ? .28 : worry ? -.09 : happy ? .025 : .11;
            pupil.position.x = side * (.014 * Math.sin(look) + .002 * Math.sin(t * 3.4)) - (owl ? .009 : .012);
            pupil.position.y = .012 * Math.sin(tilt);
            brow.rotation.z = worry ? -.29 : stern ? .39 : happy ? -.086 : .12;
            brow.position.y = (owl ? .076 : badger ? .036 : .048) + (worry ? .023 : stern ? -.009 : happy ? .013 : .005)
                + .006 * talk + .003 * Math.sin(t * 2.7 + side) - .019 * (1 - blink);
            pinna.rotation.z = side * ((worry ? -.29 : -.052) + .031 * Math.sin(3 * t + side) + .084 * Math.sin(19 * t) * Math.max(0, Math.cos(2 * t + side)) ** 16);
        }
    };
}
