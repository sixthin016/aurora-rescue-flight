// Four rescue sorties over one glacier valley, each a different skill:
// precision threading, a wind-blown drop, a low search pass, a crosswind landing.
import { RINGS, CAMPS, RUNWAY } from './world.js';

export const SORTIES = [
  {
    id: 'slalom', name: 'Sortie 1 — Aurora Slalom',
    brief: 'Thread all 6 rescue rings down the frozen lake. Centre hits pay double.',
    wind: { dir: 0.6, speed: 2.5, gust: 0.4 }, fog: 0, night: 0.35,
    start: { x: 0, y: 170, z: -420, heading: 0 }, par: 95,
  },
  {
    id: 'medkit', name: 'Sortie 2 — Medkit Drop',
    brief: 'Camp Kestrel is snowed in. Press SPACE upwind and float the crate onto their flare.',
    wind: { dir: 1.9, speed: 7.5, gust: 1.1 }, fog: 0.15, night: 0.5,
    start: { x: 240, y: 330, z: 2050, heading: -0.35 }, par: 80,
  },
  {
    id: 'search', name: 'Sortie 3 — Searchlight Rescue',
    brief: 'Fog has swallowed Camp Lumen. Follow the flare, pass low and slow overhead to drop the pod.',
    wind: { dir: -0.8, speed: 4.5, gust: 1.6 }, fog: 0.72, night: 0.9,
    start: { x: -320, y: 380, z: 3500, heading: 0.3 }, par: 90,
  },
  {
    id: 'landing', name: 'Sortie 4 — Crosswind Ice Landing',
    brief: 'Bring her home: land northbound on the lit ice runway. Gentle sink, wings level, slow.',
    wind: { dir: 1.45, speed: 8.5, gust: 1.9 }, fog: 0.08, night: 0.62,
    start: { x: 520, y: 460, z: 4300, heading: -0.28 }, par: 85,
  },
];

export function objectiveFor(sortie, progress) {
  if (sortie.id === 'slalom') {
    const ring = RINGS[Math.min(progress.rings, RINGS.length - 1)];
    return { x: ring.x, y: ring.y, z: ring.z, label: `RING ${Math.min(progress.rings + 1, 6)}/6` };
  }
  if (sortie.id === 'medkit') return { ...CAMPS.medkit, y: 40, label: 'CAMP KESTREL' };
  if (sortie.id === 'search') return { ...CAMPS.search, y: 40, label: 'FLARE — CAMP LUMEN' };
  return { x: RUNWAY.x, y: 30, z: RUNWAY.z - 260, label: 'ICE RUNWAY' };
}

export function gradeFor(score, par) {
  if (score >= par * 11) return 'S';
  if (score >= par * 8.5) return 'A';
  if (score >= par * 6) return 'B';
  if (score >= par * 3.5) return 'C';
  return 'D';
}

export function landingScore(plane, sinkRate) {
  let score = 600;
  score -= Math.abs(plane.x - RUNWAY.x) * 7;
  score -= Math.max(0, -sinkRate - 2.2) * 95;
  score -= Math.max(0, plane.speed - 42) * 11;
  score -= Math.abs(plane.roll) * 420;
  const headingError = Math.abs(((plane.heading % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
  score -= headingError * 260;
  return Math.max(60, Math.round(score));
}

export function dropScore(distance) {
  if (distance < 26) return 900;
  if (distance < 60) return 650;
  if (distance < 120) return 420;
  if (distance < 220) return 220;
  return 60;
}
