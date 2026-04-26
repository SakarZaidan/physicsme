# PhysicsMe — Implementation Plan for Claude Code

> This document is a complete, sequential build plan. Execute phases in order. Each phase has explicit deliverables, file paths, and validation checkpoints. Do not skip ahead — later phases depend on architectural decisions made in earlier ones.

---

## Meta-Instructions for Claude Code

**Read this entire plan before writing any code.** Understand the architecture holistically.

**Do not over-engineer.** This is a 7-day hackathon project. Prefer simple, working code over abstract patterns. No design patterns library. No state management library beyond React's built-in `useState`/`useReducer`/`useContext`. No testing framework setup unless specifically requested.

**Validate after each phase.** At the end of each phase there is a "Validation Checkpoint" section. Run those checks before proceeding. If something fails, fix it before moving on — bugs compound.

**Commit after each phase.** Use conventional commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`.

**Ask for clarification only when blocked.** If you encounter genuinely ambiguous architectural decisions, ask. For everything else, make a reasonable choice and document it in the code with a `// DECISION:` comment.

---

## Project Overview

**Goal:** Build a browser-based educational app where users control physics simulations with their body via webcam-driven pose estimation.

**Core technical constraint:** Everything CV-related must run client-side at 25+ FPS. No server-side ML.

**Three modules:** Projectile Motion, Pendulum, Waves.

**Tech stack:** Vite + React 18 + TypeScript + Tailwind CSS + MediaPipe Tasks Vision + HTML Canvas + Gemini API (optional tutor only).

---

## Prerequisites Checklist

Before Phase 1, verify these are available:
- [ ] Node.js 18+ installed (`node --version`)
- [ ] npm or pnpm installed
- [ ] A working webcam
- [ ] Git initialized in working directory
- [ ] Modern browser (Chrome/Edge/Firefox latest) for testing

---

## Phase 0 — Project Initialization (~30 min)

### 0.1 Scaffold Vite + React + TypeScript

```bash
npm create vite@latest physicsme -- --template react-ts
cd physicsme
npm install
```

### 0.2 Install Dependencies

```bash
# Core CV + AI
npm install @mediapipe/tasks-vision

# Styling
npm install -D tailwindcss@latest postcss autoprefixer
npx tailwindcss init -p

# Optional but recommended utilities
npm install clsx
```

**Note:** Do not install OpenCV, TensorFlow.js, or any other ML library. MediaPipe Tasks Vision is the only CV dependency.

### 0.3 Configure Tailwind

Edit `tailwind.config.js`:

```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        // Distinctive font choices — see Phase 6 for rationale
        display: ['"Space Grotesk"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
        body: ['"Inter"', 'sans-serif'],
      },
      colors: {
        // Defined explicitly in Phase 6
      },
    },
  },
  plugins: [],
};
```

Replace `src/index.css` with:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Inter:wght@300;400;500;600&display=swap');

html, body, #root {
  height: 100%;
  margin: 0;
  background: #0a0a0f;
  color: #f5f5f7;
  font-family: 'Inter', sans-serif;
  overflow: hidden;
}
```

### 0.4 Create Directory Structure

Create these directories under `src/`:

```
src/
├── components/
├── modules/
├── engine/
├── services/
├── challenges/
├── utils/
├── types/
└── assets/
```

### 0.5 Environment Variables

Create `.env.example`:

```
VITE_GEMINI_API_KEY=your_gemini_api_key_here
```

Create `.env` (and add to `.gitignore`):

```
VITE_GEMINI_API_KEY=
```

Update `.gitignore` to ensure `.env` and `node_modules/` are excluded.

### Validation Checkpoint 0
- [ ] `npm run dev` starts the server without errors
- [ ] Default Vite + React page loads at `http://localhost:5173`
- [ ] Tailwind classes work (test by adding `className="text-red-500"` to App)
- [ ] No console errors

**Commit:** `chore: scaffold vite react ts project with tailwind`

---

## Phase 1 — Type Definitions & Constants (~20 min)

Define all shared types upfront to avoid refactoring later.

### 1.1 Create `src/types/index.ts`

```typescript
// Pose landmark from MediaPipe (normalized 0-1)
export interface Landmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

// 2D point in canvas pixel space
export interface Point {
  x: number;
  y: number;
}

// 2D vector
export interface Vector2 {
  x: number;
  y: number;
}

// Physics simulation state
export interface SimulationState {
  isRunning: boolean;
  time: number;
  // Module-specific data goes in subtypes
}

export interface ProjectileState extends SimulationState {
  launchAngle: number;        // radians
  launchVelocity: number;     // m/s
  trajectory: Point[];        // computed parabolic path
  currentPosition: Point;
  hasLanded: boolean;
  landingX: number;           // meters
}

export interface PendulumState extends SimulationState {
  angle: number;              // current angle, radians
  amplitude: number;          // radians
  frequency: number;          // Hz
  period: number;             // seconds
}

export interface WaveState extends SimulationState {
  frequency: number;          // Hz
  amplitude: number;          // pixels
  wavelength: number;         // pixels
  sourceX: number;
  sourceY: number;
}

// Challenge system
export type ModuleId = 'projectile' | 'pendulum' | 'wave';
export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export interface Challenge {
  id: string;
  module: ModuleId;
  title: string;
  description: string;
  difficulty: Difficulty;
  successCriteria: string;     // human-readable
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
```

### 1.2 Create `src/utils/constants.ts`

```typescript
// MediaPipe landmark indices (only the ones we use)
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

// Physics constants
export const GRAVITY = 9.81;                    // m/s²
export const DEFAULT_LAUNCH_VELOCITY = 12;      // m/s
export const PIXELS_PER_METER = 40;             // canvas scale

// Canvas / rendering
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const TRAIL_MAX_LENGTH = 60;             // particle history
export const SMOOTHING_FACTOR = 0.3;            // landmark exponential smoothing

// MediaPipe model
export const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

// Detection thresholds
export const MIN_VISIBILITY = 0.5;              // ignore landmarks below this
export const MIN_DETECTION_CONFIDENCE = 0.5;
```

### 1.3 Create `src/utils/math.ts`

