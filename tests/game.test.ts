import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game/game.ts';
import { newSave, parseSave, serializeSave } from '../src/game/state.ts';
import { TILE } from '../src/game/constants.ts';
import { clearEnemies, gameAt, heroTile, press, putHero, run } from './helpers.ts';

test('a new game starts in Hearthwick with three full lanterns', () => {
  const g = new Game(newSave());
  assert.equal(g.areaId, 'overworld');
  assert.deepEqual([g.room.rx, g.room.ry], [1, 2]);
  assert.equal(g.save.hp, 6);
  assert.equal(g.save.maxHp, 6);
  assert.equal(g.mode, 'play');
});

test('walking off the edge scrolls to the next screen', () => {
  const g = new Game(newSave());
  putHero(g, 14, 5, 'right');
  run(g, { mx: 1 }, 30);
  assert.equal(g.mode, 'scroll');
  run(g, { mx: 1 }, 60);
  assert.equal(g.mode, 'play');
  assert.deepEqual([g.room.rx, g.room.ry], [2, 2]);
  assert.ok(g.hero.x < 64, `hero at ${g.hero.x}`);
});

test('walls and trees stop the hero', () => {
  const g = new Game(newSave());
  putHero(g, 2, 7);
  run(g, { my: 1 }, 120);
  // Row 10 is trees under column 2.
  const [, ty] = heroTile(g);
  assert.ok(ty <= 9, `hero walked into the trees (row ${ty})`);
});

test('the sword defeats a blot', () => {
  const g = gameAt({ area: 'overworld', rx: 0, ry: 2, x: 4, y: 5 });
  clearEnemies(g);
  run(g, {}, 5);
  const e = g.addEnemy('blot', 4 * TILE + 8, 6 * TILE + 10, 0);
  e.t = 999;
  putHero(g, 4, 5, 'down');
  press(g, 'attack', 25);
  assert.equal(g.enemies.length, 0);
});

test('a beetle shrugs off blows to its face but not to its back', () => {
  const g = gameAt({ area: 'overworld', rx: 0, ry: 2, x: 4, y: 5 });
  clearEnemies(g);
  const e = g.addEnemy('beetle', 4 * TILE + 8, 6 * TILE + 10, 0);
  e.dir = 'up';
  e.t = 999;
  putHero(g, 4, 5, 'down');
  press(g, 'attack', 30);
  assert.equal(g.enemies[0]?.hp, 3, 'face blow did nothing');
  const b = g.addEnemy('beetle', 4 * TILE + 8, 6 * TILE + 10, 0);
  g.enemies = [b];
  b.dir = 'down';
  b.t = 999;
  putHero(g, 4, 5, 'down');
  press(g, 'attack', 30);
  assert.equal(b.hp, 2, 'back blow hurt it');
});

test('brambles block the road north until the ember lamp burns them', () => {
  const g = gameAt({ area: 'overworld', rx: 2, ry: 1, x: 11, y: 10 });
  clearEnemies(g);
  putHero(g, 11, 10, 'up');
  run(g, { my: -1 }, 60);
  assert.equal(heroTile(g)[1], 10, 'stopped by brambles');
  g.save.tools.lamp = true;
  g.save.selected = 'lamp';
  press(g, 'item', 60);
  assert.equal(g.room.tile(11, 9), 'a', 'bramble burnt to ash');
  assert.ok(g.save.flags['burn:overworld:2,1:11,9']);
  // The fire spreads along the hedge.
  run(g, {}, 40);
  assert.equal(g.room.tile(10, 9), 'a');
  assert.equal(g.room.tile(12, 9), 'a');
  run(g, { my: -1 }, 60);
  assert.ok(heroTile(g)[1] < 9, 'walked through');
});

test('shallow water needs the wading boots', () => {
  const g = gameAt({ area: 'overworld', rx: 1, ry: 1, x: 7.5, y: 9 });
  clearEnemies(g);
  putHero(g, 7, 8, 'up');
  g.hero.x += 8;
  run(g, { my: -1 }, 80);
  assert.ok(heroTile(g)[1] >= 8, 'stopped at the river');
  g.save.tools.boots = true;
  run(g, { my: -1 }, 80);
  assert.ok(heroTile(g)[1] <= 5, `waded across (row ${heroTile(g)[1]})`);
});

