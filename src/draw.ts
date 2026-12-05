// Small helpers for building the scene as SVG in code. No framework: elements, attributes, transforms.

export const NS = 'http://www.w3.org/2000/svg';

export type Attrs = Record<string, string | number | boolean | null | undefined>;

/** Sets attributes on any element, dropping the ones that are null, undefined or false. */
export function set(node: Element, attrs: Attrs): void {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) node.removeAttribute(key);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
}

/** Creates an SVG element with attributes and children. Children may be elements or plain text. */
export function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: (SVGElement | string)[]
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag);
  set(node, attrs);
  for (const child of children) node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  return node;
}

export const group = (attrs: Attrs = {}, ...children: (SVGElement | string)[]): SVGGElement => el('g', attrs, ...children);

export const rect = (x: number, y: number, w: number, h: number, attrs: Attrs = {}): SVGRectElement =>
  el('rect', { x, y, width: w, height: h, ...attrs });

export const circle = (cx: number, cy: number, r: number, attrs: Attrs = {}): SVGCircleElement =>
  el('circle', { cx, cy, r, ...attrs });

export const ellipse = (cx: number, cy: number, rx: number, ry: number, attrs: Attrs = {}): SVGEllipseElement =>
  el('ellipse', { cx, cy, rx, ry, ...attrs });

export const polygon = (points: (string | number)[][], attrs: Attrs = {}): SVGPolygonElement =>
  el('polygon', { points: points.map(([x, y]) => `${x},${y}`).join(' '), ...attrs });

export const line = (x1: number, y1: number, x2: number, y2: number, attrs: Attrs = {}): SVGLineElement =>
  el('line', { x1, y1, x2, y2, ...attrs });

export const path = (d: string, attrs: Attrs = {}): SVGPathElement => el('path', { d, ...attrs });

export const text = (x: number, y: number, content: string, attrs: Attrs = {}): SVGTextElement =>
  el('text', { x, y, ...attrs }, content);

/** A transform string in the order SVG likes: move, then turn, then scale. */
export function tf(x = 0, y = 0, rotate?: number, scaleX = 1, scaleY = scaleX): string {
  let out = `translate(${round(x)} ${round(y)})`;
  if (rotate !== undefined) out += ` rotate(${round(rotate)})`;
  if (scaleX !== 1 || scaleY !== 1) out += ` scale(${round(scaleX)} ${round(scaleY)})`;
  return out;
}

// Round to two decimals: attribute strings stay short, which matters when many nodes move every frame.
export const round = (n: number): number => Math.round(n * 100) / 100;

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Smoothstep: eases 0..1 into 0..1, used for the day/night crossfades. */
export const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Deterministic pseudo-random numbers, so a street looks the same every time it is generated. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks from an array with the given random source. */
export function pick<T>(source: () => number, list: readonly T[]): T {
  const item = list[Math.floor(source() * list.length)];
  if (item === undefined) throw new Error('pick of an empty list');
  return item;
}

/** True with the given probability. */
export function chance(source: () => number, probability: number): boolean {
  return source() < probability;
}

/** Colour maths for the day/night palette: mix two hex colours, or darken/lighten one. */
const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

const hex = (parts: [number, number, number]): string =>
  `#${parts.map((part) => Math.round(clamp(part, 0, 255)).toString(16).padStart(2, '0')).join('')}`;

export function mix(from: string, to: string, t: number): string {
  const a = rgb(from);
  const b = rgb(to);
  return hex([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]);
}

/**amount below 0 darkens towards black, above 0 lightens towards white. */
export function shade(color: string, amount: number): string {
  const target = amount < 0 ? '#000000' : '#ffffff';
  return mix(color, target, Math.abs(amount));
}

export const withAlpha = (color: string, alpha: number): string => {
  const [r, g, b] = rgb(color);
  return `rgba(${r}, ${g}, ${b}, ${round(alpha)})`;
};