```typescript
import type { Landmark, Point, Vector2 } from '../types';

export const radToDeg = (rad: number): number => (rad * 180) / Math.PI;
export const degToRad = (deg: number): number => (deg * Math.PI) / 180;

export const clamp = (v: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, v));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Calculates the angle at vertex B formed by points A-B-C.
 * Returns radians in range [0, π].
 */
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
 * Angle from horizontal of the vector from `from` to `to`.
 * Returns radians, with 0 = right, π/2 = up.
 * NOTE: Canvas Y is inverted, so we negate dy.
 */
export function angleFromHorizontal(from: Point, to: Point): number {
  const dx = to.x - from.x;
  const dy = -(to.y - from.y); // invert Y for natural angle
  return Math.atan2(dy, dx);
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Normalized MediaPipe landmark (0-1) → canvas pixel space.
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

/** Exponential smoothing: new = α·current + (1-α)·previous */
export function smoothPoint(prev: Point | null, curr: Point, alpha: number): Point {
  if (!prev) return curr;
  return {
    x: lerp(prev.x, curr.x, alpha),
    y: lerp(prev.y, curr.y, alpha),
  };
}
```

### Validation Checkpoint 1
- [ ] All files compile without TypeScript errors (`npm run build` succeeds)
- [ ] No unused imports
- [ ] Run `npx tsc --noEmit` to confirm

**Commit:** `feat: add type definitions, constants, and math utilities`

---

## Phase 2 — Camera + MediaPipe Integration (~2 hours)

This is the foundational layer. Get this working perfectly before anything else.

### 2.1 Create `src/services/PoseService.ts`

```typescript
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
        delegate: 'GPU', // Falls back to CPU if GPU unavailable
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
```

### 2.2 Create `src/components/Camera.tsx`

```typescript
import { useEffect, useRef, useState } from 'react';
import type { PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import { PoseService } from '../services/PoseService';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../utils/constants';

interface CameraProps {
  onPoseDetected: (result: PoseLandmarkerResult, timestamp: number) => void;
  onReady?: () => void;
}

export function Camera({ onPoseDetected, onReady }: CameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const poseServiceRef = useRef<PoseService | null>(null);
  const animationFrameRef = useRef<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function setup() {
      try {
        // 1. Get webcam stream
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: CANVAS_WIDTH },
            height: { ideal: CANVAS_HEIGHT },
            facingMode: 'user',
          },
        });

        if (!mounted || !videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        // 2. Initialize MediaPipe
        const service = new PoseService();
        await service.initialize();
        poseServiceRef.current = service;

        if (!mounted) return;
        setLoading(false);
        onReady?.();

        // 3. Start detection loop
        let lastTimestamp = -1;
        const detectLoop = () => {
          if (!mounted || !videoRef.current || !poseServiceRef.current) return;

          const ts = performance.now();
          // Avoid sending the same frame twice
          if (ts !== lastTimestamp && videoRef.current.readyState >= 2) {
            const result = poseServiceRef.current.detect(videoRef.current, ts);
            if (result) onPoseDetected(result, ts);
            lastTimestamp = ts;
          }
          animationFrameRef.current = requestAnimationFrame(detectLoop);
        };
        detectLoop();
      } catch (err) {
        console.error('Camera setup failed:', err);
        if (mounted) {
          setError(
            err instanceof Error ? err.message : 'Failed to access camera'
          );
          setLoading(false);
        }
      }
    }

    setup();

    return () => {
      mounted = false;
      cancelAnimationFrame(animationFrameRef.current);
      poseServiceRef.current?.dispose();
      const stream = videoRef.current?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onPoseDetected, onReady]);

  if (error) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-black/80 text-white">
        <div className="max-w-md text-center p-6">
          <h2 className="text-xl font-display mb-2">Camera Error</h2>
          <p className="text-sm opacity-70">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <video
        ref={videoRef}
        className="absolute inset-0 w-full h-full object-cover"
        style={{ transform: 'scaleX(-1)' }} // Mirror for selfie view
        playsInline
        muted
      />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80">
          <div className="text-center">
            <div className="animate-pulse text-lg font-display">
              Loading pose detection...
            </div>
          </div>
        </div>
      )}
    </>
  );
}
```

### 2.3 Test in App

Replace `src/App.tsx`:

```typescript
import { useCallback } from 'react';
import type { PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import { Camera } from './components/Camera';

export default function App() {
  const handlePose = useCallback((result: PoseLandmarkerResult) => {
    if (result.landmarks.length > 0) {
      console.log('Detected', result.landmarks[0].length, 'landmarks');
    }
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black">
      <Camera onPoseDetected={handlePose} />
    </div>
  );
}
```

### Validation Checkpoint 2
- [ ] Webcam feed appears (mirrored)
- [ ] Browser asks for camera permission
- [ ] Console logs "Detected 33 landmarks" continuously when you're in frame
- [ ] FPS feels smooth (open DevTools Performance tab — target 25+ FPS)
- [ ] No memory leaks (let it run 2 min, check Memory tab)

**Common pitfalls:**
- If GPU delegate fails, MediaPipe falls back to CPU automatically. If that fails too, check browser WebGL support.
- If video is black, check that `playsInline` and `muted` are set (required for autoplay).
- If timestamps are non-monotonic, MediaPipe will throw. The `lastTimestamp` check prevents this.

**Commit:** `feat: integrate mediapipe pose detection with webcam feed`

---

## Phase 3 — Landmark Processor & Canvas Overlay (~2 hours)

Now extract physics-relevant features from raw landmarks and draw them.

### 3.1 Create `src/engine/LandmarkProcessor.ts`

