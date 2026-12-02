import {
  WIDTH, HEIGHT, CROPS, CROP_BY_ID, SEASONS, QUESTS, PESTS, TOOLS,
  CAN_CAPACITY, LAYOUT, seedShortcut,
} from './config.js';
import { growthStage, currentPrice, inventoryValue } from './world.js';

const P = {
  ink: '#294039', dark: '#1d352e', paper: '#f4eddb', paperDeep: '#e8dfc8',
  muted: '#818778', green: '#54785b', pale: '#dce5cd', gold: '#e6b86b',
  orange: '#dc9265', white: '#fff9e9', line: '#d9d5bd', wood: '#ad7955',
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let hits = [];
  let world;
  let pointer = { x: -1, y: -1 };
  let ratio = 1;
  const hit = (x, y, w, h, action, data, tip = '') => hits.push({ x, y, w, h, action, data, tip });
  const over = (x, y, w, h) => pointer.x >= x && pointer.x <= x + w && pointer.y >= y && pointer.y <= y + h;

  function round(x, y, w, h, radius = 8, fill = P.paper, stroke = null, lineWidth = 1) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
  }

  function ellipse(x, y, rx, ry, fill, rotation = 0, stroke = null, width = 1) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), rotation, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }

  function line(points, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (const point of points.slice(1)) ctx.lineTo(point[0], point[1]);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
  }

  function polygon(points, fill, stroke = null, width = 1) {
    ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]);
    for (const point of points.slice(1)) ctx.lineTo(point[0], point[1]);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
  }

  function text(value, x, y, size = 12, color = P.ink, weight = '400', align = 'left', serif = false) {
    ctx.font = `${weight} ${size}px ${serif ? 'Georgia, serif' : '"Trebuchet MS", Arial, sans-serif'}`;
    ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
    ctx.fillText(String(value), x, y);
  }

  function fitted(value, x, y, maxWidth, size = 12, color = P.ink, weight = '400') {
    ctx.font = `${weight} ${size}px "Trebuchet MS", Arial, sans-serif`;
    let result = value;
    while (ctx.measureText(result).width > maxWidth && result.length) result = result.slice(0, -1);
    if (result !== value) result = result.slice(0, -1) + '…';
    text(result, x, y, size, color, weight);
  }

  function label(value, x, y, color = P.muted, size = 10, spacing = 1.3) {
    ctx.font = `700 ${size}px "Trebuchet MS", Arial, sans-serif`;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = color;
    for (const character of value) {
      ctx.fillText(character, x, y);
      x += ctx.measureText(character).width + spacing;
    }
  }

  function leaf(x, y, length, width, angle, color, vein = false) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-width, -length * 0.3, -width * 0.75, -length * 0.9, 0, -length);
    ctx.bezierCurveTo(width * 0.8, -length * 0.8, width, -length * 0.2, 0, 0);
    ctx.fillStyle = color; ctx.fill();
    if (vein) line([[0, -1], [0, -length * 0.78]], '#ffffff30', 0.8);
    ctx.restore();
  }

  function star(x, y, radius, color, points = 4, inner = 0.38) {
    const vertices = [];
    for (let i = 0; i < points * 2; i++) {
      const a = i * Math.PI / points - Math.PI / 2;
      const r = i % 2 ? radius * inner : radius;
      vertices.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
    }
    polygon(vertices, color);
  }

  function droplet(x, y, size, color) {
    ctx.beginPath(); ctx.moveTo(x, y - size);
    ctx.bezierCurveTo(x + size * 1.2, y + size * 0.2, x + size * 0.7, y + size, x, y + size);
    ctx.bezierCurveTo(x - size * 0.9, y + size, x - size, y + size * 0.1, x, y - size);
    ctx.fillStyle = color; ctx.fill();
  }

  function coin(x, y, scale = 1) {
    ellipse(x, y, 9 * scale, 10 * scale, '#bc8b47');
    ellipse(x - scale, y - scale, 8 * scale, 9 * scale, '#f0cc7e', 0, '#f7dda2', scale);
    line([[x + scale, y - 5 * scale], [x - 2 * scale, y], [x + scale, y + 4 * scale]], '#b58545', 1.5 * scale);
  }

  function panel(rect, heading = null) {
    round(rect.x, rect.y + 4, rect.w, rect.h, 12, '#0d221f60');
    round(rect.x, rect.y, rect.w, rect.h, 12, P.paper, '#ffffff18');
    if (heading) label(heading, rect.x + 16, rect.y + 22, P.ink, 11);
  }

  function button(x, y, w, h, title, action, data, variant = 'green') {
    const hovered = over(x, y, w, h);
    const fill = variant === 'gold' ? (hovered ? '#f2d596' : '#e8be76') : variant === 'light' ? (hovered ? '#e4e9d6' : '#e9e4d2') : (hovered ? '#658566' : '#4d7156');
    round(x, y + 2, w, h, 7, '#183e3320');
    round(x, y, w, h, 7, fill, variant === 'gold' ? '#d4a659' : '#ffffff12');
    text(title, x + w / 2, y + h / 2, h > 40 ? 14 : 11, variant === 'green' ? P.white : P.ink, '700', 'center');
    hit(x, y, w, h, action, data);
  }

  function drawCrop(crop, x, y, stage = 3, scale = 1, ready = false) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    const green = crop.leaf;
    if (stage === 0) {
      ellipse(0, 0, 10, 4, '#251a1433');
      ellipse(-1, -2, 5, 3.2, '#d8b382', -0.35, '#f3d8a2', 0.7);
      line([[-1, -4], [1, -1]], '#96734d', 0.8);
      line([[-10, 4], [-4, 2], [8, 3]], '#b3956c', 1.2);
      ctx.restore(); return;
    }
    if (stage === 1) {
      line([[0, 1], [0, -16]], green, 2.4);
      leaf(0, -9, 15, 6, -0.95, green, true);
      leaf(0, -12, 15, 6, 0.95, '#b3c780', true);
      leaf(0, -15, 8, 3.5, 0.1, green);
      ellipse(0, 2, 5, 2, '#41543c25');
      ctx.restore(); return;
    }
    if (stage === 2) ctx.scale(0.73, 0.73);
    const fruit = stage === 3 ? crop.color : '#a1b87c';
    const outline = '#2f493b30';
    if (ready) {
      const glow = ctx.createRadialGradient(0, -14, 3, 0, -14, 35);
      glow.addColorStop(0, '#fff1b84a'); glow.addColorStop(1, '#fff1b800');
      ellipse(0, -14, 36, 33, glow);
    }
    switch (crop.shape) {
      case 'radish':
        line([[0, -9], [-2, -27]], green, 3);
        leaf(-1, -19, 28, 8, -0.75, green, true);
        leaf(0, -20, 30, 8, 0.55, '#94b16a', true);
        leaf(0, -19, 24, 7, 0, '#b3c984', true);
        ellipse(0, -9, 12, 13, fruit, 0, outline);
        ellipse(-4, -13, 3, 6, '#ffdfb34d', -0.4);
        polygon([[-4, 1], [0, 10], [4, 1]], '#eedcc0');
        line([[0, 9], [3, 14]], '#d9c9aa', 1);
        break;
      case 'bean':
        line([[-12, 1], [-9, -52]], '#d5b77c', 3);
        line([[13, 1], [9, -52]], '#d5b77c', 3);
        line([[-12, -36], [12, -36]], '#d5b77c', 2);
        line([[0, 0], [-5, -15], [4, -30], [-1, -45]], green, 3);
        for (let i = 0; i < 4; i++) leaf(i % 2 ? 1 : -4, -10 - i * 10, 18, 7, i % 2 ? 1 : -1, green, true);
        for (const [px, py, a] of [[-11, -23, -0.3], [11, -16, 0.35], [8, -38, 0.2]]) {
          ellipse(px, py, 4.5, 12, fruit, a, '#43664455');
          line([[px, py - 7], [px + 1, py + 6]], '#d6e9a8', 0.8);
        }
        break;
      case 'bell':
        for (const [px, py] of [[-12, -24], [0, -39], [13, -28]]) {
          line([[0, 1], [px * 0.5, py + 12], [px, py]], green, 2);
          leaf(px * 0.5, py + 15, 18, 6, px < 0 ? -1 : 1, green, true);
          ctx.beginPath(); ctx.moveTo(px - 6, py - 1);
          ctx.quadraticCurveTo(px - 7, py - 13, px, py - 13);
          ctx.quadraticCurveTo(px + 7, py - 13, px + 7, py - 1);
          ctx.lineTo(px + 10, py + 3); ctx.quadraticCurveTo(px, py + 8, px - 10, py + 3); ctx.closePath();
          ctx.fillStyle = fruit; ctx.fill();
          ellipse(px, py + 3, 8, 2, '#e9d4e6');
          ellipse(px, py + 5, 1.4, 3, '#e7c56d');
        }
        break;
      case 'tomato':
        line([[0, 2], [-2, -40], [4, -47]], green, 3);
        for (const [px, py, a] of [[0, -19, -1], [0, -32, 1], [0, -39, -0.8], [1, -14, 1.2]]) leaf(px, py, 24, 9, a, green, true);
        for (const [px, py, r] of [[-12, -21, 10], [11, -30, 9], [7, -7, 11]]) {
          ellipse(px, py, r, r * 0.94, fruit, 0, outline);
          star(px, py - r * 0.74, 5, '#52784d', 5, 0.4);
          ellipse(px - 3, py - 3, 2, 3.5, '#fff0c84d', 0.6);
        }
        break;
      case 'corn':
        line([[0, 2], [0, -55]], green, 3);
        leaf(0, -5, 45, 8, -0.8, green, true);
        leaf(1, -12, 41, 8, 0.8, '#8eb16c', true);
        leaf(-1, -27, 30, 5, -0.6, green);
        ellipse(0, -28, 9, 21, fruit, 0.08, '#b9954d55');
        for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) ellipse(-4 + j * 4, -44 + i * 5, 1.4, 1.7, '#fff1a1a0');
        leaf(-7, -7, 32, 6, 0.25, '#86a364', true);
        leaf(5, -8, 28, 5, -0.3, '#abc17a');
        for (let i = 0; i < 4; i++) line([[0, -47], [-6 + i * 4, -60 + i % 2 * 4]], '#d7b879', 1);
        break;
      case 'pepper':
        line([[0, 2], [0, -41]], green, 3);
        leaf(0, -14, 24, 8, -1.1, green, true);
        leaf(0, -25, 24, 8, 0.9, '#82a965', true);
        leaf(0, -35, 20, 7, -0.6, green);
        for (const [px, py] of [[-12, -20], [12, -9], [8, -36]]) {
          star(px, py, 12, fruit, 5, 0.67);
          ellipse(px - 2, py - 2, 2, 4, '#ffe6ac80', 0.6);
          line([[px, py - 8], [px + 3, py - 13]], green, 2);
        }
        break;
      case 'pumpkin':
        leaf(-10, -7, 26, 12, -1.1, green, true);
        leaf(12, -9, 24, 12, 1, green, true);
        ellipse(0, -11, 25, 19, '#bc793d', 0, outline);
        ellipse(-13, -11, 10, 17, fruit, -0.1);
        ellipse(13, -11, 10, 17, fruit, 0.1);
        ellipse(0, -11, 11, 19, fruit);
        line([[-1, -28], [-3, -35], [1, -37]], '#6c7746', 4);
        ctx.beginPath(); ctx.arc(9, -31, 7, -3.1, 1.8); ctx.strokeStyle = green; ctx.lineWidth = 1.8; ctx.stroke();
        ellipse(-4, -15, 2, 9, '#ffe2a459', -0.15);
        break;
      case 'beet':
        for (const [a, length] of [[-0.7, 36], [0, 42], [0.8, 34]]) {
          line([[0, -9], [Math.sin(a) * 12, -24]], '#a96976', 2);
          leaf(Math.sin(a) * 10, -18, length - 10, 10, a, green, true);
        }
        ellipse(0, -7, 14, 13, fruit, 0, outline);
        polygon([[-7, 0], [1, 13], [7, 0]], fruit);
        line([[1, 11], [4, 16]], '#b56881', 1.4);
        ellipse(-5, -11, 3, 5, '#f8c6b45a', -0.3);
        break;
      case 'mushroom':
        round(-6, -24, 12, 29, 5, '#e6d7b2', '#9b856755');
        ellipse(0, -19, 23, 7, '#8d684d');
        ctx.beginPath(); ctx.moveTo(-23, -21); ctx.bezierCurveTo(-21, -49, 20, -49, 23, -21); ctx.quadraticCurveTo(0, -13, -23, -21);
        ctx.fillStyle = fruit; ctx.fill();
        for (const [px, py, r] of [[-9, -29, 3], [5, -34, 4], [15, -25, 2.5], [-1, -23, 2]]) ellipse(px, py, r, r * 0.65, '#f4dec2');
        line([[-3, -15], [-2, 0]], '#fff3d177', 1.5);
        break;
      case 'pear':
        line([[0, 3], [1, -45]], '#7c8b65', 3);
        leaf(1, -30, 25, 9, -0.9, green, true);
        leaf(1, -40, 23, 8, 0.8, green, true);
        for (const [px, py, s] of [[-9, -14, 1], [12, -29, 0.8]]) {
          ctx.save(); ctx.translate(px, py); ctx.scale(s, s);
          ctx.beginPath(); ctx.moveTo(0, -18); ctx.bezierCurveTo(-8, -18, -5, -10, -11, -3); ctx.bezierCurveTo(-20, 17, 20, 17, 11, -3); ctx.bezierCurveTo(5, -10, 7, -18, 0, -18);
          ctx.fillStyle = fruit; ctx.fill();
          line([[0, -16], [3, -23]], '#7b8060', 2);
          ellipse(-4, -1, 2, 5, '#ffffff70', 0.2);
          ctx.restore();
        }
        break;
      case 'leek':
        for (const [px, a] of [[-7, -0.4], [3, 0.2], [9, 0.45]]) {
          line([[px, 3], [px - 1, -23]], fruit, 8);
          leaf(px - 1, -18, 34, 7, a - 0.4, green, true);
          leaf(px - 1, -19, 38, 7, a + 0.3, '#a4c6a5', true);
          for (let i = 0; i < 3; i++) line([[px - 3 + i * 3, 3], [px - 4 + i * 4, 9]], '#d5cca8', 0.8);
        }
        break;
      case 'berry':
        line([[0, 2], [-1, -30]], green, 3);
        for (let i = 0; i < 7; i++) leaf(Math.sin(i * 2.4) * 9, -10 - i % 3 * 9, 23, 9, i * 1.7, green, true);
        for (const [px, py] of [[-13, -17], [5, -30], [12, -10], [-4, -6], [-3, -22]]) {
          ellipse(px, py, 6.5, 7, fruit, 0, '#81a1a666');
          star(px, py - 6, 3.5, '#7c9e8d', 5);
          ellipse(px - 2, py - 1, 1.5, 2, '#ffffff');
        }
        break;
    }
    if (ready) {
      star(25, -35, 5, '#ffdf89');
      star(-21, -17, 3, '#fff1b7');
    }
    ctx.restore();
  }

  function drawTool(id, x, y, scale = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    switch (id) {
      case 'water':
        ctx.beginPath(); ctx.ellipse(-10, -4, 9, 10, 0, 0, Math.PI * 2); ctx.strokeStyle = '#6e998d'; ctx.lineWidth = 4; ctx.stroke();
        polygon([[10, -4], [24, -12], [26, -8], [12, 4]], '#83b3a0', '#426e62');
        ellipse(25, -11, 3.5, 6, '#a3c8b3', -0.5, '#54796c');
        round(-12, -12, 26, 23, 5, '#7ca996', '#466c60', 1.2);
        ellipse(1, -11, 13, 4, '#b9d1b6', 0, '#54796c');
        round(-2, -15, 6, 4, 2, '#5d8d7b');
        line([[-7, -5], [-7, 6]], '#c4dac1', 1.5);
        break;
      case 'trowel':
        line([[-8, -15], [2, 3]], '#ad8155', 6);
        round(-13, -21, 10, 9, 3, '#c7a16e');
        polygon([[-3, -1], [6, -5], [16, 16], [4, 12]], '#b9c6bc', '#748f88');
        line([[3, 1], [11, 12]], '#e2e5cf', 1);
        break;
      case 'hoe':
        line([[-10, 16], [7, -16]], '#b38b5c', 4);
        polygon([[-4, -18], [18, -12], [17, -3], [9, -5], [8, -12], [-5, -14]], '#a5b8ae', '#6c8b7f');
        break;
      case 'shovel':
        ctx.beginPath(); ctx.ellipse(-5, -18, 6, 5, -0.3, 0, Math.PI * 2); ctx.strokeStyle = '#b38b5c'; ctx.lineWidth = 3; ctx.stroke();
        line([[-4, -14], [3, 5]], '#b38b5c', 4);
        polygon([[-5, 2], [10, -2], [15, 12], [9, 20], [-1, 16]], '#aebfb5', '#728f83');
        line([[4, 5], [9, 16]], '#e7e8d5', 1);
        break;
      case 'shears':
        ellipse(-9, 10, 6, 8, null, -0.4, '#bd8263', 3);
        ellipse(8, 10, 6, 8, null, 0.4, '#bd8263', 3);
        polygon([[-5, 3], [10, -20], [6, -2], [1, 5]], '#a8bcb4', '#718f83');
        polygon([[5, 3], [-11, -20], [-6, -1], [-1, 5]], '#d2d7c8', '#718f83');
        ellipse(0, 1, 2.5, 2.5, '#d8b26f');
        break;
      case 'spray':
        polygon([[-10, -1], [-6, -9], [5, -9], [12, 0], [11, 17], [-10, 17]], '#b3c9bb', '#6e9488');
        round(-4, -18, 17, 8, 2, '#709a8b');
        round(-7, -20, 12, 4, 1, '#96b3a2');
        line([[7, -10], [12, -5]], '#709a8b', 3);
        droplet(0, 7, 5, '#edf0d4');
        break;
      case 'fertiliser':
        polygon([[-12, -14], [12, -14], [15, 18], [-15, 18]], '#d8b77d', '#ad8b5c');
        line([[-10, -12], [10, -12]], '#f5dba5', 2);
        leaf(0, 10, 20, 7, 0.45, '#66895a', true);
        line([[0, 11], [-2, 0]], '#66895a', 1.5);
        break;
      case 'scarecrow':
        line([[0, -2], [0, 22]], '#a77d52', 3);
        line([[-18, -3], [18, -3]], '#a77d52', 3);
        polygon([[-6, -7], [6, -7], [10, 12], [-9, 12]], '#b77c62');
        ellipse(0, -15, 7, 8, '#e3c992');
        ellipse(0, -20, 15, 3, '#cfac71');
        round(-7, -29, 14, 10, 3, '#cfac71');
        ellipse(-2, -15, 0.8, 1, P.ink); ellipse(3, -15, 0.8, 1, P.ink);
        break;
      case 'compost':
        round(-17, -8, 34, 27, 3, '#8c9c6d', '#586f4e');
        for (let i = 0; i < 3; i++) line([[-15, i * 7 - 2], [15, i * 7 - 2]], '#c1c598', 1);
        polygon([[-19, -10], [-13, -17], [19, -17], [16, -9]], '#acba8b', '#657d57');
        leaf(0, -12, 13, 5, 0.5, '#d2d6a7');
        break;
    }
    ctx.restore();
  }

  function header() {
    round(24, 18, 1232, 72, 13, '#243d33', '#ffffff0b');
    ctx.save(); ctx.translate(51, 50);
    leaf(0, 14, 41, 14, 0.34, '#dfaa6e', true);
    leaf(1, 13, 29, 10, -0.46, '#a9be87', true);
    star(6, -19, 4, '#f5cf91'); ctx.restore();
    text('EMBERGARDEN', 81, 42, 30, '#f5ecd6', '700', 'left', true);
    label('GROW THROUGH THE SEASONS', 83, 67, '#b5c3a4', 9, 1.8);
    line([[351, 33], [351, 73]], '#6b806044');
    label('YEAR 01  /  A GARDEN OF YOUR OWN', 375, 35, '#acbba1', 9, 1);
    text(`${SEASONS[world.season].name.toUpperCase()}  /  DAY ${String(world.day).padStart(2, '0')}`, 375, 60, 21, '#f2e8cc', '700');
    coin(690, 47, 1.35);
    text(world.score.toLocaleString('en-US'), 714, 42, 30, '#f4d296', '700', 'left', true);
    label('HARVEST COINS', 715, 65, '#c4c5a4', 8, 0.9);
    text(`${world.coins} in purse`, 842, 39, 12, '#e7d9b8', '700');
    text(`${world.stats.quests.length} / 3 season quests`, 842, 61, 11, '#b8c6ad');
    const controls = [
      { x: 1063, title: '?', action: 'help', tip: 'Field notes · H' },
      { x: 1125, title: world.muted ? 'OFF' : 'ON', action: 'mute', tip: 'Sound · M' },
      { x: 1187, title: 'II', action: 'pause', tip: 'Take a breath · P / Esc' },
    ];
    controls.forEach(control => {
      round(control.x, 29, 48, 37, 7, over(control.x, 29, 48, 37) ? '#58705a' : '#344e3f', '#71846544');
      text(control.title, control.x + 24, 48, control.action === 'mute' ? 10 : 19, '#eee4ca', '700', 'center');
      label(control.action === 'help' ? 'HELP' : control.action === 'mute' ? 'SOUND' : 'PAUSE', control.x + 4, 77, '#a9b99d', 7, 0.7);
      hit(control.x, 29, 48, 40, control.action, null, control.tip);
    });
  }

  function seeds() {
    panel(LAYOUT.seeds, 'THE SEED BANK');
    text('Twelve small possibilities', 40, 153, 10, P.muted);
    CROPS.forEach((crop, index) => {
      const x = 32, y = 170 + index * 35;
      const active = world.tool === 'trowel' && world.selectedSeed === crop.id;
      const hovered = over(x, y, 159, 34);
      if (active || hovered) round(x, y, 158, 33, 6, active ? '#dce5cd' : '#e9e5d3', active ? '#b1c396' : null);
      else if (index % 2 === 0) round(x, y, 158, 33, 5, '#e8e3cf50');
      drawCrop(crop, 49, y + 27, 3, 0.46);
      text(crop.name, 70, y + 10, crop.name.length > 11 ? 10.5 : 11.5, P.ink, active ? '700' : '400');
      const preferred = crop.season === world.season;
      text(`${crop.days}d · ${crop.water} water · ${SEASONS[crop.season].name.slice(0, 3)}`, 70, y + 25, 8.5, preferred ? '#618252' : '#8a8c7b');
      text(world.seeds[crop.id], 176, y + 14, 12, P.ink, '700', 'center');
      text(seedShortcut(index), 176, y + 27, 7, '#969b87', '400', 'center');
      hit(x, y, 159, 34, 'seed', crop.id, `${crop.name} · ${crop.days} days · ${currentPrice(world, crop.id)} coins at market. Shift+${seedShortcut(index)} to select.`);
      round(195, y + 6, 17, 23, 4, over(195, y + 6, 17, 23) ? '#d2debf' : '#e7e1cc', '#d5d1b9');
      text('+', 203.5, y + 17, 13, '#758466', '700', 'center');
      hit(195, y + 6, 17, 23, 'buy', crop.id, `Buy 3 ${crop.name} seeds · ${crop.seedPrice * 3} purse coins`);
    });
    line([[40, 605], [204, 605]], P.line);
    const featured = CROP_BY_ID[SEASONS[world.season].feature];
    label(`${SEASONS[world.season].name.toUpperCase()} FAVORITE`, 41, 621, '#8b8056', 8, 1.1);
    drawCrop(featured, 54, 656, 3, 0.54);
    text(featured.name, 77, 642, 11, P.ink, '700');
    text(`${featured.price * 2} coins · double value`, 77, 660, 9, '#9a7a42');
    round(182, 638, 25, 21, 5, '#e8c789'); text('2×', 194, 649, 11, '#796039', '700', 'center');
  }

  function calendar() {
    panel(LAYOUT.calendar, 'THE SEASONS');
    label('7 DAYS EACH', 1170, 130, P.muted, 8, 0.4);
    SEASONS.forEach((season, index) => {
      const x = 1008 + index * 59.5;
      round(x, 149, 57, 28, 5, index === world.season ? '#4f7358' : '#e6e1ce');
      text(season.name, x + 28.5, 163, 10, index === world.season ? P.white : '#8c8e7b', index === world.season ? '700' : '400', 'center');
      if (index < world.season) line([[x + 47, 158], [x + 50, 162], [x + 54, 155]], '#8b9e78', 1.2);
    });
    for (let day = 1; day <= 7; day++) {
      const x = 1008 + (day - 1) * 34;
      const current = day === world.day;
      round(x, 190, 30, 37, 5, current ? '#e5b36d' : day < world.day ? '#dce3cc' : '#ece7d7', current ? '#c69b59' : null);
      text(day, x + 15, 208, current ? 17 : 13, current ? '#453f2d' : '#939681', current ? '700' : '400', 'center', true);
      if (day < world.day) ellipse(x + 15, 222, 1.5, 1.5, '#7d9a6b');
      if (current) star(x + 15, 184, 3, '#d9aa65');
    }
    line([[1012, 238], [1240, 238]], P.line);
    const featured = CROP_BY_ID[SEASONS[world.season].feature];
    text(`Market favorite · ${featured.name}`, 1012, 253, 10, '#777e65');
    round(1216, 244, 26, 18, 4, '#e9cb8a'); text('2×', 1229, 253, 10, '#7c623b', '700', 'center');
    text(`Day ${world.absoluteDay} of 28`, 1012, 276, 10, '#90917d');
    text('GROW THROUGH IT.', 1240, 276, 8, '#7e8d72', '700', 'right');
  }

  function harvest() {
    panel(LAYOUT.harvest, 'HARVEST STORE');
    const count = Object.values(world.harvest).reduce((sum, value) => sum + value, 0);
    text(`${count} gathered`, 1240, 328, 10, '#8a8c75', '400', 'right');
    text('A basket of good things.', 1012, 349, 10, '#858b76');
    CROPS.forEach((crop, index) => {
      const column = index >= 6 ? 1 : 0;
      const row = index % 6;
      const x = 1009 + column * 121;
      const y = 368 + row * 24;
      if (world.harvest[crop.id] > 0) round(x, y, 115, 23, 4, '#e2e7ce');
      drawCrop(crop, x + 11, y + 21, 3, 0.36);
      fitted(crop.name, x + 26, y + 10, 75, 9.2, world.harvest[crop.id] ? P.ink : '#969783', world.harvest[crop.id] ? '700' : '400');
      text(world.harvest[crop.id], x + 108, y + 11, 11, world.harvest[crop.id] ? '#4f7457' : '#a7a995', '700', 'right');
      hit(x, y, 115, 23, 'inspect', crop.id, `${crop.name} · ${world.harvest[crop.id]} stored · ${currentPrice(world, crop.id)} coins each`);
    });
    button(1008, 526, 236, 29, count ? `SELL BASKET   ·   +${inventoryValue(world)} COINS` : 'SELL BASKET   ·   WAITING TO GROW', 'sell', null, count ? 'gold' : 'light');
  }

  function quests() {
    panel(LAYOUT.quests, 'LITTLE PROMISES');
    text(`${world.stats.quests.length} / 3`, 1240, 602, 11, '#6e8763', '700', 'right');
    text(`A few good things this ${SEASONS[world.season].name.toLowerCase()}.`, 1012, 620, 9.5, P.muted);
    QUESTS[world.season].forEach((quest, index) => {
      const y = 643 + index * 44;
      const complete = world.stats.quests.includes(quest.id);
      const progress = Math.min(quest.target, world.questProgress?.[quest.id] || 0);
      text(quest.detail, 1012, y, 11, complete ? '#769366' : '#53614c', '700');
      text(complete ? 'KEPT' : `+${quest.reward}`, 1240, y, 10, complete ? '#769366' : '#b08a4d', '700', 'right');
      round(1012, y + 15, 176, 4, 2, '#dedec8');
      if (progress) round(1012, y + 15, 176 * progress / quest.target, 4, 2, complete ? '#93ad77' : '#d5b06b');
      text(`${progress} / ${quest.target}`, 1240, y + 17, 9, '#91947e', '400', 'right');
      hit(1008, y - 9, 236, 37, 'inspect', null, `${quest.label} · ${quest.detail} · ${quest.reward} bonus coins`);
    });
  }

  function belt() {
    panel(LAYOUT.belt);
    label('THE SHED', 41, 715, P.ink, 10, 1.4);
    drawTool('water', 51, 743, 0.46);
    round(73, 733, 61, 7, 3, '#d2d9c1');
    if (world.can) round(73, 733, 61 * world.can / CAN_CAPACITY, 7, 3, '#8cafaa');
    text(`${world.can}/${CAN_CAPACITY}`, 102, 751, 10, '#62897c', '700', 'center');
    text(`${world.compost} compost`, 42, 767, 9, '#94927a');
    TOOLS.forEach((tool, index) => {
      const x = 153 + index * 90;
      const active = world.tool === tool.id;
      round(x, 704, 83, 68, 7, active ? '#dfc58f' : over(x, 704, 83, 68) ? '#e4e8d4' : '#eae5d2', active ? '#b99959' : '#dcd9c2');
      if (active) round(x + 24, 701, 35, 3, 1, '#fae0a5');
      text(tool.key, x + 9, 714, 9, active ? '#86693c' : '#9a9d87', '700');
      drawTool(tool.id, x + 43, 735, 0.7);
      text(tool.short, x + 42, 760, 10, active ? '#5c5037' : '#758166', active ? '700' : '400', 'center');
      hit(x, 704, 83, 68, 'tool', tool.id, `${tool.key} · ${tool.name} — ${tool.help}`);
    });
  }

  function terrain() {
    const { x, y, w, h } = LAYOUT.garden;
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.clip();
    const ground = ctx.createLinearGradient(0, 174, 0, 675);
    ground.addColorStop(0, '#bdc29a'); ground.addColorStop(0.5, SEASONS[world.season].ground); ground.addColorStop(1, '#859a76');
    ctx.fillStyle = ground; ctx.fillRect(x, y, w, h);
    const sky = ctx.createLinearGradient(0, 174, 0, 243);
    sky.addColorStop(0, '#ead9ad'); sky.addColorStop(1, '#c7c99e'); ctx.fillStyle = sky; ctx.fillRect(x, 174, w, 74);
    ellipse(455 + world.daylight * 240, 202, 27, 27, '#f9edbf9a');
    ctx.beginPath(); ctx.moveTo(236, 233); ctx.bezierCurveTo(365, 169, 412, 236, 560, 214); ctx.bezierCurveTo(750, 161, 854, 218, 980, 205); ctx.lineTo(980, 268); ctx.lineTo(236, 268); ctx.closePath(); ctx.fillStyle = '#98aa82'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(236, 251); ctx.bezierCurveTo(420, 214, 514, 252, 629, 225); ctx.bezierCurveTo(770, 204, 882, 248, 980, 226); ctx.lineTo(980, 280); ctx.lineTo(236, 280); ctx.closePath(); ctx.fillStyle = '#7b9374'; ctx.fill();
    // A tiny potting house and its glass roof, beyond the fence.
    round(740, 203, 65, 42, 1, '#c1b491');
    polygon([[732, 205], [772, 183], [815, 205]], '#728c7a', '#647e6c');
    line([[748, 201], [772, 188], [800, 201]], '#c4cfab', 2);
    for (let i = 0; i < 4; i++) round(747 + i * 14, 211, 9, 18, 1, '#b8c7ac', '#9dab8d');
    for (let i = 0; i < 29; i++) {
      const px = 241 + i * 26;
      polygon([[px, 269], [px, 235], [px + 6, 228], [px + 12, 235], [px + 12, 269]], i % 3 ? '#c3b88e' : '#d0c59d', '#aaac83', 0.8);
    }
    round(236, 245, 744, 5, 0, '#a6a47c'); round(236, 263, 744, 5, 0, '#a6a47c');
    ctx.beginPath(); ctx.moveTo(246, 215); ctx.quadraticCurveTo(610, 279, 970, 211); ctx.strokeStyle = '#526b4d'; ctx.lineWidth = 1; ctx.stroke();
    for (let i = 0; i < 18; i++) {
      const t = (i + 0.5) / 18;
      const px = 246 + t * 724, py = (1 - t) * (1 - t) * 215 + 2 * t * (1 - t) * 279 + t * t * 211;
      line([[px, py], [px, py + 5]], '#6e7754', 1);
      ellipse(px, py + 7, 2.7, 3.5, '#f9e5ac');
    }
    round(506, 245, 200, 20, 4, '#6a7d5c', '#c2c092');
    label('SOMETHING GOOD IS GROWING', 521, 255, '#ece6c7', 7.4, 0.65);
    // Worn garden paths; little inset stones keep the space lived in.
    round(239, 434, 738, 45, 21, '#c2ba94');
    round(470, 279, 27, 354, 12, '#c2ba9480');
    round(710, 280, 27, 353, 12, '#c2ba9480');
    round(239, 631, 738, 30, 15, '#bdb68e');
    for (let i = 0; i < 19; i++) {
      const px = 253 + i * 38;
      const py = 447 + Math.sin(i * 4.5) * 5;
      ellipse(px, py, 13 + i % 3, 4, '#d6cfab70', i % 2 * 0.2);
      ellipse(px + 8, 646, 10, 3, '#dfd4ae70', -0.2);
    }
    for (let i = 0; i < 240; i++) {
      const px = 240 + (i * 89.23) % 734;
      const py = 280 + (i * 47.19) % 354;
      const color = i % 3 ? '#617e563d' : '#c7d2a666';
      line([[px - 2, py], [px, py - 4 - i % 4], [px + 1, py]], color, 1);
      if (i % 11 === 0) ellipse(px + 3, py - 2, 1.7, 1.4, '#f1dda0a0');
    }
    // Ferns and tiny flowers around the garden's edges.
    for (const [px, py, s] of [[242, 312, 1], [974, 341, 1.2], [245, 604, 1.1], [970, 612, 1.4], [327, 662, 0.6], [850, 661, 0.7]]) {
      ctx.save(); ctx.translate(px, py); ctx.scale(s, s);
      for (let j = -2; j <= 2; j++) leaf(0, 4, 30 + j % 2 * 7, 7, j * 0.48, j % 2 ? '#6f895b' : '#779866', true);
      ellipse(11, -17, 3.5, 3, '#e9c69a'); ellipse(-9, -12, 3, 3, '#e0b7a0');
      ctx.restore();
    }
    drawCompost();
    drawWell();
    ctx.restore();
  }

  function drawWell() {
    const x = 925, y = 261;
    ellipse(x, y + 21, 38, 10, '#44593e26');
    line([[x - 24, y + 7], [x - 24, y - 35]], '#907953', 5);
    line([[x + 24, y + 7], [x + 24, y - 35]], '#907953', 5);
    round(x - 28, y - 2, 56, 24, 2, '#a9b6a3', '#7d9385');
    for (let i = 0; i < 3; i++) line([[x - 25, y + i * 8], [x + 25, y + i * 8]], '#c8ceb5', 1);
    line([[x - 10, y], [x - 10, y + 8]], '#7d9385', 1); line([[x + 11, y + 9], [x + 11, y + 16]], '#7d9385', 1);
    ellipse(x, y - 2, 29, 10, '#cfceb0', 0, '#e2dcbb', 2);
    ellipse(x, y - 3, 22, 6, '#6d9995');
    ellipse(x - 4, y - 4, 10, 2, '#b3d1c4');
    polygon([[x - 38, y - 32], [x, y - 52], [x + 38, y - 32]], '#637e67', '#4e6a55', 1.5);
    line([[x - 33, y - 30], [x + 33, y - 30]], '#a0b18a', 3);
    for (let i = 0; i < 4; i++) line([[x - 27 + i * 16, y - 35], [x - 4 + i * 6, y - 47]], '#8fa17b', 1);
    line([[x, y - 30], [x, y - 7]], '#d8c89b', 1.2);
    round(x - 6, y - 11, 12, 9, 2, '#c7ab7a');
    round(891, 284, 68, 15, 4, '#e4dcc0', '#a8ad88'); text('REFILL WELL', x, 292, 7, '#5d785d', '700', 'center');
    hit(884, 211, 80, 88, 'refill', null, 'Fresh well water · refill your can to 12/12');
  }

  function drawCompost() {
    drawTool('compost', 277, 258, 1.2);
    round(248, 282, 63, 14, 3, '#e1d6b7', '#a6a77f'); text('COMPOST', 279, 289, 7, '#667c58', '700', 'center');
    hit(248, 225, 63, 71, 'compost', null, 'Recycle 1 stored crop into 3 compost');
  }

  function bed(index) {
    const bx = 257 + index % 3 * 240;
    const by = 305 + Math.floor(index / 3) * 187;
    round(bx - 3, by + 9, 220, 124, 13, '#3a4a3733');
    round(bx, by + 15, 214, 110, 9, '#8a5e43', '#78513b', 1);
    round(bx, by + 3, 214, 111, 8, '#bd8860', '#8d6246', 1.5);
    round(bx + 9, by + 10, 196, 91, 5, '#72523c', '#dcc092', 1);
    round(bx + 12, by + 12, 190, 86, 4, '#6a4d38');
    line([[bx + 4, by + 113], [bx + 210, by + 113]], '#d39c6d', 1.2);
    line([[bx + 8, by + 119], [bx + 203, by + 119]], '#9b6b4d', 1);
    for (const px of [bx + 5, bx + 209]) {
      round(px - 3, by + 5, 7, 119, 2, '#c69367', '#9b6d4e');
      for (const py of [by + 14, by + 106]) ellipse(px, py, 1.3, 1.3, '#79583e');
    }
    for (let j = 0; j < 21; j++) {
      const px = bx + 15 + j * 59 % 184;
      const py = by + 19 + j * 37 % 71;
      ellipse(px, py, j % 2 + 0.8, 0.8, j % 2 ? '#d3ae7755' : '#422c2440');
    }
    round(bx + 11, by + 109, 27, 14, 3, '#dbc092', '#ad875e');
    text(String(index + 1).padStart(2, '0'), bx + 24.5, by + 116, 8, '#755a3b', '700', 'center');
    const currentBed = world.beds[index];
    if (currentBed.guard) drawTool('scarecrow', bx + 199, by + 15, 0.88);
    if (currentBed.spray) {
      leaf(bx + 185, by + 117, 11, 5, 0.6, '#bbd0ae');
      text(currentBed.spray, bx + 197, by + 117, 8, '#e0e3b4');
    }
    for (const plot of world.plots.filter(item => item.bed === index)) drawPlot(plot);
  }

  function drawPlot(plot) {
    const hovered = over(plot.x - 43, plot.y - 23, 86, 48);
    const wet = plot.moisture / 4;
    ellipse(plot.x, plot.y + 5, 39, 21, wet > 0 ? `rgba(40, 37, 29, ${0.18 + wet * 0.27})` : '#84634770');
    ellipse(plot.x, plot.y + 6, 33, 17, null, 0, wet > 0 ? '#abbea144' : '#bf9b6540', 0.9);
    if (plot.id === world.selectedPlot || hovered) {
      ctx.save(); ctx.setLineDash([4, 4]);
      ellipse(plot.x, plot.y + 3, 42, 23, null, 0, hovered ? '#f7df9d' : '#decc96aa', 1.5); ctx.restore();
    }
    if (plot.crop) {
      const stage = growthStage(plot);
      drawCrop(CROP_BY_ID[plot.crop.id], plot.x, plot.y + 3, stage, 1.03, stage === 3);
      if (stage === 3) {
        ellipse(plot.x + 31, plot.y - 28, 6.5, 6.5, '#e9c77e', 0, '#fae3aa', 1);
        line([[plot.x + 28, plot.y - 28], [plot.x + 30, plot.y - 26], [plot.x + 34, plot.y - 31]], '#836c37', 1.2);
      }
      if (!plot.moisture && stage < 3) droplet(plot.x + 31, plot.y - 17, 3, '#d2ad7e');
    } else {
      line([[plot.x - 13, plot.y + 3], [plot.x + 13, plot.y + 3]], '#c19c6c66', 1);
      line([[plot.x - 9, plot.y + 9], [plot.x + 9, plot.y + 9]], '#c19c6c44', 1);
    }
    for (let i = 0; i < 4; i++) droplet(plot.x - 12 + i * 8, plot.y + 22, 2, i < plot.moisture ? '#b5d5ca' : '#bba37f60');
    if (plot.fertilised) star(plot.x - 30, plot.y + 16, 3.5, '#e2cd80');
    if (plot.aerated) text('≋', plot.x + 29, plot.y + 18, 9, '#d6b979');
    const crop = plot.crop ? CROP_BY_ID[plot.crop.id] : null;
    const tip = crop ? `${crop.name} · ${['seed', 'sprout', 'growing', 'READY TO HARVEST'][growthStage(plot)]} · moisture ${plot.moisture}/4` : `Bed ${plot.bed + 1} · a home for your next seed · moisture ${plot.moisture}/4`;
    hit(plot.x - 43, plot.y - 23, 86, 48, 'plot', plot.id, tip);
  }

  function drawPest(pest) {
    const kind = PESTS[pest.kind];
    const bounce = Math.sin(pest.age * 4 + pest.id) * 1.1;
    ctx.save(); ctx.translate(pest.x, pest.y + bounce);
    ellipse(0, 8, 16, 5, '#2c352d44');
    const c = kind.color;
    switch (kind.shape) {
      case 'slug':
        ctx.beginPath(); ctx.moveTo(-18, 6); ctx.quadraticCurveTo(-11, -7, 2, -3); ctx.quadraticCurveTo(17, -16, 16, 5); ctx.quadraticCurveTo(1, 13, -18, 6); ctx.fillStyle = c; ctx.fill();
        line([[9, -5], [7, -15]], c, 3); line([[15, -5], [18, -14]], c, 3);
        ellipse(7, -15, 2, 2, '#46524b'); ellipse(18, -14, 2, 2, '#46524b');
        line([[-12, 5], [1, 6], [11, 4]], '#ead0d9', 1);
        break;
      case 'aphid':
        for (const side of [-1, 1]) for (let i = 0; i < 3; i++) line([[side * 6, -5 + i * 5], [side * 15, -10 + i * 8]], '#6e7950', 1.7);
        ellipse(0, 1, 11, 13, c, -0.2, '#a4a55a');
        ellipse(1, -11, 7, 6, '#c3ca6d');
        ellipse(-2, -12, 1.5, 1.5, '#44513b'); ellipse(5, -12, 1.5, 1.5, '#44513b');
        line([[-3, -16], [-6, -23]], '#7b8550', 1); line([[5, -16], [10, -22]], '#7b8550', 1);
        ellipse(-3, -1, 2.5, 5, '#eef0b780', -0.2);
        break;
      case 'weevil':
        for (const side of [-1, 1]) for (let i = 0; i < 3; i++) line([[side * 5, -7 + i * 6], [side * 15, -11 + i * 9]], '#745c43', 1.8);
        ellipse(0, 0, 10, 14, c, 0, '#8b684a');
        line([[0, -12], [0, 12]], '#9b6c4b', 1.2);
        ellipse(0, -13, 7, 6, '#9d785b');
        line([[1, -17], [9, -23]], '#a1815e', 4);
        ellipse(4, -14, 1.5, 1.5, '#f0d8a0');
        for (const px of [-5, 5]) for (const py of [-4, 4]) ellipse(px, py, 1.3, 2, '#f1c98e');
        break;
      case 'snail':
        round(-18, 2, 37, 9, 5, '#aab18d');
        ellipse(-3, -2, 13, 13, c, 0, '#a6845e', 1.3);
        ctx.beginPath(); ctx.arc(-3, -2, 8, 0.2, Math.PI * 2); ctx.arc(-3, -2, 4, 0.2, Math.PI * 2); ctx.strokeStyle = '#b48a5f'; ctx.lineWidth = 1.5; ctx.stroke();
        line([[13, 2], [15, -10]], '#aab18d', 3); line([[17, 3], [23, -7]], '#aab18d', 3);
        ellipse(15, -11, 1.5, 1.5, '#4d5f48'); ellipse(23, -8, 1.5, 1.5, '#4d5f48');
        break;
      case 'moth':
        for (const side of [-1, 1]) {
          ellipse(side * 11, -6, 9, 15, c, side * 0.65, '#8889ae');
          ellipse(side * 10, 7, 7, 9, '#c8bcd7', side * -0.6);
          ellipse(side * 14, -9, 3, 4, '#ece1c4', side * 0.65);
        }
        ellipse(0, 0, 3, 12, '#737b88');
        line([[-1, -11], [-5, -19]], '#66727d', 1); line([[1, -11], [5, -19]], '#66727d', 1);
        break;
    }
    round(15, -33, 13, 15, 4, '#f1ca83', '#b79960'); text('!', 21.5, -25, 10, '#80623d', '700', 'center');
    ctx.restore();
    hit(pest.x - 23, pest.y - 23, 48, 40, 'pest', pest.id, `${kind.name} · click to shoo · ${Math.ceil(pest.hunger)}s before it eats`);
  }

  function gardener() {
    const actor = world.gardener;
    const walking = Math.hypot(actor.targetX - actor.x, actor.targetY - actor.y) > 2;
    const stride = walking ? Math.sin(actor.walk) * 4 : 0;
    const watering = actor.action?.type === 'water';
    const chasing = actor.action?.type === 'chase';
    ctx.save(); ctx.translate(actor.x, actor.y);
    ellipse(0, 0, 19, 6, '#263d3340');
    line([[-7, -19], [-9 - stride, -3]], '#425d51', 8);
    line([[6, -19], [9 + stride, -3]], '#3e594d', 8);
    ellipse(-11 - stride, -3, 7, 4, '#785e46'); ellipse(11 + stride, -3, 7, 4, '#785e46');
    round(-16, -48, 13, 26, 5, '#d3ad6d', '#aa8952');
    polygon([[-12, -49], [9, -50], [16, -20], [-16, -20]], '#5b9388', '#416f65', 1);
    round(-6, -31, 13, 10, 2, '#81ada0');
    line([[0, -44], [2, -22]], '#adc4a9', 1);
    ellipse(1, -46, 2, 2, '#e2c68f');
    line([[-10, -43], [-19, -26]], '#6da093', 7);
    ellipse(-20, -25, 4, 4, '#dfb38d');
    if (chasing) {
      line([[10, -44], [20, -60], [23, -72]], '#6da093', 7);
      ellipse(23, -74, 4, 5, '#edc39b');
      line([[30, -77], [36, -80]], '#f8e3b6', 2); line([[31, -69], [39, -69]], '#f8e3b6', 2);
      drawTool(world.tool, -25, -29, 0.64);
    } else {
      line([[10, -43], [22, watering ? -36 : -28]], '#6da093', 7);
      ellipse(23, watering ? -36 : -28, 4, 4, '#e8bc95');
      ctx.save(); ctx.translate(29, watering ? -31 : -23); if (watering) ctx.rotate(0.22);
      drawTool(world.tool, 0, 0, 0.8); ctx.restore();
    }
    round(-5, -57, 12, 12, 4, '#deb18a');
    ellipse(0, -64, 13, 14, '#edc39b', -0.05, '#ab87603d');
    ellipse(-4, -63, 1.2, 1.4, '#465345'); ellipse(6, -63, 1.2, 1.4, '#465345');
    ellipse(-8, -59, 3, 1.8, '#d5967e70'); ellipse(9, -59, 2.5, 1.8, '#d5967e70');
    line([[0, -57], [4, -57]], '#ae8262', 1);
    polygon([[-8, -51], [10, -53], [11, -46], [-6, -45]], '#c87f61');
    polygon([[4, -49], [14, -44], [12, -34], [6, -42]], '#d9926a');
    ellipse(-1, -75, 24, 6, '#b99159', -0.06);
    ellipse(-1, -77, 24, 5, '#e8c68c', -0.06, '#f4d9a0', 1);
    round(-15, -94, 28, 18, 7, '#dfb77b', '#bd975d');
    round(-15, -81, 28, 4, 1, '#aa7b58');
    leaf(10, -83, 14, 4, 0.7, '#77936b');
    ctx.restore();
    if (watering && actor.action.plotId !== null) {
      const plot = world.plots[actor.action.plotId];
      const sx = actor.x + 49, sy = actor.y - 38;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(plot.x + 16, plot.y - 30, plot.x + 3, plot.y + 2);
      ctx.strokeStyle = '#d2f0e890'; ctx.lineWidth = 2; ctx.setLineDash([3, 5]); ctx.lineDashOffset = -actor.action.age * 24; ctx.stroke(); ctx.setLineDash([]);
      for (let i = 0; i < 14; i++) {
        const t = (i / 14 + actor.action.age * 0.9) % 1;
        const px = (1 - t) ** 2 * sx + 2 * t * (1 - t) * (plot.x + 16) + t * t * (plot.x + 3);
        const py = (1 - t) ** 2 * sy + 2 * t * (1 - t) * (plot.y - 30) + t * t * (plot.y + 2);
        droplet(px + Math.sin(i * 4) * 2, py, 1.5 + t, '#dcf6ee');
      }
      ellipse(plot.x + 2, plot.y + 8, 17, 5, null, 0, '#c8ede7aa', 1);
      text('a little kindness', actor.x - 9, actor.y + 15, 8, '#fbf1cf', '400', 'center', true);
    }
  }

  function effects() {
    for (const effect of world.effects) {
      const t = effect.age / effect.life;
      ctx.save(); ctx.globalAlpha = 1 - t;
      if (effect.type === 'pest') {
        for (let i = 0; i < 5; i++) {
          const angle = i * 1.256 - 1;
          star(effect.x + Math.cos(angle) * t * 35, effect.y + Math.sin(angle) * t * 24 - 10, 3.5, '#f7dfb0');
        }
        text('shoo!', effect.x, effect.y - 25 - t * 14, 14, '#fff0c9', '700', 'center', true);
      } else if (effect.type !== 'water') {
        for (let i = 0; i < 7; i++) {
          const angle = i * 2.4;
          ellipse(effect.x + Math.cos(angle) * t * 32, effect.y - 12 + Math.sin(angle) * t * 24 - t * 15, 2, 3, effect.color, angle);
        }
        if (effect.type === 'harvest') text('+1', effect.x, effect.y - 27 - t * 22, 18, '#ffedb5', '700', 'center', true);
      }
      ctx.restore();
    }
  }

  function lighting() {
    const phase = world.daylight;
    const night = Math.max(0, (phase - 0.62) / 0.38);
    if (phase < 0.2) {
      ctx.fillStyle = `rgba(247, 182, 114, ${(0.2 - phase) * 0.6})`; ctx.fillRect(236, 174, 744, 481);
    }
    if (night) {
      ctx.fillStyle = `rgba(25, 42, 73, ${night * 0.52})`; ctx.fillRect(236, 174, 744, 481);
      for (let i = 0; i < 16; i++) {
        const px = 257 + i * 127 % 704, py = 184 + i * 13 % 34;
        ellipse(px, py, 1, 1, `rgba(255, 240, 196, ${night * 0.8})`);
      }
    }
  }

  function gardenHeader() {
    round(236, 108, 744, 66, [12, 12, 0, 0], '#eae4cd');
    label('YOUR LITTLE PATCH', 254, 130, '#566d50', 10, 1.6);
    text(SEASONS[world.season].weather, 254, 151, 11, '#96957a');
    const phaseName = world.daylight < 0.22 ? 'MORNING' : world.daylight < 0.58 ? 'AFTERNOON' : world.daylight < 0.84 ? 'GOLDEN HOUR' : 'NIGHTFALL';
    const x = 643, y = 134;
    ellipse(x, y, 8, 8, '#dfb869');
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      line([[x + Math.cos(a) * 11, y + Math.sin(a) * 11], [x + Math.cos(a) * 13, y + Math.sin(a) * 13]], '#c5aa65', 1);
    }
    label(phaseName, 663, 132, '#8b8c6e', 8, 0.7);
    round(663, 147, 112, 3, 1, '#d6d6b8'); round(663, 147, Math.max(3, 112 * world.daylight), 3, 1, '#bfa66b');
    button(807, 122, 155, 39, 'END THE DAY   ›', 'endDay');
    text('SPACE', 884, 166, 7, '#92957a', '700', 'center');
    // Persistent information sits outside the changing light.
    round(236, 655, 744, 27, [0, 0, 12, 12], '#dce0c3');
    ellipse(253, 668, 3, 3, '#77946a');
    fitted(world.message, 264, 668, 698, 10, '#607553');
    label('6 BEDS  /  24 PLOTS', 326, 284, '#526e4c', 7.5, 1);
    if (world.pests.length) {
      round(748, 276, 129, 18, 5, '#f0d29c');
      text(`${world.pests.length} ${world.pests.length === 1 ? 'visitor' : 'visitors'} · click to shoo`, 812, 285, 8.5, '#87643e', '700', 'center');
    }
  }

  function toasts() {
    const visible = world.toasts.slice(-2);
    visible.forEach((entry, index) => {
      const x = 398, y = 575 - (visible.length - 1 - index) * 55;
      ctx.save(); ctx.globalAlpha = Math.min(1, (entry.life - entry.age) * 2, entry.age * 5 + 0.2);
      round(x, y + 3, 421, 46, 8, '#183b3340');
      round(x, y, 421, 46, 8, '#f8f0dbeF', entry.color === 'gold' ? '#d7b16d' : entry.color === 'rose' ? '#bd8e7c' : '#aabd94');
      leaf(x + 19, y + 29, 18, 6, 0.6, entry.color === 'gold' ? '#d1ab68' : '#7b9b6b');
      text(entry.title, x + 38, y + 15, 11.5, P.ink, '700');
      fitted(entry.detail, x + 38, y + 32, 370, 9, '#8a8d75'); ctx.restore();
    });
  }

  function modalFrame(x, y, w, h) {
    ctx.fillStyle = '#102b2559'; ctx.fillRect(0, 92, WIDTH, HEIGHT - 92);
    round(x - 5, y + 8, w + 10, h, 19, '#15382d45');
    round(x, y, w, h, 15, '#f6eed9', '#d3c39d', 2);
    round(x + 8, y + 8, w - 16, h - 16, 10, null, '#d9cfb0');
    for (const [px, py, flip] of [[x + 24, y + 32, 1], [x + w - 24, y + 32, -1]]) {
      ctx.save(); ctx.translate(px, py); ctx.scale(flip, 1);
      line([[-4, 21], [5, -7], [20, -16]], '#b5bc91', 1);
      leaf(2, 5, 15, 5, -0.5, '#bbc59d'); leaf(6, -4, 13, 5, 1.05, '#b2c198'); leaf(15, -11, 12, 4, 0.3, '#c7cba6');
      ctx.restore();
    }
  }

  function startScreen() {
    modalFrame(294, 157, 692, 495);
    label('A LITTLE CARE. A LITTLE MAGIC.', 493, 194, '#86916e', 10, 1.5);
    // An ember becomes a leaf: the garden's own little crest.
    ellipse(640, 270, 66, 48, '#e7dfbf');
    leaf(635, 294, 90, 30, 0.24, '#d7a25f', true);
    leaf(642, 294, 68, 24, -0.48, '#93aa77', true);
    star(663, 215, 7, '#e2bb77'); star(590, 253, 4, '#a9b485');
    text('EMBERGARDEN', 640, 342, 51, '#314d3a', '700', 'center', true);
    label('GROW THROUGH THE SEASONS', 493, 383, '#a08252', 12, 1.6);
    text('A small patch. Four seasons. Something worth growing.', 640, 416, 14, '#7c876a', '400', 'center', true);
    const steps = [
      { x: 420, id: 'trowel', title: 'Plant a possibility', desc: 'Choose a seed, then a plot.' },
      { x: 640, id: 'water', title: 'Give it a little care', desc: 'Water. Refill. Shoo visitors.' },
      { x: 860, id: 'shears', title: 'Gather the good things', desc: 'Harvest, sell, grow again.' },
    ];
    steps.forEach(step => { drawTool(step.id, step.x, 466, 0.75); text(step.title, step.x, 499, 12, '#596e50', '700', 'center'); text(step.desc, step.x, 519, 10, '#92947c', '400', 'center'); });
    button(504, 552, 272, 48, 'LET’S GROW   →', 'start');
    text('1–9 tools   ·   Shift + number seeds   ·   Space next day   ·   H field notes', 640, 625, 10, '#8c9179', '400', 'center');
  }

  function tallyScreen() {
    const tally = world.tally;
    const season = SEASONS[tally.season];
    modalFrame(409, 166, 462, 487);
    label('A SEASON TO REMEMBER', 535, 200, '#8c9975', 10, 1.4);
    text(`${season.name}, gathered.`, 640, 244, 36, '#3d5940', '400', 'center', true);
    text(season.subtitle, 640, 280, 13, '#96977b', '400', 'center', true);
    line([[418, 306], [862, 306]], '#d9d0b1');
    const cards = [
      { x: 421, value: tally.count, title: 'CROPS GATHERED' },
      { x: 567, value: tally.coins, title: 'COINS EARNED' },
      { x: 713, value: `${tally.quests.length}/3`, title: 'PROMISES KEPT' },
    ];
    cards.forEach(card => { round(card.x, 326, 135, 83, 8, '#e8e3cb'); text(card.value, card.x + 67, 356, 32, '#57754e', '700', 'center', true); label(card.title, card.x + 12, 391, '#8c9275', 7.3, 0.65); });
    label(tally.sold > 0 ? `FROM YOUR GARDEN · ${tally.sold} SOLD AT MARKET` : 'FROM YOUR GARDEN', 421, 429, '#8e9976', 9, 1);
    const gathered = CROPS.filter(crop => tally.harvests[crop.id] > 0);
    if (!gathered.length) text('Next season, a new beginning.', 640, 476, 16, '#91977d', '400', 'center', true);
    gathered.forEach((crop, index) => {
      const x = 440 + index % 6 * 77;
      const y = 467 + Math.floor(index / 6) * 49;
      drawCrop(crop, x, y, 3, 0.56);
      text(`×${tally.harvests[crop.id]}`, x + 22, y - 5, 9, '#87916f', '700', 'center');
      text(crop.name, x, y + 13, 7.5, '#87916f', '400', 'center');
    });
    if (tally.best) {
      text('The pride of this patch', 421, 551, 11, '#98977a', '400', 'left', true);
      text(CROP_BY_ID[tally.best].name, 855, 551, 14, '#658254', '700', 'right');
    }
    button(421, 575, 438, 39, tally.season === 3 ? 'THE YEAR, REMEMBERED   →' : `HELLO, ${SEASONS[tally.season + 1].name.toUpperCase()}   →`, 'continue');
    text('The roots stay. The light changes.', 640, 632, 10, '#a29e82', '400', 'center', true);
  }

  function yearScreen() {
    modalFrame(337, 156, 606, 501);
    label('TWENTY-EIGHT LITTLE BEGINNINGS', 477, 194, '#8f9c76', 10, 1.2);
    text('A year well grown.', 640, 239, 40, '#3d5940', '400', 'center', true);
    text('You made a little corner of the world bloom.', 640, 278, 14, '#8a9276', '400', 'center', true);
    coin(550, 343, 2.5); text(world.earned.toLocaleString('en-US'), 598, 340, 56, '#9c7e43', '700', 'left', true);
    label('TOTAL COINS EARNED', 542, 391, '#9f966f', 10, 1.3);
    const values = [[world.totalHarvested, 'CROPS GATHERED'], [world.totalPests, 'VISITORS SHOOED'], [`${world.totalQuests}/12`, 'PROMISES KEPT']];
    values.forEach(([value, title], i) => { const x = 445 + i * 195; text(value, x, 449, 30, '#638357', '700', 'center', true); text(title, x, 478, 9, '#929778', '700', 'center'); });
    text(`${world.score} harvest coins · ${world.earned - world.score} quest coins`, 640, 516, 12, '#929174', '400', 'center');
    button(442, 552, 396, 47, 'PLANT ANOTHER BEGINNING   ↻', 'restart');
    text(`Garden seed: ${world.seed} · Every ending leaves a seed.`, 640, 630, 10, '#a2a087', '400', 'center', true);
  }

  function pauseScreen() {
    modalFrame(426, 253, 428, 271);
    label('THE GARDEN CAN WAIT', 536, 291, '#9aa17e', 9, 1.2);
    text('Take a little breath.', 640, 340, 33, '#506c4b', '400', 'center', true);
    text('Your leaves and little visitors are resting, too.', 640, 382, 12, '#979a80', '400', 'center');
    button(464, 420, 352, 43, 'BACK TO THE GARDEN', 'pause');
    text('P or Escape to return', 640, 494, 10, '#a2a18a', '400', 'center');
  }

  function helpScreen() {
    modalFrame(287, 126, 706, 563);
    label('FIELD NOTES', 577, 162, '#8d9975', 11, 1.6);
    text('Good things take a little care.', 640, 202, 32, '#4d6b47', '400', 'center', true);
    text('Choose a seed → click soil → water → end the day → gather with shears.', 640, 241, 12, '#7b8b6d', '700', 'center');
    TOOLS.forEach((tool, index) => {
      const column = index < 5 ? 0 : 1;
      const row = index < 5 ? index : index - 5;
      const x = 322 + column * 335, y = 287 + row * 48;
      drawTool(tool.id, x + 12, y + 10, 0.61);
      text(`${tool.key} · ${tool.name}`, x + 36, y, 12, '#5a7452', '700');
      const descriptions = {
        water: '2 moisture; 12 uses. Refill at the well.', trowel: 'Plant a seed, or gather a ripe crop.', hoe: '+15% growth for the next two nights.',
        shovel: 'Clear a plant; recover one compost.', shears: 'Gather crops with the golden sparkle.', spray: 'Protect a bed from pests for two days.',
        fertiliser: '1 compost; +40% growth for 3 nights.', scarecrow: '4 coins; guard a bed for 3 days.', compost: 'Recycle 1 stored crop into 3 compost.',
      };
      text(descriptions[tool.id], x + 36, y + 18, 9, '#92997d');
    });
    line([[322, 529], [958, 529]], '#dad3b9');
    text('Dry soil stalls. Moist soil carries into tomorrow. Crops love their own season.', 640, 550, 11, '#7d8c6b', '400', 'center');
    text('Click pests before they eat; chase every visitor before ending the day.', 640, 572, 11, '#7d8c6b', '400', 'center');
    text('Shift + 1…9 / 0 / − / = seeds   ·   [ ] cycle seeds   ·   Space next day', 640, 601, 11, '#8f9378', '400', 'center');
    text('P / Esc pause   ·   H field notes   ·   M sound', 640, 623, 10, '#9a9a80', '400', 'center');
    button(493, 646, 294, 30, 'BACK TO THE LITTLE PATCH', 'help');
  }

  function tooltip() {
    if (world.mode !== 'playing') return;
    const hovered = [...hits].reverse().find(area => area.tip && over(area.x, area.y, area.w, area.h));
    if (!hovered) return;
    ctx.font = '10px "Trebuchet MS", Arial, sans-serif';
    const width = Math.min(580, ctx.measureText(hovered.tip).width + 24);
    const x = Math.max(24, Math.min(1256 - width, pointer.x - width / 2));
    const y = pointer.y > 650 ? pointer.y - 37 : pointer.y + 28;
    round(x, y, width, 25, 5, '#233c32f2', '#7a8c653f');
    fitted(hovered.tip, x + 12, y + 13, width - 24, 10, '#efe5cb');
  }

  return {
    resize() {
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(WIDTH * ratio); canvas.height = Math.round(HEIGHT * ratio);
      const scale = Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT);
      canvas.style.width = `${WIDTH * scale}px`; canvas.style.height = `${HEIGHT * scale}px`;
    },
    draw(state, mouse = { x: -1, y: -1 }) {
      world = state; pointer = mouse; hits = [];
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = '#1a312a'; ctx.fillRect(0, 0, WIDTH, HEIGHT);
      // Quiet paper-grain flecks in the outer frame, made with arithmetic alone.
      for (let i = 0; i < 120; i++) ellipse(i * 173 % WIDTH, i * 97 % HEIGHT, 0.7, 0.7, '#c8c29b0a');
      terrain();
      for (let index = 0; index < 6; index++) bed(index);
      gardener();
      for (const pest of world.pests) drawPest(pest);
      effects(); lighting(); gardenHeader();
      header(); seeds(); calendar(); harvest(); quests(); belt();
      if (world.mode === 'playing') toasts();
      if (world.mode !== 'playing') {
        // Modal screens receive only their own controls, plus the always available sound switch.
        hits = hits.filter(area => area.action === 'mute');
        if (world.mode === 'start') startScreen();
        if (world.mode === 'tally') tallyScreen();
        if (world.mode === 'yearend') yearScreen();
        if (world.mode === 'paused') pauseScreen();
        if (world.mode === 'help') helpScreen();
      }
      tooltip();
      canvas.style.cursor = hits.some(area => over(area.x, area.y, area.w, area.h)) ? 'pointer' : 'default';
      return hits;
    },
  };
}
