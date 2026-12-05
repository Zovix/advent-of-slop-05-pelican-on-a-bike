// The street: houses, and the things between them — lamps, pines, mailboxes, snowmen, fences and one car that has
// not been moved since the blizzard. Houses are generated as the camera comes near and pruned as it passes, so a
// long street costs only what is on screen.

import { chance, circle, clamp, ellipse, group, line, path, pick, polygon, rect, rng, set, text } from './draw';
import { HOUSE_BASE, HOUSE_GAP, KERB_Y, LAND_Y } from './layout';

/** A house on the street. `doorX` is where a present should land: the step in front of the door. */
export type House = {
  x: number;
  width: number;
  doorX: number;
  /** This house is on the list: its roof is strung with lights and there are parcels by the door. */
  wants: boolean;
  delivered: boolean;
  node: SVGGElement;
  glow: SVGGElement;
  bulbs: SVGCircleElement[];
  parcels: SVGGElement | null;
  panes: SVGRectElement[];
  porchGlow: SVGCircleElement | null;
};

const walls = ['#e8dcc8', '#c9705f', '#93ab94', '#8296b2', '#d8b98b', '#b98fa8'];
const roofs = ['#4a3f4e', '#3f4a55', '#5c3c3c', '#3d4a42'];
const trims = '#f4f0e6';
const snow = '#f2f7fc';
const glassDay = '#b9d3e6';
const glassLit = '#ffd79a';

type Style = {
  width: number;
  height: number;
  rise: number;
  wall: string;
  roof: string;
  floors: number;
  columns: number;
  doorAt: number;
  chimney: boolean;
  awning: boolean;
  bay: boolean;
  number: number;
};

function style(source: () => number, index: number): Style {
  const width = 175 + Math.round(source() * 65);
  return {
    width,
    height: 160 + Math.round(source() * 80),
    rise: 62 + Math.round(source() * 34),
    wall: pick(source, walls),
    roof: pick(source, roofs),
    floors: source() < 0.42 ? 2 : 1,
    columns: width > 210 ? 3 : source() < 0.55 ? 2 : 1,
    doorAt: (source() - 0.5) * (width * 0.34),
    chimney: chance(source, 0.75),
    awning: chance(source, 0.3),
    bay: chance(source, 0.35),
    number: 4 + index,
  };
}

/** Clapboard: one path of horizontal lines rather than fifty elements. */
function siding(width: number, height: number): SVGElement {
  let d = '';
  for (let y = -height + 14; y < -6; y += 15) d += `M${-width / 2} ${y} H${width / 2} `;
  return path(d, { stroke: 'rgba(40,32,28,0.10)', 'stroke-width': 1.6, fill: 'none' });
}

function windowPane(width: number, height: number, lit: boolean, wreath: boolean): { node: SVGElement; pane: SVGRectElement } {
  const node = group();
  const frame = rect(-width / 2 - 4, -height / 2 - 4, width + 8, height + 8, { fill: trims, rx: 2 });
  const pane = rect(-width / 2, -height / 2, width, height, { fill: lit ? glassLit : glassDay, rx: 1 });
  const mullion = path(`M0 ${-height / 2} V${height / 2} M${-width / 2} 0 H${width / 2}`, {
    stroke: trims,
    'stroke-width': 3,
  });
  const sill = rect(-width / 2 - 7, height / 2 + 3, width + 14, 6, { fill: trims, rx: 2 });
  const sillSnow = rect(-width / 2 - 6, height / 2 + 1, width + 12, 3.5, { fill: snow, rx: 2 });
  node.append(frame, pane, mullion, sill, sillSnow);
  if (wreath) {
    const r = Math.min(width, height) * 0.26;
    node.append(
      circle(0, 2, r, { fill: 'none', stroke: '#2f6b45', 'stroke-width': 4.5 }),
      circle(-r * 0.4, -r * 0.2, 2, { fill: '#c2323f' }),
      circle(r * 0.35, r * 0.3, 2, { fill: '#c2323f' }),
      circle(0, -r * 0.7, 2.6, { fill: '#c2323f' }),
    );
  }
  return { node, pane };
}