```typescript
import type { Landmark, Point, Vector2 } from '../types';
import { LANDMARK, MIN_VISIBILITY, SMOOTHING_FACTOR } from '../utils/constants';
import {
  angleFromHorizontal,
  landmarkToCanvas,
  smoothPoint,
  distance,
} from '../utils/math';

export interface ProcessedPose {
  // Key joints in canvas space
  shoulder: Point | null;
  elbow: Point | null;
  wrist: Point | null;
  // Derived features
  armAngle: number;          // radians from horizontal (shoulder→wrist)
  wristVelocity: Vector2;    // pixels/sec
  isVisible: boolean;
}

export class LandmarkProcessor {
  private prevWrist: Point | null = null;
  private prevTimestamp = 0;
  private prevShoulder: Point | null = null;
  private prevElbow: Point | null = null;
  private prevWristSmoothed: Point | null = null;

  /**
   * Which arm to track. Default 'right' tracks user's right arm
   * (which appears on left side of mirrored video).
   */
  constructor(private side: 'left' | 'right' = 'right') {}

  process(
    landmarks: Landmark[],
    canvasWidth: number,
    canvasHeight: number,
    timestamp: number
  ): ProcessedPose {
    const shoulderIdx =
      this.side === 'right' ? LANDMARK.RIGHT_SHOULDER : LANDMARK.LEFT_SHOULDER;
    const elbowIdx =
      this.side === 'right' ? LANDMARK.RIGHT_ELBOW : LANDMARK.LEFT_ELBOW;
    const wristIdx =
      this.side === 'right' ? LANDMARK.RIGHT_WRIST : LANDMARK.LEFT_WRIST;

    const sLm = landmarks[shoulderIdx];
    const eLm = landmarks[elbowIdx];
    const wLm = landmarks[wristIdx];

    const isVisible =
      (sLm?.visibility ?? 0) > MIN_VISIBILITY &&
      (wLm?.visibility ?? 0) > MIN_VISIBILITY;

    if (!isVisible) {
      return {
        shoulder: null,
        elbow: null,
        wrist: null,
        armAngle: 0,
        wristVelocity: { x: 0, y: 0 },
        isVisible: false,
      };
    }

    // Convert to canvas space (mirroring is handled in landmarkToCanvas)
    const shoulderRaw = landmarkToCanvas(sLm, canvasWidth, canvasHeight);
    const elbowRaw = landmarkToCanvas(eLm, canvasWidth, canvasHeight);
    const wristRaw = landmarkToCanvas(wLm, canvasWidth, canvasHeight);

    // Smooth to reduce jitter
    const shoulder = smoothPoint(this.prevShoulder, shoulderRaw, SMOOTHING_FACTOR);
    const elbow = smoothPoint(this.prevElbow, elbowRaw, SMOOTHING_FACTOR);
    const wrist = smoothPoint(this.prevWristSmoothed, wristRaw, SMOOTHING_FACTOR);

    this.prevShoulder = shoulder;
    this.prevElbow = elbow;
    this.prevWristSmoothed = wrist;

    // Arm angle: shoulder → wrist, from horizontal
    const armAngle = angleFromHorizontal(shoulder, wrist);

    // Wrist velocity (pixels per second)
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
    this.prevWrist = wrist;
    this.prevTimestamp = timestamp;

    return {
      shoulder,
      elbow,
      wrist,
      armAngle,
      wristVelocity,
      isVisible: true,
    };
  }

  reset() {
    this.prevWrist = null;
    this.prevTimestamp = 0;
    this.prevShoulder = null;
    this.prevElbow = null;
    this.prevWristSmoothed = null;
  }
}
```

### 3.2 Create `src/engine/Renderer.ts`

```typescript
import type { Point } from '../types';

export class Renderer {
  constructor(private ctx: CanvasRenderingContext2D) {}

  clear() {
    this.ctx.clearRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height);
  }

  drawCircle(p: Point, radius: number, color: string, glow = false) {
    if (glow) {
      this.ctx.shadowBlur = 20;
      this.ctx.shadowColor = color;
    }
    this.ctx.beginPath();
    this.ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    this.ctx.fillStyle = color;
    this.ctx.fill();
    this.ctx.shadowBlur = 0;
  }

  drawLine(a: Point, b: Point, color: string, width = 2) {
    this.ctx.beginPath();
    this.ctx.moveTo(a.x, a.y);
    this.ctx.lineTo(b.x, b.y);
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.stroke();
  }

  drawPath(points: Point[], color: string, width = 2, dashed = false) {
    if (points.length < 2) return;
    this.ctx.save();
    if (dashed) this.ctx.setLineDash([8, 6]);
    this.ctx.beginPath();
    this.ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      this.ctx.lineTo(points[i].x, points[i].y);
    }
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.stroke();
    this.ctx.restore();
  }

  drawText(text: string, p: Point, options?: {
    color?: string;
    size?: number;
    font?: string;
    align?: CanvasTextAlign;
  }) {
    const {
      color = '#ffffff',
      size = 16,
      font = 'JetBrains Mono',
      align = 'left',
    } = options ?? {};
    this.ctx.fillStyle = color;
    this.ctx.font = `${size}px ${font}`;
    this.ctx.textAlign = align;
    this.ctx.fillText(text, p.x, p.y);
  }

  drawSkeleton(joints: Point[], connections: [number, number][], color: string) {
    for (const [i, j] of connections) {
      if (joints[i] && joints[j]) {
        this.drawLine(joints[i], joints[j], color, 3);
      }
    }
    for (const j of joints) {
      if (j) this.drawCircle(j, 5, color);
    }
  }
}
```

### 3.3 Create `src/components/CanvasOverlay.tsx`

```typescript
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from '../utils/constants';

export interface CanvasOverlayHandle {
  getContext: () => CanvasRenderingContext2D | null;
  getCanvas: () => HTMLCanvasElement | null;
}

export const CanvasOverlay = forwardRef<CanvasOverlayHandle>((_, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useImperativeHandle(ref, () => ({
    getContext: () => canvasRef.current?.getContext('2d') ?? null,
    getCanvas: () => canvasRef.current,
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
});
```

### 3.4 Wire it up in App

Update `src/App.tsx`:

