export const LANDMARK = {
  NOSE: 0,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
} as const;

export const GRAVITY = 9.81;
export const DEFAULT_LAUNCH_VELOCITY = 12;
export const PIXELS_PER_METER = 40;

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const TRAIL_MAX_LENGTH = 60;
export const SMOOTHING_FACTOR = 0.3;

export const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export const MIN_VISIBILITY = 0.5;
export const MIN_DETECTION_CONFIDENCE = 0.5;

export const PENDULUM_WINDOW_SIZE = 90;
export const WAVE_WINDOW_SIZE = 60;
