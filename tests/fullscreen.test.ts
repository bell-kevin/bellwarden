import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeController } from '../src/ui/fullscreen.ts';

/** A pretend browser: full screen is granted unless `refuse` is set. */
function fakeBrowser() {
  const b = {
    sideways: false,
    full: false,
    refuse: false,
    asks: 0,
    env: {
      sideways: () => b.sideways,
      isFull: () => b.full,
      enter: async () => {
        b.asks++;
        if (b.refuse) return false;
        b.full = true;
        return true;
      },
      leave: async () => {
        b.full = false;
      },
    },
  };
  return b;
}

const settle = () => new Promise((r) => setTimeout(r, 0));

test('turning sideways goes full screen, and turning upright leaves it', async () => {
  const b = fakeBrowser();
  const c = makeController(b.env);
  b.sideways = true;
  c.onTurn();
  await settle();
  assert.equal(b.full, true);
  b.sideways = false;
  c.onTurn();
  await settle();
  assert.equal(b.full, false);
});

test('if the rotation is refused, the next lifted finger asks again', async () => {
  const b = fakeBrowser();
  const c = makeController(b.env);
  b.sideways = true;
  b.refuse = true;
  c.onTurn();
  await settle();
  assert.equal(b.full, false);
  b.refuse = false;
  c.onTouch();
  await settle();
  assert.equal(b.full, true);
});

test('touches while upright never ask', async () => {
  const b = fakeBrowser();
  const c = makeController(b.env);
  c.onTouch();
  await settle();
  assert.equal(b.asks, 0);
});

test('a player who leaves full screen sideways is left alone until they turn upright and back', async () => {
  const b = fakeBrowser();
  const c = makeController(b.env);
  b.sideways = true;
  c.onTurn();
  await settle();
  // The player leaves with the back gesture.
  b.full = false;
  c.onChange();
  c.onTouch();
  await settle();
  assert.equal(b.full, false);
  b.sideways = false;
  c.onTurn();
  b.sideways = true;
  c.onTurn();
  await settle();
  assert.equal(b.full, true);
});

test('full screen chosen with the button stays when the phone turns upright', async () => {
  const b = fakeBrowser();
  const c = makeController(b.env);
  c.toggle();
  await settle();
  assert.equal(b.full, true);
  b.sideways = true;
  c.onTurn();
  b.sideways = false;
  c.onTurn();
  await settle();
  assert.equal(b.full, true);
});

test('two events at once ask only once', async () => {
  const b = fakeBrowser();
  const c = makeController(b.env);
  b.sideways = true;
  c.onTurn();
  c.onTurn();
  c.onTouch();
  await settle();
  assert.equal(b.asks, 1);
});