```typescript
import { useCallback, useRef } from 'react';
import type { PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import { Camera } from './components/Camera';
import { CanvasOverlay, CanvasOverlayHandle } from './components/CanvasOverlay';
import { LandmarkProcessor } from './engine/LandmarkProcessor';
import { Renderer } from './engine/Renderer';
import { CANVAS_WIDTH, CANVAS_HEIGHT } from './utils/constants';

export default function App() {
  const canvasRef = useRef<CanvasOverlayHandle>(null);
  const processorRef = useRef(new LandmarkProcessor('right'));

  const handlePose = useCallback(
    (result: PoseLandmarkerResult, timestamp: number) => {
      const ctx = canvasRef.current?.getContext();
      if (!ctx) return;
      const renderer = new Renderer(ctx);
      renderer.clear();

      if (result.landmarks.length === 0) return;

      const pose = processorRef.current.process(
        result.landmarks[0],
        CANVAS_WIDTH,
        CANVAS_HEIGHT,
        timestamp
      );

      if (!pose.isVisible || !pose.shoulder || !pose.elbow || !pose.wrist) return;

      // Draw arm skeleton
      renderer.drawLine(pose.shoulder, pose.elbow, '#ffd166', 4);
      renderer.drawLine(pose.elbow, pose.wrist, '#ffd166', 4);
      renderer.drawCircle(pose.shoulder, 8, '#ffd166', true);
      renderer.drawCircle(pose.elbow, 6, '#ffd166');
      renderer.drawCircle(pose.wrist, 10, '#ef476f', true);

      // Display angle
      const angleDeg = (pose.armAngle * 180) / Math.PI;
      renderer.drawText(
        `${angleDeg.toFixed(1)}°`,
        { x: pose.wrist.x + 20, y: pose.wrist.y },
        { color: '#ffffff', size: 24 }
      );
    },
    []
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black">
      <Camera onPoseDetected={handlePose} />
      <CanvasOverlay ref={canvasRef} />
    </div>
  );
}
```

### Validation Checkpoint 3
- [ ] Skeleton lines appear over your arm
- [ ] Angle in degrees displays next to your wrist and updates smoothly
- [ ] Raise arm to ~45° → reads ~45°. Arm horizontal → reads ~0°. Arm straight up → reads ~90°.
- [ ] No flickering or jitter (smoothing should handle this)
- [ ] When you leave frame, drawings disappear cleanly

**Commit:** `feat: add landmark processor, renderer, and canvas overlay`

---

## Phase 4 — Projectile Motion Module (~3 hours)

This is the flagship demo. Get it perfect.

### 4.1 Create `src/modules/ProjectileModule.ts`

```typescript
import type { Point, ProjectileState } from '../types';
import {
  GRAVITY,
  DEFAULT_LAUNCH_VELOCITY,
  PIXELS_PER_METER,
  CANVAS_HEIGHT,
} from '../utils/constants';

export interface ProjectileConfig {
  launchOrigin: Point;
  launchAngle: number;       // radians
  launchVelocity?: number;   // m/s
  groundY?: number;          // canvas pixels (where projectile lands)
}

export class ProjectileModule {
  /**
   * Computes the full parabolic trajectory in canvas pixel space.
   * Returns array of points from launch to landing.
   */
  static computeTrajectory(config: ProjectileConfig): Point[] {
    const {
      launchOrigin,
      launchAngle,
      launchVelocity = DEFAULT_LAUNCH_VELOCITY,
      groundY = CANVAS_HEIGHT - 50,
    } = config;

    const points: Point[] = [];
    const dt = 0.02; // simulation time step (seconds)
    const v0x = launchVelocity * Math.cos(launchAngle);
    const v0y = launchVelocity * Math.sin(launchAngle);

    for (let t = 0; t < 10; t += dt) {
      const xMeters = v0x * t;
      const yMeters = v0y * t - 0.5 * GRAVITY * t * t;

      // Convert to canvas space.
      // Canvas Y increases downward, physics Y increases upward → invert.
      const x = launchOrigin.x + xMeters * PIXELS_PER_METER;
      const y = launchOrigin.y - yMeters * PIXELS_PER_METER;

      points.push({ x, y });

      // Stop when projectile hits ground
      if (y >= groundY && t > 0.1) {
        points.push({ x, y: groundY });
        break;
      }

      // Stop if projectile leaves canvas
      if (x > 10000) break;
    }

    return points;
  }

  /**
   * Returns the horizontal landing distance in meters.
   */
  static computeRange(launchAngle: number, launchVelocity = DEFAULT_LAUNCH_VELOCITY): number {
    // R = v² · sin(2θ) / g (assumes flat ground, ignores launch height)
    return (launchVelocity * launchVelocity * Math.sin(2 * launchAngle)) / GRAVITY;
  }

  static computeMaxHeight(launchAngle: number, launchVelocity = DEFAULT_LAUNCH_VELOCITY): number {
    const v0y = launchVelocity * Math.sin(launchAngle);
    return (v0y * v0y) / (2 * GRAVITY);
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
```

### 4.2 Create `src/components/ProjectileScene.tsx`

