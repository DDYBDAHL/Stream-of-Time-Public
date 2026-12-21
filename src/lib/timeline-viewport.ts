import { SPAN } from "./years.ts";

export const MIN_PX = 0.08;
export const MAX_PX = 28;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function minPx(viewWidth: number): number {
  return Math.min(0.55, Math.max(MIN_PX, (viewWidth * 0.92) / SPAN));
}

export function clampOrigin(origin: number, px: number, viewWidth: number): number {
  const min = -48 / px;
  const max = Math.max(min, SPAN - (viewWidth - 32) / px);
  return clamp(origin, min, max);
}

export function viewportCenterIndex(
  originIndex: number,
  pxPerYear: number,
  viewWidth: number,
): number {
  return originIndex + viewWidth / 2 / pxPerYear;
}

export function originPreservingCenter(
  originIndex: number,
  pxPerYear: number,
  prevWidth: number,
  nextWidth: number,
): number {
  const center = viewportCenterIndex(originIndex, pxPerYear, prevWidth);
  return clampOrigin(center - nextWidth / 2 / pxPerYear, pxPerYear, nextWidth);
}

export function computeBandScrollTop({
  bandTop,
  bandHeight,
  headerHeight,
  scrollTop,
  clientHeight,
  scrollHeight,
}: {
  bandTop: number;
  bandHeight: number;
  headerHeight: number;
  scrollTop: number;
  clientHeight: number;
  scrollHeight: number;
}): number | null {
  const maxScrollTop = Math.max(0, scrollHeight - clientHeight);
  if (maxScrollTop <= 0) return null;

  const availableHeight = Math.max(0, clientHeight - headerHeight);
  const bandContentTop = headerHeight + bandTop;
  const bandContentBottom = bandContentTop + bandHeight;
  const visibleTop = scrollTop + headerHeight;
  const visibleBottom = scrollTop + clientHeight;

  let target: number;
  if (bandHeight >= availableHeight || bandContentTop < visibleTop) {
    target = bandTop;
  } else if (bandContentBottom > visibleBottom) {
    target = bandContentBottom - clientHeight;
  } else {
    return null;
  }

  const clamped = clamp(target, 0, maxScrollTop);
  return Math.abs(clamped - scrollTop) > 1 ? clamped : null;
}

export interface VelocitySample {
  x: number;
  y: number;
  time: number;
}

export interface PanVelocity {
  vx: number;
  vy: number;
}

export interface InertiaStepInput {
  originIndex: number;
  scrollTop: number;
  vx: number;
  vy: number;
  dtMs: number;
  pxPerYear: number;
  viewWidth: number;
  maxScrollTop: number;
}

export interface InertiaStepResult {
  originIndex: number;
  scrollTop: number;
  vx: number;
  vy: number;
  done: boolean;
}

export const INERTIA_WINDOW_MS = 100;
export const INERTIA_STALE_MS = 80;
export const INERTIA_MIN_VELOCITY = 0.08;
export const INERTIA_STOP_VELOCITY = 0.025;
export const INERTIA_MAX_VELOCITY = 4.5;
export const INERTIA_TIME_CONSTANT_MS = 325;
export const INERTIA_MAX_DT_MS = 64;

export function appendVelocitySample(
  samples: readonly VelocitySample[],
  sample: VelocitySample,
  maxAgeMs = INERTIA_WINDOW_MS,
): VelocitySample[] {
  const cutoff = sample.time - maxAgeMs;
  const recent = samples.filter((item) => item.time >= cutoff && item.time <= sample.time);
  if (recent.length === 0 && samples.length > 0) {
    const last = samples[samples.length - 1]!;
    if (last.time <= sample.time) {
      recent.push(last);
    }
  }
  recent.push(sample);
  return recent.length > 12 ? recent.slice(recent.length - 12) : recent;
}

export function computeReleaseVelocity(
  samples: readonly VelocitySample[],
  releaseTime: number,
): PanVelocity {
  if (samples.length < 2) return { vx: 0, vy: 0 };
  const last = samples[samples.length - 1]!;
  if (releaseTime - last.time > INERTIA_STALE_MS) {
    return { vx: 0, vy: 0 };
  }

  let first = last;
  for (let i = samples.length - 2; i >= 0; i--) {
    const candidate = samples[i]!;
    if (last.time - candidate.time <= INERTIA_WINDOW_MS) {
      first = candidate;
    } else {
      break;
    }
  }

  const dt = last.time - first.time;
  if (dt < 4) return { vx: 0, vy: 0 };

  const rawVx = (last.x - first.x) / dt;
  const rawVy = (last.y - first.y) / dt;
  const speed = Math.hypot(rawVx, rawVy);
  if (!Number.isFinite(speed) || speed < INERTIA_MIN_VELOCITY) {
    return { vx: 0, vy: 0 };
  }
  if (speed > INERTIA_MAX_VELOCITY) {
    const scale = INERTIA_MAX_VELOCITY / speed;
    return { vx: rawVx * scale, vy: rawVy * scale };
  }
  return { vx: rawVx, vy: rawVy };
}

export function stepInertia(input: InertiaStepInput): InertiaStepResult {
  const dt = clamp(input.dtMs, 0, INERTIA_MAX_DT_MS);
  const decay = Math.exp(-dt / INERTIA_TIME_CONSTANT_MS);
  const factor = INERTIA_TIME_CONSTANT_MS * (1 - decay);
  const dx = input.vx * factor;
  const dy = input.vy * factor;

  let nextVx = input.vx * decay;
  let nextVy = input.vy * decay;

  const safePx = Math.max(0.01, input.pxPerYear);
  const rawOrigin = input.originIndex - dx / safePx;
  const originIndex = clampOrigin(rawOrigin, safePx, input.viewWidth);
  if (originIndex !== rawOrigin) {
    nextVx = 0;
  }

  const safeMaxScroll = Math.max(0, input.maxScrollTop);
  const rawScrollTop = input.scrollTop - dy;
  const scrollTop = clamp(rawScrollTop, 0, safeMaxScroll);
  if (scrollTop !== rawScrollTop) {
    nextVy = 0;
  }

  const done = Math.hypot(nextVx, nextVy) < INERTIA_STOP_VELOCITY;
  if (done) {
    return { originIndex, scrollTop, vx: 0, vy: 0, done: true };
  }
  return { originIndex, scrollTop, vx: nextVx, vy: nextVy, done: false };
}
