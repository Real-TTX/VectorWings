// Light, sky and atmosphere of every world.
export const THEMES = {
    frost: {
        seed: 39,
        sky: { top: '#060f32', middle: '#192962', horizon: '#7abdd4', bottom: '#15254b' },
        sun: { dir: [.49, .24, .89], color: '#b2ecff', light: '#b7ebff', intensity: 1.16, size: 1.8 },
        hemi: { sky: '#cddfff', ground: '#396ccc', intensity: .72 },
        fog: { color: '#6296c9', density: .00285 },
        stars: .88,
        water: { deep: '#030d2a', shallow: '#093569', foam: '#5ccdea', sky: '#256184', level: -.22, amplitude: .32 },
        mountains: { rings: [
            { radius: 1700, height: 290, color: '#6595be', color2: '#769ccf', count: 40, snow: '#92b8d3' },
            { radius: 1250, height: 150, color: '#568dc5', color2: '#598acc', count: 48 }
        ] },
        exposure: 1.06, contrast: 1.13
    },
    tempest: {
        seed: 64,
        sky: { top: '#100e24', middle: '#2c3465', horizon: '#ffd893', bottom: '#558585' },
        sun: { dir: [-.58, .25, .81], color: '#ffb253', light: '#ffe6ad', intensity: 1.75, size: 1.5 },
        hemi: { sky: '#c2daff', ground: '#508ca0', intensity: .75 },
        fog: { color: '#95bec9', density: .00245 },
        water: { deep: '#002858', shallow: '#05a49d', foam: '#a9ffed', sky: '#718ab5', level: -.62, amplitude: .61 },
        mountains: { rings: [
            { radius: 1500, height: 160, color: '#a3aabc', color2: '#b5a6b0', count: 32 },
            { radius: 1090, height: 80, color: '#8ca7bb', color2: '#88a3ae', count: 45 }
        ] },
        clouds: { count: 19, color: '#9e9fc2', shadow: '#676694', height: 145 },
        exposure: 1.05, contrast: 1.16
    },
    caldera: {
        seed: 81,
        sky: { top: '#160f2f', middle: '#802644', horizon: '#ff8b38', bottom: '#401831' },
        sun: { dir: [-.24, .18, 1], color: '#ff9150', light: '#ffbc8f', intensity: 1.85, size: 4.2 },
        hemi: { sky: '#b39bce', ground: '#fd6131', intensity: .69 },
        fog: { color: '#c85541', density: .0028 },
        water: null,
        mountains: { rings: [
            { radius: 1680, height: 270, color: '#cf6140', color2: '#b84148', count: 44 },
            { radius: 1220, height: 150, color: '#b64545', color2: '#bb5444', count: 60 }
        ] },
        clouds: { count: 32, color: '#c65042', shadow: '#53203a', height: 170 },
        exposure: 1.04, contrast: 1.19
    },
    river: {
        seed: 4,
        sky: { top: '#334dc9', middle: '#607fed', horizon: '#dbddff', bottom: '#8fb9da' },
        sun: { dir: [-.35, .62, .7], color: '#fff2cf', light: '#fff1dc', intensity: 1.75, size: 1.2 },
        hemi: { sky: '#bcd8ff', ground: '#8a5a44', intensity: .78 },
        fog: { color: '#b5c5ee', density: .00265 },
        water: { shore: 'river', deep: '#0c296c', shallow: '#1679ca', foam: '#ccfaff', sky: '#6da4ef', level: 0, amplitude: .48 },
        mountains: { rings: [
            { radius: 1700, height: 330, color: '#8fa9cf', color2: '#a9c2e2', count: 46, snow: '#eef5ff' },
            { radius: 1250, height: 148, color: '#8198be', color2: '#adbbd6', count: 64 }
        ] },
        clouds: { count: 17, towers: true, color: '#fffafa', shadow: '#b7c8f6', height: 200 },
        exposure: 1.08, contrast: 1.15
    },
    desert: {
        seed: 7,
        sky: { top: '#3b3f8f', middle: '#9a6aa8', horizon: '#ffb27a', bottom: '#e9a47e' },
        sun: { dir: [.25, .22, .95], color: '#ffd08a', light: '#ffd9a8', intensity: 1.85, size: 2.2 },
        hemi: { sky: '#d9a8c8', ground: '#a8573a', intensity: .7 },
        fog: { color: '#f2ae86', density: .0024 },
        water: null,
        mountains: { rings: [
            { radius: 1700, height: 260, color: '#9a6f9c', color2: '#c48a8f', count: 40 },
            { radius: 1250, height: 170, color: '#b9674f', color2: '#cf8462', count: 54 }
        ] },
        clouds: { count: 14, color: '#ffd9c2', shadow: '#d99aa0', height: 240 },
        exposure: 1.05, contrast: 1.2
    },
    orbit: {
        seed: 9,
        sky: { top: '#060818', middle: '#0d1230', horizon: '#23285a', bottom: '#0a0d22' },
        sun: { dir: [.6, .35, .7], color: '#cfe0ff', light: '#e6efff', intensity: 1.9, size: 1.6 },
        hemi: { sky: '#6a78c9', ground: '#291d3d', intensity: .55 },
        fog: { color: '#0d1230', density: .0011 },
        stars: 1,
        water: null,
        mountains: null,
        clouds: null,
        exposure: 1.12, contrast: 1.15
    },
    city: {
        seed: 12,
        sky: { top: '#2a2350', middle: '#7a3f6e', horizon: '#ff9351', bottom: '#d9704a' },
        sun: { dir: [-.1, .12, 1], color: '#ffb066', light: '#ffc48a', intensity: 1.9, size: 3.2 },
        hemi: { sky: '#b07ab0', ground: '#4a2a36', intensity: .62 },
        fog: { color: '#d9785a', density: .0026 },
        stars: .25,
        water: null,
        mountains: { rings: [
            { radius: 1650, height: 240, color: '#5a3a5f', color2: '#7a4a62', count: 44 },
            { radius: 1200, height: 140, color: '#3f2b46', color2: '#56344c', count: 60 }
        ] },
        clouds: { count: 12, color: '#ffb38a', shadow: '#a85a6a', height: 260 },
        exposure: 1.0, contrast: 1.22
    },
    arena: {
        seed: 15,
        sky: { top: '#2a6fd0', middle: '#62a7ea', horizon: '#cfe9f7', bottom: '#9cc6de' },
        sun: { dir: [.4, .7, -.5], color: '#fff6d8', light: '#fff4e0', intensity: 1.7, size: 1.2 },
        hemi: { sky: '#cfe6ff', ground: '#4e6b3e', intensity: .8 },
        fog: { color: '#b8dcef', density: .0019 },
        water: { shore: 'lake', deep: '#082953', shallow: '#148fa6', foam: '#dff7ff', sky: '#5fa4d8', level: 0, amplitude: .5 },
        mountains: { rings: [
            { radius: 1700, height: 380, color: '#7f9cc6', color2: '#9fb9dc', count: 40, snow: '#f2f7ff' },
            { radius: 1150, height: 210, color: '#4f7a5a', color2: '#6c9970', count: 58 }
        ] },
        clouds: { count: 18, towers: true, color: '#ffffff', shadow: '#d4e3f5', height: 210 },
        exposure: 1.08, contrast: 1.14
    }
};