test('opening a chest gives its treasure once', () => {
  const g = gameAt({ area: 'd1', rx: 2, ry: 2, x: 7, y: 6 });
  clearEnemies(g);
  putHero(g, 7, 6, 'up');
  press(g, 'attack', 100);
  assert.equal(g.save.tools.lamp, true);
  assert.equal(g.save.selected, 'lamp');
  assert.equal(g.room.tile(7, 5), 'C');
  // Coming back later, it stays open.
  const again = new Game(g.save);
  assert.equal(again.room.tile(7, 5), 'C');
});

test('a small key opens a locked door, and it stays open from both sides', () => {
  const g = gameAt({ area: 'd1', rx: 1, ry: 2, x: 13, y: 5 }, (s) => (s.keys.d1 = 1));
  clearEnemies(g);
  putHero(g, 13, 5, 'right');
  run(g, { mx: 1 }, 40);
  assert.equal(g.save.keys.d1, 0);
  assert.ok(g.save.flags['door:d1:1,2|2,2']);
  // ...and the hero walked straight on through.
  run(g, { mx: 1 }, 60);
  assert.deepEqual([g.room.rx, g.room.ry], [2, 2]);
  const back = gameAt({ area: 'd1', rx: 1, ry: 2, x: 7, y: 5 }, (s) => (s.flags = g.save.flags));
  assert.equal(back.room.tile(15, 5), 'K');
  const other = gameAt({ area: 'd1', rx: 2, ry: 2, x: 2, y: 5 }, (s) => (s.flags = g.save.flags));
  assert.equal(other.room.tile(0, 5), 'K');
});

test('a locked door stays shut without a key', () => {
  const g = gameAt({ area: 'd1', rx: 1, ry: 2, x: 13, y: 5 });
  clearEnemies(g);
  putHero(g, 13, 5, 'right');
  run(g, { mx: 1 }, 40);
  assert.equal(g.room.tile(15, 5), 'k');
  assert.deepEqual([g.room.rx, g.room.ry], [1, 2]);
});

test('pushing the block onto the plate reveals the key chest', () => {
  const g = gameAt({ area: 'd1', rx: 0, ry: 2, x: 5, y: 4 });
  clearEnemies(g);
  assert.equal(g.room.tile(5, 7), '.', 'chest hidden at first');
  putHero(g, 5, 4, 'right');
  run(g, { mx: 1 }, 260);
  assert.ok(g.room.solved, 'plate pressed');
  assert.equal(g.room.tile(5, 7), 'c', 'chest appeared');
});

test('lighting both braziers opens the shut door', () => {
  const g = gameAt({ area: 'd1', rx: 1, ry: 2, x: 2, y: 2 }, (s) => {
    s.tools.lamp = true;
    s.selected = 'lamp';
  });
  clearEnemies(g);
  assert.equal(g.room.tile(7, 0), 'q');
  putHero(g, 2, 1, 'left');
  press(g, 'item', 40);
  assert.equal(g.room.tile(1, 1), 'l');
  putHero(g, 13, 1, 'right');
  press(g, 'item', 40);
  assert.equal(g.room.tile(14, 1), 'l');
  assert.ok(g.room.solved);
  assert.equal(g.room.tile(7, 0), 'Y');
});

test('clearing a trap room shows its chest', () => {
  const g = gameAt({ area: 'd1', rx: 2, ry: 3, x: 2, y: 5 });
  assert.equal(g.room.tile(7, 5), '.');
  run(g, {}, 30);
  for (const e of g.enemies) g.damageEnemy(e, 9, 0, 0);
  run(g, {}, 5);
  assert.ok(g.room.solved);
  assert.equal(g.room.tile(7, 5), 'c');
});

test('the hand bell opens a chime gate and stuns enemies', () => {
  const g = gameAt({ area: 'overworld', rx: 3, ry: 1, x: 5, y: 6 }, (s) => {
    s.tools.handbell = true;
    s.selected = 'handbell';
  });
  run(g, {}, 30);
  const e = g.addEnemy('skink', 7 * TILE, 6 * TILE + 8, 0);
  putHero(g, 5, 6, 'up');
  press(g, 'item', 5);
  assert.equal(g.room.tile(5, 5), 'G');
  assert.ok(e.stun > 0);
  assert.ok(g.save.flags['gate:overworld:3,1:5,5']);
});

test('falling into a pit costs half a lantern and puts the hero back', () => {
  const g = gameAt({ area: 'd3', rx: 1, ry: 3, x: 7, y: 9 });
  clearEnemies(g);
  run(g, {}, 5);
  putHero(g, 4, 2, 'left');
  run(g, {}, 60);
  assert.equal(g.save.hp, 5);
  assert.deepEqual(heroTile(g), [7, 9]);
});

