// One hand-drawn pixel per world unit. Redraw scenery only when its room changes.
import { COLS, ROWS, VIEW_H, VIEW_W } from '../game/constants.ts';
import type { Room } from '../game/room.ts';

export type Pen = CanvasRenderingContext2D;
export const ink = '#202035',
  gold = '#ffd56e',
  light = '#fff2ba';

export function rect(c: Pen, color: string, x: number, y: number, w = 1, h = 1) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}

export function sprite(c: Pen, rows: string[], palette: string[], x = 0, y = 0) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length;) {
      const start = i,
        value = row[i++];
      while (row[i] === value) i++;
      if (value !== '.') rect(c, palette[Number(value)], start + x, j + y, i - start);
    }
  });
}

const woods = [
  '.....000000.....',
  '...0024444400...',
  '..024555445440..',
  '.02455443334440.',
  '.04544333445440.',
  '0243334445554320',
  '0344345554433330',
  '0334444433332340',
  '.023333233324430',
  '0332223234433320',
  '023333333333220.',
  '.02223332222230.',
  '..011222221110..',
  '...0016677000...',
  '.....016671.....',
  '....01167710....',
];
const bush = [
  '....0000.00...',
  '..0044440440..',
  '.044555444540.',
  '.045443344430.',
  '03443345544330',
  '03323444333320',
  '.023333323320.',
  '.022222322220.',
  '...00000000...',
];
const leaves = ['#163942', '#203346', '#195451', '#247258', '#459154', '#88bc58', '#795044', '#b77249'];
const bright = ['#193c40', '#234841', '#246556', '#408848', '#7cb445', '#c7dc56'];
const floor = { vale: '#8ebc62', stone: '#74688a', mire: '#537579', cave: '#73566a', root: '#82614f', house: '#bb8054' };
const trim = { vale: '#94a197', stone: '#ba9aab', mire: '#78a59d', cave: '#a68582', root: '#b9976f', house: '#dda668' };

export function bell(c: Pen, x: number, y: number, found = true) {
  sprite(
    c,
    [
      '....000....',
      '...01210...',
      '..0000000..',
      '.012333210.',
      '.013322210.',
      '.013222110.',
      '.012221110.',
      '01233332210',
      '01111111110',
      '..0002000..',
      '....000....',
    ],
    found ? [ink, '#b25c38', gold, light] : [ink, '#394054', '#697488', '#8a90a1'],
    x,
    y,
  );
}

export function slab(c: Pen, color: string) {
  rect(c, ink, 0, 0, 16, 16);
  rect(c, '#48364b', 1, 1, 14, 14);
  rect(c, color, 1, 1, 14, 11);
  rect(c, '#ffffff69', 2, 1, 12);
  rect(c, '#fff8de45', 1, 2, 1, 8);
  rect(c, '#36293f40', 13, 3, 2, 9);
  rect(c, '#2d223d60', 2, 10, 11, 2);
}