/** A string of coloured bulbs along the eaves: the sign that a house is waiting for a present. */
function garland(width: number, y: number, source: () => number): { node: SVGGElement; bulbs: SVGCircleElement[] } {
  const node = group();
  const bulbs: SVGCircleElement[] = [];
  const colors = ['#ff5d5d', '#ffd166', '#7ee081', '#79c6ff', '#ff9ad5'];
  const span = width + 26;
  const count = Math.max(6, Math.round(span / 30));
  // The wire sags between the ends.
  let d = `M${-span / 2} ${y}`;
  for (let i = 0; i < count; i++) {
    const t0 = i / count;
    const t1 = (i + 1) / count;
    const x0 = -span / 2 + span * t0;
    const x1 = -span / 2 + span * t1;
    const sag = (t: number) => y + Math.sin(t * Math.PI) * 13;
    d += ` Q ${(x0 + x1) / 2} ${sag((t0 + t1) / 2) + 5} ${x1} ${sag(t1)}`;
  }
  node.append(path(d, { fill: 'none', stroke: '#2c4436', 'stroke-width': 2.4 }));
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const bulb = circle(-span / 2 + span * t, y + Math.sin(t * Math.PI) * 13 + 5, 4.2, {
      fill: colors[i % colors.length],
      class: 'bulb',
      style: `animation-delay:${(-source() * 1.8).toFixed(2)}s`,
    });
    bulbs.push(bulb);
    node.append(bulb);
  }
  return { node, bulbs };
}

/** Presents left on the step, until they are delivered. */
function parcels(): SVGGElement {
  const node = group();
  const boxes: [number, number, number, number, string, string][] = [
    [-16, -16, 30, 16, '#b8232f', '#e2ab2f'],
    [-10, -30, 22, 14, '#2f6b45', '#f6ecd6'],
    [6, -26, 18, 26, '#7a5cc4', '#ffd166'],
  ];
  for (const [x, y, w, h, fill, ribbon] of boxes) {
    const box = group({ transform: `translate(${x} ${y})` });
    box.append(
      rect(0, 0, w, h, { fill, rx: 2, stroke: 'rgba(0,0,0,0.25)', 'stroke-width': 1 }),
      rect(w / 2 - 1.6, 0, 3.2, h, { fill: ribbon }),
      rect(0, h / 2 - 1.6, w, 3.2, { fill: ribbon }),
      path(`M${w / 2} 0 q -7 -8 -3 -9 q 4 -1 3 9 q 1 -10 5 -9 q 4 1 -3 9`, { fill: ribbon }),
    );
    node.append(box);
  }
  return node;
}

