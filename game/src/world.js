import {
  CROPS, CROP_BY_ID, SEASONS, QUESTS, PESTS, TOOLS,
  DAYS_PER_SEASON, DAY_SECONDS, CAN_CAPACITY, STARTING_COINS, plotPosition,
} from './config.js';
import { seededRandom } from './random.js';

const blankCrops = () => Object.fromEntries(CROPS.map(crop => [crop.id, 0]));
const seasonStats = () => ({ harvests: blankCrops(), cropCoins: blankCrops(), coins: 0, sold: 0, pests: 0, water: 0, compost: 0, quests: [] });

export function createWorld(seed = '1') {
  const rng = seededRandom(seed);
  return {
    seed: String(seed), rng, mode: 'start', previousMode: 'playing', season: 0, day: 1, absoluteDay: 1,
    time: 0, daylight: 0.12, can: CAN_CAPACITY, compost: 8, coins: STARTING_COINS,
    score: 0, earned: 0, totalHarvested: 0, totalPests: 0, totalQuests: 0, totalWater: 0,
    seeds: Object.fromEntries(CROPS.map(crop => [crop.id, 5])), harvest: blankCrops(), yearHarvest: blankCrops(),
    beds: Array.from({ length: 6 }, (_, id) => ({ id, guard: 0, spray: 0 })),
    plots: Array.from({ length: 24 }, (_, id) => ({ id, bed: Math.floor(id / 4), ...plotPosition(id), crop: null, moisture: 0, aerated: 0, fertilised: 0 })),
    tool: 'water', selectedSeed: 'sunradish', selectedPlot: null,
    gardener: { x: 610, y: 459, targetX: 610, targetY: 459, facing: 1, walk: 0, job: null, action: null },
    pests: [], nextPestId: 1, pestTimer: 16 + rng.next() * 6,
    stats: seasonStats(), tally: null, toasts: [], effects: [], sounds: [],
    message: 'A little care, a little magic. Select a seed to begin.',
    frozen: false, staged: null, muted: false,
  };
}

export function startGame(world) {
  if (world.mode !== 'start') return;
  world.mode = 'playing';
  toast(world, 'Welcome to your little patch.', 'Select a seed, plant it, then give it a drink.');
}

export function toast(world, title, detail = '', color = 'green') {
  world.toasts.push({ title, detail, color, age: 0, life: 4.5 });
  if (world.toasts.length > 3) world.toasts.shift();
}

const sound = (world, name) => world.sounds.push(name);
const isPlaying = world => world.mode === 'playing';
export const growthStage = plot => !plot.crop ? -1 : Math.min(3, Math.floor((plot.crop.growth / CROP_BY_ID[plot.crop.id].days) * 3 + 1e-7));
export const isMature = plot => growthStage(plot) === 3;
export const currentPrice = (world, cropId) => CROP_BY_ID[cropId].price * (SEASONS[world.season].feature === cropId ? 2 : 1);
export const inventoryValue = world => CROPS.reduce((sum, crop) => sum + world.harvest[crop.id] * currentPrice(world, crop.id), 0);

function rewardQuests(world, event, cropId = null, count = 1) {
  for (const quest of QUESTS[world.season]) {
    if (quest.event !== event || (quest.crop && quest.crop !== cropId) || world.stats.quests.includes(quest.id)) continue;
    world.questProgress ??= {};
    world.questProgress[quest.id] = (world.questProgress[quest.id] || 0) + count;
    if (world.questProgress[quest.id] >= quest.target) {
      world.stats.quests.push(quest.id);
      world.totalQuests++;
      world.coins += quest.reward;
      world.earned += quest.reward;
      world.stats.coins += quest.reward;
      sound(world, 'coin');
      toast(world, `A promise kept · +${quest.reward} coins`, quest.label, 'gold');
    }
  }
}

export function selectTool(world, toolId) {
  if (!TOOLS.some(tool => tool.id === toolId)) return;
  world.tool = toolId;
  world.message = TOOLS.find(tool => tool.id === toolId).help;
}

