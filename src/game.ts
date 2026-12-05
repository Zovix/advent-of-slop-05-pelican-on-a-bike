// The game: the street scrolling past, the present in flight, the clock, and everything the player can press.
//
// The throw is the whole game, so it is worth spelling out. A present leaves the wing at a fixed speed and an angle
// you choose; gravity does the rest. Because the camera follows the bike, the arc looks the same on screen no matter
// how fast the street is moving, and it always ends at the same screen distance for a given angle. So you set the
// angle to reach the house you want, then throw while that house drifts into the place the arc lands. Leading a
// moving target, which is the whole skill of Paperboy.

import { circle, clamp, el, group, line, path, rect, set } from './draw';
import {
  CLOCK_FIRST,
  CLOCK_STEP,
  GRAVITY,
  LAND_Y,
  QUOTA_FIRST,
  QUOTA_STEP,
  RIDER_X,
  SCENE_H,
  SCENE_W,
  SPEED_FIRST,
  SPEED_STEP,
  THROW_MAX_DEG,
  THROW_MIN_DEG,
  THROW_SPEED,
  WHEEL_Y,
} from './layout';
import { buildPelican, RIG_SCALE, type Pelican } from './pelican';
import { clockText, lightAt, timeName } from './palette';
import { Street } from './street';
import { Town, type House } from './town';
import { Snow } from './weather';

export const STREET_NAMES = [
  'Holly Lane',
  'Mistletoe Row',
  'Snowdrop Avenue',
  'Icicle Street',
  'Carol Crescent',
  'Tinsel Terrace',
  'Frostfair Road',
  'Gingerbread Gate',
  'Yule Walk',
  'Evergreen Way',
];

/** How close to a doorstep counts, in scene units. The street is moving, so a present has to be thrown early: the
 * zone is generous on purpose. */
const ZONE = 80;
const BULLSEYE = 32;

export type Phase = 'title' | 'riding' | 'between' | 'over';

export type Snapshot = {
  phase: Phase;
  street: number;
  streetName: string;
  score: number;
  combo: number;
  multiplier: number;
  delivered: number;
  quota: number;
  clock: number;
  clockMax: number;
  angle: number;
  skyMode: SkyMode;
  snow: boolean;
  timeOfDay: number;
  clockLabel: string;
  skyLabel: string;
  paused: boolean;
  /** Presents delivered since the run began, not just on this street. */
  total: number;
  lastScore: number;
  lastBonus: number;
};

export type SkyMode = 'auto' | 'day' | 'night';

const DAY_SECONDS = 150;

/** A present in the air. */
type Gift = {
  node: SVGGElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
};

export type Hooks = {
  onPhase(phase: Phase, snapshot: Snapshot): void;
};

export class Game {
  readonly svg: SVGSVGElement;

  // layers
  private readonly skyRect: SVGRectElement;
  private readonly skyStops: [SVGStopElement, SVGStopElement];
  private readonly stars: SVGGElement;
  private readonly disc: SVGCircleElement;
  private readonly discHalo: SVGCircleElement;
  private readonly townLayer: SVGGElement;
  private readonly glowLayer: SVGGElement;
  private readonly fxLayer: SVGGElement;
  private readonly playerLayer: SVGGElement;
  private readonly airLayer: SVGGElement;
  private readonly aimLayer: SVGGElement;
  private readonly wash: SVGRectElement;
  private readonly snowLayer: SVGGElement;

  private readonly street: Street;
  private readonly town: Town;
  private readonly snow: Snow;
  private readonly pelican: Pelican;
  private readonly aimArc: SVGPathElement;
  private readonly aimMark: SVGGElement;

  private readonly keys = new Set<string>();
  private gifts: Gift[] = [];
  private throwTimer = 0;
  private time = 0;
  private last = 0;
  private frame = 0;

