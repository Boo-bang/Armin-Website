import test from 'node:test';
import assert from 'node:assert/strict';
import {
  stepCollectionIndex,
  resolveGestureAxis,
  resolveVerticalSwipeDelta,
  resolveWheelIntent,
  makeCollectionOrderKey,
  summarizeMultiCollectionOrder
} from './collectionLogic';

test('stepCollectionIndex advances and clamps cleanly across 4 collections', () => {
  assert.deepEqual(stepCollectionIndex(0, 1, 4), { nextIndex: 1, changed: true, direction: 1 });
  assert.deepEqual(stepCollectionIndex(2, 1, 4), { nextIndex: 3, changed: true, direction: 1 });
  assert.deepEqual(stepCollectionIndex(3, 1, 4), { nextIndex: 3, changed: false, direction: 0 });
  assert.deepEqual(stepCollectionIndex(3, -1, 4), { nextIndex: 2, changed: true, direction: -1 });
  assert.deepEqual(stepCollectionIndex(0, -1, 4), { nextIndex: 0, changed: false, direction: 0 });
});

test('resolveGestureAxis locks horizontal drag vs vertical swipe after deadzone', () => {
  assert.equal(resolveGestureAxis(4, 3), null);
  assert.equal(resolveGestureAxis(16, 5), 'x');
  assert.equal(resolveGestureAxis(-12, 10), 'x');
  assert.equal(resolveGestureAxis(6, 22), 'y');
  assert.equal(resolveGestureAxis(-3, -18), 'y');
});

test('resolveVerticalSwipeDelta maps swipe up to next (+1) and swipe down to prev (-1)', () => {
  assert.equal(resolveVerticalSwipeDelta(-60), 1);
  assert.equal(resolveVerticalSwipeDelta(60), -1);
  assert.equal(resolveVerticalSwipeDelta(-24, -0.5), 1);
  assert.equal(resolveVerticalSwipeDelta(24, 0.5), -1);
  assert.equal(resolveVerticalSwipeDelta(-15, -0.1), 0);
});

test('resolveWheelIntent routes vertical scroll to collection switch with cooldown and horizontal scroll to ring', () => {
  assert.deepEqual(resolveWheelIntent(0, 120, 900), {
    action: 'collection',
    direction: 1,
    ringDelta: 0
  });
  assert.deepEqual(resolveWheelIntent(0, -90, 900), {
    action: 'collection',
    direction: -1,
    ringDelta: 0
  });
  // Debounced during cooldown window
  assert.deepEqual(resolveWheelIntent(0, 120, 200), {
    action: 'none',
    direction: 0,
    ringDelta: 0
  });
  // Horizontal trackpad scroll nudges ring exploration
  assert.deepEqual(resolveWheelIntent(48, 6, 100), {
    action: 'ring',
    direction: 0,
    ringDelta: 48
  });
});

test('cross-collection order keys stay distinct and sum net weight accurately', () => {
  const k400 = makeCollectionOrderKey('pasta-400g', 0, 0);
  const kSpag = makeCollectionOrderKey('spaghetti', 0, 0);
  const k5kg = makeCollectionOrderKey('pasta-5kg', 0, 0);
  const k20kg = makeCollectionOrderKey('bulk-20kg', 0, 0);

  assert.equal(new Set([k400, kSpag, k5kg, k20kg]).size, 4);

  const summary = summarizeMultiCollectionOrder([
    { key: k400, collectionId: 'pasta-400g', itemIndex: 0, cut: 0, qty: 1, unitWeightKg: 0.4 },
    { key: kSpag, collectionId: 'spaghetti', itemIndex: 0, cut: 0, qty: 1, unitWeightKg: 0.5 },
    { key: k5kg, collectionId: 'pasta-5kg', itemIndex: 0, cut: 0, qty: 1, unitWeightKg: 5.0 },
    { key: k20kg, collectionId: 'bulk-20kg', itemIndex: 0, cut: 0, qty: 1, unitWeightKg: 20.0 }
  ]);

  assert.deepEqual(summary, {
    distinctLines: 4,
    totalPacks: 4,
    totalWeightKg: 25.9
  });
});
