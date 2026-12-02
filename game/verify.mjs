// Local browser verification, using only Node's standard library and Chromium CDP.
// Run from the repository root: node game/verify.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { CROPS, TOOLS, PESTS, SEASONS, QUESTS } from './src/config.js';
import { stageShot, SHOT_NAMES } from './src/shots.js';
import {
  createWorld, startGame, selectSeed, selectTool, usePlot, updateWorld,
  finishDay, growthStage, refillCan, chasePest, compostHarvest,
} from './src/world.js';

const previews = '/tmp/garden-shot-previews';
const root = fileURLToPath(new URL('../', import.meta.url));
const origin = 'http://127.0.0.1:8080';
const chromePath = '/home/hatch/.cache/ms-playwright/chromium-1194/chrome-linux/chrome';
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const report = { rules: [], browser: {}, shots: {}, errors: [], externalRequests: [], localResources: [] };

function ruleChecks() {
  assert.equal(CROPS.length, 12); assert.equal(TOOLS.length, 9); assert.equal(PESTS.length, 5);
  assert.equal(SEASONS.length, 4); assert.equal(QUESTS.flat().length, 12);
  assert.equal(new Set(CROPS.map(crop => crop.shape)).size, 12);
  assert.equal(new Set(PESTS.map(pest => pest.shape)).size, 5);
  const world = createWorld('1'); startGame(world);
  assert.equal(world.beds.length, 6); assert.equal(world.plots.length, 24); assert.equal(world.tool, 'water');
  const tick = seconds => { for (let i = 0; i < seconds * 20; i++) updateWorld(world, 0.05); };
  const use = (id, tool) => { selectTool(world, tool); assert(usePlot(world, id)); while (world.gardener.job) tick(0.1); };
  selectSeed(world, 'sunradish'); use(0, 'trowel');
  selectSeed(world, 'sunradish'); use(1, 'trowel');
  use(0, 'water'); use(0, 'water');
  assert.equal(world.plots[0].moisture, 4); assert.equal(world.can, 10);
  assert(finishDay(world));
  assert(world.plots[0].crop.growth > 0); assert.equal(world.plots[0].moisture, 3);
  assert.equal(world.plots[1].crop.growth, 0);
  use(0, 'hoe'); assert.equal(world.plots[0].aerated, 2);
  use(0, 'fertiliser'); assert.equal(world.plots[0].fertilised, 3); assert.equal(world.compost, 7);
  assert(finishDay(world)); assert.equal(growthStage(world.plots[0]), 3);
  use(0, 'shears'); assert.equal(world.harvest.sunradish, 1);
  assert(compostHarvest(world)); assert.equal(world.harvest.sunradish, 0); assert.equal(world.compost, 10);
  use(1, 'shovel'); assert.equal(world.plots[1].crop, null); assert.equal(world.compost, 11);
  use(0, 'scarecrow'); assert.equal(world.beds[0].guard, 3); assert.equal(world.coins, 32);
  use(4, 'spray'); assert.equal(world.beds[1].spray, 2);
  assert(refillCan(world)); while (world.gardener.job) tick(0.1); assert.equal(world.can, 12);
  report.rules.push('Counts, all nine tools, dry-soil stall, moisture carry, growth, saved seeds, harvest and compost passed.');

  const a = stageShot('harvest', '1'), b = stageShot('harvest', '1');
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.notEqual(JSON.stringify(a), JSON.stringify(stageShot('harvest', '2')));
  // Let natural visitors arrive, then let each of the five types actually eat.
  const pestWorld = stageShot('harvest', '1'); pestWorld.frozen = false;
  const eatenTypes = new Set();
  for (let n = 0; n < 15000 && eatenTypes.size < 5; n++) {
    for (const pest of [...pestWorld.pests]) {
      if (eatenTypes.has(pest.kind)) chasePest(pestWorld, pest.id, false);
      else if (pest.hunger < 0.1 && pestWorld.plots[pest.plotId].crop) {
        const id = pest.plotId;
        updateWorld(pestWorld, 0.15);
        assert.equal(pestWorld.plots[id].crop, null);
        eatenTypes.add(pest.kind);
      }
    }
    updateWorld(pestWorld, 0.05);
  }
  assert.equal(eatenTypes.size, 5);
  report.rules.push('Seeded worlds and staged scenes repeat exactly; changing the seed changes the world. All five pests ate crops when ignored.');
}