export function selectSeed(world, cropId) {
  if (!CROP_BY_ID[cropId]) return;
  world.selectedSeed = cropId;
  world.tool = 'trowel';
  const crop = CROP_BY_ID[cropId];
  world.message = `${crop.name} · ${crop.days} growing days · ${crop.water} moisture / day · loves ${SEASONS[crop.season].name}.`;
}

export function usePlot(world, plotId) {
  if (!isPlaying(world)) return false;
  const plot = world.plots[plotId];
  if (!plot) return false;
  const actor = world.gardener;
  if (actor.job) {
    world.message = 'One little task at a time. Your gardener is on the way.';
    return false;
  }
  world.selectedPlot = plotId;
  actor.targetX = plot.x - 32;
  actor.targetY = plot.y + 57;
  actor.facing = 1;
  actor.job = { type: 'plot', plotId, tool: world.tool, seed: world.selectedSeed };
  return true;
}

export function refillCan(world) {
  if (!isPlaying(world) || world.gardener.job) return false;
  world.gardener.targetX = 879;
  world.gardener.targetY = 292;
  world.gardener.job = { type: 'refill' };
  world.message = 'A short walk to the well…';
  return true;
}

function actionEffect(world, type, plot, color = '#d1e4ed') {
  world.gardener.action = { type, plotId: plot?.id ?? null, age: 0, life: type === 'water' ? 1.45 : 0.9 };
  if (plot) world.effects.push({ type, x: plot.x, y: plot.y, age: 0, life: 1.2, color });
}

function performPlotAction(world, job) {
  const plot = world.plots[job.plotId];
  const bed = world.beds[plot.bed];
  switch (job.tool) {
    case 'water': {
      if (!world.can) { world.message = 'An empty can. Click the well to refill.'; toast(world, 'Time for a refill', 'The little well is beside the fence.'); return; }
      if (plot.moisture >= 4) { world.message = 'This soil has all the water it can hold.'; return; }
      plot.moisture = Math.min(4, plot.moisture + 2);
      world.can--;
      world.totalWater++;
      world.stats.water++;
      rewardQuests(world, 'water');
      actionEffect(world, 'water', plot);
      sound(world, 'water');
      world.message = `A good drink. Soil moisture ${plot.moisture}/4 · can ${world.can}/${CAN_CAPACITY}.`;
      break;
    }
    case 'trowel': {
      if (isMature(plot)) { harvestPlot(world, plot); break; }
      if (plot.crop) { world.message = 'A little patience. This crop is still growing.'; return; }
      if (world.seeds[job.seed] < 1) { world.message = 'No seeds left. Buy three from the seed bank with the + button.'; return; }
      world.seeds[job.seed]--;
      plot.crop = { id: job.seed, growth: 0, plantedDay: world.absoluteDay };
      actionEffect(world, 'plant', plot, CROP_BY_ID[job.seed].leaf);
      sound(world, 'plant');
      world.message = `${CROP_BY_ID[job.seed].name} planted. Water helps a small beginning grow.`;
      break;
    }
    case 'hoe':
      plot.aerated = 2;
      actionEffect(world, 'soil', plot, '#dab27e');
      sound(world, 'plant');
      world.message = 'Light, airy soil. Growth gets a 15% lift for two nights.';
      break;
    case 'shovel':
      if (!plot.crop) { world.message = 'This plot is already clear and ready for a seed.'; return; }
      plot.crop = null;
      world.compost++;
      actionEffect(world, 'soil', plot, '#b8aa79');
      sound(world, 'plant');
      world.message = 'A fresh start. The old plant becomes one compost.';
      break;
    case 'shears':
      if (!isMature(plot)) { world.message = 'Wait for the golden sparkle: then this crop is ready.'; return; }
      harvestPlot(world, plot);
      break;
    case 'spray':
      for (const pest of [...world.pests]) if (pest.bed === plot.bed) chasePest(world, pest.id, false);
      bed.spray = 2;
      actionEffect(world, 'spray', plot, '#c9dcca');
      sound(world, 'water');
      world.message = 'A gentle leaf mist. This bed is protected for two days.';
      break;
    case 'fertiliser':
      if (world.compost < 1) { world.message = 'You need compost. Recycle a stored crop with the compost bin.'; return; }
      if (plot.fertilised > 0) { world.message = 'There is already plenty of nourishment here.'; return; }
      world.compost--;
      plot.fertilised = 3;
      actionEffect(world, 'soil', plot, '#ead887');
      sound(world, 'plant');
      world.message = 'Good things take root. +40% growth for three nights.';
      break;
    case 'scarecrow':
      if (bed.guard > 0) { world.message = 'A faithful straw friend is already watching this bed.'; return; }
      if (world.coins < 4) { world.message = 'A straw friend costs 4 purse coins.'; return; }
      world.coins -= 4;
      bed.guard = 3;
      for (const pest of [...world.pests]) if (pest.bed === plot.bed) chasePest(world, pest.id, false);
      actionEffect(world, 'soil', plot, '#e3c48b');
      world.message = 'A straw friend keeps this bed safe for three days.';
      break;
    case 'compost':
      compostHarvest(world);
      break;
  }
}

