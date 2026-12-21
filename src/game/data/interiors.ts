// Single-room places: the elder's house, Pell's shop and the bramble cave.

import type { AreaDef, Place } from '../types.ts';
import { START_PLACE } from './overworld.ts';

const back = (x: number, y: number): Place => ({ area: 'overworld', rx: 1, ry: 2, x, y, dir: 'down' });

const exits = (to: Place) => [
  { x: 7, y: 10, to },
  { x: 8, y: 10, to },
];

export const ELDER_HOUSE: AreaDef = {
  id: 'elder',
  name: "Elder Maple's house",
  kind: 'interior',
  cols: 1,
  rows: 1,
  theme: 'house',
  music: 'house',
  respawn: START_PLACE,
  rooms: {
    '0,0': {
      tiles: [
        '################',
        '#..i........i..#',
        '#..............#',
        '#....,,,,,,....#',
        '#....,,,,,,....#',
        '#....,,,,,,....#',
        '#..............#',
        '#.i..........i.#',
        '#..............#',
        '#..............#',
        '#######EE#######',
      ],
      npcs: [{ id: 'elder', x: 7, y: 2 }],
      warps: exits(back(2, 2)),
    },
  },
};

export const SHOP: AreaDef = {
  id: 'shop',
  name: "Pell's shop",
  kind: 'interior',
  cols: 1,
  rows: 1,
  theme: 'house',
  music: 'house',
  respawn: START_PLACE,
  rooms: {
    '0,0': {
      tiles: [
        '################',
        '#.i.i.i..i.i.i.#',
        '#..............#',
        '#..............#',
        '#.....,,,,.....#',
        '#.....,,,,.....#',
        '#..............#',
        '#.i..........i.#',
        '#..............#',
        '#..............#',
        '#######EE#######',
      ],
      npcs: [{ id: 'pell', x: 7, y: 2 }],
      warps: exits(back(13, 2)),
    },
  },
};

const fieldsBack: Place = { area: 'overworld', rx: 0, ry: 3, x: 13, y: 2, dir: 'down' };

export const CAVE: AreaDef = {
  id: 'cave',
  name: 'Bramble cave',
  kind: 'interior',
  cols: 1,
  rows: 1,
  theme: 'cave',
  music: 'house',
  respawn: START_PLACE,
  rooms: {
    '0,0': {
      tiles: [
        '^^^^^^^^^^^^^^^^',
        '^^^^^......^^^^^',
        '^^^....c.....^^^',
        '^^............^^',
        '^^..^......^..^^',
        '^^............^^',
        '^^^..........^^^',
        '^^....^..^....^^',
        '^^^..........^^^',
        '^^^^^......^^^^^',
        '^^^^^^^EE^^^^^^^',
      ],
      dark: true,
      enemies: [
        { kind: 'blot', x: 4, y: 3 },
        { kind: 'blot', x: 11, y: 5 },
        { kind: 'moth', x: 8, y: 6 },
      ],
      chests: [{ x: 7, y: 2, treasure: { kind: 'glimmers', amount: 60 } }],
      warps: exits(fieldsBack),
    },
  },
};
