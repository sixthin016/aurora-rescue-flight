// Aurora Rescue — Glacier Air Ambulance.
// Fly four rescue sorties over a polar glacier valley under the aurora.
import { Renderer } from './render3d.js';
import { drawHud, drawBanner } from './hud.js';
import { makeInput } from './input.js';
import { RescueAudio } from './audio.js';
import { SORTIES, objectiveFor, gradeFor, landingScore, dropScore } from './missions.js';
import { newPlane, stepFlight, stepCrate } from './flight-model.js';
import { RINGS, CAMPS, RUNWAY, groundAt } from './world.js';

const canvas = document.getElementById('sky');
const renderer = new Renderer(canvas);
const ctx = renderer.ctx;
const input = makeInput(canvas);
const audio = new RescueAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  phase: 'briefing', // briefing | flying | debrief | campaign
  sortieIndex: 0,
  sortie: SORTIES[0],
  plane: null,
  progress: null,
  crate: null,
  camera: 'chase',
  time: 0,
  message: '',
  messageUntil: 0,
  totalScore: 0,
  grades: [],
  prevZ: 0,
  stallBeep: 0,
};

function startSortie(index) {
  state.sortieIndex = index;
  state.sortie = SORTIES[index];
  const s = state.sortie.start;
  state.plane = newPlane(s.x, s.y, s.z, s.heading);
  state.progress = { rings: 0, score: 0, time: 0, dropped: false, done: false };
  state.crate = null;
  state.phase = 'briefing';
  state.prevZ = s.z;
}

function say(text, seconds = 3) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

function finishSortie(reason) {
  const grade = gradeFor(state.progress.score, state.sortie.par);
  state.grades[state.sortieIndex] = grade;
  state.totalScore += state.progress.score;
  state.phase = state.sortieIndex === SORTIES.length - 1 ? 'campaign' : 'debrief';
  state.finishReason = reason;
  audio.success();
}

function update(dt) {
  state.time += dt;
  const p = state.plane;
  const sortie = state.sortie;

  if (input.take('KeyM')) { audio.muted = !audio.muted; say(audio.muted ? 'Sound off' : 'Sound on', 1.4); }
  if (input.take('KeyC')) state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';

  if (state.phase === 'briefing') {
    if (input.take('Enter') || input.take('Space')) {
      audio.start();
      state.phase = 'flying';
      say(sortie.brief, 5);
    }
    audio.update(p, false);
    return;
  }
  if (state.phase === 'debrief' || state.phase === 'campaign') {
    if (input.take('Enter') || input.take('Space')) {
      if (state.phase === 'campaign') { state.totalScore = 0; state.grades = []; startSortie(0); }
      else startSortie(state.sortieIndex + 1);
    }
    audio.update(p, false);
    return;
  }

  // flying
  if (input.take('KeyF')) { p.flaps = p.flaps ? 0 : 1; say(p.flaps ? 'Flaps down — slower, draggier' : 'Flaps up', 1.6); }
  p.brake = input.pressed.has('KeyB') || heldBrake;
  if (input.take('KeyR')) { startSortie(state.sortieIndex); state.phase = 'flying'; return; }

  const beforeVy = p.vy;
  stepFlight(p, input, sortie.wind, dt, state.time);
  state.progress.time += dt;
  audio.update(p, true);
  if (p.stalled && state.time - state.stallBeep > 0.55) { audio.stall(); state.stallBeep = state.time; }

  if (sortie.id === 'slalom') {
    const ring = RINGS[state.progress.rings];
    if (ring && state.prevZ < ring.z && p.z >= ring.z) {
      const off = Math.hypot(p.x - ring.x, p.y - ring.y);
      if (off < ring.r) {
        const centre = off < ring.r * 0.38;
        const points = centre ? 320 : 180;
        state.progress.score += points;
        state.progress.rings++;
        audio.ring(centre);
        say(centre ? `CENTRE HIT +${points}` : `Ring clear +${points}`, 2.2);
        if (state.progress.rings >= RINGS.length) {
          state.progress.score += Math.max(0, Math.round((sortie.par - state.progress.time) * 6));
          state.progress.score += Math.round(p.fuel * 2 + p.hull * 2);
          finishSortie('All six rings threaded down the frozen lake.');
          return;
        }
      } else {
        say('Missed the ring — turn back and thread it', 2.6);
        state.progress.score = Math.max(0, state.progress.score - 40);
      }
    }
  }

  if (sortie.id === 'medkit') {
    if (input.take('Space') && !state.crate) {
      state.crate = {
        x: p.x, y: p.y - 4, z: p.z,
        vx: Math.sin(p.heading) * p.speed * 0.82,
        vz: Math.cos(p.heading) * p.speed * 0.82,
        vy: -2, swing: 0, landed: false,
      };
      state.progress.dropped = true;
      audio.drop();
      say('Crate away — watch the parachute drift', 3);
    }
    if (state.crate) {
      stepCrate(state.crate, sortie.wind, dt);
      if (state.crate.landed && !state.progress.done) {
        state.progress.done = true;
        const dist = Math.hypot(state.crate.x - CAMPS.medkit.x, state.crate.z - CAMPS.medkit.z);
        const points = dropScore(dist);
        state.progress.score += points + Math.round(p.fuel + p.hull);
        finishSortie(`Medkit landed ${Math.round(dist)} m from Camp Kestrel's flare.`);
        return;
      }
    }
  }

  if (sortie.id === 'search') {
    const dist = Math.hypot(p.x - CAMPS.search.x, p.z - CAMPS.search.z);
    const height = p.y - groundAt(p.x, p.z);
    if (dist < 120 && height < 95 && p.speed < 58 && !state.progress.done) {
      state.progress.done = true;
      const points = 520 + Math.round((95 - height) * 3) + Math.round((58 - p.speed) * 6);
      state.progress.score += points + Math.round(p.fuel + p.hull);
      audio.drop();
      finishSortie('Rescue pod away, right over the flare in the fog.');
      return;
    }
    if (dist < 260 && !state.progress.warned) {
      state.progress.warned = true;
      say('Flare below — slow down, get low, pass overhead', 3.4);
    }
  }

  if (sortie.id === 'landing') {
    const onStrip = Math.abs(p.x - RUNWAY.x) < RUNWAY.width / 2 &&
      Math.abs(p.z - RUNWAY.z) < RUNWAY.length / 2;
    if (p.grounded && onStrip && p.speed < 46 && !state.progress.done) {
      state.progress.done = true;
      const points = landingScore(p, beforeVy);
      state.progress.score += points + Math.round(p.fuel + p.hull);
      audio.thud();
      finishSortie(`Touchdown on the ice, sink ${Math.abs(beforeVy).toFixed(1)} m/s, ${Math.round(p.speed * 1.94)} kt.`);
      return;
    }
    if (p.grounded && !onStrip && p.speed > 30) say('That is glacier, not runway — climb away!', 2.4);
  }

  if (p.hull <= 0) {
    state.progress.score = Math.max(0, state.progress.score - 200);
    finishSortie('The airframe gave up. The valley keeps its secrets tonight.');
    return;
  }
  if (state.progress.time > sortie.par * 2.6) {
    finishSortie('Radio calls you home — the weather window is closing.');
    return;
  }
  state.prevZ = p.z;
}