function harvestPlot(world, plot) {
  const id = plot.crop.id;
  world.harvest[id]++;
  world.yearHarvest[id]++;
  world.stats.harvests[id]++;
  world.totalHarvested++;
  world.seeds[id]++; // Save one seed from every harvest: the garden can always continue.
  plot.crop = null;
  actionEffect(world, 'harvest', plot, CROP_BY_ID[id].color);
  sound(world, 'harvest');
  rewardQuests(world, 'harvest', id);
  world.message = `${CROP_BY_ID[id].name} gathered, with a seed saved. Sell your harvest when you are ready.`;
}

export function sellHarvest(world) {
  if (!isPlaying(world)) return false;
  const count = Object.values(world.harvest).reduce((a, b) => a + b, 0);
  if (!count) { world.message = 'Your basket is waiting for its first harvest.'; return false; }
  const value = inventoryValue(world);
  for (const crop of CROPS) {
    world.stats.cropCoins[crop.id] += world.harvest[crop.id] * currentPrice(world, crop.id);
    world.harvest[crop.id] = 0;
  }
  world.coins += value;
  world.score += value;
  world.earned += value;
  world.stats.coins += value;
  world.stats.sold += count;
  rewardQuests(world, 'sell', null, count);
  sound(world, 'coin');
  toast(world, `A basket well grown · +${value} coins`, `${count} crops sold at today's seasonal prices.`, 'gold');
  world.message = 'From soil to something lovely. Your harvest has found a home.';
  return true;
}

export function buySeeds(world, cropId) {
  if (!isPlaying(world)) return false;
  const crop = CROP_BY_ID[cropId];
  const price = crop.seedPrice * 3;
  if (world.coins < price) { world.message = `Three ${crop.name} seeds cost ${price} purse coins.`; return false; }
  world.coins -= price;
  world.seeds[cropId] += 3;
  sound(world, 'plant');
  world.message = `Three small possibilities. +3 ${crop.name} seeds.`;
  return true;
}

export function compostHarvest(world) {
  if (!isPlaying(world)) return false;
  const crop = [...CROPS].sort((a, b) => a.price - b.price).find(entry => world.harvest[entry.id] > 0);
  if (!crop) { world.message = 'Gather a ripe crop first. The bin turns one stored crop into three compost.'; return false; }
  world.harvest[crop.id]--;
  world.compost += 3;
  world.stats.compost++;
  rewardQuests(world, 'compost');
  sound(world, 'plant');
  toast(world, 'Back to the earth · +3 compost', `One ${crop.name} will nourish the next beginning.`);
  world.message = 'Nothing wasted. A stored crop becomes three compost.';
  return true;
}

