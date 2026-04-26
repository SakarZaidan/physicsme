import type { Point } from '../types';

export interface PendulumSample {
  angle: number;
  timestamp: number;
}

export class PendulumModule {
  /** Zero-crossing frequency detection over a sliding window of angle samples. */
  static estimateFrequency(samples: PendulumSample[]): number {
    if (samples.length < 10) return 0;

    const mean = samples.reduce((s, x) => s + x.angle, 0) / samples.length;
    const crossings: number[] = [];

    for (let i = 1; i < samples.length; i++) {
      const prev = samples[i - 1].angle - mean;
      const curr = samples[i].angle - mean;
      if (prev * curr < 0) crossings.push(samples[i].timestamp);
    }

    if (crossings.length < 2) return 0;

    // Two zero crossings = one half-period
    const totalDuration = (crossings[crossings.length - 1] - crossings[0]) / 1000;
    const halfPeriods = crossings.length - 1;
    const period = (2 * totalDuration) / halfPeriods;
    return period > 0 ? 1 / period : 0;
  }

  static estimateAmplitude(samples: PendulumSample[]): number {
    if (samples.length === 0) return 0;
    const mean = samples.reduce((s, x) => s + x.angle, 0) / samples.length;
    return samples.reduce((max, s) => Math.max(max, Math.abs(s.angle - mean)), 0);
  }

  static bobPosition(pivot: Point, length: number, angle: number): Point {
    return {
      x: pivot.x + length * Math.sin(angle),
      y: pivot.y + length * Math.cos(angle),
    };
  }

  /** T = 2π√(L/g) */
  static theoreticalPeriod(lengthMeters: number): number {
    return 2 * Math.PI * Math.sqrt(lengthMeters / 9.81);
  }
}
