// The layers that scroll past at different speeds: clouds, far hills, the road's own markings and the drifts in the
// foreground. Each is a repeating tile drawn a few times across and slid by the camera, which is all a side-scroller
// needs.

import { circle, ellipse, group, path, rect, rng, type Attrs } from './draw';
import { HILLS_Y, KERB_Y, ROAD_BOT, SCENE_H, SCENE_W } from './layout';

/** A repeating band: one tile, drawn often enough to cover the window, slid by the camera times its parallax. */
export class Band {
  private readonly holder: SVGGElement;
  private copies: SVGElement[] = [];

  constructor(
    parent: SVGGElement,
    private readonly tileWidth: number,
    private readonly parallax: number,
    private make: () => SVGElement,
    attrs: Attrs = {},
  ) {
    this.holder = group(attrs);
    parent.append(this.holder);
    this.rebuild();
  }

  /** Replaces the tile and draws it again: how the foreground banks change with the snow. */
  swap(make: () => SVGElement): void {
    this.make = make;
    this.rebuild();
  }

  /** Draws the tile again. */
  private rebuild(): void {
    for (const copy of this.copies) copy.remove();
    this.copies = [];
    // One spare tile on each side, so a seam is never sitting in the middle of the window.
    const count = Math.ceil(SCENE_W / this.tileWidth) + 2;
    for (let i = 0; i < count; i++) {
      const copy = this.make();
      copy.setAttribute('transform', `translate(${i * this.tileWidth} 0)`);
      this.holder.append(copy);
    }
  }

  /** `drift` is movement of the band's own, for clouds. */
  update(camX: number, drift = 0): void {
    const shifted = camX * this.parallax + drift;
    const offset = -(((shifted % this.tileWidth) + this.tileWidth) % this.tileWidth);
    this.holder.setAttribute('transform', `translate(${Math.round(offset)} 0)`);
  }
}

/** Hills, dark pines, well behind the street. */
function hillTile(): SVGElement {
  const source = rng(7);
  const tile = group();
  const width = 900;

  tile.append(
    path(
      `M0 ${HILLS_Y + 40} Q 120 ${HILLS_Y - 46} 250 ${HILLS_Y + 8} T 520 ${HILLS_Y - 2} T 780 ${HILLS_Y + 26} T ${width} ${HILLS_Y + 6} L ${width} ${HILLS_Y + 130} L 0 ${HILLS_Y + 130} Z`,
      { fill: '#c8d8e8' },
    ),
    path(
      `M0 ${HILLS_Y + 62} Q 180 ${HILLS_Y - 8} 360 ${HILLS_Y + 42} T 700 ${HILLS_Y + 32} T ${width} ${HILLS_Y + 54} L ${width} ${HILLS_Y + 130} L 0 ${HILLS_Y + 130} Z`,
      { fill: '#aec4da' },
    ),
  );

  for (let i = 0; i < 26; i++) {
    const x = source() * width;
    const size = 16 + source() * 20;
    const y = HILLS_Y + 50 + source() * 18;
    tile.append(
      path(`M${x} ${y - size} L${x + size * 0.42} ${y} L${x - size * 0.42} ${y} Z`, { fill: '#3d5a55' }),
      path(`M${x} ${y - size * 0.72} L${x + size * 0.34} ${y - size * 0.12} L${x - size * 0.34} ${y - size * 0.12} Z`, {
        fill: '#4a6a63',
      }),
      path(`M${x - size * 0.3} ${y - size * 0.5} L${x + size * 0.3} ${y - size * 0.5}`, {
        stroke: '#e8f1f8',
        'stroke-width': 2.5,
        'stroke-linecap': 'round',
      }),
    );
  }
  return tile;
}

/** Clouds as unions of circles, so they need no path maths. */
function cloudTile(): SVGElement {
  const source = rng(21);
  const tile = group();
  for (let i = 0; i < 5; i++) {
    const x = source() * 1100;
    const y = 60 + source() * 140;
    const scale = 0.7 + source() * 0.8;
    const puff = group({
      transform: `translate(${Math.round(x)} ${Math.round(y)}) scale(${scale.toFixed(2)})`,
      fill: '#ffffff',
      opacity: (0.45 + source() * 0.3).toFixed(2),
    });
    const puffs: [number, number, number][] = [
      [0, 0, 26],
      [26, 6, 20],
      [-26, 8, 18],
      [12, -14, 18],
      [-10, -12, 15],
    ];
    for (const [cx, cy, r] of puffs) puff.append(circle(cx, cy, r));
    tile.append(puff);
  }
  return tile;
}

/** Where the walk starts: the footings of the houses. */
const HOUSE_TOP = 430;