```typescript
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import { Camera } from './Camera';
import { CanvasOverlay, CanvasOverlayHandle } from './CanvasOverlay';
import { LandmarkProcessor } from '../engine/LandmarkProcessor';
import { Renderer } from '../engine/Renderer';
import { ProjectileModule } from '../modules/ProjectileModule';
import { CANVAS_WIDTH, CANVAS_HEIGHT, PIXELS_PER_METER } from '../utils/constants';
import { radToDeg } from '../utils/math';
import type { Point } from '../types';

interface Props {
  targetMeters: number; // distance from launch point
  onLand?: (landingMeters: number, success: boolean) => void;
}

export function ProjectileScene({ targetMeters, onLand }: Props) {
  const canvasRef = useRef<CanvasOverlayHandle>(null);
  const processorRef = useRef(new LandmarkProcessor('right'));
  const animationStateRef = useRef<{
    trajectory: Point[];
    progress: number;       // 0-1 along trajectory
    isAnimating: boolean;
    lastLandingMeters: number;
  }>({
    trajectory: [],
    progress: 0,
    isAnimating: false,
    lastLandingMeters: 0,
  });
  const currentAngleRef = useRef(0);
  const launchOriginRef = useRef<Point>({ x: 200, y: 500 });
  const [stats, setStats] = useState({ angle: 0, range: 0 });

  // Trigger launch on spacebar
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        launchProjectile();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const launchProjectile = () => {
    const origin = launchOriginRef.current;
    const trajectory = ProjectileModule.computeTrajectory({
      launchOrigin: origin,
      launchAngle: currentAngleRef.current,
    });
    animationStateRef.current = {
      trajectory,
      progress: 0,
      isAnimating: true,
      lastLandingMeters: ProjectileModule.computeRange(currentAngleRef.current),
    };
  };

  const handlePose = useCallback(
    (result: PoseLandmarkerResult, timestamp: number) => {
      const ctx = canvasRef.current?.getContext();
      if (!ctx) return;
      const renderer = new Renderer(ctx);
      renderer.clear();

      // Draw ground line
      renderer.drawLine(
        { x: 0, y: CANVAS_HEIGHT - 50 },
        { x: CANVAS_WIDTH, y: CANVAS_HEIGHT - 50 },
        '#444',
        2
      );

      // Draw target marker
      const targetX = launchOriginRef.current.x + targetMeters * PIXELS_PER_METER;
      const targetY = CANVAS_HEIGHT - 50;
      renderer.drawCircle({ x: targetX, y: targetY - 20 }, 18, '#06d6a0', true);
      renderer.drawText(
        `${targetMeters}m`,
        { x: targetX, y: targetY - 50 },
        { color: '#06d6a0', size: 18, align: 'center' }
      );

      // Process pose
      if (result.landmarks.length > 0) {
        const pose = processorRef.current.process(
          result.landmarks[0],
          CANVAS_WIDTH,
          CANVAS_HEIGHT,
          timestamp
        );

        if (pose.isVisible && pose.shoulder && pose.wrist) {
          launchOriginRef.current = pose.wrist;
          currentAngleRef.current = pose.armAngle;

          // Draw arm
          renderer.drawLine(pose.shoulder, pose.elbow!, '#ffd166', 4);
          renderer.drawLine(pose.elbow!, pose.wrist, '#ffd166', 4);
          renderer.drawCircle(pose.wrist, 12, '#ef476f', true);

          // Draw predicted trajectory (dashed)
          if (!animationStateRef.current.isAnimating) {
            const preview = ProjectileModule.computeTrajectory({
              launchOrigin: pose.wrist,
              launchAngle: pose.armAngle,
            });
            renderer.drawPath(preview, 'rgba(255, 209, 102, 0.4)', 2, true);
          }

          const range = ProjectileModule.computeRange(pose.armAngle);
          setStats({ angle: radToDeg(pose.armAngle), range });
        }
      }

      // Animate active projectile
      const anim = animationStateRef.current;
      if (anim.isAnimating && anim.trajectory.length > 0) {
        anim.progress = Math.min(1, anim.progress + 0.02);
        const idx = Math.floor(anim.progress * (anim.trajectory.length - 1));
        const trail = anim.trajectory.slice(0, idx + 1);

        renderer.drawPath(trail, '#ffd166', 3);
        const ball = anim.trajectory[idx];
        renderer.drawCircle(ball, 10, '#ef476f', true);

        if (anim.progress >= 1) {
          anim.isAnimating = false;
          const success =
            Math.abs(anim.lastLandingMeters - targetMeters) < 0.5;
          onLand?.(anim.lastLandingMeters, success);
        }
      }
    },
    [targetMeters, onLand]
  );

  return (
    <>
      <Camera onPoseDetected={handlePose} />
      <CanvasOverlay ref={canvasRef} />
      <StatsHUD angle={stats.angle} range={stats.range} target={targetMeters} />
      <LaunchButton onClick={launchProjectile} />
    </>
  );
}

function StatsHUD({ angle, range, target }: { angle: number; range: number; target: number }) {
  return (
    <div className="absolute top-6 right-6 bg-black/70 backdrop-blur-sm border border-white/10 rounded-lg p-4 font-mono text-sm">
      <div className="text-xs uppercase tracking-widest opacity-50 mb-2">Live Stats</div>
      <div>θ = <span className="text-yellow-400">{angle.toFixed(1)}°</span></div>
      <div>Range = <span className="text-pink-400">{range.toFixed(2)}m</span></div>
      <div>Target = <span className="text-green-400">{target}m</span></div>
      <div className="mt-2 pt-2 border-t border-white/10 text-xs opacity-60">
        x = v₀·cos(θ)·t<br />
        y = v₀·sin(θ)·t − ½gt²
      </div>
    </div>
  );
}

function LaunchButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="absolute bottom-8 left-1/2 -translate-x-1/2 px-8 py-3 bg-pink-500 hover:bg-pink-600 text-white font-display font-semibold rounded-full shadow-lg shadow-pink-500/30 transition pointer-events-auto"
    >
      LAUNCH (or press SPACE)
    </button>
  );
}
```

### 4.3 Update App to use ProjectileScene

```typescript
import { ProjectileScene } from './components/ProjectileScene';

export default function App() {
  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black">
      <ProjectileScene
        targetMeters={10}
        onLand={(m, success) => console.log(`Landed at ${m.toFixed(2)}m, ${success ? '✅' : '❌'}`)}
      />
    </div>
  );
}
```

### Validation Checkpoint 4
- [ ] Predicted trajectory (dashed line) appears from your wrist and updates as you move your arm
- [ ] Pressing SPACE or clicking LAUNCH animates a ball along the trajectory
- [ ] Ball follows a clean parabolic arc
- [ ] At 45° you get the maximum range (verify: angle = 45° gives ~14.7m with v₀=12)
- [ ] At 30° and 60° you get the same range (~12.7m) — complementary angle theorem
- [ ] Stats HUD updates live
- [ ] Target marker is visible on the ground

**Commit:** `feat: implement projectile motion module with live trajectory preview`

---

## Phase 5 — Pendulum & Wave Modules (~3 hours combined)

These follow the same pattern as Projectile but with different physics. Build them faster.

### 5.1 `src/modules/PendulumModule.ts`

