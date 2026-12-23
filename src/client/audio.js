// Sound of VectorWings without audio files: effects are rendered once into buffers, the engine is a filtered drone,
// the music a small step sequencer (lead, bass, pad, drums) with an own theme per situation.
const RATE = 24000;

function layer(from, to, seconds, level, shape = 'sine', delay = 0, attack = .004) {
    return { from, to, seconds, level, shape, delay, attack };
}

const EFFECTS = {
    scan: [layer(330, 1320, .66, .095, 'sine', 0, .1), layer(850, 4300, .6, .055, 'air'),
        layer(1320, 1320, .28, .065, 'sine', .48), layer(1760, 1760, .32, .045, 'sine', .56)],
    signal: [layer(2200, 760, .91, .095, 'air'), layer(438, 293, .62, .13, 'radio', .046),
        layer(714, 575, .5, .08, 'radio', .27), layer(4400, 240, .24, .085, 'air', .68)],
    warp: [layer(68, 182, 1.48, .17, 'buzz', 0, .9), layer(116, 3400, 1.33, .07, 'metal', .04, .85),
        layer(540, 8600, 1.37, .1, 'air', .06, .82), layer(168, 32, 1.06, .19, 'sine', .98),
        layer(6800, 150, 1.14, .12, 'air', .98), layer(1175, 587, .93, .044, 'sine', 1.04)],
    hatch: [layer(650, 114, .095, .17, 'metal'), layer(2750, 370, .73, .135, 'air', .065),
        layer(154, 83, .63, .125, 'buzz', .09, .11), layer(132, 42, .34, .235, 'sine', .56),
        layer(1350, 260, .098, .105, 'metal', .59)],
    ping: [layer(880, 880, .39, .09), layer(1320, 1320, .36, .05, 'sine', .037), layer(1760, 1760, .17, .024)],
    pass: [layer(190, 71, 1.35, .18, 'buzz', 0, .63), layer(2700, 370, 1.43, .17, 'air', .025, .57),
        layer(520, 146, .97, .066, 'pulse', .18, .4), layer(86, 45, .87, .13, 'sine', .45, .12)],
    laser: [layer(1500, 300, .1, .22, 'pulse'), layer(650, 110, .14, .3)],
    twin: [layer(1250, 250, .11, .24, 'pulse'), layer(1650, 300, .1, .15, 'pulse', .012), layer(600, 95, .15, .32)],
    hyper: [layer(2200, 420, .12, .2, 'pulse'), layer(900, 160, .18, .34, 'buzz'), layer(5200, 900, .08, .2, 'air')],
    enemy: [layer(520, 190, .16, .26, 'buzz')],
    hit: [layer(1000, 330, .08, .2, 'metal'), layer(2400, 420, .08, .3, 'air')],
    armor: [layer(760, 640, .12, .2, 'metal'), layer(1800, 600, .06, .2, 'air')],
    kill: [layer(880, 1320, .09, .2), layer(1320, 1760, .12, .18, 'sine', .07)],
    explode: [layer(190, 40, .38, .55), layer(4200, 90, .45, .8, 'air')],
    explodeBig: [layer(140, 28, .9, .7), layer(2600, 60, 1.1, .9, 'air'), layer(1200, 70, .5, .55, 'air', .18)],
    blast: [layer(110, 22, 1.5, .8), layer(5000, 50, 1.6, .95, 'air'), layer(300, 40, .9, .5, 'buzz', .05)],
    bombLaunch: [layer(300, 900, .35, .35, 'buzz'), layer(1800, 400, .4, .3, 'air')],
    reflect: [layer(420, 1500, .15, .3, 'metal'), layer(260, 640, .12, .18)],
    damage: [layer(240, 50, .3, .55, 'buzz'), layer(3200, 160, .25, .6, 'air')],
    scrape: [layer(3000, 800, .35, .45, 'air'), layer(180, 90, .3, .3, 'metal')],
    pickup: [layer(660, 680, .1, .3), layer(990, 1000, .14, .28, 'sine', .07), layer(1320, 1330, .2, .25, 'sine', .14)],
    ring: [layer(1047, 1047, .12, .25), layer(1319, 1319, .14, .22, 'sine', .06), layer(1568, 1568, .22, .22, 'sine', .12), layer(2093, 2093, .3, .18, 'sine', .18)],
    roll: [layer(380, 2200, .2, .4, 'air'), layer(2200, 260, .3, .35, 'air', .16)],
    loop: [layer(200, 900, .9, .3, 'air'), layer(140, 220, .9, .25, 'buzz')],
    charge: [layer(300, 1200, .7, .18, 'pulse')],
    charged: [layer(1760, 1760, .08, .2), layer(2349, 2349, .12, .2, 'sine', .06)],
    chargeShot: [layer(900, 180, .4, .45, 'buzz'), layer(3000, 300, .35, .4, 'air')],
    missile: [layer(600, 1400, .5, .25, 'air'), layer(220, 300, .5, .15, 'buzz')],
    warning: [layer(660, 660, .16, .25, 'pulse'), layer(880, 880, .16, .25, 'pulse', .2)],
    alarm: [layer(440, 660, .35, .3, 'pulse'), layer(440, 660, .35, .3, 'pulse', .5), layer(440, 660, .35, .3, 'pulse', 1.0), layer(440, 660, .35, .3, 'pulse', 1.5)],
    pop: [layer(900, 200, .2, .4, 'metal'), layer(3000, 400, .2, .5, 'air')],
    ram: [layer(200, 80, .3, .5, 'buzz'), layer(4000, 300, .3, .6, 'air')],
    respawn: [layer(440, 880, .4, .25), layer(660, 1320, .4, .2, 'sine', .1)],
    empty: [layer(220, 200, .08, .25, 'buzz')],
    go: [layer(880, 880, .12, .3, 'pulse'), layer(1760, 1760, .4, .3, 'pulse', .14)],
    click: [layer(1200, 900, .04, .2)],
    select: [layer(660, 990, .08, .2), layer(990, 1320, .1, .18, 'sine', .05)]
};

