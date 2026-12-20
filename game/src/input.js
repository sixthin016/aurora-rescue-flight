// Keyboard, mouse-steer and touch buttons folded into one input state.
export function makeInput(canvas) {
  const state = {
    left: false, right: false, up: false, down: false,
    throttleUp: false, throttleDown: false,
    mouseRoll: 0, mousePitch: 0, mouseSteer: false,
    pressed: new Set(),
  };
  const held = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', ArrowDown: 'down',
    KeyW: 'throttleUp', ShiftLeft: 'throttleUp', ShiftRight: 'throttleUp',
    KeyS: 'throttleDown', ControlLeft: 'throttleDown',
  };
  addEventListener('keydown', (e) => {
    if (held[e.code]) { state[held[e.code]] = true; e.preventDefault(); }
    if (!e.repeat) state.pressed.add(e.code);
    if (e.code === 'Space') e.preventDefault();
  });
  addEventListener('keyup', (e) => { if (held[e.code]) state[held[e.code]] = false; });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.mouseSteer) return;
    const r = canvas.getBoundingClientRect();
    state.mouseRoll = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2.4));
    state.mousePitch = Math.max(-1, Math.min(1, (0.5 - (e.clientY - r.top) / r.height) * 2.2));
  });
  canvas.addEventListener('pointerdown', () => { state.mouseSteer = true; });
  addEventListener('pointerup', () => {
    state.mouseSteer = false; state.mouseRoll = 0; state.mousePitch = 0;
  });
  document.querySelectorAll('#touchpad button').forEach((btn) => {
    const key = btn.dataset.key;
    const on = (e) => {
      e.preventDefault();
      if (key === 'drop') state.pressed.add('Space');
      else state[key] = true;
    };
    const off = () => { if (key !== 'drop') state[key] = false; };
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointerleave', off);
  });
  state.take = (code) => {
    const had = state.pressed.has(code);
    state.pressed.delete(code);
    return had;
  };
  return state;
}
