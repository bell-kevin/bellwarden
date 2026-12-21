import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newSave, parseSave, serializeSave } from '../src/game/state.ts';
import { Game } from '../src/game/game.ts';
import { gameAt, run } from './helpers.ts';

test('a save survives the trip to text and back', () => {
  const s = newSave();
  s.glimmers = 77;
  s.tools.lamp = true;
  s.selected = 'lamp';
  s.bells = [true, false, true];
  s.keys.d2 = 1;
  s.flags['chest:d1:2,2:7,5'] = true;
  s.place = { area: 'd2', rx: 1, ry: 2, x: 3, y: 4, dir: 'left' };
  assert.deepEqual(parseSave(serializeSave(s)), s);
});

test('broken or tampered saves are rejected or repaired', () => {
  assert.equal(parseSave(null), null);
  assert.equal(parseSave('not json'), null);
  assert.equal(parseSave('[]'), null);
  const fixed = parseSave(JSON.stringify({ version: 1, hp: 999, maxHp: 6, glimmers: -5, selected: 'handbell', place: { area: 'nowhere' } }))!;
  assert.equal(fixed.hp, 6);
  assert.equal(fixed.glimmers, 0);
  assert.equal(fixed.selected, null, 'cannot select a tool you do not have');
  assert.equal(fixed.place.area, 'overworld');
});

test('loading a save puts the hero back where they were', () => {
  const g = gameAt({ area: 'overworld', rx: 2, ry: 3, x: 4, y: 4 });
  run(g, { mx: -1 }, 10);
  const text = serializeSave(g.save);
  const again = new Game(parseSave(text)!);
  assert.equal(again.areaId, 'overworld');
  assert.deepEqual([again.room.rx, again.room.ry], [2, 3]);
});

test('random play for a long while never breaks the game or puts the hero inside a wall', () => {
  const s = newSave();
  s.tools = { lamp: true, boots: true, handbell: true };
  s.selected = 'lamp';
  s.maxHp = 40;
  s.hp = 40;
  const g = new Game(s, 99);
  let mx = 0;
  let my = 0;
  for (let i = 0; i < 30000; i++) {
    if (i % 40 === 0) {
      mx = g.rng.int(-1, 1);
      my = g.rng.int(-1, 1);
    }
    if (g.mode === 'dialog') g.answer(2);
    if (g.mode === 'gameover') g.continueAfterFall();
    if (g.mode === 'ending') g.resumeAfterEnding();
    g.save.hp = Math.max(g.save.hp, 10);
    g.update({ mx, my, attack: i % 37 === 0, item: i % 53 === 0, swap: i % 301 === 0 });
    if (g.mode === 'play' && g.hero.kbT === 0 && g.hero.fall === 0) {
      assert.ok(g.heroFits(g.hero.x, g.hero.y), `hero stuck in a wall at frame ${i} in ${g.areaId} ${g.room.key} (${g.hero.x}, ${g.hero.y})`);
    }
  }
});
