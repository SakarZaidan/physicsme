import type { Landmark, Point } from '../types';

export const radToDeg = (rad: number): number => (rad * 180) / Math.PI;
export const degToRad = (deg: number): number => (deg * Math.PI) / 180;

export const clamp = (v: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, v));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function angleBetween(a: Point, b: Point, c: Point): number {
  const ab = { x: a.x - b.x, y: a.y - b.y };
  const cb = { x: c.x - b.x, y: c.y - b.y };
  const dot = ab.x * cb.x + ab.y * cb.y;
  const magAB = Math.hypot(ab.x, ab.y);
  const magCB = Math.hypot(cb.x, cb.y);
  if (magAB === 0 || magCB === 0) return 0;
  return Math.acos(clamp(dot / (magAB * magCB), -1, 1));
}

/**
 * Angle from horizontal, 0 = right, π/2 = up.
 * Canvas Y is inverted so we negate dy.
 */
export function angleFromHorizontal(from: Point, to: Point): number {
  const dx = to.x - from.x;
  const dy = -(to.y - from.y);
  return Math.atan2(dy, dx);
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Normalized MediaPipe landmark → canvas pixel space.
 * Mirrors X to match selfie-view webcam feed.
 */
export function landmarkToCanvas(
  lm: Landmark,
  canvasWidth: number,
  canvasHeight: number,
  mirror = true
): Point {
  return {
    x: (mirror ? 1 - lm.x : lm.x) * canvasWidth,
    y: lm.y * canvasHeight,
  };
}

export function smoothPoint(prev: Point | null, curr: Point, alpha: number): Point {
  if (!prev) return curr;
  return {
    x: lerp(prev.x, curr.x, alpha),
    y: lerp(prev.y, curr.y, alpha),
  };
}
