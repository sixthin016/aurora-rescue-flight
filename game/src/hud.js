// Lit instruments: big altitude / speed / heading readouts, an attitude ball,
// fuel and hull bars, a valley minimap and the objective pointer.
import { headingDeg, compass, stallSpeed } from './flight-model.js';
import { RUNWAY, RINGS, CAMPS } from './world.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(4,18,32,0.62)';
  ctx.strokeStyle = 'rgba(130,220,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
}

function readout(ctx, x, y, label, value, unit, warn) {
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(170,225,255,0.85)';
  ctx.font = '700 13px system-ui';
  ctx.fillText(label, x, y);
  ctx.fillStyle = warn ? '#ff6b6b' : '#ffffff';
  ctx.font = '800 30px system-ui';
  ctx.fillText(value, x, y + 30);
  const w = ctx.measureText(value).width;
  ctx.fillStyle = 'rgba(170,225,255,0.8)';
  ctx.font = '700 14px system-ui';
  ctx.fillText(unit, x + w + 6, y + 30);
}

function bar(ctx, x, y, w, frac, colour, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 10, 5); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, Math.min(1, frac)) * w, 10, 5); ctx.fill();
  ctx.fillStyle = 'rgba(200,235,255,0.9)';
  ctx.font = '700 11px system-ui'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 4);
}

export function drawHud(ctx, W, H, state) {
  const { plane, sortie, progress, objective, time } = state;
  const alt = Math.max(0, Math.round(plane.y * 3.28));
  const spd = Math.round(plane.speed * 1.94);
  const hdg = Math.round(headingDeg(plane));

  panel(ctx, 18, 16, 252, 122);
  readout(ctx, 34, 40, 'ALTITUDE', String(alt), 'ft');
  readout(ctx, 34, 92, 'AIRSPEED', String(spd), 'kt', plane.stalled);

  panel(ctx, W - 270, 16, 252, 122);
  readout(ctx, W - 254, 40, 'HEADING', String(hdg).padStart(3, '0') + '°', compass(hdg));
  ctx.fillStyle = 'rgba(170,225,255,0.9)';
  ctx.font = '700 14px system-ui'; ctx.textAlign = 'left';
  const windKt = Math.round(sortie.wind.speed * 1.94);
  ctx.fillText(`WIND ${windKt} kt   THR ${Math.round(plane.throttle * 100)}%${plane.flaps ? '   FLAPS' : ''}`, W - 254, 92);
  bar(ctx, W - 254, 118, 104, plane.fuel / 100, plane.fuel < 22 ? '#ff6b6b' : '#ffd166', 'FUEL');
  bar(ctx, W - 132, 118, 104, plane.hull / 100, plane.hull < 35 ? '#ff6b6b' : '#5eead4', 'HULL');

  // attitude ball
  const ax = W / 2, ay = 74, ar = 46;
  ctx.save();
  ctx.beginPath(); ctx.arc(ax, ay, ar, 0, 7); ctx.clip();
  ctx.translate(ax, ay); ctx.rotate(-plane.roll);
  ctx.translate(0, plane.pitch * 90);
  ctx.fillStyle = '#2b7fb8'; ctx.fillRect(-70, -90, 140, 90);
  ctx.fillStyle = '#e8f2f8'; ctx.fillRect(-70, 0, 140, 90);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-70, -1.5, 140, 3);
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,230,255,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ax, ay, ar, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ax - 30, ay); ctx.lineTo(ax - 9, ay); ctx.lineTo(ax, ay + 8);
  ctx.lineTo(ax + 9, ay); ctx.lineTo(ax + 30, ay);
  ctx.stroke();

  // mission strip
  panel(ctx, W / 2 - 300, H - 64, 600, 48);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 19px system-ui';
  ctx.fillText(sortie.name.toUpperCase(), W / 2, H - 38);
  ctx.fillStyle = 'rgba(190,232,255,0.92)';
  ctx.font = '600 14px system-ui';
  ctx.fillText(`${objective.label}   ·   SCORE ${progress.score}   ·   ${Math.floor(progress.time)}s`, W / 2, H - 18);

  if (plane.stalled && (time % 0.7) < 0.45) {
    ctx.fillStyle = '#ff5252';
    ctx.font = '900 34px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('STALL — NOSE DOWN, ADD POWER', W / 2, 168);
  }
  if (plane.fuel < 18 && (time % 1) < 0.6) {
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 20px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL', W / 2, 198);
  }
  drawMinimap(ctx, W, H, state);
  drawObjectiveArrow(ctx, W, H, state);
}

function drawMinimap(ctx, W, H, state) {
  const { plane, objective } = state;
  const x = 18, y = H - 196, w = 132, h = 172;
  panel(ctx, x, y, w, h);
  const px = (wx) => x + w / 2 + wx / 26;
  const pz = (wz) => y + h - 12 - (wz + 600) / 46;
  ctx.strokeStyle = 'rgba(150,220,255,0.5)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(px(0), pz(-600)); ctx.lineTo(px(0), pz(7200)); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(px(RUNWAY.x) - 3, pz(RUNWAY.z) - 10, 6, 20);
  ctx.fillStyle = '#5eead4';
  for (const ring of RINGS) { ctx.beginPath(); ctx.arc(px(ring.x), pz(ring.z), 3, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#ff8fa3';
  for (const camp of Object.values(CAMPS)) { ctx.beginPath(); ctx.arc(px(camp.x), pz(camp.z), 4, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px(objective.x), pz(objective.z), 5 + Math.sin(state.time * 5) * 1.5, 0, 7); ctx.fill();
  ctx.save();
  ctx.translate(px(plane.x), pz(plane.z));
  ctx.rotate(plane.heading);
  ctx.fillStyle = '#ff4757';
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5, 6); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(190,232,255,0.9)';
  ctx.font = '700 11px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('GLACIER VALLEY', x + 10, y + 18);
}

function drawObjectiveArrow(ctx, W, H, state) {
  const { plane, objective } = state;
  const dx = objective.x - plane.x, dz = objective.z - plane.z;
  const dist = Math.hypot(dx, dz);
  let rel = Math.atan2(dx, dz) - plane.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const ax = W / 2 + Math.sin(rel) * 210;
  const ay = 150 + Math.abs(Math.sin(rel)) * 26;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(rel);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(11, 12); ctx.lineTo(0, 5); ctx.lineTo(-11, 12);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 16px system-ui'; ctx.textAlign = 'center';
  ctx.fillText(`${objective.label} · ${Math.round(dist)} m`, ax, ay + 34);
}

export function drawBanner(ctx, W, H, title, lines, footer) {
  ctx.fillStyle = 'rgba(3,14,26,0.58)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 420, H / 2 - 190, 840, 380);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 46px system-ui';
  ctx.fillText(title, W / 2, H / 2 - 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 21px system-ui';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, H / 2 - 62 + i * 34));
  ctx.fillStyle = '#5eead4';
  ctx.font = '800 22px system-ui';
  ctx.fillText(footer, W / 2, H / 2 + 148);
}
