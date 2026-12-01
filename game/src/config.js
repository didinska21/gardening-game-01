// Every crop, season and tool belongs to this little garden.
export const WIDTH = 1280;
export const HEIGHT = 800;
export const DAYS_PER_SEASON = 7;
export const DAY_SECONDS = 180;
export const CAN_CAPACITY = 12;
export const STARTING_COINS = 36;
export const STAGES = ['Seed', 'Sprout', 'Growing', 'Ready to harvest'];

export const CROPS = [
  { id: 'sunradish', name: 'Sunradish', days: 2, water: 1, season: 0, price: 12, seedPrice: 2, color: '#ef866a', leaf: '#719557', shape: 'radish' },
  { id: 'ribbonbean', name: 'Ribbonbean', days: 3, water: 2, season: 0, price: 20, seedPrice: 3, color: '#9ac87b', leaf: '#53865b', shape: 'bean' },
  { id: 'bellbloom', name: 'Bellbloom', days: 2.5, water: 1, season: 0, price: 18, seedPrice: 3, color: '#bca2db', leaf: '#74966e', shape: 'bell' },
  { id: 'glowtomato', name: 'Glowtomato', days: 3, water: 2, season: 1, price: 24, seedPrice: 4, color: '#ef7853', leaf: '#54895c', shape: 'tomato' },
  { id: 'honeycorn', name: 'Honeycorn', days: 4, water: 3, season: 1, price: 34, seedPrice: 5, color: '#f2c85f', leaf: '#7eaa61', shape: 'corn' },
  { id: 'starpepper', name: 'Starpepper', days: 2.5, water: 2, season: 1, price: 23, seedPrice: 4, color: '#f4b051', leaf: '#62935e', shape: 'pepper' },
  { id: 'emberpumpkin', name: 'Emberpumpkin', days: 4.5, water: 3, season: 2, price: 40, seedPrice: 6, color: '#e6a04b', leaf: '#8c9d54', shape: 'pumpkin' },
  { id: 'velvetbeet', name: 'Velvetbeet', days: 3.5, water: 1, season: 2, price: 28, seedPrice: 4, color: '#bd6888', leaf: '#8ca56b', shape: 'beet' },
  { id: 'coppercap', name: 'Coppercap', days: 2, water: 1, season: 2, price: 16, seedPrice: 3, color: '#c78b60', leaf: '#b4a58b', shape: 'mushroom' },
  { id: 'frostpear', name: 'Frostpear', days: 4, water: 2, season: 3, price: 38, seedPrice: 6, color: '#bbd8c0', leaf: '#7aab94', shape: 'pear' },
  { id: 'moonleek', name: 'Moonleek', days: 3, water: 1, season: 3, price: 26, seedPrice: 4, color: '#e5e4c5', leaf: '#85afa0', shape: 'leek' },
  { id: 'snowberry', name: 'Snowberry', days: 2.5, water: 2, season: 3, price: 22, seedPrice: 4, color: '#dde7eb', leaf: '#76a199', shape: 'berry' },
];
export const CROP_BY_ID = Object.fromEntries(CROPS.map(crop => [crop.id, crop]));

export const SEASONS = [
  { name: 'Spring', subtitle: 'The world wakes softly', color: '#a2bf83', ground: '#9ead82', feature: 'sunradish', weather: 'Mild air · soft light' },
  { name: 'Summer', subtitle: 'Keep a little sunshine', color: '#e3bc67', ground: '#a4ae71', feature: 'glowtomato', weather: 'Warm breeze · long light' },
  { name: 'Autumn', subtitle: 'Gather the golden hours', color: '#d99d6f', ground: '#a3a078', feature: 'emberpumpkin', weather: 'Cool air · amber light' },
  { name: 'Winter', subtitle: 'Even the quiet grows', color: '#accccf', ground: '#9eafa5', feature: 'snowberry', weather: 'Crisp air · silver light' },
];

export const PESTS = [
  { id: 'velvetslug', name: 'Velvet slug', color: '#c098bc', appetite: 42, shape: 'slug' },
  { id: 'lanternaphid', name: 'Lantern aphid', color: '#d4d66c', appetite: 34, shape: 'aphid' },
  { id: 'copperweevil', name: 'Copper weevil', color: '#d28b60', appetite: 38, shape: 'weevil' },
  { id: 'ribbonsnail', name: 'Ribbon snail', color: '#dcb27e', appetite: 48, shape: 'snail' },
  { id: 'duskmoth', name: 'Dusk moth', color: '#b3b2db', appetite: 32, shape: 'moth' },
];

