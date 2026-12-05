# Pelican on a bike — Day 5, Advent of AI Slop

[Live page](https://zovix.github.io/advent-of-slop-05-pelican-on-a-bike/) · [Day 5 on the calendar](https://advent-of-slop.quesma.com/day/5/)

A pelican in a Santa hat pedals a bicycle down a snowy street and lobs Christmas presents onto the doorsteps of the
neighbours who asked for one. Paperboy for the holidays: set the lob with the arrow keys, then throw while the house
drifts into the mark, because the arc always lands at the same distance and the street is moving. Houses with lights
along the eaves are on the list; land one on the step for points, land several in a row for a streak, and finish the
list before the clock runs out to move on to a longer, faster street. The sky moves from dusk through night to dawn on
its own, and the snow can be turned on or off. Everything is drawn as SVG: no libraries, no images, no server.

## Sources

Nothing is loaded. Every house, lamp, snowman, buried car, the bicycle and the pelican are a handful of paths and
circles built in code; the snow is a few hundred circles moved per frame.

A few things worth writing down:

- **The throw.** A present leaves the wing at a fixed speed and an angle, and gravity does the rest. Because the
  camera follows the bike, the flight looks the same on screen whatever the speed of the street, so the aim arc can be
  drawn once per frame from the wing and it is always right. The house, on the other hand, is fixed in the world and
  slides past on screen — so the skill is throwing early, and the landing mark turns gold while a throw would land on
  a doorstep that is waiting.
- **The legs.** The crank turns, and each foot is placed on the pedal circle; the knee is then found by a two-bone
  solve between hip and foot, always bending forwards. Two lines per leg, and it looks like pedalling.
- **The parallax.** Clouds, hills, road markings and the foreground drifts are each a tile drawn a few times across
  and slid by the camera times a speed. The tile has to leave and rejoin itself at the same height, or every seam
  shows a step in the snow.
- **The light.** One number, the time of day, decides the sky gradient, how dark the wash over the scene is, whether
  the windows and lamps are lit and how strongly the glows show. The glows sit in a layer above the wash in
  `mix-blend-mode: screen`, which is what makes them read as light rather than as pale paint.

- [Day 5 of Advent of AI Slop](https://advent-of-slop.quesma.com/day/5/) for the brief, and the
  [template](https://github.com/QuesmaOrg/advent-of-slop-template) this sits on.
- Tooling used to check the page, not shipped: system Chromium with
  [`puppeteer-core`](https://github.com/puppeteer/puppeteer) (Apache-2.0) in [`scripts/`](scripts) — `shoot.mjs`
  rides a whole street, throwing whenever the game says a throw would land, and screenshots the title screen, daylight,
  night, no snow, a finished street, the end of the run and two window shapes; `preview.mjs` renders the 1200×630
  `preview.png`.

## How it was made

One session of the coding agent **pi**, with **Qwen4-35B-A3B** doing the editing — about 100 assistant turns, roughly
270k tokens of input and output between them, on top of about 8M tokens of cache reads.

The loop was build → drive in headless Chromium → screenshot → look → fix, and it earned its keep: reading the code
would not have caught the landing mark comparing a world position with a screen one (nothing was ever delivered), the
title screen never appearing because the game announced its first phase before the head-up display existed, two
overlays stretching down the whole window because a full-screen class and a corner class fought over `inset`, the
snow banks showing a step at every tile seam, or the pelican's head sitting inside his own body. `?debug` puts the
game state on `window`, which is what lets the driver wait for a throw that would land instead of pressing keys at
random.

## Running it

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build    # typecheck + build to dist/
```

Pushing to `main` publishes to GitHub Pages with the workflow in [`.github/workflows/pages.yml`](.github/workflows/pages.yml).
Details for agents: [AGENTS.md](AGENTS.md).