/** The walk, the kerb and the road: flat strips that do not need to move. */
function ground(parent: SVGGElement): void {
  parent.append(
    rect(0, HOUSE_TOP, SCENE_W, KERB_Y - HOUSE_TOP, { fill: '#dfe9f2' }),
    rect(0, HOUSE_TOP, SCENE_W, 5, { fill: '#c3d3e2' }),
    rect(0, KERB_Y - 9, SCENE_W, 9, { fill: '#c9d6e2' }),
    rect(0, KERB_Y - 3, SCENE_W, 3, { fill: '#a9b8c7' }),
    rect(0, KERB_Y, SCENE_W, ROAD_BOT - KERB_Y, { fill: '#4b5563' }),
    rect(0, KERB_Y, SCENE_W, 11, { fill: '#3f4855' }),
    rect(0, ROAD_BOT - 7, SCENE_W, 7, { fill: '#5a6470' }),
  );
}

/** Packed snow and grit on the road, so the surface reads as moving under the wheels. */
function patchTile(): SVGElement {
  const source = rng(99);
  const tile = group();
  for (let i = 0; i < 8; i++) {
    const x = source() * 320;
    const y = KERB_Y + 22 + source() * 145;
    tile.append(
      ellipse(x, y, 22 + source() * 40, 5 + source() * 7, { fill: '#6d7784', opacity: 0.45 }),
      ellipse(x + 34, y + 13, 14 + source() * 20, 4, { fill: '#3f4855', opacity: 0.4 }),
    );
  }
  for (let i = 0; i < 3; i++) {
    const x = source() * 320;
    const y = KERB_Y + 30 + source() * 130;
    tile.append(
      path(`M${x} ${y} q 14 6 26 2 q 12 -4 24 4`, {
        stroke: '#39414d',
        'stroke-width': 2,
        fill: 'none',
        opacity: 0.55,
      }),
    );
  }
  return tile;
}

/** Snow banks. `deep` buries the gutter; `shallow` is a December that has not had a blizzard yet. */
function driftTile(deep: boolean): () => SVGElement {
  return () => {
    const source = rng(5);
    const tile = group();
    const width = 800;
    const height = deep ? 74 : 34;
    const top = SCENE_H - height;
    tile.append(
      // The top edge has to leave and rejoin the tile at the same height, or every seam shows a step.
      path(
        `M0 ${SCENE_H} L0 ${top + 16} Q 90 ${top - 10} 200 ${top + 14} T 420 ${top + 6} T 640 ${top + 16} T ${width} ${top + 16} L${width} ${SCENE_H} Z`,
        { fill: '#eef4fa' },
      ),
      path(
        `M0 ${SCENE_H} L0 ${top + height * 0.6} Q 150 ${top + height * 0.34} 300 ${top + height * 0.52} T 620 ${top + height * 0.44} T ${width} ${top + height * 0.6} L${width} ${SCENE_H} Z`,
        { fill: '#dbe6f1' },
      ),
    );
    for (let i = 0; i < 6; i++) {
      tile.append(ellipse(source() * width, top + 26 + source() * 34, 26 + source() * 30, 6, { fill: '#ffffff', opacity: 0.55 }));
    }
    return tile;
  };
}

/** Everything that is not a house and not the pelican. */
export class Street {
  readonly clouds: Band;
  readonly hills: Band;
  readonly patches: Band;
  readonly dashes: Band;
  readonly drifts: Band;
  private deep = true;

  constructor(
    /** Everything behind the bike: sky bands, the walk, the road. */
    back: SVGGElement,
    /** Everything in front of the bike: the foreground drifts. */
    front: SVGGElement,
  ) {
    this.clouds = new Band(back, 1100, 0.08, cloudTile);
    this.hills = new Band(back, 900, 0.2, hillTile);

    const surface = group();
    back.append(surface);
    ground(surface);

    this.patches = new Band(back, 320, 1, patchTile);
    this.dashes = new Band(
      back,
      220,
      1,
      () => rect(0, (KERB_Y + ROAD_BOT) / 2 - 3, 96, 7, { fill: '#e6d9a8', opacity: 0.45, rx: 3 }),
    );
    this.drifts = new Band(front, 800, 1.35, driftTile(true));
  }

  /** The foreground banks, rebuilt when the snow turns on or off. */
  setSnow(on: boolean): void {
    if (on === this.deep) return;
    this.deep = on;
    this.drifts.swap(driftTile(on));
  }

  update(camX: number, cloudDrift: number): void {
    this.clouds.update(camX, cloudDrift);
    this.hills.update(camX);
    this.patches.update(camX);
    this.dashes.update(camX);
    this.drifts.update(camX);
  }
}