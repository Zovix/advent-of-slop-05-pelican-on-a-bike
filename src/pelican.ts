// The pelican and his bicycle. Drawn as nested groups with a joint on each part, so the game can move one piece per
// frame: the crank turns, both legs follow it with a two-bone solve, the hat and the scarf trail behind, and the
// throwing wing swings when a present leaves it.
//
// Local coordinates: the origin is where the tyres meet the road, x grows forwards (to the right), y grows upwards
// as negative numbers. The game places the whole rig at (RIDER_X, WHEEL_Y).

import { circle, clamp, ellipse, group, line, path, rect, set } from './draw';

const tyre = '#23272e';
const rim = '#c9d2dc';
const frameRed = '#b8232f';
const frameDark = '#8a1a24';
const feather = '#f7f3ea';
const featherShade = '#e2dccd';
// A soft warm line, so the white of the pelican does not melt into the white of the snow behind him.
const ink = 'rgba(96,82,68,0.6)';
const beak = '#f0a63c';
const beakDark = '#d98a26';
const red = '#c2323f';
const white = '#fdfaf3';

/** The whole rig is drawn at this size and scaled up when it is placed, so the pelican is not dwarfed by the
 * houses behind him. */
export const RIG_SCALE = 1.18;

const wheelR = 34;
const crankX = -6;
const crankY = -46;
const crankR = 19;
const hipX = -28;
const hipY = -126;
const thigh = 56;
const shin = 56;

/** The shoulder the throwing wing hangs from, and the tip a present leaves from. */
const shoulderX = 0;
const shoulderY = -168;
const tipX = 54;
const tipY = 6;

export type Pelican = {
  /** The rig. */
  node: SVGGElement;
  /** Moves the whole rig. */
  place(x: number, y: number, tilt: number): void;
  /** One frame: `speed` is the road speed in scene units per second, `throwing` runs 0..1 through the throw. */
  animate(time: number, speed: number, throwing: number, lean: number): void;
  /** Where a present leaves the wing, in the rig's own coordinates. */
  release(): { x: number; y: number };
};

/** Where the knee goes for a given hip and foot: two bones and one bend, always towards the front. */
function knee(hx: number, hy: number, fx: number, fy: number, upper: number, lower: number): { x: number; y: number } {
  const dx = fx - hx;
  const dy = fy - hy;
  const length = Math.hypot(dx, dy) || 1;
  const reach = Math.min(length, upper + lower - 0.001);
  const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
  const off = Math.sqrt(Math.max(0, upper * upper - along * along));
  const ux = dx / length;
  const uy = dy / length;
  // Bend forwards: push the knee along the perpendicular (uy, -ux).
  return { x: hx + ux * along + uy * off, y: hy + uy * along - ux * off };
}

function wheel(): { node: SVGGElement; spin: SVGGElement } {
  const node = group();
  node.append(circle(0, 0, wheelR, { fill: 'none', stroke: tyre, 'stroke-width': 7 }));
  const spin = group();
  spin.append(circle(0, 0, wheelR - 5, { fill: 'none', stroke: rim, 'stroke-width': 2.5 }));
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI;
    spin.append(
      line(
        -Math.cos(angle) * (wheelR - 6),
        -Math.sin(angle) * (wheelR - 6),
        Math.cos(angle) * (wheelR - 6),
        Math.sin(angle) * (wheelR - 6),
        { stroke: rim, 'stroke-width': 1.6, opacity: 0.9 },
      ),
    );
  }
  spin.append(circle(0, 0, 4.5, { fill: rim }));
  node.append(spin);
  return { node, spin };
}

