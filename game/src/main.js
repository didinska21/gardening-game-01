import {
  createWorld, startGame, updateWorld, selectTool, selectSeed, usePlot,
  refillCan, finishDay, continueSeason, chasePest, sellHarvest, buySeeds,
  compostHarvest, toggleHelp, togglePause,
} from './world.js';
import { createRenderer } from './render.js';
import { bindInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('garden');
const params = new URLSearchParams(window.location.search);
const seed = (params.get('seed') || '1').slice(0, 64);
let world = stageShot(params.get('shot'), seed) || createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
let areas = [];

function dispatch(action, data) {
  audio.unlock();
  world.frozen = false;
  switch (action) {
    case 'start': startGame(world); break;
    case 'tool': selectTool(world, data); break;
    case 'seed': selectSeed(world, data); break;
    case 'plot': usePlot(world, data); break;
    case 'refill': refillCan(world); break;
    case 'pest': chasePest(world, data); break;
    case 'endDay': finishDay(world); break;
    case 'continue': continueSeason(world); break;
    case 'sell': sellHarvest(world); break;
    case 'buy': buySeeds(world, data); break;
    case 'compost': compostHarvest(world); break;
    case 'pause': togglePause(world); break;
    case 'help': toggleHelp(world); break;
    case 'mute': world.muted = audio.toggle(); break;
    case 'restart': {
      const muted = audio.muted;
      world = createWorld(seed);
      world.muted = muted;
      startGame(world);
      break;
    }
  }
}

const pointer = bindInput(canvas, () => world, () => areas, dispatch);
renderer.resize();
window.addEventListener('resize', () => renderer.resize());

let previous = performance.now();
function frame(now) {
  updateWorld(world, Math.min(0.05, Math.max(0, (now - previous) / 1000)));
  previous = now;
  for (const effect of world.sounds.splice(0)) audio.play(effect);
  areas = renderer.draw(world, pointer);
  requestAnimationFrame(frame);
}
areas = renderer.draw(world, pointer);
requestAnimationFrame(frame);

// A small local inspection surface also makes a staged garden easy to keep playing.
// It uses exactly the same action dispatcher and simulation as mouse / keyboard.
window.embergarden = Object.freeze({
  get world() { return world; },
  get hitAreas() { return areas; },
  dispatch,
  step(seconds) {
    const ticks = Math.ceil(Math.min(600, Math.max(0, seconds)) * 20);
    for (let i = 0; i < ticks; i++) updateWorld(world, 0.05);
    areas = renderer.draw(world, pointer);
  },
});
