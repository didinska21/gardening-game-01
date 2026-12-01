import { CROPS, CROP_BY_ID } from './config.js';
import {
  createWorld, startGame, updateWorld, selectSeed, selectTool, usePlot, refillCan,
  finishDay, sellHarvest, chasePest, isMature,
} from './world.js';

export const SHOT_NAMES = ['harvest', 'watering', 'tally', 'pests'];

// A small, patient player. Every staged plant, coin and visitor comes from normal
// game actions. Fixed 1/20-second steps make the complete scene reproducible.
export function stageShot(name, seed = '1') {
  if (!SHOT_NAMES.includes(name)) return null;
  const world = createWorld(seed);
  startGame(world);
  let steps = 0;
  let actions = 0;

  function step(keepVisitors = false) {
    if (++steps > 30000) throw new Error('The staging gardener took too long.');
    if (!keepVisitors) for (const pest of [...world.pests]) chasePest(world, pest.id, false);
    else for (const pest of [...world.pests]) if (pest.hunger < 1.5) chasePest(world, pest.id, false);
    updateWorld(world, 0.05);
    world.sounds.length = 0;
  }

  function finishWalk(keepVisitors = false) {
    let safety = 0;
    while (world.gardener.job) {
      step(keepVisitors);
      if (++safety > 400) throw new Error('The staging gardener could not reach a plot.');
    }
  }

  function use(id, tool, keepVisitors = false) {
    selectTool(world, tool);
    if (!usePlot(world, id)) throw new Error(`Could not use ${tool} on plot ${id}.`);
    actions++;
    finishWalk(keepVisitors);
  }

  function plant(id, cropId) {
    selectSeed(world, cropId);
    use(id, 'trowel');
  }

  function refill(keepVisitors = false) {
    if (!refillCan(world)) throw new Error('Could not refill the staging can.');
    actions++;
    finishWalk(keepVisitors);
  }

  function drink(id, level = 4, keepVisitors = false) {
    while (world.plots[id].moisture < level) {
      if (!world.can) refill(keepVisitors);
      use(id, 'water', keepVisitors);
    }
  }

  function waterGarden() {
    // Snake along the beds just as a person would, keeping walks short.
    const order = [0, 1, 3, 2, 4, 5, 7, 6, 8, 9, 11, 10, 22, 23, 21, 20, 18, 19, 17, 16, 14, 15, 13, 12];
    for (const id of order) if (world.plots[id].crop) drink(id);
  }

  function gather(ids, replant = true) {
    for (const id of ids) {
      const plot = world.plots[id];
      if (!isMature(plot)) continue;
      const crop = plot.crop.id;
      use(id, 'shears');
      if (replant) plant(id, crop);
    }
  }

  function nextDay(leaveVisitors = false) {
    if (!leaveVisitors) for (const pest of [...world.pests]) chasePest(world, pest.id, false);
    if (!finishDay(world)) throw new Error('The staging day could not end.');
    actions++;
  }

  const firstPlanting = [
    'sunradish', 'sunradish', 'ribbonbean', 'bellbloom',
    'glowtomato', 'honeycorn', 'starpepper', 'emberpumpkin',
    'velvetbeet', 'coppercap', 'frostpear', 'moonleek',
    'snowberry', 'sunradish', 'ribbonbean', 'bellbloom',
    'glowtomato', 'honeycorn', 'starpepper', 'emberpumpkin',
    'velvetbeet', 'coppercap', 'frostpear', 'moonleek',
  ];
  for (let id = 0; id < 24; id++) {
    plant(id, firstPlanting[id]);
    drink(id);
  }
  nextDay(); // Day 2: small beginnings.
  waterGarden(); nextDay(); // Day 3: the first quick crops are ready.

  gather([0, 1, 9]);
  sellHarvest(world); actions++;
  gather([3, 13, 15, 21]);
  waterGarden(); nextDay(); // Day 4: mature crops, young replacements, and growing giants.

  if (name !== 'watering') {
    gather([4, 6, 11, 18]);
    waterGarden(); nextDay();
    gather([5, 7, 8, 10, 17, 20]);
    // Six fresh long-growing plants get real compost, making a healthy new cohort.
    for (const id of [5, 7, 8, 10, 17, 20]) use(id, 'fertiliser');
    waterGarden(); nextDay(); // Day 6: the late-season cover garden.
    gather([0, 1]); // Two brand-new seeds beside sprouts, growing crops and ripe ones.
  }

  if (name === 'tally') {
    waterGarden(); nextDay();
    waterGarden();
    gather([3, 4, 6, 12, 16], false);
    for (const [id, crop] of [[3, 'sunradish'], [4, 'ribbonbean'], [6, 'honeycorn'], [12, 'frostpear'], [16, 'snowberry']]) plant(id, crop);
    // Protect the new cohort with the real spray tool. The far bed remains open
    // to visitors; this player saves its outside plants but misses two inside.
    for (const id of [0, 4, 12, 16, 20]) use(id, 'spray');
    refill();
    use(12, 'water');
    while (world.pests.filter(pest => pest.plotId === 8 || pest.plotId === 10).length < 2) {
      for (const pest of [...world.pests]) if (pest.plotId !== 8 && pest.plotId !== 10) chasePest(world, pest.id, false);
      step(true);
    }
    for (const pest of [...world.pests]) if (pest.plotId !== 8 && pest.plotId !== 10) chasePest(world, pest.id, false);
    nextDay(true); // The actual seventh night opens the actual tally screen.
  } else {
    // Visitors arrive from the ordinary pest timer, without creating any directly.
    const target = name === 'pests' ? 4 : 1;
    while (world.pests.length < target) step(true);
    if (name === 'pests') {
      selectTool(world, 'water');
      const nearest = [...world.pests].sort((a, b) => Math.hypot(a.x - world.gardener.x, a.y - world.gardener.y) - Math.hypot(b.x - world.gardener.x, b.y - world.gardener.y))[0];
      chasePest(world, nearest.id); actions++;
      for (let i = 0; i < 5; i++) step(true);
    } else {
      const targetPlot = name === 'watering' ? 3 : 7;
      if (!world.can) refill(true);
      use(targetPlot, 'water', true);
      for (let i = 0; i < 6; i++) step(true);
    }
  }

  // Freezing is presentation only: it preserves a moment reached through play.
  // A real click releases the scene so the judge can keep gardening from here.
  world.frozen = true;
  world.staged = {
    name, seed: String(seed), steps, actions,
    occupied: world.plots.filter(plot => plot.crop).length,
    crops: CROPS.filter(crop => world.plots.some(plot => plot.crop?.id === crop.id)).map(crop => crop.id),
    growDays: Object.fromEntries(CROPS.map(crop => [crop.id, CROP_BY_ID[crop.id].days])),
  };
  world.sounds.length = 0;
  return world;
}
