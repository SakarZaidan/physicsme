import { PoseLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { POSE_MODEL_URL, MIN_DETECTION_CONFIDENCE } from '../utils/constants';

export class PoseService {
  private landmarker: PoseLandmarker | null = null;
  private isReady = false;

  async initialize(): Promise<void> {
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
    );

    this.landmarker = await PoseLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: POSE_MODEL_URL,
        delegate: 'GPU',
      },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: MIN_DETECTION_CONFIDENCE,
      minPosePresenceConfidence: MIN_DETECTION_CONFIDENCE,
      minTrackingConfidence: MIN_DETECTION_CONFIDENCE,
    });

    this.isReady = true;
  }

  detect(video: HTMLVideoElement, timestamp: number) {
    if (!this.landmarker || !this.isReady) return null;
    return this.landmarker.detectForVideo(video, timestamp);
  }

  dispose() {
    this.landmarker?.close();
    this.landmarker = null;
    this.isReady = false;
  }

  get ready() {
    return this.isReady;
  }
}
