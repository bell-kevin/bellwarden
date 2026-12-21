// The three dungeons. Each room is written as its 14 by 9 inside; the walls
// and the doorways between rooms are added by buildDungeon, so the doors on
// both sides of a wall always match.

import type { AreaDef, DoorDef, DungeonId, Place, RoomDef } from '../types.ts';
import { roomKey } from '../types.ts';
import { COLS, ROWS } from '../constants.ts';

type DoorType = 'open' | 'locked' | 'shut' | 'gate';

interface Edge {
  a: [number, number];
  b: [number, number];
  type: DoorType;
  /** For shut doors: the room whose puzzle opens it. */
  owner?: [number, number];
}

interface DungeonRoom extends Omit<RoomDef, 'tiles' | 'doors'> {
  inner: string[];
  /** The entrance room has a way out in its bottom wall. */
  exitTo?: Place;
}

const DOOR_CHAR: Record<DoorType, string> = { open: '.', locked: 'k', shut: 'q', gate: 'g' };

export function edgeId(dungeon: string, a: [number, number], b: [number, number]): string {
  const [p, q] = [roomKey(...a), roomKey(...b)].sort();
  return `${dungeon}:${p}|${q}`;
}

/** The doorway cells of room `from` on the side facing room `to`. */
function doorCells(from: [number, number], to: [number, number]): [number, number][] {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  if (Math.abs(dx) + Math.abs(dy) !== 1) throw new Error(`Rooms ${from} and ${to} are not neighbours`);
  if (dy === -1) return [[7, 0], [8, 0]];
  if (dy === 1) return [[7, ROWS - 1], [8, ROWS - 1]];
  if (dx === -1) return [[0, 5]];
  return [[COLS - 1, 5]];
}