class Protocol {
  constructor(socket) {
    this.socket = socket; this.serial = 0; this.pending = new Map(); this.events = [];
    socket.addEventListener('message', event => {
      const message = JSON.parse(String(event.data));
      if (message.id) {
        const promise = this.pending.get(message.id);
        if (!promise) return;
        this.pending.delete(message.id); clearTimeout(promise.timer);
        if (message.error) promise.reject(new Error(JSON.stringify(message.error)));
        else promise.resolve(message.result);
      } else {
        this.events.push(message);
        if (message.method === 'Runtime.exceptionThrown') report.errors.push(message.params.exceptionDetails);
        if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') report.errors.push(message.params.args);
        if (message.method === 'Network.requestWillBeSent') {
          const url = message.params.request.url;
          if (url.startsWith(origin + '/')) report.localResources.push(url);
          else if (!url.startsWith('data:') && url !== 'about:blank') report.externalRequests.push(url);
        }
        if (message.method === 'Network.responseReceived' && message.params.response.status >= 400) report.errors.push(message.params.response);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.serial;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error(`CDP timed out: ${method}`)); }, 20000);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate(expression) {
    const value = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (value.exceptionDetails) throw new Error(JSON.stringify(value.exceptionDetails));
    return value.result.value;
  }
  async until(expression) {
    for (let i = 0; i < 100; i++) {
      if (await this.evaluate(expression)) return;
      await delay(50);
    }
    throw new Error(`Browser condition did not become true: ${expression}`);
  }
  async load(query = '') {
    await this.send('Page.navigate', { url: origin + '/' + query });
    await this.until('Boolean(window.embergarden && document.readyState === "complete")');
    await delay(100);
  }
  async clickAction(action, data) {
    const area = await this.evaluate(`window.embergarden.hitAreas.find(a => a.action === ${JSON.stringify(action)}${data === undefined ? '' : ` && a.data === ${JSON.stringify(data)}`})`);
    assert(area, `A visible ${action} button exists.`);
    const x = area.x + area.w / 2, y = area.y + area.h / 2;
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await delay(35);
  }
  async key(key, code, modifiers = 0) {
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, modifiers });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, modifiers });
    await delay(35);
  }
  async screenshot(name) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });
    await delay(60);
    const { data } = await this.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    const buffer = Buffer.from(data, 'base64');
    await writeFile(`${previews}/${name}.png`, buffer);
    return createHash('sha256').update(buffer).digest('hex');
  }
}