```typescript
import type { Point } from '../types';

export interface PendulumSample {
  angle: number;
  timestamp: number;
}

export class PendulumModule {
  /**
   * Detects oscillation frequency from a sliding window of arm angle samples.
   * Uses zero-crossing detection.
   */
  static estimateFrequency(samples: PendulumSample[]): number {
    if (samples.length < 10) return 0;

    // Compute mean angle
    const mean = samples.reduce((s, x) => s + x.angle, 0) / samples.length;

    // Find zero crossings (where signal crosses mean)
    const crossings: number[] = [];
    for (let i = 1; i < samples.length; i++) {
      const prev = samples[i - 1].angle - mean;
      const curr = samples[i].angle - mean;
      if (prev * curr < 0) {
        crossings.push(samples[i].timestamp);
      }
    }

    if (crossings.length < 2) return 0;
    // Two zero crossings = one half-period
    const totalDuration = (crossings[crossings.length - 1] - crossings[0]) / 1000;
    const halfPeriods = crossings.length - 1;
    const period = (2 * totalDuration) / halfPeriods;
    return 1 / period;
  }

  static estimateAmplitude(samples: PendulumSample[]): number {
    if (samples.length === 0) return 0;
    const mean = samples.reduce((s, x) => s + x.angle, 0) / samples.length;
    let max = 0;
    for (const s of samples) {
      max = Math.max(max, Math.abs(s.angle - mean));
    }
    return max;
  }

  /** Compute pendulum bob position relative to pivot. */
  static bobPosition(pivot: Point, length: number, angle: number): Point {
    return {
      x: pivot.x + length * Math.sin(angle),
      y: pivot.y + length * Math.cos(angle),
    };
  }
}
```

### 5.2 `src/modules/WaveModule.ts`

```typescript
import type { Point, Vector2 } from '../types';

export class WaveModule {
  /**
   * Generates a sine wave path propagating from a source point.
   * @param time global time in seconds
   * @param frequency wave frequency in Hz
   * @param amplitude max displacement in pixels
   * @param wavelength pixel distance per cycle
   * @param length total horizontal length to render
   */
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

  /**
   * Maps hand vertical velocity to wave amplitude (0-max).
   */
  static velocityToAmplitude(velocity: Vector2, max = 80): number {
    const speed = Math.abs(velocity.y);
    return Math.min(max, speed / 8);
  }

  /**
   * Maps hand vertical velocity oscillation rate to frequency.
   * Caller should track recent positions and pass average frequency of direction changes.
   */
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
}
```

### 5.3 Component scaffolds

Create `src/components/PendulumScene.tsx` and `src/components/WaveScene.tsx` following the same pattern as `ProjectileScene.tsx`:

1. Use `Camera` and `CanvasOverlay`
2. Use `LandmarkProcessor` to extract pose features
3. Maintain a sliding window of recent samples in a ref
4. Pass to `PendulumModule` / `WaveModule` static methods
5. Render results with `Renderer`
6. Display live stats in HUD

For pendulum: track wrist X position over time, feed to `estimateFrequency` and `estimateAmplitude`. Render a virtual pendulum hanging from the user's shoulder.

For waves: use wrist velocity to drive amplitude. Use direction-change-rate over a 1-second window for frequency. Render the wave propagating to the right of the wrist.

**Implementation note:** Keep the sliding window to ~60 samples (~2 seconds at 30 FPS). Use a `useRef` to a circular buffer.

### Validation Checkpoint 5
- [ ] Pendulum scene: swinging arm produces visible pendulum motion with frequency/amplitude readouts
- [ ] Wave scene: hand motion generates a visible wave that updates frequency and amplitude
- [ ] Both scenes degrade gracefully when user leaves frame

**Commit:** `feat: implement pendulum and wave modules`

---

## Phase 6 — Module Selection UI & Visual Polish (~2 hours)

Now make it look like a real product.

### 6.1 Module Router

Create `src/components/Dashboard.tsx`:

```typescript
import type { ModuleId } from '../types';

interface ModuleCard {
  id: ModuleId;
  title: string;
  subtitle: string;
  description: string;
  accentColor: string;
}

const MODULES: ModuleCard[] = [
  {
    id: 'projectile',
    title: 'Projectile Motion',
    subtitle: 'Module 01',
    description: 'Launch virtual projectiles with your arm. Discover how angle and velocity shape trajectories.',
    accentColor: 'from-pink-500/20 to-orange-500/20',
  },
  {
    id: 'pendulum',
    title: 'Simple Harmonic Motion',
    subtitle: 'Module 02',
    description: 'Swing your arm to drive a pendulum. Feel the relationship between period and amplitude.',
    accentColor: 'from-yellow-400/20 to-pink-500/20',
  },
  {
    id: 'wave',
    title: 'Waves & Interference',
    subtitle: 'Module 03',
    description: 'Generate waves with your hand. Visualize frequency, amplitude, and superposition.',
    accentColor: 'from-cyan-400/20 to-blue-500/20',
  },
];

export function Dashboard({ onSelect }: { onSelect: (id: ModuleId) => void }) {
  return (
    <div className="absolute inset-0 bg-[#0a0a0f] flex flex-col items-center justify-center p-8">
      <div className="max-w-5xl w-full">
        <header className="mb-12">
          <p className="text-xs uppercase tracking-[0.3em] opacity-50 mb-2 font-mono">
            PhysicsMe // v0.1
          </p>
          <h1 className="text-6xl md:text-7xl font-display font-bold leading-[0.9] mb-4">
            Your body <em className="not-italic text-pink-400">is</em><br />the experiment.
          </h1>
          <p className="text-lg opacity-60 max-w-xl">
            Three physics modules. One webcam. Zero abstractions between you and the equations.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {MODULES.map((m) => (
            <button
              key={m.id}
              onClick={() => onSelect(m.id)}
              className={`group relative text-left p-6 rounded-xl border border-white/10 bg-gradient-to-br ${m.accentColor} hover:border-white/30 transition overflow-hidden`}
            >
              <p className="text-xs font-mono opacity-50 mb-2">{m.subtitle}</p>
              <h2 className="text-2xl font-display font-semibold mb-3">{m.title}</h2>
              <p className="text-sm opacity-70 leading-relaxed">{m.description}</p>
              <div className="mt-6 text-sm font-mono opacity-50 group-hover:opacity-100 transition">
                Begin →
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
```

### 6.2 Update App to handle routing

