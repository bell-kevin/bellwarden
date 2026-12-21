import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Game } from '../src/game/game.ts';
import { gameAt, press, run } from './helpers.ts';

/** Keeps the hero alive so a fight can be scripted. */
function invulnerable(g: Game): void {
  g.hero.hurt = 999;
  g.save.hp = g.save.maxHp;
}

function collectRewards(g: Game, index: number): void {
  assert.equal(g.boss, null, 'guardian gone');
  // The bell and a wick drop where the guardian fell (the hero may already be standing on them).
  for (const p of [...g.pickups]) {
    g.hero.x = p.x;
    g.hero.y = p.y;
    run(g, {}, 3);
  }
  run(g, {}, 120);
  assert.equal(g.pickups.length, 0);
  assert.equal(g.save.bells[index], true);
  assert.equal(g.save.maxHp, 8, 'the wick added a lantern');
  assert.equal(g.room.tile(7, 2), 'X', 'the homeward light appears');
  assert.ok(g.save.flags[`boss:d${index + 1}`]);
}

test('the Thornmother can only be hurt while she is open', () => {
  const g = gameAt({ area: 'd1', rx: 1, ry: 0, x: 7.5, y: 9 }, (s) => {
    s.tools.lamp = true;
    s.selected = 'lamp';
  });
  const b = g.boss!;
  assert.equal(b.kind, 'thornmother');
  assert.equal(g.room.sealed, true);
  invulnerable(g);
  // Closed: the sword bounces.
  g.hero.x = b.x;
  g.hero.y = b.y + 22;
  g.hero.dir = 'up';
  press(g, 'attack', 20);
  assert.equal(b.hp, 6);
  // An ember makes her flinch open.
  b.state = 'closed';
  b.t = 80;
  press(g, 'item', 10);
  assert.equal(b.state, 'open');
  let guard = 0;
  while (g.boss && guard++ < 4000) {
    invulnerable(g);
    g.enemies = [];
    if (b.state === 'open' && b.hurt === 0 && b.dying === 0) {
      g.hero.x = b.x;
      g.hero.y = b.y + 22;
      g.hero.dir = 'up';
      g.hero.kbT = 0;
      press(g, 'attack', 16);
    } else run(g, {}, 1);
  }
  collectRewards(g, 0);
  assert.equal(g.room.sealed, false);
});

test('only the Mire Serpent\u2019s head can be hurt', () => {
  const g = gameAt({ area: 'd2', rx: 1, ry: 0, x: 7.5, y: 9 });
  const b = g.boss!;
  assert.equal(b.kind, 'serpent');
  let guard = 0;
  while (g.boss && guard++ < 10000) {
    invulnerable(g);
    if (b.state === 'swim' && b.hurt === 0 && b.dying === 0) {
      g.hero.x = b.x;
      g.hero.y = b.y + 18;
      g.hero.dir = 'up';
      g.hero.kbT = 0;
      press(g, 'attack', 4);
    } else run(g, {}, 1);
  }
  assert.ok(guard < 10000, 'fight finished');
  collectRewards(g, 1);
});

test('the Stone Colossus must be stunned by the bell before the sword bites', () => {
  const g = gameAt({ area: 'd3', rx: 1, ry: 0, x: 7.5, y: 9 }, (s) => {
    s.tools.handbell = true;
    s.selected = 'handbell';
  });
  const b = g.boss!;
  assert.equal(b.kind, 'colossus');
  invulnerable(g);
  g.hero.x = b.x;
  g.hero.y = b.y + 26;
  g.hero.dir = 'up';
  press(g, 'attack', 20);
  assert.equal(b.hp, 6, 'sword bounced off');
  let guard = 0;
  while (g.boss && guard++ < 6000) {
    invulnerable(g);
    g.hero.x = b.x;
    g.hero.y = b.y + 26;
    g.hero.dir = 'up';
    g.hero.kbT = 0;
    if (b.dying > 0) run(g, {}, 1);
    else if (b.stun <= 0) press(g, 'item', 2);
    else if (b.hurt === 0) press(g, 'attack', 4);
    else run(g, {}, 1);
  }
  assert.ok(guard < 6000, 'fight finished');
  collectRewards(g, 2);
});

test('a wick left behind after taking a bell can still be collected once', () => {
  const room = { area: 'd3', rx: 1, ry: 0, x: 7.5, y: 9, dir: 'up' } as const;
  const g = gameAt(room);
  g.bossBeaten();
  const bell = g.pickups.find((p) => p.kind === 'bell')!;
  g.hero.x = bell.x;
  g.hero.y = bell.y;
  run(g, {}, 120);
  g.enterPlace(room);
  assert.deepEqual(g.pickups.map((p) => p.kind), ['wick']);
  g.hero.x = g.pickups[0].x;
  g.hero.y = g.pickups[0].y;
  run(g, {}, 60);
  g.enterPlace(room);
  assert.ok(g.save.bells[2]);
  assert.equal(g.save.maxHp, 8);
  assert.equal(g.pickups.length, 0);
});
