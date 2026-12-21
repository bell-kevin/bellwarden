import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AREAS, getRoom } from '../src/game/data/world.ts';
import { COLS, ROWS } from '../src/game/constants.ts';
import { TILE_CHARS, enemyCanWalk, everWalkable, flierCanPass, heroCanWalk, tileInfo } from '../src/game/tiles.ts';
import type { AreaDef, RoomDef } from '../src/game/types.ts';

function* allRooms(): Generator<[AreaDef, string, RoomDef]> {
  for (const area of Object.values(AREAS)) {
    for (const [key, room] of Object.entries(area.rooms)) yield [area, key, room];
  }
}

const at = (room: RoomDef, x: number, y: number) => room.tiles[y][x];

test('every room is 16 by 11 and uses known tiles', () => {
  for (const [area, key, room] of allRooms()) {
    assert.equal(room.tiles.length, ROWS, `${area.id} ${key} rows`);
    for (const [y, row] of room.tiles.entries()) {
      assert.equal(row.length, COLS, `${area.id} ${key} row ${y}: ${JSON.stringify(row)}`);
      for (const ch of row) assert.ok(TILE_CHARS.includes(ch), `${area.id} ${key} row ${y} has ${JSON.stringify(ch)}`);
    }
  }
});

test('the edges of neighbouring overworld screens line up', () => {
  const ow = AREAS.overworld;
  for (let ry = 0; ry < ow.rows; ry++) {
    for (let rx = 0; rx < ow.cols; rx++) {
      const room = getRoom('overworld', rx, ry)!;
      assert.ok(room, `screen ${rx},${ry} exists`);
      const east = getRoom('overworld', rx + 1, ry);
      const south = getRoom('overworld', rx, ry + 1);
      for (let y = 0; y < ROWS; y++) {
        const here = everWalkable(at(room, COLS - 1, y));
        const there = east ? everWalkable(at(east, 0, y)) : false;
        assert.equal(here, there, `screen ${rx},${ry} east edge row ${y}`);
        if (rx === 0) assert.equal(everWalkable(at(room, 0, y)), false, `screen ${rx},${ry} west map edge row ${y}`);
      }
      for (let x = 0; x < COLS; x++) {
        const here = everWalkable(at(room, x, ROWS - 1));
        const there = south ? everWalkable(at(south, x, 0)) : false;
        assert.equal(here, there, `screen ${rx},${ry} south edge col ${x}`);
        if (ry === 0) assert.equal(everWalkable(at(room, x, 0)), false, `screen ${rx},${ry} north map edge col ${x}`);
      }
    }
  }
});

test('interior and dungeon rooms have no open edge without a neighbour', () => {
  for (const [area, key, room] of allRooms()) {
    if (area.kind === 'overworld') continue;
    const [rx, ry] = key.split(',').map(Number);
    const check = (x: number, y: number, nx: number, ny: number) => {
      const ch = at(room, x, y);
      if (tileInfo(ch).warp) return;
      if (everWalkable(ch)) assert.ok(area.rooms[`${nx},${ny}`], `${area.id} ${key}: open edge at ${x},${y} leads nowhere`);
    };
    for (let x = 0; x < COLS; x++) {
      check(x, 0, rx, ry - 1);
      check(x, ROWS - 1, rx, ry + 1);
    }
    for (let y = 0; y < ROWS; y++) {
      check(0, y, rx - 1, ry);
      check(COLS - 1, y, rx + 1, ry);
    }
  }
});

test('warps sit on doorway tiles and land somewhere walkable', () => {
  for (const [area, key, room] of allRooms()) {
    for (const w of room.warps ?? []) {
      assert.ok(tileInfo(at(room, w.x, w.y)).warp, `${area.id} ${key}: warp at ${w.x},${w.y} is on ${at(room, w.x, w.y)}`);
      const dest = getRoom(w.to.area, w.to.rx, w.to.ry);
      assert.ok(dest, `${area.id} ${key}: warp target room missing`);
      const ch = at(dest, Math.floor(w.to.x), Math.floor(w.to.y));
      assert.ok(heroCanWalk(ch, true), `${area.id} ${key}: warp lands on ${ch}`);
    }
    // Every doorway tile has a warp.
    for (const [y, row] of room.tiles.entries()) {
      for (const [x, ch] of [...row].entries()) {
        if (ch === 'X') continue;
        if (tileInfo(ch).warp) assert.ok(room.warps?.some((w) => w.x === x && w.y === y), `${area.id} ${key}: doorway ${x},${y} has no warp`);
      }
    }
  }
});

test('enemies, chests, people and signs are placed on sensible tiles', () => {
  for (const [area, key, room] of allRooms()) {
    for (const e of room.enemies ?? []) {
      const ch = at(room, e.x, e.y);
      const ok = e.kind === 'moth' || e.kind === 'wisp' ? flierCanPass(ch) && !tileInfo(ch).solid : enemyCanWalk(ch);
      assert.ok(ok, `${area.id} ${key}: ${e.kind} at ${e.x},${e.y} stands on ${ch}`);
    }
    for (const c of room.chests ?? []) assert.equal(at(room, c.x, c.y), 'c', `${area.id} ${key}: chest at ${c.x},${c.y}`);
    for (const n of room.npcs ?? []) assert.ok(heroCanWalk(at(room, n.x, n.y), false), `${area.id} ${key}: ${n.id}`);
    for (const s of room.signs ?? []) assert.ok(tileInfo(at(room, s.x, s.y)).solid, `${area.id} ${key}: sign at ${s.x},${s.y}`);
    // Every chest tile has contents.
    for (const [y, row] of room.tiles.entries()) {
      for (const [x, ch] of [...row].entries()) {
        if (ch === 'c') assert.ok(room.chests?.some((c) => c.x === x && c.y === y), `${area.id} ${key}: chest ${x},${y} is empty`);
      }
    }
  }
});