function render(context, layers) {
    const duration = Math.max(...layers.map(l => l.delay + l.seconds));
    const buffer = context.createBuffer(1, Math.ceil(duration * RATE) + 1, RATE);
    const pcm = buffer.getChannelData(0);
    let seed = 0x2c9277b5;
    for (const { from, to, seconds, level, shape, delay, attack } of layers) {
        const offset = Math.round(delay * RATE);
        const count = Math.min(Math.round(seconds * RATE), pcm.length - offset);
        let phase = 0, noise = 0, hz = from;
        const sweep = Math.pow(to / from, 1 / count);
        for (let i = 0; i < count; i++) {
            const t = i / count;
            phase += 2 * Math.PI * hz / RATE;
            let value;
            if (shape === 'air') {
                seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
                noise += (seed / 2147483648 - 1 - noise) * (1 - Math.exp(-2 * Math.PI * hz / RATE));
                value = noise * 2.1;
            } else if (shape === 'radio') {
                const flutter = Math.sin(t * 43) + .37 * Math.sin(t * 119);
                value = Math.tanh(2.4 * Math.sin(phase + Math.sin(phase * 1.38))) * (.25 + .75 * Math.max(0, flutter));
            } else if (shape === 'metal') value = .6 * Math.sin(phase) + .4 * Math.sin(phase * 2.713);
            else if (shape === 'pulse') value = .68 * Math.sin(phase) + .24 * Math.sin(phase * 3) + .08 * Math.sin(phase * 5);
            else if (shape === 'buzz') value = .66 * Math.sin(phase) + .23 * Math.sin(phase * 2) + .11 * Math.sin(phase * 3);
            else value = Math.sin(phase);
            const rise = Math.min(1, i / (RATE * attack));
            const tail = attack === .004 ? 1 - t : Math.min(1, (1 - t) / (1 - attack / seconds));
            pcm[offset + i] += value * level * rise * tail * tail;
            hz *= sweep;
        }
    }
    for (let i = 0; i < pcm.length; i++) pcm[i] = .96 * Math.tanh(pcm[i] / .96);
    return buffer;
}

// Short, pitched radio syllables. Two resonances shape the harmonics of each
// vowel. Pitch contour and vocal tract scale distinguish the squadron voices.
const FORMANTS = { a: [780, 1240], e: [490, 1980], i: [290, 2340], o: [510, 885], u: [345, 790] };
const SPEAKERS = {
    mira:  { pitch: 221, size: 1.03, length: .148, glide: .08, lift: .10 },
    brakk: { pitch: 118, size: .81,  length: .17,  glide: -.21, lift: .04 },
    sola:  { pitch: 182, size: .94,  length: .155, glide: -.11, lift: .16 },
    pip:   { pitch: 325, size: 1.21, length: .11,  glide: .24, lift: .17 },
    echo:  { pitch: 221, size: 1.03, length: .158, glide: -.08, lift: .02 },
    nico:  { pitch: 276, size: 1.17, length: .136, glide: .12, lift: .22 }
};

