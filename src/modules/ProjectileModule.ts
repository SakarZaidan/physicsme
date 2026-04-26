import type { Point, ProjectileState } from '../types';
import { GRAVITY, DEFAULT_LAUNCH_VELOCITY, PIXELS_PER_METER, CANVAS_HEIGHT } from '../utils/constants';

export interface ProjectileConfig {
  launchOrigin: Point;
  launchAngle: number;
  launchVelocity?: number;
  groundY?: number;
}

export class ProjectileModule {
  static computeTrajectory(config: ProjectileConfig): Point[] {
    const {
      launchOrigin,
      launchAngle,
      launchVelocity = DEFAULT_LAUNCH_VELOCITY,
      groundY = CANVAS_HEIGHT - 60,
    } = config;

    const points: Point[] = [];
    const dt = 0.02;
    const v0x = launchVelocity * Math.cos(launchAngle);
    const v0y = launchVelocity * Math.sin(launchAngle);

    for (let t = 0; t < 12; t += dt) {
      const xMeters = v0x * t;
      const yMeters = v0y * t - 0.5 * GRAVITY * t * t;

      const x = launchOrigin.x + xMeters * PIXELS_PER_METER;
      const y = launchOrigin.y - yMeters * PIXELS_PER_METER;

      points.push({ x, y });

      if (y >= groundY && t > 0.1) {
        points[points.length - 1].y = groundY;
        break;
      }
      if (x > 10000) break;
    }

    return points;
  }

  /** R = v² · sin(2θ) / g */
  static computeRange(launchAngle: number, launchVelocity = DEFAULT_LAUNCH_VELOCITY): number {
    return (launchVelocity * launchVelocity * Math.sin(2 * launchAngle)) / GRAVITY;
  }

  static computeMaxHeight(launchAngle: number, launchVelocity = DEFAULT_LAUNCH_VELOCITY): number {
    const v0y = launchVelocity * Math.sin(launchAngle);
    return (v0y * v0y) / (2 * GRAVITY);
  }

  static computeFlightTime(launchAngle: number, launchVelocity = DEFAULT_LAUNCH_VELOCITY): number {
    return (2 * launchVelocity * Math.sin(launchAngle)) / GRAVITY;
  }

  static buildState(config: ProjectileConfig): ProjectileState {
    const trajectory = this.computeTrajectory(config);
    const last = trajectory[trajectory.length - 1] ?? config.launchOrigin;
    return {
      isRunning: false,
      time: 0,
      launchAngle: config.launchAngle,
      launchVelocity: config.launchVelocity ?? DEFAULT_LAUNCH_VELOCITY,
      trajectory,
      currentPosition: config.launchOrigin,
      hasLanded: false,
      landingX: (last.x - config.launchOrigin.x) / PIXELS_PER_METER,
    };
  }
}