let heldBrake = false;
addEventListener('keydown', (e) => { if (e.code === 'KeyB') heldBrake = true; });
addEventListener('keyup', (e) => { if (e.code === 'KeyB') heldBrake = false; });

function draw() {
  const objective = objectiveFor(state.sortie, state.progress);
  renderer.draw({ ...state, objective });
  drawHud(ctx, renderer.W, renderer.H, { ...state, objective });
  if (state.message && state.time < state.messageUntil && state.phase === 'flying') {
    ctx.textAlign = 'center';
    ctx.font = '800 24px system-ui';
    ctx.fillStyle = 'rgba(3,16,30,0.55)';
    const w = ctx.measureText(state.message).width + 44;
    ctx.beginPath(); ctx.roundRect(renderer.W / 2 - w / 2, renderer.H - 122, w, 42, 12); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.message, renderer.W / 2, renderer.H - 94);
  }
  if (state.phase === 'briefing') {
    drawBanner(ctx, renderer.W, renderer.H, 'AURORA RESCUE', [
      state.sortie.name,
      state.sortie.brief,
      '',
      'Arrows / A,D steer · W,S throttle · F flaps · B brake',
      'SPACE drop · C cockpit · drag mouse to steer · M sound',
      `Wind ${Math.round(state.sortie.wind.speed * 1.94)} kt · fuel and hull carry your score`,
    ], 'Press ENTER to fly');
  } else if (state.phase === 'debrief') {
    drawBanner(ctx, renderer.W, renderer.H, `GRADE ${state.grades[state.sortieIndex]}`, [
      state.finishReason,
      `${state.sortie.name} — ${state.progress.score} points in ${Math.floor(state.progress.time)}s`,
      `Fuel ${Math.round(state.plane.fuel)}% · Hull ${Math.round(state.plane.hull)}%`,
      `Campaign total ${state.totalScore}`,
    ], 'Press ENTER for the next sortie');
  } else if (state.phase === 'campaign') {
    drawBanner(ctx, renderer.W, renderer.H, 'VALLEY SAVED', [
      state.finishReason,
      `Grades ${state.grades.join(' · ')} — total ${state.totalScore} points`,
      'Every camp fed, every flare answered, home on the ice.',
    ], 'Press ENTER to fly the campaign again');
  }
}

// Deterministic stills for the entry screenshots: real game state, frozen time.
function poseForShot(name) {
  if (name === 'cover') {
    startSortie(0);
    Object.assign(state.plane, { x: -128, y: 152, z: 492, heading: 0.14, roll: -0.34, pitch: 0.05, speed: 74, throttle: 0.78 });
    state.progress.rings = 0;
    state.time = 4.2;
  } else if (name === 'drop') {
    startSortie(1);
    Object.assign(state.plane, { x: -120, y: 300, z: 2820, heading: -0.22, roll: 0.3, pitch: -0.04, speed: 58, throttle: 0.55 });
    state.crate = { x: -215, y: 190, z: 3160, vx: 4, vz: 30, vy: -8, swing: 1.2, landed: false };
    state.time = 9.6;
  } else if (name === 'search') {
    startSortie(2);
    Object.assign(state.plane, { x: 150, y: 268, z: 4280, heading: 0.22, roll: -0.22, pitch: -0.06, speed: 49, throttle: 0.48 });
    state.time = 15.3;
  } else if (name === 'landing') {
    startSortie(3);
    Object.assign(state.plane, { x: 18, y: 92, z: 5620, heading: -0.02, roll: 0.12, pitch: -0.05, speed: 47, throttle: 0.34, flaps: 1 });
    state.camera = 'cockpit';
    state.time = 21.8;
  }
  state.phase = 'flying';
  state.progress.score = name === 'cover' ? 0 : 640;
  state.progress.time = 38;
  state.message = '';
}

startSortie(0);
if (shot) {
  poseForShot(shot);
  draw();
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
