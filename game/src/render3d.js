// Pseudo-3D renderer: a heightfield glacier valley projected from a chase
// camera, aurora sky, lit village, rings, camps and the ice runway.
import { terrainHeight, terrainKind, villageHouses, pineAt, stars, RINGS, CAMPS, RUNWAY, groundAt } from './world.js';
import { drawChasePlane, drawCockpit } from './aircraft.js';

const HOUSES = villageHouses();
const STARS = stars(260);

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function css(c, alpha = 1) {
  return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = canvas.width;
    this.H = canvas.height;
  }

  camera(state) {
    const p = state.plane;
    const cockpit = state.camera === 'cockpit';
    const back = cockpit ? 0 : 46;
    const lift = cockpit ? 4 : 21;
    const pitch = p.pitch * (cockpit ? 0.85 : 0.34) + (cockpit ? 0 : 0.055);
    const fwd = [Math.sin(p.heading) * Math.cos(pitch), Math.sin(pitch), Math.cos(p.heading) * Math.cos(pitch)];
    const right = [Math.cos(p.heading), 0, -Math.sin(p.heading)];
    const up = [
      fwd[1] * right[2] - fwd[2] * right[1],
      fwd[2] * right[0] - fwd[0] * right[2],
      fwd[0] * right[1] - fwd[1] * right[0],
    ];
    const shake = p.shake * 0.5;
    return {
      x: p.x - fwd[0] * back + Math.sin(state.time * 31) * shake,
      y: p.y - fwd[1] * back + lift + Math.cos(state.time * 27) * shake,
      z: p.z - fwd[2] * back,
      fwd, right, up, focal: this.H * 0.94,
    };
  }

  project(cam, x, y, z) {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const cx = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2];
    const cy = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
    const cz = dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2];
    if (cz < 3) return null;
    return {
      x: this.W / 2 + (cx / cz) * cam.focal,
      y: this.H / 2 - (cy / cz) * cam.focal,
      z: cz, scale: cam.focal / cz,
    };
  }

  draw(state) {
    const { ctx, W, H } = this;
    const cam = this.camera(state);
    this.drawSky(state, cam);
    this.drawTerrain(state, cam);
    this.drawRunway(state, cam);
    this.drawObjects(state, cam);
    if (state.sortie.id === 'search') this.drawSearchlight(state, cam);
    if (state.crate) this.drawCrate(state, cam);
    this.drawSnow(state);
    if (state.camera === 'cockpit') drawCockpit(ctx, W, H, state.plane, state.time);
    else drawChasePlane(ctx, W, H, state.plane, state.time);
    if (state.sortie.fog > 0) {
      const g = ctx.createLinearGradient(0, H * 0.3, 0, H);
      g.addColorStop(0, `rgba(190,215,235,${state.sortie.fog * 0.55})`);
      g.addColorStop(1, `rgba(190,215,235,${state.sortie.fog * 0.18})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(2,8,18,0.42)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
  }

  drawSky(state, cam) {
    const { ctx, W, H } = this;
    const night = state.sortie.night;
    const top = mix([38, 92, 150], [3, 12, 34], night);
    const horizon = mix([168, 216, 240], [28, 74, 110], night);
    const g = ctx.createLinearGradient(0, 0, 0, H * 0.72);
    g.addColorStop(0, css(top));
    g.addColorStop(0.62, css(mix(top, horizon, 0.55)));
    g.addColorStop(1, css(horizon));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // stars wheeling with heading
    for (const star of STARS) {
      let rel = star.a - state.plane.heading;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      if (Math.abs(rel) > 1.15) continue;
      const x = W / 2 + Math.tan(rel) * cam.focal;
      const y = H / 2 - Math.tan(star.e - state.plane.pitch * 0.5) * cam.focal * 0.72;
      if (y < 0 || y > H * 0.66) continue;
      const tw = 0.55 + 0.45 * Math.sin(state.time * 2.4 + star.tw);
      ctx.fillStyle = `rgba(255,255,255,${(0.25 + night * 0.75) * tw})`;
      ctx.beginPath(); ctx.arc(x, y, star.s, 0, 7); ctx.fill();
    }

    // aurora curtains: three flowing ribbons, brighter on the night sorties
    const ribbons = [
      { base: 0.10, amp: 46, colour: '64,255,190', width: 92 },
      { base: 0.17, amp: 60, colour: '64,200,255', width: 70 },
      { base: 0.24, amp: 38, colour: '168,120,255', width: 52 },
    ];
    ribbons.forEach((ribbon, ri) => {
      ctx.beginPath();
      for (let x = -40; x <= W + 40; x += 26) {
        const wave = Math.sin(x * 0.004 + state.time * 0.35 + ri * 2.1) * ribbon.amp
          + Math.sin(x * 0.011 - state.time * 0.22 + ri) * ribbon.amp * 0.36;
        const y = H * ribbon.base + wave + Math.sin(state.plane.heading + ri) * 18;
        if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = W + 40; x >= -40; x -= 26) {
        const wave = Math.sin(x * 0.004 + state.time * 0.35 + ri * 2.1) * ribbon.amp
          + Math.sin(x * 0.011 - state.time * 0.22 + ri) * ribbon.amp * 0.36;
        ctx.lineTo(x, H * ribbon.base + wave + ribbon.width + Math.sin(x * 0.02 + state.time) * 12);
      }
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, H * ribbon.base - 40, 0, H * ribbon.base + ribbon.width + 60);
      grad.addColorStop(0, `rgba(${ribbon.colour},0)`);
      grad.addColorStop(0.45, `rgba(${ribbon.colour},${0.20 + night * 0.34})`);
      grad.addColorStop(1, `rgba(${ribbon.colour},0)`);
      ctx.fillStyle = grad;
      ctx.fill();
    });

    // moon with halo
    const moonRel = 0.72 - state.plane.heading;
    const mx = W / 2 + Math.tan(moonRel) * cam.focal;
    if (mx > -90 && mx < W + 90) {
      const halo = ctx.createRadialGradient(mx, 96, 8, mx, 96, 92);
      halo.addColorStop(0, 'rgba(240,248,255,0.55)');
      halo.addColorStop(1, 'rgba(240,248,255,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(mx - 96, 0, 192, 196);
      ctx.fillStyle = '#f4f9ff';
      ctx.beginPath(); ctx.arc(mx, 96, 27, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(180,205,230,0.65)';
      ctx.beginPath(); ctx.arc(mx - 9, 88, 6, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + 8, 104, 4.5, 0, 7); ctx.fill();
    }
  }

  drawTerrain(state, cam) {
    const { ctx } = this;
    const p = state.plane;
    const sinH = Math.sin(p.heading), cosH = Math.cos(p.heading);
    const rows = [];
    for (let i = 0; i < 30; i++) rows.push(26 * Math.pow(1.19, i));
    const cols = 27;
    const fogColour = mix([168, 216, 240], [34, 82, 118], state.sortie.night);
    const palette = {
      ice: [126, 199, 232], snow: [238, 248, 255],
      snowrock: [168, 196, 222], rock: [74, 96, 128],
    };
    const nightDim = 1 - state.sortie.night * 0.42;
    const grid = rows.map((dist) => {
      const row = [];
      for (let c = 0; c <= cols; c++) {
        const lat = (c / cols - 0.5) * 2 * (dist * 1.25 + 90);
        const wx = cam.x + sinH * dist + cosH * lat;
        const wz = cam.z + cosH * dist - sinH * lat;
        const h = terrainHeight(wx, wz);
        row.push({ wx, wz, h, pt: this.project(cam, wx, h, wz) });
      }
      return row;
    });
    for (let r = rows.length - 2; r >= 0; r--) {
      for (let c = 0; c < cols; c++) {
        const a = grid[r][c], b = grid[r][c + 1], d = grid[r + 1][c + 1], e = grid[r + 1][c];
        if (!a.pt || !b.pt || !d.pt || !e.pt) continue;
        const h = (a.h + b.h + d.h + e.h) / 4;
        const kind = terrainKind((a.wx + d.wx) / 2, (a.wz + d.wz) / 2, h);
        const slope = Math.min(1, Math.abs(b.h - a.h) / 46 + Math.abs(e.h - a.h) / 60);
        let colour = palette[kind].map((v) => v * nightDim * (1 - slope * 0.20));
        if (kind === 'ice') {
          const crack = Math.sin(a.wx * 0.05) * Math.sin(a.wz * 0.037);
          if (crack > 0.92) colour = colour.map((v) => v * 0.86);
        }
        const fogT = Math.min(1, rows[r] / 2900) * (0.45 + state.sortie.fog * 0.55);
        colour = mix(colour, fogColour, fogT);
        ctx.beginPath();
        ctx.moveTo(a.pt.x, a.pt.y); ctx.lineTo(b.pt.x, b.pt.y);
        ctx.lineTo(d.pt.x, d.pt.y); ctx.lineTo(e.pt.x, e.pt.y);
        ctx.closePath();
        ctx.fillStyle = css(colour);
        ctx.fill();
      }
    }
  }

  quad(cam, pts, fill) {
    const projected = pts.map(([x, y, z]) => this.project(cam, x, y, z));
    if (projected.some((pt) => !pt)) return;
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(projected[0].x, projected[0].y);
    for (let i = 1; i < projected.length; i++) ctx.lineTo(projected[i].x, projected[i].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  drawRunway(state, cam) {
    const { ctx } = this;
    const y = groundAt(RUNWAY.x, RUNWAY.z) + 0.6;
    const hw = RUNWAY.width / 2, hl = RUNWAY.length / 2;
    this.quad(cam, [
      [RUNWAY.x - hw, y, RUNWAY.z - hl], [RUNWAY.x + hw, y, RUNWAY.z - hl],
      [RUNWAY.x + hw, y, RUNWAY.z + hl], [RUNWAY.x - hw, y, RUNWAY.z + hl],
    ], 'rgba(52,74,96,0.92)');
    // centreline dashes and threshold bars
    for (let i = 0; i < 12; i++) {
      const z = RUNWAY.z - hl + 60 + i * 78;
      this.quad(cam, [[-2.4, y + 0.3, z], [2.4, y + 0.3, z], [2.4, y + 0.3, z + 34], [-2.4, y + 0.3, z + 34]], 'rgba(255,255,255,0.9)');
    }
    for (let i = -2; i <= 2; i++) {
      this.quad(cam, [[i * 11 - 3, y + 0.3, RUNWAY.z - hl + 8], [i * 11 + 3, y + 0.3, RUNWAY.z - hl + 8],
        [i * 11 + 3, y + 0.3, RUNWAY.z - hl + 52], [i * 11 - 3, y + 0.3, RUNWAY.z - hl + 52]], 'rgba(255,255,255,0.95)');
    }
    // edge lights, amber, pulsing toward the threshold
    for (let i = 0; i <= 16; i++) {
      const z = RUNWAY.z - hl + i * (RUNWAY.length / 16);
      for (const side of [-1, 1]) {
        const pt = this.project(cam, RUNWAY.x + side * (hw + 7), y + 2, z);
        if (!pt) continue;
        const pulse = 0.65 + 0.35 * Math.sin(state.time * 4 - i * 0.7);
        ctx.fillStyle = `rgba(255,190,80,${pulse})`;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(1.6, pt.scale * 1.5), 0, 7); ctx.fill();
      }
    }
    // PAPI-style glide lights beside the threshold
    const sink = state.plane.vy;
    for (let i = 0; i < 4; i++) {
      const pt = this.project(cam, RUNWAY.x - hw - 26 - i * 9, y + 3, RUNWAY.z - hl + 130);
      if (!pt) continue;
      ctx.fillStyle = i < 2 + Math.round(-sink / 3) ? '#ff5252' : '#ffffff';
      ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(2, pt.scale * 1.8), 0, 7); ctx.fill();
    }
  }

  drawObjects(state, cam) {
    const p = state.plane;
    const items = [];
    for (const house of HOUSES) items.push({ kind: 'house', ...house, dist: Math.hypot(house.x - p.x, house.z - p.z) });
    const gx0 = Math.floor((p.x - 1500) / 130), gx1 = Math.floor((p.x + 1500) / 130);
    const gz0 = Math.floor((p.z - 200) / 130), gz1 = Math.floor((p.z + 2600) / 130);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const pine = pineAt(gx, gz);
        if (pine) items.push({ kind: 'pine', ...pine, dist: Math.hypot(pine.x - p.x, pine.z - p.z) });
      }
    }
    for (const [key, camp] of Object.entries(CAMPS)) {
      items.push({ kind: 'camp', key, ...camp, dist: Math.hypot(camp.x - p.x, camp.z - p.z) });
    }
    if (state.sortie.id === 'slalom') {
      RINGS.forEach((ring, i) => items.push({ kind: 'ring', ring, index: i, dist: Math.hypot(ring.x - p.x, ring.z - p.z) }));
    }
    items.sort((a, b) => b.dist - a.dist);
    for (const item of items) {
      if (item.dist > 3200) continue;
      if (item.kind === 'house') this.drawHouse(state, cam, item);
      else if (item.kind === 'pine') this.drawPine(cam, item);
      else if (item.kind === 'camp') this.drawCamp(state, cam, item);
      else this.drawRing(state, cam, item.ring, item.index);
    }
  }

  drawHouse(state, cam, house) {
    const base = terrainHeight(house.x, house.z);
    const w = house.w / 2, h = house.h;
    this.quad(cam, [[house.x - w, base - 6, house.z], [house.x + w, base - 6, house.z],
      [house.x + w, base + h, house.z], [house.x - w, base + h, house.z]], '#6b4a30');
    this.quad(cam, [[house.x - w - 5, base + h, house.z - 8], [house.x + w + 5, base + h, house.z - 8],
      [house.x + w * 0.55, base + h + h * 0.62, house.z + 4], [house.x - w * 0.55, base + h + h * 0.62, house.z + 4]], '#f2f8fd');
    this.quad(cam, [[house.x - w - 5, base + h, house.z - 8], [house.x + w + 5, base + h, house.z - 8],
      [house.x + w + 5, base + h - 3, house.z - 8], [house.x - w - 5, base + h - 3, house.z - 8]], '#8a3b2e');
    const win = this.project(cam, house.x, base + h * 0.5, house.z - 1);
    if (win) {
      this.ctx.fillStyle = 'rgba(255,205,110,0.95)';
      const s = Math.max(1.5, win.scale * 3.2);
      this.ctx.fillRect(win.x - s, win.y - s * 0.7, s * 2, s * 1.4);
    }
  }

  drawPine(cam, pine) {
    const top = this.project(cam, pine.x, pine.h + pine.size, pine.z);
    const left = this.project(cam, pine.x - pine.size * 0.34, pine.h, pine.z);
    const right = this.project(cam, pine.x + pine.size * 0.34, pine.h, pine.z);
    if (!top || !left || !right) return;
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y); ctx.lineTo(top.x, top.y); ctx.lineTo(right.x, right.y);
    ctx.closePath();
    ctx.fillStyle = '#173d33';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo((left.x + top.x) / 2, (left.y + top.y) / 2);
    ctx.lineTo(top.x, top.y);
    ctx.lineTo((right.x + top.x) / 2, (right.y + top.y) / 2);
    ctx.closePath();
    ctx.fillStyle = 'rgba(235,246,252,0.75)';
    ctx.fill();
  }

  drawCamp(state, cam, camp) {
    const { ctx } = this;
    const base = terrainHeight(camp.x, camp.z);
    // orange tents
    for (const off of [[-26, 0], [8, -18], [30, 14]]) {
      const x = camp.x + off[0], z = camp.z + off[1];
      const b = terrainHeight(x, z);
      this.quad(cam, [[x - 13, b, z], [x + 13, b, z], [x, b + 15, z]], '#e86a2a');
      this.quad(cam, [[x - 5, b, z - 1], [x + 5, b, z - 1], [x, b + 10, z - 1]], '#7a3410');
    }
    // flare: bright core, halo and a light pillar readable through fog
    const flare = this.project(cam, camp.x, base + 7, camp.z);
    const top = this.project(cam, camp.x, base + 190, camp.z);
    if (flare && top) {
      const flicker = 0.75 + Math.sin(state.time * 11 + camp.x) * 0.25;
      const grad = ctx.createLinearGradient(flare.x, flare.y, top.x, top.y);
      grad.addColorStop(0, `rgba(255,120,70,${0.5 * flicker})`);
      grad.addColorStop(1, 'rgba(255,120,70,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(3, flare.scale * 5);
      ctx.beginPath(); ctx.moveTo(flare.x, flare.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      const halo = ctx.createRadialGradient(flare.x, flare.y, 1, flare.x, flare.y, Math.max(18, flare.scale * 34));
      halo.addColorStop(0, `rgba(255,190,120,${0.9 * flicker})`);
      halo.addColorStop(1, 'rgba(255,120,70,0)');
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(flare.x, flare.y, Math.max(18, flare.scale * 34), 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath(); ctx.arc(flare.x, flare.y, Math.max(2.4, flare.scale * 2.6), 0, 7); ctx.fill();
    }
  }

  drawRing(state, cam, ring, index) {
    const { ctx } = this;
    const active = state.sortie.id === 'slalom' && index === state.progress.rings;
    const done = state.sortie.id === 'slalom' && index < state.progress.rings;
    const pts = [];
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const pt = this.project(cam, ring.x + Math.cos(a) * ring.r, ring.y + Math.sin(a) * ring.r, ring.z);
      if (!pt) return;
      pts.push(pt);
    }
    ctx.beginPath();
    pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.strokeStyle = done ? 'rgba(94,234,212,0.35)' : active ? '#ffd166' : 'rgba(255,209,102,0.55)';
    ctx.lineWidth = Math.max(2, pts[0].scale * (active ? 3.4 : 2.2));
    if (active) { ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 18; }
    ctx.stroke();
    ctx.shadowBlur = 0;
    // chevrons pointing through the active ring
    if (active) {
      const c = this.project(cam, ring.x, ring.y, ring.z);
      if (c) {
        ctx.fillStyle = '#ffd166';
        ctx.font = `900 ${Math.max(15, c.scale * 17)}px system-ui`;
        ctx.textAlign = 'center';
        ctx.fillText('››', c.x, c.y + c.scale * 6);
      }
    }
  }

  drawSearchlight(state, cam) {
    const p = state.plane;
    const ahead = 330;
    const tx = p.x + Math.sin(p.heading) * ahead;
    const tz = p.z + Math.cos(p.heading) * ahead;
    const ty = groundAt(tx, tz);
    const origin = this.project(cam, p.x, p.y - 3, p.z);
    const hit = this.project(cam, tx, ty, tz);
    if (!origin || !hit) return;
    const { ctx } = this;
    const grad = ctx.createLinearGradient(origin.x, origin.y, hit.x, hit.y);
    grad.addColorStop(0, 'rgba(255,244,200,0.34)');
    grad.addColorStop(1, 'rgba(255,244,200,0.05)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.lineTo(hit.x - hit.scale * 46, hit.y);
    ctx.lineTo(hit.x + hit.scale * 46, hit.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,246,210,0.30)';
    ctx.beginPath();
    ctx.ellipse(hit.x, hit.y, hit.scale * 52, hit.scale * 15, 0, 0, 7);
    ctx.fill();
  }

  drawCrate(state, cam) {
    const crate = state.crate;
    const pt = this.project(cam, crate.x, crate.y, crate.z);
    if (!pt) return;
    const { ctx } = this;
    const s = Math.max(3, pt.scale * 4.4);
    if (!crate.landed) {
      const sway = Math.sin(crate.swing) * s * 0.7;
      ctx.fillStyle = '#ff8c42';
      ctx.beginPath();
      ctx.arc(pt.x + sway, pt.y - s * 2.5, s * 2.1, Math.PI, 0);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1, s * 0.16);
      for (const off of [-1.7, 0, 1.7]) {
        ctx.beginPath();
        ctx.moveTo(pt.x + sway + off * s, pt.y - s * 2.5);
        ctx.lineTo(pt.x, pt.y - s * 0.4);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#f4f8fc';
    ctx.fillRect(pt.x - s, pt.y - s * 0.7, s * 2, s * 1.4);
    ctx.fillStyle = '#c62f3b';
    ctx.fillRect(pt.x - s * 0.22, pt.y - s * 0.62, s * 0.44, s * 1.24);
    ctx.fillRect(pt.x - s * 0.62, pt.y - s * 0.22, s * 1.24, s * 0.44);
  }

  drawSnow(state) {
    const { ctx, W, H } = this;
    const amount = 40 + state.sortie.fog * 130;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < amount; i++) {
      const speed = 26 + (i % 7) * 9;
      const x = ((i * 173.3 + state.time * (speed + state.plane.speed * 0.7)) % (W + 60)) - 30;
      const y = ((i * 97.7 + state.time * speed * 1.7) % (H + 40)) - 20;
      ctx.beginPath();
      ctx.arc(x, y, 0.8 + (i % 3) * 0.7, 0, 7);
      ctx.fill();
    }
  }
}
