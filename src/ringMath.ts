export const RING = {
  CX: 718,
  CY: 418,
  R: 411,
  DROP: 110,
  S0: 0.97,
  TILT: 9,
  N: 6,
  STEP: (Math.PI * 2) / 6,
  SLOT_SECONDS: 4.2,
  OMEGA: (Math.PI * 2) / 6 / 4.2,
  DETAIL_MS: 560,
  FLING_MAX: 0.12,
  FLING_DECAY: 0.92,
  FLING_STOP: 0.0005,
  AUTO_RECOVERY_RATE: 0.8,
  DRAG_THRESHOLD_PX: 6,
} as const;

export interface RingPose {
  x: number;
  y: number;
  scale: number;
  rot: number;
  zIndex: number;
  cos: number;
  sin: number;
  k: number;
}

export interface DetailTarget {
  x: number;
  y: number;
  scale: number;
  isPortraitPhone: boolean;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeInOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

export function computeRingPose(base: number, index: number): RingPose {
  const theta = base + index * RING.STEP;
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const k = (1 + c) / 2;
  return {
    x: RING.CX + RING.R * s,
    y: RING.CY + (1 - k) * RING.DROP,
    scale: RING.S0 * (0.72 + 0.28 * k),
    rot: RING.TILT * s,
    zIndex: Math.round(k * 100) + 1,
    cos: c,
    sin: s,
    k,
  };
}

export function findFrontIndex(base: number, count: number = RING.N): number {
  let bestIdx = 0;
  let bestCos = -Infinity;
  for (let i = 0; i < count; i++) {
    const c = Math.cos(base + i * RING.STEP);
    if (c > bestCos) {
      bestCos = c;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function getDetailTarget(viewportWidth: number, viewportHeight: number): DetailTarget {
  const isPortraitPhone = viewportWidth <= 820 && viewportHeight >= 521;
  return isPortraitPhone
    ? { x: 716, y: 300, scale: 0.86, isPortraitPhone: true }
    : { x: 470, y: 425, scale: 1.12, isPortraitPhone: false };
}

export function computeCloseButtonPos(target: DetailTarget): { x: number; y: number } {
  return {
    x: target.x + 205 * target.scale,
    y: target.y - 200 * target.scale,
  };
}

export function computeDetailPose(
  ringPose: RingPose,
  chosenRingX: number,
  isChosen: boolean,
  index: number,
  d: number,
  target: DetailTarget,
  bounceScale: number = 1
): { x: number; y: number; scale: number; rot: number; opacity: number; zIndex: number } {
  if (isChosen) {
    return {
      x: lerp(ringPose.x, target.x, d),
      y: lerp(ringPose.y, target.y, d),
      scale: lerp(ringPose.scale, target.scale, d) * bounceScale,
      rot: lerp(ringPose.rot, 0, d),
      opacity: 1,
      zIndex: d > 0 ? 300 : ringPose.zIndex,
    };
  }

  let dir = 1;
  if (ringPose.x < chosenRingX - 0.5) {
    dir = -1;
  } else if (ringPose.x > chosenRingX + 0.5) {
    dir = 1;
  } else {
    dir = index % 2 === 0 ? -1 : 1;
  }

  return {
    x: ringPose.x + dir * 240 * d,
    y: ringPose.y,
    scale: ringPose.scale * (1 - 0.45 * d),
    rot: ringPose.rot,
    opacity: Math.max(0, 1 - 1.4 * d),
    zIndex: ringPose.zIndex,
  };
}

export function computeEntranceOffset(entered: number, cosTheta: number): {
  dy: number;
  scaleMul: number;
  opacity: number;
} {
  const raw = clamp((entered * 1600 - (1 - cosTheta) * 260) / 1000, 0, 1);
  const eased = easeOutCubic(raw);
  return {
    dy: 36 * (1 - eased),
    scaleMul: 0.95 + 0.05 * eased,
    opacity: eased,
  };
}

export function computeShadowTransform(target: DetailTarget, d: number): {
  tx: number;
  ty: number;
  scaleX: number;
} {
  return {
    tx: (target.x - RING.CX) * 0.82 * d,
    ty: (target.y - RING.CY) * d + (target.isPortraitPhone ? -60 * d : 0),
    scaleX: 1 - 0.45 * d,
  };
}

export interface FlySample {
  dx: number;
  dy: number;
  scale: number;
  rot: number;
  opacity: number;
}

export function sampleFlyArc(
  startRect: { left: number; top: number; width: number; height: number },
  bagRect: { left: number; top: number; width: number; height: number },
  steps: number = 25
): FlySample[] {
  const startX = startRect.left;
  const startY = startRect.top;
  const endX = bagRect.left + bagRect.width / 2 - startRect.width / 2;
  const endY = bagRect.top + bagRect.height / 2 - startRect.height / 2;
  const ctrlX = startX + 0.62 * (endX - startX);
  const ctrlY = Math.max(0, Math.min(startY, endY) - 0.12 * startRect.height);
  const endScale = Math.max(0.04, (bagRect.width * 0.9) / startRect.width);

  const out: FlySample[] = [];
  for (let i = 0; i < steps; i++) {
    const t = steps === 1 ? 1 : i / (steps - 1);
    const inv = 1 - t;
    const bx = inv * inv * startX + 2 * inv * t * ctrlX + t * t * endX;
    const by = inv * inv * startY + 2 * inv * t * ctrlY + t * t * endY;

    let scale: number;
    if (t <= 0.12) {
      scale = 1 + 0.06 * Math.sin((t / 0.12) * (Math.PI / 2));
    } else {
      const u = (t - 0.12) / 0.88;
      scale = 1.06 + (endScale - 1.06) * Math.pow(u, 0.55);
    }

    const rot = -14 * Math.sin(Math.PI * t);
    const opacity = t <= 0.9 ? 1 : 1 - 0.6 * ((t - 0.9) / 0.1);

    out.push({
      dx: bx - startX,
      dy: by - startY,
      scale,
      rot,
      opacity,
    });
  }
  return out;
}