/** One house, drawn around a local origin at the middle of its footings. */
function buildHouse(spec: Style, wants: boolean, source: () => number): {
  node: SVGGElement;
  glow: SVGGElement;
  bulbs: SVGCircleElement[];
  parcels: SVGGElement | null;
  panes: SVGRectElement[];
  porchGlow: SVGCircleElement | null;
} {
  const node = group();
  const glow = group();
  const panes: SVGRectElement[] = [];
  const { width, height, rise } = spec;
  const half = width / 2;

  // Drift against the footings.
  node.append(ellipse(0, 2, half * 0.9, 9, { fill: snow, opacity: 0.85 }));

  // Walls.
  node.append(rect(-half, -height, width, height, { fill: spec.wall }));
  node.append(siding(width, height));
  node.append(
    rect(-half, -height, 7, height, { fill: trims, opacity: 0.9 }),
    rect(half - 7, -height, 7, height, { fill: trims, opacity: 0.9 }),
  );

  // Roof, with snow lying along both slopes.
  const eave = 16;
  const roofTop = -height - rise;
  node.append(
    polygon(
      [
        [-half - eave, -height],
        [0, roofTop],
        [half + eave, -height],
      ],
      { fill: spec.roof },
    ),
  );
  for (const dir of [-1, 1]) {
    node.append(
      line(dir * (half + eave - 3), -height - 2, dir * 4, roofTop + 5, {
        stroke: snow,
        'stroke-width': 9,
        'stroke-linecap': 'round',
        opacity: 0.95,
      }),
    );
  }
  node.append(ellipse(0, roofTop + 3, 15, 6, { fill: snow }));

  // Ridge of icicles.
  for (let i = 0; i < 7; i++) {
    const x = -half + 12 + (i * (width - 24)) / 6;
    const depth = 6 + ((i * 37) % 9);
    node.append(polygon([[x - 2.5, -height + 1], [x + 2.5, -height + 1], [x, -height + depth]], { fill: '#dff0fb', opacity: 0.9 }));
  }

  // Chimney and smoke.
  if (spec.chimney) {
    const cx = half * 0.45;
    const cy = roofTop + rise * 0.42;
    node.append(
      rect(cx - 12, cy - 34, 24, 40, { fill: '#7a4b42' }),
      rect(cx - 15, cy - 38, 30, 7, { fill: '#6a4038', rx: 2 }),
      rect(cx - 16, cy - 42, 32, 5, { fill: snow, rx: 2 }),
    );
    for (let i = 0; i < 3; i++) {
      node.append(
        circle(cx, cy - 48, 7 + i * 3, {
          fill: '#e9eef5',
          opacity: 0.5,
          class: 'smoke',
          style: `animation-delay:${(i * 1.6).toFixed(1)}s`,
        }),
      );
    }
  }

  // Windows.
  const floorY = (floor: number) => -height + 34 + floor * (height / spec.floors);
  const columnX = (column: number) => {
    const spread = width / spec.columns;
    return -half + spread * (column + 0.5);
  };
  for (let floor = 0; floor < spec.floors; floor++) {
    for (let column = 0; column < spec.columns; column++) {
      const x = columnX(column);
      // Keep the door clear on the ground floor.
      if (floor === spec.floors - 1 && Math.abs(x - spec.doorAt) < 52) continue;
      const { node: pane, pane: glass } = windowPane(34, 42, false, chance(source, 0.25));
      set(pane, { transform: `translate(${x} ${floorY(floor) - 21})` });
      node.append(pane);
      panes.push(glass);
      glow.append(circle(x, floorY(floor) - 21, 40, { fill: 'url(#glow-warm)', opacity: 0, 'data-pane': '' }));
    }
  }

  // Bay window, where the house has one.
  if (spec.bay) {
    const bx = -half + 30;
    const by = -height + 52;
    node.append(
      polygon(
        [
          [bx - 26, by + 30],
          [bx - 20, by],
          [bx + 20, by],
          [bx + 26, by + 30],
        ],
        { fill: spec.wall },
      ),
      polygon(
        [
          [bx - 22, by],
          [bx, by - 12],
          [bx + 22, by],
        ],
        { fill: spec.roof },
      ),
      line(bx - 24, by + 2, bx + 24, by + 2, { stroke: snow, 'stroke-width': 5, 'stroke-linecap': 'round' }),
    );
  }

  // Door, its light, and the step down to the walk.
  const doorTop = -74;
  node.append(
    path(`M${spec.doorAt - 21} 0 V${doorTop + 12} Q ${spec.doorAt} ${doorTop - 8} ${spec.doorAt + 21} ${doorTop + 12} V0 Z`, {
      fill: '#5c3a2e',
    }),
    rect(spec.doorAt - 15, doorTop + 16, 30, 24, { fill: 'none', stroke: 'rgba(0,0,0,0.25)', 'stroke-width': 2, rx: 2 }),
    circle(spec.doorAt + 14, -36, 2.8, { fill: '#e2ab2f' }),
    rect(spec.doorAt - 27, doorTop - 6, 54, 8, { fill: trims, rx: 2 }),
    // the step and the path to the kerb
    rect(spec.doorAt - 26, -2, 52, 8, { fill: '#d7dee6', rx: 2 }),
    rect(spec.doorAt - 30, 6, 60, 7, { fill: '#c9d3dd', rx: 2 }),
    polygon(
      [
        [spec.doorAt - 22, 12],
        [spec.doorAt + 22, 12],
        [spec.doorAt + 30, KERB_Y - HOUSE_BASE - 4],
        [spec.doorAt - 30, KERB_Y - HOUSE_BASE - 4],
      ],
      { fill: '#e6edf4' },
    ),
  );

  // A porch light over the door, glowing at night.
  const lampY = doorTop - 18;
  node.append(
    rect(spec.doorAt - 5, lampY - 8, 10, 8, { fill: '#3a3a3a' }),
    path(`M${spec.doorAt - 9} ${lampY} q 9 -12 18 0 Z`, { fill: '#4a4a4a' }),
  );
  const porchGlow = circle(spec.doorAt, lampY + 4, 30, { fill: 'url(#glow-warm)', opacity: 0 });
  glow.append(porchGlow);

  // Wreath on the door of a house that is waiting.
  if (wants) {
    node.append(
      circle(spec.doorAt, -52, 13, { fill: 'none', stroke: '#2f6b45', 'stroke-width': 6 }),
      circle(spec.doorAt - 5, -56, 2.6, { fill: '#c2323f' }),
      circle(spec.doorAt + 6, -49, 2.6, { fill: '#c2323f' }),
      rect(spec.doorAt - 2.5, -40, 5, 7, { fill: '#c2323f', rx: 1 }),
    );
  }

  // Awning over the door.
  if (spec.awning) {
    node.append(
      polygon(
        [
          [spec.doorAt - 40, doorTop - 12],
          [spec.doorAt + 40, doorTop - 12],
          [spec.doorAt + 32, doorTop - 30],
          [spec.doorAt - 32, doorTop - 30],
        ],
        { fill: pick(source, ['#a8443f', '#3f5f8a', '#3f6b52']) },
      ),
      line(spec.doorAt - 40, doorTop - 12, spec.doorAt + 40, doorTop - 12, { stroke: snow, 'stroke-width': 5, 'stroke-linecap': 'round' }),
    );
  }

  // House number.
  node.append(
    text(spec.doorAt + 30, -46, String(spec.number), {
      fill: trims,
      'font-size': 13,
      'font-weight': 700,
      'text-anchor': 'middle',
      opacity: 0.85,
    }),
  );

  // Lights along the eaves and parcels on the step, for the houses on the list.
  const bulbs: SVGCircleElement[] = [];
  let giftBoxes: SVGGElement | null = null;
  if (wants) {
    const { node: wire, bulbs: strung } = garland(width, -height + 6, source);
    node.append(wire);
    bulbs.push(...strung);
    giftBoxes = parcels();
    set(giftBoxes, { transform: `translate(${spec.doorAt + 40} 12)` });
    node.append(giftBoxes);
  }

  return { node, glow, bulbs, parcels: giftBoxes, panes, porchGlow };
}

