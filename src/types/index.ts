export interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Vector2 {
  x: number;
  y: number;
}

export interface SimulationState {
  isRunning: boolean;
  time: number;
}

export interface ProjectileState extends SimulationState {
  launchAngle: number;
  launchVelocity: number;
  trajectory: Point[];
  currentPosition: Point;
  hasLanded: boolean;
  landingX: number;
}

export interface PendulumState extends SimulationState {
  angle: number;
  amplitude: number;
  frequency: number;
  period: number;
}

export interface WaveState extends SimulationState {
  frequency: number;
  amplitude: number;
  wavelength: number;
  sourceX: number;
  sourceY: number;
}

export type ModuleId = 'projectile' | 'pendulum' | 'wave';
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export interface Challenge {
  id: string;
  module: ModuleId;
  title: string;
  description: string;
  difficulty: Difficulty;
  successCriteria: string;
  hints: string[];
  conceptTaught: string;
}

export interface ChallengeAttempt {
  challengeId: string;
  parameters: Record<string, number>;
  result: Record<string, number>;
  success: boolean;
  timestamp: number;
}
