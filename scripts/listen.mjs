// Renders the music, the voices and the effects of VectorWings with the real player into artifacts/listen/*.wav and prints a table: length, loudness, peak and how much of
// the sound lies below 120 Hz and above 5 kHz. For listening, and to see at once when a piece is louder than its neighbours.
//   node scripts/listen.mjs [song …]      needs `npm install --prefix artifacts --no-save playwright-core` and Playwright's own headless shell
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const home = [process.env.PLAYWRIGHT_HOME, join(root, 'artifacts')].find(path => path && existsSync(join(path, 'node_modules/playwright-core')));
if (!home) throw new Error('playwright-core is missing: npm install --prefix artifacts --no-save playwright-core');
const { chromium } = createRequire(join(home, 'x.js'))('playwright-core');

function shell() {
    if (process.platform !== 'win32') return {};
    const cache = join(process.env.LOCALAPPDATA, 'ms-playwright');
    const newest = readdirSync(cache).filter(d => d.startsWith('chromium_headless_shell-')).sort((a, b) => b.split('-')[1] - a.split('-')[1])[0];
    return { executablePath: join(cache, newest, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe') };
}

const { outputFiles } = await build({
    stdin: { resolveDir: root, contents: `
        import { Audio } from './src/client/audio.js';
        import { songOf, samplesOf } from './src/client/audio/player.js';
        import { SONGS, FILMS } from './src/client/audio/songs.js';
        import { EFFECTS } from './src/client/audio/effects.js';
        const RATE = 32000;
        function setup(seconds) {
            const audio = new Audio();
            audio.connect(new OfflineAudioContext(2, Math.round(seconds * RATE), RATE));
            audio.volume = .7; audio.musicVolume = .55; audio.voiceVolume = .8; audio.muted = false;
            audio.updateVolume();
            return audio;
        }
        // the player looks 200 ms ahead; here it plays the whole piece into the future at once
        function run(audio, name, from, to, mood = {}) {
            const { player } = audio;
            for (const key of samplesOf(songOf(name))) player.sample(key);
            player.play(name);
            clearInterval(player.timer);
            player.mood(mood);
            player.deck.next = from + .05;
            player.schedule(to);
            return player.deck;
        }
        const pcm = async audio => { const b = await audio.context.startRendering(); return [b.getChannelData(0), b.getChannelData(1)]; };
        window.names = { songs: Object.keys(SONGS), films: Object.keys(FILMS), effects: Object.keys(EFFECTS) };
        window.song = async (name, seconds, mood) => { const audio = setup(seconds); run(audio, name, 0, seconds - 1.5, mood); return measure(await pcm(audio)); };
        window.length = name => { const s = songOf(name); return s.length * 15 / s.tempo; };
        window.lines = async (lines, music) => {
            const audio = setup(lines.length * 3.4 + 1);
            if (music) run(audio, music, 0, lines.length * 3.4);
            Object.defineProperty(audio.context, 'state', { value: 'running' });
            const hush = audio.hush; audio.hush = () => {};
            lines.forEach(([who, text, mood], i) => audio.speak(who, text, { mood, delay: .4 + i * 3.4 }));
            return measure(await pcm(audio));
        };
        window.sounds = async () => {
            const names = Object.keys(EFFECTS), audio = setup(names.length * 1.1 + 2);
            for (const [i, name] of names.entries()) {
                const source = audio.context.createBufferSource();
                audio.play(name);
                source.buffer = audio.buffers.get(name);
                source.connect(audio.sfx);
                source.start(.3 + i * 1.1);
            }
            return measure(await pcm(audio));
        };
        function measure([left, right]) {
            // loudness of the loud parts (blocks of 400 ms, the quiet ones left out), like a broadcaster measures it but without the ear curve
            const block = Math.round(RATE * .4), blocks = [];
            let peak = 0, low = 0, high = 0, all = 0, a = 0, b = 0, d = 0;
            for (let i = 0, sum = 0; i < left.length; i++) {
                const v = (left[i] + right[i]) / 2;
                peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
                sum += (left[i] ** 2 + right[i] ** 2) / 2;
                a += (v - a) * .0233; d += (a - d) * .0233; b += (v - b) * .625;
                low += d * d; high += (v - b) ** 2; all += v * v;
                if (i % block === block - 1) { blocks.push(sum / block); sum = 0; }
            }
            const loud = blocks.filter(x => x > 1e-6), mean = loud.reduce((x, y) => x + y, 0) / loud.length, gated = loud.filter(x => x > mean * .1);
            const bytes = new Int16Array(left.length * 2);
            for (let i = 0; i < left.length; i++) { bytes[i * 2] = Math.max(-1, Math.min(1, left[i])) * 32767; bytes[i * 2 + 1] = Math.max(-1, Math.min(1, right[i])) * 32767; }
            const view = new Uint8Array(bytes.buffer), parts = [];
            for (let i = 0; i < view.length; i += 32768) parts.push(String.fromCharCode(...view.subarray(i, i + 32768)));
            return { level: 10 * Math.log10(gated.reduce((x, y) => x + y, 0) / gated.length), peak, low: low / all, high: high / all, seconds: left.length / RATE, data: btoa(parts.join('')) };
        }
    ` }, bundle: true, write: false, format: 'iife', logLevel: 'error'
});

const out = join(root, 'artifacts', 'listen');
mkdirSync(out, { recursive: true });
function save(name, { data, level, peak, low, high, seconds }) {
    const pcm = Buffer.from(data, 'base64'), head = Buffer.alloc(44);
    head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
    head.writeUInt32LE(32000, 24); head.writeUInt32LE(128000, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40);
    writeFileSync(join(out, name + '.wav'), Buffer.concat([head, pcm]));
    console.log(name.padEnd(22), (seconds.toFixed(0) + ' s').padStart(6), (level.toFixed(1) + ' dB').padStart(9), ('peak ' + peak.toFixed(2)).padStart(10), `low ${(low * 100).toFixed(0)} %`.padStart(9), `high ${(high * 100).toFixed(1)} %`.padStart(11));
}

const browser = await chromium.launch({ ...shell(), headless: true });
async function open() {
    const page = await browser.newPage();
    page.on('pageerror', error => console.error(error.message));
    await page.route('http://listen.test/', route => route.fulfill({ contentType: 'text/html', body: '<p>' }));
    await page.goto('http://listen.test/');
    await page.addScriptTag({ content: outputFiles[0].text });
    return page;
}
const pages = await Promise.all([open(), open(), open()]), [page] = pages;
const names = await page.evaluate(() => window.names), only = process.argv.slice(2);
const waiting = [...names.songs, ...names.films].filter(name => !only.length || only.includes(name));
await Promise.all(pages.map(async page => {
    for (let name = waiting.shift(); name; name = waiting.shift()) {
        const seconds = Math.min(80, await page.evaluate(n => window.length(n), name) + 2);
        save((names.songs.includes(name) ? 'musik-' : 'film-') + name, await page.evaluate(([n, s]) => window.song(n, s), [name, seconds]));
    }
}));
if (!only.length) {
    for (const name of ['river', 'machine']) save(`musik-${name}-gefahr`, await page.evaluate(n => window.song(n, 22, { heat: 1, danger: 1, pull: 1.07 }), name));
    save('stimmen', await page.evaluate(() => window.lines([
        ['mira', 'Waffen frei!', 'glad'], ['brakk', 'Geschütze am Ufer! Ich nehm links, ihr rechts.', 'alarm'], ['pip', 'Hilfe! Da ist einer hinter mir!', 'hurt'], ['sola', 'Danke, Nova. Das war knapp.', 'glad'],
        ['mira', 'Nova, deine Schilde sind fast leer!', 'alarm'], ['brakk', 'Der Berg war zuerst da.', 'calm'], ['pip', 'Eins, zwei, drei, vier... alle!', 'glad'], ['sola', 'Er fällt auseinander. Nicht nachlassen!', 'alarm'],
        ['rico', 'Rico ist dabei.', 'calm'], ['penny', 'Ich sehe euch!', 'glad'], ['bo', 'Immer mit der Ruhe.', 'calm'], ['nima', 'Der Wind dreht sich.', 'calm']])));
    save('stimmen-im-flug', await page.evaluate(() => window.lines([['pip', 'Bomber-Staffel kommt direkt von vorn!', 'alarm'], ['brakk', 'Frachter mit Waffenkapsel. Holt sie euch!', 'alarm'], ['sola', 'Ich kann ihn nicht abschütteln!', 'hurt'], ['mira', 'Schöne Serie. Weiter so!', 'glad']], 'desert')));
    save('effekte', await page.evaluate(() => window.sounds()));
}
await browser.close();