/** A lamp post, a pine, a mailbox, a snowman, a fence or a buried car, between two houses. */
function prop(source: () => number, kind: number): SVGElement {
  const node = group();
  if (kind === 0) {
    // Lamp post on the walk.
    node.append(
      rect(-4, -128, 8, 128, { fill: '#2f3a3f' }),
      rect(-11, -6, 22, 8, { fill: '#28323a', rx: 2 }),
      path('M-14 -128 q 14 -20 28 0 Z', { fill: '#2f3a3f' }),
      circle(0, -132, 9, { fill: '#ffe6ae' }),
      circle(0, -132, 26, { fill: 'url(#glow-warm)', opacity: 0.55, class: 'lampglow' }),
    );
  } else if (kind === 1) {
    // Pine, three tiers and snow on each.
    node.append(
      rect(-5, -26, 10, 26, { fill: '#5a4030' }),
      polygon([[-34, -26], [34, -26], [0, -86]], { fill: '#2f5340' }),
      polygon([[-28, -62], [28, -62], [0, -116]], { fill: '#365c47' }),
      polygon([[-21, -94], [21, -94], [0, -142]], { fill: '#3d6650' }),
      line(-30, -28, 30, -28, { stroke: snow, 'stroke-width': 6, 'stroke-linecap': 'round' }),
      line(-24, -64, 24, -64, { stroke: snow, 'stroke-width': 6, 'stroke-linecap': 'round' }),
      line(-18, -96, 18, -96, { stroke: snow, 'stroke-width': 5, 'stroke-linecap': 'round' }),
    );
  } else if (kind === 2) {
    // Mailbox.
    node.append(
      rect(-3, -46, 6, 46, { fill: '#4a4038' }),
      rect(-14, -62, 28, 18, { fill: '#3f5f8a', rx: 4 }),
      rect(-16, -66, 32, 6, { fill: snow, rx: 3 }),
      line(14, -56, 22, -56, { stroke: '#c2323f', 'stroke-width': 3 }),
    );
  } else if (kind === 3) {
    // Snowman with a bucket hat.
    node.append(
      circle(0, -18, 19, { fill: '#f4f8fc' }),
      circle(0, -46, 14, { fill: '#f8fbfe' }),
      circle(0, -66, 10, { fill: '#fbfdff' }),
      circle(-4, -68, 1.8, { fill: '#2b2b2b' }),
      circle(4, -68, 1.8, { fill: '#2b2b2b' }),
      polygon([[0, -64], [16, -62], [0, -60]], { fill: '#e07a2f' }),
      circle(0, -46, 2, { fill: '#2b2b2b' }),
      circle(0, -40, 2, { fill: '#2b2b2b' }),
      path('M-12 -54 q 12 8 24 0', { stroke: '#b8232f', 'stroke-width': 5, fill: 'none', 'stroke-linecap': 'round' }),
      path('M-9 -74 h 18 l -3 -8 h -12 Z', { fill: '#3a3a3a' }),
      line(-14, -50, -34, -66, { stroke: '#6a5140', 'stroke-width': 3, 'stroke-linecap': 'round' }),
      line(14, -50, 34, -62, { stroke: '#6a5140', 'stroke-width': 3, 'stroke-linecap': 'round' }),
    );
  } else if (kind === 4) {
    // Picket fence along the front walk.
    for (let i = 0; i < 7; i++) {
      const x = -66 + i * 22;
      node.append(
        polygon([[x - 6, 0], [x + 6, 0], [x + 6, -34], [x, -42], [x - 6, -34]], { fill: trims, opacity: 0.92 }),
      );
    }
    node.append(
      rect(-72, -30, 154, 5, { fill: trims, opacity: 0.9 }),
      rect(-72, -14, 154, 5, { fill: trims, opacity: 0.9 }),
      rect(-72, -34, 154, 4, { fill: snow, rx: 2 }),
    );
  } else {
    // A car that has not moved since the blizzard: body, cabin, glass, wheels, and snow on every horizontal surface.
    node.append(
      ellipse(0, -2, 84, 9, { fill: '#e6edf4' }),
      // body
      path('M-78 -14 q 2 -22 20 -26 l 14 -6 q 8 -18 34 -18 q 26 0 34 18 l 16 6 q 18 4 20 26 Z', {
        fill: '#3f5f8a',
        stroke: 'rgba(0,0,0,0.3)',
        'stroke-width': 1.5,
      }),
      // cabin glass
      path('M-24 -44 q 6 -12 24 -12 q 18 0 24 12 Z', { fill: '#a9c8de' }),
      line(0, -56, 0, -44, { stroke: '#3f5f8a', 'stroke-width': 3 }),
      // wheels and hubs
      circle(-46, -12, 13, { fill: '#22262c' }),
      circle(48, -12, 13, { fill: '#22262c' }),
      circle(-46, -12, 5, { fill: '#8b96a3' }),
      circle(48, -12, 5, { fill: '#8b96a3' }),
      // a light, and the snow lying on the bonnet, the roof and the glass
      circle(76, -26, 5, { fill: '#ffe6ae' }),
      path('M-80 -16 q 30 -8 60 -6 q 30 2 60 -2 l 2 8 q -60 6 -122 0 Z', { fill: snow, opacity: 0.85 }),
      path('M-30 -50 q 30 -12 60 0 q -30 -6 -60 0 Z', { fill: snow }),
      path('M-78 -40 q 16 -6 30 -4 l -2 8 q -14 -2 -28 2 Z', { fill: snow }),
    );
  }
  return node;
}

