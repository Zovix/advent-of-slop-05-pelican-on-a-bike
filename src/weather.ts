// Snow. Flakes live in screen space and fall at two depths, so the near ones are bigger and hurry past while the far
// ones crawl. The wind is one slow number the clouds and the flakes both read.

import { circle, clamp, group, rng, set } from './draw';
import { SCENE_H, SCENE_W } from './layout';

type Flake = {
  node: SVGCircleElement;
  x: number;
  y: number;
  fall: number;
  size: number;
  phase: number;
  sway: number;
};

export class Snow {
  private readonly flakes: Flake[] = [];
  private readonly holder: SVGGElement;
  private on = true;

  constructor(parent: SVGGElement, count = 170, seed = 3) {
    this.holder = group();
    parent.append(this.holder);
    const source = rng(seed);
    for (let i = 0; i < count; i++) {
      // Two thirds of the flakes are far away: small, slow and faint.
      const near = source() > 0.34;
      const size = near ? 2 + source() * 2.6 : 1 + source() * 1.2;
      const node = circle(0, 0, size, { fill: '#ffffff', opacity: near ? 0.9 : 0.55 });
      this.holder.append(node);
      this.flakes.push({
        node,
        x: source() * SCENE_W,
        y: source() * SCENE_H,
        fall: near ? 70 + source() * 60 : 26 + source() * 26,
        size,
        phase: source() * Math.PI * 2,
        sway: near ? 16 + source() * 16 : 6 + source() * 8,
      });
    }
  }

  get enabled(): boolean {
    return this.on;
  }

  setEnabled(on: boolean): void {
    this.on = on;
    this.holder.setAttribute('display', on ? 'inline' : 'none');
  }

  update(dt: number, time: number, wind: number): void {
    if (!this.on) return;
    for (const flake of this.flakes) {
      flake.y += flake.fall * dt;
      flake.x += (wind * (flake.size / 3) + Math.sin(time * 1.4 + flake.phase) * flake.sway) * dt;
      if (flake.y > SCENE_H + 6) {
        flake.y = -8;
        flake.x = Math.random() * SCENE_W;
      }
      if (flake.x > SCENE_W + 8) flake.x -= SCENE_W + 16;
      if (flake.x < -8) flake.x += SCENE_W + 16;
      set(flake.node, { transform: `translate(${flake.x.toFixed(1)} ${flake.y.toFixed(1)})` });
    }
  }

  /** How hard the wind is blowing, in scene units per second. */
  static windAt(time: number): number {
    return clamp(Math.sin(time * 0.23) * 26 + Math.sin(time * 0.07) * 16, -46, 46);
  }
}