/** A wrapped present. */
function giftBox(size: number, fill: string, ribbon: string): SVGGElement {
  const node = group();
  node.append(
    rect(-size / 2, -size / 2, size, size, { fill, rx: 2, stroke: 'rgba(0,0,0,0.28)', 'stroke-width': 1.2 }),
    rect(-1.8, -size / 2, 3.6, size, { fill: ribbon }),
    rect(-size / 2, -1.8, size, 3.6, { fill: ribbon }),
    path(`M0 ${-size / 2} q -8 -9 -3 -10 q 5 -1 3 10 q 2 -11 6 -10 q 5 1 -3 10`, { fill: ribbon }),
  );
  return node;
}

export function buildPelican(): Pelican {
  // ----------------------------------------------------------------- bicycle
  const bike = group();

  const back = wheel();
  set(back.node, { transform: `translate(-62 ${-wheelR})` });
  const front = wheel();
  set(front.node, { transform: `translate(66 ${-wheelR})` });
  bike.append(back.node, front.node);

  bike.append(
    // chain stays and seat stays
    line(-62, -wheelR, crankX, crankY, { stroke: frameDark, 'stroke-width': 6, 'stroke-linecap': 'round' }),
    line(-62, -wheelR, -30, -116, { stroke: frameDark, 'stroke-width': 5, 'stroke-linecap': 'round' }),
    // seat tube, down tube, top tube
    line(crankX, crankY, -28, -120, { stroke: frameRed, 'stroke-width': 7, 'stroke-linecap': 'round' }),
    line(crankX, crankY, 42, -104, { stroke: frameRed, 'stroke-width': 7, 'stroke-linecap': 'round' }),
    line(-28, -120, 42, -104, { stroke: frameRed, 'stroke-width': 6, 'stroke-linecap': 'round' }),
    // fork and bars
    line(42, -104, 66, -wheelR, { stroke: rim, 'stroke-width': 5, 'stroke-linecap': 'round' }),
    path('M42 -104 l 3 -16 q 1 -9 -11 -9 l -20 0', { fill: 'none', stroke: rim, 'stroke-width': 5, 'stroke-linecap': 'round' }),
    rect(-8, -133, 17, 6, { fill: '#3a2f2a', rx: 3 }),
    circle(24, -130, 5, { fill: '#e2ab2f' }),
    // saddle
    path('M-48 -124 q 20 -9 38 -2 q -16 9 -38 2 Z', { fill: '#3a2f2a' }),
    // chain
    path(`M${crankX - 12} ${crankY - 11} L-74 ${-wheelR - 3} M${crankX - 12} ${crankY + 11} L-74 ${-wheelR + 3}`, {
      stroke: '#6f7a86',
      'stroke-width': 2,
    }),
  );

  // Crank arms and pedals, turning with the crank.
  const cranks = group({ transform: `translate(${crankX} ${crankY})` });
  const crankArms = group();
  crankArms.append(
    rect(-3, -crankR - 3, 6, crankR * 2 + 6, { fill: '#8e9aa6', rx: 3 }),
    rect(-9, -crankR - 6, 18, 5, { fill: '#3a3a3a', rx: 2 }),
    rect(-9, crankR + 1, 18, 5, { fill: '#3a3a3a', rx: 2 }),
  );
  cranks.append(crankArms);
  bike.append(cranks);
  bike.append(circle(crankX, crankY, 12, { fill: 'none', stroke: '#8e9aa6', 'stroke-width': 3 }));

  // Rear rack with a stack of presents.
  const rack = group();
  rack.append(
    rect(-94, -116, 48, 5, { fill: '#8e9aa6', rx: 2 }),
    line(-88, -112, -70, -wheelR - 2, { stroke: '#8e9aa6', 'stroke-width': 3 }),
  );
  const low = giftBox(26, '#2f6b45', '#ffd166');
  const high = giftBox(20, '#b8232f', '#f6ecd6');
  set(low, { transform: 'translate(-70 -131)' });
  set(high, { transform: 'translate(-66 -153) rotate(-8)' });
  rack.append(low, high);
  bike.append(rack);

  // Basket on the bars.
  const basket = group({ transform: 'translate(60 -116)' });
  basket.append(
    path('M-18 0 h 36 l -5 24 h -26 Z', { fill: '#b98f5a' }),
    line(-10, 2, -8, 22, { stroke: '#8f6c3f', 'stroke-width': 1.6 }),
    line(0, 2, 0, 22, { stroke: '#8f6c3f', 'stroke-width': 1.6 }),
    line(10, 2, 8, 22, { stroke: '#8f6c3f', 'stroke-width': 1.6 }),
    path('M-18 0 h 36', { stroke: '#8f6c3f', 'stroke-width': 3 }),
  );
  const basketGift = giftBox(18, '#7a5cc4', '#ffd166');
  set(basketGift, { transform: 'translate(2 -7) rotate(-12)' });
  basket.append(basketGift);
  bike.append(basket);

  // ----------------------------------------------------------------- pelican
  const rider = group();

  // Far leg, behind the body, so the pedalling reads at two depths.
  const farLeg = group({ opacity: 0.7 });
  const farThigh = line(0, 0, 0, 0, { stroke: '#cf9530', 'stroke-width': 12, 'stroke-linecap': 'round' });
  const farShin = line(0, 0, 0, 0, { stroke: '#cf9530', 'stroke-width': 9, 'stroke-linecap': 'round' });
  const farFoot = ellipse(0, 0, 13, 5, { fill: '#d9a03a' });
  farLeg.append(farThigh, farShin, farFoot);
  rider.append(farLeg);

  // Tail feathers, trailing behind.
  rider.append(
    path('M-38 -174 q -36 -12 -54 -2 q 10 12 30 14 q -14 6 -18 14 q 26 4 44 -10 Z', {
      fill: featherShade,
      stroke: ink,
      'stroke-width': 2,
    }),
  );

  // Body: an egg leaning forward over the bars.
  rider.append(
    ellipse(-10, -160, 41, 37, { fill: feather, stroke: ink, 'stroke-width': 2.4, transform: 'rotate(-14 -10 -160)' }),
    ellipse(-18, -150, 29, 22, { fill: featherShade, opacity: 0.4, transform: 'rotate(-14 -18 -150)' }),
  );

  // Near leg, in front of the body.
  const nearLeg = group();
  const nearThigh = line(0, 0, 0, 0, { stroke: '#f0b445', 'stroke-width': 14, 'stroke-linecap': 'round' });
  const nearShin = line(0, 0, 0, 0, { stroke: '#f0b445', 'stroke-width': 10, 'stroke-linecap': 'round' });
  const nearFoot = ellipse(0, 0, 15, 6, { fill: '#f5bd52' });
  nearLeg.append(nearThigh, nearShin, nearFoot);
  rider.append(nearLeg);

  // Neck: a thick column from the shoulder of the body up to the head, so the head is clearly a head.
  rider.append(
    path('M4 -180 q 2 -34 20 -50 q 24 -10 30 16 q -16 -6 -26 8 q -12 16 -24 26 Z', {
      fill: feather,
      stroke: ink,
      'stroke-width': 2.2,
    }),
  );

  // Head, beak and pouch.
  const head = group();
  head.append(
    // the pouch, hanging under the beak
    path('M66 -232 q 38 8 62 4 q -12 34 -42 36 q -22 0 -20 -40 Z', { fill: beakDark, stroke: ink, 'stroke-width': 2 }),
    circle(48, -240, 23, { fill: feather, stroke: ink, 'stroke-width': 2.4 }),
    // the upper beak, long and flat
    path('M64 -244 q 46 -6 80 8 q -30 14 -80 10 Z', { fill: beak, stroke: ink, 'stroke-width': 2 }),
    path('M72 -236 q 34 2 60 -2', { stroke: beakDark, 'stroke-width': 2, fill: 'none', opacity: 0.7 }),
    // the eye, last so that nothing lies over it
    circle(58, -246, 5.2, { fill: '#2b241f' }),
    circle(59.8, -247.8, 1.9, { fill: white }),
    // the beard, in scallops hanging from the jaw
    path('M32 -222 q -8 24 2 42 q 8 -8 10 -18 q 6 14 14 18 q 8 -12 4 -28 q -3 -14 -11 -20 Z', {
      fill: '#f4eee2',
      stroke: ink,
      'stroke-width': 2,
    }),
    path('M22 -216 q -8 22 -1 36 q 10 -7 14 -20 q 3 -12 -3 -20 Z', { fill: '#efe8db', stroke: ink, 'stroke-width': 1.8 }),
  );
  rider.append(head);

  // Santa hat: a white band round the head, and a red cone flopping backwards.
  const hat = group();
  hat.append(
    path('M30 -282 q 20 -26 40 -12 q 12 10 4 24 q -22 -16 -48 -8 Z', { fill: red, stroke: ink, 'stroke-width': 2 }),
    path('M30 -270 q 26 -12 50 -2 q 6 3 3 9 q -28 -9 -56 -1 Z', { fill: red, stroke: ink, 'stroke-width': 2 }),
    circle(22, -288, 10, { fill: white, stroke: ink, 'stroke-width': 1.8 }),
    path('M24 -266 q 32 -12 60 4 l -3 13 q -28 -15 -60 -5 Z', { fill: white, stroke: ink, 'stroke-width': 2 }),
  );
  rider.append(hat);

  // Scarf round the neck, and two ends trailing in the wind.
  const scarfTail = group();
  const tailA = path('M0 0 q -22 4 -42 -2', { stroke: red, 'stroke-width': 9, fill: 'none', 'stroke-linecap': 'round' });
  const tailB = path('M0 0 q -20 12 -40 12', { stroke: red, 'stroke-width': 7, fill: 'none', 'stroke-linecap': 'round', opacity: 0.9 });
  scarfTail.append(tailA, tailB);
  set(scarfTail, { transform: 'translate(16 -198)' });
  rider.append(
    scarfTail,
    path('M8 -204 q 22 12 44 4 l 2 15 q -28 8 -48 -6 Z', { fill: red, stroke: ink, 'stroke-width': 1.8 }),
    path('M14 -196 q 18 8 36 3', { stroke: white, 'stroke-width': 3, fill: 'none', opacity: 0.9 }),
  );

  // Far wing, reaching down to the handlebar.
  rider.append(path('M-2 -186 q 26 8 34 38 q 2 12 -8 12 q -18 -18 -32 -32 Z', { fill: featherShade, stroke: ink, 'stroke-width': 2 }));

  // Near wing: the throwing arm, hinged at the shoulder, carrying the next present.
  const wing = group();
  const held = giftBox(26, '#b8232f', '#e2ab2f');
  set(held, { transform: `translate(${tipX + 8} ${tipY - 4}) rotate(-8)` });
  wing.append(
    path('M0 0 q 34 -8 58 12 q 8 9 -4 15 q -32 -7 -56 -11 Z', { fill: feather, stroke: ink, 'stroke-width': 2.4 }),
    path('M8 7 q 24 -2 42 9', { stroke: featherShade, 'stroke-width': 3, fill: 'none' }),
    held,
  );
  set(wing, { transform: `translate(${shoulderX} ${shoulderY})` });
  rider.append(wing);

  const node = group({}, bike, rider);

  // ----------------------------------------------------------------- motion
  let crank = 0;
  let spin = 0;
  let hatLag = 0;
  let wingAngle = 0;
  let last = 0;

  const legTo = (upper: SVGLineElement, lower: SVGLineElement, foot: SVGEllipseElement, phase: number): void => {
    const angle = crank + phase;
    const fx = crankX + Math.cos(angle) * crankR;
    const fy = crankY + Math.sin(angle) * crankR;
    const joint = knee(hipX, hipY, fx, fy, thigh, shin);
    set(upper, { x1: hipX, y1: hipY, x2: joint.x.toFixed(1), y2: joint.y.toFixed(1) });
    set(lower, { x1: joint.x.toFixed(1), y1: joint.y.toFixed(1), x2: fx.toFixed(1), y2: fy.toFixed(1) });
    set(foot, { transform: `translate(${fx.toFixed(1)} ${(fy - 4).toFixed(1)}) rotate(${(Math.sin(angle) * 12).toFixed(1)})` });
  };

  return {
    node,
    place(x, y, tilt) {
      set(node, {
        transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${tilt.toFixed(2)}) scale(${RIG_SCALE})`,
      });
    },
    animate(time, speed, throwing, lean) {
      const dt = last === 0 ? 0 : clamp(time - last, 0, 0.05);
      last = time;

      // Cadence and wheel turn both follow the road.
      crank += (2.4 + speed / 130) * dt;
      spin += (speed / wheelR) * (180 / Math.PI) * dt;
      const turn = (spin % 360).toFixed(1);
      set(front.spin, { transform: `rotate(${turn})` });
      set(back.spin, { transform: `rotate(${turn})` });
      set(crankArms, { transform: `rotate(${((crank * 180) / Math.PI).toFixed(1)})` });

      // The rider bobs on the cadence and leans into the throw.
      const bob = Math.sin(crank * 2) * 2.8;
      set(rider, { transform: `translate(${(lean * 3).toFixed(2)} ${bob.toFixed(2)}) rotate(${(-lean * 4).toFixed(2)} 0 -140)` });

      legTo(nearThigh, nearShin, nearFoot, 0);
      legTo(farThigh, farShin, farFoot, Math.PI);

      // The wing: cocked back, then whipped forward.
      const phase = clamp(throwing, 0, 1);
      const swing = throwing > 0 ? Math.sin(phase * Math.PI) : 0;
      wingAngle = -swing * 52 + (throwing > 0 ? -22 * Math.sin(Math.min(1, phase * 1.7) * Math.PI) : 0);
      set(wing, {
        transform: `translate(${shoulderX} ${shoulderY - swing * 5}) rotate(${wingAngle.toFixed(1)})`,
      });
      held.setAttribute('opacity', phase > 0.04 && phase < 0.7 ? '0' : '1');

      // Hat and scarf trail the bob.
      hatLag += (bob * 0.6 - hatLag) * Math.min(1, dt * 9);
      set(hat, {
        transform: `translate(${(-hatLag * 0.5).toFixed(2)} ${(-hatLag).toFixed(2)}) rotate(${(hatLag * 0.9).toFixed(2)} 44 -262)`,
      });
      const wind = clamp(speed / 240, 0.35, 1.7);
      const flap = Math.sin(time * 7) * 5 * wind;
      set(scarfTail, { transform: `translate(16 ${(-198 + flap * 0.3).toFixed(1)}) rotate(${(flap * 0.7).toFixed(1)})` });
      set(tailA, { d: `M0 0 q ${(-22 * wind).toFixed(1)} ${(4 + flap).toFixed(1)} ${(-44 * wind).toFixed(1)} ${(-2 + flap * 0.6).toFixed(1)}` });
      set(tailB, { d: `M0 0 q ${(-20 * wind).toFixed(1)} ${(12 + flap).toFixed(1)} ${(-40 * wind).toFixed(1)} ${(12 + flap * 0.4).toFixed(1)}` });

      // The head nods on the cadence and lifts as the throw goes.
      set(head, { transform: `rotate(${(Math.sin(crank * 2 + 1) * 2 - swing * 9).toFixed(2)} 36 -228)` });
    },
    release() {
      // The tip of the wing, turned by where the wing currently is.
      const a = (wingAngle * Math.PI) / 180;
      return {
        x: shoulderX + Math.cos(a) * tipX - Math.sin(a) * tipY,
        y: shoulderY + Math.sin(a) * tipX + Math.cos(a) * tipY,
      };
    },
  };
}