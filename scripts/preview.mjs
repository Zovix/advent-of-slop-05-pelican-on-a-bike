// Renders public/preview.png: a 1200 by 630 picture of the page at its best moment — dusk, snow falling, a present
// in the air on its way to a doorstep.
//
// Usage: node scripts/preview.mjs [url]
import puppeteer from 'puppeteer-core';

const url = process.argv[2] ?? 'http://localhost:5173/?debug&seed=5';

const browser = await puppeteer.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
// The scene is 1280 by 720 and letterboxes itself into the window, so the window is made sixteen by nine, the two
// buttons at the bottom are put away for the picture, and 1200 by 630 is clipped off the top: no bars at the sides,
// and nothing cut in half.
await page.setViewport({ width: 1200, height: 675, deviceScaleFactor: 1 });
await page.goto(url, { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 600));

// Ride, and set the light to the hour when the windows come on.
await page.keyboard.press('Space');
await page.evaluate(() => {
  const g = window.__pelican;
  g.state.skyMode = 'night';
  g.state.timeOfDay = 0.86;
});
await new Promise((r) => setTimeout(r, 1400));

const debug = () => page.evaluate(() => window.__pelican.debug());
const throwWhenReady = async () => {
  for (let i = 0; i < 500; i++) {
    const s = await debug();
    if (s.wouldLand === true) {
      await page.keyboard.press('Space');
      return true;
    }
    await new Promise((r) => setTimeout(r, 20));
  }
  return false;
};

// A few presents on doorsteps first, so the tally and the score mean something.
for (let i = 0; i < 3; i++) {
  if (!(await throwWhenReady())) break;
  await new Promise((r) => setTimeout(r, 900));
}
// Then one more, caught in the air.
await throwWhenReady();
await new Promise((r) => setTimeout(r, 280));

await page.evaluate(() => {
  for (const node of document.querySelectorAll('.controls, .hint')) node.style.display = 'none';
});
await page.screenshot({ path: 'public/preview.png', clip: { x: 0, y: 0, width: 1200, height: 630 } });
console.log('score', (await debug()).score);
console.log('preview written');
await browser.close();