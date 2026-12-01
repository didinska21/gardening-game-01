import { WIDTH, HEIGHT, CROPS, TOOLS } from './config.js';

export function bindInput(canvas, getWorld, getAreas, dispatch) {
  const pointer = { x: -1, y: -1 };
  function position(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = (event.clientX - rect.left) * WIDTH / rect.width;
    pointer.y = (event.clientY - rect.top) * HEIGHT / rect.height;
  }
  canvas.addEventListener('pointermove', position);
  canvas.addEventListener('pointerleave', () => { pointer.x = -1; pointer.y = -1; });
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    event.preventDefault();
    canvas.focus(); position(event);
    const target = [...getAreas()].reverse().find(area => pointer.x >= area.x && pointer.x <= area.x + area.w && pointer.y >= area.y && pointer.y <= area.y + area.h);
    if (target) dispatch(target.action, target.data);
  });

  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    const world = getWorld();
    const key = event.key.toLowerCase();
    let action = null, data = null;
    if (key === 'm') action = 'mute';
    else if (key === 'h') action = 'help';
    else if (key === 'p' || event.code === 'Escape') action = world.mode === 'help' ? 'help' : 'pause';
    else if (event.code === 'Space') action = world.mode === 'start' ? 'start' : world.mode === 'tally' ? 'continue' : 'endDay';
    else if (event.code === 'Enter') action = world.mode === 'start' ? 'start' : world.mode === 'tally' ? 'continue' : world.mode === 'yearend' ? 'restart' : world.mode === 'paused' ? 'pause' : null;
    else if (world.mode === 'playing') {
      if (event.shiftKey) {
        const codes = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
        const index = codes.indexOf(event.code);
        if (index !== -1) { action = 'seed'; data = CROPS[index].id; }
      } else if (/^[1-9]$/.test(key)) { action = 'tool'; data = TOOLS[Number(key) - 1].id; }
      else if (key === '[' || key === ']') {
        const current = CROPS.findIndex(crop => crop.id === world.selectedSeed);
        action = 'seed'; data = CROPS[(current + (key === ']' ? 1 : 11)) % 12].id;
      } else if (key === 'r') action = 'refill';
      else if (key === 's') action = 'sell';
    }
    if (action) { event.preventDefault(); dispatch(action, data); }
  });
  return pointer;
}
