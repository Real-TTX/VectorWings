// Bake small HUD animations from the same articulated 3D pilots used in films.
// Run manually after character changes. Only the resulting WebP sheets ship.
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { AVATARS } from '../src/client/hud.js';

const root = new URL('../', import.meta.url);
const require = createRequire(new URL('artifacts/package.json', root));
const { chromium } = require('playwright-core');
const config = { headless: true };
if (process.platform === 'win32') {
    // Use Playwright's own headless shell, never the desktop browser.
    const cache = join(process.env.LOCALAPPDATA, 'ms-playwright');
    const builds = (await readdir(cache)).filter(d => d.startsWith('chromium_headless_shell-'));
    const latest = builds.sort((a,b) => Number(b.split('-')[1])-Number(a.split('-')[1]))[0];
    config.executablePath = join(cache, latest, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe');
}
const bundle = await build({
    entryPoints: [fileURLToPath(new URL('./render-portraits.js', import.meta.url))],
    bundle: true, write: false, format: 'iife', globalName: 'studio'
});
const list = process.argv.slice(2);
const browser = await chromium.launch(config);
try {
    const page = await browser.newPage();
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    for (const id of list.length ? list : AVATARS) {
        if (!AVATARS.includes(id)) throw Error('Unknown pilot ' + id);
        const data = await page.evaluate(id => studio.render(id), id);
        if (!data.startsWith('data:image/webp;')) throw Error('WebP support required');
        const webp = Buffer.from(data.split(',')[1], 'base64');
        await writeFile(new URL('src/VectorWings.Module/wwwroot/img/crew/' + id + '-hud.webp', root), webp);
        console.log(id, Math.round(webp.length / 1024), 'KiB');
    }
} finally {
    await browser.close();
}