function spawnPest(world) {
  if (world.pests.length >= 5) return;
  const candidates = world.plots.filter(plot => plot.crop && !world.beds[plot.bed].guard && !world.beds[plot.bed].spray && !world.pests.some(pest => pest.plotId === plot.id));
  if (!candidates.length) return;
  const plot = world.rng.pick(candidates);
  const kind = world.rng.int(PESTS.length);
  const pest = {
    id: world.nextPestId++, kind, plotId: plot.id, bed: plot.bed,
    x: plot.x + (world.rng.next() - 0.5) * 29,
    y: plot.y + 7 + world.rng.next() * 8,
    hunger: PESTS[kind].appetite, age: 0,
  };
  world.pests.push(pest);
  world.message = `${PESTS[kind].name} in bed ${plot.bed + 1}! Click the visitor before it eats a crop.`;
}

export function chasePest(world, pestId, animate = true) {
  if (!isPlaying(world)) return false;
  const pest = world.pests.find(entry => entry.id === pestId);
  if (!pest) return false;
  world.pests = world.pests.filter(entry => entry.id !== pestId);
  world.stats.pests++;
  world.totalPests++;
  rewardQuests(world, 'pest');
  world.effects.push({ type: 'pest', x: pest.x, y: pest.y, color: PESTS[pest.kind].color, age: 0, life: 1.4 });
  if (animate) {
    if (!world.gardener.job) {
      world.gardener.targetX = pest.x - 30;
      world.gardener.targetY = pest.y + 46;
    }
    world.gardener.action = { type: 'chase', age: 0, life: 1.4, x: pest.x, y: pest.y };
  }
  sound(world, 'pest');
  world.message = 'Shoo! Every leaf is a little safer.';
  return true;
}

export function finishDay(world) {
  if (!isPlaying(world)) return false;
  if (world.gardener.job) { world.message = 'Let your gardener finish this little task first.'; return false; }
  // A visitor left overnight gets its meal, then lingers by another crop in its
  // bed. It remains a real, clickable threat when the morning or season arrives.
  const lingering = [];
  for (const pest of world.pests) {
    const plot = world.plots[pest.plotId];
    if (plot.crop) {
      plot.crop = null;
      world.effects.push({ type: 'pest', x: plot.x, y: plot.y, color: '#c1979a', age: 0, life: 1.2 });
    }
  }
  for (const pest of world.pests) {
    const nextCrops = world.plots.filter(entry => entry.bed === pest.bed && entry.crop && !lingering.some(visitor => visitor.plotId === entry.id));
    if (nextCrops.length) {
      const next = world.rng.pick(nextCrops);
      pest.plotId = next.id;
      pest.x = next.x + (world.rng.next() - 0.5) * 18;
      pest.y = next.y + 10;
      pest.hunger = PESTS[pest.kind].appetite;
      pest.age = 0;
      lingering.push(pest);
    }
  }
  world.pests = lingering;
  let grew = 0;
  let dry = 0;
  for (const plot of world.plots) {
    if (plot.crop) {
      const crop = CROP_BY_ID[plot.crop.id];
      if (!isMature(plot)) {
        let growth = plot.moisture >= crop.water ? 1.2 : plot.moisture > 0 ? 0.5 : 0;
        if (growth && crop.season === world.season) growth *= 1.2;
        if (plot.fertilised) growth *= 1.4;
        if (plot.aerated) growth *= 1.15;
        plot.crop.growth = Math.min(crop.days, plot.crop.growth + growth);
        if (growth) grew++; else dry++;
      }
      plot.moisture = Math.max(0, plot.moisture - crop.water);
    } else {
      plot.moisture = Math.max(0, plot.moisture - 1);
    }
    plot.fertilised = Math.max(0, plot.fertilised - 1);
    plot.aerated = Math.max(0, plot.aerated - 1);
  }
  for (const bed of world.beds) {
    bed.guard = Math.max(0, bed.guard - 1);
    bed.spray = Math.max(0, bed.spray - 1);
  }
  world.daylight = 0.1;
  world.gardener.action = null;
  world.pestTimer = 14 + world.rng.next() * 8;
  world.message = `${grew} crops grew overnight${dry ? ` · ${dry} dry crops are waiting for water` : ' · a fresh day, a fresh beginning'}.`;
  sound(world, 'dawn');
  if (world.day === DAYS_PER_SEASON) {
    const count = Object.values(world.stats.harvests).reduce((a, b) => a + b, 0);
    const best = [...CROPS].sort((a, b) => (world.stats.harvests[b.id] * b.price) - (world.stats.harvests[a.id] * a.price))[0];
    world.tally = {
      season: world.season, harvests: { ...world.stats.harvests }, count,
      coins: world.stats.coins, sold: world.stats.sold,
      best: count ? best.id : null, quests: [...world.stats.quests], pests: world.stats.pests,
    };
    world.mode = 'tally';
    sound(world, 'season');
  } else {
    world.day++;
    world.absoluteDay++;
    toast(world, `${SEASONS[world.season].name} · day ${world.day}`, world.message);
  }
  return true;
}

