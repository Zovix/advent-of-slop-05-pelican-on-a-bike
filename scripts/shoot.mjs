// Drives the page in headless Chromium: starts a street, throws presents at the houses on the list, and takes a
// screenshot of each moment. Used to check the page by eye while building it.
//
// Usage: node scripts/shoot.mjs [url] [outdir]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const require = createRequire(import.meta.url);
void require;

const url = process.argv[2] ?? 'http://localhost:5173/?debug&seed=5';
const out = process.argv[3] ?? 'shots';
mkdirSync(out, { recursive: true });

const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 760 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('requestfailed', (r) => errors.push(`request failed: ${r.url()}`));
page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));

await page.goto(url, { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 500));

const state = async () => page.evaluate(() => window.__pelican?.debug() ?? null);
const shot = async (name) => {
  await page.screenshot({ path: `${out}/${name}.png` });
  const s = await state();
  console.log(
    name.padEnd(18),
    s ? `phase=${s.phase} score=${s.score} del=${s.delivered}/${s.quota} gifts=${s.gifts} angle=${Math.round(s.angle)} land=${s.landing} ready=${s.wouldLand} flight=${s.flight}s targets=${JSON.stringify(s.targets)}` : '(no debug)',
  );
};

await shot('01-title');

// Start riding.
await page.keyboard.press('Space');
await new Promise((r) => setTimeout(r, 900));
await shot('02-riding');

// Throw the way a player would: wait until the game says a present thrown now would land on a doorstep that is
// waiting, then throw.
const throwAtTarget = async () => {
  for (let i = 0; i < 400; i++) {
    const s = await state();
    if (s === null) return false;
    if (s.wouldLand === true) {
      await page.keyboard.press('Space');
      return true;
    }
    await new Promise((r) => setTimeout(r, 25));
  }
  return false;
};

for (let i = 0; i < 4; i++) {
  const ok = await throwAtTarget();
  if (!ok) {
    console.log('no target reached the landing mark');
    break;
  }
  await new Promise((r) => setTimeout(r, 500));
  if (i === 0) await shot('03-in-flight');
  await new Promise((r) => setTimeout(r, 400));
}
await shot('04-after-throws');

// Broad daylight, to check the scene in the sun.
await page.evaluate(() => {
  const g = window.__pelican;
  g.state.skyMode = 'day';
  g.state.timeOfDay = 0.45;
});
await new Promise((r) => setTimeout(r, 600));
await shot('05-day');

// Steepen the lob, to see the arc change.
await page.keyboard.down('ArrowUp');
await new Promise((r) => setTimeout(r, 500));
await page.keyboard.up('ArrowUp');
await shot('06-steep-arc');

// Night, then no snow.
await page.evaluate(() => {
  const g = window.__pelican;
  g.state.skyMode = 'night';
  g.state.timeOfDay = 0.92;
});
await new Promise((r) => setTimeout(r, 600));
await shot('07-night');
await page.keyboard.press('w');
await new Promise((r) => setTimeout(r, 400));
await shot('08-night-nosnow');
await page.keyboard.press('w');
await new Promise((r) => setTimeout(r, 300));

// One more present finishes the street.
await page.evaluate(() => {
  window.__pelican.state.quota = window.__pelican.state.delivered + 1;
});
for (let i = 0; i < 60; i++) {
  const s = await state();
  if (s?.phase === 'between') break;
  if (s?.wouldLand === true) await page.keyboard.press('Space');
  await new Promise((r) => setTimeout(r, 60));
}
await new Promise((r) => setTimeout(r, 400));
await shot('09-street-done');

// And the clock running out.
await page.keyboard.press('Space');
await new Promise((r) => setTimeout(r, 700));
await page.evaluate(() => {
  window.__pelican.state.clock = 1.5;
});
await new Promise((r) => setTimeout(r, 2200));
await shot('10-over');

// A couple of window shapes, to check the layout holds.
for (const [width, height, name] of [[1920, 900, '11-wide'], [900, 700, '12-small']]) {
  await page.setViewport({ width, height });
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log('shot', name);
}

console.log('page errors:', errors.length ? errors : 'none');
await browser.close();