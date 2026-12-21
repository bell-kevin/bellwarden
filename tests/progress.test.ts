// Plays the whole adventure as a graph search over tiles, checking that it can
// be finished from a new game, that every tool is needed where the story says,
// and that no order of spending keys can lock the player out.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AREAS } from '../src/game/data/world.ts';
import { COLS, ROWS } from '../src/game/constants.ts';
import { tileInfo } from '../src/game/tiles.ts';
import type { AreaId, DoorDef, RoomDef, ToolId } from '../src/game/types.ts';
import { START_PLACE } from '../src/game/data/overworld.ts';

interface World {
  tools: Set<ToolId>;
  keys: Record<string, number>;
  opened: Set<string>;
  chests: Set<string>;
  bells: Set<string>;
  wicks: number;
}

const node = (a: AreaId, rx: number, ry: number, x: number, y: number) => `${a}|${rx},${ry}|${x},${y}`;

function doorAt(room: RoomDef, x: number, y: number): DoorDef | undefined {
  return room.doors?.find((d) => d.cells.some(([cx, cy]) => cx === x && cy === y));
}

/** What a tile allows, given the tools held. 'locked' means a door needing a key. */
function passable(w: World, area: AreaId, room: RoomDef, x: number, y: number): boolean | 'locked' {
  const ch = room.tiles[y][x];
  const door = doorAt(room, x, y);
  if (door) {
    if (door.kind === 'locked') return w.opened.has(door.flag) ? true : 'locked';
    if (door.kind === 'gate') return w.tools.has('handbell');
    // Shut doors open when their room's puzzle is solved.
    const owner = door.flag.split(':')[2];
    const ownerRoom = AREAS[area].rooms[owner];
    if (ownerRoom.solve === 'braziers') return w.tools.has('lamp');
    return true;
  }
  if (ch === 'x') return w.tools.has('lamp');
  if (ch === 'g') return w.tools.has('handbell');
  if (ch === 'w') return w.tools.has('boots');
  if (ch === 'O') return false;
  return !tileInfo(ch).solid || !!tileInfo(ch).warp;
}

function explore(w: World): { seen: Set<string>; locked: { area: AreaId; flag: string }[]; beaten: Set<string> } {
  const seen = new Set<string>();
  const locked: { area: AreaId; flag: string }[] = [];
  const beaten = new Set<string>();
  const queue: [AreaId, number, number, number, number][] = [[START_PLACE.area, START_PLACE.rx, START_PLACE.ry, Math.floor(START_PLACE.x), START_PLACE.y]];
  while (queue.length) {
    const [a, rx, ry, x, y] = queue.pop()!;
    const k = node(a, rx, ry, x, y);
    if (seen.has(k)) continue;
    seen.add(k);
    const area = AREAS[a];
    const room = area.rooms[`${rx},${ry}`];
    // Guardians: the colossus needs the bell.
    if (room.boss && (room.boss !== 'colossus' || w.tools.has('handbell'))) beaten.add(a);
    const warp = room.warps?.find((wp) => wp.x === x && wp.y === y);
    if (warp) queue.push([warp.to.area, warp.to.rx, warp.to.ry, Math.floor(warp.to.x), warp.to.y]);
    if (room.boss && beaten.has(a) && room.homeward) {
      queue.push([room.homeward.area, room.homeward.rx, room.homeward.ry, Math.floor(room.homeward.x), room.homeward.y]);
    }
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      let nx = x + dx;
      let ny = y + dy;
      let nrx = rx;
      let nry = ry;
      if (nx < 0) [nx, nrx] = [COLS - 1, rx - 1];
      if (nx >= COLS) [nx, nrx] = [0, rx + 1];
      if (ny < 0) [ny, nry] = [ROWS - 1, ry - 1];
      if (ny >= ROWS) [ny, nry] = [0, ry + 1];
      const nroom = area.rooms[`${nrx},${nry}`];
      if (!nroom) continue;
      const p = passable(w, a, nroom, nx, ny);
      if (p === 'locked') {
        const d = doorAt(nroom, nx, ny)!;
        if (!locked.some((l) => l.flag === d.flag)) locked.push({ area: a, flag: d.flag });
        continue;
      }
      if (!p) {
        // Chests are opened from a neighbouring tile.
        const chest = nroom.chests?.find((c) => c.x === nx && c.y === ny);
        if (chest) seen.add(`chest|${a}|${nrx},${nry}|${nx},${ny}`);
        continue;
      }
      queue.push([a, nrx, nry, nx, ny]);
    }
  }
  return { seen, locked, beaten };
}