test('losing every lantern ends in the game-over screen, then a fresh start nearby', () => {
  const g = gameAt({ area: 'd1', rx: 1, ry: 2, x: 7, y: 5 });
  clearEnemies(g);
  g.save.hp = 1;
  g.damageHero(1, 0, 0);
  run(g, {}, 100);
  assert.equal(g.mode, 'gameover');
  g.continueAfterFall();
  assert.equal(g.mode, 'play');
  assert.equal(g.save.hp, g.save.maxHp);
  assert.equal(g.save.falls, 1);
  assert.deepEqual([g.areaId, g.room.rx, g.room.ry], ['d1', 1, 3]);
});

test('entering a house and coming back out', () => {
  const g = new Game(newSave());
  putHero(g, 2, 3, 'up');
  run(g, { my: -1 }, 80);
  assert.equal(g.areaId, 'elder');
  run(g, {}, 40);
  run(g, { my: 1 }, 80);
  assert.equal(g.areaId, 'overworld');
  // Stepped out of the doorway rather than straight back in.
  run(g, {}, 30);
  assert.equal(g.areaId, 'overworld');
});

test('the shop sells hearth tea for glimmers', () => {
  const g = gameAt({ area: 'shop', rx: 0, ry: 0, x: 7, y: 3 }, (s) => {
    s.glimmers = 20;
    s.hp = 2;
  });
  putHero(g, 7, 3, 'up');
  run(g, { attack: true }, 1);
  assert.equal(g.mode, 'dialog');
  g.answer(0);
  assert.equal(g.save.glimmers, 5);
  assert.equal(g.save.hp, g.save.maxHp);
});

test('with all three bells, ringing the belfry ends the story', () => {
  const g = gameAt({ area: 'overworld', rx: 1, ry: 2, x: 7, y: 6 }, (s) => (s.bells = [true, true, true]));
  putHero(g, 7, 6, 'up');
  run(g, { attack: true }, 1);
  assert.equal(g.mode, 'dialog');
  g.answer();
  assert.equal(g.mode, 'ending');
  assert.equal(g.save.finished, true);
  g.resumeAfterEnding();
  assert.equal(g.mode, 'play');
});

test('a bell left in a guardian room survives a reload without duplicating its wick', () => {
  const g = gameAt({ area: 'd2', rx: 1, ry: 0, x: 7.5, y: 9 });
  g.bossBeaten();
  const reload = new Game(parseSave(serializeSave(g.save))!);
  assert.equal(reload.boss, null);
  assert.equal(reload.pickups.length, 2);
  const wick = reload.pickups.find((p) => p.kind === 'wick')!;
  reload.hero.x = wick.x;
  reload.hero.y = wick.y;
  run(reload, {}, 60);
  assert.equal(reload.save.maxHp, 8);
  const back = new Game(parseSave(serializeSave(reload.save))!);
  assert.deepEqual(back.pickups.map((p) => p.kind), ['bell']);
  back.hero.x = back.pickups[0].x;
  back.hero.y = back.pickups[0].y;
  run(back, {}, 2);
  assert.equal(back.save.bells[1], true);
  assert.equal(new Game(back.save).pickups.length, 0);
});

test('clearing a room while standing on a hidden chest leaves Wren free to move', () => {
  const g = gameAt({ area: 'd1', rx: 2, ry: 3, x: 2, y: 5 });
  clearEnemies(g);
  putHero(g, 7, 5);
  run(g, {}, 2);
  assert.equal(g.room.tile(7, 5), 'c');
  assert.ok(g.heroFits(g.hero.x, g.hero.y));
});

test('unlocking a door saves the key and the door together before leaving', () => {
  const g = gameAt({ area: 'd1', rx: 1, ry: 2, x: 13, y: 5 }, (s) => (s.keys.d1 = 1));
  clearEnemies(g);
  g.drain();
  for (let i = 0; i < 40 && g.save.keys.d1 > 0; i++) run(g, { mx: 1 }, 1);
  assert.equal(g.mode, 'play');
  assert.ok(g.drain().some((e) => e.type === 'save'));
  const back = new Game(parseSave(serializeSave(g.save))!);
  assert.equal(back.keys, 0);
  assert.equal(back.room.tile(15, 5), 'K');
});

test('the inscription at the Old Ruins can be read from outside the wall', () => {
  const g = gameAt({ area: 'overworld', rx: 3, ry: 1, x: 2, y: 1, dir: 'down' });
  run(g, { attack: true }, 1);
  assert.ok(g.drain().some((e) => e.type === 'dialog' && e.pages[0].includes('voice of a bell')));
});
