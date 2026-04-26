import type { Point, Vector2 } from '../types';

export class WaveModule {
  static computeWavePath(
    source: Point,
    time: number,
    frequency: number,
    amplitude: number,
    wavelength: number,
    length: number,
    direction: 'right' | 'left' = 'right'
  ): Point[] {
    const points: Point[] = [];
    const step = 4;
    const sign = direction === 'right' ? 1 : -1;

    for (let dx = 0; dx <= length; dx += step) {
      const x = source.x + sign * dx;
      const phase = (dx / wavelength - frequency * time) * 2 * Math.PI;
      const y = source.y + amplitude * Math.sin(phase);
      points.push({ x, y });
    }

    return points;
  }

  static velocityToAmplitude(velocity: Vector2, max = 80): number {
    const speed = Math.abs(velocity.y);
    return Math.min(max, speed / 8);
  }

  static computeInterference(waveA: Point[], waveB: Point[], baseY: number): Point[] {
    const len = Math.min(waveA.length, waveB.length);
    const result: Point[] = [];
    for (let i = 0; i < len; i++) {
      const dyA = waveA[i].y - baseY;
      const dyB = waveB[i].y - baseY;
      result.push({ x: waveA[i].x, y: baseY + dyA + dyB });
    }
    return result;
  }

  /** Maps hand vertical oscillation rate to frequency estimate using direction changes. */
  static estimateFrequency(positions: { y: number; t: number }[]): number {
    if (positions.length < 6) return 0;
    let changes = 0;
    let firstT = positions[0].t;
    let lastT = positions[positions.length - 1].t;

    for (let i = 2; i < positions.length; i++) {
      const dy1 = positions[i - 1].y - positions[i - 2].y;
      const dy2 = positions[i].y - positions[i - 1].y;
      if (dy1 * dy2 < 0) changes++;
    }

    const durationSec = (lastT - firstT) / 1000;
    if (durationSec <= 0) return 0;
    return (changes / 2) / durationSec;
  }
}