/** Collects everything reachable, repeating until nothing new turns up. */
function collect(w: World): { locked: { area: AreaId; flag: string }[]; seen: Set<string> } {
  for (;;) {
    const { seen, locked, beaten } = explore(w);
    let changed = false;
    for (const k of seen) {
      if (!k.startsWith('chest|') || w.chests.has(k)) continue;
      const [, a, rk, xy] = k.split('|');
      const [cx, cy] = xy.split(',').map(Number);
      const chest = AREAS[a as AreaId].rooms[rk].chests!.find((c) => c.x === cx && c.y === cy)!;
      const room = AREAS[a as AreaId].rooms[rk];
      // A hidden chest needs its room's puzzle, and braziers need the lamp.
      if (chest.hidden && room.solve === 'braziers' && !w.tools.has('lamp')) continue;
      w.chests.add(k);
      changed = true;
      const t = chest.treasure;
      if (t.kind === 'tool') w.tools.add(t.tool);
      if (t.kind === 'key') w.keys[a] = (w.keys[a] ?? 0) + 1;
      if (t.kind === 'wick') w.wicks++;
    }
    for (const a of beaten) {
      if (!w.bells.has(a)) {
        w.bells.add(a);
        changed = true;
      }
    }
    if (!changed) return { locked, seen };
  }
}

function clone(w: World): World {
  return { tools: new Set(w.tools), keys: { ...w.keys }, opened: new Set(w.opened), chests: new Set(w.chests), bells: new Set(w.bells), wicks: w.wicks };
}

/** True if every way of spending keys still leads to all three bells. */
function alwaysWinnable(w: World, depth = 0): boolean {
  collect(w);
  if (w.bells.size === 3) return true;
  const { locked } = collect(w);
  const options = locked.filter((l) => (w.keys[l.area] ?? 0) > 0);
  if (options.length === 0 || depth > 20) return false;
  return options.every((l) => {
    const next = clone(w);
    next.keys[l.area]--;
    next.opened.add(l.flag);
    return alwaysWinnable(next, depth + 1);
  });
}

const fresh = (): World => ({ tools: new Set(), keys: {}, opened: new Set(), chests: new Set(), bells: new Set(), wicks: 0 });

test('the whole adventure can be finished, whatever order the keys are used in', () => {
  assert.ok(alwaysWinnable(fresh()));
});

test('each dungeon entrance needs the tool from the dungeon before it', () => {
  const entrances = (w: World) => {
    const { seen } = explore(w);
    return {
      d1: seen.has(node('overworld', 3, 3, 8, 6)),
      d2: seen.has(node('overworld', 2, 0, 7, 2)),
      d3: seen.has(node('overworld', 0, 0, 7, 2)),
    };
  };
  const w = fresh();
  assert.deepEqual(entrances(w), { d1: true, d2: false, d3: false });
  w.tools.add('lamp');
  assert.deepEqual(entrances(w), { d1: true, d2: true, d3: false });
  w.tools.add('boots');
  assert.deepEqual(entrances(w), { d1: true, d2: true, d3: true });
});

test('every chest in the game can be reached and the belfry is reachable at the end', () => {
  const w = fresh();
  // Spend keys greedily until done.
  for (let i = 0; i < 20; i++) {
    const { locked } = collect(w);
    const l = locked.find((d) => (w.keys[d.area] ?? 0) > 0);
    if (!l) break;
    w.keys[l.area]--;
    w.opened.add(l.flag);
  }
  const { seen } = collect(w);
  let total = 0;
  for (const area of Object.values(AREAS)) for (const room of Object.values(area.rooms)) total += room.chests?.length ?? 0;
  assert.equal(w.chests.size, total, 'all chests opened');
  assert.equal(w.bells.size, 3);
  assert.equal(w.wicks, 2);
  // The belfry, from the tile below it.
  assert.ok(seen.has(node('overworld', 1, 2, 7, 6)));
});
