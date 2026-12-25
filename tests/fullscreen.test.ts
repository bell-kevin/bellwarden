import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeController } from '../src/ui/fullscreen.ts';

/** A pretend browser: full screen is granted unless `refuse` is set. */
function fakeBrowser(phone = true) {
  const b = {
    phone,
    full: false,
    refuse: false,
    asks: 0,
    env: {
      phone: () => b.phone,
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

test('the first tap on a phone goes full screen, upright or sideways, and turning keeps it', async () => {
  const b = fakeBrowser();
  const c = makeController(b.env);
  c.onTouch();
  await settle();
  assert.equal(b.full, true);
  c.onTurn();
  c.onTurn();
  await settle();
  assert.equal(b.full, true, 'still full screen after turning both ways');
  assert.equal(b.asks, 1);
});

test('continuing or starting an adventure goes full screen', async () => {
  const b = fakeBrowser();
  const c = makeController(b.env);
  c.onStart();
  await settle();
  assert.equal(b.full, true);
});

test('computers and tablets never go full screen by themselves', async () => {
  const b = fakeBrowser(false);
  const c = makeController(b.env);
  c.onTouch();
  c.onStart();
  c.onTurn();
  await settle();
  assert.equal(b.asks, 0);
});

test('if the browser refuses, the next tap asks again', async () => {
  const b = fakeBrowser();
  const c = makeController(b.env);
  b.refuse = true;
  c.onTurn();
  await settle();
  assert.equal(b.full, false);
  b.refuse = false;
  c.onTouch();
  await settle();
  assert.equal(b.full, true);
});

test('a player who swipes out of full screen is left alone until they start again', async () => {
  const b = fakeBrowser();
  const c = makeController(b.env);
  c.onTouch();
  await settle();
  b.full = false; // the back swipe
  c.onChange();
  c.onTouch();
  c.onTurn();
  await settle();
  assert.equal(b.full, false);
  c.onStart();
  await settle();
  assert.equal(b.full, true);
});

test('the button leaves full screen and taps don\u2019t bring it back; pressing it again does', async () => {
  const b = fakeBrowser();
  const c = makeController(b.env);
  c.onTouch();
  await settle();
  c.toggle();
  await settle();
  c.onChange();
  c.onTouch();
  await settle();
  assert.equal(b.full, false);
  c.toggle();
  await settle();
  assert.equal(b.full, true);
});

test('two events at once ask only once', async () => {
  const b = fakeBrowser();
  const c = makeController(b.env);
  c.onTurn();
  c.onTouch();
  c.onStart();
  await settle();
  assert.equal(b.asks, 1);
});