```typescript
import { useState } from 'react';
import { Dashboard } from './components/Dashboard';
import { ProjectileScene } from './components/ProjectileScene';
import { PendulumScene } from './components/PendulumScene';
import { WaveScene } from './components/WaveScene';
import type { ModuleId } from './types';

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId | null>(null);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black">
      {!activeModule && <Dashboard onSelect={setActiveModule} />}
      {activeModule === 'projectile' && (
        <ProjectileScene targetMeters={10} onLand={() => {}} />
      )}
      {activeModule === 'pendulum' && <PendulumScene />}
      {activeModule === 'wave' && <WaveScene />}

      {activeModule && (
        <button
          onClick={() => setActiveModule(null)}
          className="absolute top-6 left-6 text-sm font-mono opacity-50 hover:opacity-100 z-50"
        >
          ← back
        </button>
      )}
    </div>
  );
}
```

### Validation Checkpoint 6
- [ ] Dashboard renders cleanly with all three module cards
- [ ] Selecting a module loads it; back button returns to dashboard
- [ ] Camera properly cleans up between module switches (no zombie streams)
- [ ] Visual style is cohesive across all screens

**Commit:** `feat: add dashboard and module routing with polished aesthetic`

---

## Phase 7 — Challenge System (~2 hours)

### 7.1 Define Challenges

Create `src/challenges/projectileChallenges.ts`:

```typescript
import type { Challenge } from '../types';

export const PROJECTILE_CHALLENGES: Challenge[] = [
  {
    id: 'proj-001',
    module: 'projectile',
    title: 'First Shot',
    description: 'Hit the target at 8 meters.',
    difficulty: 'beginner',
    successCriteria: 'Land within 0.5m of target',
    hints: [
      'Try angles between 30° and 60°.',
      'A higher angle goes further... up to a point.',
    ],
    conceptTaught: 'Range depends on launch angle.',
  },
  {
    id: 'proj-002',
    module: 'projectile',
    title: 'Maximum Range',
    description: 'Find the angle that lands farthest from you.',
    difficulty: 'beginner',
    successCriteria: 'Achieve range > 14m',
    hints: [
      'Symmetry might be the key.',
      'When the angle is exactly halfway between flat and straight up...',
    ],
    conceptTaught: 'Maximum range occurs at 45° (on flat ground, ignoring air resistance).',
  },
  {
    id: 'proj-003',
    module: 'projectile',
    title: 'Two Paths, Same End',
    description: 'Hit the same target twice using two different angles.',
    difficulty: 'intermediate',
    successCriteria: 'Two successful shots at angles differing by ≥20°',
    hints: ['Complementary angles share the same range.', '30° and 60°. 25° and 65°.'],
    conceptTaught: 'sin(2θ) = sin(2(90°−θ)) — complementary angles produce equal range.',
  },
];
```

Create similar files for `pendulumChallenges.ts` and `waveChallenges.ts`.

### 7.2 Challenge Card Component

Create `src/components/ChallengeCard.tsx`:

```typescript
import type { Challenge } from '../types';

interface Props {
  challenge: Challenge;
  attempts: number;
  onShowHint: () => void;
  hintIndex: number;
}

export function ChallengeCard({ challenge, attempts, onShowHint, hintIndex }: Props) {
  return (
    <div className="absolute bottom-24 left-6 max-w-sm bg-black/70 backdrop-blur-md border border-white/10 rounded-xl p-5 pointer-events-auto">
      <div className="flex items-baseline justify-between mb-2">
        <h3 className="font-display text-lg font-semibold">{challenge.title}</h3>
        <span className="text-xs font-mono opacity-50">#{challenge.id}</span>
      </div>
      <p className="text-sm opacity-80 mb-3">{challenge.description}</p>
      <p className="text-xs font-mono opacity-50 mb-3">
        Attempts: {attempts}
      </p>
      {hintIndex >= 0 && challenge.hints[hintIndex] && (
        <div className="text-xs bg-yellow-500/10 border border-yellow-500/30 rounded p-2 mb-3">
          💡 {challenge.hints[hintIndex]}
        </div>
      )}
      <button
        onClick={onShowHint}
        disabled={hintIndex >= challenge.hints.length - 1}
        className="text-xs font-mono opacity-60 hover:opacity-100 disabled:opacity-20"
      >
        {hintIndex < 0 ? 'Need a hint?' : 'Next hint →'}
      </button>
    </div>
  );
}
```

### 7.3 Wire Challenges into ProjectileScene

Add state for current challenge, attempts, hint index. On each successful landing, check `successCriteria`. Increment attempts on failure. Show success animation on success.

### Validation Checkpoint 7
- [ ] Challenge card displays current challenge
- [ ] Hints reveal sequentially
- [ ] Attempts counter updates
- [ ] Success state triggers when criteria met

**Commit:** `feat: add challenge system with progression`

---

## Phase 8 — AI Tutor Integration (~1.5 hours)

### 8.1 Create `src/services/TutorService.ts`

