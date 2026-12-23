// The music of VectorWings, written for this game: one piece per world, two for the arenas, three for the bosses and what lies around the flight.
// The broken radio call of the story (a fourth up, then a half tone: A–D, E–F) comes back in most of them.
//   parts  chords per bar, tunes "note/sixteenths" per track, and what plays along:
//          bass    1 root, 3 third, 5 fifth, 7 seventh, 8 octave, b fifth below, > half tone before the next chord, - holds
//          arps    0–9 tones of the chord from below, stabs x X o the whole chord, roots its lowest note, pads tracks that hold it
//          drums   X loud, x normal, o soft; fill replaces voices in the last bar of the part
//   heat   comes in while many enemies are around, danger (score.js) when the shield is nearly empty
import { film, pitch } from './score.js';

const T = (inst, gain, pan = 0, room = .2, more = {}) => ({ inst, gain, pan, room, ...more });
const ROCK = { kick: 'X.....x.X.x.....', snare: '....X.......X...', hat: 'x.o.x.o.x.o.x.o.' };
const MARCH = { kick: 'X.......X.......', side: 'x..ox.oox..oxoox', hat: '....o.......o...' };

export const SONGS = {
    // ─── Worlds ─────────────────────────────────────────────────────────────────────
    // Kaskade: the squadron sets out. Bright horns over a field drum.
    river: {
        tempo: 142, centre: 61, form: 'A A2 B A2 C',
        tracks: {
            lead: T('brass', .42, .06, .28), second: T('brass', .22, -.3, .28, { follow: 'lead' }), high: T('strings', .3, -.12, .4, { attack: .05 }),
            pad: T('strings', .13, -.35, .4, { attack: .12 }), arp: T('harp', .22, .42, .3), bass: T('bass', .44, 0, .04, { low: 26 })
        },
        play: { pads: ['pad'], arps: { arp: '0.2.3.2.4.3.2.3.' }, bass: '1..1..8.1.1.5.>.', drums: { ...ROCK, side: '..o...o.o.o...oo' }, fill: { snare: '....X..xX.xxXxXX', hat: 'x.o.x.o.........' } },
        heat: { drums: { shaker: 'xoxoxoxoxoxoxoxo', tomM: '......x.......x.' }, arp: '0123012301230123' },
        parts: {
            A: { chords: 'D | G/D | D | A | Bm | G | Em | A', drums: MARCH, bass: '1.......5.......', tunes: { lead: `
                A4/3 D5/3 A4/2 D5/4 E5/2 F#5/2 | G5/6 F#5/2 E5/4 D5/4 | F#5/6 E5/2 D5/4 A4/4 | E5/12 r/4 |
                B4/3 F#5/3 B4/2 F#5/4 G5/2 A5/2 | B5/6 A5/2 G5/4 D5/4 | G5/4 F#5/2 E5/2 B4/4 E5/4 | C#5/4 D5/4 E5/8` } },
            A2: { chords: 'D | G/D | D | A | Bm | G | Em | A', tunes: { lead: `
                A4/3 D5/3 A4/2 D5/4 E5/2 F#5/2 | G5/6 F#5/2 E5/4 D5/4 | F#5/6 E5/2 D5/4 A4/4 | E5/12 r/4 |
                B4/3 F#5/3 B4/2 F#5/4 G5/2 A5/2 | B5/6 A5/2 G5/4 D5/4 | G5/4 A5/4 B5/4 G5/4 | A5/12 C#5/2 E5/2` } },
            B: { chords: 'G | A | F#m | Bm | Em | G | A | A', tunes: { high: `
                D5/8 B4/4 D5/4 | E5/8 C#5/4 E5/4 | F#5/6 E5/2 C#5/4 A4/4 | D5/12 F#5/4 |
                G5/8 F#5/4 E5/4 | B5/8 A5/4 G5/4 | A5/6 G5/2 E5/4 C#5/4 | E5/16` } },
            C: { chords: 'Bb | C | Dm | Dm | Bb | C | A | A', timpani: 'X.......x...x...', tunes: { lead: `
                D5/4 F5/4 Bb5/6 A5/2 | G5/8 E5/4 C5/4 | A4/4 D5/4 E5/2 F5/6 | A5/12 F5/4 |
                F5/4 D5/4 Bb4/4 D5/4 | E5/4 G5/4 C6/8 | C#6/6 B5/2 A5/4 E5/4 | A5/4 r/4 A4/2 C#5/2 E5/2 G5/2` } }
        }
    },
    // Sirok: three strokes, then a pause, as on the tape. Reed, plucked strings and hand drums.
    desert: {
        tempo: 116, centre: 60, form: 'A P A B A',
        tracks: {
            lead: T('reed', .4, .05, .3, { echo: .16 }), oud: T('pluck', .34, -.36, .22), second: T('reed', .15, .4, .35, { follow: 'lead', below: 5 }),
            pad: T('strings', .1, -.2, .45, { attack: .2 }), low: T('horns', .16, .3, .3, { attack: .1, shift: -12 }), bass: T('bass', .42, 0, .04, { low: 26 })
        },
        play: {
            pads: ['pad'], arps: { oud: '0.012.103.210.12' }, bass: '1.....1.5...1.>.',
            drums: { dum: 'X.....x.X.......', tek: '..x.x..ox.x.x.oo', shaker: 'o.x.o.x.o.x.o.x.' }, fill: { dum: 'X..x..X...x.X...', tek: '..xx.xx.x.xxoxXX' }
        },
        heat: { drums: { tomL: 'x..x..x.x..x..x.', hat: 'xoxoxoxoxoxoxoxo' }, arp: '0010201030102010' },
        parts: {
            A: { chords: 'D | D | Eb | D | Gm | D | Cm | D', tunes: { lead: `
                D5/2 D5/2 D5/4 r/2 Eb5/2 F#5/2 G5/2 | A5/6 G5/1 F#5/1 G5/4 F#5/4 | G5/4 Bb5/4 A5/2 G5/2 Eb5/4 | F#5/3 Eb5/1 D5/12 |
                D5/2 D5/2 D5/4 r/2 G5/2 A5/2 Bb5/2 | A5/6 Bb5/1 A5/1 G5/4 F#5/4 | Eb5/4 G5/4 F#5/2 Eb5/2 C5/4 | D5/12 r/4` } },
            P: { chords: 'D | D | Eb | D', pads: [], drums: { dum: 'X.X.X.....x.x...', tek: '......oxx.o.xoxx', clap: '....x.......x...' } },
            B: { chords: 'Gm | F | Eb | D | Gm | Bb | Eb | D', pads: ['pad', 'low'], tunes: { lead: `
                Bb5/6 A5/2 G5/4 D5/4 | A5/6 G5/2 F5/4 C5/4 | G5/6 F5/2 Eb5/4 Bb4/4 | F#5/4 A5/4 D5/8 |
                D5/4 G5/4 Bb5/4 D6/4 | D6/4 C6/2 Bb5/2 A5/4 F5/4 | G5/4 Eb5/4 G5/4 Bb5/4 | A5/8 r/2 F#5/2 Eb5/2 C5/2` } }
        }
    },
    // Veyra: weightless between the wreckage. A sequence that never stops and a lonely lead.
    orbit: {
        tempo: 128, centre: 61, form: 'A A B C A',
        tracks: {
            lead: T('lead', .3, .05, .34, { echo: .26 }), seq: T('lead', .13, -.45, .2, { echo: .2 }), bell: T('bell', .24, .4, .5, { echo: .3 }),
            pad: T('choir', .2, -.1, .5, { attack: .35 }), glass: T('strings', .1, .25, .5, { attack: .4, shift: 12 }), bass: T('bass', .42, 0, .05, { low: 27 })
        },
        play: {
            pads: ['pad', 'glass'], arps: { seq: '0314203142031425' }, bass: '1.1..1.18.1..1.5',
            drums: { kick: 'X...x...X...x...', clap: '....x.......x...', hat: '..x...x...x...xo' }, fill: { snare: '........x.x.xxxx' }
        },
        heat: { drums: { hat: 'xxoxxxoxxxoxxxox', open: '..x...x...x...x.', snare: '....X.......X...' }, arp: '3210321032103210' },
        parts: {
            A: { chords: 'F#m | F#m | D | E | F#m | C#m | D | E', tunes: { lead: `
                C#5/6 r/2 F#5/6 E5/2 | C#5/12 r/4 | D5/6 r/2 A5/6 G#5/2 | E5/8 B4/8 |
                C#5/6 r/2 F#5/4 A5/4 | G#5/8 E5/4 C#5/4 | F#5/4 A5/4 D6/6 C#6/2 | B5/12 r/4` } },
            B: { chords: 'Bm | C#m | D | A | Bm | C#m | D | E', tunes: { lead: `
                D6/4 C#6/2 B5/6 F#5/4 | E6/4 C#6/2 G#5/6 E5/4 | F#5/2 A5/2 D6/4 C#6/4 A5/4 | E5/12 C#5/4 |
                D5/2 F#5/2 B5/4 A5/4 F#5/4 | G#5/2 B5/2 E6/4 C#6/8 | D6/6 C#6/2 B5/4 A5/4 | B5/8 G#5/8` } },
            C: { chords: 'D | E | F#m | F#m | D | E | A | C#', arps: { seq: '0...2...1...3...' }, bass: '1---------------', drums: { kick: 'x...............', ride: 'o...o...o...o...' },
                tunes: { bell: `r/8 C#5/4 F#5/4 | G#5/4 A5/8 r/4 | r/8 C#5/4 F#5/4 | G#5/4 A5/4 C#6/8 |
                r/4 F#5/4 A5/4 D6/4 | C#6/4 B5/8 G#5/4 | A5/8 E5/4 C#5/4 | F5/8 G#5/4 C#6/4` } }
        }
    },
    // Altglanz: neon and wet streets. Slap bass, electric piano, a reed that takes its time.
    city: {
        tempo: 109, swing: .17, centre: 62, form: 'A A2 B A2',
        tracks: {
            lead: T('reed', .4, .06, .3, { echo: .2 }), keys: T('epiano', .27, -.3, .2), pad: T('strings', .09, .25, .45, { attack: .25 }), horns: T('brass', .2, .35, .25),
            bass: T('slap', .52, 0, .05, { low: 28 })
        },
        play: {
            pads: ['pad'], stabs: { keys: '..x--..x..x-.o..' }, bass: '1..8.1.7..1.5.7>',
            drums: { kick: 'X..x..x.x.x.....', snare: '....X..o.o..X..o', hat: 'xoxoxoxoxoxoxoxo' }, fill: { snare: '....X..o.ooxXoxx', open: '..............x.' }
        },
        heat: { drums: { shaker: 'xxxxxxxxxxxxxxxx', clap: '....x.......x...', tomH: '...x......x..x..' }, arp: '0.12.03.10.2.13.' },
        parts: {
            A: { chords: 'Cm7 | F7 | Cm7 | F7 | Abmaj7 | Bb | Gm7 | G7', tunes: { lead: `
                r/4 G4/2 C5/2 Eb5/3 F5/1 r/1 G5/3 | F5/3 Eb5/1 C5/4 A4/4 C5/4 | r/4 G4/2 C5/2 Eb5/3 F5/1 r/1 Bb5/3 | A5/3 G5/1 F5/4 Eb5/8 |
                C6/4 r/2 Bb5/2 Ab5/4 G5/4 | F5/4 r/2 G5/2 Bb5/4 F5/4 | D5/4 F5/4 G5/2 Bb5/6 | B4/4 D5/4 F5/2 D5/2 r/4` } },
            A2: { chords: 'Cm7 | F7 | Cm7 | F7 | Abmaj7 | Bb | Gm7 | G7', tunes: { lead: `
                r/4 G4/2 C5/2 Eb5/3 F5/1 r/1 G5/3 | A5/3 G5/1 F5/4 Eb5/4 C5/4 | r/4 C5/2 Eb5/2 G5/3 Bb5/1 r/1 C6/3 | A5/3 G5/1 F5/4 Eb5/8 |
                C6/4 r/2 Eb6/2 C6/4 G5/4 | D6/4 r/2 C6/2 Bb5/4 F5/4 | G5/2 Bb5/2 D6/4 C6/2 Bb5/6 | B5/4 G5/4 F5/2 D5/2 r/4`,
                horns: `r/14 G4/2 | A4/2 r/14 | r/14 G4/2 | A4/2 r/14 | r/16 | r/12 Bb4/2 D5/2 | r/16 | D5/2 r/2 B4/2 r/10` } },
            B: { chords: 'Fm7 | Bb7 | Ebmaj7 | Abmaj7 | Dm7b5 | G7 | Cm | Cm', bass: '1...5.8.1...5.>.', tunes: { lead: `
                C5/2 Eb5/2 Ab5/4 G5/4 F5/4 | D5/2 F5/2 Ab5/4 G5/2 F5/6 | G5/6 F5/2 Eb5/4 Bb4/4 | C5/12 Eb5/4 |
                F5/4 Ab5/4 C6/4 Ab5/4 | G5/6 F5/2 D5/4 B4/4 | C5/4 r/2 Eb5/2 G5/2 r/2 C6/4 | Bb5/3 G5/1 r/12` } }
        }
    },
    // Nivalis: glass and long shadows. Mira hears her first emergency call again.
    frost: {
        tempo: 122, centre: 62, form: 'A A B A',
        tracks: {
            lead: T('bell', .4, .04, .45, { echo: .24 }), air: T('flute', .2, -.1, .5, { follow: 'lead', below: -1 }), high: T('choir', .36, .1, .5, { attack: .08 }),
            pad: T('strings', .13, -.3, .5, { attack: .3 }), arp: T('harp', .22, .42, .4), bass: T('bass', .4, 0, .06, { low: 27 })
        },
        play: {
            pads: ['pad'], arps: { arp: '0.2.4.2.3.2.4.2.' }, bass: '1.....5...8.5...',
            drums: { kick: 'X.......x.x.....', snare: '....x.......x..o', hat: 'o.x.o.x.o.x.o.x.' }, fill: { tomH: 'x.x.....x.......', tomM: '....x.x...x.x...', tomL: '..............xx' }
        },
        heat: { drums: { ride: 'x.x.x.x.x.x.x.x.', side: '..xo..xo..xo..xx' }, arp: '4.3.2.4.3.2.4.3.' },
        parts: {
            A: { chords: 'Bm | G | D | A | Bm | G | Em | F#', tunes: { lead: `
                F#5/4 C#5/2 D5/2 B4/6 F#4/2 | G4/2 B4/2 D5/4 F#5/4 E5/2 D5/2 | A5/4 F#5/2 E5/2 D5/6 A4/2 | C#5/2 E5/2 B4/4 A4/6 C#5/2 |
                D5/3 F#5/3 B5/2 A5/4 F#5/2 D5/2 | B4/3 D5/3 G5/2 F#5/4 E5/2 D5/2 | E5/4 B4/2 D5/2 G5/4 F#5/2 E5/2 | C#5/4 A#4/2 C#5/2 F#5/6 E5/2` } },
            B: { chords: 'G | A | F#m | Bm | Em | G | F#sus4 | F#', timpani: 'X...........x...', tunes: { high: `
                B5/8 A5/4 G5/4 | A5/8 E5/4 C#5/4 | F#5/6 G#5/2 A5/8 | F#5/12 D5/4 |
                G5/8 B5/8 | D6/8 B5/4 G5/4 | B5/8 C#6/8 | A#5/12 r/4` } }
        }
    },
    // Pelagos: a call against the wind and its answer.
    tempest: {
        tempo: 150, centre: 60, form: 'A A B A',
        tracks: {
            lead: T('lead', .31, .05, .24, { echo: .14 }), second: T('brass', .19, -.32, .28, { follow: 'lead' }), high: T('strings', .32, .08, .4, { attack: .05 }),
            pad: T('strings', .13, -.3, .4, { attack: .12 }), arp: T('pluck', .2, .42, .22), bass: T('bass', .46, 0, .04, { low: 28 })
        },
        play: {
            pads: ['pad'], arps: { arp: '0.2.1.3.2.4.1.3.' }, bass: '1..8..5.1.8..57.',
            drums: { kick: 'X..x..x.X..x....', snare: '....X.......X..o', hat: 'x.xox.xox.xox.xo', tomL: '..............o.' }, fill: { snare: '....X..xx.xxxXXX', tomL: 'x.x.............' }
        },
        heat: { drums: { shaker: 'xoxoxoxoxoxoxoxo', tomM: 'x..x..x...x..x..' }, arp: '0210321043214321' },
        parts: {
            A: { chords: 'Am | G | D | Em | Am | C | D | E', tunes: { lead: `
                A4/2 r/1 C5/2 r/1 E5/2 A5/2 G5/2 E5/4 | r/2 D5/2 G5/3 B4/2 D5/4 r/2 B4/1 | D5/2 r/1 F#5/2 r/1 A5/2 F#5/2 E5/2 D5/4 | r/2 B4/2 E5/3 G5/2 E5/4 r/2 E4/1 |
                A4/2 r/1 C5/2 r/1 E5/2 A5/2 B5/2 C6/4 | r/2 G5/2 E5/3 C5/2 G4/4 r/2 C5/1 | D5/2 A4/2 r/2 F#5/2 A5/3 F#5/2 E5/2 D5/1 | E5/4 B4/2 G#4/2 E4/4 r/2 E5/2` } },
            B: { chords: 'F | G | Am | Am | F | G | E | E', tunes: { high: `
                A5/3 C6/3 A5/2 F5/8 | B5/3 D6/3 B5/2 G5/8 | C6/6 B5/2 A5/4 E5/4 | A5/12 r/4 |
                C6/4 A5/4 F5/4 A5/4 | D6/4 B5/4 G5/4 B5/4 | E6/6 D6/2 B5/4 G#5/4 | E5/4 G#5/4 B5/4 D6/4` } }
        }
    },
    // Vesper: the citadel. Low strings that keep warning, and the choir of the last flight.
    caldera: {
        tempo: 154, centre: 60, form: 'A A B A',
        tracks: {
            lead: T('horns', .5, .05, .3, { shift: 0 }), second: T('brass', .26, -.25, .3, { follow: 'lead', below: -8 }), high: T('choir', .46, .05, .5, { attack: .06 }),
            pad: T('strings', .14, -.3, .4, { attack: .1 }), arp: T('strings', .15, .38, .25, { attack: .008 }), bass: T('bass', .46, 0, .04, { low: 27 })
        },
        play: {
            pads: ['pad'], arps: { arp: '0010201030102010' }, bass: '1.18.51.1.18.53.', timpani: 'X.....x.X...x.x.',
            drums: { kick: 'X.....x.x.x.....', snare: '....X.......X...', side: '..oo..oo..oo..oo', hat: 'x...x...x...x...' }, fill: { snare: 'x..xX..xx.xxXxXX', side: '................' }
        },
        heat: { drums: { tomL: 'x..x..x.x..x..xx', hat: 'xxxxxxxxxxxxxxxx' }, arp: '3210321043214321' },
        parts: {
            A: { chords: 'Cm | Ab | Fm | G | Cm | Eb | Ab | G7', tunes: { lead: `
                C4/2 G3/2 C4/4 Eb4/2 D4/2 C4/2 G3/2 | C4/2 Ab3/2 C4/4 Eb4/2 F4/2 Eb4/2 C4/2 | C4/2 Ab3/2 C4/4 F4/2 Ab4/2 G4/2 F4/2 | D4/6 B3/2 D4/2 G4/4 r/2 |
                C4/2 G3/2 C4/4 Eb4/2 G4/4 Bb4/2 | G4/2 Eb4/2 Bb3/2 Eb4/4 G4/2 Bb4/4 | Ab4/4 G4/4 F4/2 Eb4/2 F4/4 | D4/4 F4/2 D4/2 B3/4 r/2 G3/2` } },
            B: { chords: 'Fm | Cm | Ddim | Cm | Ab | Bb | G | G', tunes: { high: `
                Ab5/8 G5/4 F5/4 | G5/8 Eb5/4 C5/4 | D5/4 F5/4 Ab5/8 | G5/12 r/4 |
                C6/8 Bb5/4 Ab5/4 | D6/8 Bb5/4 F5/4 | B5/6 C6/2 D6/8 | G5/4 r/2 G5/2 F5/4 D5/4` } }
        }
    },

    // ─── Arenas ─────────────────────────────────────────────────────────────────────
    // Kernjagd: everybody hunts everybody.
    battle: {
        tempo: 147, centre: 59, form: 'A A B A',
        tracks: {
            lead: T('lead', .32, .05, .22, { echo: .12 }), riff: T('power', .2, -.3, .1), second: T('lead', .13, .4, .24, { follow: 'lead' }),
            pad: T('strings', .1, .2, .35, { attack: .1 }), bass: T('bass', .46, 0, .04, { low: 28 })
        },
        play: {
            pads: ['pad'], roots: { riff: 'X-..x.X-..x.X-x.' }, bass: '1.81.8351.81.835',
            drums: { kick: 'X.x...x.X.x.....', snare: '....X.......X..x', hat: 'x.xox.xox.xox.xo' }, fill: { snare: '....X..xX.XxxxXX' }
        },
        heat: { drums: { tomM: 'x..x..x.x..x..x.', open: '..x...x...x...x.' }, arp: '0120123012012301' },
        parts: {
            A: { chords: 'Am | F | G | E | Am | F | G | E', tunes: { lead: `
                A4/2 C5/1 E5/2 D5/2 C5/2 A4/3 G4/1 A4/3 | F4/2 A4/1 C5/2 D5/2 E5/1 F5/2 E5/2 D5/2 C5/2 | D5/3 B4/1 G4/2 B4/1 D5/2 G5/2 F5/2 E5/2 D5/1 | E5/4 B4/3 G#4/1 E5/8 |
                A4/2 C5/1 E5/2 A5/2 G5/2 E5/3 D5/1 C5/3 | F5/2 A5/1 C6/2 A5/2 F5/1 A5/2 G5/2 F5/2 E5/2 | D5/3 G5/1 B5/2 D6/4 B5/2 G5/2 D5/2 | E5/4 G#5/4 B5/8` } },
            B: { chords: 'Dm | G | C | Am | Dm | F | E | E', tunes: { lead: `
                F5/4 D5/2 F5/2 A5/4 F5/4 | G5/4 D5/2 G5/2 B5/4 G5/4 | E5/4 G5/4 C6/6 B5/2 | A5/12 E5/4 |
                D5/2 F5/2 A5/4 D6/4 C6/4 | A5/4 C6/4 F5/8 | G#5/4 B5/4 E6/4 D6/4 | B5/8 G#5/4 E5/4` } }
        }
    },
    // Treffer auf Zeit: a race against the clock.
    timed: {
        tempo: 156, centre: 61, form: 'A A B A',
        tracks: {
            lead: T('brass', .36, .05, .2), top: T('lead', .15, -.2, .25, { follow: 'lead', below: -2, echo: .1 }), arp: T('pluck', .22, .42, .2),
            pad: T('strings', .11, -.3, .35, { attack: .1 }), bass: T('slap', .46, 0, .04, { low: 28 })
        },
        play: {
            pads: ['pad'], arps: { arp: '0.120.120.120.13' }, bass: '1.8.1.8.1.8.5.>.',
            drums: { kick: 'X...X...X...X...', clap: '....X.......X...', open: '..x...x...x...x.', hat: 'x..ox..ox..ox..o' }, fill: { snare: 'x.x.x.x.xxxxXXXX' }
        },
        heat: { drums: { shaker: 'xoxoxoxoxoxoxoxo', tomH: '...x..x....x..x.' }, arp: '3210321032103210' },
        parts: {
            A: { chords: 'G | F | C | G | G | F | C | D', tunes: { lead: `
                D5/3 G5/3 D5/2 G5/2 A5/2 B5/4 | C6/6 A5/2 F5/8 | E5/3 G5/3 C6/2 B5/4 G5/4 | D5/12 r/4 |
                D5/3 G5/3 B5/2 D6/4 B5/4 | C6/4 A5/4 F5/4 A5/4 | G5/4 E5/4 C5/4 E5/4 | F#5/4 A5/4 D6/8` } },
            B: { chords: 'Em | C | G | D | Em | C | Am | D', tunes: { lead: `
                B5/6 A5/2 G5/4 E5/4 | G5/6 E5/2 C5/8 | D5/4 G5/4 B5/4 A5/4 | F#5/8 A5/8 |
                E5/2 G5/2 B5/4 E6/6 D6/2 | C6/8 G5/8 | A5/4 C6/4 E6/4 C6/4 | D6/6 C6/2 A5/4 F#5/4` } }
        }
    },

    // ─── Danger ─────────────────────────────────────────────────────────────────────
    // Something big comes: seven seconds until the boss shows what it can do.
    warning: {
        tempo: 150, centre: 60, form: 'A', danger: false,
        tracks: {
            siren: T('brass', .34, 0, .3), low: T('horns', .46, -.15, .3), trem: T('strings', .22, .3, .3, { attack: .008, shift: 12 }), choir: T('choir', .3, .1, .5, { attack: .2 }),
            bass: T('bass', .5, 0, .04, { low: 26 })
        },
        play: { bass: '1.1.1.1.1.1.1.1.', arps: { trem: '0101010101010101' }, pads: ['choir'], timpani: 'X.x.x.x.X.x.x.xx', drums: { tomL: 'X..x..x.X..x..x.', side: 'oooxoooxoooxooxx' }, fill: { snare: 'x.x.x.x.xxxxXXXX' } },
        parts: {
            A: { chords: 'Dm | Eb | Dm | Eb', tunes: {
                siren: 'D5/4 Eb5/4 D5/4 Eb5/4 | G5/4 F#5/4 G5/4 F#5/4 | A5/4 Bb5/4 A5/4 Bb5/4 | Eb6/8 D6/8',
                low: 'D3/8 A3/8 | Eb3/8 Bb3/8 | D3/8 A3/8 | Eb3/4 G3/4 Bb3/4 C#4/4' } }
        }
    },
    // Machines: Flusswächter, Trägerfregatte, Eisbrecher.
    machine: {
        tempo: 160, centre: 57, form: 'A B A C B',
        tracks: {
            lead: T('horns', .5, .05, .25), top: T('brass', .37, .1, .26), second: T('brass', .19, -.32, .28, { follow: 'top' }), riff: T('power', .25, -.28, .08), riff2: T('power', .2, .34, .08),
            trem: T('strings', .13, .3, .3, { attack: .01, shift: 12 }), bass: T('bass', .48, 0, .03, { low: 28 })
        },
        play: {
            bass: '11.11.8.11.11.7>', arps: { trem: '0121012101210121' }, timpani: 'X.......X.....x.',
            drums: { kick: 'XxX.xxX.XxX.xxX.', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' }, fill: { snare: 'x.xxX.xxX.xxXXXX', kick: 'X...X...X...X...' }
        },
        heat: { drums: { ride: 'x.x.x.x.x.x.x.x.', tomL: '..x..x....x..x..' }, arp: '4321432143214321' },
        parts: {
            A: { chords: 'Em | Em | C | D | Em | Em | F | B', tunes: {
                lead: `E4/2 r/2 E4/2 G4/2 r/2 Bb4/2 A4/2 G4/2 | E4/2 r/2 E4/2 G4/2 B4/8 | C4/4 E4/4 G4/6 F#4/2 | A4/8 F#4/4 D4/4 |
                    E4/2 r/2 E4/2 G4/2 r/2 Bb4/2 A4/2 G4/2 | B4/12 r/4 | A4/4 C5/4 F4/4 A4/4 | B4/4 D#4/4 F#4/4 A4/4`,
                riff: `E2/1 E2/1 r/1 E2/1 E2/1 r/1 G2/2 E2/1 E2/1 r/1 Bb2/2 A2/1 G2/2 | E2/1 E2/1 r/1 E2/1 E2/1 r/1 G2/2 B2/4 A2/4 | C2/1 C2/1 r/1 C2/1 C2/1 r/1 E2/2 C2/1 C2/1 r/1 G2/2 E2/1 C2/2 | D2/1 D2/1 r/1 D2/1 D2/1 r/1 F#2/2 D2/4 A2/4 |
                    E2/1 E2/1 r/1 E2/1 E2/1 r/1 G2/2 E2/1 E2/1 r/1 Bb2/2 A2/1 G2/2 | E2/1 E2/1 r/1 E2/1 E2/1 r/1 G2/2 B2/4 A2/4 | F2/1 F2/1 r/1 F2/1 F2/1 r/1 A2/2 F2/1 F2/1 r/1 C3/2 A2/1 F2/2 | B2/2 r/2 B2/2 r/2 B2/2 A2/2 F#2/2 D#2/2` } },
            B: { chords: 'Em | C | D | B', tunes: {
                top: `E5/2 B4/2 E5/2 F#5/1 G5/3 F#5/2 E5/2 D5/2 | C5/3 E5/1 G5/2 C6/2 B5/2 G5/2 E5/4 | D5/2 F#5/2 A5/3 G5/1 F#5/3 E5/1 D5/4 | D#5/2 F#5/2 B5/3 A5/1 G5/2 F#5/2 D#5/4`,
                riff: `E2/2 r/1 E2/1 r/2 E2/2 E2/2 r/1 E2/1 G2/2 B2/2 | C2/2 r/1 C2/1 r/2 C2/2 C2/2 r/1 C2/1 E2/2 G2/2 | D2/2 r/1 D2/1 r/2 D2/2 D2/2 r/1 D2/1 F#2/2 A2/2 | B2/2 r/1 B2/1 r/2 B2/2 A2/2 r/1 A2/1 F#2/2 D#2/2` } },
            C: { chords: 'Am | Am | Em | Em | F | F | B | B', tunes: {
                top: `C5/4 E5/4 A5/4 B5/4 | C6/6 B5/2 A5/8 | G5/4 B5/4 E6/4 D6/4 | B5/12 G5/4 |
                    A5/4 C6/4 F6/4 E6/4 | C6/8 A5/8 | B5/3 D#6/3 F#6/2 D#6/4 B5/4 | A5/4 F#5/4 D#5/4 B4/4`,
                riff2: `A2/8 E2/8 | A2/12 G2/4 | E2/8 B2/8 | E2/12 E2/4 | F2/8 C3/8 | F2/12 F2/4 | B2/8 F#2/8 | B2/4 A2/4 F#2/4 D#2/4` } }
        }
    },
    // Creatures: Sandbohrer, Arachnida, Sturmrochen. Seven beats that never come to rest.
    beast: {
        tempo: 156, bar: 14, centre: 58, form: 'A A B A',
        tracks: {
            lead: T('brass', .38, .05, .26), second: T('horns', .28, -.3, .28, { follow: 'lead', below: 8 }), riff: T('power', .22, .3, .08), arp: T('pluck', .22, -.42, .18),
            pad: T('choir', .2, 0, .45, { attack: .1 }), bass: T('bass', .48, 0, .03, { low: 26 })
        },
        play: {
            pads: ['pad'], arps: { arp: '01020302010301' }, bass: '1.1.1.8.5.1.7.', timpani: 'X.....x...x...',
            drums: { kick: 'X...x.X...x.x.', snare: '......X.....X.', hat: 'x.x.x.x.x.x.x.', tomL: '..x.....x.....' }, fill: { snare: 'x.x.x.X.xxxxXX', tomL: 'X.x.X.........' }
        },
        heat: { drums: { shaker: 'xoxoxoxoxoxoxo', tomM: 'x..x..x..x..x.' }, arp: '43214321432143' },
        parts: {
            A: { chords: 'Dm | Dm | Bb | A | Dm | Dm | Eb | A', tunes: { lead: `
                D5/2 F5/2 A5/4 G5/2 F5/2 E5/2 | D5/6 A4/4 C#5/4 | Bb4/2 D5/2 F5/4 Bb5/4 A5/2 | G5/4 E5/4 C#5/6 |
                D5/2 F5/2 A5/4 D6/4 C6/2 | A5/8 F5/6 | G5/4 Bb5/4 Eb6/4 D6/2 | C#6/6 A5/4 E5/4` } },
            B: { chords: 'Gm | Gm | Dm | Dm | Eb | Eb | A | A', roots: { riff: 'X---..X---x-..' }, tunes: { lead: `
                Bb5/4 A5/2 G5/4 D5/4 | G5/10 r/4 | A5/4 G5/2 F5/4 D5/4 | F5/10 r/4 |
                G5/2 Bb5/2 Eb6/6 D6/4 | Bb5/8 G5/6 | A5/2 C#6/2 E6/6 C#6/4 | A5/4 G5/2 E5/4 C#5/4` } }
        }
    },
    // Der Dirigent: his own waltz, with organ-like choir, plucked strings and a whole orchestra that obeys.
    conductor: {
        tempo: 172, bar: 12, centre: 60, form: 'A A2 B A2',
        tracks: {
            lead: T('strings', .44, .04, .34, { attack: .02 }), second: T('brass', .24, -.3, .3, { follow: 'lead' }), keys: T('pluck', .28, .4, .2), choir: T('choir', .3, -.05, .5, { attack: .05 }),
            low: T('horns', .22, -.25, .3, { shift: -12, attack: .05 }), bass: T('bass', .48, 0, .04, { low: 27 })
        },
        play: {
            pads: ['choir'], arps: { keys: '012321234321' }, bass: '1...8.5.8.5.', timpani: 'X.......x.x.',
            drums: { kick: 'X.......x...', snare: '....x...x...', side: '..o.o.o.o.oo', hat: 'x...x...x...' }, fill: { snare: 'x.x.x.xxxXXX', crash: 'x...........' }
        },
        heat: { drums: { tomL: 'x..x..x..x..', ride: 'x.x.x.x.x.x.' }, arp: '432143214321' },
        parts: {
            A: { chords: 'Cm | G/B | Cm/Bb | Ab | Fm | Eb | Dm7b5 | G', tunes: { lead: `
                G5/4 Eb5/4 C5/4 | D5/4 G5/4 B5/4 | C6/4 Bb5/4 G5/4 | Ab5/8 C6/4 | Ab5/4 F5/4 C5/4 | G5/8 Eb5/4 | F5/4 Ab5/4 D6/4 | B5/8 G5/4` } },
            A2: { chords: 'Cm | G/B | Cm/Bb | Ab | Fm | Eb | Dm7b5 | G', pads: ['choir', 'low'], tunes: { lead: `
                G5/2 F5/2 Eb5/2 D5/2 C5/2 Eb5/2 | D5/2 F5/2 G5/2 A5/2 B5/2 G5/2 | C6/2 D6/2 C6/2 Bb5/2 G5/4 | Ab5/2 Bb5/2 C6/2 Eb6/2 C6/4 |
                Ab5/2 G5/2 F5/2 Eb5/2 C5/4 | G5/2 Bb5/2 Eb6/4 Bb5/4 | Ab5/4 F5/4 D5/4 | G5/12` } },
            B: { chords: 'Ab | Bb | Cm | Cm | Fm | Bb | G | G', pads: ['choir', 'low'], tunes: { lead: `
                C6/8 Ab5/4 | D6/8 Bb5/4 | Eb6/4 D6/4 C6/4 | G5/12 | F5/4 Ab5/4 C6/4 | D6/4 C6/4 Bb5/4 | B5/4 D6/4 F6/4 | D6/8 B5/4` } }
        }
    },

    // ─── Around the flight ──────────────────────────────────────────────────────────
    menu: {
        tempo: 98, centre: 62, form: 'A B', danger: false,
        tracks: {
            lead: T('flute', .34, .06, .45, { echo: .24 }), high: T('brass', .24, -.1, .4, { attack: .05 }), pad: T('strings', .18, -.25, .5, { attack: .3 }),
            glow: T('choir', .12, .25, .5, { attack: .4 }), arp: T('harp', .28, .36, .4), bass: T('bass', .32, 0, .06, { low: 26 })
        },
        play: { pads: ['pad', 'glow'], arps: { arp: '0.2.3.4.5.4.3.2.' }, bass: '1-------....5...', crash: false, drums: { ride: 'o.......o.......', kick: 'o...............' } },
        parts: {
            A: { chords: 'Dadd9 | Bm7 | Gmaj7 | A | Dadd9 | F#m7 | Gmaj7 | Asus4', tunes: { lead: `
                A4/4 D5/4 E5/2 F#5/6 | D5/12 A4/4 | B4/4 D5/4 G5/6 F#5/2 | E5/12 r/4 | A4/4 D5/4 E5/2 A5/6 | F#5/8 E5/4 C#5/4 | D5/4 B4/4 G4/4 B4/4 | A4/12 r/4` } },
            B: { chords: 'Bb | C | Dm | F | Gm | Bb | Asus4 | A', timpani: 'o.......o.......', drums: { kick: 'x.......x.......', side: 'o...o.ooo...o.oo', ride: 'o...o...o...o...' }, tunes: { high: `
                D5/4 F5/4 Bb5/6 A5/2 | G5/8 E5/4 C5/4 | A4/4 D5/4 E5/2 F5/6 | A5/12 F5/4 | G5/4 Bb5/4 D6/6 C6/2 | Bb5/8 F5/4 D5/4 | D5/4 E5/4 A5/8 | C#5/4 E5/4 A4/8` } }
        }
    },
    // The chart of the campaign: far away and patient.
    chart: {
        tempo: 84, centre: 62, form: 'A B', danger: false,
        tracks: {
            lead: T('bell', .36, .1, .5, { echo: .34 }), pad: T('choir', .18, -.2, .5, { attack: .5 }), warm: T('strings', .14, .25, .5, { attack: .5 }), arp: T('epiano', .2, .38, .4, { echo: .2 }),
            bass: T('bass', .3, 0, .05, { low: 26 })
        },
        play: { pads: ['pad', 'warm'], arps: { arp: '0...2...3...2...' }, bass: '1-----------5---', crash: false, drums: {} },
        parts: {
            A: { chords: 'Fmaj7 | G | Am7 | Em7 | Fmaj7 | G | C | C', tunes: { lead: `
                r/4 E5/4 A5/8 | B5/4 G5/4 D5/8 | r/4 E5/4 C6/8 | B5/4 G5/12 | r/4 A5/4 E5/8 | D5/4 G5/4 B5/8 | G5/12 E5/4 | r/16` } },
            B: { chords: 'Dm7 | Em7 | Fmaj7 | G | Am7 | Dm7 | Gsus4 | G', tunes: { lead: `
                A5/8 F5/4 C5/4 | B5/8 G5/4 D5/4 | C6/6 A5/2 E5/8 | D6/8 B5/8 | C6/4 A5/4 G5/4 E5/4 | F5/4 A5/4 D5/8 | C5/4 D5/4 G5/8 | B4/8 D5/8` } }
        }
    },
    clear: {
        tempo: 138, centre: 62, form: 'A', once: true, danger: false,
        tracks: { lead: T('brass', .46, .05, .35), second: T('brass', .28, -.3, .35, { follow: 'lead' }), pad: T('strings', .2, .2, .45, { attack: .06 }), harp: T('harp', .3, .4, .4), bass: T('bass', .46, 0, .05, { low: 26 }) },
        play: { pads: ['pad'], arps: { harp: '0123456543210123' }, bass: '1...5...1.1.5...', timpani: 'X...x...X.x.x...', drums: { snare: 'x..xx.x.x..xx.xx', kick: 'X...x...X...x...', crash: 'x...............' } },
        parts: { A: { chords: 'D | Bb C | D | D', tunes: { lead: 'A4/2 D5/2 E5/2 F#5/2 A5/4 F#5/2 A5/2 | Bb5/4 D6/4 C6/4 E6/4 | F#6/12 E6/2 D6/2 | D6/16' } } }
    },
    failed: {
        tempo: 88, centre: 58, form: 'A', once: true, danger: false,
        tracks: { lead: T('horns', .42, .05, .4), pad: T('strings', .22, -.2, .5, { attack: .15 }), bell: T('bell', .26, .3, .5), bass: T('bass', .4, 0, .05, { low: 26 }) },
        play: { pads: ['pad'], bass: '1---------------', timpani: 'x.......o.......', drums: {} },
        parts: { A: { chords: 'Dm | Bb | Gm | Dm', tunes: { lead: 'A4/4 D4/4 E4/2 F4/6 | D4/12 F4/4 | G4/4 F4/4 E4/4 D4/4 | D4/16', bell: 'r/16 | r/8 F5/4 D5/4 | r/16 | r/4 A4/12' } } }
    }
};

// ─── Films ──────────────────────────────────────────────────────────────────────────
// One line is one bar: bass and upper voices, eight eighths of melody, how many play (0–3).
const bars = text => text.trim().split(/\s+/).map(token => token === '.' ? null : token === '-' ? '-' : pitch(token));
const reel = (tempo, more, lines) => film({ tempo, ...more, measures: lines.map(([chord, tune, energy]) => ({ notes: bars(chord), tune: bars(tune), energy })) });

export const FILMS = {
    intro: reel(92, { air: 'strings', solo: 'flute' }, [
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
    mystery: reel(96, { air: 'choir', solo: 'bell' }, [
        ['D2 A2 E3 A3',     '. . A4 - D5 - . .', 0],
        ['D2 G#2 C3 F3',    '. E5 F5 - . . . .', 0],
        ['A#1 F3 A3 D4',    'D5 - . . A4 - . .', 1],
        ['A1 E3 A3 C#4',    'C#5 - - - . . E5 -', 0],
        ['G1 D3 F3 A#3',    'G5 - D5 - . A4 D5 -', 1],
        ['D#2 A#2 D3 G3',   'D#5 - - G5 D5 - - -', 2],
        ['A1 E3 G3 C#4',    'C#5 - A4 - . E5 F5 -', 1],
        ['D2 A2 E3 A3',     'E5 - - - . . . .', 0]
    ]),
    danger: reel(120, { air: 'strings', solo: 'horns' }, [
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
    epilogue: reel(96, { air: 'strings', solo: 'flute' }, [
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
