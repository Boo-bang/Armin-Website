/**
 * Pure multi-collection navigation, vertical scroll / swipe gesture locking,
 * and cross-collection order key helpers for ARMIN°.
 */

export type GestureAxis = 'x' | 'y' | null;

export interface CollectionStepResult {
  nextIndex: number;
  changed: boolean;
  direction: -1 | 0 | 1;
}

export interface WheelDecision {
  action: 'collection' | 'ring' | 'none';
  direction: -1 | 0 | 1;
  ringDelta: number;
}

export interface MultiCollectionOrderLine {
  key: string;
  collectionId: string;
  itemIndex: number;
  cut: number;
  qty: number;
  unitWeightKg: number;
}

/**
 * Clamp-step between collections (0..total-1) on scroll up/down or arrow keys.
 */
export function stepCollectionIndex(
  currentIndex: number,
  delta: number,
  totalCollections: number
): CollectionStepResult {
  if (totalCollections <= 0 || delta === 0) {
    return { nextIndex: currentIndex, changed: false, direction: 0 };
  }
  const step: -1 | 1 = delta > 0 ? 1 : -1;
  const clamped = Math.max(0, Math.min(totalCollections - 1, currentIndex + step));
  if (clamped === currentIndex) {
    return { nextIndex: currentIndex, changed: false, direction: 0 };
  }
  return { nextIndex: clamped, changed: true, direction: step };
}

/**
 * Lock a pointer drag onto either horizontal ring rotation ('x') or
 * vertical collection swiping ('y') once movement exceeds the deadzone.
 */
export function resolveGestureAxis(
  dx: number,
  dy: number,
  thresholdPx = 8
): GestureAxis {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (Math.max(absX, absY) < thresholdPx) return null;
  return absX >= absY ? 'x' : 'y';
}

/**
 * Decide whether a completed vertical swipe should advance/retreat collections.
 * Swiping UP (dy < 0) moves to the next collection (+1);
 * swiping DOWN (dy > 0) moves to the previous collection (-1).
 */
export function resolveVerticalSwipeDelta(
  dy: number,
  velocityY = 0,
  distanceThreshold = 46,
  velocityThreshold = 0.35
): -1 | 0 | 1 {
  if (dy <= -distanceThreshold || (dy < -18 && velocityY <= -velocityThreshold)) {
    return 1;
  }
  if (dy >= distanceThreshold || (dy > 18 && velocityY >= velocityThreshold)) {
    return -1;
  }
  return 0;
}

/**
 * Decide how a mousewheel / trackpad event maps to vertical collection swap
 * vs horizontal ring exploration, honoring cooldown debounce for vertical swaps.
 */
export function resolveWheelIntent(
  deltaX: number,
  deltaY: number,
  msSinceLastSwitch: number,
  cooldownMs = 580,
  verticalThreshold = 14
): WheelDecision {
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);

  if (absY >= absX && absY >= verticalThreshold) {
    if (msSinceLastSwitch < cooldownMs) {
      return { action: 'none', direction: 0, ringDelta: 0 };
    }
    return {
      action: 'collection',
      direction: deltaY > 0 ? 1 : -1,
      ringDelta: 0
    };
  }

  if (absX > absY && absX >= 2) {
    return {
      action: 'ring',
      direction: 0,
      ringDelta: deltaX
    };
  }

  return { action: 'none', direction: 0, ringDelta: 0 };
}

/**
 * Build a collision-free order key scoped by collection, ring slot, and cut.
 */
export function makeCollectionOrderKey(
  collectionId: string,
  itemIndex: number,
  cutIndex: number
): string {
  return `${collectionId}:${itemIndex}:${cutIndex}`;
}

/**
 * Sum distinct lines, total packs, and total net weight across collections.
 */
export function summarizeMultiCollectionOrder(lines: MultiCollectionOrderLine[]) {
  let totalPacks = 0;
  let totalWeightKg = 0;
  for (const line of lines) {
    totalPacks += line.qty;
    totalWeightKg += line.qty * line.unitWeightKg;
  }
  return {
    distinctLines: lines.length,
    totalPacks,
    totalWeightKg: Math.round(totalWeightKg * 1000) / 1000
  };
}