function tile(c: Pen, r: Room, x: number, y: number, n: number) {
  const ch = r.tile(x, y),
    theme = r.area.theme;
  const paint = (color: string, a: number, b: number, w = 1, h = 1) => rect(c, color, a, b, w, h);
  const edge = trim[theme];
  const wood = '#6a3f36',
    timber = '#bc7041',
    peach = '#ffcb7a';
  const vale = theme === 'vale';
  paint(floor[theme], 0, 0, 16, 16);
  if (vale) {
    // Dappled grass, single stems and tiny shadows.
    for (let i = 1; i < 5; i++) {
      const a = (n * i) % 14,
        b = (n >> i) % 15;
      paint(i % 2 ? '#abd068' : '#7faf5a', a, b, 2);
    }
    if (n % 3 === 0) {
      const a = n % 12;
      paint('#649c56', a, 6, 1, 2);
      paint('#649c56', a + 2, 5, 1, 3);
      paint('#b2d969', a + 1, 8, 2);
    }
    if ('TQh^B'.includes(r.tile(x, y - 1))) paint('#24594243', 0, 0, 16, 3);
  } else {
    for (let j = 0; j < 16; j += 8) {
      paint('#281a391f', 0, j, 16);
      paint('#281a391f', j, j, 1, 8);
      paint('#f4ecdb18', 0, j + 1, 16);
      paint('#2d18371c', (n + j) % 11, j + 4, 4);
    }
    if (r.tile(x, y - 1) === '#') paint('#17163042', 0, 0, 16, 4);
  }
  switch (ch) {
    case ',': {
      if (!vale) {
        paint(theme === 'house' ? '#9a4352' : '#54364766', 0, 0, 16, 16);
        if (r.tile(x, y - 1) !== ',') paint(peach, 0, 1, 16);
        if (r.tile(x, y + 1) !== ',') paint(peach, 0, 14, 16);
        paint('#fdd09963', 6, 7, 4, 2);
        paint('#fdd09963', 7, 6, 2, 4);
        break;
      }
      for (const [a, b] of [
        [3, 6],
        [11, 4],
        [8, 12],
      ]) {
        paint('#42774c', a, b, 1, 3);
        paint('#42774c', a - 2, b + 1, 2);
        const petal = n % 2 ? '#fff7ce' : '#ff9992';
        paint(petal, a - 1, b - 2, 3, 3);
        paint('#ec9a38', a, b - 1);
      }
      break;
    }
    case 'T':
    case 'Q': {
      const colors = [...leaves];
      if (n % 4 === 0 || ch === 'Q') {
        colors[3] = '#237169';
        colors[4] = '#3d9775';
        colors[5] = '#85c97e';
      }
      paint('#38684b', 0, 9, 16, 5);
      if (r.tile(x, y - 1) === 'T') paint('#204942', 0, 0, 16, 6);
      sprite(c, woods, colors);
      if (n % 5 === 0) {
        paint('#f99258', 5, 8, 2, 2);
        paint('#ffb562', 11, 5, 2, 2);
      }
      break;
    }
    case 'b':
      paint('#577a45', 2, 10, 12, 4);
      sprite(c, bush, bright, 1, 3);
      paint('#ff6462', 5, 8, 2, 2);
      paint('#fff1a1', 8, 6, 2, 2);
      break;
    case 'x':
      paint('#48333c', 0, 2, 16, 13);
      for (let i = 0; i < 16; i++) {
        paint('#be5352', i, ((i + 3) % 10) + 2, 1, 3);
        paint('#fb9459', i, 12 - (i % 10), 1, 2);
        if (i % 4 === 0) paint('#ffcb84', i, 10 - (i % 10), 2, 2);
      }
      break;
    case 'a':
      paint('#58343767', 1, 1, 14, 14);
      paint('#553a47', 5, 8, 4);
      break;
    case ':':
    case 'S':
      paint(ch === ':' ? '#eac079' : '#f6da96', 0, 0, 16, 16);
      for (let i = 0; i < 6; i++) paint(i % 2 ? '#d9a468' : '#fddb95', (n >> i) % 12, (n * i + 3) % 15, 2 + (i % 3));
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (r.tile(x + dx, y + dy) === ch) continue;
        for (let i = 0; i < 16; i++) {
          const length = (i * i + n + i * 2) % 5 < 3 ? 1 : 2;
          paint(
            '#bf9a59',
            dx ? (dx < 0 ? 0 : 16 - length) : i,
            dy ? (dy < 0 ? 0 : 16 - length) : i,
            dx ? length : 1,
            dy ? length : 1,
          );
        }
      }
      break;
    case '~':
    case 'w':
      paint(ch === 'w' ? '#5fbdbe' : '#337897', 0, 0, 16, 16);
      if (!'~w'.includes(r.tile(x, y - 1))) {
        paint('#233f63', 0, 0, 16, 2);
        paint('#97e7d8', 0, 2, 16);
      }
      paint('#cdeedb77', n % 9, 5, 6);
      paint('#e5fff688', (n % 9) + 3, 11, 3);
      break;
    case '=':
    case 'f': {
      const rail = ch === 'f';
      for (let i = 0; i < 16; i += 8) {
        paint(wood, 0, i + (rail ? 3 : 0), 16, rail ? 4 : 8);
        paint(timber, 0, i + (rail ? 4 : 1), 16, rail ? 2 : 6);
        paint(peach, 0, i + (rail ? 4 : 1), 16);
      }
      paint(wood, 2, 1, 5, 15);
      paint(timber, 3, 2, 3, 11);
      paint(peach, 3, 2, 3, 2);
      break;
    }
    case 'r': {
      const left = r.tile(x - 1, y) !== 'r',
        right = r.tile(x + 1, y) !== 'r';
      for (let i = 0; i < 16; i++) {
        const inset = Math.floor((15 - i) / 2);
        paint('#4b3441', left ? inset : 0, i, 16 - (left || right ? inset : 0));
        if (i < 14)
          paint(
            ['#ffa65d', '#dd6b40', '#ce4c39', '#9e4141'][i % 4],
            left ? inset + 2 : 0,
            i,
            16 - (left || right ? inset + 2 : 0),
          );
      }
      if (left) {
        paint(wood, 7, -4, 6, 8);
        paint('#f68c51', 8, -4, 4, 6);
        paint(ink, 6, -5, 8, 2);
      }
      break;
    }
    case 'h':
      paint(wood, 0, 0, 16, 16);
      paint('#eaaa66', 2, 0, 12, 13);
      paint('#80434c', 3, 1, 10, 10);
      paint('#ffe98a', 4, 2, 8, 7);
      paint(wood, 7, 2, 2, 7);
      paint(wood, 4, 5, 8);
      paint('#cc5538', 3, 10, 10, 2);
      paint('#447847', 4, 9, 8, 2);
      paint('#ffee99', 6, 8, 2);
      break;
    case 'B': {
      if (r.tile(x, y + 1) === 'B') {
        const isLeft = r.tile(x + 1, y) === 'B';
        for (let i = 0; i < 14; i++) {
          const offset = 13 - i;
          paint(ink, isLeft ? offset : 0, i, 16 - offset);
          paint(['#eeaf4b', '#be6941', '#863745', '#9f4940'][i % 4], isLeft ? offset + 1 : 0, i, 15 - offset);
        }
        paint(gold, 0, 13, 16, 2);
      } else {
        const offset = r.tile(x + 1, y) === 'B' ? 1 : 9;
        paint(ink, 0, 0, 16, 14);
        paint(timber, offset, 0, 6, 16);
        paint(peach, offset + 1, 0, 2, 14);
        paint(peach, 0, 13, 16);
        paint('#8b4e3d', 0, 14, 16, 2);
      }
      break;
    }
    case 'd':
    case 'D':
    case 'v':
      paint(wood, 0, 0, 16, 16);
      paint(ink, 1, 2, 14, 14);
      paint('#070f20', 3, 3, 10, 13);
      paint(timber, 0, 14, 16, 2);
      paint(peach, 1, 14, 14);
      paint(gold, 7, 7, 2, 2);
      paint(gold, 5, 9, 6);
      paint(gold, 7, 9, 2, 3);
      break;
    case 'E':
    case 'X':
      for (let j = 0; j < 4; j++) {
        paint(ch === 'X' ? '#fff3ae' : ink, 0, j * 4, 16, 4);
        paint(ch === 'X' ? '#5bd9af' : '#c09277', 0, j * 4, 16, 2);
      }
      break;
    case 's':
      paint(wood, 6, 6, 4, 9);
      paint(ink, 1, 1, 14, 10);
      paint(peach, 2, 2, 12, 7);
      paint(wood, 4, 4, 8);
      paint(wood, 4, 6, 5);
      break;
    case '#':
      slab(c, edge);
      paint('#4231488c', 7, 1, 1, 5);
      paint('#4231488c', 0, 6, 16);
      break;
    case '^':
      sprite(
        c,
        [
          '.....000000.....',
          '...0033333300...',
          '..033444333230..',
          '.03444433322230.',
          '.03443333332230.',
          '0344333322222300',
          '0333332222222230',
          '0333322211222220',
          '0322222211222210',
          '0222222112222110',
          '012221111121110.',
          '.0111122221110..',
          '..00000000000...',
        ],
        [ink, '#55445a', '#786174', '#aa8c85', '#e4c39d'],
        0,
        2,
      );
      break;
    case 'i':
      paint(ink, 2, 1, 12, 14);
      paint(edge, 3, 1, 10, 12);
      paint('#ffffff5c', 4, 3, 2, 9);
      for (const y of [0, 11]) {
        paint(ink, 0, y, 16, 5);
        paint(edge, 1, y + 1, 14, 3);
        paint('#ffffff57', 2, y + 1, 12);
      }
      break;
    case 'c':
    case 'C':
      paint(ink, 1, 2, 14, 13);
      paint('#ac4635', 2, 3, 12, 10);
      paint(gold, 3, 3, 2, 10);
      paint(gold, 11, 3, 2, 10);
      paint(ink, 2, 7, 12, 1);
      paint(peach, 2, 3, 12);
      if (ch === 'C') paint(ink, 2, 5, 12, 6);
      else {
        paint(gold, 6, 6, 4, 4);
        paint(ink, 7, 7, 2, 2);
      }
      break;
    case 'g':
    case 'k':
    case 'q':
      paint(ink, 0, 0, 16, 16);
      for (let i = 1; i < 16; i += 4) {
        paint('#846779', i, 0, 3, 16);
        paint('#c8b1aa', i, 0, 1, 16);
      }
      if (ch === 'g') bell(c, 2, 2);
      if (ch === 'k') {
        paint(ink, 4, 2, 8, 11);
        paint(gold, 5, 3, 6, 6);
        paint(ink, 6, 4, 4, 5);
        paint(gold, 3, 7, 10, 6);
        paint(ink, 7, 8, 2, 4);
      }
      break;
    case 'O':
      paint(ink, 0, 0, 16, 16);
      paint('#0e1023', 0, 0, 16, 13);
      break;
    case 'p':
      paint(ink, 1, 1, 14, 14);
      paint(gold, 2, 2, 12, 12);
      paint('#92483d', 3, 3, 10, 10);
      paint(gold, 6, 6, 4, 4);
      break;
    case 'L':
    case 'l':
      paint(ink, 2, 6, 12, 5);
      paint(ink, 5, 9, 6, 6);
      paint(peach, 3, 7, 10);
      paint(timber, 6, 11, 4, 3);
      if (ch === 'l') {
        paint('#fc5936', 4, 2, 8, 5);
        paint(gold, 6, 0, 4, 6);
        paint(light, 7, 4, 2, 3);
      }
      break;
  }
}

const cache = new WeakMap<Room, { version: number; image: HTMLCanvasElement }>();
export function terrain(r: Room) {
  const cached = cache.get(r);
  if (cached?.version === r.version) return cached.image;
  const image = cached?.image ?? document.createElement('canvas');
  image.width = VIEW_W;
  image.height = VIEW_H;
  const c = image.getContext('2d')!;
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      c.setTransform(1, 0, 0, 1, 16 * x, 16 * y);
      const n = ((x * 2671 + y * 1913 + 79) * (x + 38) * (y + 71)) % 3571;
      tile(c, r, x, y, n);
    }
  cache.set(r, { version: r.version, image });
  return image;
}
