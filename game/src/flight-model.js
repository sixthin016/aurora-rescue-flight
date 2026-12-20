// Arcade flight model with real decisions: throttle, stall, flaps, wind,
// fuel burn and hull damage all trade against each other.
import { groundAt } from './world.js';

export const DEG = Math.PI / 180;

export function newPlane(x, y, z, heading) {
  return {
    x, y, z, heading, pitch: 0, roll: 0,
    speed: 62, throttle: 0.62, flaps: 0, brake: false,
    fuel: 100, hull: 100, vy: 0, stalled: false, grounded: false,
    prop: 0, shake: 0,
  };
}

export function stallSpeed(plane) {
  return 34 - plane.flaps * 7 + Math.abs(plane.roll) * 6;
}

// Wind per sortie: direction the air moves toward, strength in m/s, gustiness.
export function stepFlight(plane, input, wind, dt, time) {
  const p = plane;
  if (input.throttleUp) p.throttle = Math.min(1, p.throttle + dt * 0.55);
  if (input.throttleDown) p.throttle = Math.max(0, p.throttle - dt * 0.55);

  const rollTarget = (input.left ? -0.95 : 0) + (input.right ? 0.95 : 0) + input.mouseRoll * 0.8;
  const pitchTarget = (input.up ? 0.34 : 0) + (input.down ? -0.38 : 0) + input.mousePitch * 0.3;
  const authority = Math.min(1, p.speed / 55);
  p.roll += (rollTarget - p.roll) * Math.min(1, dt * (2.2 + authority * 2.4));
  p.pitch += (pitchTarget - p.pitch) * Math.min(1, dt * (1.7 + authority * 1.8));

  p.stalled = p.speed < stallSpeed(p) && !p.grounded;
  if (p.stalled) p.pitch -= dt * 0.55; // nose drops until speed returns

  const thrust = p.throttle * 30;
  const drag = 0.0042 * p.speed * p.speed * (1 + p.flaps * 0.55) + (p.brake ? 7 : 0);
  const gravityAlongPath = -Math.sin(p.pitch) * 17;
  p.speed = Math.max(0, p.speed + (thrust - drag + gravityAlongPath) * dt);
  if (p.fuel <= 0) p.speed = Math.max(0, p.speed - dt * 3.2);
  p.fuel = Math.max(0, p.fuel - dt * (0.16 + p.throttle * p.throttle * 0.85));

  p.heading += Math.tan(p.roll) * (9.81 / Math.max(28, p.speed)) * dt * 2.35;
  const climb = Math.sin(p.pitch) * p.speed * (p.stalled ? 0.25 : 1);
  p.vy = climb - (p.stalled ? 9 : 0) + Math.sin(time * 1.7 + p.x * 0.004) * wind.gust * 1.6;

  const gust = Math.sin(time * 0.9) * wind.gust + Math.sin(time * 2.3 + 1.7) * wind.gust * 0.5;
  const windX = Math.sin(wind.dir) * (wind.speed + gust);
  const windZ = Math.cos(wind.dir) * (wind.speed + gust);
  p.x += (Math.sin(p.heading) * Math.cos(p.pitch) * p.speed + windX) * dt;
  p.z += (Math.cos(p.heading) * Math.cos(p.pitch) * p.speed + windZ) * dt;
  p.y += p.vy * dt;
  p.prop += dt * (4 + p.throttle * 46);
  p.shake = Math.max(0, p.shake - dt * 2.4) + (p.stalled ? dt * 1.4 : 0) + wind.gust * dt * 0.25;

  const ground = groundAt(p.x, p.z);
  p.grounded = false;
  if (p.y <= ground + 3) {
    p.y = ground + 3;
    p.grounded = true;
    if (p.vy < -7.5) p.hull = Math.max(0, p.hull + (p.vy + 7.5) * 4.5);
    if (Math.abs(p.roll) > 0.55 && p.speed > 26) p.hull = Math.max(0, p.hull - dt * 26);
    p.pitch *= 0.86;
    if (p.brake || p.throttle < 0.12) p.speed = Math.max(0, p.speed - dt * 13);
  }
  if (p.y > 1500) p.y = 1500;
  return p;
}

export function headingDeg(plane) {
  return ((plane.heading / DEG) % 360 + 360) % 360;
}

export function compass(deg) {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return names[Math.round(deg / 45) % 8];
}

// A dropped crate: parachute drag, wind drift, then a soft snow landing.
export function stepCrate(crate, wind, dt) {
  if (crate.landed) return crate;
  crate.vy = Math.max(crate.vy - dt * 14, -8.5);
  crate.vx += (Math.sin(wind.dir) * wind.speed - crate.vx) * dt * 0.55;
  crate.vz += (Math.cos(wind.dir) * wind.speed - crate.vz) * dt * 0.55;
  crate.x += crate.vx * dt;
  crate.z += crate.vz * dt;
  crate.y += crate.vy * dt;
  crate.swing += dt * 2.1;
  const ground = groundAt(crate.x, crate.z);
  if (crate.y <= ground + 1.5) {
    crate.y = ground + 1.5;
    crate.landed = true;
  }
  return crate;
}
