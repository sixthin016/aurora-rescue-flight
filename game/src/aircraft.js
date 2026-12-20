// The rescue ski-plane, drawn as a built machine: riveted fuselage, red-cross
// tail, spinning prop, ski struts, blinking beacon and lit cockpit glass.
function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawChasePlane(ctx, W, H, plane, time) {
  const cx = W / 2, cy = H * 0.60 + Math.sin(time * 2.1) * 3;
  const s = H / 720;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.82);
  ctx.scale(s, s);

  // soft shadow of exhaust haze behind the tail
  const haze = ctx.createRadialGradient(0, 26, 4, 0, 26, 120);
  haze.addColorStop(0, 'rgba(190,225,255,0.20)');
  haze.addColorStop(1, 'rgba(190,225,255,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(-130, -40, 260, 140);

  // main wing with red tips and navigation lights
  poly(ctx, [[-238, -6], [-52, -30], [52, -30], [238, -6], [226, 12], [40, -6], [-40, -6], [-226, 12]], '#dfe9f2');
  poly(ctx, [[-238, -6], [-196, -13], [-192, 8], [-226, 12]], '#c62f3b');
  poly(ctx, [[238, -6], [196, -13], [192, 8], [226, 12]], '#c62f3b');
  ctx.fillStyle = 'rgba(90,130,165,0.55)';
  ctx.fillRect(-190, -12, 380, 4);
  const blink = (time % 1.2) < 0.12;
  ctx.fillStyle = '#ff4757';
  ctx.beginPath(); ctx.arc(-234, 2, blink ? 7 : 4, 0, 7); ctx.fill();
  ctx.fillStyle = '#2ee66b';
  ctx.beginPath(); ctx.arc(234, 2, blink ? 7 : 4, 0, 7); ctx.fill();

  // tailplane and fin carrying the rescue cross
  poly(ctx, [[-92, 34], [-16, 22], [16, 22], [92, 34], [84, 46], [-84, 46]], '#cfdce8');
  poly(ctx, [[-7, 30], [0, -64], [26, -58], [20, 30]], '#eef4fa');
  ctx.fillStyle = '#c62f3b';
  ctx.fillRect(4, -46, 9, 30);
  ctx.fillRect(-3, -37, 23, 9);
  if (blink) {
    ctx.fillStyle = 'rgba(255,80,80,0.9)';
    ctx.beginPath(); ctx.arc(9, -62, 6, 0, 7); ctx.fill();
  }

  // fuselage body, tapered toward the viewer, panel lines and cheatline
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#9fb4c6'); body.addColorStop(0.42, '#f4f8fc');
  body.addColorStop(0.62, '#ffffff'); body.addColorStop(1, '#8ba2b6');
  poly(ctx, [[-30, -34], [30, -34], [44, 8], [30, 52], [-30, 52], [-44, 8]], body);
  ctx.fillStyle = '#c62f3b';
  ctx.fillRect(-43, 12, 86, 9);
  ctx.strokeStyle = 'rgba(70,100,130,0.5)';
  ctx.lineWidth = 1.4;
  for (const y of [-18, 2, 30]) {
    ctx.beginPath(); ctx.moveTo(-40 + Math.abs(y) * 0.2, y); ctx.lineTo(40 - Math.abs(y) * 0.2, y); ctx.stroke();
  }
  // cabin windows, warmly lit against the polar night
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i === 1 ? '#ffd98a' : '#bfe6ff';
    ctx.beginPath();
    ctx.roundRect(-30 + i * 21, -26, 15, 13, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#20303f';
  ctx.font = '700 13px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('RESCUE', 0, 44);

  // ski struts and skis
  ctx.strokeStyle = '#54687c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 24, 44); ctx.lineTo(side * 58, 86); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 10, 50); ctx.lineTo(side * 58, 86); ctx.stroke();
    poly(ctx, [[side * 26, 92], [side * 96, 92], [side * 104, 84], [side * 34, 84]], '#33475c');
  }

  // prop blur disc peeking over the nose, with two blade ghosts
  ctx.save();
  ctx.translate(0, -40);
  const disc = ctx.createRadialGradient(0, 0, 6, 0, 0, 74);
  disc.addColorStop(0, 'rgba(230,242,255,0.05)');
  disc.addColorStop(0.82, 'rgba(230,242,255,0.16)');
  disc.addColorStop(1, 'rgba(230,242,255,0)');
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.ellipse(0, 0, 76, 30, 0, 0, 7); ctx.fill();
  ctx.rotate(Math.sin(plane.prop) * 0.24);
  ctx.fillStyle = 'rgba(40,55,72,0.55)';
  ctx.beginPath(); ctx.ellipse(0, 0, 74, 6, 0, 0, 7); ctx.fill();
  ctx.restore();
  ctx.restore();
}

export function drawCockpit(ctx, W, H, plane, time) {
  const s = H / 720;
  ctx.save();
  ctx.translate(W / 2, H + 46);
  ctx.scale(s, s);
  // glareshield and pillars
  poly(ctx, [[-720, 0], [-430, -210], [-330, -196], [-300, 0]], '#101c28');
  poly(ctx, [[720, 0], [430, -210], [330, -196], [300, 0]], '#101c28');
  const dash = ctx.createLinearGradient(0, -210, 0, 0);
  dash.addColorStop(0, '#22364a'); dash.addColorStop(1, '#0c1622');
  poly(ctx, [[-430, -210], [430, -210], [470, 0], [-470, 0]], dash);
  ctx.fillStyle = 'rgba(120,220,255,0.16)';
  ctx.fillRect(-430, -214, 860, 5);
  // lit gauge cluster on the dash
  for (let i = -2; i <= 2; i++) {
    const gx = i * 118, gy = -128;
    ctx.fillStyle = '#08131f';
    ctx.beginPath(); ctx.arc(gx, gy, 42, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(140,225,255,0.75)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(gx, gy, 42, 0, 7); ctx.stroke();
    const needle = -2.2 + ((i + 2) / 4) * 3.4 + Math.sin(time * 2 + i) * 0.08;
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(needle) * 32, gy + Math.sin(needle) * 32); ctx.stroke();
    ctx.fillStyle = '#dff4ff';
    ctx.beginPath(); ctx.arc(gx, gy, 5, 0, 7); ctx.fill();
  }
  // yoke
  ctx.strokeStyle = '#05090f'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, -34, 88, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  ctx.strokeStyle = '#2b4258'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, -34, 88, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
  ctx.fillStyle = '#c62f3b';
  ctx.beginPath(); ctx.arc(0, -112, 9, 0, 7); ctx.fill();
  ctx.restore();
}