/** The houses and their furniture, in world coordinates. */
export class Town {
  readonly layer: SVGGElement;
  readonly glows: SVGGElement;
  readonly fx: SVGGElement;
  houses: House[] = [];

  private source: () => number;
  private frontier = 0;
  private generated = 0;
  private lastGlow = -1;

  constructor(layer: SVGGElement, glows: SVGGElement, fx: SVGGElement, seed: number) {
    this.layer = layer;
    this.glows = glows;
    this.fx = fx;
    this.source = rng(seed);
  }

  /** Clears the street and starts a fresh row of houses at `fromX`. */
  reset(seed: number, fromX: number): void {
    for (const house of this.houses) {
      house.node.remove();
      house.glow.remove();
    }
    this.houses = [];
    this.fx.textContent = '';
    this.generated = 0;
    this.lastGlow = -1;
    this.source = rng(seed);
    this.frontier = fromX;
    this.sync(fromX);
  }

  /** Generates houses up to the camera and drops the ones well behind it. */
  sync(camX: number): void {
    const ahead = camX + 2200;
    while (this.frontier < ahead) {
      const source = this.source;
      const index = this.generated++;
      const spec = style(source, index);
      const x = this.frontier + spec.width / 2;
      const wants = index === 0 || (index % 3 !== 2 && chance(source, 0.72));
      const built = buildHouse(spec, wants, source);
      const house: House = {
        x,
        width: spec.width,
        doorX: x + spec.doorAt,
        wants,
        delivered: false,
        node: built.node,
        glow: built.glow,
        bulbs: built.bulbs,
        parcels: built.parcels,
        panes: built.panes,
        porchGlow: built.porchGlow,
      };
      set(built.node, { transform: `translate(${x} ${HOUSE_BASE})` });
      set(built.glow, { transform: `translate(${x} ${HOUSE_BASE})` });
      this.layer.append(built.node);
      this.glows.append(built.glow);
      this.houses.push(house);

      // Something between this house and the next.
      const kind = Math.floor(source() * 6);
      const item = prop(source, kind === 5 && chance(source, 0.5) ? 5 : kind);
      const px = x + HOUSE_GAP / 2;
      const onRoad = kind === 5;
      set(item, { transform: `translate(${px} ${onRoad ? KERB_Y + 54 : HOUSE_BASE + 44})` });
      this.layer.append(item);

      this.frontier += HOUSE_GAP;
    }

    // Drop what is far behind.
    while (this.houses.length > 0) {
      const first = this.houses[0];
      if (first === undefined || first.x > camX - 900) break;
      first.node.remove();
      first.glow.remove();
      this.houses.shift();
    }
  }