export function continueSeason(world) {
  if (world.mode !== 'tally') return false;
  if (world.season === 3) {
    world.mode = 'yearend';
    sound(world, 'season');
    return true;
  }
  world.season++;
  world.day = 1;
  world.absoluteDay++;
  world.stats = seasonStats();
  world.tally = null;
  world.mode = 'playing';
  world.daylight = 0.1;
  sound(world, 'season');
  toast(world, `${SEASONS[world.season].name} has found your garden`, `${CROP_BY_ID[SEASONS[world.season].feature].name} sells for double coins.`, 'gold');
  return true;
}

export function togglePause(world) {
  if (world.mode === 'playing') { world.mode = 'paused'; return; }
  if (world.mode === 'paused') world.mode = 'playing';
}

export function toggleHelp(world) {
  if (world.mode === 'help') { world.mode = world.previousMode; return; }
  if (world.mode === 'yearend' || world.mode === 'tally') return;
  world.previousMode = world.mode;
  world.mode = 'help';
}

export function updateWorld(world, dt) {
  if (!isPlaying(world) || world.frozen) return;
  world.time += dt;
  world.daylight = Math.min(1, world.daylight + dt / DAY_SECONDS);
  for (const entry of world.toasts) entry.age += dt;
  world.toasts = world.toasts.filter(entry => entry.age < entry.life);
  for (const effect of world.effects) effect.age += dt;
  world.effects = world.effects.filter(effect => effect.age < effect.life);
  const actor = world.gardener;
  const dx = actor.targetX - actor.x;
  const dy = actor.targetY - actor.y;
  const distance = Math.hypot(dx, dy);
  if (distance > 1) {
    const stride = Math.min(distance, dt * 225);
    actor.x += dx / distance * stride;
    actor.y += dy / distance * stride;
    actor.facing = dx > 0 ? 1 : -1;
    actor.walk += dt * 10;
  } else if (actor.job) {
    const job = actor.job;
    actor.job = null;
    actor.facing = 1;
    if (job.type === 'refill') {
      world.can = CAN_CAPACITY;
      sound(world, 'water');
      world.message = 'Fresh from the well. Twelve little acts of kindness.';
      actor.action = { type: 'refill', age: 0, life: 0.8 };
    } else performPlotAction(world, job);
  }
  if (actor.action) {
    actor.action.age += dt;
    if (actor.action.age >= actor.action.life) actor.action = null;
  }
  world.pestTimer -= dt;
  if (world.pestTimer <= 0) {
    spawnPest(world);
    world.pestTimer = 9 + world.rng.next() * 5;
  }
  for (const pest of [...world.pests]) {
    pest.age += dt;
    pest.hunger -= dt;
    if (pest.hunger <= 0) {
      const plot = world.plots[pest.plotId];
      if (plot.crop) {
        const name = CROP_BY_ID[plot.crop.id].name;
        plot.crop = null;
        toast(world, 'A leaf too late…', `A ${PESTS[pest.kind].name.toLowerCase()} ate your ${name}.`, 'rose');
      }
      world.pests = world.pests.filter(entry => entry.id !== pest.id);
    }
  }
}