export const TOOLS = [
  { id: 'water', name: 'Watering can', short: 'Water', key: '1', help: 'Add 2 moisture. Refill your 12-use can at the well.' },
  { id: 'trowel', name: 'Trowel', short: 'Plant', key: '2', help: 'Plant the selected seed. Also gathers a ripe crop.' },
  { id: 'hoe', name: 'Hoe', short: 'Aerate', key: '3', help: 'Loosen soil for 15% extra growth on the next two nights.' },
  { id: 'shovel', name: 'Shovel', short: 'Clear', key: '4', help: 'Remove a plant and turn it into one compost.' },
  { id: 'shears', name: 'Shears', short: 'Harvest', key: '5', help: 'Gather a mature crop into your harvest store.' },
  { id: 'spray', name: 'Spray bottle', short: 'Protect', key: '6', help: 'Chase pests off a bed and protect it for two days.' },
  { id: 'fertiliser', name: 'Fertiliser', short: 'Nourish', key: '7', help: 'Use one compost for 40% extra growth for three nights.' },
  { id: 'scarecrow', name: 'Scarecrow', short: 'Guard', key: '8', help: 'Spend 4 purse coins to guard one bed for three days.' },
  { id: 'compost', name: 'Compost bin', short: 'Recycle', key: '9', help: 'Turn one stored harvest into three useful compost.' },
];

export const QUESTS = [
  [
    { id: 'spring-radish', label: 'A pocket of sunshine', detail: 'Harvest 4 Sunradishes', event: 'harvest', crop: 'sunradish', target: 4, reward: 28 },
    { id: 'spring-water', label: 'A daily kindness', detail: 'Water 20 plots', event: 'water', target: 20, reward: 18 },
    { id: 'spring-pests', label: 'Shoo, little visitors', detail: 'Chase away 3 pests', event: 'pest', target: 3, reward: 22 },
  ],
  [
    { id: 'summer-tomato', label: 'Bottled summer', detail: 'Harvest 4 Glowtomatoes', event: 'harvest', crop: 'glowtomato', target: 4, reward: 38 },
    { id: 'summer-sell', label: 'The little market', detail: 'Sell 12 crops', event: 'sell', target: 12, reward: 30 },
    { id: 'summer-pests', label: 'Mind the leaves', detail: 'Chase away 5 pests', event: 'pest', target: 5, reward: 30 },
  ],
  [
    { id: 'autumn-pumpkin', label: 'Embers in the earth', detail: 'Harvest 3 Emberpumpkins', event: 'harvest', crop: 'emberpumpkin', target: 3, reward: 50 },
    { id: 'autumn-compost', label: 'Nothing goes to waste', detail: 'Compost 4 stored crops', event: 'compost', target: 4, reward: 28 },
    { id: 'autumn-harvest', label: 'A generous gathering', detail: 'Harvest 16 crops', event: 'harvest', target: 16, reward: 40 },
  ],
  [
    { id: 'winter-berry', label: 'Small winter treasures', detail: 'Harvest 4 Snowberries', event: 'harvest', crop: 'snowberry', target: 4, reward: 38 },
    { id: 'winter-water', label: 'Care through the cold', detail: 'Water 28 plots', event: 'water', target: 28, reward: 24 },
    { id: 'winter-pests', label: 'A peaceful last light', detail: 'Chase away 6 pests', event: 'pest', target: 6, reward: 42 },
  ],
];

// The same logical coordinates are used by the world, renderer and input.
export const LAYOUT = {
  seeds: { x: 24, y: 108, w: 196, h: 574 },
  garden: { x: 236, y: 108, w: 744, h: 574 },
  calendar: { x: 996, y: 108, w: 260, h: 184 },
  harvest: { x: 996, y: 306, w: 260, h: 260 },
  quests: { x: 996, y: 580, w: 260, h: 200 },
  belt: { x: 24, y: 696, w: 956, h: 84 },
  well: { x: 884, y: 211, w: 80, h: 81 },
  compost: { x: 248, y: 225, w: 63, h: 59 },
};

export function plotPosition(index) {
  const bed = Math.floor(index / 4);
  const local = index % 4;
  return {
    x: 257 + (bed % 3) * 240 + (local % 2 === 0 ? 56 : 154),
    y: 305 + Math.floor(bed / 3) * 187 + (local < 2 ? 24 : 77),
  };
}

export const seedShortcut = index => index < 9 ? String(index + 1) : ['0', '−', '='][index - 9];
