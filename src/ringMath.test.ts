import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RING,
  computeRingPose,
  findFrontIndex,
  getDetailTarget,
  computeCloseButtonPos,
  computeDetailPose,
  computeEntranceOffset,
  computeShadowTransform,
  sampleFlyArc,
  easeInOutCubic,
} from './ringMath';

test('front pack is straight, highest, largest, and highest z-index', () => {
  const front = computeRingPose(0, 0);
  const rightSide = computeRingPose(0, 1);
  const back = computeRingPose(0, 3);

  assert.equal(front.x, RING.CX);
  assert.equal(front.y, RING.CY);
  assert.equal(front.rot, 0);
  assert.equal(front.scale, RING.S0);
  assert.equal(front.zIndex, 101);

  // Side pack is lower, smaller, and leans outward clockwise (+rot for +x)
  assert.ok(rightSide.x > RING.CX);
  assert.ok(rightSide.y > front.y);
  assert.ok(rightSide.scale < front.scale);
  assert.ok(rightSide.rot > 0 && rightSide.rot <= RING.TILT);

  // Back pack sits lowest and smallest
  assert.equal(Math.round(back.y), RING.CY + RING.DROP);
  assert.ok(Math.abs(back.scale - RING.S0 * 0.72) < 1e-6);
  assert.equal(back.zIndex, 1);
});

test('auto-turn advances front pack left-to-right across the front every 4.2s', () => {
  // Increasing base moves index 0 from theta=0 (x=CX) to positive x (right)
  const p0 = computeRingPose(0, 0);
  const pLater = computeRingPose(RING.OMEGA * 0.5, 0);
  assert.ok(pLater.x > p0.x, 'front pack should travel left to right as base increases');

  // After one slot time (4.2s), index 5 arrives at theta = 2pi (front)
  const frontAfterOneSlot = findFrontIndex(RING.OMEGA * 4.2);
  assert.equal(frontAfterOneSlot, 5);
});

test('detail view interpolates chosen pack to target and drifts others outwards', () => {
  const desktop = getDetailTarget(1440, 900);
  assert.deepEqual(desktop, { x: 470, y: 425, scale: 1.12, isPortraitPhone: false });

  const phone = getDetailTarget(390, 844);
  assert.deepEqual(phone, { x: 716, y: 300, scale: 0.86, isPortraitPhone: true });

  const landscapePhone = getDetailTarget(740, 390);
  assert.deepEqual(landscapePhone, { x: 470, y: 425, scale: 1.12, isPortraitPhone: false });

  const chosenRing = computeRingPose(0, 0);
  const chosenOpen = computeDetailPose(chosenRing, chosenRing.x, true, 0, 1, desktop);
  assert.equal(chosenOpen.x, 470);
  assert.equal(chosenOpen.y, 425);
  assert.equal(chosenOpen.scale, 1.12);
  assert.equal(chosenOpen.rot, 0);
  assert.equal(chosenOpen.zIndex, 300);

  const rightOther = computeRingPose(0, 1);
  const rightOpen = computeDetailPose(rightOther, chosenRing.x, false, 1, 1, desktop);
  assert.equal(rightOpen.x, rightOther.x + 240);
  assert.equal(rightOpen.opacity, 0);

  const leftOther = computeRingPose(0, 5);
  const leftOpen = computeDetailPose(leftOther, chosenRing.x, false, 5, 1, desktop);
  assert.equal(leftOpen.x, leftOther.x - 240);
});

test('close button sits on top-right of opened pack and shadow tracks target', () => {
  const desktop = getDetailTarget(1440, 900);
  const closePos = computeCloseButtonPos(desktop);
  assert.ok(Math.abs(closePos.x - (470 + 205 * 1.12)) < 1e-6);
  assert.ok(Math.abs(closePos.y - (425 - 200 * 1.12)) < 1e-6);

  const shadowPhone = computeShadowTransform(getDetailTarget(390, 844), 1);
  assert.ok(Math.abs(shadowPhone.ty - (300 - 418 - 60)) < 1e-6);
  assert.ok(Math.abs(shadowPhone.scaleX - 0.55) < 1e-6);
});

test('entrance stagger brings front pack in before back pack', () => {
  const frontMid = computeEntranceOffset(0.3, 1);
  const backMid = computeEntranceOffset(0.3, -1);
  assert.ok(frontMid.opacity > backMid.opacity);
  assert.ok(frontMid.dy < backMid.dy);

  const frontDone = computeEntranceOffset(1, 1);
  const backDone = computeEntranceOffset(1, -1);
  assert.equal(frontDone.opacity, 1);
  assert.equal(backDone.opacity, 1);
  assert.equal(backDone.dy, 0);
});

test('fly-to-bag Bézier arc samples 25 frames, peaks early in scale, lands centered on bag', () => {
  const start = { left: 200, top: 200, width: 400, height: 400 };
  const bag = { left: 1360, top: 32, width: 35, height: 35 };
  const samples = sampleFlyArc(start, bag, 25);

  assert.equal(samples.length, 25);
  assert.equal(samples[0].dx, 0);
  assert.equal(samples[0].dy, 0);
  assert.equal(samples[0].scale, 1);
  assert.equal(samples[0].opacity, 1);

  // Peak scale > 1 within first 12% (index 2 -> t=0.0833), then shrinks early after 12%
  assert.ok(samples[2].scale > 1.04);
  assert.ok(samples[6].scale < 0.75);

  // Final point centers copy on bag center
  const finalCenterX = start.left + samples[24].dx + start.width / 2;
  const finalCenterY = start.top + samples[24].dy + start.height / 2;
  assert.ok(Math.abs(finalCenterX - (bag.left + bag.width / 2)) < 1e-6);
  assert.ok(Math.abs(finalCenterY - (bag.top + bag.height / 2)) < 1e-6);
  assert.ok(Math.abs(samples[24].opacity - 0.4) < 1e-6);
});

test('easeInOutCubic satisfies boundary and midpoint invariants', () => {
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);
});
