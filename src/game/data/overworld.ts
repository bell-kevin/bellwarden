// The Vale of Hearthwick: a 4 by 4 grid of screens.
//
//   x:   0             1               2              3
// y 0   Peak (Spire)  Hermit's pass   Mire (Cistern)  Stillwater
// y 1   Ford          North bank      Mire edge       Old ruins
// y 2   West meadow   Hearthwick      East road       Rootwood edge
// y 3   South fields  Village fields  Lakeshore       Rootwood (Hollow)
//
// The village starts out cut off: brambles block the road to the mire (burn
// them with the ember lamp from Rootbell Hollow), and the river fords north
// of town need the wading boots from Mirewell Cistern. The hand bell from
// Stonebell Spire opens the chime gate at the old ruins.

import type { AreaDef, RoomDef } from '../types.ts';

const rooms: Record<string, RoomDef> = {
  // Stonebell Spire stands on the peak.
  '0,0': {
    tiles: [
      '^^^^^^^^^^^^^^^^',
      '^^^^^######^^^^^',
      '^^^^^##DD##^^^^^',
      '^^^,...::...,^^^',
      '^^.....::.....^^',
      '^^..b..::..b..^^',
      '^......::.......',
      '^......::.......',
      '^^...,.::.,...^^',
      '^^^...::::...^^^',
      '^^^^^^....^^^^^^',
    ],
    enemies: [
      { kind: 'beetle', x: 3, y: 5 },
      { kind: 'beetle', x: 12, y: 4 },
      { kind: 'skink', x: 11, y: 8 },
    ],
    warps: [
      { x: 7, y: 2, to: { area: 'd3', rx: 1, ry: 3, x: 7.5, y: 10, dir: 'up' } },
      { x: 8, y: 2, to: { area: 'd3', rx: 1, ry: 3, x: 7.5, y: 10, dir: 'up' } },
    ],
  },
  // A hermit lives up the pass.
  '1,0': {
    tiles: [
      '^^^^^^^^^^^^^^^^',
      '^^^^^^^^^^^^^^^^',
      '^^^......c^^^^^^',
      '^^..,...b..^^^^^',
      '^^...........^^^',
      '^^.....b.....^^^',
      '.........,...^^^',
      '..............^^',
      '^^...,........^^',
      '^^^...........^^',
      '^^^^...^^^^^^^^^',
    ],
    enemies: [
      { kind: 'skink', x: 9, y: 5 },
      { kind: 'skink', x: 5, y: 8 },
    ],
    chests: [{ x: 9, y: 2, treasure: { kind: 'glimmers', amount: 30 } }],
    npcs: [{ id: 'sage', x: 6, y: 3 }],
  },
  // Cistern of the mire, in the north.
  '2,0': {
    tiles: [
      'TTTTTTTTTTTTTTTT',
      'T~~~~######~~~~T',
      'T~~~~##DD##~~~~T',
      'T~~....::....~~T',
      'T~...,.::.....,.',
      'T..b...::.......',
      'Tw.....::...b...',
      'Tww....::......T',
      'T~ww,..::....~~T',
      'T~~~...:::..~~~T',
      'TTTTTTT...TTTTTT',
    ],
    enemies: [
      { kind: 'moth', x: 4, y: 4 },
      { kind: 'moth', x: 11, y: 6 },
      { kind: 'blot', x: 11, y: 4 },
    ],
    warps: [
      { x: 7, y: 2, to: { area: 'd2', rx: 1, ry: 3, x: 7.5, y: 10, dir: 'up' } },
      { x: 8, y: 2, to: { area: 'd2', rx: 1, ry: 3, x: 7.5, y: 10, dir: 'up' } },
    ],
  },
  // Stillwater: a wick waits on an islet, a wade away.
  '3,0': {
    tiles: [
      'TTTTTTTTTTTTTTTT',
      'T~~~~~~~~~~~~~~T',
      'T~~~~wc~~~~~~~~T',
      'T~~~~w~~~,...~~T',
      '..........b..~~T',
      '...,.......b.~~T',
      '......b........T',
      'T~~.....,......T',
      'T~~~.........~~T',
      'TT~~.....:....TT',
      'TTTTTTTTT...TTTT',
    ],
    enemies: [
      { kind: 'pod', x: 8, y: 6 },
      { kind: 'pod', x: 7, y: 4 },
      { kind: 'blot', x: 10, y: 7 },
    ],
    chests: [{ x: 6, y: 2, treasure: { kind: 'wick' } }],
  },
  // The ford: knee-deep water between the meadow and the mountain.
  '0,1': {
    tiles: [
      '^^^^^^....^^^^^^',
      '^^^.......^^,.^^',
      '^^..,.....b...^^',
      '^........:......',
      '^..b.....:......',
      '^.....,..:......',
      '^^.......:....^^',
      '~~~~~~www~~~~~~~',
      '~~~~~~www~~~~~~~',
      '^^....:.:...^^^^',
      '^^^^^^...^^^^^^^',
    ],
    enemies: [
      { kind: 'skink', x: 4, y: 3 },
      { kind: 'skink', x: 12, y: 4 },
      { kind: 'blot', x: 3, y: 9 },
    ],
  },
  // North bank of the river that runs above the village.
  '1,1': {
    tiles: [
      '^^^^...^^^^^^^^^',
      '^^^.......^^^TTT',
      '^.....,....b..TT',
      '...........,...T',
      '......:::......T',
      '...b..:..:.....T',
      '~~~~~~~ww~~~~~~~',
      '~~~~~~~ww~~~~~~~',
      'TT..,..::..,..TT',
      'T......::......T',
      'TTTTTTT..TTTTTTT',
    ],
    enemies: [
      { kind: 'blot', x: 4, y: 3 },
      { kind: 'blot', x: 11, y: 4 },
      { kind: 'skink', x: 12, y: 9 },
    ],
  },
  // Edge of the mire, behind the brambles.
  '2,1': {
    tiles: [
      'TTTTTTT...TTTTTT',
      'T~~~...:...,~~~T',
      'T~ww..,:.....~~T',
      'Tww....:..b....T',
      'T......::::.....',
      'T,....b...:.....',
      'T..ww.....:.....',
      'T.www,....:...,T',
      'TT........:...TT',
      'TTTTTTTTTTxxxTTT',
      'TTTTTTTTTT...TTT',
    ],
    enemies: [
      { kind: 'moth', x: 5, y: 4 },
      { kind: 'blot', x: 12, y: 6 },
      { kind: 'moth', x: 8, y: 2 },
    ],
  },
  // The old ruins, sealed by a gate that answers to a bell.
  '3,1': {
    tiles: [
      'TTTTTTTTT...TTTT',
      'T..,.....:.....T',
      'T.#######:..b..T',
      'T.#..c..#:.....T',
      '..#.....#:....,T',
      '..###g###:.....T',
      '...........b...T',
      'T....,....:....T',
      'T..b......:....T',
      'TT........:..TTT',
      'TTTTTTTTTTTTTTTT',
    ],
    enemies: [
      { kind: 'skink', x: 11, y: 3 },
      { kind: 'beetle', x: 12, y: 7 },
      { kind: 'skink', x: 5, y: 8 },
    ],
    chests: [{ x: 5, y: 3, treasure: { kind: 'wick' } }],
    signs: [
      {
        x: 2,
        y: 2,
        text: 'Carved in old stone: "We open for the voice of a bell, and for nothing else."',
      },
    ],
  },
  '0,2': {
    tiles: [
      '^^^^^^...^^^^^^^',
      '^,.....:.....,^^',
      '^..bb..:..b....T',
      'T......:.......T',
      'T..,...::::::::.',
      'T......:.....,.:',
      'T.bb...:......::',
      'T......:...b...T',
      'T.,....:.......T',
      'T...:::...,..bbT',
      'TTT...TTTTTTTTTT',
    ],
    enemies: [
      { kind: 'blot', x: 4, y: 3 },
      { kind: 'blot', x: 10, y: 7 },
      { kind: 'blot', x: 5, y: 8 },
    ],
  },
  // Hearthwick, where the story starts.
  '1,2': {
    tiles: [
      'TTTTTTT::TTTTTTT',
      'Trrr,..::..,rrrT',
      'Thdh...::...hdhT',
      'T.::::::::::::.T',
      '.::..,.BB.,..:.T',
      '::...s.BB....:::',
      '.:.....::.....::',
      'T:.ff..::..ff..T',
      'T:.....::.....bT',
      'Tb.....::....bbT',
      'TTTTTTT::TTTTTTT',
    ],
    warps: [
      { x: 2, y: 2, to: { area: 'elder', rx: 0, ry: 0, x: 7.5, y: 10, dir: 'up' } },
      { x: 13, y: 2, to: { area: 'shop', rx: 0, ry: 0, x: 7.5, y: 10, dir: 'up' } },
    ],
    signs: [
      {
        x: 5,
        y: 5,
        text: 'Hearthwick. Our three bells kept the Hush away for a hundred years. Since they were taken, the belfry stands silent.',
      },
    ],
  },
  '2,2': {
    tiles: [
      'TTTTTTTTTT...TTT',
      'TT..,.....:..,TT',
      'T.........:.s..T',
      'T..bb.....:....T',
      'T.........:.....',
      '::::::::::::....',
      '...,......:.....',
      'T.........:....T',
      'T..b......:..b.T',
      'TT........:...TT',
      'TTTTTTTTTT...TTT',
    ],
    enemies: [
      { kind: 'thornling', x: 4, y: 2 },
      { kind: 'thornling', x: 12, y: 8 },
    ],
    signs: [
      {
        x: 12,
        y: 2,
        text: 'North: the Mire, past the brambles. East: Rootwood. South: the lake.',
      },
    ],
  },
  '3,2': {
    tiles: [
      'TTTTTTTTTTTTTTTT',
      'TTT..,...TTT.TTT',
      'TT......b..T..TT',
      'T..,.........b.T',
      '..........,....T',
      '::::::::.......T',
      '.......:.......T',
      'T..b...:...b...T',
      'TT.....:.....TTT',
      'TTTT...:..TTTTTT',
      'TTTTTT....TTTTTT',
    ],
    enemies: [
      { kind: 'thornling', x: 5, y: 3 },
      { kind: 'pod', x: 10, y: 6 },
      { kind: 'thornling', x: 12, y: 7 },
    ],
  },
  // A cave hides behind brambles in the south fields.
  '0,3': {
    tiles: [
      'TTT...TTTTTTTTTT',
      'T....:......^^^T',
      'T....:.....^^v^T',
      'T....:.....,.x..',
      'T....:::::::::::',
      'T.b.........,...',
      'T......b........',
      'T..,.........b.T',
      'TT.....b......TT',
      'TTT..........TTT',
      'TTTTTTTTTTTTTTTT',
    ],
    enemies: [
      { kind: 'blot', x: 8, y: 6 },
      { kind: 'blot', x: 4, y: 8 },
    ],
    warps: [{ x: 13, y: 2, to: { area: 'cave', rx: 0, ry: 0, x: 7.5, y: 10, dir: 'up' } }],
  },
  '1,3': {
    tiles: [
      'TTTTTTT..TTTTTTT',
      'T...,..::...b..T',
      'T......::......T',
      '.......::..,...T',
      '::::::::::::::::',
      '...ff..::..ff...',
      '...ff..::..ff...',
      'T......::......T',
      'T..b...::..,...T',
      'Tbb...........bT',
      'TTTTTTTTTTTTTTTT',
    ],
    npcs: [{ id: 'juniper', x: 4, y: 2 }],
  },
  '2,3': {
    tiles: [
      'TTTTTTTTTT...TTT',
      'T.........:....T',
      'T..,......:.....',
      'T....b....::::::',
      '..........:.....',
      '::::::::::::..bT',
      '......SSSSSS...T',
      'T~~~~SS~~~~~~..T',
      'T~~~~~wc~~~~~~.T',
      'T~~~~~~~~~~~~~TT',
      'TTTTTTTTTTTTTTTT',
    ],
    enemies: [{ kind: 'blot', x: 5, y: 2 }],
    chests: [{ x: 7, y: 8, treasure: { kind: 'glimmers', amount: 40 } }],
    npcs: [{ id: 'oren', x: 13, y: 6 }],
  },
  // Rootbell Hollow lies under the great tree.
  '3,3': {
    tiles: [
      'TTTTTT....TTTTTT',
      'T.....:.....,.TT',
      '......:......b.T',
      '......::::.....T',
      '...,.....:.....T',
      'TTb.....::...b.T',
      'T....QQQDQQQ...T',
      'T,...QQQQQQQ...T',
      'T....QQQQQQQ..,T',
      'TT...QQQQQQQ..TT',
      'TTTTTTTTTTTTTTTT',
    ],
    enemies: [
      { kind: 'blot', x: 3, y: 3 },
      { kind: 'thornling', x: 12, y: 2 },
      { kind: 'thornling', x: 12, y: 8 },
    ],
    warps: [{ x: 8, y: 6, to: { area: 'd1', rx: 1, ry: 3, x: 7.5, y: 10, dir: 'up' } }],
  },
};

export const OVERWORLD: AreaDef = {
  id: 'overworld',
  name: 'The Vale',
  kind: 'overworld',
  cols: 4,
  rows: 4,
  theme: 'vale',
  music: 'vale',
  rooms,
  respawn: { area: 'overworld', rx: 1, ry: 2, x: 7.5, y: 7, dir: 'down' },
};

/** Where a new game starts: the middle of Hearthwick. */
export const START_PLACE = OVERWORLD.respawn;