```typescript
import type { Challenge, ChallengeAttempt } from '../types';

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

export class TutorService {
  constructor(private apiKey: string) {}

  async getFeedback(
    challenge: Challenge,
    recentAttempts: ChallengeAttempt[]
  ): Promise<string> {
    const prompt = this.buildPrompt(challenge, recentAttempts);

    try {
      const res = await fetch(`${GEMINI_URL}?key=${this.apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 200,
          },
        }),
      });

      if (!res.ok) throw new Error(`Gemini API error: ${res.status}`);
      const data = await res.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text ?? 'Keep trying!';
    } catch (err) {
      console.error('Tutor error:', err);
      return challenge.hints[0] ?? 'Try a different angle.';
    }
  }

  private buildPrompt(c: Challenge, attempts: ChallengeAttempt[]): string {
    const recent = attempts.slice(-3).map((a, i) =>
      `Attempt ${i + 1}: parameters=${JSON.stringify(a.parameters)}, result=${JSON.stringify(a.result)}, success=${a.success}`
    ).join('\n');

    return `You are a friendly, encouraging physics tutor for a high school student.

CHALLENGE: ${c.title}
GOAL: ${c.description}
CONCEPT: ${c.conceptTaught}

RECENT ATTEMPTS:
${recent || 'None yet'}

Provide ONE short hint (2-3 sentences). Be specific to their pattern. Encourage discovery — do NOT give the exact answer. Connect to the underlying physics concept.`;
  }
}
```

### 8.2 Add Tutor Panel

Create `src/components/TutorPanel.tsx` that displays AI-generated feedback. Trigger it after 3 failed attempts or on user request.

Add a "Get Hint from AI Tutor" button that calls the service and displays the response with a typing-effect animation.

### Validation Checkpoint 8
- [ ] With API key set, tutor button returns relevant feedback
- [ ] Without API key, fallback hints from challenge definitions are shown
- [ ] No API key is leaked in network logs (check DevTools Network tab — key is in URL but only sent to Google)

**Commit:** `feat: integrate gemini tutor with fallback to static hints`

---

## Phase 9 — Polish, Animations, & Edge Cases (~2 hours)

### 9.1 Add Particle Effects

Create `src/engine/ParticleSystem.ts` for trail particles, target hit explosions, and ambient effects on the dashboard. Use CSS for simple effects, Canvas for in-scene.

### 9.2 Loading States

- Add a proper splash screen while MediaPipe loads (~1-2 seconds)
- Show "Step into frame" prompt when no person is detected for >2 seconds
- Graceful camera permission denial UI

### 9.3 Performance Audit

- Profile with Chrome DevTools — confirm 25+ FPS on detection
- Check that `cancelAnimationFrame` is called on every cleanup
- Verify no listeners leak between module switches
- Pre-load Gemini model only when tutor button is first clicked

### 9.4 Sound Effects (Optional)

If time permits: add subtle audio feedback for launch, hit, miss, level-up. Use Web Audio API with simple synthesis (no audio files needed).

### Validation Checkpoint 9
- [ ] App runs at stable 25+ FPS
- [ ] No memory leaks after 5 minutes of use
- [ ] All transitions feel smooth
- [ ] No console warnings or errors

**Commit:** `feat: add particles, loading states, and polish`

---

## Phase 10 — Demo Prep & Deployment (~1 hour)

### 10.1 Create Demo Script

In `docs/demo-script.md`, write out the exact 3-minute demo flow with timing.

### 10.2 Record Backup Video

**Critical:** Record a 60-second backup video of the working demo using OBS or QuickTime. If live demo fails for any reason, play the video.

### 10.3 Deploy to Vercel

```bash
npm install -g vercel
vercel --prod
```

Set `VITE_GEMINI_API_KEY` as an environment variable in Vercel dashboard.

### 10.4 README Polish

Update README with:
- Live demo URL
- 30-second demo GIF (record with [Kap](https://getkap.co/) or similar)
- Screenshots of each module
- Tech stack badges

### Validation Checkpoint 10
- [ ] Live URL works on first load (no cached state)
- [ ] Camera permission flow works on production domain
- [ ] All three modules functional in deployed version
- [ ] Backup video saved and accessible offline

**Commit:** `chore: deploy and finalize demo materials`

---

## Common Pitfalls & Solutions

### MediaPipe model loading fails
- The `.task` model file is large (~3MB). It's fetched from Google CDN.
- If on slow network, show a progress indicator
- Consider self-hosting the `.task` file in `public/` for production

### Coordinate confusion
- MediaPipe returns NORMALIZED (0-1) coordinates
- Canvas uses PIXEL coordinates with Y increasing downward
- Physics uses METERS with Y increasing upward
- The `landmarkToCanvas` and `PIXELS_PER_METER` utilities handle these conversions
- Whenever debugging position issues, ALWAYS log all three coordinate systems

### Mirroring inconsistency
- Webcam shows mirrored "selfie" view (your right hand appears on left of screen)
- Canvas X must also be mirrored (`landmarkToCanvas` does this)
- Be consistent: the `LandmarkProcessor` 'right' side tracks the user's right arm regardless of which side it appears on screen

### Jittery detections
- Always use `smoothPoint` with α ≈ 0.3
- For derived values (velocities), use even more smoothing
- For frequency estimation, use longer windows (1-2 seconds)

### Memory leaks on module switch
- Camera stream MUST be stopped: `stream.getTracks().forEach(t => t.stop())`
- MediaPipe landmarker MUST be disposed: `landmarker.close()`
- All `requestAnimationFrame` IDs must be canceled in cleanup

### Detection fails when too close to camera
- MediaPipe needs to see the full upper body
- Add a "step back" prompt if shoulder + wrist + hip aren't all visible

---

## Time Budget Summary

| Phase | Description | Est. Time | Cumulative |
|---|---|---|---|
| 0 | Project init | 0.5h | 0.5h |
| 1 | Types & constants | 0.3h | 0.8h |
| 2 | Camera + MediaPipe | 2h | 2.8h |
| 3 | Landmark processor + canvas | 2h | 4.8h |
| 4 | Projectile module | 3h | 7.8h |
| 5 | Pendulum + wave modules | 3h | 10.8h |
| 6 | Dashboard & routing | 2h | 12.8h |
| 7 | Challenge system | 2h | 14.8h |
| 8 | AI tutor | 1.5h | 16.3h |
| 9 | Polish & edge cases | 2h | 18.3h |
| 10 | Demo prep & deploy | 1h | 19.3h |

**Total: ~20 hours of focused work** — fits in a 7-day hackathon with buffer for debugging.

---

## Definition of Done

The project is complete when:

- [ ] All three modules are playable end-to-end
- [ ] At least 3 challenges per module are implemented
- [ ] AI tutor returns helpful, contextual hints
- [ ] App runs at 25+ FPS on a mid-range laptop
- [ ] Live deployment works on Vercel
- [ ] Backup demo video is recorded
- [ ] README has demo GIF and live URL
- [ ] Demo script is rehearsed at least 3 times
- [ ] No critical bugs or console errors

---

## Final Notes for Claude Code

If you finish early, prioritize these enhancements (in order):
1. **Two-player wave interference mode** — this is the most "wow" feature
2. **Visual challenge progression UI** (badges, level indicators)
3. **Onboarding tutorial** for first-time users
4. **Mobile-responsive layout** (currently desktop-first)

Do NOT add:
- User authentication
- Cloud-saved progress
- Social sharing
- Multi-language support
- Anything in the "Future Roadmap" section of the README

These are scope creep. Ship the core experience well.

**Remember: judges remember experiences, not features. Make every interaction feel magical.**
