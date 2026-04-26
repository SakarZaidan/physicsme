import type { Landmark, Point, Vector2 } from '../types';
import { LANDMARK, MIN_VISIBILITY, SMOOTHING_FACTOR } from '../utils/constants';
import { angleFromHorizontal, landmarkToCanvas, smoothPoint } from '../utils/math';

export interface ProcessedPose {
  shoulder: Point | null;
  elbow: Point | null;
  wrist: Point | null;
  armAngle: number;
  wristVelocity: Vector2;
  isVisible: boolean;
}

export class LandmarkProcessor {
  private prevWrist: Point | null = null;
  private prevTimestamp = 0;
  private prevShoulder: Point | null = null;
  private prevElbow: Point | null = null;
  private prevWristSmoothed: Point | null = null;

  private side: 'left' | 'right';
  constructor(side: 'left' | 'right' = 'right') { this.side = side; }

  process(
    landmarks: Landmark[],
    canvasWidth: number,
    canvasHeight: number,
    timestamp: number
  ): ProcessedPose {
    const shoulderIdx = this.side === 'right' ? LANDMARK.RIGHT_SHOULDER : LANDMARK.LEFT_SHOULDER;
    const elbowIdx   = this.side === 'right' ? LANDMARK.RIGHT_ELBOW    : LANDMARK.LEFT_ELBOW;
    const wristIdx   = this.side === 'right' ? LANDMARK.RIGHT_WRIST    : LANDMARK.LEFT_WRIST;

    const sLm = landmarks[shoulderIdx];
    const eLm = landmarks[elbowIdx];
    const wLm = landmarks[wristIdx];

    const isVisible =
      (sLm?.visibility ?? 0) > MIN_VISIBILITY &&
      (wLm?.visibility ?? 0) > MIN_VISIBILITY;

    if (!isVisible) {
      return { shoulder: null, elbow: null, wrist: null, armAngle: 0, wristVelocity: { x: 0, y: 0 }, isVisible: false };
    }

    const shoulderRaw = landmarkToCanvas(sLm, canvasWidth, canvasHeight);
    const elbowRaw    = landmarkToCanvas(eLm, canvasWidth, canvasHeight);
    const wristRaw    = landmarkToCanvas(wLm, canvasWidth, canvasHeight);

    const shoulder = smoothPoint(this.prevShoulder, shoulderRaw, SMOOTHING_FACTOR);
    const elbow    = smoothPoint(this.prevElbow,    elbowRaw,    SMOOTHING_FACTOR);
    const wrist    = smoothPoint(this.prevWristSmoothed, wristRaw, SMOOTHING_FACTOR);

    this.prevShoulder        = shoulder;
    this.prevElbow           = elbow;
    this.prevWristSmoothed   = wrist;

    const armAngle = angleFromHorizontal(shoulder, wrist);

    let wristVelocity: Vector2 = { x: 0, y: 0 };
    if (this.prevWrist && this.prevTimestamp > 0) {
      const dt = (timestamp - this.prevTimestamp) / 1000;
      if (dt > 0) {
        wristVelocity = {
          x: (wrist.x - this.prevWrist.x) / dt,
          y: (wrist.y - this.prevWrist.y) / dt,
        };
      }
    }
    this.prevWrist     = wrist;
    this.prevTimestamp = timestamp;

    return { shoulder, elbow, wrist, armAngle, wristVelocity, isVisible: true };
  }

  reset() {
    this.prevWrist           = null;
    this.prevTimestamp       = 0;
    this.prevShoulder        = null;
    this.prevElbow           = null;
    this.prevWristSmoothed   = null;
  }
}