  state: Snapshot = {
    phase: 'title',
    street: 1,
    streetName: STREET_NAMES[0] as string,
    score: 0,
    combo: 0,
    multiplier: 1,
    delivered: 0,
    quota: QUOTA_FIRST,
    clock: CLOCK_FIRST,
    clockMax: CLOCK_FIRST,
    angle: 52,
    skyMode: 'auto',
    snow: true,
    timeOfDay: 0.78,
    clockLabel: '',
    skyLabel: '',
    paused: false,
    total: 0,
    lastScore: 0,
    lastBonus: 0,
  };

  private camX = 0;
  private speed = SPEED_FIRST;
  private cloudDrift = 0;

  constructor(parent: HTMLElement, private readonly hooks: Hooks, seed = Math.floor(Math.random() * 1e9)) {
    // ---------------------------------------------------------------- layers
    const defs = el('defs');
    const sky = el('linearGradient', { id: 'sky', x1: 0, y1: 0, x2: 0, y2: 1 });
    const top = el('stop', { offset: '0%' });
    const bottom = el('stop', { offset: '100%' });
    sky.append(top, bottom);
    const warm = el('radialGradient', { id: 'glow-warm' });
    warm.append(
      el('stop', { offset: '0%', 'stop-color': '#ffd79a', 'stop-opacity': 0.85 }),
      el('stop', { offset: '55%', 'stop-color': '#ffb45e', 'stop-opacity': 0.28 }),
      el('stop', { offset: '100%', 'stop-color': '#ff9a3c', 'stop-opacity': 0 }),
    );
    const cool = el('radialGradient', { id: 'glow-cool' });
    cool.append(
      el('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': 0.9 }),
      el('stop', { offset: '100%', 'stop-color': '#ffffff', 'stop-opacity': 0 }),
    );
    defs.append(sky, warm, cool);

    this.svg = el('svg', {
      viewBox: `0 0 ${SCENE_W} ${SCENE_H}`,
      preserveAspectRatio: 'xMidYMid meet',
      role: 'img',
      'aria-label': 'A pelican on a bicycle throwing Christmas presents down a snowy street.',
    });
    this.svg.append(defs);

    this.skyRect = rect(0, 0, SCENE_W, SCENE_H, { fill: 'url(#sky)' });
    this.skyStops = [top, bottom];
    this.stars = group();
    for (let i = 0; i < 80; i++) {
      const x = (i * 137.5) % SCENE_W;
      const y = ((i * 79.3) % 300) + 8;
      this.stars.append(circle(x, y, i % 7 === 0 ? 1.8 : 1.1, { fill: '#ffffff', opacity: 0.85 }));
    }
    this.discHalo = circle(0, 0, 90, { fill: 'url(#glow-cool)', opacity: 0.5 });
    this.disc = circle(0, 0, 30, { fill: '#fff6d8' });
    const skyGroup = group({}, this.skyRect, this.stars, this.discHalo, this.disc);

    const back = group();
    const front = group();
    this.street = new Street(back, front);

    this.townLayer = group();
    this.glowLayer = group({ style: 'mix-blend-mode:screen' });
    this.fxLayer = group();
    this.playerLayer = group();
    this.airLayer = group();
    this.aimLayer = group();
    this.snowLayer = group();

    this.wash = rect(0, 0, SCENE_W, SCENE_H, { fill: '#0a1636', opacity: 0 });

    this.svg.append(skyGroup, back, this.townLayer, this.playerLayer, this.airLayer, this.aimLayer, front, this.wash, this.glowLayer, this.snowLayer);
    this.svg.append(this.fxLayer);

    this.town = new Town(this.townLayer, this.glowLayer, this.fxLayer, seed);
    this.pelican = buildPelican();
    this.playerLayer.append(this.pelican.node);

    this.aimArc = path('', {
      fill: 'none',
      stroke: '#fff3c4',
      'stroke-width': 3,
      'stroke-dasharray': '9 9',
      'stroke-linecap': 'round',
      opacity: 0.75,
    });
    this.aimMark = group({}, circle(0, 0, 13, { fill: 'none', stroke: '#fff3c4', 'stroke-width': 3, opacity: 0.8 }), line(-19, 0, -7, 0, { stroke: '#fff3c4', 'stroke-width': 3 }), line(7, 0, 19, 0, { stroke: '#fff3c4', 'stroke-width': 3 }));
    this.aimLayer.append(this.aimArc, this.aimMark);

