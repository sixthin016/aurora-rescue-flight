// The glacier valley: deterministic terrain, settlements, rings and camps.
// World units are metres. x east, z north, y up. The valley runs north.

export function hash2(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

function smoothNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function ridgeNoise(x, z) {
  let sum = 0, amp = 1, freq = 1;
  for (let i = 0; i < 4; i++) {
    const n = 1 - Math.abs(2 * smoothNoise(x * freq, z * freq) - 1);
    sum += n * n * amp;
    amp *= 0.52; freq *= 2.13;
  }
  return sum / 1.9;
}

// A frozen lake floor in the middle, glacier walls rising east and west.
export function terrainHeight(x, z) {
  const valley = Math.max(0, (Math.abs(x) - 540) / 1050);
  const walls = Math.pow(valley, 1.7) * 400;
  const mountains = ridgeNoise(x / 1500 + 7.3, z / 1500 - 2.1) * 330 * Math.min(1, valley + 0.10);
  const lake = smoothNoise(x / 260, z / 260) * 6;
  const moraine = smoothNoise(x / 90 + 31, z / 90) * 14 * Math.min(1, Math.abs(x) / 500);
  const northRise = Math.max(0, (z - 5200) / 2600) * 90;
  return lake + moraine + walls + mountains + northRise;
}

export function terrainKind(x, z, h) {
  if (Math.abs(x) < 400 && h < 26) return 'ice';
  if (h > 330) return 'rock';
  if (h > 120) return 'snowrock';
  return 'snow';
}

export const RUNWAY = { x: 0, z: 6400, length: 980, width: 64, heading: 0 };

export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) < RUNWAY.width / 2 &&
    Math.abs(z - RUNWAY.z) < RUNWAY.length / 2;
}

export function groundAt(x, z) {
  if (onRunway(x, z)) return terrainHeight(RUNWAY.x, RUNWAY.z) + 2;
  return terrainHeight(x, z);
}

// Slalom rings threaded down the frozen lake, alternating height and side.
export const RINGS = [
  { x: 0, y: 150, z: 900, r: 62 },
  { x: -190, y: 205, z: 1650, r: 58 },
  { x: 175, y: 135, z: 2400, r: 58 },
  { x: -150, y: 260, z: 3150, r: 54 },
  { x: 150, y: 170, z: 3900, r: 54 },
  { x: 0, y: 230, z: 4650, r: 60 },
];

export const CAMPS = {
  medkit: { x: -260, z: 3350, name: 'Camp Kestrel' },
  search: { x: 300, z: 4950, name: 'Camp Lumen' },
};

// Lit cabins of the rescue station village beside the ice runway.
export function villageHouses() {
  const houses = [];
  for (let i = 0; i < 26; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (150 + hash2(i, 3) * 190);
    const z = 5850 + i * 46 + hash2(i, 9) * 30;
    houses.push({ x, z, w: 26 + hash2(i, 5) * 20, h: 15 + hash2(i, 7) * 13, seed: i });
  }
  return houses;
}

// Pine stands scattered on the lower slopes, regenerated identically each run.
export function pineAt(gx, gz) {
  const r = hash2(gx * 3.7, gz * 5.1);
  if (r < 0.55) return null;
  const x = gx * 130 + (hash2(gx, gz) - 0.5) * 70;
  const z = gz * 130 + (hash2(gz, gx) - 0.5) * 70;
  if (Math.abs(x) < 430 || onRunway(x, z)) return null;
  const h = terrainHeight(x, z);
  if (h > 300) return null;
  return { x, z, h, size: 15 + r * 16 };
}

export function stars(count) {
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push({ a: hash2(i, 41) * Math.PI * 2, e: 0.12 + hash2(i, 43) * 1.25, s: 0.6 + hash2(i, 47) * 1.7, tw: hash2(i, 53) * 6.28 });
  }
  return out;
}