function radioVoice(ctx, speaker, vowel) {
    const { pitch, size, length, glide, lift } = SPEAKERS[speaker];
    const [f1, f2] = FORMANTS[vowel];
    const buffer = ctx.createBuffer(1, Math.ceil(length * RATE), RATE);
    const pcm = buffer.getChannelData(0);
    const partials = [];
    for (let h = 1; h * pitch < 3400; h++) {
        const f = pitch * h / size;
        const resonance = (freq, width) => Math.exp(-(((f - freq) / width) ** 2));
        const amp = .3 / h + .72 * resonance(f1, 150) + .36 * resonance(f2, 205);
        if (amp > .045) partials.push([h, amp]);
    }
    let phase = 0, peak = 0;
    for (let i = 0; i < pcm.length; i++) {
        const t = i / pcm.length;
        phase += 2 * Math.PI * pitch * (1 + glide * (t - .5) + lift * Math.sin(Math.PI * t)) / RATE;
        let value = 0;
        for (const [h, strength] of partials) value += strength * Math.sin(phase * h);
        if (speaker === 'echo') value *= .48 + .52 * Math.cos(phase * .37);
        if (speaker === 'brakk') value = Math.tanh(value * 1.45) + .24 * Math.sin(phase * .5);
        pcm[i] = value * Math.min(1, t * 9, (1 - t) * 3.2);
        peak = Math.max(peak, Math.abs(pcm[i]));
    }
    for (let i = 0; i < pcm.length; i++) pcm[i] *= .165 / peak;
    return buffer;
}