export function buildDungeon(id: DungeonId, defs: Record<string, DungeonRoom>, edges: Edge[]): Record<string, RoomDef> {
  const grids: Record<string, string[][]> = {};
  const doors: Record<string, DoorDef[]> = {};
  const out: Record<string, RoomDef> = {};

  for (const [key, def] of Object.entries(defs)) {
    if (def.inner.length !== ROWS - 2) throw new Error(`${id} ${key}: inside must be ${ROWS - 2} rows`);
    const grid: string[][] = [];
    grid.push(Array(COLS).fill('#'));
    for (const [i, row] of def.inner.entries()) {
      if (row.length !== COLS - 2) throw new Error(`${id} ${key} row ${i}: inside must be ${COLS - 2} wide`);
      grid.push(['#', ...row, '#']);
    }
    grid.push(Array(COLS).fill('#'));
    if (def.exitTo) {
      grid[ROWS - 1][7] = 'E';
      grid[ROWS - 1][8] = 'E';
    }
    grids[key] = grid;
    doors[key] = [];
  }

  for (const e of edges) {
    const flagOf = (type: DoorType): string => {
      if (type === 'locked') return `door:${edgeId(id, e.a, e.b)}`;
      if (type === 'gate') return `gate:${edgeId(id, e.a, e.b)}`;
      if (!e.owner) throw new Error(`Shut door ${e.a}-${e.b} needs an owner room`);
      return `solved:${id}:${roomKey(...e.owner)}`;
    };
    for (const [from, to] of [[e.a, e.b], [e.b, e.a]] as const) {
      const key = roomKey(...from);
      const grid = grids[key];
      if (!grid) throw new Error(`${id}: edge names missing room ${key}`);
      const cells = doorCells(from, to);
      for (const [x, y] of cells) grid[y][x] = DOOR_CHAR[e.type];
      if (e.type !== 'open') doors[key].push({ cells, kind: e.type === 'shut' ? 'shut' : e.type, flag: flagOf(e.type) });
    }
  }

  for (const [key, def] of Object.entries(defs)) {
    const { inner: _inner, exitTo, ...rest } = def;
    void _inner;
    const room: RoomDef = { ...rest, tiles: grids[key].map((r) => r.join('')), doors: doors[key] };
    if (exitTo) {
      room.warps = [
        { x: 7, y: ROWS - 1, to: exitTo },
        { x: 8, y: ROWS - 1, to: exitTo },
      ];
    }
    out[key] = room;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Rootbell Hollow: roots and brambles under the great tree in Rootwood.
// Treasure: the ember lamp. Guardian: the Thornmother.

const hollowOut: Place = { area: 'overworld', rx: 3, ry: 3, x: 8, y: 6, dir: 'up' };

export const ROOTBELL_HOLLOW: AreaDef = {
  id: 'd1',
  name: 'Rootbell Hollow',
  kind: 'dungeon',
  cols: 3,
  rows: 4,
  theme: 'root',
  music: 'dungeon',
  respawn: { area: 'd1', rx: 1, ry: 3, x: 7.5, y: 9, dir: 'up' },
  rooms: buildDungeon(
    'd1',
    {
      '1,3': {
        exitTo: hollowOut,
        inner: [
          '..............',
          '.i..........i.',
          '..............',
          '....,,,,,,....',
          '....,,,,,,....',
          '....,,,,,,....',
          '..............',
          '.i..........i.',
          '..............',
        ],
        enemies: [
          { kind: 'blot', x: 3, y: 4 },
          { kind: 'blot', x: 12, y: 6 },
        ],
      },
      '2,3': {
        inner: [
          '..............',
          '..xx......xx..',
          '..............',
          '....i....i....',
          '......c.......',
          '....i....i....',
          '..............',
          '..xx......xx..',
          '..............',
        ],
        solve: 'clear',
        chests: [{ x: 7, y: 5, treasure: { kind: 'key' }, hidden: true }],
        enemies: [
          { kind: 'blot', x: 2, y: 4 },
          { kind: 'blot', x: 12, y: 4 },
          { kind: 'blot', x: 7, y: 8 },
          { kind: 'thornling', x: 13, y: 8 },
        ],
      },
      '1,2': {
        inner: [
          'L............L',
          '..............',
          '...i......i...',
          '..............',
          '......,,......',
          '..............',
          '...i......i...',
          '..............',
          '..............',
        ],
        solve: 'braziers',
        enemies: [
          { kind: 'thornling', x: 4, y: 5 },
          { kind: 'blot', x: 12, y: 7 },
        ],
      },
      '0,2': {
        inner: [
          '..............',
          '..i.i....i.i..',
          '..............',
          '..i..P...p.i..',
          '..............',
          '..i.i....i.i..',
          '....c.........',
          '..............',
          '..............',
        ],
        solve: 'plates',
        chests: [{ x: 5, y: 7, treasure: { kind: 'key' }, hidden: true }],
        enemies: [
          { kind: 'thornling', x: 3, y: 8 },
          { kind: 'thornling', x: 12, y: 8 },
        ],
      },
      '2,2': {
        inner: [
          '..............',
          '..x........x..',
          '..............',
          '....i....i....',
          '......c.......',
          '....i....i....',
          '..............',
          '..x........x..',
          '..............',
        ],
        chests: [{ x: 7, y: 5, treasure: { kind: 'tool', tool: 'lamp' } }],
        enemies: [
          { kind: 'thornling', x: 3, y: 3 },
          { kind: 'thornling', x: 12, y: 7 },
          { kind: 'moth', x: 10, y: 2 },
        ],
      },
      '1,1': {
        inner: [
          '..............',
          '..............',
          '..i........i..',
          'xxxxxxxxxxxxxx',
          '..............',
          '..............',
          '..i........i..',
          '..............',
          '..............',
        ],
        enemies: [
          { kind: 'moth', x: 4, y: 2 },
          { kind: 'moth', x: 11, y: 2 },
          { kind: 'thornling', x: 7, y: 7 },
        ],
      },
      '1,0': {
        inner: [
          '..............',
          '.i..........i.',
          '..............',
          '..............',
          '..............',
          '..............',
          '..............',
          '.i..........i.',
          '..............',
        ],
        boss: 'thornmother',
        homeward: hollowOut,
      },
    },
    [
      { a: [1, 3], b: [1, 2], type: 'open' },
      { a: [1, 3], b: [2, 3], type: 'open' },
      { a: [1, 2], b: [0, 2], type: 'open' },
      { a: [1, 2], b: [2, 2], type: 'locked' },
      { a: [1, 2], b: [1, 1], type: 'shut', owner: [1, 2] },
      { a: [1, 1], b: [1, 0], type: 'locked' },
    ],
  ),
};

// ---------------------------------------------------------------------------
// Mirewell Cistern: dark, flooded stonework under the mire.
// Treasure: the wading boots. Guardian: the Mire Serpent.

const cisternOut: Place = { area: 'overworld', rx: 2, ry: 0, x: 7.5, y: 2, dir: 'down' };

export const MIREWELL_CISTERN: AreaDef = {
  id: 'd2',
  name: 'Mirewell Cistern',
  kind: 'dungeon',
  cols: 3,
  rows: 4,
  theme: 'mire',
  music: 'cistern',
  respawn: { area: 'd2', rx: 1, ry: 3, x: 7.5, y: 9, dir: 'up' },
  rooms: buildDungeon(
    'd2',
    {
      '1,3': {
        exitTo: cisternOut,
        inner: [
          '..............',
          '.L..........L.',
          '..............',
          '~~~~......~~~~',
          '~~~~......~~~~',
          '~~~~......~~~~',
          '..............',
          '..............',
          '..............',
        ],
        solve: 'braziers',
        enemies: [{ kind: 'blot', x: 7, y: 8 }],
      },
      '1,2': {
        inner: [
          '..............',
          '..i...pp...i..',
          '..............',
          '..............',
          '....P....P....',
          '..............',
          '..i........i..',
          '..............',
          '..............',
        ],
        dark: true,
        solve: 'plates',
        enemies: [
          { kind: 'wisp', x: 4, y: 4 },
          { kind: 'wisp', x: 11, y: 8 },
        ],
      },
      '0,2': {
        inner: [
          '..............',
          '..~~~~~~~~~~..',
          '..~........~..',
          '..~........~..',
          '..~...c....=..',
          '..~........~..',
          '..~........~..',
          '..~~~~~~~~~~..',
          '..............',
        ],
        chests: [{ x: 7, y: 5, treasure: { kind: 'key' } }],
        enemies: [
          { kind: 'blot', x: 5, y: 4 },
          { kind: 'blot', x: 9, y: 7 },
          { kind: 'pod', x: 2, y: 9 },
        ],
      },
      '2,2': {
        inner: [
          '..............',
          '...i......i...',
          '..............',
          '..............',
          '......c.......',
          '..............',
          '..............',
          '...i......i...',
          '..............',
        ],
        dark: true,
        chests: [{ x: 7, y: 5, treasure: { kind: 'tool', tool: 'boots' } }],
        enemies: [
          { kind: 'wisp', x: 4, y: 3 },
          { kind: 'blot', x: 11, y: 7 },
          { kind: 'blot', x: 5, y: 8 },
        ],
      },
      '1,1': {
        inner: [
          '....c.........',
          '..............',
          'wwwwwwwwwwwwww',
          'wwwwwwwwwwwwww',
          '..............',
          '..............',
          '..i........i..',
          '..............',
          '..............',
        ],
        chests: [{ x: 5, y: 1, treasure: { kind: 'key' } }],
        enemies: [
          { kind: 'pod', x: 4, y: 6 },
          { kind: 'pod', x: 11, y: 6 },
        ],
      },
      '2,1': {
        inner: [
          '..............',
          '..i..i..i..i..',
          '..............',
          '..............',
          '......c.......',
          '..............',
          '..............',
          '..i..i..i..i..',
          '..............',
        ],
        dark: true,
        chests: [{ x: 7, y: 5, treasure: { kind: 'glimmers', amount: 50 } }],
        enemies: [
          { kind: 'pod', x: 4, y: 4 },
          { kind: 'wisp', x: 11, y: 6 },
          { kind: 'wisp', x: 4, y: 7 },
        ],
      },
      '1,0': {
        inner: [
          '..............',
          '..~~......~~..',
          '..~~......~~..',
          '..............',
          '..............',
          '..............',
          '..~~......~~..',
          '..~~......~~..',
          '..............',
        ],
        boss: 'serpent',
        homeward: cisternOut,
      },
    },
    [
      { a: [1, 3], b: [1, 2], type: 'shut', owner: [1, 3] },
      { a: [1, 2], b: [0, 2], type: 'open' },
      { a: [1, 2], b: [2, 2], type: 'locked' },
      { a: [1, 2], b: [1, 1], type: 'shut', owner: [1, 2] },
      { a: [1, 1], b: [2, 1], type: 'open' },
      { a: [1, 1], b: [1, 0], type: 'locked' },
    ],
  ),
};

// ---------------------------------------------------------------------------
// Stonebell Spire: a tower of pits and stone guardians on the peak.
// Treasure: the hand bell. Guardian: the Stone Colossus.

const spireOut: Place = { area: 'overworld', rx: 0, ry: 0, x: 7.5, y: 2, dir: 'down' };

export const STONEBELL_SPIRE: AreaDef = {
  id: 'd3',
  name: 'Stonebell Spire',
  kind: 'dungeon',
  cols: 3,
  rows: 4,
  theme: 'stone',
  music: 'spire',
  respawn: { area: 'd3', rx: 1, ry: 3, x: 7.5, y: 9, dir: 'up' },
  rooms: buildDungeon(
    'd3',
    {
      '1,3': {
        exitTo: spireOut,
        inner: [
          '..............',
          '..OO......OO..',
          '..OO......OO..',
          '..............',
          '......,,......',
          '..............',
          '..OO......OO..',
          '..OO......OO..',
          '..............',
        ],
        enemies: [
          { kind: 'skink', x: 7, y: 3 },
          { kind: 'skink', x: 8, y: 8 },
        ],
      },
      '1,2': {
        inner: [
          '..............',
          '..i........i..',
          '..............',
          '..............',
          '..............',
          '..............',
          '..............',
          '..i........i..',
          '..............',
        ],
        enemies: [
          { kind: 'beetle', x: 5, y: 5 },
          { kind: 'beetle', x: 10, y: 6 },
        ],
      },
      '0,2': {
        inner: [
          '..............',
          '.p..........p.',
          '..............',
          '...P......P...',
          '..............',
          '..OOO....OOO..',
          '..............',
          '..............',
          '..............',
        ],
        solve: 'plates',
        enemies: [{ kind: 'skink', x: 7, y: 8 }],
      },
      '0,1': {
        inner: [
          '..............',
          '..i........i..',
          '..............',
          '......c.......',
          '..............',
          '..OO......OO..',
          '..............',
          '..i........i..',
          '..............',
        ],
        chests: [{ x: 7, y: 4, treasure: { kind: 'key' } }],
        enemies: [
          { kind: 'beetle', x: 5, y: 3 },
          { kind: 'beetle', x: 10, y: 8 },
          { kind: 'skink', x: 12, y: 5 },
        ],
      },
      '2,2': {
        inner: [
          '..............',
          '.i..........i.',
          '..............',
          '..............',
          '......c.......',
          '..............',
          '..............',
          '.i..........i.',
          '..............',
        ],
        solve: 'clear',
        chests: [{ x: 7, y: 5, treasure: { kind: 'tool', tool: 'handbell' }, hidden: true }],
        enemies: [
          { kind: 'beetle', x: 4, y: 3 },
          { kind: 'beetle', x: 11, y: 3 },
          { kind: 'beetle', x: 7, y: 8 },
          { kind: 'skink', x: 11, y: 8 },
        ],
      },
      '1,1': {
        inner: [
          '..............',
          '..............',
          '....######....',
          '....#....#....',
          '....g.c..#....',
          '....#....#....',
          '....######....',
          '..............',
          '..............',
        ],
        chests: [{ x: 7, y: 5, treasure: { kind: 'key' } }],
        enemies: [
          { kind: 'skink', x: 3, y: 2 },
          { kind: 'beetle', x: 12, y: 8 },
          { kind: 'beetle', x: 3, y: 8 },
        ],
      },
      '1,0': {
        inner: [
          '..............',
          '..i........i..',
          '..............',
          '..............',
          '..............',
          '..............',
          '..............',
          '..i........i..',
          '..............',
        ],
        boss: 'colossus',
        homeward: spireOut,
      },
    },
    [
      { a: [1, 3], b: [1, 2], type: 'open' },
      { a: [1, 2], b: [0, 2], type: 'open' },
      { a: [1, 2], b: [2, 2], type: 'locked' },
      { a: [1, 2], b: [1, 1], type: 'gate' },
      { a: [0, 2], b: [0, 1], type: 'shut', owner: [0, 2] },
      { a: [1, 1], b: [1, 0], type: 'locked' },
    ],
  ),
};
