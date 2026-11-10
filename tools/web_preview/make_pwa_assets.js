/* Renders the PWA icons from the app's own logo (the hexagon mark used in the app header) and two real phone screenshots.
   usage: node tools/web_preview/make_pwa_assets.js      (needs the preview server on :8770 for the screenshots) */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, 'pwa_assets'); fs.mkdirSync(OUT + '/icons', { recursive: true }); fs.mkdirSync(OUT + '/screenshots', { recursive: true });
const LOGO = (s) => `<svg viewBox="0 0 64 64" width="${s}" height="${s}" fill="none" stroke="#22d3ee" stroke-width="3" stroke-linejoin="round"><path d="M32 6l22 13v26L32 58 10 45V19z" style="filter:drop-shadow(0 0 ${s / 40}px #22d3ee)"/><path d="M32 22l11 6.5v13L32 48l-11-6.5v-13z" stroke="#8b5cf6"/></svg>`;
/* any: the mark fills most of the square; maskable: the mark stays inside the 80 % safe circle, the background bleeds to every edge */
const page = (size, frac) => `<html><body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;background:radial-gradient(circle at 50% 42%,#0d2a3c 0%,#071222 55%,#050a14 100%)">${LOGO(Math.round(size * frac))}</body></html>`;
(async () => {
  const b = await chromium.launch();
  for (const [name, size, frac] of [['icon-192', 192, 0.78], ['icon-512', 512, 0.78], ['maskable-192', 192, 0.56], ['maskable-512', 512, 0.56], ['apple-touch-icon', 180, 0.7], ['favicon-48', 48, 0.86]]) {
    const p = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await p.setContent(page(size, frac)); await p.screenshot({ path: `${OUT}/icons/${name}.png`, omitBackground: false }); await p.close();
    console.log('icon', name, size);
  }
  /* real screens of the app at 540×960 css px ×2 = 1080×1920 */
  const ctx = await b.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar' });
  await ctx.addInitScript(() => { window.claude = { use: async () => null }; });
  const p = await ctx.newPage(); await p.goto('http://localhost:8770/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { localStorage.clear(); prog.stage = C.grades[0].id; save(); enterApp(); setTab('home'); }); await p.waitForTimeout(1500);
  await p.screenshot({ path: `${OUT}/screenshots/1-home.png` });
  await p.evaluate(() => go({ v: 'm3d', id: 'system_unit' }));
  for (let i = 0; i < 40; i++) { await p.waitForTimeout(1000); if (await p.evaluate(() => typeof live !== 'undefined' && live && live.viewer && live.viewer.ready)) break; }
  await p.waitForTimeout(2500); await p.screenshot({ path: `${OUT}/screenshots/2-lab.png` });
  await b.close(); console.log('screenshots done');
})();