let server, browser, protocol;
let browserLog = '';
async function run() {
  ruleChecks();
  await mkdir(previews, { recursive: true });
  const profile = `${previews}/.browser-profile`;
  try {
    let running = false;
    try { running = (await fetch(origin)).ok; } catch { /* Start the provided server below. */ }
    if (!running) {
      server = spawn(process.execPath, ['serve.ts'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
      for (let i = 0; i < 80; i++) {
        try { if ((await fetch(origin)).ok) { running = true; break; } } catch { /* Server is starting. */ }
        await delay(50);
      }
      assert(running, 'The supplied serve.ts serves game/ on port 8080.');
    }
    browser = spawn(chromePath, [
      '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
      '--hide-scrollbars', '--force-device-scale-factor=1', '--no-first-run',
      '--no-default-browser-check', '--disable-background-networking', '--disable-component-update',
      '--disable-default-apps', '--disable-sync', '--metrics-recording-only', '--mute-audio',
      '--disable-features=MediaRouter,OptimizationHints,Translate',
      '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=9331',
      `--user-data-dir=${profile}`, '--window-size=1280,800', 'about:blank',
    ], { cwd: root, stdio: ['ignore', 'ignore', 'pipe'] });
    browser.stderr.on('data', chunk => { browserLog += String(chunk); });
    let ready = false;
    for (let i = 0; i < 120; i++) {
      try { ready = (await fetch('http://127.0.0.1:9331/json/version')).ok; if (ready) break; } catch { /* Browser is starting. */ }
      await delay(50);
    }
    assert(ready, `Chromium debugging port is available. ${browserLog}`);
    const target = await (await fetch('http://127.0.0.1:9331/json/new?about:blank', { method: 'PUT' })).json();
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
    protocol = new Protocol(socket);
    await protocol.send('Page.enable'); await protocol.send('Runtime.enable'); await protocol.send('Network.enable');
    await protocol.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

    await protocol.load();
    assert.equal(await protocol.evaluate('window.embergarden.world.mode'), 'start');
    report.browser.start = 'PASS: no-query URL reaches the start screen without errors.';
    await protocol.screenshot('start-preview');
    await protocol.clickAction('start');
    assert.equal(await protocol.evaluate('window.embergarden.world.tool'), 'water');
    await protocol.clickAction('seed', 'sunradish');
    await protocol.clickAction('plot', 0);
    await protocol.evaluate('window.embergarden.step(4)');
    assert.equal(await protocol.evaluate('window.embergarden.world.plots[0].crop.id'), 'sunradish');
    await protocol.key('1', 'Digit1');
    await protocol.clickAction('plot', 0);
    await protocol.evaluate('window.embergarden.step(0.25)');
    assert.equal(await protocol.evaluate('window.embergarden.world.plots[0].moisture'), 2);
    assert.equal(await protocol.evaluate('window.embergarden.world.can'), 11);
    await protocol.key(' ', 'Space');
    assert.equal(await protocol.evaluate('window.embergarden.world.day'), 2);
    assert(await protocol.evaluate('window.embergarden.world.plots[0].crop.growth > 0'));
    await protocol.screenshot('play-preview');
    report.browser.growingDay = 'PASS: real mouse/keyboard planted a seed, watered it, used can capacity, ended the day, and grew from seed to growing stage with moisture carried.';

    await protocol.key('p', 'KeyP');
    const pausedAt = await protocol.evaluate('window.embergarden.world.time');
    await protocol.evaluate('window.embergarden.step(2)');
    assert.equal(await protocol.evaluate('window.embergarden.world.time'), pausedAt);
    await protocol.key('p', 'KeyP');
    await protocol.key('h', 'KeyH'); assert.equal(await protocol.evaluate('window.embergarden.world.mode'), 'help');
    await protocol.key('h', 'KeyH');
    await protocol.key('m', 'KeyM'); assert.equal(await protocol.evaluate('window.embergarden.world.muted'), true);
    await protocol.key('m', 'KeyM');
    await protocol.key('@', 'Digit2', 8); assert.equal(await protocol.evaluate('window.embergarden.world.selectedSeed'), 'ribbonbean');
    await protocol.clickAction('refill'); await protocol.evaluate('window.embergarden.step(5)');
    assert.equal(await protocol.evaluate('window.embergarden.world.can'), 12);
    await protocol.key('1', 'Digit1'); await protocol.clickAction('plot', 0); await protocol.evaluate('window.embergarden.step(5)');
    await protocol.key(' ', 'Space');
    await protocol.key('5', 'Digit5'); await protocol.clickAction('plot', 0); await protocol.evaluate('window.embergarden.step(0.3)');
    assert.equal(await protocol.evaluate('window.embergarden.world.harvest.sunradish'), 1);
    await protocol.clickAction('sell');
    assert.equal(await protocol.evaluate('window.embergarden.world.score'), 24);
    report.browser.controls = 'PASS: pause freezes simulation; help, mute, shifted seed shortcuts, well refill, harvesting and featured-crop sale work through visible controls.';

    for (const name of SHOT_NAMES) {
      await protocol.load(`?shot=${name}&seed=1`);
      const state = await protocol.evaluate(`(() => { const w = window.embergarden.world; return {
        mode: w.mode, day: w.day, occupied: w.plots.filter(p=>p.crop).length,
        stages: w.plots.reduce((a,p)=>{if(p.crop) a[Math.min(3,Math.floor(p.crop.growth / ${JSON.stringify(Object.fromEntries(CROPS.map(crop => [crop.id, crop.days])))}[p.crop.id] * 3 + 1e-7))]++;return a;}, [0,0,0,0]),
        pests: w.pests.length, action: w.gardener.action?.type, score: w.score,
        stored: Object.values(w.harvest).reduce((a,b)=>a+b,0), harvest: w.harvest,
        tallyCount: w.tally?.count, tallyHarvests: w.tally?.harvests, steps: w.staged.steps
      }; })()`);
      assert(state.occupied >= 20); assert(state.score > 0); assert(state.stored > 0);
      if (name === 'tally') {
        assert.equal(state.mode, 'tally'); assert.equal(state.day, 7);
        assert(state.stages[3] >= 12); assert(state.stages.every(count => count > 0)); assert(state.pests > 0);
        assert.equal(state.tallyCount, state.stored); assert.deepEqual(state.tallyHarvests, state.harvest);
      }
      else { assert(state.pests >= (name === 'pests' ? 3 : 1)); assert.equal(state.action, name === 'pests' ? 'chase' : 'water'); }
      if (name === 'harvest') assert(state.stages.every(count => count > 0));
      if (name === 'watering') assert(state.stages[1] > 0);
      const hash = await protocol.screenshot(name);
      report.shots[name] = { result: 'PASS', ...state, preview: `${previews}/${name}.png`, sha256: hash };
      if (name === 'harvest') {
        await protocol.load('?shot=harvest&seed=1');
        const repeatHash = await protocol.screenshot('harvest-repeat');
        assert.equal(hash, repeatHash);
        report.browser.identicalRender = 'PASS: two fresh harvest loads with seed=1 produced byte-identical PNGs.';
      }
      if (name === 'pests') {
        const chased = await protocol.evaluate('window.embergarden.world.totalPests');
        await protocol.clickAction('pest');
        assert.equal(await protocol.evaluate('window.embergarden.world.totalPests'), chased + 1);
        assert.equal(await protocol.evaluate('window.embergarden.world.pests.length'), state.pests - 1);
      }
    }

    await protocol.load('?shot=tally&seed=1');
    await protocol.clickAction('continue');
    assert.equal(await protocol.evaluate('window.embergarden.world.season'), 1);
    assert.equal(await protocol.evaluate('window.embergarden.world.day'), 1);
    assert(await protocol.evaluate('window.embergarden.world.plots.filter(p=>p.crop).length >= 20'));
    await protocol.evaluate(`for (let season = 1; season < 4; season++) {
      for (let day = 0; day < 7; day++) window.embergarden.dispatch('endDay');
      window.embergarden.dispatch('continue');
    }`);
    assert.equal(await protocol.evaluate('window.embergarden.world.mode'), 'yearend');
    assert.equal(await protocol.evaluate('window.embergarden.world.absoluteDay'), 28);
    await protocol.screenshot('year-preview');
    await protocol.clickAction('restart');
    assert.equal(await protocol.evaluate('window.embergarden.world.mode'), 'playing');
    assert.equal(await protocol.evaluate('window.embergarden.world.day'), 1);
    assert.equal(await protocol.evaluate('window.embergarden.world.score'), 0);
    report.browser.year = 'PASS: real tally continuation preserves plants, all 28 days lead to the year summary, and restart begins a fresh playable garden.';
    assert.deepEqual(report.errors, []);
    assert.deepEqual(report.externalRequests, []);
    report.localResources = [...new Set(report.localResources)];
    report.browser.network = `PASS: ${report.localResources.filter(url => !url.includes('?')).length} local document/module URLs; zero external requests, failed resources or console errors.`;
    await writeFile(`${previews}/verification.json`, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    protocol?.socket.close();
    if (browser) { browser.kill('SIGTERM'); await new Promise(resolve => { browser.once('exit', resolve); setTimeout(resolve, 2000); }); }
    if (server) server.kill('SIGTERM');
    await rm(profile, { recursive: true, force: true });
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
