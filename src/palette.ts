// The sky over the street through the evening. One number, `t` in 0..1, is the time of day: 0 is midnight, 0.5 is
// noon. Everything the scene needs to know about the light — sky colours, how dark it is, whether the windows and
// street lamps are lit — is derived from it here.

import { clamp, lerp, mix, smooth } from './draw';

export type Light = {
  /** Top and bottom of the sky gradient. */
  skyTop: string;
  skyBottom: string;
  /** 0 is deep night, 1 is full daylight. Drives the night wash over the whole scene. */
  day: number;
  /** How strongly the lit things glow: windows, lamps, garland, the moon. */
  glow: number;
  /** Stars fade in below about 0.35 daylight. */
  stars: number;
  /** Colour and opacity of the wash laid over the scene at night. */
  wash: string;
  washAlpha: number;
  /** Sun or moon: where it is, and which one it is. */
  discX: number;
  discY: number;
  discR: number;
  discColor: string;
  moon: boolean;
};

// Keyframes around the clock. `at` is the time of day; the rest are the colours and levels at that moment, and the
// values in between are eased between them.
type Key = {
  at: number;
  skyTop: string;
  skyBottom: string;
  day: number;
  wash: string;
  washAlpha: number;
};

const keys: Key[] = [
  { at: 0.0, skyTop: '#050a1e', skyBottom: '#17264f', day: 0.04, wash: '#122048', washAlpha: 0.4 },
  { at: 0.17, skyTop: '#0a1330', skyBottom: '#3a3560', day: 0.1, wash: '#1a2350', washAlpha: 0.36 },
  { at: 0.26, skyTop: '#2a2b5c', skyBottom: '#e08a63', day: 0.4, wash: '#3b2b52', washAlpha: 0.3 },
  { at: 0.36, skyTop: '#5b8ec4', skyBottom: '#f0c9a0', day: 0.78, wash: '#6a5a6a', washAlpha: 0.14 },
  { at: 0.5, skyTop: '#6fa8d8', skyBottom: '#d9ecf7', day: 1.0, wash: '#8fa8c4', washAlpha: 0.06 },
  { at: 0.64, skyTop: '#5f93c6', skyBottom: '#f2d3ac', day: 0.8, wash: '#7a6a72', washAlpha: 0.14 },
  { at: 0.74, skyTop: '#3b4a86', skyBottom: '#f0925f', day: 0.42, wash: '#3a2c50', washAlpha: 0.3 },
  { at: 0.83, skyTop: '#141c46', skyBottom: '#5a3a63', day: 0.14, wash: '#1c2452', washAlpha: 0.34 },
  { at: 1.0, skyTop: '#050a1e', skyBottom: '#17264f', day: 0.04, wash: '#122048', washAlpha: 0.4 },
];

/** Everything about the light at a moment of the day. */
export function lightAt(t: number): Light {
  const time = ((t % 1) + 1) % 1;
  let below = keys[0] as Key;
  let above = keys[keys.length - 1] as Key;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i] as Key;
    const b = keys[i + 1] as Key;
    if (time >= a.at && time <= b.at) {
      below = a;
      above = b;
      break;
    }
  }
  const span = above.at - below.at || 1;
  const k = smooth(clamp((time - below.at) / span, 0, 1));

  const day = lerp(below.day, above.day, k);
  const night = 1 - day;

  // The sun rides an arc across the sky between about 0.25 and 0.75; the moon takes the other half.
  const isMoon = time < 0.22 || time > 0.8;
  const phase = isMoon ? (time > 0.5 ? (time - 0.8) / 0.42 : (time + 0.2) / 0.42) : (time - 0.22) / 0.58;
  const arc = Math.sin(clamp(phase, 0, 1) * Math.PI);

  return {
    skyTop: mix(below.skyTop, above.skyTop, k),
    skyBottom: mix(below.skyBottom, above.skyBottom, k),
    day,
    glow: clamp(night * 1.25, 0, 1),
    stars: clamp((night - 0.55) / 0.4, 0, 1),
    wash: mix(below.wash, above.wash, k),
    washAlpha: lerp(below.washAlpha, above.washAlpha, k),
    discX: lerp(0.08, 0.92, clamp(phase, 0, 1)),
    discY: lerp(0.42, 0.06, arc),
    discR: isMoon ? 26 : 34,
    discColor: isMoon ? '#f4f1e0' : mix('#ffd27a', '#fff6d8', day),
    moon: isMoon,
  };
}

/** A name for the time of day, for the HUD. */
export function timeName(t: number): string {
  const time = ((t % 1) + 1) % 1;
  const hour = time * 24;
  if (hour < 5) return 'Deep night';
  if (hour < 8) return 'First light';
  if (hour < 11) return 'Morning';
  if (hour < 15) return 'Midday';
  if (hour < 18) return 'Afternoon';
  if (hour < 20) return 'Dusk';
  if (hour < 23) return 'Night';
  return 'Late night';
}

/** The clock as it is shown in the corner: "21:40". */
export function clockText(t: number): string {
  const total = Math.round((((t % 1) + 1) % 1) * 24 * 60);
  const hours = Math.floor(total / 60) % 24;
  const minutes = total % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}