    this.snow = new Snow(this.snowLayer);

    parent.append(this.svg);
    this.bindInput();
    this.fit();
    this.newStreet(1, seed);
    this.setPhase('title');
  }

  // ----------------------------------------------------------------- streets
  private newStreet(street: number, seed: number): void {
    this.state.street = street;
    this.state.streetName = STREET_NAMES[(street - 1) % STREET_NAMES.length] as string;
    this.state.quota = QUOTA_FIRST + (street - 1) * QUOTA_STEP;
    this.state.delivered = 0;
    this.state.clockMax = CLOCK_FIRST + (street - 1) * CLOCK_STEP;
    this.state.clock = this.state.clockMax;
    this.state.combo = 0;
    this.state.multiplier = 1;
    this.speed = SPEED_FIRST + (street - 1) * SPEED_STEP;
    this.camX = 0;
    for (const gift of this.gifts) gift.node.remove();
    this.gifts = [];
    this.town.reset(seed + street * 7919, 260);
    this.town.setLight(0);
  }

  /** Starts over from the first street. */
  restart(): void {
    this.state.score = 0;
    this.state.total = 0;
    this.state.lastBonus = 0;
    this.paused = false;
    this.state.paused = false;
    this.newStreet(1, Math.floor(Math.random() * 1e9));
    this.setPhase('riding');
  }

  /** Space, click and the buttons all come here: start, throw, or move on. */
  primary(): void {
    const phase = this.state.phase;
    if (phase === 'title') {
      this.setPhase('riding');
    } else if (phase === 'between') {
      this.newStreet(this.state.street + 1, Math.floor(Math.random() * 1e9));
      this.setPhase('riding');
    } else if (phase === 'over') {
      this.restart();
    } else {
      this.throwGift();
    }
  }

  private setPhase(phase: Phase): void {
    this.state.phase = phase;
    this.hooks.onPhase(phase, this.state);
  }

  // ----------------------------------------------------------------- the throw
  private launch(): { x: number; y: number } {
    const local = this.pelican.release();
    return {
      x: this.camX + RIDER_X + local.x * RIG_SCALE,
      y: WHEEL_Y + local.y * RIG_SCALE,
    };
  }

  private throwGift(): void {
    if (this.throwTimer > 0) return;
    this.throwTimer = 0.42;
    const from = this.launch();
    const a = (this.state.angle * Math.PI) / 180;
    const node = group();
    node.append(
      rect(-13, -13, 26, 26, { fill: '#b8232f', rx: 2, stroke: 'rgba(0,0,0,0.3)', 'stroke-width': 1.4 }),
      rect(-2, -13, 4, 26, { fill: '#e2ab2f' }),
      rect(-13, -2, 26, 4, { fill: '#e2ab2f' }),
      path('M0 -13 q -9 -10 -3 -11 q 6 -1 3 11 q 3 -12 7 -11 q 6 1 -4 11', { fill: '#e2ab2f' }),
    );
    this.airLayer.append(node);
    this.gifts.push({
      node,
      x: from.x,
      y: from.y,
      vx: Math.cos(a) * THROW_SPEED + this.speed,
      vy: -Math.sin(a) * THROW_SPEED,
      rot: -10,
      spin: 220 + Math.random() * 160,
    });
  }



  // ----------------------------------------------------------------- input
  private bindInput(): void {
    window.addEventListener('keydown', (event) => {
      const key = event.key;
      if (key === ' ' || key === 'Enter') {
        event.preventDefault();
        this.primary();
        return;
      }
      if (key === 'ArrowUp' || key === 'ArrowDown') {
        event.preventDefault();
        this.keys.add(key);
        return;
      }
      const lower = key.toLowerCase();
      if (lower === 't') this.cycleSky();
      else if (lower === 'w') this.toggleSnow();
      else if (lower === 'r') this.restart();
      else if (lower === 'p' || key === 'Escape') this.togglePause();
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.key));

    // Pointer: a tap throws, a drag sets the angle, the wheel nudges it.
    let dragging = false;
    let lastY = 0;
    this.svg.addEventListener('pointerdown', (event) => {
      dragging = true;
      lastY = event.clientY;
      this.primary();
    });
    this.svg.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      this.nudgeAngle((lastY - event.clientY) * 0.25);
      lastY = event.clientY;
    });
    const stop = (): void => {
      dragging = false;
    };
    this.svg.addEventListener('pointerup', stop);
    this.svg.addEventListener('pointercancel', stop);
    window.addEventListener('resize', () => this.fit());
    this.svg.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        this.nudgeAngle(event.deltaY > 0 ? -3 : 3);
      },
      { passive: false },
    );
  }

  /**
   * The scene letterboxes itself into the window. On a window wider than the scene by much, filling it and cropping
   * a little sky and snow is better than bars down both sides; on a tall window, cropping would take the road away,
   * so there the bars stay.
   */
  private fit(): void {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const wide = aspect > (SCENE_W / SCENE_H) * 1.06;
    this.svg.setAttribute('preserveAspectRatio', wide ? 'xMidYMid slice' : 'xMidYMid meet');
  }

  private paused = false;

  togglePause(): void {
    if (this.state.phase !== 'riding') return;
    this.paused = !this.paused;
    this.state.paused = this.paused;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  private nudgeAngle(delta: number): void {
    this.state.angle = clamp(this.state.angle + delta, THROW_MIN_DEG, THROW_MAX_DEG);
  }

  cycleSky(): void {
    const order: SkyMode[] = ['auto', 'day', 'night'];
    const at = order.indexOf(this.state.skyMode);
    this.state.skyMode = order[(at + 1) % order.length] as SkyMode;
    if (this.state.skyMode === 'day') this.state.timeOfDay = 0.45;
    if (this.state.skyMode === 'night') this.state.timeOfDay = 0.9;
  }

  toggleSnow(): void {
    this.state.snow = !this.state.snow;
    this.snow.setEnabled(this.state.snow);
    this.street.setSnow(this.state.snow);
  }

  // ----------------------------------------------------------------- the loop
  start(): void {
    const step = (now: number): void => {
      this.frame = requestAnimationFrame(step);
      const time = now / 1000;
      const dt = this.last === 0 ? 0 : Math.min(0.05, time - this.last);
      this.last = time;
      this.time = time;
      this.update(dt);
      this.draw();
    };
    this.frame = requestAnimationFrame(step);
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
  }

  private update(dt: number): void {
    const riding = this.state.phase === 'riding' && !this.paused;
    if (this.keys.has('ArrowUp')) this.nudgeAngle(dt * 34);
    if (this.keys.has('ArrowDown')) this.nudgeAngle(-dt * 34);

    // The street moves while you are riding, and slowly behind the title screen. Between streets it stands still.
    const scroll = riding ? this.speed : this.state.phase === 'title' ? SPEED_FIRST * 0.55 : 0;
    if (scroll > 0) {
      this.camX += scroll * dt;
      this.cloudDrift += dt * 6;
      this.town.sync(this.camX);
    }

    if (riding) {
      this.state.clock -= dt;
      if (this.state.clock <= 0) {
        this.state.clock = 0;
        this.setPhase('over');
      }
    }

    if (this.state.skyMode === 'auto' && this.state.phase !== 'title') {
      this.state.timeOfDay = (this.state.timeOfDay + dt / DAY_SECONDS) % 1;
    }

    this.throwTimer = Math.max(0, this.throwTimer - dt);
    const throwing = this.throwTimer > 0 ? 1 - this.throwTimer / 0.42 : 0;
    this.pelican.animate(this.time, scroll, throwing, throwing > 0 ? -1 : 0);

    // Gifts in flight.
    for (let i = this.gifts.length - 1; i >= 0; i--) {
      const gift = this.gifts[i];
      if (gift === undefined) continue;
      gift.vy += GRAVITY * dt;
      gift.x += gift.vx * dt;
      gift.y += gift.vy * dt;
      gift.rot += gift.spin * dt;

      if (gift.y >= LAND_Y && gift.vy > 0) {
        gift.y = LAND_Y;
        this.land(gift);
        gift.node.remove();
        this.gifts.splice(i, 1);
        continue;
      }
      set(gift.node, { transform: `translate(${(gift.x - this.camX).toFixed(1)} ${gift.y.toFixed(1)}) rotate(${gift.rot.toFixed(1)})` });
    }

    this.street.update(this.camX, this.cloudDrift);
    this.snow.update(dt, this.time, Snow.windAt(this.time));
  }

  /** Decides what a landing meant, and tells the player. */
  private land(gift: Gift): void {
    const worldX = gift.x;
    let target: House | null = null;
    let best = Infinity;
    for (const house of this.town.houses) {
      const distance = Math.abs(house.doorX - worldX);
      if (distance < best) {
        best = distance;
        target = house;
      }
    }
    const y = LAND_Y - 34;
    if (target === null || best > ZONE) {
      this.town.pop(worldX, y, 'In the snow', '#dbe6f1');
      this.state.combo = 0;
      this.state.multiplier = 1;
      this.melt(gift, worldX);
      return;
    }
    if (!target.wants || target.delivered) {
      this.town.pop(worldX, y, target.delivered ? 'Already delivered' : 'Not on the list', '#f0c9a0');
      this.state.combo = 0;
      this.state.multiplier = 1;
      this.melt(gift, worldX);
      return;
    }

    const bullseye = best <= BULLSEYE;
    this.town.deliver(target);
    const points = (bullseye ? 40 : 20) * this.state.multiplier;
    this.state.score += points;
    this.state.delivered += 1;
    this.state.total += 1;
    this.state.combo += 1;
    this.state.multiplier = Math.min(5, 1 + Math.floor(this.state.combo / 2));
    this.town.pop(worldX, y, bullseye ? `On the step! +${points}` : `Delivered +${points}`, '#ffd166');
    if (!bullseye) this.town.burst(worldX, y + 20, '#fff3c4');
    this.melt(gift, worldX);

    if (this.state.delivered >= this.state.quota) {
      this.state.lastBonus = Math.ceil(this.state.clock) * 3;
      this.state.score += this.state.lastBonus;
      this.setPhase('between');
    }
  }

  /**
   * True while a present thrown now would land on a doorstep that is waiting for one. Houses do not move; the camera
   * does, which is why the landing mark sits still on the screen and a house has to drift into it.
   */
  private wouldLand(): boolean {
    const aim = this.aim();
    for (const house of this.town.houses) {
      if (!house.wants || house.delivered) continue;
      if (Math.abs(house.doorX - aim.landWorldX) <= ZONE) return true;
    }
    return false;
  }

  /** The wreck of a present that missed: it lies in the snow for a moment. */
  private melt(gift: Gift, worldX: number): void {
    const holder = group(
      { transform: `translate(${worldX.toFixed(1)} ${LAND_Y}) rotate(${gift.rot.toFixed(1)})` },
      rect(-13, -13, 26, 26, { fill: '#e8eef5', rx: 3, opacity: 0.9 }),
    );
    this.fxLayer.append(holder);
    window.setTimeout(() => holder.remove(), 2600);
  }

  private draw(): void {
    const light = lightAt(this.state.timeOfDay);
    this.skyStops[0].setAttribute('stop-color', light.skyTop);
    this.skyStops[1].setAttribute('stop-color', light.skyBottom);
    this.stars.setAttribute('opacity', light.stars.toFixed(2));
    const discX = light.discX * SCENE_W;
    const discY = light.discY * SCENE_H;
    set(this.disc, { cx: discX.toFixed(0), cy: discY.toFixed(0), r: light.discR, fill: light.discColor });
    set(this.discHalo, { cx: discX.toFixed(0), cy: discY.toFixed(0), r: light.moon ? 70 : 120, opacity: light.moon ? 0.35 : 0.5 });
    this.wash.setAttribute('fill', light.wash);
    this.wash.setAttribute('opacity', light.washAlpha.toFixed(2));
    this.town.setLight(light.glow);

    // The street the camera is looking at.
    const shift = `translate(${(-this.camX).toFixed(1)} 0)`;
    this.townLayer.setAttribute('transform', shift);
    this.glowLayer.setAttribute('transform', shift);
    this.fxLayer.setAttribute('transform', shift);
    this.airLayer.setAttribute('transform', shift);

    this.pelican.place(RIDER_X, WHEEL_Y, this.state.phase === 'riding' ? Math.sin(this.time * 0.7) * 0.6 : 0);

    // The arc: where a present thrown now would go. The camera follows the bike, so in screen space the flight is
    // the same shape whatever the street speed, and the arc can be drawn once per frame from the wing.
    const showAim = this.state.phase === 'riding';
    this.aimLayer.setAttribute('display', showAim ? 'inline' : 'none');
    if (showAim) {
      const aim = this.aim();
      this.aimArc.setAttribute('d', aim.d);
      this.aimArc.setAttribute('stroke', this.wouldLand() ? '#ffd166' : '#fff3c4');
      const ready = this.wouldLand();
      set(this.aimMark, {
        transform: `translate(${aim.landX.toFixed(1)} ${LAND_Y}) scale(${ready ? 1.35 : 1})`,
        opacity: ready ? 1 : 0.7,
      });
      this.aimMark.querySelectorAll('*').forEach((node) => node.setAttribute('stroke', ready ? '#ffd166' : '#fff3c4'));
    }

    this.state.clockLabel = clockText(this.state.timeOfDay);
    this.state.skyLabel = `${timeName(this.state.timeOfDay)} · ${this.state.skyMode === 'auto' ? 'moving' : this.state.skyMode}`;
  }

  /**
   * The flight a present would take if thrown now, in screen space, as a path and the place it lands. The horizontal
   * speed here leaves out the speed of the bike, because the camera takes that out as well.
   */
  private aim(angleDeg = this.state.angle): { d: string; landX: number; landWorldX: number; time: number } {
    const from = this.launch();
    const screenX = from.x - this.camX;
    const a = (angleDeg * Math.PI) / 180;
    const vx = Math.cos(a) * THROW_SPEED;
    let velY = -Math.sin(a) * THROW_SPEED;
    let px = screenX;
    let py = from.y;
    let t = 0;
    let d = `M${px.toFixed(1)} ${py.toFixed(1)}`;
    const step = 1 / 60;
    while (t < 5) {
      velY += GRAVITY * step;
      px += vx * step;
      py += velY * step;
      t += step;
      d += ` L${px.toFixed(1)} ${py.toFixed(1)}`;
      if (py >= LAND_Y && velY > 0) break;
    }
    // The same flight in world coordinates, which is what the landing is measured against.
    const worldVx = vx + this.speed;
    return { d, landX: px, landWorldX: from.x + worldVx * t, time: t };
  }

  /** For the harness in scripts/: enough state to drive and assert on the page. */
  debug(): Record<string, unknown> {
    return {
      ...this.state,
      paused: this.paused,
      camX: Math.round(this.camX),
      speed: Math.round(this.speed),
      gifts: this.gifts.length,
      houses: this.town.houses.length,
      targets: this.town.houses
        .filter((house) => house.wants && !house.delivered)
        .map((house) => Math.round(house.doorX - this.camX)),
      landing: Math.round(this.aim().landX),
      landingWorld: Math.round(this.aim().landWorldX),
      wouldLand: this.wouldLand(),
      flight: Number(this.aim().time.toFixed(2)),
    };
  }
}