  /** Lights the windows and lamps as the light fails. Called when the level changes enough to matter. */
  setLight(glow: number): void {
    const level = Math.round(clamp(glow, 0, 1) * 20) / 20;
    if (level === this.lastGlow) return;
    this.lastGlow = level;
    const lit = level > 0.35;
    for (const house of this.houses) {
      for (const pane of house.panes) pane.setAttribute('fill', lit ? glassLit : glassDay);
      for (const halo of house.glow.querySelectorAll('[data-pane]')) halo.setAttribute('opacity', String(lit ? level * 0.85 : 0));
      house.porchGlow?.setAttribute('opacity', String(lit ? 0.45 + level * 0.55 : 0));
    }
    for (const lamp of this.layer.querySelectorAll('.lampglow')) {
      lamp.setAttribute('opacity', String(0.15 + level * 0.75));
    }
  }

  /** What happens to a house when its present arrives. */
  deliver(house: House): void {
    house.delivered = true;
    house.parcels?.remove();
    house.parcels = null;
    for (const bulb of house.bulbs) {
      bulb.setAttribute('fill', '#7ee081');
      bulb.classList.remove('bulb');
    }
    this.burst(house.doorX, LAND_Y - 20, '#ffd166');
  }

  /** A spray of sparks, for a present that lands where it should. */
  burst(x: number, y: number, color: string): void {
    const sparks = group({ transform: `translate(${x} ${y})` });
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      const reach = 26 + (i % 3) * 14;
      sparks.append(
        line(Math.cos(angle) * 8, Math.sin(angle) * 8, Math.cos(angle) * reach, Math.sin(angle) * reach, {
          stroke: i % 2 ? color : '#fff3c4',
          'stroke-width': 3,
          'stroke-linecap': 'round',
        }),
      );
    }
    this.fx.append(sparks);
    const born = performance.now();
    const fade = (): void => {
      const age = (performance.now() - born) / 520;
      if (age >= 1) {
        sparks.remove();
        return;
      }
      sparks.setAttribute('opacity', String(1 - age));
      sparks.setAttribute('transform', `translate(${x} ${y - age * 18}) scale(${1 + age * 0.6})`);
      requestAnimationFrame(fade);
    };
    requestAnimationFrame(fade);
  }

  /** A word that floats up from a landing spot: "Delivered", "In the snow". */
  pop(x: number, y: number, label: string, color: string): void {
    const word = text(x, y, label, { fill: color, class: 'pop', 'text-anchor': 'middle' });
    this.fx.append(word);
    window.setTimeout(() => word.remove(), 1500);
  }
}