// ─── Music ─────────────────────────────────────────────────────────────────────────
const NOTE = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const midi = name => { const m = /^([A-G]#?)(\d)$/.exec(name); return m ? 12 * (Number(m[2]) + 1) + NOTE[m[1]] : null; };
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
const bars = text => text.trim().split(/\s+/).map(token => token === '.' ? null : token === '-' ? '-' : midi(token));

// Lead layers: waveform, frequency ratio, gain, low-pass cutoff.
const BRASS = [['square', 1, .05, 2600], ['sawtooth', 1.005, .025, 1800]];

const SONGS = {
    stage: {
        tempo: 138,
        chords: [['D3', 'F#3', 'A3'], ['B2', 'D3', 'F#3'], ['G2', 'B2', 'D3'], ['A2', 'C#3', 'E3']],
        bass: bars('D2 . D3 . D2 D2 . D3 B1 . B2 . B1 B1 . B2 G1 . G2 . G1 G1 . G2 A1 . A2 . A1 A1 C#2 E2'),
        lead: bars(`D5 - - A4 D5 - E5 F#5 - - E5 - D5 - C#5 - B4 - - F#4 B4 - C#5 D5 - - C#5 - B4 - A4 -
                    G4 - B4 - D5 - G5 - F#5 - - E5 - - D5 - E5 - - - A4 - C#5 - E5 - - - A5 - - -`),
        drums: 'K.h.S.h.K.hKS.hh',
        lead2: bars(`F#5 - - D5 F#5 - G5 A5 - - G5 - F#5 - E5 - D5 - - B4 D5 - E5 F#5 - - E5 - D5 - C#5 -
                     B4 - D5 - G5 - B5 - A5 - - G5 - - F#5 - E5 - - - C#5 - E5 - A5 - - - - - - -`)
    },
    'stage:frost': {
        // Nivalis: open ninths and a high, glassy echo over a slow pulse.
        tempo: 122,
        voices: [['triangle', 1, .081, 3400], ['sine', 2.003, .022, 4000]],
        chords: [['B2', 'D3', 'F#3', 'C#4'], ['G2', 'B2', 'D3', 'F#3'], ['D3', 'F#3', 'A3'], ['A2', 'C#3', 'E3'],
                 ['B2', 'D3', 'F#3'], ['G2', 'B2', 'D3', 'F#3'], ['E3', 'G3', 'B3'], ['F#2', 'A#2', 'C#3']],
        bass: bars(`B1 . . . F#2 . . . . . B2 . F#2 . . .   G1 . . . D2 . . . . . G2 . D2 . . .
                    D2 . . . A2 . . . . . D3 . A2 . . .    A1 . . . E2 . . . . . A2 . E2 . A#1 .
                    B1 . . . F#2 . . . . . B2 . F#2 . . .   G1 . . . D2 . . . . . G2 . D2 . . .
                    E2 . . . B2 . . . E2 . . . G2 . B2 .    F#1 . . . C#2 . . . F#2 . E2 . C#2 . A#1 .`),
        lead: bars(`F#5 - - - C#5 - D5 - B4 - - - . . F#4 -   G4 - B4 - D5 - - - F#5 - - - E5 - D5 -
                    A5 - - - F#5 - E5 - D5 - - - . . A4 -    C#5 - E5 - B4 - - - A4 - - - . . C#5 -
                    D5 - - F#5 - - B5 - A5 - - - F#5 - D5 -  B4 - - D5 - - G5 - F#5 - - - E5 - D5 -
                    E5 - - - B4 - D5 - G5 - - - F#5 - E5 -   C#5 - - - A#4 - C#5 - F#5 - - - . . E5 -`),
        drums: 'K...S.h...hKS.h.'
    },
    'stage:tempest': {
        // Pelagos: a rising syncopated call, then its answer an octave apart.
        tempo: 148,
        voices: [['square', 1, .04, 2800], ['triangle', 2.006, .033, 3000]],
        chords: [['A2', 'C3', 'E3'], ['G2', 'B2', 'D3'], ['D3', 'F#3', 'A3'], ['E3', 'G3', 'B3'],
                 ['A2', 'C3', 'E3'], ['C3', 'E3', 'G3'], ['D3', 'F#3', 'A3'], ['E3', 'G#3', 'B3']],
        bass: bars(`A1 . . A2 . . E2 . A1 . A2 . . E2 G2 .   G1 . . G2 . . D2 . G1 . G2 . . B1 D2 .
                    D2 . . D3 . . A2 . D2 . D3 . . F#2 A2 .  E2 . . E3 . . B2 . E2 . E3 . D3 . B2 .
                    A1 . . A2 . . E2 . A1 . A2 . . E2 G2 .   C2 . . C3 . . G2 . C2 . C3 . . E2 G2 .
                    D2 . . D3 . . A2 . D2 . D3 . . F#2 A2 .  E2 . . B2 . . E3 . E2 . B2 . G#2 . B2 .`),
        lead: bars(`A4 - . C5 - . E5 - A5 - G5 - E5 - - -     . . D5 G5 - - B4 - D5 - - - . . B4 -
                    D5 - . F#5 - . A5 - F#5 - E5 - D5 - - -  . . B4 E5 - - G5 - E5 - - - . . E4 -
                    A4 - . C5 - . E5 - A5 - B5 - C6 - - -    . . G5 E5 - - C5 - G4 - - - . . C5 -
                    D5 - A4 - . . F#5 - A5 - - F#5 - E5 D5 - E5 - - - B4 - G#4 - E4 - - - . . E5 -`),
        drums: 'K.hKS.h.K.h.SKh.'
    },
    'stage:caldera': {
        // Vesper: a low repeated warning figure builds towards a G-major cadence.
        tempo: 154,
        voices: [['sawtooth', 1, .057, 2200], ['square', .501, .027, 1250]],
        chords: [['C3', 'D#3', 'G3'], ['G#2', 'C3', 'D#3'], ['F2', 'G#2', 'C3'], ['G2', 'B2', 'D3'],
                 ['C3', 'D#3', 'G3'], ['D#3', 'G3', 'A#3'], ['G#2', 'C3', 'D#3'], ['G2', 'B2', 'D3', 'F3']],
        bass: bars(`C2 . C2 C3 . G2 C2 . C2 . C2 C3 . G2 D#2 .    G#1 . G#1 G#2 . D#2 G#1 . G#1 . G#1 G#2 . D#2 C2 .
                    F1 . F1 F2 . C2 F1 . F1 . F1 F2 . C2 G#1 .    G1 . G1 G2 . D2 G1 . G1 . G1 G2 . B1 D2 .
                    C2 . C2 C3 . G2 C2 . C2 . C2 C3 . G2 D#2 .    D#2 . D#2 D#3 . A#2 D#2 . D#2 . D#2 D#3 . A#2 G2 .
                    G#1 . G#1 G#2 . D#2 G#1 . G#1 . G#1 G#2 . C2 D#2 . G1 . G1 G2 . D2 G1 . G2 . F2 . D2 . B1 .`),
        lead: bars(`C5 - G4 C5 - - D#5 - D5 - C5 - G4 - . .   C5 - G#4 C5 - - D#5 - F5 - D#5 - C5 - . .
                    C5 - G#4 C5 - - F5 - G#5 - G5 - F5 - D#5 - D5 - - - B4 - D5 - G5 - - - . . G4 -
                    C5 - G4 C5 - - D#5 - G5 - - - A#5 - G5 - D#5 - A#4 D#5 - - G5 - A#5 - - - G5 - F5 -
                    G#5 - - G5 - - F5 - D#5 - F5 - C5 - D#5 - D5 - - - F5 - D5 - B4 - - - . . G4 -`),
        drums: 'K.h.S.KhKK.hS.hh'
    },
    boss: {
        tempo: 156,
        chords: [['E3', 'G3', 'B3'], ['C3', 'E3', 'G3'], ['D3', 'F#3', 'A3'], ['B2', 'D#3', 'F#3']],
        bass: bars('E2 E2 E3 E2 E2 E3 E2 E3 C2 C2 C3 C2 C2 C3 C2 C3 D2 D2 D3 D2 D2 D3 D2 D3 B1 B1 B2 B1 D#2 F#2 B2 D#3'),
        lead: bars(`E5 - B4 - E5 - F#5 G5 - - F#5 - E5 - D5 - C5 - - E5 G5 - C6 - B5 - G5 - E5 - - -
                    D5 - F#5 - A5 - - G5 F#5 - - E5 D5 - - - D#5 - F#5 - B5 - - A5 G5 - F#5 - D#5 - - -`),
        drums: 'K.hSK.hSKKhS.hSh'
    },
    arena: {
        tempo: 146,
        chords: [['A2', 'C3', 'E3'], ['F2', 'A2', 'C3'], ['G2', 'B2', 'D3'], ['E2', 'G#2', 'B2']],
        bass: bars('A1 . A2 A1 . A2 C2 E2 F1 . F2 F1 . F2 A1 C2 G1 . G2 G1 . G2 B1 D2 E1 . E2 E1 G#1 B1 E2 G#2'),
        lead: bars(`A4 - C5 E5 - D5 C5 - A4 - - G4 A4 - - - F4 - A4 C5 - D5 E5 - F5 - E5 - D5 - C5 -
                    D5 - - B4 G4 - B4 D5 G5 - F5 - E5 - D5 - E5 - - - B4 - - G#4 E5 - - - - - - -`),
        drums: 'K.hSK.hSK.hSKKhS'
    },
    menu: {
        tempo: 96,
        chords: [['D3', 'F#3', 'A3', 'C#4'], ['B2', 'D3', 'F#3', 'A3'], ['G2', 'B2', 'D3', 'F#3'], ['A2', 'C#3', 'E3', 'G3']],
        bass: bars('D2 . . . . . . . . . . . A2 . . . B1 . . . . . . . . . . . F#2 . . . G1 . . . . . . . . . . . D2 . . . A1 . . . . . . . E2 . . . A2 . . .'),
        lead: bars(`F#5 - - - E5 - - - D5 - - - A4 - - - D5 - - - C#5 - - - B4 - - - F#4 - - -
                    B4 - - - A4 - - - G4 - - - D5 - - - E5 - - - - - - - - - - - - - - -`),
        drums: '................'
    },
    clear: {
        tempo: 132, once: true,
        chords: [['D3', 'F#3', 'A3'], ['D3', 'F#3', 'A3']],
        bass: bars('D2 . . . A2 . . . D2 . . . . . . . D2 - - - - - - - - - - - - - - -'),
        lead: bars('A4 - D5 - F#5 - A5 - - - F#5 - A5 - - - D6 - - - - - - - - - - - - - - -'),
        drums: 'K...S...K.K.S...'
    }
};

// Each cue is a complete loop. The opening fourth A–D and the E–F answer
// return as a broken radio call, a minor march and finally in D major.
// One line is one bar: bass + upper voices, eight melody slots, orchestration (0–3).
function score(tempo, lines) {
    return { tempo, measures: lines.map(([chord, tune, energy]) => ({
        notes: bars(chord), tune: bars(tune), energy
    })) };
}

const SCORES = {
    intro: score(92, [
        ['D2 A2 D3 E3',     '. . . . A4 - D5 -', 0],
        ['D2 A2 C3 F3',     'E5 - F5 - - - . .', 0],
        ['A#1 F3 A3 D4',    '. . A4 - D5 - C5 -', 0],
        ['C2 G2 D3 E3',     'G4 - - - . . C5 -', 1],
        ['D2 A2 D3 F3',     'A4 - D5 - E5 F5 - -', 1],
        ['F2 C3 F3 A3',     'A5 - - G5 F5 - C5 -', 1],
        ['G2 D3 F3 A#3',    'D5 - G5 - A5 - G5 F5', 1],
        ['A1 E3 G3 C#4',    'E5 - - - C#5 - A4 -', 2],
        ['A#1 F3 A3 D4',    'D5 - - A4 F5 - E5 D5', 2],
        ['C2 G2 C3 E3',     'G5 - - E5 C5 - G4 -', 2],
        ['D2 A2 D3 F3',     'A4 - D5 - E5 F5 A5 -', 3],
        ['F2 C3 F3 A3',     'C6 - - A5 G5 - F5 -', 3],
        ['G2 D3 F3 A#3',    'A#5 - A5 G5 D5 - F5 -', 3],
        ['A1 E3 G3 C#4',    'E5 - C#5 - A4 - C#5 -', 3],
        ['D2 A2 D3 F3',     'D5 - - - A4 - - -', 1],
        ['D2 A2 E3 A3',     'D4 - - - - - . .', 0]
    ]),
    mystery: score(96, [
        ['D2 A2 E3 A3',     '. . A4 - D5 - . .', 0],
        ['D2 G#2 C3 F3',    '. E5 F5 - . . . .', 0],
        ['A#1 F3 A3 D4',    'D5 - . . A4 - . .', 1],
        ['A1 E3 A3 C#4',    'C#5 - - - . . E5 -', 0],
        ['G1 D3 F3 A#3',    'G5 - D5 - . A4 D5 -', 1],
        ['D#2 A#2 D3 G3',   'D#5 - - G5 D5 - - -', 2],
        ['A1 E3 G3 C#4',    'C#5 - A4 - . E5 F5 -', 1],
        ['D2 A2 E3 A3',     'E5 - - - . . . .', 0]
    ]),
    danger: score(120, [
        ['D2 A2 D3 F3',     'A3 - D4 - . . A3 -', 1],
        ['D2 A#2 D3 G3',    'D4 - D#4 - D4 - . .', 1],
        ['A#1 F3 A3 D4',    'A4 - D5 - A4 - F4 -', 2],
        ['A1 E3 G3 C#4',    'E4 - A4 - C#5 - E5 -', 2],
        ['D2 A2 D3 F3',     'A4 D5 - E5 F5 - A5 -', 3],
        ['D#2 A#2 D#3 G3',  'A#5 - G5 - D#5 - D5 -', 3],
        ['G1 D3 F3 A#3',    'D5 G5 - A5 A#5 - G5 -', 3],
        ['A1 E3 G3 C#4',    'E5 - C#5 - A4 - E4 -', 3],
        ['A#1 F3 A3 D4',    'D5 - - - C5 - A4 -', 2],
        ['A1 E3 A3 C#4',    'C#5 - - - . . . .', 1]
    ]),
    epilogue: score(96, [
        ['D2 A2 E3 F#3',    '. . A4 - D5 - - -', 0],
        ['F#2 A2 D3 A3',    'E5 - F#5 - - - . .', 0],
        ['G2 D3 G3 B3',     'B4 - D5 - G5 - F#5 -', 1],
        ['A1 E3 G3 C#4',    'E5 - - - . . A4 -', 1],
        ['B1 F#3 A3 D4',    'D5 - - F#5 A5 - F#5 -', 2],
        ['G2 D3 G3 B3',     'B5 - A5 - G5 - D5 -', 2],
        ['D2 A2 D3 F#3',    'A4 - D5 - E5 F#5 A5 -', 3],
        ['A1 E3 G3 C#4',    'C#6 - B5 - A5 - E5 -', 3],
        ['G2 D3 G3 B3',     'G5 - - F#5 D5 - B4 -', 2],
        ['A1 E3 G3 C#4',    'C#5 - E5 - A4 - C#5 -', 1],
        ['D2 A2 D3 F#3',    'D5 - - - A4 - - -', 0],
        ['D2 A2 E3 F#3',    'D4 - - - - - . .', 0]
    ])
};

class Music {
    constructor(context, output) {
        this.context = context;
        this.destination = output;
        this.song = null;
        this.timer = null;
        const noise = this.noise = context.createBuffer(1, context.sampleRate * .5, context.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }

    play(name) {
        if (this.name === name) return;
        this.stop();
        const song = SONGS[name] ?? SCORES[name];
        if (!song) return;
        this.name = name;
        this.song = song;
        this.output = this.context.createGain();
        this.output.connect(this.destination);
        this.step = 0;
        this.next = this.context.currentTime + .08;
        if (song.measures) this.openScore();
        this.timer = setInterval(() => this.schedule(), 25);
    }

    stop() {
        clearInterval(this.timer);
        if (this.output) {
            // Fade all scheduled voices together, including the menu's long
            // sustained notes when the opening scene replaces it.
            this.output.gain.setTargetAtTime(0, this.context.currentTime, .085);
            this.output = this.sides = null;
        }
        this.timer = null;
        this.name = null;
    }

    schedule() {
        const song = this.song, ctx = this.context;
        const stepTime = 60 / song.tempo / 4;
        while (this.next < ctx.currentTime + .15) {
            const step = this.step, time = this.next;
            if (song.measures) {
                if (step % 2 === 0) this.scoreStep(step / 2, time, stepTime * 2);
                this.step++;
                this.next += stepTime;
                continue;
            }
            const length = song.lead.length;
            if (song.once && step >= length) { this.stop(); return; }
            const bar = Math.floor(step / 16) % song.chords.length;
            const lead = (song.lead2 && Math.floor(step / length) % 2 === 1 ? song.lead2 : song.lead);
            const note = lead[step % length];
            if (typeof note === 'number') {
                let hold = 1;
                while (lead[(step + hold) % length] === '-' && hold < 16) hold++;
                for (const [type, ratio, level, cutoff] of song.voices ?? BRASS)
                    this.voice(hz(note) * ratio, time, hold * stepTime * .95, type, level, cutoff);
            }
            const bass = song.bass[step % song.bass.length];
            if (typeof bass === 'number') this.voice(hz(bass), time, stepTime * 1.8, 'sawtooth', .07, 520);
            if (step % 16 === 0) for (const name of song.chords[bar]) this.voice(hz(midi(name)), time, stepTime * 15.5, 'sawtooth', .018, 900, .25);
            const drum = song.drums[step % 16];
            if (drum === 'K') this.kick(time);
            else if (drum === 'S') this.snare(time);
            else if (drum === 'h') this.hat(time);
            this.step++;
            this.next += stepTime;
        }
    }

    // Two short, tempo-locked reflections give the score width without a
    // convolution asset or feedback loop. The whole bus fades on scene skips.
    openScore() {
        const ctx = this.context;
        const bus = this.output;
        this.sides = [-1, 1].map(side => {
            const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
            if (pan.pan) pan.pan.value = side * .67;
            pan.connect(bus);
            const tap = ctx.createDelay();
            tap.delayTime.value = (side === 1 ? .75 : .5) * 60 / this.song.tempo;
            const echo = ctx.createGain();
            echo.gain.value = .17;
            const reflection = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
            if (reflection.pan) reflection.pan.value = side * -.85;
            bus.connect(tap).connect(echo).connect(reflection).connect(this.destination);
            return pan;
        });
    }

    scoreStep(step, time, eighth) {
        const { measures } = this.song;
        const { notes, tune, energy } = measures[Math.floor(step / 8) % measures.length];
        const i = step % 8, drive = this.name === 'danger', space = this.name === 'mystery';
        const root = hz(notes[0]), bus = this.output;
        if (i === 0) {
            this.voice(root, time, eighth * 7.6, 'sine', .082 + energy * .014, 360, .14, bus, .2);
            for (let j = 1; j < notes.length; j++) {
                const f = hz(notes[j]);
                this.voice(f * .997, time, eighth * 7.7, 'sawtooth', .015 + .004 * energy, 550 + energy * 205, .46, this.sides[0], .21);
                this.voice(f * 1.003, time, eighth * 7.7, 'triangle', .025 + .005 * energy, 1400, .35, this.sides[1], .23);
            }
        }
        if (energy && (energy >= 2 || i % 2 === 1)) {
            const tone = notes[[1, 2, 3, 2, 1, 3, 2, 3][i]];
            this.voice(hz(tone) * (drive ? 1 : 2), time, eighth * .65, 'triangle', .026 + .008 * energy, 1700,
                .014, this.sides[Math.floor(i / 2) % 2], .092);
        }
        if (energy >= 2 && (i === 0 || (drive && (i === 3 || i === 6)) || (energy === 3 && i === 4))) {
            this.voice(root, time, .15, 'sawtooth', .09, 260, .018, bus, .09);
            this.voice(root * 2, time, .074, 'sine', .12, 380, .007, bus, .055);
        }
        if (typeof tune[i] !== 'number') return;
        let hold = 1;
        while (tune[i + hold] === '-') hold++;
        const f = hz(tune[i]), duration = hold * eighth * .88;
        this.voice(f, time, duration, 'triangle', .083 + .011 * energy, 2300, space ? .032 : .072, bus, .16);
        this.voice(f * 2.003, time, duration * .5, 'sine', space ? .031 : .017, 3400, .03, this.sides[i % 2], .16);
        if (energy >= 2) this.voice(f * .499, time, duration, 'sawtooth', .044, 1120, .09, bus, .12);
    }

    voice(frequency, time, duration, type, level, cutoff, attack = .01, output = this.output, release = .05) {
        const ctx = this.context;
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = frequency;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = cutoff;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(level, time + attack);
        gain.gain.setTargetAtTime(level * .6, time + attack, duration * .4);
        gain.gain.setTargetAtTime(0, time + duration, release);
        osc.connect(filter).connect(gain).connect(output);
        osc.start(time);
        osc.stop(time + duration + release * 6);
    }

    kick(time) {
        const ctx = this.context;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.setValueAtTime(150, time);
        osc.frequency.exponentialRampToValueAtTime(42, time + .14);
        gain.gain.setValueAtTime(.32, time);
        gain.gain.exponentialRampToValueAtTime(.001, time + .22);
        osc.connect(gain).connect(this.output);
        osc.start(time);
        osc.stop(time + .25);
    }

    noiseHit(time, level, frequency, decay, type = 'bandpass') {
        const ctx = this.context;
        const source = ctx.createBufferSource();
        source.buffer = this.noise;
        const filter = ctx.createBiquadFilter();
        filter.type = type;
        filter.frequency.value = frequency;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(level, time);
        gain.gain.exponentialRampToValueAtTime(.001, time + decay);
        source.connect(filter).connect(gain).connect(this.output);
        source.start(time);
        source.stop(time + decay + .02);
    }

    snare(time) { this.noiseHit(time, .16, 1800, .16); this.noiseHit(time, .06, 200, .08, 'lowpass'); }
    hat(time) { this.noiseHit(time, .045, 8000, .04, 'highpass'); }
}

export class Audio {
    constructor() {
        this.context = null;
        this.buffers = new Map();
        this.volume = Number(localStorage.getItem('vectorwings.volume') ?? .7);
        this.musicVolume = Number(localStorage.getItem('vectorwings.music') ?? .55);
        this.muted = localStorage.getItem('vectorwings.muted') === '1';
        this.pending = null;
        this.lastPlayed = new Map();
    }

    /** Starts the sound, after the first touch or key, and again whenever it stopped. */
    unlock() {
        if (!this.context) {
            const Context = window.AudioContext || window.webkitAudioContext;
            if (!Context) return;
            const ctx = this.context = new Context();
            this.master = ctx.createGain();
            this.master.connect(ctx.destination);
            this.sfx = ctx.createGain();
            this.sfx.connect(this.master);
            this.musicGain = ctx.createGain();
            this.musicGain.connect(this.master);
            this.musicPlayer = new Music(ctx, this.musicGain);
            this.updateVolume();
            if (this.pending) { this.musicPlayer.play(this.pending); this.pending = null; }
        }
        // iOS calls it 'interrupted' after a phone call or in the background, and refuses while the call lasts: the next touch tries again
        if (this.context.state !== 'running') void this.context.resume().catch(() => {});
    }

    /** A paused film keeps the sound still. */
    pause(on) {
        if (on) void this.context?.suspend().catch(() => {});
        else if (this.context) this.unlock();
    }

    updateVolume() {
        if (!this.context) return;
        this.master.gain.value = this.muted ? 0 : 1;
        this.sfx.gain.value = this.volume;
        this.musicGain.gain.value = this.musicVolume * .8;
        localStorage.setItem('vectorwings.volume', String(this.volume));
        localStorage.setItem('vectorwings.music', String(this.musicVolume));
        localStorage.setItem('vectorwings.muted', this.muted ? '1' : '0');
    }

    play(name, level = 1) {
        const ctx = this.context;
        if (!ctx || this.muted || !EFFECTS[name]) return;
        const now = ctx.currentTime;
        if (now - (this.lastPlayed.get(name) ?? -1) < .035) return;
        this.lastPlayed.set(name, now);
        let buffer = this.buffers.get(name);
        if (!buffer) { buffer = render(ctx, EFFECTS[name]); this.buffers.set(name, buffer); }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.value = level;
        source.connect(gain);
        if (name === 'pass' && ctx.createStereoPanner) {
            const pan = ctx.createStereoPanner();
            pan.pan.setValueAtTime(-.85, now);
            pan.pan.linearRampToValueAtTime(.85, now + .95);
            gain.connect(pan).connect(this.sfx);
        } else gain.connect(this.sfx);
        source.start();
    }

    music(name, key) {
        const theme = `stage:${key}`;
        const track = name === 'stage' && SONGS[theme] ? theme : name;
        if (!this.context) { this.pending = track; return; }
        this.musicPlayer.play(track);
    }

    syllable(speaker, vowel) {
        const ctx = this.context;
        if (!ctx || this.muted || !Object.hasOwn(SPEAKERS, speaker) || !Object.hasOwn(FORMANTS, vowel)) return;
        const key = speaker + ':' + vowel;
        if (!this.buffers.has(key)) this.buffers.set(key, radioVoice(ctx, speaker, vowel));
        const voice = ctx.createBufferSource();
        voice.buffer = this.buffers.get(key);
        voice.playbackRate.value = .94 + Math.random() * .12;
        voice.connect(this.sfx);
        voice.start();
    }

    stopMusic() { this.pending = null; this.musicPlayer?.stop(); }

    /** Engine drone: state 0 cruise, 1 boost, -1 brake, null silent. */
    engine(state) {
        const ctx = this.context;
        if (!ctx) return;
        if (!this.engineOsc) {
            const osc = this.engineOsc = ctx.createOscillator();
            osc.type = 'sawtooth';
            const noise = ctx.createBufferSource();
            const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
            noise.buffer = buffer;
            noise.loop = true;
            const filter = this.engineFilter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            const gain = this.engineGain = ctx.createGain();
            gain.gain.value = 0;
            const noiseGain = ctx.createGain();
            noiseGain.gain.value = .5;
            osc.connect(filter);
            noise.connect(noiseGain).connect(filter);
            filter.connect(gain).connect(this.sfx);
            osc.start();
            noise.start();
        }
        const now = ctx.currentTime;
        const level = state === null ? 0 : state > 0 ? .09 : .05;
        this.engineGain.gain.setTargetAtTime(level, now, .15);
        this.engineOsc.frequency.setTargetAtTime(state > 0 ? 92 : state < 0 ? 48 : 64, now, .2);
        this.engineFilter.frequency.setTargetAtTime(state > 0 ? 1400 : state < 0 ? 380 : 650, now, .2);
    }
}
